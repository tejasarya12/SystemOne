import asyncio
import json
import logging
import os
import re
import sys
import time
import psutil
from pathlib import Path
from contextlib import asynccontextmanager
from typing import List, Set, Dict, Any, Optional

# Enable running directly via `python app.py` from any directory
_BACKEND_DIR = Path(__file__).resolve().parent
_PROJECT_ROOT = _BACKEND_DIR.parent
if str(_PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(_PROJECT_ROOT))
if not __package__:
    __package__ = "backend"

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .config import (
    HOST,
    PORT,
    SYS1_MODEL,
    SYS2_MODEL,
    OLLAMA_BASE_URL,
    OLLAMA_MAX_LOADED_MODELS,
    WS_BROADCAST_INTERVAL,
    AUTO_OPEN_AHEAD_SECONDS,
)
from .harness.concurrency import inference_mutex_manager, tab_semaphore_manager
from .harness.journal import action_journal
from .harness.sentinel import sentinel_daemon
from .plugins.decision_plugin import decision_plugin
from .plugins.generator_plugin import generator_plugin
from .plugins.calendar_plugin import calendar_plugin
from .plugins.browser_plugin import browser_plugin
from .plugins.code_lint_plugin import code_lint_plugin
from .mcp import mcp_manager
from .skills import skills_registry
from .agent_registry import agent_registry

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("sys1.kernel")


DEFAULT_C_CARD_SNIPPET = """int main() {
    char *buf = malloc(100)
    return 0;
}"""
KNOWN_C_CARDS: Dict[str, str] = {"card_c_1": DEFAULT_C_CARD_SNIPPET}


class ConnectionManager:
    def __init__(self):
        self.active_connections: Set[WebSocket] = set()

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.add(websocket)
        logger.info(f"[WebSocket] Client connected. Active clients: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        self.active_connections.discard(websocket)
        logger.info(f"[WebSocket] Client disconnected. Active clients: {len(self.active_connections)}")

    async def broadcast(self, message: Dict[str, Any]):
        if not self.active_connections:
            return
        dead = []
        for connection in self.active_connections:
            try:
                await connection.send_text(json.dumps(message))
            except Exception:
                dead.append(connection)
        for d in dead:
            self.active_connections.discard(d)


ws_manager = ConnectionManager()


class CommandQueueManager:
    """
    Non-blocking FIFO prompt/process queue.
    Accepts incoming prompts while an earlier process executes and runs them sequentially.
    """
    def __init__(self):
        self._queue: asyncio.Queue = asyncio.Queue()
        self.active_task: Optional[Dict[str, Any]] = None
        self.active_agent_id: Optional[str] = None
        self.pending_tasks: List[Dict[str, Any]] = []
        self._seq: int = 0
        self._worker_task: Optional[asyncio.Task] = None
        self._active_exec_task: Optional[asyncio.Task] = None

    @staticmethod
    def _public_view(item: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
        if not item:
            return None
        return {
            "task_id": item["task_id"],
            "prompt": item["prompt"],
            "kind": item["kind"],
            "status": item["status"],
            "enqueued_at": item["enqueued_at"],
        }

    def get_snapshot(self) -> Dict[str, Any]:
        return {
            "type": "queue_updated",
            "active": self._public_view(self.active_task),
            "queued": [self._public_view(item) for item in self.pending_tasks],
        }

    async def broadcast_state(self):
        await ws_manager.broadcast(self.get_snapshot())

    async def enqueue(self, kind: str, prompt_label: str, payload: Dict[str, Any]) -> tuple[Dict[str, Any], bool]:
        self._seq += 1
        was_busy = self.active_task is not None or len(self.pending_tasks) > 0
        item = {
            "task_id": f"task_{int(time.time() * 1000)}_{self._seq}",
            "prompt": prompt_label,
            "kind": kind,
            "status": "queued",
            "enqueued_at": time.time(),
            "payload": payload,
            "cancelled": False,
        }
        self.pending_tasks.append(item)
        await self._queue.put(item)
        await self.broadcast_state()
        return item, was_busy

    async def cancel_task(self, task_id: str) -> bool:
        for idx, item in enumerate(self.pending_tasks):
            if item["task_id"] == task_id:
                item["cancelled"] = True
                self.pending_tasks.pop(idx)
                await self.broadcast_state()
                return True
        return False

    def start(self, dispatch_fn, fix_fn):
        if not self._worker_task or self._worker_task.done():
            self._worker_task = asyncio.create_task(self._worker_loop(dispatch_fn, fix_fn))

    async def stop(self):
        if self._active_exec_task and not self._active_exec_task.done():
            self._active_exec_task.cancel()
        if self._worker_task:
            self._worker_task.cancel()
            try:
                await self._worker_task
            except asyncio.CancelledError:
                pass

    async def terminate_agent_task(self, agent_id: str) -> bool:
        cancelled_active = False
        # Remove any pending queued fix_code tasks if stopping Code Fix Agent
        if agent_id == "agent_code_fix":
            before = len(self.pending_tasks)
            self.pending_tasks = [t for t in self.pending_tasks if t.get("kind") != "fix_code"]
            if len(self.pending_tasks) != before:
                cancelled_active = True

        agent_obj = agent_registry.get_agent(agent_id)
        is_buffering_agent = agent_obj is not None and agent_obj.status == "buffering"
        if (
            self._active_exec_task
            and not self._active_exec_task.done()
            and (self.active_agent_id == agent_id or is_buffering_agent or not self.active_agent_id)
        ):
            if self.active_task:
                self.active_task["cancelled"] = True
            task_to_cancel = self._active_exec_task
            self.active_task = None
            self.active_agent_id = None
            await self.broadcast_state()
            await generator_plugin.abort_active()
            task_to_cancel.cancel()
            try:
                await asyncio.wait_for(asyncio.shield(task_to_cancel), timeout=0.3)
            except (asyncio.CancelledError, asyncio.TimeoutError, Exception):
                pass
            cancelled_active = True
        else:
            await self.broadcast_state()
        return cancelled_active

    async def _worker_loop(self, dispatch_fn, fix_fn):
        while True:
            item = await self._queue.get()
            try:
                if item.get("cancelled"):
                    continue
                self.pending_tasks = [t for t in self.pending_tasks if t["task_id"] != item["task_id"]]
                item["status"] = "running"
                self.active_task = item
                self.active_agent_id = "agent_code_fix" if item["kind"] == "fix_code" else None
                await self.broadcast_state()

                if item["kind"] == "command":
                    self._active_exec_task = asyncio.create_task(
                        dispatch_fn(
                            item["payload"].get("prompt", ""),
                            selected_elements=item["payload"].get("selected", []),
                            active_code=item["payload"].get("active_code"),
                            websocket=None,
                        )
                    )
                    await self._active_exec_task
                elif item["kind"] == "fix_code":
                    self._active_exec_task = asyncio.create_task(fix_fn(item["payload"]))
                    await self._active_exec_task
            except asyncio.CancelledError:
                if self._worker_task and self._worker_task.cancelled():
                    break
                logger.info(f"[CommandQueue] Task {item.get('task_id')} stopped by user.")
                agent_registry.update_agent_status("agent_ceo", "idle", message="Ready")
                await ws_manager.broadcast({"type": "agent_connector", "from_id": "agent_ceo", "to_id": "", "active": False})
                await ws_manager.broadcast({"type": "agent_hierarchy_update", "event": "ceo_idle", "agents": agent_registry.list_agents()})
            except Exception as ex:
                logger.error(f"[CommandQueue] Error executing {item.get('task_id')}: {ex}")
                await ws_manager.broadcast({
                    "type": "status",
                    "stage": "error",
                    "message": f"⚠ Task error: {ex}",
                })
            finally:
                if self.active_task is item:
                    self.active_task = None
                    self.active_agent_id = None
                self._active_exec_task = None
                await self.broadcast_state()
                self._queue.task_done()


command_queue = CommandQueueManager()


def schedule_worker_reset(agent_id: str, delay_seconds: float = 5.0):
    """Automatically returns a completed coworker card back to its original idle design after delay."""
    if not agent_id or agent_id == "agent_ceo":
        return

    async def _reset():
        await asyncio.sleep(delay_seconds)
        agent = agent_registry.get_agent(agent_id)
        if agent and agent.status == "completed":
            agent_registry.update_agent_status(
                agent_id,
                "idle",
                message="Ready",
                skill_step=None,
                clear_output=True,
            )
            await ws_manager.broadcast({
                "type": "agent_hierarchy_update",
                "event": "worker_idle",
                "agent_id": agent_id,
                "agents": agent_registry.list_agents(),
            })

    asyncio.create_task(_reset())


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing System One Mini OS Kernel...")
    sentinel_daemon.set_decision_plugin(decision_plugin)
    sentinel_daemon.set_broadcast_callback(ws_manager.broadcast)

    async def on_calendar_prewarm(event: Dict[str, Any]):
        logger.info(f"[Autonomy] T-60s notify triggered for {event.get('title')}")
        remaining = max(1, min(60, int(event.get("target_epoch", time.time() + 60) - time.time())))
        auto_open_in = max(0, remaining - AUTO_OPEN_AHEAD_SECONDS)
        await ws_manager.broadcast({
            "type": "cursor_move",
            "target": {"x": event.get("x", 60), "y": event.get("y", 635)},
            "label": f"✦ CEO Agent: {event.get('title')} starting in {remaining}s",
        })
        await ws_manager.broadcast({
            "type": "calendar_prewarm_prompt",
            "event": event,
            "seconds_remaining": remaining,
            "auto_open_in_seconds": auto_open_in,
        })
        await ws_manager.broadcast({
            "type": "status",
            "stage": "executing",
            "message": f"📅 Notification: {event.get('title')} starts in {remaining}s — auto-opening link at T-{AUTO_OPEN_AHEAD_SECONDS}s ({auto_open_in}s)",
        })

    async def on_calendar_auto_open(event: Dict[str, Any]):
        logger.info(f"[Autonomy] T-30s auto-open triggered for {event.get('title')}")
        staged = await browser_plugin.stage_meeting(event)
        calendar_plugin.mark_event_staged(event["id"], staged["pid"])
        await ws_manager.broadcast({
            "type": "tab_staged",
            "eventId": event["id"],
            "pid": staged["pid"],
            "badge": staged["badge"],
            "summary": staged["summary"],
            "tabs": staged["staged_tabs"],
        })
        await ws_manager.broadcast({
            "type": "calendar_auto_open",
            "event": event,
            "meet_url": event.get("meet_url") or "https://meet.google.com/abc-defg-hij",
        })
        await ws_manager.broadcast({
            "type": "status",
            "stage": "completed",
            "message": f"🚀 T-30s reached: Automatically opened meeting link for {event.get('title')}",
            "pillColor": "green",
        })

    calendar_plugin.set_prewarm_trigger(on_calendar_prewarm)
    calendar_plugin.set_auto_open_trigger(on_calendar_auto_open)

    await sentinel_daemon.start()
    await calendar_plugin.start()
    command_queue.start(dispatch_command, execute_fix_code)

    telemetry_task = asyncio.create_task(telemetry_broadcaster())
    warmup_task = asyncio.create_task(generator_plugin.warm_up())

    yield

    telemetry_task.cancel()
    warmup_task.cancel()
    await command_queue.stop()
    await calendar_plugin.stop()
    await sentinel_daemon.stop()
    await browser_plugin.close_all()
    await decision_plugin.close()
    await generator_plugin.close()
    logger.info("System One Mini OS Kernel shutdown complete.")


app = FastAPI(title="System One Mini OS Kernel", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


async def get_system_telemetry() -> Dict[str, Any]:
    try:
        cpu = psutil.cpu_percent(interval=None)
    except Exception:
        cpu = 16.0
    sem = tab_semaphore_manager.get_metrics()
    mut = inference_mutex_manager.get_metrics()
    all_pids = [101] + sem["pids"]
    return {
        "cpu": max(5.0, cpu),
        "semaphore": sem["formatted"],
        "semaphore_used": sem["used"],
        "semaphore_total": sem["total"],
        "mutex": mut["state"],
        "mutex_holder": mut["holder"],
        "mutex_waiters": mut["waiters"],
        "pids": all_pids,
    }


async def telemetry_broadcaster():
    while True:
        try:
            await asyncio.sleep(WS_BROADCAST_INTERVAL)
            telemetry = await get_system_telemetry()
            await ws_manager.broadcast({"type": "metrics", **telemetry})
        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.debug(f"Telemetry broadcaster tick error: {e}")


# Pydantic Schemas
class PromptRequest(BaseModel):
    prompt: str
    context: Dict[str, Any] = {}
    selected_elements: List[Dict[str, Any]] = []


class LintRequest(BaseModel):
    code: str
    card_id: str = "card_1"


class FixRequest(BaseModel):
    code: str
    card_id: str = "card_1"
    defect: str = "auto"


class StageRequest(BaseModel):
    event_id: str


# REST Endpoints
@app.get("/api/health")
async def health_check():
    return {
        "status": "healthy",
        "system": "System One Mini OS Kernel",
        "ollama_url": OLLAMA_BASE_URL,
        "models": {
            "system_1": SYS1_MODEL,
            "system_2": SYS2_MODEL,
            "max_loaded": OLLAMA_MAX_LOADED_MODELS,
            "ram_footprint": "~2.7 GB (warm in RAM)",
        },
        "telemetry": await get_system_telemetry(),
    }


@app.get("/api/metrics")
async def get_metrics():
    return await get_system_telemetry()


@app.get("/api/calendar/events")
async def get_calendar_events():
    events = await calendar_plugin.sync_events()
    return {"events": events}


@app.post("/api/lint-c")
async def lint_c(req: LintRequest):
    return await code_lint_plugin.lint_c_code(req.code, card_id=req.card_id)


@app.post("/api/fix-c")
async def fix_c(req: FixRequest):
    return await code_lint_plugin.fix_c_code(req.code, defect=req.defect, card_id=req.card_id)


@app.post("/api/calendar/stage")
async def stage_calendar(req: StageRequest):
    event = calendar_plugin.get_event_by_id_or_title(req.event_id)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    staged = await browser_plugin.stage_meeting(event)
    calendar_plugin.mark_event_staged(event["id"], staged["pid"])
    return staged


@app.post("/api/sentinel/simulate")
async def simulate_deadlock():
    return await sentinel_daemon.simulate_deadlock()


@app.post("/api/journal/rollback")
async def rollback_latest():
    res = action_journal.rollback_latest()
    if not res:
        return {"status": "none", "summary": "No reversible actions found in journal"}
    return {"status": "rolled_back", **res}


class CreateAgentRequest(BaseModel):
    name: str
    role: str
    model: Optional[str] = "qwen2.5-coder:7b"
    skills: Optional[List[str]] = []
    color_theme: Optional[str] = "emerald"


class AttachSkillRequest(BaseModel):
    skill_id: str


class MCPCallRequest(BaseModel):
    connector: str
    tool: str
    arguments: Dict[str, Any]


@app.get("/api/agents")
async def get_agents():
    return {"agents": agent_registry.list_agents()}


@app.post("/api/agents")
async def create_agent(req: CreateAgentRequest):
    new_agent = agent_registry.create_custom_agent(
        name=req.name,
        role=req.role,
        model=req.model or "qwen2.5-coder:7b",
        skills=req.skills or [],
        color_theme=req.color_theme or "emerald",
    )
    await ws_manager.broadcast({
        "type": "agents_list",
        "agents": agent_registry.list_agents(),
    })
    return {"status": "created", "agent": new_agent.to_dict()}


@app.post("/api/agents/{agent_id}/skills")
async def attach_skill(agent_id: str, req: AttachSkillRequest):
    ok = agent_registry.attach_skill_to_agent(agent_id, req.skill_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Agent not found")
    await ws_manager.broadcast({
        "type": "agents_list",
        "agents": agent_registry.list_agents(),
    })
    return {"status": "skill_attached", "agent": agent_registry.get_agent(agent_id).to_dict()}


@app.get("/api/skills")
async def list_skills():
    return {"skills": skills_registry.list_skills()}


@app.get("/api/mcp/servers")
async def list_mcp_servers():
    return {"servers": mcp_manager.list_connectors()}


@app.get("/api/mcp/tools")
async def list_mcp_tools():
    return {"tools": mcp_manager.list_all_tools()}


@app.get("/api/calendar/auth-status")
async def get_calendar_auth_status():
    gcal = mcp_manager.connectors.get("google-calendar-mcp")
    return gcal.get_auth_status() if gcal else {"oauth_connected": False}


class OAuthTokenRequest(BaseModel):
    token: str


class CreateCalendarEventRequest(BaseModel):
    user_email: str
    title: str = "Scheduled Meeting"
    delay_seconds: int = 65
    start_time: Optional[str] = None
    meet_url: Optional[str] = "https://meet.google.com/abc-defg-hij"


@app.post("/api/calendar/create")
async def api_create_calendar_event(req: CreateCalendarEventRequest):
    stored = await _process_create_calendar_event(req.model_dump())
    return {"status": "created", "event": stored}


@app.post("/api/calendar/oauth-token")
async def save_calendar_oauth_token(req: OAuthTokenRequest):
    gcal = mcp_manager.connectors.get("google-calendar-mcp")
    if not gcal:
        raise HTTPException(status_code=404, detail="google-calendar-mcp not found")
    gcal.set_oauth_token(req.token)
    status = gcal.get_auth_status()
    await ws_manager.broadcast({"type": "calendar_auth_status", **status})
    return status


@app.post("/api/mcp/call")
async def call_mcp_tool(req: MCPCallRequest):
    try:
        res = await mcp_manager.call_tool(req.connector, req.tool, req.arguments)
        return {"status": "success", "result": res}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/api/journal/entries")
async def get_journal_entries():
    return {"entries": action_journal.get_recent_entries(30)}


async def dispatch_command(
    prompt: str,
    selected_elements: Optional[List[Dict[str, Any]]] = None,
    active_code: Optional[str] = None,
    websocket: Optional[WebSocket] = None,
):
    selected_elements = selected_elements or []
    assigned_agent_id: Optional[str] = None
    active_item = command_queue.active_task

    async def emit(msg: Dict[str, Any]):
        if active_item and active_item.get("cancelled"):
            raise asyncio.CancelledError()
        if assigned_agent_id:
            curr_agent = agent_registry.get_agent(assigned_agent_id)
            if curr_agent is None or curr_agent.status == "stopped":
                raise asyncio.CancelledError()
        if websocket:
            await websocket.send_text(json.dumps(msg))
        else:
            await ws_manager.broadcast(msg)

    # 1. Routing Phase via System-1 (tev1:4b)
    await emit({
        "type": "status",
        "stage": "routing",
        "message": "⟳ CEO Orchestrator: Analyzing intent via System-1 tev1:4b...",
    })

    classification = await decision_plugin.classify_intent(prompt)
    intent = classification["intent"]
    worker = classification["worker"]
    lat_ms = classification["latency_ms"]
    target_agent_id = classification.get("target_agent_id", "agent_ceo")
    assigned_agent_id = target_agent_id
    command_queue.active_agent_id = target_agent_id
    skill_id = classification.get("skill_id", "")
    reasoning = classification.get("decision_reasoning", f"Delegating to {worker}")

    # PHASE 1: Highlight CEO Orchestrator Decision
    agent_registry.update_agent_status("agent_ceo", "decision", message=f"Decision ({lat_ms}ms): {reasoning}")
    await emit({
        "type": "agent_hierarchy_update",
        "event": "ceo_decision",
        "ceo": {
            "status": "decision",
            "decision_text": reasoning,
            "target_agent_id": target_agent_id,
            "latency_ms": lat_ms,
        },
        "agents": agent_registry.list_agents(),
    })

    await asyncio.sleep(0.35)

    # PHASE 2: Thin Connecting Line Develops
    await emit({
        "type": "agent_connector",
        "from_id": "agent_ceo",
        "to_id": target_agent_id,
        "active": True,
    })

    # PHASE 3: Target Agent Buffering & Steps
    skill_obj = skills_registry.get_skill(skill_id)
    step_desc = skill_obj.steps[0] if (skill_obj and skill_obj.steps) else f"Executing {skill_id}..."
    agent_registry.update_agent_status(target_agent_id, "buffering", message=f"Buffering: {step_desc}", skill_step=step_desc)

    await emit({
        "type": "agent_hierarchy_update",
        "event": "agent_buffering",
        "agent_id": target_agent_id,
        "skill": skill_id,
        "step": step_desc,
        "agents": agent_registry.list_agents(),
    })

    await emit({
        "type": "status",
        "stage": "executing",
        "message": f"⚙️ {worker}: {step_desc}",
    })

    # 2. Execution Phase
    target_agent = agent_registry.get_agent(target_agent_id)
    out_x = target_agent.x if target_agent else 80
    out_y = (target_agent.y + target_agent.height + 20) if target_agent else 390

    if intent == "shape_draw":
        target_x = 640
        target_y = 475
        if selected_elements:
            sel = selected_elements[0]
            target_x = sel.get("x", 640) + sel.get("width", 200) + 60
            target_y = sel.get("y", 475)

        await emit({
            "type": "cursor_move",
            "target": {"x": target_x, "y": target_y},
            "label": "✦ CEO Agent: Analyzing scene step-by-step...",
        })

        shape_res = await generator_plugin.generate_shapes(prompt)
        steps = shape_res.get("steps") or [{"label": shape_res["summary"], "elements": shape_res["shapes"]}]

        # Draw element-by-element so the user sees progressive synthesis
        for idx, st in enumerate(steps):
            els = st.get("elements", [])
            first_el = els[0] if els else {}
            step_x = target_x + float(first_el.get("x", 0))
            step_y = target_y + float(first_el.get("y", 0))
            await emit({
                "type": "cursor_move",
                "target": {"x": step_x, "y": step_y},
                "label": f"✦ CEO Agent: {st.get('label', 'Drawing element')}",
            })
            await emit({
                "type": "shape_step_drawn",
                "elements": els,
                "label": st.get("label", f"Step {idx + 1}"),
                "step_index": idx,
                "total_steps": len(steps),
                "is_final": idx == len(steps) - 1,
                "summary": shape_res["summary"],
                "target_coords": {"x": target_x, "y": target_y},
            })
            if idx < len(steps) - 1:
                await asyncio.sleep(0.22)

        agent_registry.update_agent_status(
            target_agent_id,
            "completed",
            message=f"✓ {shape_res['summary']}",
            output={"summary": shape_res["summary"], "type": "shape", "details": f"Drew {len(steps)} step-by-step layers ({len(shape_res['shapes'])} elements)", "coords": {"x": out_x, "y": out_y}},
        )
        await emit({
            "type": "agent_hierarchy_update",
            "event": "agent_completed",
            "agent_id": target_agent_id,
            "output": {"summary": shape_res["summary"], "type": "shape", "details": f"Drew {len(steps)} step-by-step layers ({len(shape_res['shapes'])} elements)", "coords": {"x": out_x, "y": out_y}},
            "agents": agent_registry.list_agents(),
        })
        await emit({
            "type": "status",
            "stage": "completed",
            "message": f"✓ {shape_res['summary']}",
            "pillColor": "green",
        })

    elif intent == "diagram":
        target_x = 640
        target_y = 475
        if selected_elements:
            sel = selected_elements[0]
            target_x = sel.get("x", 640) + sel.get("width", 200) + 60
            target_y = sel.get("y", 475)

        diagram_id = f"diag_{int(time.time() * 1000)}"
        await emit({
            "type": "cursor_move",
            "target": {"x": target_x, "y": target_y},
            "label": "✦ CEO Agent: Drawing Diagram...",
        })

        diag = await generator_plugin.generate_mermaid(prompt, on_partial=None)
        await emit({
            "type": "diagram_generated",
            "diagramId": diagram_id,
            "mermaid": diag["mermaid"],
            "summary": diag["summary"],
            "target_coords": {"x": target_x, "y": target_y},
        })

        # PHASE 4: Completion & Output Displayed Below Agent
        agent_registry.update_agent_status(
            target_agent_id,
            "completed",
            message=f"✓ {diag['summary']}",
            output={"summary": diag["summary"], "type": "diagram", "details": diag["mermaid"], "coords": {"x": out_x, "y": out_y}},
        )
        await emit({
            "type": "agent_hierarchy_update",
            "event": "agent_completed",
            "agent_id": target_agent_id,
            "output": {"summary": diag["summary"], "type": "diagram", "details": diag["mermaid"], "coords": {"x": out_x, "y": out_y}},
            "agents": agent_registry.list_agents(),
        })

        await emit({
            "type": "status",
            "stage": "completed",
            "message": f"✓ {diag['summary']}",
            "pillColor": "green",
        })

    elif intent == "calendar_create":
        cleaned_title = re.sub(
            r"\b(?:put|add|create|book|schedule)\s+(?:a|an|new)?\s*(?:event|meeting|reminder|calendar)\b",
            "",
            prompt,
            flags=re.IGNORECASE,
        ).strip(" :,-") or "Team Meeting"
        await emit({
            "type": "calendar_create_prompt",
            "raw_prompt": prompt,
            "suggested_title": cleaned_title,
        })
        agent_registry.update_agent_status(
            target_agent_id,
            "buffering",
            message="Awaiting user Gmail ID to attach event via Google Calendar MCP...",
            skill_step="Step 1: Collect target Gmail ID & event time",
        )
        await emit({
            "type": "agent_hierarchy_update",
            "event": "agent_buffering",
            "agent_id": target_agent_id,
            "agents": agent_registry.list_agents(),
        })
        await emit({
            "type": "status",
            "stage": "executing",
            "message": "📅 Calendar Agent: Waiting for Gmail ID & event details in popup...",
        })

    elif intent == "calendar_stage":
        target_evt = calendar_plugin.get_event_by_id_or_title(prompt)
        target_x = target_evt.get("x", 80) if target_evt else 80
        target_y = target_evt.get("y", 120) if target_evt else 120

        await emit({
            "type": "cursor_move",
            "target": {"x": target_x, "y": target_y},
            "label": "✦ CEO Agent: Staging Calendar Meeting",
        })

        staged = await browser_plugin.stage_meeting(target_evt)
        calendar_plugin.mark_event_staged(target_evt["id"], staged["pid"])

        await emit({
            "type": "tab_staged",
            "eventId": target_evt["id"],
            "pid": staged["pid"],
            "badge": staged["badge"],
            "summary": staged["summary"],
            "tabs": staged["staged_tabs"],
        })

        # PHASE 4: Completion & Output Displayed Below Agent
        agent_registry.update_agent_status(
            target_agent_id,
            "completed",
            message=f"✓ {staged['summary']}",
            output={"summary": staged["summary"], "type": "calendar", "details": f"Staged {len(staged['staged_tabs'])} workspace tabs under TabBudgetSemaphore(3)", "coords": {"x": out_x, "y": out_y}},
        )
        await emit({
            "type": "agent_hierarchy_update",
            "event": "agent_completed",
            "agent_id": target_agent_id,
            "output": {"summary": staged["summary"], "type": "calendar", "details": f"Staged {len(staged['staged_tabs'])} workspace tabs under TabBudgetSemaphore(3)", "coords": {"x": out_x, "y": out_y}},
            "agents": agent_registry.list_agents(),
        })

        await emit({
            "type": "status",
            "stage": "completed",
            "message": f"✓ {staged['summary']}",
            "pillColor": "green",
        })

    elif intent == "code_generate":
        target_coords = None
        if selected_elements:
            sel = selected_elements[0]
            target_coords = {
                "x": sel.get("x", 60),
                "y": sel.get("y", 845) + sel.get("height", 240) + 40,
            }
        cursor_target = target_coords or {"x": 60, "y": 1140}
        await emit({
            "type": "cursor_move",
            "target": cursor_target,
            "label": "✦ CEO Agent: Generating C Program",
        })

        gen = await generator_plugin.generate_c_code(prompt)
        card_id = f"card_c_gen_{int(time.time())}"
        KNOWN_C_CARDS[card_id] = gen["code"]

        await emit({
            "type": "code_generated",
            "cardId": card_id,
            "code": gen["code"],
            "filename": gen["filename"],
            "summary": gen["summary"],
            "coords": target_coords,
        })

        agent_registry.update_agent_status(
            target_agent_id,
            "completed",
            message=f"✓ {gen['summary']}",
            output={"summary": gen["summary"], "type": "code", "details": gen["code"], "coords": {"x": out_x, "y": out_y}},
        )
        await emit({
            "type": "agent_hierarchy_update",
            "event": "agent_completed",
            "agent_id": target_agent_id,
            "output": {"summary": gen["summary"], "type": "code", "details": gen["code"], "coords": {"x": out_x, "y": out_y}},
            "agents": agent_registry.list_agents(),
        })
        await emit({
            "type": "status",
            "stage": "completed",
            "message": f"✓ {gen['summary']}",
            "pillColor": "green",
        })

    elif intent == "code_fix":
        code_text = prompt
        card_id = "card_c_1"
        if selected_elements:
            sel = selected_elements[0]
            code_text = sel.get("text") or sel.get("customData", {}).get("code") or sel.get("label") or prompt
            card_id = sel.get("customData", {}).get("cardId") or sel.get("id", "card_c_1")

        # If user issued a natural-language fix command rather than pasting C code directly, use live editor code first
        if "int " not in code_text and "malloc" not in code_text and "(" not in code_text:
            code_text = (active_code if active_code is not None and active_code.strip() else None) or KNOWN_C_CARDS.get(card_id, DEFAULT_C_CARD_SNIPPET)

        await emit({"type": "code_fix_started", "cardId": card_id})
        await emit({
            "type": "cursor_move",
            "target": {"x": 60, "y": 475},
            "label": "✦ CEO Agent: Repairing C Code",
        })

        fixed = await code_lint_plugin.fix_c_code(code_text, card_id=card_id)
        KNOWN_C_CARDS[card_id] = fixed["repaired_code"]
        await emit({
            "type": "code_fixed",
            "cardId": card_id,
            "card_id": card_id,
            "repairedCode": fixed["repaired_code"],
            "repaired_code": fixed["repaired_code"],
            "summary": fixed["summary"],
            "badge": fixed["badge"],
        })

        # PHASE 4: Completion & Output Displayed Below Agent
        agent_registry.update_agent_status(
            target_agent_id,
            "completed",
            message=f"✓ {fixed['summary']}",
            output={"summary": fixed["summary"], "type": "code", "details": fixed["repaired_code"], "coords": {"x": out_x, "y": out_y}},
        )
        await emit({
            "type": "agent_hierarchy_update",
            "event": "agent_completed",
            "agent_id": target_agent_id,
            "output": {"summary": fixed["summary"], "type": "code", "details": fixed["repaired_code"], "coords": {"x": out_x, "y": out_y}},
            "agents": agent_registry.list_agents(),
        })

        await emit({
            "type": "status",
            "stage": "completed",
            "message": f"✓ {fixed['summary']}",
            "pillColor": "green",
        })

    elif intent == "sentinel":
        await emit({
            "type": "cursor_move",
            "target": {"x": 80, "y": 120},
            "label": "✦ CEO Agent: Deadlock Sentinel Resolving Conflict",
        })
        res = await sentinel_daemon.simulate_deadlock()

        # PHASE 4: Completion & Output Displayed Below Agent
        agent_registry.update_agent_status(
            target_agent_id,
            "completed",
            message=res["summary"],
            output={"summary": res["summary"], "type": "sentinel", "details": res.get("preemption_action", ""), "coords": {"x": out_x, "y": out_y}},
        )
        await emit({
            "type": "agent_hierarchy_update",
            "event": "agent_completed",
            "agent_id": target_agent_id,
            "output": {"summary": res["summary"], "type": "sentinel", "details": res.get("preemption_action", ""), "coords": {"x": out_x, "y": out_y}},
            "agents": agent_registry.list_agents(),
        })

        await emit({
            "type": "status",
            "stage": "completed",
            "message": res["summary"],
            "pillColor": "green",
        })

    elif intent == "rollback":
        res = action_journal.rollback_latest()
        if res:
            await emit({
                "type": "rollback_completed",
                "summary": res["summary"],
                "compensation": res["compensation"],
                "target_entry_id": res["target_entry_id"],
                "action_type": res["action_type"],
            })
            await emit({
                "type": "status",
                "stage": "completed",
                "message": f"✓ {res['summary']}",
                "pillColor": "green",
            })
        else:
            await emit({
                "type": "status",
                "stage": "completed",
                "message": "✓ Action Journal: No actions to rollback.",
                "pillColor": "green",
            })
    else:
        diagram_id = f"diag_{int(time.time() * 1000)}"
        diag = await generator_plugin.generate_mermaid(prompt, on_partial=None)
        await emit({
            "type": "diagram_generated",
            "diagramId": diagram_id,
            "mermaid": diag["mermaid"],
            "summary": diag["summary"],
            "target_coords": {"x": 640, "y": 475},
        })
        agent_registry.update_agent_status(
            target_agent_id,
            "completed",
            message=f"✓ {diag['summary']}",
            output={"summary": diag["summary"], "type": "general", "details": diag["mermaid"], "coords": {"x": out_x, "y": out_y}},
        )
        await emit({
            "type": "agent_hierarchy_update",
            "event": "agent_completed",
            "agent_id": target_agent_id,
            "output": {"summary": diag["summary"], "type": "general", "details": diag["mermaid"], "coords": {"x": out_x, "y": out_y}},
            "agents": agent_registry.list_agents(),
        })
        await emit({
            "type": "status",
            "stage": "completed",
            "message": f"✓ {diag['summary']}",
            "pillColor": "green",
        })

    # Reset CEO to idle after brief pause and revert completed worker back to original design after 5s
    if target_agent_id and target_agent_id != "agent_ceo":
        schedule_worker_reset(target_agent_id, delay_seconds=5.0)
    await asyncio.sleep(0.8)
    agent_registry.update_agent_status("agent_ceo", "idle", message="Ready")
    await emit({
        "type": "agent_connector",
        "from_id": "agent_ceo",
        "to_id": "",
        "active": False,
    })
    await emit({
        "type": "agent_hierarchy_update",
        "event": "ceo_idle",
        "agents": agent_registry.list_agents(),
    })


async def execute_fix_code(data: Dict[str, Any]):
    raw_code = data.get("code")
    code = raw_code if raw_code is not None else KNOWN_C_CARDS.get("card_c_1", DEFAULT_C_CARD_SNIPPET)
    card_id = data.get("cardId", "card_c_1")
    defect = data.get("defect", "auto")
    card_coords = data.get("coords", {"x": 60, "y": 475})

    agent_registry.update_agent_status("agent_ceo", "decision", message="Decision (11ms): On-card [Fix Code] clicked -> routing to Code Fix Agent")
    await ws_manager.broadcast({
        "type": "agent_hierarchy_update",
        "event": "ceo_decision",
        "agents": agent_registry.list_agents(),
    })
    await ws_manager.broadcast({
        "type": "agent_connector",
        "from_id": "agent_ceo",
        "to_id": "agent_code_fix",
        "active": True,
    })
    agent_registry.update_agent_status("agent_code_fix", "buffering", message="Buffering: Repairing C defect via qwen2.5-coder:7b", skill_step="Synthesizing stdlib include & free()")
    await ws_manager.broadcast({
        "type": "agent_hierarchy_update",
        "event": "agent_buffering",
        "agents": agent_registry.list_agents(),
    })

    await ws_manager.broadcast({
        "type": "cursor_move",
        "target": card_coords,
        "label": "✦ CEO Agent: Fixing C Code",
    })
    fixed = await code_lint_plugin.fix_c_code(code, defect=defect, card_id=card_id)
    KNOWN_C_CARDS[card_id] = fixed["repaired_code"]
    await ws_manager.broadcast({
        "type": "code_fixed",
        "cardId": card_id,
        "repairedCode": fixed["repaired_code"],
        **fixed,
    })

    agent_registry.update_agent_status(
        "agent_code_fix",
        "completed",
        message=f"✓ {fixed['summary']}",
        output={"summary": fixed["summary"], "type": "code", "details": fixed["repaired_code"]},
    )
    agent_registry.update_agent_status("agent_ceo", "idle", message="Ready")
    schedule_worker_reset("agent_code_fix", delay_seconds=5.0)
    await ws_manager.broadcast({
        "type": "agent_connector",
        "from_id": "agent_ceo",
        "to_id": "",
        "active": False,
    })
    await ws_manager.broadcast({
        "type": "agent_hierarchy_update",
        "event": "ceo_idle",
        "agents": agent_registry.list_agents(),
    })
    await ws_manager.broadcast({
        "type": "status",
        "stage": "completed",
        "message": f"✓ {fixed['summary']}",
        "pillColor": "green",
    })


async def _process_create_calendar_event(data: Dict[str, Any]) -> Dict[str, Any]:
    user_email = data.get("user_email", "developer@gmail.com")
    title = data.get("title", "Scheduled Meeting")
    delay_seconds = int(data.get("delay_seconds", 65))
    start_time_iso = data.get("start_time")
    meet_url = data.get("meet_url") or "https://meet.google.com/abc-defg-hij"

    target_epoch = time.time() + max(5, delay_seconds)
    if start_time_iso:
        try:
            from datetime import datetime
            parsed_dt = datetime.fromisoformat(start_time_iso.replace("Z", "+00:00"))
            target_epoch = parsed_dt.timestamp()
        except Exception:
            pass

    from datetime import datetime
    resolved_start_iso = datetime.fromtimestamp(target_epoch).astimezone().isoformat()

    mcp_res = await mcp_manager.call_tool(
        "google-calendar-mcp",
        "create_calendar_event",
        {
            "user_email": user_email,
            "summary": title,
            "start_time": resolved_start_iso,
            "meet_url": meet_url,
        },
    )
    created_evt = mcp_res.get("event", {})
    display_time = datetime.fromtimestamp(target_epoch).strftime("%I:%M %p")
    stored_evt = calendar_plugin.add_custom_event({
        "id": created_evt.get("id"),
        "title": title,
        "subtitle": f"Gmail: {user_email}",
        "user_email": user_email,
        "start_time_display": f"{display_time} (Auto-prompt at T-60s)",
        "target_epoch": target_epoch,
        "meet_url": created_evt.get("meet_url", meet_url),
    })
    stored_evt["google_calendar_url"] = mcp_res.get("google_calendar_url")
    stored_evt["oauth_connected"] = mcp_res.get("oauth_connected", False)
    stored_evt["attached_via"] = mcp_res.get("attached_via", "google-calendar-template-link")

    oauth_ok = mcp_res.get("oauth_connected", False)
    sync_label = "Synced directly to Google Calendar API" if oauth_ok else "Staged locally (click Save to Google Calendar to sync app without OAuth)"

    agent_registry.update_agent_status(
        "agent_calendar",
        "completed",
        message=f"✓ {title} ({user_email}): {sync_label}",
        output={
            "summary": f"{title} -> {user_email}",
            "type": "calendar",
            "details": f"Method: {stored_evt['attached_via']}\nLink: {stored_evt['meet_url']}",
        },
    )
    agent_registry.update_agent_status("agent_ceo", "idle", message="Ready")
    schedule_worker_reset("agent_calendar", delay_seconds=5.0)

    await ws_manager.broadcast({
        "type": "calendar_event_added",
        "event": stored_evt,
        "attached_via": stored_evt["attached_via"],
        "oauth_connected": oauth_ok,
        "google_calendar_url": mcp_res.get("google_calendar_url"),
    })
    await ws_manager.broadcast({
        "type": "timeline_rendered",
        "events": calendar_plugin.cached_events,
    })
    await ws_manager.broadcast({
        "type": "agent_connector",
        "from_id": "agent_ceo",
        "to_id": "",
        "active": False,
    })
    await ws_manager.broadcast({
        "type": "agent_hierarchy_update",
        "event": "ceo_idle",
        "agents": agent_registry.list_agents(),
    })
    await ws_manager.broadcast({
        "type": "status",
        "stage": "completed",
        "message": f"✓ {title} scheduled ({sync_label})",
        "pillColor": "green",
    })
    return stored_evt


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        initial_events = await calendar_plugin.sync_events()
        await websocket.send_text(json.dumps({
            "type": "timeline_rendered",
            "events": initial_events,
        }))
        await websocket.send_text(json.dumps({
            "type": "agents_list",
            "agents": agent_registry.list_agents(),
        }))
        await websocket.send_text(json.dumps({
            "type": "skills_list",
            "skills": skills_registry.list_skills(),
        }))
        await websocket.send_text(json.dumps({
            "type": "mcp_servers_list",
            "servers": mcp_manager.list_connectors(),
            "tools": mcp_manager.list_all_tools(),
        }))
        gcal = mcp_manager.connectors.get("google-calendar-mcp")
        if gcal:
            await websocket.send_text(json.dumps({
                "type": "calendar_auth_status",
                **gcal.get_auth_status(),
            }))
        telemetry = await get_system_telemetry()
        await websocket.send_text(json.dumps({
            "type": "metrics",
            **telemetry,
        }))
        await websocket.send_text(json.dumps(command_queue.get_snapshot()))

        while True:
            raw_data = await websocket.receive_text()
            try:
                data = json.loads(raw_data)
            except json.JSONDecodeError:
                continue

            msg_type = data.get("type")

            if msg_type == "ping":
                await websocket.send_text(json.dumps({"type": "pong", "time": time.time()}))

            elif msg_type == "get_agents":
                await websocket.send_text(json.dumps({
                    "type": "agents_list",
                    "agents": agent_registry.list_agents(),
                }))

            elif msg_type == "create_skill":
                skill_name = data.get("name", "").strip()
                skill_content = data.get("content", "").strip()
                skill_desc = data.get("description", "").strip()
                if skill_name and skill_content:
                    created_sk = skills_registry.register_pasted_skill(skill_name, skill_content, skill_desc)
                    await ws_manager.broadcast({
                        "type": "skills_list",
                        "skills": skills_registry.list_skills(),
                    })
                    await websocket.send_text(json.dumps({
                        "type": "status",
                        "stage": "completed",
                        "message": f"✓ Created custom skill '{created_sk.name}'",
                        "pillColor": "green",
                    }))

            elif msg_type == "create_agent":
                name = data.get("name", "Custom Agent")
                role = data.get("role", "Specialized Agent")
                model = data.get("model", "qwen2.5-coder:7b")
                skills = list(data.get("skills", []) or [])
                color = data.get("color_theme", "emerald")
                custom_sk = data.get("custom_skill")
                if isinstance(custom_sk, dict) and custom_sk.get("name") and custom_sk.get("content"):
                    new_sk = skills_registry.register_pasted_skill(
                        custom_sk["name"], custom_sk["content"], custom_sk.get("description", "")
                    )
                    if new_sk.skill_id not in skills:
                        skills.append(new_sk.skill_id)
                    await ws_manager.broadcast({
                        "type": "skills_list",
                        "skills": skills_registry.list_skills(),
                    })
                new_a = agent_registry.create_custom_agent(name, role, model, skills, color)
                await ws_manager.broadcast({
                    "type": "agents_list",
                    "agents": agent_registry.list_agents(),
                })
                await websocket.send_text(json.dumps({
                    "type": "status",
                    "stage": "completed",
                    "message": f"✓ Created new agent '{name}' (Model: {model})",
                    "pillColor": "green",
                }))

            elif msg_type in ("terminate_agent", "cancel_fix_code"):
                agent_id = "agent_code_fix" if msg_type == "cancel_fix_code" else data.get("agentId")
                if agent_id:
                    await command_queue.terminate_agent_task(agent_id)
                    stopped_agent = agent_registry.stop_agent_task(agent_id)
                    agent_registry.update_agent_status("agent_ceo", "idle", message="Ready")
                    await ws_manager.broadcast({
                        "type": "cursor_move",
                        "visible": False,
                        "target": {"x": 0, "y": 0},
                        "label": "",
                    })
                    await ws_manager.broadcast({
                        "type": "agent_connector",
                        "from_id": "agent_ceo",
                        "to_id": "",
                        "active": False,
                    })
                    await ws_manager.broadcast({
                        "type": "agents_list",
                        "agents": agent_registry.list_agents(),
                    })
                    if agent_id == "agent_code_fix":
                        await ws_manager.broadcast({
                            "type": "code_fix_stopped",
                            "cardId": data.get("cardId", "card_c_1"),
                        })
                    if stopped_agent:
                        clean_name = re.sub(r"^[^\w\s]+\s*", "", stopped_agent.name).strip() or stopped_agent.name
                        stop_msg = f"⛔ {clean_name} coworker was stopped"
                        await ws_manager.broadcast({
                            "type": "agent_terminated",
                            "agent_id": agent_id,
                            "agent_name": clean_name,
                            "message": stop_msg,
                        })
                        await ws_manager.broadcast({
                            "type": "status",
                            "stage": "error",
                            "message": stop_msg,
                            "pillColor": "red",
                        })

            elif msg_type == "attach_skill":
                agent_id = data.get("agentId")
                skill_id = data.get("skillId")
                if agent_id and skill_id:
                    agent_registry.attach_skill_to_agent(agent_id, skill_id)
                    await ws_manager.broadcast({
                        "type": "agents_list",
                        "agents": agent_registry.list_agents(),
                    })
                    await websocket.send_text(json.dumps({
                        "type": "status",
                        "stage": "completed",
                        "message": f"✓ Attached skill '{skill_id}' to agent",
                        "pillColor": "green",
                    }))

            elif msg_type == "mcp_call":
                connector = data.get("connector", "google-calendar-mcp")
                tool = data.get("tool", "fetch_calendar_events")
                args = data.get("arguments", {})
                try:
                    result = await mcp_manager.call_tool(connector, tool, args)
                    await websocket.send_text(json.dumps({
                        "type": "mcp_result",
                        "connector": connector,
                        "tool": tool,
                        "result": result,
                    }))
                except Exception as ex:
                    await websocket.send_text(json.dumps({
                        "type": "mcp_result",
                        "connector": connector,
                        "tool": tool,
                        "error": str(ex),
                    }))

            elif msg_type == "set_google_oauth_token":
                token = data.get("token", "").strip()
                gcal = mcp_manager.connectors.get("google-calendar-mcp")
                if gcal and token:
                    gcal.set_oauth_token(token)
                    status_info = gcal.get_auth_status()
                    await ws_manager.broadcast({"type": "calendar_auth_status", **status_info})
                    await websocket.send_text(json.dumps({
                        "type": "status",
                        "stage": "completed",
                        "message": "✓ Google Calendar OAuth token saved — live Calendar app sync enabled!",
                        "pillColor": "green",
                    }))

            elif msg_type == "create_calendar_event_mcp":
                await _process_create_calendar_event(data)

            elif msg_type == "cancel_calendar_create":
                agent_registry.update_agent_status("agent_calendar", "idle", message="Ready", clear_output=True)
                agent_registry.update_agent_status("agent_ceo", "idle", message="Ready")
                await ws_manager.broadcast({
                    "type": "agent_connector",
                    "from_id": "agent_ceo",
                    "to_id": "",
                    "active": False,
                })
                await ws_manager.broadcast({
                    "type": "agent_hierarchy_update",
                    "event": "ceo_idle",
                    "agents": agent_registry.list_agents(),
                })

            elif msg_type == "command":
                prompt = data.get("prompt", "")
                selected = data.get("selectedElements", [])
                active_code = data.get("activeCode")
                if isinstance(active_code, str) and active_code.strip():
                    KNOWN_C_CARDS["card_c_1"] = active_code
                if prompt.strip():
                    sub_prompts = decision_plugin.split_compound_prompt(prompt)
                    for sub_p in sub_prompts:
                        _, was_busy = await command_queue.enqueue(
                            "command",
                            sub_p,
                            {"prompt": sub_p, "selected": selected, "active_code": active_code},
                        )
                        if was_busy:
                            logger.info(f"[CommandQueue] Queued prompt while busy: '{sub_p[:60]}'")

            elif msg_type == "cancel_queued_task":
                task_id = data.get("taskId", "")
                if task_id:
                    await command_queue.cancel_task(task_id)

            elif msg_type == "dismiss_meeting_prompt":
                event_id = data.get("eventId", "")
                if event_id:
                    calendar_plugin.mark_event_opened(event_id, dismissed=True)

            elif msg_type == "lint_code":
                code = data.get("code", "")
                card_id = data.get("cardId", "card_c_1")
                if code.strip():
                    KNOWN_C_CARDS[card_id] = code
                diag = await code_lint_plugin.lint_c_code(code, card_id=card_id)
                await websocket.send_text(json.dumps({
                    "type": "code_diagnostics",
                    **diag,
                }))

            elif msg_type == "fix_code":
                await command_queue.enqueue("fix_code", f"Fix C Code ({data.get('cardId', 'card_c_1')})", data)

            elif msg_type == "stage_meet":
                event_id = data.get("eventId", "evt_sprint_review")
                evt = calendar_plugin.get_event_by_id_or_title(event_id)
                if evt:
                    calendar_plugin.mark_event_opened(evt["id"], dismissed=False)
                    agent_registry.update_agent_status("agent_ceo", "decision", message="Decision (10ms): Staging browser meeting workspace")
                    await websocket.send_text(json.dumps({
                        "type": "agent_hierarchy_update",
                        "event": "ceo_decision",
                        "agents": agent_registry.list_agents(),
                    }))
                    await websocket.send_text(json.dumps({
                        "type": "agent_connector",
                        "from_id": "agent_ceo",
                        "to_id": "agent_calendar",
                        "active": True,
                    }))
                    await websocket.send_text(json.dumps({
                        "type": "cursor_move",
                        "target": {"x": evt.get("x", 60), "y": evt.get("y", 635)},
                        "label": f"✦ CEO Agent: Staging {evt['title']}",
                    }))
                    staged = await browser_plugin.stage_meeting(evt)
                    calendar_plugin.mark_event_staged(evt["id"], staged["pid"])
                    await websocket.send_text(json.dumps({
                        "type": "tab_staged",
                        "eventId": evt["id"],
                        "pid": staged["pid"],
                        "badge": staged["badge"],
                        "summary": staged["summary"],
                        "tabs": staged["staged_tabs"],
                    }))
                    agent_registry.update_agent_status(
                        "agent_calendar",
                        "completed",
                        message=f"✓ {staged['summary']}",
                        output={"summary": staged["summary"], "type": "calendar", "details": f"Staged {len(staged['staged_tabs'])} workspace tabs under TabBudgetSemaphore(3)"},
                    )
                    agent_registry.update_agent_status("agent_ceo", "idle", message="Ready")
                    schedule_worker_reset("agent_calendar", delay_seconds=5.0)
                    await ws_manager.broadcast({
                        "type": "agent_connector",
                        "from_id": "agent_ceo",
                        "to_id": "",
                        "active": False,
                    })
                    await websocket.send_text(json.dumps({
                        "type": "agent_hierarchy_update",
                        "event": "ceo_idle",
                        "agents": agent_registry.list_agents(),
                    }))
                    await websocket.send_text(json.dumps({
                        "type": "status",
                        "stage": "completed",
                        "message": f"✓ {staged['summary']}",
                        "pillColor": "green",
                    }))

            elif msg_type == "sentinel_test":
                agent_registry.update_agent_status("agent_ceo", "decision", message="Decision (9ms): Resource contention check -> Deadlock Sentinel")
                await websocket.send_text(json.dumps({
                    "type": "agent_hierarchy_update",
                    "event": "ceo_decision",
                    "agents": agent_registry.list_agents(),
                }))
                await websocket.send_text(json.dumps({
                    "type": "agent_connector",
                    "from_id": "agent_ceo",
                    "to_id": "agent_sentinel",
                    "active": True,
                }))
                await websocket.send_text(json.dumps({
                    "type": "cursor_move",
                    "target": {"x": 60, "y": 635},
                    "label": "✦ CEO Agent: Deadlock Sentinel Resolving Conflict",
                }))
                res = await sentinel_daemon.simulate_deadlock()
                await websocket.send_text(json.dumps({
                    "type": "deadlock_resolved",
                    **res,
                }))
                agent_registry.update_agent_status(
                    "agent_sentinel",
                    "completed",
                    message=res["summary"],
                    output={"summary": res["summary"], "type": "sentinel", "details": res.get("preemption_action", "")},
                )
                agent_registry.update_agent_status("agent_ceo", "idle", message="Ready")
                await websocket.send_text(json.dumps({
                    "type": "agent_hierarchy_update",
                    "event": "ceo_idle",
                    "agents": agent_registry.list_agents(),
                }))
                await websocket.send_text(json.dumps({
                    "type": "status",
                    "stage": "completed",
                    "message": res["summary"],
                    "pillColor": "green",
                }))

            elif msg_type == "rollback":
                res = action_journal.rollback_latest()
                if res:
                    await websocket.send_text(json.dumps({
                        "type": "rollback_completed",
                        **res,
                    }))
                    await websocket.send_text(json.dumps({
                        "type": "status",
                        "stage": "completed",
                        "message": f"✓ {res['summary']}",
                        "pillColor": "green",
                    }))
                else:
                    await websocket.send_text(json.dumps({
                        "type": "status",
                        "stage": "completed",
                        "message": "✓ Action Journal: No actions to rollback.",
                        "pillColor": "green",
                    }))

    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception as e:
        logger.error(f"[WebSocket] Exception: {e}")
        ws_manager.disconnect(websocket)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.app:app", host=HOST, port=PORT, reload=True, app_dir=str(_PROJECT_ROOT))


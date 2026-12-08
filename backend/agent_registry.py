import logging
from typing import Dict, Any, List, Optional
from .skills.skills_registry import skills_registry

logger = logging.getLogger("sys1.agents")


class AgentInstance:
    def __init__(
        self,
        agent_id: str,
        name: str,
        role: str,
        model: str,
        x: int,
        y: int,
        width: int = 340,
        height: int = 160,
        color_theme: str = "purple",
        skills: Optional[List[str]] = None,
        is_ceo: bool = False,
    ):
        self.agent_id = agent_id
        self.name = name
        self.role = role
        self.model = model
        self.x = x
        self.y = y
        self.width = width
        self.height = height
        self.color_theme = color_theme
        self.skills = skills or []
        self.is_ceo = is_ceo
        self.status: str = "idle"  # idle | decision | buffering | completed
        self.last_status_message: str = "Ready"
        self.active_skill_step: Optional[str] = None
        self.last_output: Optional[Dict[str, Any]] = None

    def add_skill(self, skill_id: str):
        if skill_id not in self.skills:
            self.skills.append(skill_id)
            logger.info(f"[AgentInstance] Attached skill '{skill_id}' to agent '{self.name}'")

    def to_dict(self) -> Dict[str, Any]:
        attached_skills_data = []
        for s_id in self.skills:
            sk = skills_registry.get_skill(s_id)
            if sk:
                attached_skills_data.append(sk.to_dict())
            else:
                attached_skills_data.append({"skill_id": s_id, "name": s_id, "steps": []})

        return {
            "id": self.agent_id,
            "name": self.name,
            "role": self.role,
            "model": self.model,
            "x": self.x,
            "y": self.y,
            "width": self.width,
            "height": self.height,
            "color_theme": self.color_theme,
            "is_ceo": self.is_ceo,
            "skills": self.skills,
            "attached_skills": attached_skills_data,
            "status": self.status,
            "last_status_message": self.last_status_message,
            "active_skill_step": self.active_skill_step,
            "last_output": self.last_output,
        }


class AgentRegistry:
    """
    Central Agent Hub for System One Mini OS.
    Manages CEO Orchestrator, default workers, and user-created custom agents.
    """
    def __init__(self):
        self.agents: Dict[str, AgentInstance] = {}
        self._initialize_default_agents()

    def _initialize_default_agents(self):
        # 1. CEO Orchestrator (Top Hub - cleanly below Top Toolbar)
        self.register_agent(
            AgentInstance(
                agent_id="agent_ceo",
                name="✦ CEO Orchestrator",
                role="Supervisory Router & Concurrency Governor: analyzes intent and dispatches tasks via System-1",
                model="tev1:4b",
                x=520,
                y=85,
                width=380,
                height=130,
                color_theme="purple",
                skills=["sentinel-governance"],
                is_ceo=True,
            )
        )

        # 2. Code Fix Worker
        self.register_agent(
            AgentInstance(
                agent_id="agent_code_fix",
                name="🔧 Code Fix Agent",
                role="Autonomous C/Python syntax diagnostics, leak patching, and memory safety verification",
                model="qwen2.5-coder:7b",
                x=60,
                y=255,
                width=310,
                height=145,
                color_theme="amber",
                skills=["c-code-repair"],
            )
        )

        # 3. Diagram Worker
        self.register_agent(
            AgentInstance(
                agent_id="agent_diagram",
                name="📊 Diagram Architect",
                role="Mermaid architecture DSL generation and native Excalidraw vector synthesis",
                model="qwen2.5-coder:7b",
                x=390,
                y=255,
                width=310,
                height=145,
                color_theme="indigo",
                skills=["diagram-synthesis"],
            )
        )

        # 4. Calendar & Staging Worker
        self.register_agent(
            AgentInstance(
                agent_id="agent_calendar",
                name="📅 Calendar & Staging Agent",
                role="Google Calendar MCP ingestion and automated browser staging under TabBudgetSemaphore(3)",
                model="tev1:4b",
                x=720,
                y=255,
                width=310,
                height=145,
                color_theme="cyan",
                skills=["calendar-prewarm"],
            )
        )

        # 5. Sentinel Worker
        self.register_agent(
            AgentInstance(
                agent_id="agent_sentinel",
                name="🛡️ Deadlock Sentinel",
                role="Real-time concurrency queue monitoring and non-destructive lock preemption",
                model="tev1:4b",
                x=1050,
                y=255,
                width=310,
                height=145,
                color_theme="rose",
                skills=["sentinel-governance"],
            )
        )

    def register_agent(self, agent: AgentInstance):
        self.agents[agent.agent_id] = agent
        logger.info(f"[AgentRegistry] Registered agent: {agent.name} (Model: {agent.model})")

    def get_agent(self, agent_id: str) -> Optional[AgentInstance]:
        return self.agents.get(agent_id)

    def list_agents(self) -> List[Dict[str, Any]]:
        return [a.to_dict() for a in self.agents.values()]

    def create_custom_agent(
        self,
        name: str,
        role: str,
        model: str = "qwen2.5-coder:7b",
        skills: Optional[List[str]] = None,
        color_theme: str = "emerald",
    ) -> AgentInstance:
        agent_id = f"agent_custom_{len(self.agents) + 1}"
        # Layout new agent dynamically to the right of existing worker cards
        worker_count = len([a for a in self.agents.values() if not a.is_ceo])
        x_pos = 60 + worker_count * 330
        y_pos = 255
        new_agent = AgentInstance(
            agent_id=agent_id,
            name=name,
            role=role,
            model=model,
            x=x_pos,
            y=y_pos,
            width=310,
            height=145,
            color_theme=color_theme,
            skills=skills or [],
        )
        self.register_agent(new_agent)
        return new_agent

    def attach_skill_to_agent(self, agent_id: str, skill_id: str) -> bool:
        agent = self.get_agent(agent_id)
        if not agent:
            return False
        agent.add_skill(skill_id)
        return True

    def update_agent_status(
        self,
        agent_id: str,
        status: str,
        message: Optional[str] = None,
        skill_step: Optional[str] = None,
        output: Optional[Dict[str, Any]] = None,
    ):
        agent = self.get_agent(agent_id)
        if agent:
            agent.status = status
            if message:
                agent.last_status_message = message
            agent.active_skill_step = skill_step
            if output:
                agent.last_output = output


agent_registry = AgentRegistry()

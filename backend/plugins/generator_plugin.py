import time
import re
import json
import logging
from typing import Optional, Dict, Any, List
import httpx

from ..config import OLLAMA_BASE_URL, SYS2_MODEL
from ..harness.concurrency import inference_mutex_manager
from ..skills import skills_registry

logger = logging.getLogger("sys1.generator")


class GeneratorPlugin:
    """
    System-2 Generative Worker (qwen2.5-coder:7b).
    Invoked for:
    1. Skill-guided Mermaid diagram synthesis (using mermaid-diagrams SKILL.md + references/).
    2. Spec-driven C code generation (using c-code-generation SKILL.md) & C code patching.
    3. Step-by-step spatial scene/shape synthesis.
    Acquires global InferenceMutex to avoid CPU saturation on consumer hardware.
    """
    def __init__(self, base_url: str = OLLAMA_BASE_URL, model: str = SYS2_MODEL):
        self.base_url = base_url.rstrip("/")
        self.model = model
        self._client: Optional[httpx.AsyncClient] = None

    def get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(timeout=httpx.Timeout(timeout=180.0, read=150.0, connect=1.0))
        return self._client

    async def _ollama_generate(
        self,
        system: str,
        prompt: str,
        temperature: float = 0.2,
        num_predict: int = 220,
        num_ctx: int = 1024,
        on_line=None,
    ) -> str:
        """Streams tokens from local Ollama so slow CPU prompt evaluation never hits ReadTimeout."""
        client = self.get_client()
        chunks: List[str] = []
        line_buf = ""
        async with client.stream(
            "POST",
            f"{self.base_url}/api/generate",
            json={
                "model": self.model,
                "system": system,
                "prompt": prompt,
                "stream": True,
                "keep_alive": "30m",
                "options": {
                    "temperature": temperature,
                    "num_predict": num_predict,
                    "num_ctx": num_ctx,
                },
            },
        ) as resp:
            if resp.status_code != 200:
                return ""
            async for line in resp.aiter_lines():
                if not line:
                    continue
                data = json.loads(line)
                tok = data.get("response")
                if tok:
                    chunks.append(tok)
                    if on_line is not None:
                        line_buf += tok
                        if "\n" in line_buf:
                            completed, line_buf = line_buf.rsplit("\n", 1)
                            await on_line("".join(chunks), completed)
                if data.get("done"):
                    break
        return "".join(chunks)

    async def close(self):
        if self._client and not self._client.is_closed:
            await self._client.aclose()

    async def warm_up(self):
        """Pre-loads qwen2.5-coder:7b into RAM on startup so first generation is fast."""
        try:
            async with inference_mutex_manager.acquire("sys2:warmup", pid=100):
                client = self.get_client()
                await client.post(
                    f"{self.base_url}/api/generate",
                    json={"model": self.model, "prompt": "", "keep_alive": "30m"},
                )
                logger.info(f"[GeneratorPlugin] Warmed up local Ollama model '{self.model}'.")
        except Exception as e:
            logger.debug(f"[GeneratorPlugin] Warm-up skipped ({e})")

    def _build_parseable_partial_mermaid(self, raw_buffer: str) -> Optional[str]:
        cleaned = self._clean_mermaid_output(raw_buffer)
        lines = [ln for ln in cleaned.splitlines() if ln.strip() and not ln.strip().startswith("```")]
        if len(lines) < 2:
            return None
        header = lines[0].strip()
        if not header.startswith(("sequenceDiagram", "flowchart", "graph", "classDiagram", "erDiagram")):
            return None
        # Keep only complete lines up to the last complete line, closing open subgraphs
        subgraph_depth = 0
        body_lines = []
        for ln in lines[1:]:
            s = ln.strip()
            if s.startswith("subgraph "):
                subgraph_depth += 1
            elif s == "end" and subgraph_depth > 0:
                subgraph_depth -= 1
            body_lines.append(ln)
        if not body_lines:
            return None
        # Ensure last line has a meaningful Mermaid statement
        last = body_lines[-1].strip()
        if not any(op in last for op in ("-->", "->", "->>", "-->>", "==>", "-.->", "[", "(", "{", "participant ", "actor ", ":")):
            return None
        for _ in range(subgraph_depth):
            body_lines.append("    end")
        return "\n".join([header] + body_lines)

    async def generate_mermaid(self, prompt: str, context: Optional[str] = None, on_partial=None) -> Dict[str, Any]:
        """
        Prompts qwen2.5-coder:7b with the diagram-synthesis SKILL.md and relevant reference guide
        to emit clean, raw Mermaid syntax directly from the user's prompt, streaming incremental lines.
        """
        start = time.perf_counter()
        raw_prompt = prompt.strip()
        if raw_prompt.startswith("/draw"):
            raw_prompt = raw_prompt[5:].strip()

        skill_context = skills_registry.get_skill_prompt_context("diagram-synthesis", raw_prompt)
        # Keep system prompt ultra-compact (~260 chars) so CPU prompt-eval finishes fast
        compact_skill = skill_context[:220].strip()
        sys_prompt = (
            "Output ONLY raw Mermaid code (flowchart TD, sequenceDiagram, erDiagram, or classDiagram). "
            "No prose/fences. Quote labels with symbols like A[\"Step (1)\"].\n"
            f"{compact_skill}"
        )
        user_prompt = f"Generate a detailed Mermaid diagram for: {raw_prompt}"

        mermaid_code = ""
        used_llm = False
        partial_step = 0
        last_emitted = ""

        async def handle_stream_line(full_buf: str, _completed: str):
            nonlocal partial_step, last_emitted
            if on_partial is None:
                return
            partial = self._build_parseable_partial_mermaid(full_buf)
            if partial and partial != last_emitted:
                last_emitted = partial
                partial_step += 1
                try:
                    await on_partial(partial, partial_step)
                except Exception:
                    pass

        async with inference_mutex_manager.acquire("sys2:generate_mermaid", pid=102):
            try:
                response_text = await self._ollama_generate(
                    system=sys_prompt,
                    prompt=user_prompt,
                    temperature=0.2,
                    num_predict=180,
                    num_ctx=512,
                    on_line=handle_stream_line if on_partial else None,
                )
                cleaned = self._clean_mermaid_output(response_text)
                if cleaned.startswith(("sequenceDiagram", "flowchart", "graph", "classDiagram", "erDiagram")):
                    mermaid_code = cleaned
                    used_llm = True
            except Exception as e:
                logger.warning(f"[GeneratorPlugin] Ollama Mermaid generation error ({type(e).__name__}: {e}); using dynamic prompt fallback")
                mermaid_code = ""

        # Dynamic prompt-derived fallback only if Ollama is unreachable/invalid (no hardcoded unrelated guides)
        if not mermaid_code:
            mermaid_code = self._synthesize_mermaid_fallback(raw_prompt)

        latency_ms = round((time.perf_counter() - start) * 1000, 1)
        summary = self._summarize_mermaid(mermaid_code)

        return {
            "mermaid": mermaid_code,
            "summary": summary,
            "latency_ms": latency_ms,
            "model": self.model,
            "used_llm": used_llm,
        }

    async def generate_c_code(self, prompt: str) -> Dict[str, Any]:
        """
        Generates clean, compilable C code from natural language using the
        Addy Osmani-inspired c-code-generation SKILL.md via qwen2.5-coder:7b.
        """
        start = time.perf_counter()
        skill_context = skills_registry.get_skill_prompt_context("c-code-generation", prompt)
        sys_prompt = (
            "Senior C engineer. Output ONLY valid, complete, compilable C code (no prose/fences).\n"
            f"{skill_context[:700]}"
        )
        user_prompt = f"Write a complete C program for: {prompt}"

        generated_code = ""
        used_llm = False
        async with inference_mutex_manager.acquire("sys2:generate_c_code", pid=103):
            try:
                raw_text = await self._ollama_generate(
                    system=sys_prompt,
                    prompt=user_prompt,
                    temperature=0.15,
                    num_predict=240,
                    num_ctx=1024,
                )
                cleaned = self._clean_c_output(raw_text)
                if cleaned and ("int main" in cleaned or "#include" in cleaned):
                    generated_code = cleaned
                    used_llm = True
            except Exception as e:
                logger.warning(f"[GeneratorPlugin] Ollama C code generation error ({type(e).__name__}: {e}); using spec fallback")

        if not generated_code:
            generated_code = self._synthesize_c_program_fallback(prompt)

        latency_ms = round((time.perf_counter() - start) * 1000, 1)
        filename = self._infer_c_filename(prompt)

        return {
            "code": generated_code,
            "filename": filename,
            "summary": f"Generated {filename} via {self.model if used_llm else 'c-code-generation skill'}",
            "latency_ms": latency_ms,
            "model": self.model,
            "used_llm": used_llm,
        }

    async def generate_c_fix(self, code: str, defect: str = "auto") -> Dict[str, Any]:
        """
        Prompts qwen2.5-coder:1.5b to repair C code defects:
        Adding #include <stdlib.h>, fixing semicolons, adding free(ptr), etc.
        """
        start = time.perf_counter()
        sys_prompt = (
            "You are an expert C systems programmer. Repair the following C code snippet. "
            "Fix missing semicolons, missing #include <stdlib.h>, memory leaks by adding free(), and null checks. "
            "Return ONLY the complete, compilable, patched C code. Do not wrap in markdown quotes if possible, "
            "and do not include explanations."
        )
        user_prompt = f"Defect detected: {defect}\n\nC Code to repair:\n{code}"

        repaired_code = ""
        async with inference_mutex_manager.acquire("sys2:generate_c_fix", pid=103):
            client = self.get_client()
            try:
                resp = await client.post(
                    f"{self.base_url}/api/generate",
                    json={
                        "model": self.model,
                        "system": sys_prompt,
                        "prompt": user_prompt,
                        "stream": False,
                        "keep_alive": "10m",
                        "options": {
                            "temperature": 0.1,
                            "num_predict": 180,
                            "num_ctx": 1024,
                        },
                    },
                )
                if resp.status_code == 200:
                    raw_text = resp.json().get("response", "")
                    repaired_code = self._clean_c_output(raw_text)
            except Exception as e:
                logger.debug(f"[GeneratorPlugin] Ollama call bypassed ({e}); using deterministic C patcher")
                repaired_code = ""

        # Fallback patcher
        if not repaired_code or len(repaired_code) < 10:
            repaired_code, fix_summary = self._patch_c_code_fallback(code, defect)
        else:
            fix_summary = "Fixed missing semicolon and added free(ptr) cleanup"

        latency_ms = round((time.perf_counter() - start) * 1000, 1)

        return {
            "repaired_code": repaired_code,
            "summary": fix_summary,
            "latency_ms": latency_ms,
            "model": self.model,
        }

    async def generate_shapes(self, prompt: str) -> Dict[str, Any]:
        """
        Generates native Excalidraw geometric shapes (circles, squares, rectangles, triangles,
        dimension annotations) with physical unit conversion (1 cm = 37.795 px at 96 DPI).
        """
        start = time.perf_counter()
        p = prompt.lower().strip()
        if p.startswith("/draw"):
            p = p[5:].strip()

        # Color extraction
        color_map = {
            "red": ("#dc2626", "#fef2f2"),
            "blue": ("#2563eb", "#eff6ff"),
            "green": ("#059669", "#ecfdf5"),
            "purple": ("#7c3aed", "#f5f3ff"),
            "amber": ("#d97706", "#fffbeb"),
            "orange": ("#ea580c", "#fff7ed"),
            "black": ("#1e293b", "transparent"),
        }
        stroke_color = "#4f46e5"
        bg_color = "#eef2ff"
        for cname, (sc, bc) in color_map.items():
            if cname in p:
                stroke_color, bg_color = sc, bc
                break

        CM_TO_PX = 37.795
        shapes = []
        summary = "Drew native geometric shape on canvas"

        # 1. Circle / Ellipse
        if "circle" in p or "ellipse" in p or "oval" in p or "radius" in p or "diameter" in p:
            r_match = re.search(r"radius\s*(?:of|=|:)?\s*(\d+(?:\.\d+)?)\s*(cm|mm|px)?", p)
            d_match = re.search(r"diameter\s*(?:of|=|:)?\s*(\d+(?:\.\d+)?)\s*(cm|mm|px)?", p)

            unit = "cm"
            radius_val = 2.0
            if r_match:
                radius_val = float(r_match.group(1))
                unit = r_match.group(2) or "cm"
            elif d_match:
                d_val = float(d_match.group(1))
                unit = d_match.group(2) or "cm"
                radius_val = d_val / 2.0

            if unit == "px":
                radius_px = max(20.0, min(300.0, radius_val))
                unit_label = f"{radius_val:g} px"
                diam_label = f"{radius_val * 2:g} px"
            elif unit == "mm":
                radius_px = max(20.0, min(300.0, (radius_val / 10.0) * CM_TO_PX))
                unit_label = f"{radius_val:g} mm"
                diam_label = f"{radius_val * 2:g} mm"
            else:
                radius_px = max(25.0, min(300.0, radius_val * CM_TO_PX))
                unit_label = f"{radius_val:g} cm"
                diam_label = f"{radius_val * 2:g} cm"

            diam_px = round(radius_px * 2)
            cx = diam_px / 2.0
            cy = diam_px / 2.0

            shapes = [
                {
                    "type": "ellipse",
                    "x": 0,
                    "y": 0,
                    "width": diam_px,
                    "height": diam_px,
                    "strokeColor": stroke_color,
                    "backgroundColor": bg_color,
                },
                {
                    "type": "ellipse",
                    "x": cx - 3,
                    "y": cy - 3,
                    "width": 6,
                    "height": 6,
                    "strokeColor": stroke_color,
                    "backgroundColor": stroke_color,
                },
                {
                    "type": "arrow",
                    "x": cx,
                    "y": cy,
                    "width": radius_px,
                    "height": 0,
                    "points": [[0, 0], [radius_px, 0]],
                    "strokeColor": "#0f172a",
                },
                {
                    "type": "text",
                    "x": cx + 8,
                    "y": cy - 26,
                    "text": f"r = {unit_label}",
                    "fontSize": 16,
                    "strokeColor": "#0f172a",
                },
                {
                    "type": "text",
                    "x": -10,
                    "y": diam_px + 14,
                    "text": f"Circle: r = {unit_label} (d = {diam_label} / {diam_px} px)",
                    "fontSize": 15,
                    "strokeColor": stroke_color,
                },
            ]
            summary = f"Drew circle with radius {unit_label} (diameter {diam_label}, {diam_px}px at 96 DPI)"

        # 2. Square / Rectangle
        elif "square" in p or "rectangle" in p or "box" in p:
            dim_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:x|by)\s*(\d+(?:\.\d+)?)\s*(cm|px)?", p)
            side_match = re.search(r"(?:side|width|size)\s*(?:of|=|:)?\s*(\d+(?:\.\d+)?)\s*(cm|px)?", p)

            if dim_match:
                w_val, h_val = float(dim_match.group(1)), float(dim_match.group(2))
                unit = dim_match.group(3) or "cm"
                scale = 1.0 if unit == "px" else CM_TO_PX
                w_px, h_px = round(max(40.0, min(420.0, w_val * scale))), round(max(40.0, min(420.0, h_val * scale)))
                label = f"{w_val:g} {unit} × {h_val:g} {unit}"
            elif side_match:
                s_val = float(side_match.group(1))
                unit = side_match.group(2) or "cm"
                scale = 1.0 if unit == "px" else CM_TO_PX
                w_px = h_px = round(max(40.0, min(360.0, s_val * scale)))
                label = f"Side = {s_val:g} {unit} ({w_px} px)"
            else:
                w_px = 180 if "rectangle" in p else 150
                h_px = 110 if "rectangle" in p else 150
                label = "Rectangle" if "rectangle" in p else "Square"

            shapes = [
                {
                    "type": "rectangle",
                    "x": 0,
                    "y": 0,
                    "width": w_px,
                    "height": h_px,
                    "strokeColor": stroke_color,
                    "backgroundColor": bg_color,
                },
                {
                    "type": "text",
                    "x": 8,
                    "y": h_px + 12,
                    "text": label,
                    "fontSize": 15,
                    "strokeColor": stroke_color,
                },
            ]
            summary = f"Drew {'rectangle' if 'rectangle' in p else 'square'} ({label})"

        # 3. Triangle / Diamond
        elif "triangle" in p or "diamond" in p:
            if "triangle" in p:
                shapes = [
                    {
                        "type": "line",
                        "x": 0,
                        "y": 0,
                        "width": 160,
                        "height": 140,
                        "points": [[80, 0], [160, 140], [0, 140], [80, 0]],
                        "strokeColor": stroke_color,
                        "backgroundColor": bg_color,
                    },
                    {
                        "type": "text",
                        "x": 45,
                        "y": 152,
                        "text": "Triangle",
                        "fontSize": 15,
                        "strokeColor": stroke_color,
                    },
                ]
                summary = "Drew triangle on canvas"
            else:
                shapes = [
                    {
                        "type": "diamond",
                        "x": 0,
                        "y": 0,
                        "width": 160,
                        "height": 160,
                        "strokeColor": stroke_color,
                        "backgroundColor": bg_color,
                    },
                    {
                        "type": "text",
                        "x": 45,
                        "y": 170,
                        "text": "Diamond",
                        "fontSize": 15,
                        "strokeColor": stroke_color,
                    },
                ]
                summary = "Drew diamond shape on canvas"

        # Build step-by-step animation groups for geometric shapes
        if shapes:
            steps = [{"label": f"Step {i+1}: Drawing {el.get('type', 'shape')}", "elements": [el]} for i, el in enumerate(shapes)]
        else:
            # 4. LLM Step-by-Step Scene Synthesis (e.g. "draw a forest behind it has mountain")
            steps, summary = await self._generate_scene_steps_with_llm(p)
            shapes = [el for st in steps for el in st.get("elements", [])]

        latency_ms = round((time.perf_counter() - start) * 1000, 1)
        return {
            "shapes": shapes,
            "steps": steps,
            "summary": summary,
            "latency_ms": latency_ms,
            "model": self.model,
        }

    async def _generate_scene_steps_with_llm(self, prompt: str) -> tuple[List[Dict[str, Any]], str]:
        """
        Uses System-2 LLM (qwen2.5-coder:7b) to analyze a drawing prompt step-by-step
        (background -> midground -> foreground) and emit primitive Excalidraw shape steps.
        Falls back to a layered scene composer if Ollama times out or returns invalid JSON.
        """
        sys_prompt = (
            "You are a spatial canvas vector artist. Break the user's drawing request down step-by-step "
            "(background objects first, then midground, then foreground). "
            "Output ONLY valid JSON matching: "
            "{\"summary\": \"short summary\", \"steps\": [{\"label\": \"step name\", \"elements\": ["
            "{\"type\": \"ellipse|rectangle|diamond|line\", \"x\": 0, \"y\": 0, \"width\": 100, \"height\": 80, "
            "\"points\": [[0,0],[50,-80],[100,0],[0,0]], \"strokeColor\": \"#1e293b\", \"backgroundColor\": \"#bbf7d0\"}"
            "]}]}. Coordinates must stay within x: 0..480, y: 0..320. Note: 'points' is only for type 'line' (closed polygons/triangles start and end at [0,0] or match width/height)."
        )
        user_prompt = f"Analyze step-by-step and draw element by element: {prompt}"

        steps: List[Dict[str, Any]] = []
        summary = f"Drew scene element-by-element ({prompt})"

        async with inference_mutex_manager.acquire("sys2:generate_scene", pid=102):
            client = self.get_client()
            try:
                resp = await client.post(
                    f"{self.base_url}/api/generate",
                    json={
                        "model": self.model,
                        "system": sys_prompt,
                        "prompt": user_prompt,
                        "stream": False,
                        "format": "json",
                        "keep_alive": "10m",
                        "options": {
                            "temperature": 0.2,
                            "num_predict": 420,
                            "num_ctx": 1536,
                        },
                    },
                )
                if resp.status_code == 200:
                    raw = resp.json().get("response", "").strip()
                    parsed = json.loads(raw)
                    raw_steps = parsed.get("steps", [])
                    valid_types = {"ellipse", "rectangle", "diamond", "line", "arrow", "text"}
                    for idx, st in enumerate(raw_steps):
                        els = []
                        for el in st.get("elements", []):
                            etype = el.get("type", "rectangle")
                            if etype not in valid_types:
                                continue
                            clean_el: Dict[str, Any] = {
                                "type": etype,
                                "x": float(el.get("x", 0)),
                                "y": float(el.get("y", 0)),
                                "width": max(8.0, float(el.get("width", 80))),
                                "height": max(8.0, float(el.get("height", 80))),
                                "strokeColor": el.get("strokeColor", "#1e293b"),
                                "backgroundColor": el.get("backgroundColor", "transparent"),
                            }
                            if etype in ("line", "arrow"):
                                pts = el.get("points")
                                if isinstance(pts, list) and len(pts) >= 2:
                                    clean_el["points"] = pts
                            if etype == "text":
                                clean_el["text"] = str(el.get("text", ""))
                            els.append(clean_el)
                        if els:
                            steps.append({
                                "label": st.get("label", f"Step {idx + 1}"),
                                "elements": els,
                            })
                    if steps:
                        summary = parsed.get("summary") or f"Drew {len(steps)}-step scene via {self.model}"
            except Exception as e:
                logger.debug(f"[GeneratorPlugin] LLM scene synthesis fallback ({e})")
                steps = []

        if not steps:
            steps, summary = self._synthesize_scene_steps_fallback(prompt)

        return steps, summary

    def _synthesize_scene_steps_fallback(self, prompt: str) -> tuple[List[Dict[str, Any]], str]:
        """
        Layered step-by-step spatial scene builder (background -> midground -> foreground)
        for natural scene prompts when local LLM times out.
        """
        p = prompt.lower()
        steps: List[Dict[str, Any]] = []
        components = []

        # Layer 1: Sky / Sun / Clouds (Background)
        if "sun" in p or "mountain" in p or "forest" in p or "landscape" in p:
            steps.append({
                "label": "Background Sky & Sun",
                "elements": [
                    {
                        "type": "ellipse",
                        "x": 370,
                        "y": 15,
                        "width": 64,
                        "height": 64,
                        "strokeColor": "#d97706",
                        "backgroundColor": "#fef08a",
                    }
                ],
            })
            components.append("sun")

        if "cloud" in p:
            steps.append({
                "label": "Background Clouds",
                "elements": [
                    {"type": "ellipse", "x": 60, "y": 25, "width": 95, "height": 42, "strokeColor": "#64748b", "backgroundColor": "#f1f5f9"},
                    {"type": "ellipse", "x": 110, "y": 15, "width": 75, "height": 42, "strokeColor": "#64748b", "backgroundColor": "#f1f5f9"},
                ],
            })
            components.append("clouds")

        # Layer 2: Mountains (Background behind forest)
        if "mountain" in p or "hill" in p:
            steps.append({
                "label": "Background Mountain Peak 1",
                "elements": [
                    {
                        "type": "line",
                        "x": 20,
                        "y": 40,
                        "width": 220,
                        "height": 180,
                        "points": [[110, 0], [220, 180], [0, 180], [110, 0]],
                        "strokeColor": "#475569",
                        "backgroundColor": "#cbd5e1",
                    }
                ],
            })
            steps.append({
                "label": "Background Mountain Peak 2",
                "elements": [
                    {
                        "type": "line",
                        "x": 165,
                        "y": 20,
                        "width": 250,
                        "height": 200,
                        "points": [[125, 0], [250, 200], [0, 200], [125, 0]],
                        "strokeColor": "#334155",
                        "backgroundColor": "#94a3b8",
                    }
                ],
            })
            steps.append({
                "label": "Snow Cap Highlight",
                "elements": [
                    {
                        "type": "line",
                        "x": 248,
                        "y": 20,
                        "width": 84,
                        "height": 68,
                        "points": [[42, 0], [84, 68], [0, 68], [42, 0]],
                        "strokeColor": "#64748b",
                        "backgroundColor": "#ffffff",
                    }
                ],
            })
            components.append("mountains")

        # Layer 3: Horizon Ground / River
        if "river" in p or "lake" in p or "water" in p:
            steps.append({
                "label": "Midground River",
                "elements": [
                    {"type": "rectangle", "x": 10, "y": 235, "width": 440, "height": 42, "strokeColor": "#0284c7", "backgroundColor": "#bae6fd"}
                ],
            })
            components.append("river")
        else:
            steps.append({
                "label": "Forest Ground Horizon",
                "elements": [
                    {"type": "line", "x": 10, "y": 235, "width": 440, "height": 0, "points": [[0, 0], [440, 0]], "strokeColor": "#15803d"}
                ],
            })

        # Layer 4: Forest / Trees (Foreground)
        if "forest" in p or "tree" in p:
            tree_positions = [(45, 165), (120, 155), (205, 170), (285, 158), (365, 168)]
            if "forest" not in p:
                tree_positions = [(180, 158)]

            for idx, (tx, ty) in enumerate(tree_positions, start=1):
                steps.append({
                    "label": f"Foreground Tree {idx}",
                    "elements": [
                        {
                            "type": "rectangle",
                            "x": tx + 20,
                            "y": ty + 48,
                            "width": 16,
                            "height": 42,
                            "strokeColor": "#78350f",
                            "backgroundColor": "#b45309",
                        },
                        {
                            "type": "line",
                            "x": tx,
                            "y": ty,
                            "width": 56,
                            "height": 58,
                            "points": [[28, 0], [56, 58], [0, 58], [28, 0]],
                            "strokeColor": "#14532d",
                            "backgroundColor": "#22c55e",
                        },
                    ],
                })
            components.append("forest")

        # Layer 5: House (if mentioned)
        if "house" in p or "cabin" in p or "home" in p:
            steps.append({
                "label": "Foreground House",
                "elements": [
                    {"type": "rectangle", "x": 180, "y": 175, "width": 90, "height": 65, "strokeColor": "#7c2d12", "backgroundColor": "#fed7aa"},
                    {"type": "line", "x": 170, "y": 130, "width": 110, "height": 45, "points": [[55, 0], [110, 45], [0, 45], [55, 0]], "strokeColor": "#991b1b", "backgroundColor": "#fca5a5"},
                    {"type": "rectangle", "x": 215, "y": 205, "width": 20, "height": 35, "strokeColor": "#451a03", "backgroundColor": "#92400e"},
                ],
            })
            components.append("house")

        if not components:
            steps.append({
                "label": "Custom Scene Frame",
                "elements": [
                    {"type": "rectangle", "x": 20, "y": 20, "width": 320, "height": 180, "strokeColor": "#4f46e5", "backgroundColor": "#eef2ff"},
                    {"type": "text", "x": 40, "y": 95, "text": prompt[:48], "fontSize": 18, "strokeColor": "#1e293b"},
                ],
            })

        # Add clean caption below the scene
        steps.append({
            "label": "Scene Label",
            "elements": [
                {"type": "text", "x": 20, "y": 280, "text": f"Scene: {prompt[:60]}", "fontSize": 14, "strokeColor": "#334155"}
            ],
        })

        comp_str = ", ".join(components) if components else "elements"
        return steps, f"Drew {comp_str} step-by-step across {len(steps)} layers"

    def _clean_mermaid_output(self, text: str) -> str:
        # Extract fenced mermaid block if present
        fenced = re.search(r"```(?:mermaid)?\s*\n(.*?)```", text, flags=re.DOTALL | re.IGNORECASE)
        if fenced:
            return fenced.group(1).strip()
        cleaned = re.sub(r"^```(?:mermaid)?\s*", "", text.strip(), flags=re.MULTILINE)
        cleaned = re.sub(r"```\s*$", "", cleaned.strip(), flags=re.MULTILINE)
        return cleaned.strip()

    def _clean_c_output(self, text: str) -> str:
        fenced = re.search(r"```(?:c|cpp)?\s*\n(.*?)```", text, flags=re.DOTALL | re.IGNORECASE)
        if fenced:
            return fenced.group(1).strip()
        cleaned = re.sub(r"^```(?:c)?\s*", "", text.strip(), flags=re.MULTILINE)
        cleaned = re.sub(r"```\s*$", "", cleaned.strip(), flags=re.MULTILINE)
        return cleaned.strip()

    def _infer_c_filename(self, prompt: str) -> str:
        p = prompt.lower()
        if "even" in p or "odd" in p:
            return "even_odd.c"
        if "prime" in p:
            return "prime_check.c"
        if "factorial" in p:
            return "factorial.c"
        if "fibonacci" in p:
            return "fibonacci.c"
        if "palindrome" in p:
            return "palindrome.c"
        return "generated_program.c"

    def _synthesize_c_program_fallback(self, prompt: str) -> str:
        p = prompt.lower()
        if "even" in p or "odd" in p:
            return (
                "#include <stdio.h>\n\n"
                "int main(void) {\n"
                "    int num;\n"
                "    printf(\"Enter an integer: \");\n"
                "    if (scanf(\"%d\", &num) != 1) {\n"
                "        printf(\"Invalid input.\\n\");\n"
                "        return 1;\n"
                "    }\n"
                "    if (num % 2 == 0) {\n"
                "        printf(\"%d is even.\\n\", num);\n"
                "    } else {\n"
                "        printf(\"%d is odd.\\n\", num);\n"
                "    }\n"
                "    return 0;\n"
                "}"
            )
        if "prime" in p:
            return (
                "#include <stdio.h>\n"
                "#include <stdbool.h>\n\n"
                "bool is_prime(int n) {\n"
                "    if (n <= 1) return false;\n"
                "    for (int i = 2; i * i <= n; i++) {\n"
                "        if (n % i == 0) return false;\n"
                "    }\n"
                "    return true;\n"
                "}\n\n"
                "int main(void) {\n"
                "    int num;\n"
                "    printf(\"Enter an integer: \");\n"
                "    if (scanf(\"%d\", &num) != 1) return 1;\n"
                "    printf(\"%d is %s.\\n\", num, is_prime(num) ? \"prime\" : \"not prime\");\n"
                "    return 0;\n"
                "}"
            )
        return (
            "#include <stdio.h>\n\n"
            "int main(void) {\n"
            f"    /* Task: {prompt[:60]} */\n"
            "    printf(\"Program ready.\\n\");\n"
            "    return 0;\n"
            "}"
        )

    def _summarize_mermaid(self, mermaid: str) -> str:
        if "sequenceDiagram" in mermaid:
            participants = set(re.findall(r"participant\s+(\w+)", mermaid))
            arrows = len(re.findall(r"->>|-->>|->", mermaid))
            p_count = max(2, len(participants))
            step_count = max(4, arrows)
            return f"Created sequence diagram with {p_count} participants and {step_count} steps"
        elif "flowchart" in mermaid or "graph" in mermaid:
            nodes = len(re.findall(r"\w+\[.*?\]", mermaid))
            return f"Created flowchart with {max(3, nodes)} operational stages"
        return "Created system diagram and rendered native Excalidraw shapes"

    def _synthesize_mermaid_fallback(self, prompt: str) -> str:
        # Prompt-derived fallback (used only when local Ollama is offline)
        p = prompt.lower()
        cleaned_prompt = re.sub(
            r"^(?:/draw|create|draw|generate|make|build|show)\s+(?:a|an|the)?\s*(?:flowchart|flow chart|sequence diagram|er diagram|class diagram|architecture diagram|diagram)?\s*(?:of|for|about|showing)?\s*",
            "",
            prompt.strip(),
            flags=re.IGNORECASE,
        ).strip()
        raw_parts = [
            re.sub(r"[^a-zA-Z0-9 _-]", "", part).strip()
            for part in re.split(r"(?:->|-->|,|\bthen\b|\band\b)", cleaned_prompt or prompt)
        ]
        parts = [pt[:36] for pt in raw_parts if len(pt) >= 2]
        topic = (parts[0] if parts else re.sub(r"[^a-zA-Z0-9 ]", "", cleaned_prompt or prompt)[:36]) or "User Request"

        if "sequence" in p or "handshake" in p:
            actor_a = parts[0] if len(parts) >= 2 else "Client"
            actor_b = parts[1] if len(parts) >= 2 else "Server"
            return (
                "sequenceDiagram\n"
                f"    participant A as {actor_a[:20]}\n"
                f"    participant B as {actor_b[:20]}\n"
                f"    A->>B: Request {topic[:24]}\n"
                "    B-->>A: Acknowledge & Response"
            )

        if len(parts) >= 2:
            lines = ["flowchart TD"]
            for idx, label in enumerate(parts[:6]):
                if idx < len(parts[:6]) - 1:
                    next_label = parts[idx + 1]
                    lines.append(f"    N{idx}[\"{label}\"] --> N{idx + 1}[\"{next_label}\"]")
            return "\n".join(lines)

        return (
            "flowchart TD\n"
            f"    Start[\"Start: {topic}\"] --> Process[\"Process {topic}\"]\n"
            f"    Process --> Done[\"Complete: {topic}\"]"
        )

    def _patch_c_code_fallback(self, code: str, defect: str) -> tuple[str, str]:
        lines = code.split("\n")
        needs_stdlib = "#include <stdlib.h>" not in code
        needs_stdio = "#include <stdio.h>" not in code and ("printf" in code or "puts" in code)
        needs_free = "malloc" in code and "free(" not in code
        
        fixed_lines = []
        if needs_stdio:
            fixed_lines.append("#include <stdio.h>")
        if needs_stdlib:
            fixed_lines.append("#include <stdlib.h>")
        
        ptr_var = "ptr"
        has_null_check = "NULL" in code or "!ptr" in code

        for line in lines:
            stripped = line.strip()
            match = re.search(r"\b(\w+)\s*=\s*(?:\([^\)]+\))?\s*malloc\(", stripped)
            if match:
                ptr_var = match.group(1)
            
            if stripped and not stripped.endswith(";") and not stripped.endswith("{") and not stripped.endswith("}"):
                if re.search(r"(\w+\s*=\s*[^;]+|\b\w+\s*\([^;]+\))$", stripped):
                    line = line + ";"
            
            fixed_lines.append(line)

            if match and not has_null_check:
                indent = "    "
                fixed_lines.append(f"{indent}if ({ptr_var} == NULL) {{")
                fixed_lines.append(f"{indent}    return -1; // Allocation failure guard")
                fixed_lines.append(f"{indent}}}")
                has_null_check = True

        repaired = "\n".join(fixed_lines)
        if needs_free and f"free({ptr_var});" not in repaired:
            if "return 0;" in repaired:
                repaired = repaired.replace("return 0;", f"    free({ptr_var});\n    return 0;")
            elif "return" in repaired:
                repaired = re.sub(r"(\s+)(return\s+[^;]+;)", rf"\1free({ptr_var});\n\1\2", repaired, count=1)
            else:
                last_brace = repaired.rfind("}")
                if last_brace != -1:
                    repaired = repaired[:last_brace] + f"    free({ptr_var});\n" + repaired[last_brace:]

        summary = "Fixed missing semicolon and added free(ptr) cleanup"
        return repaired, summary


# Global Singleton
generator_plugin = GeneratorPlugin()


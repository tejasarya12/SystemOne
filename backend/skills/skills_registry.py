import re
import logging
from pathlib import Path
from typing import Dict, Any, List, Optional

logger = logging.getLogger("sys1.skills")

SKILLS_DIR = Path(__file__).parent.resolve()


def parse_simple_yaml(text: str) -> Dict[str, Any]:
    """Zero-dependency YAML frontmatter parser for SKILL.md files."""
    result: Dict[str, Any] = {}
    current_key: Optional[str] = None

    for raw_line in text.splitlines():
        line = raw_line.rstrip()
        if not line or line.startswith("#"):
            continue

        # List item: "  - item"
        list_match = re.match(r"^\s+-\s+(.*)$", line)
        if list_match and current_key:
            val = list_match.group(1).strip()
            if not isinstance(result.get(current_key), list):
                result[current_key] = []
            result[current_key].append(val)
            continue

        # Nested dict/step entry: "  1: Step 1 description"
        dict_match = re.match(r"^\s+([0-9a-zA-Z_-]+):\s*(.*)$", line)
        if dict_match and current_key and line.startswith("  "):
            k = dict_match.group(1).strip()
            v = dict_match.group(2).strip()
            if not isinstance(result.get(current_key), dict):
                result[current_key] = {}
            result[current_key][k] = v
            continue

        # Top-level key: value
        top_match = re.match(r"^([a-zA-Z_-]+):\s*(.*)$", line)
        if top_match:
            current_key = top_match.group(1).strip()
            val = top_match.group(2).strip()
            if val:
                result[current_key] = val
            else:
                result[current_key] = None

    return result


class AgentSkill:
    def __init__(
        self,
        skill_id: str,
        name: str,
        description: str,
        version: str = "1.0.0",
        tools: Optional[List[str]] = None,
        steps: Optional[List[str]] = None,
        instructions: str = "",
        references: Optional[Dict[str, str]] = None,
    ):
        self.skill_id = skill_id
        self.name = name
        self.description = description
        self.version = version
        self.tools = tools or []
        self.steps = steps or []
        self.instructions = instructions
        self.references = references or {}

    def to_dict(self) -> Dict[str, Any]:
        return {
            "skill_id": self.skill_id,
            "name": self.name,
            "description": self.description,
            "version": self.version,
            "tools": self.tools,
            "steps": self.steps,
            "steps_count": len(self.steps),
            "references": list(self.references.keys()),
            "instructions": self.instructions,
        }


class SkillsRegistry:
    """
    Claude Agent Skills Registry.
    Loads and provides structured step-by-step procedures to guide agent execution.
    """
    def __init__(self, skills_dir: Path = SKILLS_DIR):
        self.skills_dir = skills_dir
        self.skills: Dict[str, AgentSkill] = {}
        self.load_skills()

    def load_skills(self):
        """Scans all subdirectories for SKILL.md files."""
        if not self.skills_dir.exists():
            return

        for skill_path in self.skills_dir.glob("*/SKILL.md"):
            try:
                skill_dir = skill_path.parent
                skill_id = skill_dir.name
                content = skill_path.read_text(encoding="utf-8")
                parsed = self._parse_skill_md(skill_id, content)
                if parsed:
                    # Load optional references/*.md files on-demand
                    refs_dir = skill_dir / "references"
                    if refs_dir.exists() and refs_dir.is_dir():
                        for ref_file in sorted(refs_dir.glob("*.md")):
                            parsed.references[ref_file.name] = ref_file.read_text(encoding="utf-8")
                    self.skills[skill_id] = parsed
                    logger.info(
                        f"[SkillsRegistry] Loaded skill '{skill_id}': {parsed.name} "
                        f"({len(parsed.steps)} steps, {len(parsed.references)} refs)"
                    )
            except Exception as e:
                logger.error(f"[SkillsRegistry] Failed to parse {skill_path}: {e}")

    def _parse_skill_md(self, skill_id: str, content: str) -> Optional[AgentSkill]:
        # Split YAML frontmatter from body
        frontmatter_match = re.match(r"^---\s*\n(.*?)\n---\s*\n(.*)$", content, re.DOTALL)
        if not frontmatter_match:
            return None

        yaml_str = frontmatter_match.group(1)
        body_str = frontmatter_match.group(2).strip()

        meta = parse_simple_yaml(yaml_str) or {}
        raw_steps = meta.get("steps", [])
        if isinstance(raw_steps, dict):
            # Order by key
            ordered = sorted(raw_steps.items(), key=lambda x: str(x[0]))
            steps = [f"Step {k}: {v}" if not str(v).lower().startswith("step") else str(v) for k, v in ordered]
        elif isinstance(raw_steps, list):
            steps = [str(s) for s in raw_steps]
        else:
            steps = []

        return AgentSkill(
            skill_id=skill_id,
            name=meta.get("name", skill_id),
            description=meta.get("description", ""),
            version=str(meta.get("version", "1.0.0")),
            tools=meta.get("tools", []),
            steps=steps,
            instructions=body_str,
        )

    def get_skill(self, skill_id: str) -> Optional[AgentSkill]:
        return self.skills.get(skill_id)

    def get_skill_prompt_context(self, skill_id: str, prompt: str = "") -> str:
        """
        Progressive disclosure: loads SKILL.md instructions plus only the matching
        reference document(s) relevant to the user's prompt.
        """
        skill = self.get_skill(skill_id)
        if not skill:
            return ""
        parts = [skill.instructions]
        if skill.references:
            p = prompt.lower()
            matched_refs = []
            if any(k in p for k in ("flowchart", "flow chart")) and "flowcharts.md" in skill.references:
                matched_refs.append(skill.references["flowcharts.md"])
            elif any(k in p for k in ("sequence", "handshake", "tcp", "http", "websocket", "api", "request", "auth", "login", "call")):
                if "sequence-diagrams.md" in skill.references:
                    matched_refs.append(skill.references["sequence-diagrams.md"])
            elif any(k in p for k in ("er ", "erd", "er diagram", "entity", "schema", "database", "table", "sql", "relation")):
                if "erd-diagrams.md" in skill.references:
                    matched_refs.append(skill.references["erd-diagrams.md"])
            elif any(k in p for k in ("class", "oop", "inheritance", "interface", "uml")):
                if "class-diagrams.md" in skill.references:
                    matched_refs.append(skill.references["class-diagrams.md"])
            elif any(k in p for k in ("architecture", "microservice", "cloud", "c4", "topology", "system", "tier")):
                if "architecture-diagrams.md" in skill.references:
                    matched_refs.append(skill.references["architecture-diagrams.md"])
            if not matched_refs and "flowcharts.md" in skill.references:
                matched_refs.append(skill.references["flowcharts.md"])
            if not matched_refs:
                matched_refs = list(skill.references.values())[:1]
            # Put the targeted syntax reference before general instructions for fast compact prompting
            parts = matched_refs + parts
        return "\n\n".join(parts)

    def list_skills(self) -> List[Dict[str, Any]]:
        return [s.to_dict() for s in self.skills.values()]

    def register_custom_skill(self, skill_id: str, name: str, description: str, steps: List[str], tools: List[str] = None) -> AgentSkill:
        skill = AgentSkill(
            skill_id=skill_id,
            name=name,
            description=description,
            tools=tools or [],
            steps=steps,
            instructions="\n".join([f"- {s}" for s in steps]),
        )
        self.skills[skill_id] = skill
        return skill

    def register_pasted_skill(self, name: str, content: str, description: str = "") -> AgentSkill:
        clean_name = name.strip() or f"Custom Skill {len(self.skills) + 1}"
        base_slug = re.sub(r"[^a-z0-9]+", "-", clean_name.lower()).strip("-") or f"custom-skill-{len(self.skills) + 1}"
        skill_id = base_slug
        suffix = 2
        while skill_id in self.skills:
            skill_id = f"{base_slug}-{suffix}"
            suffix += 1

        raw_content = content.strip()
        parsed = self._parse_skill_md(skill_id, raw_content) if raw_content.startswith("---") else None
        if parsed:
            parsed.name = clean_name
            skill = parsed
        else:
            lines = [ln.strip() for ln in raw_content.splitlines() if ln.strip() and not ln.strip().startswith("#")]
            steps: List[str] = []
            for ln in lines:
                cleaned = re.sub(r"^(?:[-*]|\d+[.)])\s*", "", ln).strip()
                if cleaned:
                    steps.append(cleaned[:140])
                if len(steps) >= 8:
                    break
            if not steps:
                steps = ["Follow custom pasted skill instructions strictly."]
            resolved_desc = description.strip() or (steps[0][:120] if steps else f"Custom skill: {clean_name}")
            skill = AgentSkill(
                skill_id=skill_id,
                name=clean_name,
                description=resolved_desc,
                version="1.0.0",
                tools=["qwen2.5-coder:7b"],
                steps=steps,
                instructions=raw_content,
            )

        self.skills[skill_id] = skill
        try:
            skill_dir = self.skills_dir / skill_id
            skill_dir.mkdir(parents=True, exist_ok=True)
            steps_yaml = "\n".join([f"  {i + 1}: {s.replace(chr(10), ' ')}" for i, s in enumerate(skill.steps)])
            md_body = (
                "---\n"
                f"name: {skill.name}\n"
                f"description: {skill.description}\n"
                f"version: {skill.version}\n"
                "steps:\n"
                f"{steps_yaml}\n"
                "---\n\n"
                f"{skill.instructions}\n"
            )
            (skill_dir / "SKILL.md").write_text(md_body, encoding="utf-8")
        except Exception as e:
            logger.warning(f"[SkillsRegistry] Could not persist custom skill '{skill_id}': {e}")

        logger.info(f"[SkillsRegistry] Registered custom pasted skill '{skill_id}': {skill.name}")
        return skill


skills_registry = SkillsRegistry()

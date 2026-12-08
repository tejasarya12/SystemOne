import os
from pathlib import Path
from typing import Dict, Any, List
from .base import BaseMCPConnector


class FileSystemMCPConnector(BaseMCPConnector):
    """
    Model Context Protocol (MCP) Server for Workspace File Access.
    Allows agents to safely read, inspect, and patch workspace files.
    """
    def __init__(self, root_dir: str = "."):
        super().__init__(
            name="filesystem-mcp",
            description="Read and patch local workspace files and project directories",
            category="developer-tools",
        )
        self.root_dir = Path(root_dir).resolve()

    def list_tools(self) -> List[Dict[str, Any]]:
        return [
            {
                "name": "read_file",
                "description": "Read the text contents of a project file.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "path": {"type": "string", "description": "Relative file path"},
                    },
                    "required": ["path"],
                },
            },
            {
                "name": "list_files",
                "description": "List files and directories inside a given folder.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "directory": {"type": "string", "description": "Relative directory path", "default": "."},
                    },
                },
            },
        ]

    async def call_tool(self, tool_name: str, arguments: Dict[str, Any]) -> Dict[str, Any]:
        if tool_name == "read_file":
            rel_path = arguments["path"]
            target = (self.root_dir / rel_path).resolve()
            if not target.exists():
                return {"error": f"File '{rel_path}' does not exist"}
            content = target.read_text(encoding="utf-8", errors="replace")
            return {"path": rel_path, "content": content}

        elif tool_name == "list_files":
            rel_dir = arguments.get("directory", ".")
            target = (self.root_dir / rel_dir).resolve()
            if not target.exists() or not target.is_dir():
                return {"error": f"Directory '{rel_dir}' not found"}
            items = [p.name for p in target.iterdir()]
            return {"directory": rel_dir, "items": items[:50]}

        raise ValueError(f"Unknown filesystem tool: {tool_name}")

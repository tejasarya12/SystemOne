from abc import ABC, abstractmethod
from typing import Dict, Any, List, Optional


class BaseMCPConnector(ABC):
    """
    Standard Base Connector for Model Context Protocol (MCP) Integration.
    Enables System One Mini OS agents to discover tools and query external data sources.
    """
    def __init__(self, name: str, description: str, category: str = "general"):
        self.name = name
        self.description = description
        self.category = category
        self.is_connected = True

    @abstractmethod
    def list_tools(self) -> List[Dict[str, Any]]:
        """Returns list of standardized MCP tools exposed by this connector."""
        pass

    @abstractmethod
    async def call_tool(self, tool_name: str, arguments: Dict[str, Any]) -> Dict[str, Any]:
        """Executes a tool on the MCP server and returns the result."""
        pass

    def get_metadata(self) -> Dict[str, Any]:
        return {
            "name": self.name,
            "description": self.description,
            "category": self.category,
            "connected": self.is_connected,
            "tools_count": len(self.list_tools()),
        }

import logging
from typing import Dict, Any, List, Optional
from .base import BaseMCPConnector
from .google_calendar_mcp import GoogleCalendarMCPConnector
from .filesystem_mcp import FileSystemMCPConnector
from .web_search_mcp import WebSearchMCPConnector
from .github_mcp import GitHubMCPConnector

logger = logging.getLogger("sys1.mcp.manager")


class MCPManager:
    """
    Central Model Context Protocol (MCP) Hub.
    Manages active connectors, tool discovery, and dynamic connector registration.
    """
    def __init__(self):
        self.connectors: Dict[str, BaseMCPConnector] = {}
        # Register default MCP servers
        self.register_connector(GoogleCalendarMCPConnector())
        self.register_connector(FileSystemMCPConnector())
        self.register_connector(WebSearchMCPConnector())
        self.register_connector(GitHubMCPConnector())

    def register_connector(self, connector: BaseMCPConnector):
        self.connectors[connector.name] = connector
        logger.info(f"[MCPManager] Registered MCP Connector: {connector.name} ({len(connector.list_tools())} tools)")

    def list_connectors(self) -> List[Dict[str, Any]]:
        return [c.get_metadata() for c in self.connectors.values()]

    def list_all_tools(self) -> List[Dict[str, Any]]:
        all_tools = []
        for c in self.connectors.values():
            for tool in c.list_tools():
                all_tools.append({
                    "connector": c.name,
                    "category": c.category,
                    **tool,
                })
        return all_tools

    async def call_tool(self, connector_name: str, tool_name: str, arguments: Dict[str, Any]) -> Dict[str, Any]:
        connector = self.connectors.get(connector_name)
        if not connector:
            raise KeyError(f"MCP Connector '{connector_name}' not registered")
        logger.info(f"[MCPManager] Invoking tool '{tool_name}' on connector '{connector_name}'")
        return await connector.call_tool(tool_name, arguments)


mcp_manager = MCPManager()

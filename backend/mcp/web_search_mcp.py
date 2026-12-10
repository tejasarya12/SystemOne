import re
import asyncio
import logging
from typing import Dict, Any, List
from urllib.parse import quote
import httpx

from .base import BaseMCPConnector

logger = logging.getLogger("sys1.mcp.websearch")


class WebSearchMCPConnector(BaseMCPConnector):
    """
    Model Context Protocol (MCP) Server for Real-Time Internet Knowledge & Feature Extraction.
    Queries Wikipedia REST Summary + Search API and DuckDuckGo Instant Answer API
    so diagram/scene agents can accurately decompose real-world systems and concepts.
    """

    def __init__(self):
        super().__init__(
            name="web-search-mcp",
            description="Search the internet (Wikipedia / DuckDuckGo) to extract key concepts, architecture layers, and visual features",
            category="search",
        )

    def list_tools(self) -> List[Dict[str, Any]]:
        return [
            {
                "name": "search_concept_features",
                "description": "Search internet knowledge sources for a topic and extract key structural/visual features for diagram synthesis.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "query": {"type": "string", "description": "Concept or system prompt to analyze"},
                    },
                    "required": ["query"],
                },
            }
        ]

    async def call_tool(self, tool_name: str, arguments: Dict[str, Any]) -> Dict[str, Any]:
        if tool_name == "search_concept_features":
            query = str(arguments.get("query", "")).strip()
            return await self.search_concept_features(query)
        raise ValueError(f"Unknown Web Search MCP tool: {tool_name}")

    @staticmethod
    def _clean_topic(query: str) -> str:
        cleaned = re.sub(
            r"^(?:/draw|create|draw|generate|make|build|show|design|explain)\s+(?:a|an|the)?\s*"
            r"(?:simple|basic|detailed|clean)?\s*(?:flowchart|flow chart|sequence diagram|er diagram|class diagram|architecture diagram|diagram|scene|picture)?\s*(?:of|for|about|showing)?\s*",
            "",
            query.strip(),
            flags=re.IGNORECASE,
        ).strip()
        return cleaned or query.strip()

    async def _fetch_duckduckgo(self, client: httpx.AsyncClient, topic: str) -> Dict[str, Any]:
        try:
            resp = await client.get(
                "https://api.duckduckgo.com/",
                params={"q": topic, "format": "json", "no_html": "1", "skip_disambig": "1"},
            )
            if resp.status_code == 200:
                return resp.json()
        except Exception:
            pass
        return {}

    async def _fetch_wikipedia(self, client: httpx.AsyncClient, topic: str) -> Dict[str, Any]:
        try:
            search_resp = await client.get(
                "https://en.wikipedia.org/w/api.php",
                params={"action": "query", "list": "search", "srsearch": topic, "format": "json", "srlimit": 3},
            )
            if search_resp.status_code == 200:
                hits = search_resp.json().get("query", {}).get("search", [])
                if hits:
                    title = hits[0].get("title", "")
                    slug = quote(title.replace(" ", "_"))
                    sum_resp = await client.get(f"https://en.wikipedia.org/api/rest_v1/page/summary/{slug}")
                    if sum_resp.status_code == 200:
                        data = sum_resp.json()
                        return {
                            "title": data.get("title", title),
                            "extract": data.get("extract", ""),
                            "hits": [h.get("title", "") for h in hits],
                        }
                    return {"title": title, "extract": re.sub(r"<[^>]+>", "", hits[0].get("snippet", "")), "hits": [h.get("title", "") for h in hits]}
        except Exception:
            pass
        return {}

    async def search_concept_features(self, query: str) -> Dict[str, Any]:
        topic = self._clean_topic(query)
        summary_parts: List[str] = []
        features: List[str] = []
        sources: List[str] = []

        async with httpx.AsyncClient(
            timeout=httpx.Timeout(timeout=2.2, connect=1.0),
            headers={"User-Agent": "SystemOneMiniOS-MCP/1.0"},
            follow_redirects=True,
        ) as client:
            ddg_data, wiki_data = await asyncio.gather(
                self._fetch_duckduckgo(client, topic),
                self._fetch_wikipedia(client, topic),
            )

        if wiki_data.get("extract"):
            summary_parts.append(wiki_data["extract"][:320])
            sources.append(f"Wikipedia:{wiki_data.get('title', topic)}")
            for hit in wiki_data.get("hits", []):
                if hit and hit not in features:
                    features.append(hit[:32])

        ddg_abstract = (ddg_data.get("AbstractText") or "").strip()
        if ddg_abstract:
            summary_parts.append(ddg_abstract[:280])
            sources.append("DuckDuckGo")

        for item in ddg_data.get("RelatedTopics", [])[:6]:
            if isinstance(item, dict) and item.get("Text"):
                snippet_title = item["Text"].split(" - ")[0].strip()[:34]
                if snippet_title and snippet_title not in features:
                    features.append(snippet_title)

        # Extract informative noun-like phrases / components from the web summary
        combined_text = " ".join(summary_parts)
        if combined_text:
            for m in re.finditer(r"\b([A-Z][a-zA-Z0-9-]+(?:\s+[A-Z]?[a-zA-Z0-9-]+){0,2})\b", combined_text):
                cand = m.group(1).strip()
                if len(cand) >= 4 and cand.lower() not in {"this", "that", "there", "these", "when", "with", "from", "into"}:
                    if cand not in features:
                        features.append(cand[:32])
                if len(features) >= 8:
                    break

        return {
            "status": "success",
            "mcp_server": "web-search-mcp",
            "topic": topic,
            "summary": " ".join(summary_parts)[:420],
            "features": features[:8],
            "sources": sources,
            "online_hit": bool(sources),
        }

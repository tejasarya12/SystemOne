import logging
from typing import Dict, Any, List
import httpx

from .base import BaseMCPConnector

logger = logging.getLogger("sys1.mcp.github")


class GitHubMCPConnector(BaseMCPConnector):
    """
    Model Context Protocol (MCP) Server for GitHub Code Search & File Reading.
    Reads reference source files directly from raw.githubusercontent.com / GitHub Search API
    so System-2 can generate or repair C code grounded in real repository patterns.
    """

    def __init__(self):
        super().__init__(
            name="github-mcp",
            description="Search GitHub C/systems repositories and read raw source files for code generation & error repair",
            category="devtools",
        )

    def list_tools(self) -> List[Dict[str, Any]]:
        return [
            {
                "name": "search_code_snippets",
                "description": "Search public GitHub repositories for matching C / systems code patterns.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "query": {"type": "string", "description": "Algorithm, C function, or error pattern"},
                        "language": {"type": "string", "default": "C"},
                    },
                    "required": ["query"],
                },
            },
            {
                "name": "fetch_github_file",
                "description": "Fetch raw file contents from a GitHub repository.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "owner": {"type": "string"},
                        "repo": {"type": "string"},
                        "path": {"type": "string"},
                        "branch": {"type": "string", "default": "main"},
                    },
                    "required": ["owner", "repo", "path"],
                },
            },
            {
                "name": "find_similar_c_code",
                "description": "Find working GitHub C code patterns similar to the user's code so System-2 can compare and repair errors.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "code": {"type": "string"},
                        "defect": {"type": "string"},
                        "error_line": {"type": "string"},
                    },
                    "required": ["code"],
                },
            },
        ]

    async def call_tool(self, tool_name: str, arguments: Dict[str, Any]) -> Dict[str, Any]:
        if tool_name == "search_code_snippets":
            return await self.search_code_snippets(
                query=str(arguments.get("query", "")),
                language=str(arguments.get("language", "C")),
            )
        if tool_name == "fetch_github_file":
            return await self.fetch_github_file(
                owner=str(arguments.get("owner", "TheAlgorithms")),
                repo=str(arguments.get("repo", "C")),
                path=str(arguments.get("path", "")),
                branch=str(arguments.get("branch", "main")),
            )
        if tool_name == "find_similar_c_code":
            return await self.find_similar_c_code(
                code=str(arguments.get("code", "")),
                defect=str(arguments.get("defect", "auto")),
                error_line=str(arguments.get("error_line", "")),
            )
        raise ValueError(f"Unknown GitHub MCP tool: {tool_name}")

    async def fetch_github_file(self, owner: str, repo: str, path: str, branch: str = "main") -> Dict[str, Any]:
        raw_url = f"https://raw.githubusercontent.com/{owner}/{repo}/{branch}/{path.lstrip('/')}"
        try:
            async with httpx.AsyncClient(
                timeout=httpx.Timeout(timeout=3.0, connect=1.2),
                headers={"User-Agent": "SystemOneMiniOS-GitHubMCP/1.0"},
                follow_redirects=True,
            ) as client:
                resp = await client.get(raw_url)
                if resp.status_code == 200:
                    return {
                        "status": "success",
                        "mcp_server": "github-mcp",
                        "url": raw_url,
                        "content": resp.text[:4000],
                        "source": "github-raw",
                    }
                return {
                    "status": "error",
                    "mcp_server": "github-mcp",
                    "url": raw_url,
                    "error": f"GitHub returned HTTP {resp.status_code}",
                }
        except Exception as e:
            return {
                "status": "error",
                "mcp_server": "github-mcp",
                "url": raw_url,
                "error": str(e),
            }

    async def search_code_snippets(self, query: str, language: str = "C") -> Dict[str, Any]:
        clean_q = (query or "").strip() or "c memory management"
        repos_found: List[Dict[str, str]] = []
        raw_snippet = ""
        try:
            async with httpx.AsyncClient(
                timeout=httpx.Timeout(timeout=2.5, connect=1.0),
                headers={
                    "Accept": "application/vnd.github+json",
                    "User-Agent": "SystemOneMiniOS-GitHubMCP/1.0",
                },
            ) as client:
                resp = await client.get(
                    "https://api.github.com/search/repositories",
                    params={"q": f"{clean_q} language:{language}", "sort": "stars", "per_page": 3},
                )
                if resp.status_code == 200:
                    items = resp.json().get("items", [])
                    for it in items[:3]:
                        repos_found.append({
                            "full_name": it.get("full_name", ""),
                            "url": it.get("html_url", ""),
                            "description": (it.get("description") or "")[:120],
                        })
                    # Attempt to read README or sample C file from top hit
                    if items:
                        full = items[0].get("full_name", "")
                        branch = items[0].get("default_branch", "main")
                        if "/" in full:
                            owner, repo = full.split("/", 1)
                            file_res = await self.fetch_github_file(owner, repo, "README.md", branch)
                            if file_res.get("status") == "success":
                                raw_snippet = file_res["content"][:500]
        except Exception as e:
            logger.debug(f"[GitHubMCP] Search fallback ({e})")

        if not repos_found:
            repos_found = [
                {
                    "full_name": "TheAlgorithms/C",
                    "url": "https://github.com/TheAlgorithms/C",
                    "description": "Clean standard-compliant C implementations and memory-safe patterns",
                }
            ]

        guidance = (
            "ISO C99/C11 best practices: include exact required headers (<stdio.h>, <stdlib.h>, <stdbool.h>, <string.h>), "
            "terminate every statement with ';', validate scanf/malloc returns, match all braces/parentheses, and pair malloc() with free()."
        )

        return {
            "status": "success",
            "mcp_server": "github-mcp",
            "query": clean_q,
            "repositories": repos_found,
            "reference_excerpt": raw_snippet,
            "guidance": guidance,
        }

    async def find_similar_c_code(self, code: str, defect: str = "auto", error_line: str = "") -> Dict[str, Any]:
        """
        Detects the algorithm/intent of user's C code, queries GitHub (TheAlgorithms/C / Search API)
        for working C code similarity references, and returns clean reference code + standards for System-2.
        """
        lower_c = (code or "").lower()
        topic_map = [
            (["% 2", "even", "odd"], ("even_odd_check", "math", "#include <stdio.h>\nint main(void) {\n    int num;\n    printf(\"Enter an integer: \");\n    if (scanf(\"%d\", &num) != 1) return 1;\n    if (num % 2 == 0)\n        printf(\"%d is even.\\n\", num);\n    else\n        printf(\"%d is odd.\\n\", num);\n    return 0;\n}")),
            (["malloc", "calloc", "free"], ("dynamic_memory_alloc", "data_structures", "#include <stdio.h>\n#include <stdlib.h>\nint main(void) {\n    char *buf = malloc(100);\n    if (buf == NULL) return -1;\n    free(buf);\n    return 0;\n}")),
            (["prime"], ("prime_number_check", "math", "#include <stdio.h>\n#include <stdbool.h>\nbool is_prime(int n) {\n    if (n <= 1) return false;\n    for (int i = 2; i * i <= n; i++) if (n % i == 0) return false;\n    return true;\n}")),
            (["factorial"], ("factorial", "math", "#include <stdio.h>\nlong long factorial(int n) { return (n <= 1) ? 1 : n * factorial(n - 1); }")),
        ]
        matched_topic = "c syntax stdio"
        ref_code = (
            "#include <stdio.h>\n"
            "int main(void) {\n"
            "    /* Complete statements with ';', match braces & parens, validate input */\n"
            "    return 0;\n"
            "}"
        )
        raw_path = ""
        for keywords, (t_name, _cat, tpl) in topic_map:
            if any(kw in lower_c for kw in keywords):
                matched_topic = t_name
                ref_code = tpl
                break

        search_res = await self.search_code_snippets(f"{matched_topic} {error_line}".strip(), language="C")
        if matched_topic == "prime_number_check":
            gh_file = await self.fetch_github_file("TheAlgorithms", "C", "math/is_prime.c", "master")
            if gh_file.get("status") == "success" and gh_file.get("content"):
                ref_code = gh_file["content"][:900]
                raw_path = gh_file.get("url", "")
        elif matched_topic == "factorial":
            gh_file = await self.fetch_github_file("TheAlgorithms", "C", "math/factorial.c", "master")
            if gh_file.get("status") == "success" and gh_file.get("content"):
                ref_code = gh_file["content"][:900]
                raw_path = gh_file.get("url", "")

        return {
            "status": "success",
            "mcp_server": "github-mcp",
            "matched_topic": matched_topic,
            "reference_code": ref_code,
            "reference_url": raw_path or (search_res.get("repositories", [{}])[0].get("url", "https://github.com/TheAlgorithms/C")),
            "repositories": search_res.get("repositories", []),
            "guidance": search_res.get("guidance", ""),
        }

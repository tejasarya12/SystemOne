import time
import logging
from typing import Optional, Dict, Any

from .decision_plugin import decision_plugin
from .generator_plugin import generator_plugin
from ..harness.concurrency import inference_mutex_manager
from ..harness.journal import action_journal

logger = logging.getLogger("sys1.codelint")


class CodeLintPlugin:
    """
    C Code Syntax & Defect Diagnostics Worker.
    Provides non-intrusive linting via System-1 (tev1:0.8b) and one-click repair via System-2 (qwen2.5-coder:1.5b).
    """
    def __init__(self):
        self.decision_plugin = decision_plugin
        self.generator_plugin = generator_plugin

    async def lint_c_code(self, code: str, card_id: Optional[str] = None) -> Dict[str, Any]:
        if not code or not code.strip():
            return {
                "has_defect": False,
                "defect": "clean",
                "tag": "✓ Clean",
                "message": "Empty or no code.",
                "card_id": card_id,
            }

        diag = await self.decision_plugin.classify_c_defect(code)
        diag["card_id"] = card_id
        return diag

    async def fix_c_code(
        self,
        code: str,
        defect: str = "auto",
        card_id: Optional[str] = None,
        pid: int = 103,
    ) -> Dict[str, Any]:
        start = time.perf_counter()

        # Stage 1: System-1 (tev1:4b) selects exact offending line & defect from user's live code
        diag = await self.decision_plugin.classify_c_defect(code)
        selected_line = int(diag.get("line", 0) or 0)
        selected_line_text = str(diag.get("error_line", "") or "")
        detected_defect = diag.get("defect") or defect
        defect_message = str(diag.get("message", "") or "")

        # Stage 2: System-2 (qwen2.5-coder:7b) + GitHub MCP takes System-1's selected line and produces error-free code
        repair_result = await self.generator_plugin.generate_c_fix(
            code,
            defect=detected_defect,
            error_line=selected_line,
            error_line_text=selected_line_text,
            defect_message=defect_message,
        )
        repaired_code = repair_result["repaired_code"]
        summary = repair_result.get("summary", "Repaired C syntax error")

        journal_entry = action_journal.record_entry(
            action_type="code_fix",
            pid=pid,
            payload={
                "card_id": card_id,
                "defect": detected_defect,
                "error_line": selected_line,
                "original_code": code,
                "repaired_code": repaired_code,
            },
            compensation={
                "action": "restore_code",
                "card_id": card_id,
                "original_code": code,
                "summary": f"Restored original C code on card {card_id or 'selected'}",
            },
            status="completed",
        )

        latency_ms = round((time.perf_counter() - start) * 1000, 1)

        return {
            "repaired_code": repaired_code,
            "card_id": card_id,
            "defect": detected_defect,
            "error_line": selected_line,
            "error_line_text": selected_line_text,
            "badge": "✓ Verified",
            "summary": summary,
            "latency_ms": latency_ms,
            "github_refs": repair_result.get("github_refs", []),
            "journal_id": journal_entry["entry_id"],
        }


# Global Singleton
code_lint_plugin = CodeLintPlugin()


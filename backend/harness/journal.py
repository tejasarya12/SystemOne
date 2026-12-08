import json
import uuid
import time
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional, Dict, Any, List

from ..config import AUDIT_JOURNAL_PATH

logger = logging.getLogger("sys1.journal")


class ActionJournal:
    """
    Append-only persistent execution and compensation log (audit_journal.jsonl).
    Guarantees non-destructive reversibility for all autonomous agent actions.
    """
    def __init__(self, journal_path: Path = AUDIT_JOURNAL_PATH):
        self.journal_path = journal_path
        self.journal_path.parent.mkdir(parents=True, exist_ok=True)
        if not self.journal_path.exists():
            self.journal_path.touch()

    def record_entry(
        self,
        action_type: str,
        pid: int,
        payload: Dict[str, Any],
        compensation: Optional[Dict[str, Any]] = None,
        status: str = "completed",
    ) -> Dict[str, Any]:
        entry_id = f"act_{uuid.uuid4().hex[:8]}"
        entry = {
            "entry_id": entry_id,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "epoch": time.time(),
            "pid": pid,
            "action_type": action_type,
            "status": status,
            "payload": payload,
            "compensation": compensation or {},
        }
        try:
            with open(self.journal_path, "a", encoding="utf-8") as f:
                f.write(json.dumps(entry) + "\n")
            logger.info(f"[ActionJournal] Recorded {action_type} (PID: {pid}, ID: {entry_id})")
        except Exception as e:
            logger.error(f"[ActionJournal] Failed to append entry: {e}")
        return entry

    def get_recent_entries(self, limit: int = 50) -> List[Dict[str, Any]]:
        if not self.journal_path.exists():
            return []
        entries = []
        try:
            with open(self.journal_path, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line:
                        try:
                            entries.append(json.loads(line))
                        except json.JSONDecodeError:
                            continue
        except Exception as e:
            logger.error(f"[ActionJournal] Failed reading journal: {e}")
        return list(reversed(entries))[:limit]

    def rollback_latest(
        self,
        action_type: Optional[str] = None,
        entry_id: Optional[str] = None,
        pid: Optional[int] = None,
    ) -> Optional[Dict[str, Any]]:
        """
        Finds the matching target action with compensation data,
        returns the compensation payload, and records the rollback in the journal.
        """
        recent = self.get_recent_entries(limit=100)
        target = None

        for item in recent:
            if item.get("status") == "rolled_back":
                continue
            if item.get("action_type") == "rollback":
                continue
            if not item.get("compensation"):
                continue

            if entry_id and item.get("entry_id") == entry_id:
                target = item
                break
            if pid and item.get("pid") == pid:
                target = item
                break
            if action_type and item.get("action_type") == action_type:
                target = item
                break
            if not entry_id and not pid and not action_type:
                target = item
                break

        if not target:
            logger.warning("[ActionJournal] No reversible action found for rollback.")
            return None

        compensation = target.get("compensation", {})
        original_entry_id = target.get("entry_id")

        # Record compensation rollback in journal
        rollback_entry = self.record_entry(
            action_type="rollback",
            pid=target.get("pid", 0),
            payload={
                "target_entry_id": original_entry_id,
                "reverted_action": target.get("action_type"),
                "applied_compensation": compensation,
            },
            compensation={},
            status="completed",
        )

        logger.info(
            f"[ActionJournal] Rolled back action '{target.get('action_type')}' "
            f"(Target ID: {original_entry_id})"
        )

        return {
            "rollback_entry_id": rollback_entry["entry_id"],
            "target_entry_id": original_entry_id,
            "action_type": target.get("action_type"),
            "pid": target.get("pid"),
            "compensation": compensation,
            "summary": compensation.get("summary", f"Rolled back {target.get('action_type')}"),
        }


# Global Singleton
action_journal = ActionJournal(AUDIT_JOURNAL_PATH)


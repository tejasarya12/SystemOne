import asyncio
import time
import logging
from datetime import datetime, timezone, timedelta
from typing import Optional, Dict, Any, List

from ..config import CREDENTIALS_PATH, TOKEN_PATH, CALENDAR_SYNC_INTERVAL, PREWARM_AHEAD_SECONDS, AUTO_OPEN_AHEAD_SECONDS

logger = logging.getLogger("sys1.calendar")


class CalendarPlugin:
    """
    Tiered Google Calendar Synchronization Plugin.
    Polls Google Calendar API OAuth2 every 60 seconds if configured.
    Falls back seamlessly to realistic built-in demo schedule if offline or unconfigured.
    """
    def __init__(self):
        self.credentials_path = CREDENTIALS_PATH
        self.token_path = TOKEN_PATH
        self.cached_events: List[Dict[str, Any]] = []
        self.last_sync: float = 0.0
        self.is_running: bool = False
        self._sync_task: Optional[asyncio.Task] = None
        self._on_prewarm_trigger = None
        self._on_auto_open_trigger = None

    def set_prewarm_trigger(self, callback):
        self._on_prewarm_trigger = callback

    def set_auto_open_trigger(self, callback):
        self._on_auto_open_trigger = callback

    async def start(self):
        self.is_running = True
        await self.sync_events()
        self._sync_task = asyncio.create_task(self._sync_and_prewarm_loop())
        logger.info("[CalendarPlugin] Calendar sync & pre-warming daemon started.")

    async def stop(self):
        self.is_running = False
        if self._sync_task:
            self._sync_task.cancel()
            try:
                await self._sync_task
            except asyncio.CancelledError:
                pass

    async def _sync_and_prewarm_loop(self):
        while self.is_running:
            try:
                now = time.time()
                if now - self.last_sync > CALENDAR_SYNC_INTERVAL:
                    await self.sync_events()

                await self._check_prewarm_window()
                await asyncio.sleep(1.0)
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"[CalendarPlugin] Error in loop: {e}")
                await asyncio.sleep(2.0)

    async def sync_events(self) -> List[Dict[str, Any]]:
        self.last_sync = time.time()
        if self.credentials_path.exists():
            try:
                events = await self._fetch_google_calendar_api()
                if events:
                    self.cached_events = events
                    logger.info(f"[CalendarPlugin] Synced {len(events)} events from Google Calendar API.")
                    return self.cached_events
            except Exception as e:
                logger.warning(f"[CalendarPlugin] Google Calendar API sync error: {e}. Falling back to demo schedule.")

        # Return only synced Google Calendar events or user-added MCP events (no built-in auto-opening defaults)
        return self.cached_events

    async def _fetch_google_calendar_api(self) -> Optional[List[Dict[str, Any]]]:
        try:
            from google.oauth2.credentials import Credentials
            from googleapiclient.discovery import build
            if not self.token_path.exists():
                return None
            creds = Credentials.from_authorized_user_file(str(self.token_path))
            service = build("calendar", "v3", credentials=creds)
            now = datetime.now(timezone.utc).isoformat()
            events_result = service.events().list(
                calendarId="primary", timeMin=now, maxResults=10, singleEvents=True, orderBy="startTime"
            ).execute()
            items = events_result.get("items", [])
            parsed = []
            for idx, item in enumerate(items):
                start = item.get("start", {}).get("dateTime", item.get("start", {}).get("date"))
                parsed.append({
                    "id": item.get("id", f"evt_{idx}"),
                    "title": item.get("summary", "Untitled Meeting"),
                    "start_time": start,
                    "meet_url": item.get("hangoutLink", "https://meet.google.com/abc-defg-hij"),
                    "docs_url": "https://docs.google.com/document/d/sprint-notes",
                    "status": "scheduled",
                    "badge": "⏳ Scheduled",
                    "pid": None,
                })
            return parsed
        except Exception:
            return None

    def _generate_demo_schedule(self) -> List[Dict[str, Any]]:
        demo = [
            {
                "id": "evt_sprint_review",
                "title": "10:00 AM Sprint Review",
                "subtitle": "Google Meet + Sprint Docs",
                "description": "Sprint 42 retrospective and architecture sign-off",
                "start_time_display": "10:00 AM - 10:45 AM",
                "target_epoch": time.time() + 3600,
                "meet_url": "https://meet.google.com/abc-defg-hij",
                "docs_url": "https://docs.google.com/document/d/sprint-notes-2026",
                "status": "scheduled",
                "badge": "⏳ Scheduled",
                "pid": None,
                "x": 60,
                "y": 635,
                "width": 310,
                "height": 165,
            },
            {
                "id": "evt_dsa_practice",
                "title": "11:30 AM DSA Practice",
                "subtitle": "LeetCode Dynamic Programming",
                "description": "Solve LeetCode #72 Edit Distance & #300 LIS",
                "start_time_display": "11:30 AM - 12:30 PM",
                "target_epoch": time.time() + 5400,
                "meet_url": "https://leetcode.com/problemset/all/",
                "docs_url": "https://github.com/algorithms",
                "status": "scheduled",
                "badge": "⏳ Scheduled",
                "pid": None,
                "x": 390,
                "y": 635,
                "width": 310,
                "height": 165,
            },
            {
                "id": "evt_arch_sync",
                "title": "02:00 PM System Architecture Sync",
                "subtitle": "Excalidraw Whiteboard Session",
                "description": "System One Mini OS kernel and spatial agent review",
                "start_time_display": "02:00 PM - 03:00 PM",
                "target_epoch": time.time() + 7200,
                "meet_url": "https://meet.google.com/xyz-uvwx-rst",
                "docs_url": "https://excalidraw.com",
                "status": "scheduled",
                "badge": "⏳ Scheduled",
                "pid": None,
                "x": 720,
                "y": 635,
                "width": 310,
                "height": 165,
            },
            {
                "id": "evt_kernel_standup",
                "title": "04:30 PM Kernel Release Standup",
                "subtitle": "System One OS Team",
                "description": "Final check of sub-50ms routing and Anti-Ostrich Sentinel",
                "start_time_display": "04:30 PM - 05:00 PM",
                "target_epoch": time.time() + 14400,
                "meet_url": "https://meet.google.com/sys-one-rel",
                "docs_url": "https://docs.sys1.internal",
                "status": "scheduled",
                "badge": "⏳ Scheduled",
                "pid": None,
                "x": 1050,
                "y": 635,
                "width": 310,
                "height": 165,
            },
        ]
        return demo

    def add_custom_event(self, event_data: Dict[str, Any]) -> Dict[str, Any]:
        idx = len(self.cached_events)
        x_pos = 60 + (idx % 3) * 330
        y_pos = 760 + (idx // 3) * 190

        target_epoch = event_data.get("target_epoch")
        if not target_epoch:
            target_epoch = time.time() + 65

        evt = {
            "id": event_data.get("id", f"evt_{int(time.time())}"),
            "title": event_data.get("title", "Scheduled Meeting"),
            "subtitle": event_data.get("subtitle", f"Gmail: {event_data.get('user_email', '')}"),
            "user_email": event_data.get("user_email", ""),
            "start_time_display": event_data.get("start_time_display", "Starting soon"),
            "target_epoch": target_epoch,
            "meet_url": event_data.get("meet_url") or "https://meet.google.com/abc-defg-hij",
            "docs_url": event_data.get("docs_url") or "https://docs.google.com/document/d/meeting-notes",
            "status": "scheduled",
            "badge": "⏳ Scheduled",
            "prompted": False,
            "auto_opened": False,
            "dismissed": False,
            "pid": None,
            "x": x_pos,
            "y": y_pos,
            "width": 310,
            "height": 165,
        }
        self.cached_events.append(evt)
        logger.info(f"[CalendarPlugin] Attached MCP calendar event '{evt['title']}' ({evt['user_email']}) at T-{int(target_epoch - time.time())}s")
        return evt

    def mark_event_opened(self, event_id: str, dismissed: bool = False):
        for evt in self.cached_events:
            if evt["id"] == event_id:
                evt["auto_opened"] = True
                evt["prompted"] = True
                if dismissed:
                    evt["dismissed"] = True
                return evt
        return None

    async def _check_prewarm_window(self):
        now = time.time()
        for evt in self.cached_events:
            if evt.get("dismissed"):
                continue
            target_epoch = evt.get("target_epoch", 0)
            time_until = target_epoch - now

            # 1. Notify 60 seconds before meeting start
            if evt.get("status") == "scheduled" and not evt.get("prompted"):
                if 0 <= time_until <= PREWARM_AHEAD_SECONDS:
                    evt["prompted"] = True
                    logger.info(f"[CalendarPlugin] T-60s notify triggered for '{evt['title']}' ({int(time_until)}s left)!")
                    if self._on_prewarm_trigger:
                        await self._on_prewarm_trigger(evt)

            # 2. Auto-open meeting link 30 seconds before meeting start
            if not evt.get("auto_opened"):
                if 0 <= time_until <= AUTO_OPEN_AHEAD_SECONDS:
                    evt["auto_opened"] = True
                    logger.info(f"[CalendarPlugin] T-30s auto-open triggered for '{evt['title']}' ({int(time_until)}s left)!")
                    if self._on_auto_open_trigger:
                        await self._on_auto_open_trigger(evt)

    def mark_event_staged(self, event_id: str, pid: int) -> Optional[Dict[str, Any]]:
        for evt in self.cached_events:
            if evt["id"] == event_id or event_id.lower() in evt["title"].lower():
                evt["status"] = "staged"
                evt["badge"] = f"✓ Staged & Ready (PID: {pid})"
                evt["pid"] = pid
                return evt
        return None

    def get_event_by_id_or_title(self, query: str) -> Optional[Dict[str, Any]]:
        q = query.lower()
        for evt in self.cached_events:
            if evt["id"].lower() == q or q in evt["title"].lower() or q in evt.get("subtitle", "").lower():
                return evt
        return self.cached_events[0] if self.cached_events else None


# Global Singleton
calendar_plugin = CalendarPlugin()


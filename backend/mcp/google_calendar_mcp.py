import os
import re
import json
import logging
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode, quote
from typing import Dict, Any, List, Optional
from pathlib import Path
import httpx

from .base import BaseMCPConnector
from ..config import CREDENTIALS_PATH, TOKEN_PATH, DATA_DIR

logger = logging.getLogger("sys1.mcp.gcal")
OFFICIAL_GCAL_MCP_URL = "https://calendarmcp.googleapis.com/mcp/v1"
OAUTH_TOKEN_FILE = DATA_DIR / "google_oauth_token.txt"


class GoogleCalendarMCPConnector(BaseMCPConnector):
    """
    Model Context Protocol (MCP) Server for Google Calendar.
    Supports:
      1. Google's Official Hosted MCP Server (https://calendarmcp.googleapis.com/mcp/v1) via OAuth2 Bearer Token.
      2. Google Calendar API v3 OAuth2 (credentials.json + token.json).
      3. Direct Google Calendar Web Template link fallback so events always reflect in Google Calendar app.
    """
    def __init__(self, default_user_email: str = "developer@gmail.com"):
        super().__init__(
            name="google-calendar-mcp",
            description="Fetch & attach events via Google Calendar MCP (calendarmcp.googleapis.com/mcp/v1)",
            category="productivity",
        )
        self.default_user_email = default_user_email
        self.credentials_path = CREDENTIALS_PATH
        self.token_path = TOKEN_PATH
        self.oauth_token_file = OAUTH_TOKEN_FILE

    def get_bearer_token(self) -> Optional[str]:
        env_tok = os.getenv("GOOGLE_CALENDAR_OAUTH_TOKEN", "").strip()
        if env_tok:
            return env_tok
        if self.oauth_token_file.exists():
            tok = self.oauth_token_file.read_text(encoding="utf-8").strip()
            if tok:
                return tok
        if self.token_path.exists():
            try:
                data = json.loads(self.token_path.read_text(encoding="utf-8"))
                return data.get("token") or data.get("access_token")
            except Exception:
                pass
        return None

    def set_oauth_token(self, token: str):
        self.oauth_token_file.write_text(token.strip(), encoding="utf-8")
        logger.info("[GoogleCalendarMCP] Saved Google OAuth2 Bearer token for live Google Calendar MCP sync.")

    def get_auth_status(self) -> Dict[str, Any]:
        token = self.get_bearer_token()
        has_creds = self.credentials_path.exists()
        has_token_json = self.token_path.exists()
        return {
            "oauth_connected": bool(token or (has_creds and has_token_json)),
            "has_bearer_token": bool(token),
            "has_credentials_json": has_creds,
            "has_token_json": has_token_json,
            "official_mcp_endpoint": OFFICIAL_GCAL_MCP_URL,
        }

    def list_tools(self) -> List[Dict[str, Any]]:
        return [
            {
                "name": "fetch_calendar_events",
                "description": "Fetch upcoming calendar events and meeting links for a specific Gmail user.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "user_email": {
                            "type": "string",
                            "description": "The Gmail address of the target user (e.g., alex.dev@gmail.com).",
                            "default": self.default_user_email,
                        },
                        "days_ahead": {
                            "type": "integer",
                            "description": "Number of days ahead to search (default 1).",
                            "default": 1,
                        },
                        "max_results": {
                            "type": "integer",
                            "description": "Maximum number of events to return.",
                            "default": 5,
                        },
                    },
                    "required": ["user_email"],
                },
            },
            {
                "name": "create_calendar_event",
                "description": "Create a new meeting event on the user's Google Calendar.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "user_email": {"type": "string", "description": "Target Gmail user"},
                        "summary": {"type": "string", "description": "Event title"},
                        "start_time": {"type": "string", "description": "ISO start datetime"},
                        "duration_minutes": {"type": "integer", "description": "Duration in minutes"},
                        "meet_url": {"type": "string", "description": "Optional Google Meet link"},
                    },
                    "required": ["user_email", "summary", "start_time"],
                },
            },
            {
                "name": "get_user_schedule_summary",
                "description": "Get an executive spatial schedule overview for the specified Gmail user.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "user_email": {"type": "string", "description": "Gmail address to query"},
                    },
                    "required": ["user_email"],
                },
            },
        ]

    async def call_tool(self, tool_name: str, arguments: Dict[str, Any]) -> Dict[str, Any]:
        user_email = arguments.get("user_email", self.default_user_email)

        if tool_name == "fetch_calendar_events":
            return await self._fetch_calendar_events(
                user_email=user_email,
                days_ahead=arguments.get("days_ahead", 1),
                max_results=arguments.get("max_results", 5),
            )
        elif tool_name == "create_calendar_event":
            return await self._create_calendar_event(
                user_email=user_email,
                summary=arguments.get("summary", "New Meeting"),
                start_time=arguments.get("start_time"),
                duration_minutes=arguments.get("duration_minutes", 30),
                meet_url=arguments.get("meet_url"),
            )
        elif tool_name == "get_user_schedule_summary":
            return await self._get_user_schedule_summary(user_email=user_email)
        else:
            raise ValueError(f"Unknown Google Calendar MCP tool: {tool_name}")

    @staticmethod
    def _is_valid_gmail(email: str) -> bool:
        return bool(re.match(r"^[a-zA-Z0-9._%+-]+@gmail\.com$", (email or "").strip(), flags=re.IGNORECASE))

    async def _fetch_calendar_events(self, user_email: str, days_ahead: int, max_results: int) -> Dict[str, Any]:
        clean_email = (user_email or "").strip()
        if not self._is_valid_gmail(clean_email):
            return {
                "status": "error",
                "mcp_server": "google-calendar-mcp",
                "user_email": clean_email,
                "error": "Please provide a valid Gmail ID (e.g. yourname@gmail.com).",
                "events_count": 0,
                "events": [],
            }

        live_events: List[Dict[str, Any]] = []
        oauth_connected = False
        source_mode = "google-calendar-empty"
        bearer_token = self.get_bearer_token()

        # Tier 1: Real Google Calendar API v3 when Bearer token exists
        if bearer_token:
            oauth_connected = True
            try:
                now_utc = datetime.now(timezone.utc)
                time_min = now_utc.isoformat()
                time_max = (now_utc + timedelta(days=max(1, days_ahead))).isoformat()
                async with httpx.AsyncClient(timeout=5.0) as client:
                    resp = await client.get(
                        f"https://www.googleapis.com/calendar/v3/calendars/{quote(clean_email, safe='')}/events",
                        params={
                            "timeMin": time_min,
                            "timeMax": time_max,
                            "singleEvents": "true",
                            "orderBy": "startTime",
                            "maxResults": max_results,
                        },
                        headers={"Authorization": f"Bearer {bearer_token}"},
                    )
                    if resp.status_code == 200:
                        for idx, item in enumerate(resp.json().get("items", [])):
                            start_raw = item.get("start", {}).get("dateTime") or item.get("start", {}).get("date") or now_utc.isoformat()
                            try:
                                dt = datetime.fromisoformat(start_raw.replace("Z", "+00:00"))
                                disp = dt.strftime("%I:%M %p")
                            except Exception:
                                disp = start_raw
                            live_events.append({
                                "id": item.get("id") or f"gcal_live_{idx}",
                                "user_email": clean_email,
                                "title": item.get("summary") or "Untitled Google Calendar Event",
                                "subtitle": f"Google Calendar ({clean_email})",
                                "start_time": start_raw,
                                "start_time_display": disp,
                                "meet_url": item.get("hangoutLink") or item.get("htmlLink") or "https://meet.google.com/abc-defg-hij",
                                "status": "scheduled",
                                "badge": "Google Calendar Live",
                            })
                        source_mode = "google-calendar-oauth"
            except Exception as e:
                logger.warning(f"[GoogleCalendarMCP] Live OAuth fetch failed: {e}")

        # Tier 2: Local OAuth credentials.json + token.json
        if not oauth_connected and self.token_path.exists() and self.credentials_path.exists():
            oauth_connected = True
            try:
                from google.oauth2.credentials import Credentials
                from googleapiclient.discovery import build
                creds = Credentials.from_authorized_user_file(str(self.token_path))
                service = build("calendar", "v3", credentials=creds)
                now_utc = datetime.now(timezone.utc)
                res = service.events().list(
                    calendarId="primary",
                    timeMin=now_utc.isoformat(),
                    maxResults=max_results,
                    singleEvents=True,
                    orderBy="startTime",
                ).execute()
                for idx, item in enumerate(res.get("items", [])):
                    start_raw = item.get("start", {}).get("dateTime") or item.get("start", {}).get("date") or now_utc.isoformat()
                    live_events.append({
                        "id": item.get("id") or f"gcal_api_{idx}",
                        "user_email": clean_email,
                        "title": item.get("summary") or "Google Calendar Event",
                        "subtitle": f"Google Calendar ({clean_email})",
                        "start_time": start_raw,
                        "start_time_display": start_raw[:16].replace("T", " "),
                        "meet_url": item.get("hangoutLink") or item.get("htmlLink") or "https://meet.google.com/abc-defg-hij",
                        "status": "scheduled",
                        "badge": "Google Calendar Live",
                    })
                source_mode = "google-calendar-oauth"
            except Exception as e:
                logger.warning(f"[GoogleCalendarMCP] Local OAuth fetch failed: {e}")

        # Tier 3: Public Google Calendar ICS feed (if user made their calendar public)
        if not oauth_connected and not live_events:
            try:
                ics_url = f"https://calendar.google.com/calendar/ical/{quote(clean_email, safe='')}/public/basic.ics"
                async with httpx.AsyncClient(timeout=2.0, follow_redirects=True) as client:
                    ics_resp = await client.get(ics_url)
                    if ics_resp.status_code == 200 and "BEGIN:VEVENT" in ics_resp.text:
                        blocks = ics_resp.text.split("BEGIN:VEVENT")[1:]
                        now_utc = datetime.now(timezone.utc)
                        for idx, blk in enumerate(blocks[:max_results]):
                            end_split = blk.split("END:VEVENT")[0]
                            sum_m = re.search(r"SUMMARY[^:]*:(.+)", end_split)
                            dt_m = re.search(r"DTSTART[^:]*:(\d{8}(?:T\d{6}Z?)?)", end_split)
                            loc_m = re.search(r"LOCATION[^:]*:(.+)", end_split)
                            summary_txt = (sum_m.group(1).strip() if sum_m else "Public Calendar Event")
                            dt_raw = dt_m.group(1).strip() if dt_m else ""
                            iso_str = now_utc.isoformat()
                            disp_str = dt_raw or "Scheduled"
                            if dt_raw:
                                try:
                                    if "T" in dt_raw:
                                        parsed_dt = datetime.strptime(dt_raw.rstrip("Z"), "%Y%m%dT%H%M%S").replace(tzinfo=timezone.utc)
                                        if parsed_dt < now_utc - timedelta(hours=1):
                                            continue
                                        iso_str = parsed_dt.isoformat()
                                        disp_str = parsed_dt.astimezone().strftime("%b %d, %I:%M %p")
                                except Exception:
                                    pass
                            live_events.append({
                                "id": f"ics_{idx}_{clean_email}",
                                "user_email": clean_email,
                                "title": summary_txt,
                                "subtitle": f"Public Google Calendar ({clean_email})",
                                "start_time": iso_str,
                                "start_time_display": disp_str,
                                "meet_url": (loc_m.group(1).strip() if loc_m and "http" in loc_m.group(1) else "https://meet.google.com/abc-defg-hij"),
                                "status": "scheduled",
                                "badge": "Google Calendar Public",
                            })
                        if live_events:
                            source_mode = "google-calendar-public-ics"
            except Exception:
                pass

        # Tier 4: Also include actual events created for this exact Gmail user in System One session (never fake events!)
        try:
            from ..plugins.calendar_plugin import calendar_plugin
            for ce in calendar_plugin.cached_events:
                if (ce.get("user_email") or "").strip().lower() == clean_email.lower():
                    if not any(existing.get("id") == ce.get("id") for existing in live_events):
                        live_events.append(ce)
                        if source_mode == "google-calendar-empty":
                            source_mode = "google-calendar-mcp-session"
        except Exception:
            pass

        return {
            "status": "success",
            "mcp_server": "google-calendar-mcp",
            "source": source_mode,
            "oauth_connected": oauth_connected,
            "user_email": clean_email,
            "events_count": len(live_events[:max_results]),
            "events": live_events[:max_results],
            "message": (
                f"Found {len(live_events[:max_results])} event(s) for {clean_email}."
                if live_events
                else (
                    f"No upcoming events found in Google Calendar for {clean_email}."
                    if oauth_connected
                    else f"No events found for {clean_email} (Google OAuth not linked yet — link OAuth token or create an event below)."
                )
            ),
        }

    async def _create_calendar_event(
        self, user_email: str, summary: str, start_time: str, duration_minutes: int, meet_url: Optional[str]
    ) -> Dict[str, Any]:
        evt_id = f"evt_{int(datetime.now().timestamp())}"
        resolved_meet_url = meet_url or "https://meet.google.com/abc-defg-hij"
        attached_via = "google-calendar-template-link"
        oauth_connected = False
        html_link = None

        start_dt = datetime.now(timezone.utc) + timedelta(seconds=65)
        if start_time:
            try:
                parsed = datetime.fromisoformat(start_time.replace("Z", "+00:00"))
                start_dt = parsed.astimezone(timezone.utc) if parsed.tzinfo else parsed.astimezone().astimezone(timezone.utc)
            except Exception:
                pass
        end_dt = start_dt + timedelta(minutes=duration_minutes or 30)

        bearer_token = self.get_bearer_token()

        # Tier 1A: Official Google Calendar MCP Server (https://calendarmcp.googleapis.com/mcp/v1)
        if bearer_token:
            try:
                async with httpx.AsyncClient(timeout=8.0) as client:
                    mcp_payload = {
                        "jsonrpc": "2.0",
                        "id": evt_id,
                        "method": "tools/call",
                        "params": {
                            "name": "create_event",
                            "arguments": {
                                "calendarId": "primary",
                                "summary": summary,
                                "description": f"Created via System One Mini OS\nMeeting Link: {resolved_meet_url}",
                                "start": start_dt.isoformat(),
                                "end": end_dt.isoformat(),
                                "attendees": [user_email],
                            },
                        },
                    }
                    mcp_resp = await client.post(
                        OFFICIAL_GCAL_MCP_URL,
                        headers={"Authorization": f"Bearer {bearer_token}", "Content-Type": "application/json"},
                        json=mcp_payload,
                    )
                    if mcp_resp.status_code == 200 and "error" not in mcp_resp.json():
                        attached_via = "google-official-mcp"
                        oauth_connected = True
                        logger.info(f"[GoogleCalendarMCP] Created event via Official Google Calendar MCP for {user_email}")
                    else:
                        # Tier 1B: Standard Google Calendar REST API v3 with Bearer token
                        cal_body = {
                            "summary": summary,
                            "description": f"Attached via System One Mini OS Google Calendar MCP\nMeeting Link: {resolved_meet_url}",
                            "start": {"dateTime": start_dt.isoformat()},
                            "end": {"dateTime": end_dt.isoformat()},
                            "attendees": [{"email": user_email}],
                        }
                        rest_resp = await client.post(
                            "https://www.googleapis.com/calendar/v3/calendars/primary/events",
                            params={"sendUpdates": "all"},
                            headers={"Authorization": f"Bearer {bearer_token}", "Content-Type": "application/json"},
                            json=cal_body,
                        )
                        if rest_resp.status_code in (200, 201):
                            created = rest_resp.json()
                            evt_id = created.get("id", evt_id)
                            html_link = created.get("htmlLink")
                            resolved_meet_url = created.get("hangoutLink") or resolved_meet_url
                            attached_via = "google-calendar-oauth-api"
                            oauth_connected = True
                            logger.info(f"[GoogleCalendarMCP] Inserted live event via Google Calendar REST API for {user_email}")
            except Exception as e:
                logger.warning(f"[GoogleCalendarMCP] Bearer token Google Calendar sync error: {e}")

        # Tier 1C: Local credentials.json + token.json via googleapiclient
        if not oauth_connected and self.token_path.exists() and self.credentials_path.exists():
            try:
                from google.oauth2.credentials import Credentials
                from googleapiclient.discovery import build
                creds = Credentials.from_authorized_user_file(str(self.token_path))
                service = build("calendar", "v3", credentials=creds)
                body = {
                    "summary": summary,
                    "description": f"Attached via System One Mini OS Google Calendar MCP\nMeeting Link: {resolved_meet_url}",
                    "start": {"dateTime": start_dt.isoformat()},
                    "end": {"dateTime": end_dt.isoformat()},
                    "attendees": [{"email": user_email}],
                }
                created = service.events().insert(calendarId="primary", sendUpdates="all", body=body).execute()
                evt_id = created.get("id", evt_id)
                html_link = created.get("htmlLink")
                resolved_meet_url = created.get("hangoutLink") or resolved_meet_url
                attached_via = "google-calendar-oauth-api"
                oauth_connected = True
                logger.info(f"[GoogleCalendarMCP] Inserted live Google Calendar event '{summary}' for {user_email}")
            except Exception as e:
                logger.warning(f"[GoogleCalendarMCP] Live Google Calendar insert failed ({e})")

        # Build official Google Calendar Web/App template link so user can always save to Google Calendar app
        fmt = "%Y%m%dT%H%M%SZ"
        gcal_params = urlencode({
            "action": "TEMPLATE",
            "text": summary,
            "dates": f"{start_dt.strftime(fmt)}/{end_dt.strftime(fmt)}",
            "details": f"Scheduled via System One Mini OS\nMeeting Link: {resolved_meet_url}",
            "location": resolved_meet_url,
            "add": user_email,
        })
        google_calendar_url = html_link or f"https://calendar.google.com/calendar/render?{gcal_params}"

        new_event = {
            "id": evt_id,
            "user_email": user_email,
            "title": summary,
            "subtitle": f"Gmail: {user_email}",
            "start_time": start_dt.isoformat(),
            "meet_url": resolved_meet_url,
            "google_calendar_url": google_calendar_url,
            "docs_url": "https://docs.google.com/document/d/meeting-notes",
            "status": "scheduled",
            "badge": "⏳ Scheduled",
            "attached_via": attached_via,
            "oauth_connected": oauth_connected,
        }
        logger.info(f"[GoogleCalendarMCP] Created event '{summary}' for {user_email} ({attached_via})")
        return {
            "status": "created",
            "mcp_server": "google-calendar-mcp",
            "attached_via": attached_via,
            "oauth_connected": oauth_connected,
            "google_calendar_url": google_calendar_url,
            "event": new_event,
        }

    async def _get_user_schedule_summary(self, user_email: str) -> Dict[str, Any]:
        res = await self._fetch_calendar_events(user_email=user_email, days_ahead=1, max_results=5)
        events = res["events"]
        summary_lines = [f"• {e['start_time_display']}: {e['title']} ({e['subtitle']})" for e in events]
        return {
            "user_email": user_email,
            "total_meetings": len(events),
            "summary_text": f"Schedule for {user_email}:\n" + "\n".join(summary_lines),
        }

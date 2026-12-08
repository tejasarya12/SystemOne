---
name: Google Calendar Ingestion & Autonomous Browser Staging
description: Connects to Google Calendar via MCP for a target Gmail user, renders spatial timeline cards, and pre-warms Chromium workspace tabs.
version: 1.0.0
tools:
  - google-calendar-mcp
  - tab_semaphore
  - playwright_chromium
steps:
  1: Query google-calendar-mcp tool fetch_calendar_events for the specified Gmail user.
  2: Ingest event metadata (summary, time, Meet URL, Docs link) into spatial hand-drawn cards.
  3: Schedule autonomous pre-warming timer to trigger at T-60s before start time.
  4: Acquire a slot from TabBudgetSemaphore(3).
  5: If 3/3 tab slots are full, evict the oldest idle staged tab via LRU policy.
  6: Launch Chromium browser context with muted mic/camera to pre-warm the meeting and docs.
  7: Update spatial card status to Staged & Ready (PID: N) and emit telemetry badge.
---

# Calendar Pre-Warming Guidelines

- Respect the 3-tab memory ceiling on standard 8-16 GB consumer laptops.
- Keep audio and video tracks muted upon pre-launch so meetings do not disrupt the user.

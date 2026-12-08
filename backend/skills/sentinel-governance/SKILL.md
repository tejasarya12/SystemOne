---
name: Anti-Ostrich Deadlock Sentinel & Preemption
description: Monitors hardware concurrency queues for circular wait-and-hold deadlocks between background staging and active user synthesis.
version: 1.0.0
tools:
  - tev1:4b
  - inference_mutex
  - tab_semaphore
  - action_journal
steps:
  1: Continuous Sentinel loop monitors wait queues of TabBudgetSemaphore and InferenceMutex.
  2: Detect mutual lock contention exceeding 3.0 seconds (or simulated /sentinel injection).
  3: Query System-1 tev1:4b with task priorities and resource wait vectors.
  4: Execute non-destructive preemption via Action Journal: pause lower-priority background staging.
  5: Release held permits so the active user task completes immediately.
  6: Automatically re-queue and resume the background task once active task yields.
  7: Update affected canvas card with badge (⏸️ Yielded to active task ➔ ▶️ Resumed).
---

# Deadlock Sentinel Guidelines

- Replaces traditional operating system Ostrich algorithms (ignoring lock contention).
- Always prioritize user-initiated active synthesis over asynchronous background pre-warming.
- Keep preemption decisions under 25ms.

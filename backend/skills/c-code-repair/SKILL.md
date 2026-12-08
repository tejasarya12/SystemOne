---
name: C Code Diagnostic & Autonomous Patching
description: Analyzes C source snippets for syntax defects, missing stdlib includes, and memory leaks, then synthesizes a verified drop-in fix.
version: 1.0.0
tools:
  - tev1:4b
  - qwen2.5-coder:7b
  - action_journal
steps:
  1: Receive C code snippet and card coordinates from the spatial canvas.
  2: Classify primary defect via System-1 tev1:4b (/v1/systemone) in <15ms.
  3: Highlight defective card with amber warning badge and show [⚡ Fix Code] trigger.
  4: Acquire InferenceMutex to protect CPU from concurrent generation spikes.
  5: Prompt System-2 qwen2.5-coder:7b to generate repaired code with stdlib headers, null checks, and free() deallocations.
  6: Record original and repaired snippet in the append-only Action Journal for /rollback.
  7: Replace card content on Excalidraw canvas and turn card badge green (✓ Verified).
---

# C Code Repair Skill Guidelines

When executing this skill:
- Always ensure `#include <stdlib.h>` is present if dynamic allocation (`malloc`, `calloc`, `realloc`, `free`) is used.
- Guard every pointer returned by `malloc` with a `NULL` check before dereferencing.
- Always append `free(ptr);` before function return to prevent memory leaks.
- Strictly preserve user variable naming and indentation style.

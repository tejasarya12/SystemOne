---
name: Spec-Driven C Code Generation
description: Generates clean, safe, compilable C programs from natural-language specifications following Addy Osmani's spec-driven and hardening engineering skills.
version: 1.0.0
tools:
  - tev1:0.8b
  - qwen2.5-coder:7b
  - action_journal
steps:
  1: Extract the exact functional specification, inputs, outputs, and edge cases from the prompt.
  2: Select minimal standard headers required (#include <stdio.h>, <stdlib.h>, <stdbool.h>, etc.).
  3: Validate untrusted user inputs (e.g., check scanf return values and bounds before use).
  4: Implement clean, single-purpose logic with shallow nesting and explicit return codes.
  5: Ensure zero memory leaks, uninitialized variables, or missing semicolons.
  6: Output pure compilable C code directly tailored to the prompt and render it on the canvas.
---

# Spec-Driven C Code Generation Skill (Addy Osmani Agent Skills Pattern)

When generating a new C program from a user prompt:

1. **Specification First (`spec-driven-development`):**
   - Understand the exact problem statement (e.g., checking even/odd, computing factorial, reversing a string, sorting an array) before writing any line of code.
   - Never substitute unrelated boilerplate (such as `malloc` examples) for a pure computation prompt.
2. **Input Boundary Hardening (`security-and-hardening`):**
   - Always check `scanf(...) == 1` (or `fgets` parsing) when reading user input so invalid input fails safely with an error message and non-zero exit code.
   - Handle boundary values cleanly (e.g., `0`, negative integers, empty inputs).
3. **Clean Modular C (`incremental-implementation`):**
   - Include all required headers (`<stdio.h>`, etc.).
   - Use clear helper functions when appropriate, descriptive `printf` prompts/results, and explicit `return 0;`.
   - Output ONLY valid, compilable C code without conversational filler.

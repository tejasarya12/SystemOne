---
name: Mermaid Vector Diagram Synthesis
description: Generates clean, valid Mermaid diagrams directly via LLM synthesis guided by diagram-type selection rules and bundled syntax references.
version: 2.0.0
tools:
  - tev1:0.8b
  - qwen2.5-coder:7b
  - mermaid_to_excalidraw
references:
  - references/flowcharts.md
  - references/sequence-diagrams.md
  - references/class-diagrams.md
  - references/erd-diagrams.md
  - references/architecture-diagrams.md
steps:
  1: Identify the user's domain entities, relationships, and temporal or structural flow.
  2: Select the optimal Mermaid diagram type using the Diagram Selection Guide.
  3: Load the corresponding syntax reference from references/ (flowcharts, sequence, class, ERD, or architecture).
  4: Acquire InferenceMutex and prompt qwen2.5-coder:7b with the loaded reference context to emit raw Mermaid syntax.
  5: Validate and strip markdown fences or prose so only valid Mermaid DSL remains.
  6: Convert Mermaid DSL into native draggable Excalidraw shapes on the spatial canvas.
---

# Mermaid Diagrams Skill

## Diagram Type Selection Guide

Choose the diagram type that best matches the user's intent:

- **Flowchart (`flowchart TD` / `flowchart LR`)**: Processes, algorithms, decision trees, CI/CD pipelines, state workflows, or request routing. See `references/flowcharts.md`.
- **Sequence Diagram (`sequenceDiagram`)**: Time-ordered interactions between actors/services, network handshakes (TCP, WebSocket, OAuth), API request-response lifecycles. See `references/sequence-diagrams.md`.
- **Entity-Relationship Diagram (`erDiagram`)**: Database schemas, tables, primary/foreign keys, and cardinality (`||--o{`). See `references/erd-diagrams.md`.
- **Class Diagram (`classDiagram`)**: Object-oriented models, interfaces, inheritance, methods, and composition. See `references/class-diagrams.md`.
- **System / Architecture (`flowchart TB` with subgraphs)**: Cloud topologies, microservices boundaries, C4 container/component layouts. See `references/architecture-diagrams.md`.

## Strict Output Rules

- Output ONLY raw Mermaid code (never include explanations or conversational prose).
- Always quote node labels containing parentheses, brackets, colons, or special characters: `A["Validate Input (Step 1)"]`.
- Keep node labels concise (2-6 words) so Excalidraw shapes stay readable.
- Never invent generic unrelated diagrams; every node and arrow must come directly from the user's prompt.

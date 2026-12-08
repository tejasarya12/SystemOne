# Flowcharts Reference (`flowchart TD` / `flowchart LR`)

## Declaration & Direction
- Start with `flowchart TD` (top-down) or `flowchart LR` (left-right).

## Node Shapes
- Rectangle (process): `A["Process Step"]`
- Rounded (start/end): `Start(["Start"])`
- Diamond (decision): `Check{"Is Valid?"}`
- Cylinder (database): `DB[("PostgreSQL")]`
- Circle: `C(("Event"))`

## Edges & Labels
- Solid arrow: `A --> B`
- Labeled arrow: `Check -->|"Yes"| Success`
- Dotted arrow: `A -.-> B`
- Thick arrow: `A ==> B`

## Subgraphs (Grouping)
```mermaid
flowchart TD
    subgraph Backend["Backend Services"]
        API["REST API"] --> DB[("Database")]
    end
```

## Syntax Pitfalls to Avoid
- Never leave spaces in node IDs (`user_service`, not `user service`).
- Always wrap labels containing `()`, `[]`, `:`, or `/` in double quotes `"..."`.
- Avoid `end` as a lowercase node ID (reserved keyword in Mermaid); use `EndNode["End"]`.

# Entity-Relationship Diagrams Reference (`erDiagram`)

## Declaration & Entities
- Start with `erDiagram`.
- Define entities with attribute types, names, and keys (`PK`, `FK`, `UK`):
  ```mermaid
  erDiagram
      USER ||--o{ ORDER : places
      ORDER ||--|{ LINE_ITEM : contains
      USER {
          int id PK
          string email UK
          string name
      }
      ORDER {
          int id PK
          int user_id FK
          datetime created_at
      }
  ```

## Cardinality Operators
- Exactly one to zero or more: `||--o{`
- Exactly one to one or more: `||--|{`
- Zero or one to zero or more: `|o--o{`
- Use uppercase entity names (`USER`, `ORDER_ITEM`) with underscores, no spaces.

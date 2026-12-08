# Sequence Diagrams Reference (`sequenceDiagram`)

## Declaration & Participants
- Start with `sequenceDiagram`.
- Optional: add `autonumber` on line 2 to number steps automatically.
- Declare actors/participants explicitly with readable aliases:
  ```mermaid
  sequenceDiagram
      autonumber
      participant Client as Web Browser
      participant Server as API Gateway
      participant DB as Database
  ```

## Message Arrows
- Synchronous request: `Client->>Server: GET /api/items`
- Dotted response: `Server-->>Client: 200 OK (JSON)`
- Async / open arrow: `Server-)Worker: Enqueue Job`

## Control Blocks & Notes
- Conditional branches:
  ```mermaid
  alt Valid Token
      Server-->>Client: 200 Authorized
  else Expired Token
      Server-->>Client: 401 Unauthorized
  end
  ```
- Loops & optional blocks:
  ```mermaid
  loop Every 30s
      Client->>Server: Heartbeat Ping
  end
  ```
- Notes:
  `Note over Client,Server: Connection Established`

## Syntax Pitfalls to Avoid
- Do not put unescaped semicolons `;` inside message labels.
- Ensure every `alt`, `opt`, or `loop` has a matching `end`.
- Keep participant IDs alphanumeric (`Client`, `AuthService`, not `Auth Service`).

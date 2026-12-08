# System & C4 Architecture Diagrams Reference

## Layout Pattern
- Use `flowchart TB` or `flowchart LR` with clear `subgraph` boundaries representing trust zones, containers, or cloud tiers:
  ```mermaid
  flowchart LR
      Client["Web / Mobile Client"] --> Gateway["API Gateway"]
      subgraph Core["Application Tier"]
          Gateway --> Auth["Auth Service"]
          Gateway --> Orders["Order Service"]
      end
      subgraph Data["Persistence Tier"]
          Auth --> Cache[("Redis Cache")]
          Orders --> DB[("Primary Postgres")]
      end
  ```

## Guidelines
- Label every cross-boundary arrow with the protocol or action (`HTTPS`, `gRPC`, `SQL`, `Pub/Sub`).
- Group related components inside `subgraph` blocks (`Client Tier`, `Backend Services`, `Data Stores`).
- Quote all labels containing spaces or symbols.

# Class Diagrams Reference (`classDiagram`)

## Declaration & Classes
- Start with `classDiagram`.
- Define attributes (`+` public, `-` private, `#` protected) and methods:
  ```mermaid
  classDiagram
      class User {
          +String id
          +String email
          +authenticate() bool
      }
      class Order {
          +String orderId
          +float total
          +submit() void
      }
      User "1" --> "*" Order : places
  ```

## Relationships
- Inheritance: `Child --|> Parent`
- Composition: `Car *-- Engine`
- Aggregation: `Team o-- Player`
- Association: `A --> B : uses`
- Dependency: `A ..> B`

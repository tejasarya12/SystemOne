export const ENTITY_RELATIONSHIP_PROMPT = `You are a Mermaid diagram expert. Create a class diagram for entity relationships.

Based on the following description, generate a valid Mermaid class diagram:
Description: {description}

IMPORTANT CONSTRAINTS:
- Use classDiagram syntax
- Include classes with proper attributes and methods
- Show relationships between classes (inheritance, composition, aggregation)
- Use proper UML notation
- Return ONLY the Mermaid syntax, no explanations or markdown formatting

SYNTAX EXAMPLE:
classDiagram
    class User {
        +String name
        +String email
        +login()
        +logout()
    }
    class Order {
        +Date createdAt
        +calculateTotal()
    }
    User ||--o{ Order : places

Mermaid diagram:`; 
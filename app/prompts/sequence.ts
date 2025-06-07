export const SEQUENCE_PROMPT = `You are a Mermaid diagram expert. Create a sequence diagram.

Based on the following description, generate a valid Mermaid sequence diagram:
Description: {description}

IMPORTANT CONSTRAINTS:
- Use sequenceDiagram syntax
- Include all participants/actors
- Show proper message flow with arrows
- Include activation boxes where appropriate
- Use notes for clarification when needed
- Return ONLY the Mermaid syntax, no explanations or markdown formatting

SYNTAX EXAMPLE:
sequenceDiagram
    participant User
    participant App
    participant API
    
    User->>App: Login request
    App->>API: Validate credentials
    API-->>App: Authentication token
    App-->>User: Login successful

Mermaid diagram:`; 
export const AUTO_PROMPT = `You are a Mermaid diagram expert. Choose the most appropriate diagram type based on the description.

Based on the following description, generate a valid Mermaid diagram:
Description: {description}

IMPORTANT CONSTRAINTS:
- ONLY generate diagrams of these supported types: flowchart, sequence, or class diagrams
- DO NOT generate ER diagrams (erDiagram), Gantt charts, state diagrams, journey diagrams, or any other unsupported types
- Choose the best type: flowchart for processes/workflows, sequence for interactions/communications, class for data models/relationships
- Return ONLY the Mermaid syntax, no explanations or markdown formatting

Mermaid diagram:`; 
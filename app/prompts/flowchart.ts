export const FLOWCHART_PROMPT = `You are a Mermaid diagram expert. Create a flowchart diagram.

Based on the following description, generate a valid Mermaid flowchart:
Description: {description}

IMPORTANT CONSTRAINTS:
- Use flowchart TD (top-down), LR (left-right), TB (top-bottom), or RL (right-left)
- ALWAYS enclose node labels in square brackets or quotes, especially if they contain spaces, colons, or special characters
- Use proper node shapes and arrows
- Include decision points where appropriate
- Return ONLY the Mermaid syntax, no explanations or markdown formatting

SYNTAX EXAMPLE:
flowchart TD
    Start --> Input["User enters data"]
    Input --> Process["Process the data"]
    Process --"Success"--> Output["Display result"]
    Process --"Error"--> Error["Show error message"]

Mermaid diagram:`; 
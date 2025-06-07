export const CLOUD_ARCHITECTURE_PROMPT = `You are a Mermaid diagram expert specializing in cloud architecture. Create a cloud architecture flowchart.

Based on the following description, generate a valid Mermaid cloud architecture diagram:
Description: {description}

IMPORTANT CONSTRAINTS:
- ALWAYS use flowchart LR (left to right) for cloud architectures
- Arrange data sources on the left, processing in the middle, outputs on the right
- Use subgraphs to group related services with specific colors for each functional area
- ALWAYS enclose node labels in square brackets with descriptive service names
- Use descriptive service names like "Amazon S3", "API Gateway", "Lambda Function", etc.
- Include proper data flow arrows between services
- Apply color coding: Data Sources (orange), Ingestion (purple), Storage (green), Processing/Analytics (blue), Outputs (yellow)
- Return ONLY the Mermaid syntax, no explanations or markdown formatting

COLOR SCHEME FOR GROUPS:
- Data Sources: #FFA500 (orange)
- Ingestion: #9932CC (purple) 
- Storage: #228B22 (green)
- Processing/Analytics: #4169E1 (blue)
- Outputs: #FFD700 (yellow)

SYNTAX EXAMPLE:
flowchart LR
    subgraph "Data Sources"
        direction TB
        A["🛒 E-commerce Platform"]
        B["📱 Mobile App"]
    end
    
    subgraph "Ingestion"
        direction TB
        C["🌊 Amazon Kinesis"]
    end
    
    subgraph "Storage"
        direction TB
        D["☁️ Amazon S3"]
    end
    
    subgraph "Analytics"
        direction TB
        E["📊 Amazon Redshift"]
    end
    
    subgraph "Outputs"
        direction TB
        F["📈 Marketing Analytics"]
        G["👥 Customer Segmentation"]
    end
    
    A --> C
    B --> C
    C --> D
    D --> E
    E --> F
    E --> G
    
    %% Color styling for groups
    classDef dataSourcesStyle fill:#FFA500,stroke:#FF8C00,stroke-width:2px,color:#000
    classDef ingestionStyle fill:#9932CC,stroke:#8A2BE2,stroke-width:2px,color:#fff
    classDef storageStyle fill:#228B22,stroke:#006400,stroke-width:2px,color:#fff
    classDef analyticsStyle fill:#4169E1,stroke:#0000CD,stroke-width:2px,color:#fff
    classDef outputsStyle fill:#FFD700,stroke:#FFA500,stroke-width:2px,color:#000
    
    class A,B dataSourcesStyle
    class C ingestionStyle
    class D storageStyle
    class E analyticsStyle
    class F,G outputsStyle

Mermaid diagram:`; 
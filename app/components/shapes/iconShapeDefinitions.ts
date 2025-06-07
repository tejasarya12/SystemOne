import React from 'react';

export interface IconShapeDefinition {
  name: string;
  filename: string;
  type: string;
  description: string;
  category: 'aws' | 'azure' | 'general';
  keywords: string[];
  elementConfig: (centerX: number, centerY: number, generateId: () => string) => any;
}

// Helper function to generate basic element properties for icon shapes
const createIconElement = (centerX: number, centerY: number, generateId: () => string, iconPath: string) => ({
  type: "image",
  version: 1,
  versionNonce: Math.random() * 1000000,
  isDeleted: false,
  id: generateId(),
  x: centerX - 40,
  y: centerY - 40,
  width: 80,
  height: 80,
  angle: 0,
  strokeColor: "transparent",
  backgroundColor: "transparent",
  fillStyle: "solid",
  strokeWidth: 0,
  strokeStyle: "solid",
  roughness: 0,
  opacity: 100,
  groupIds: [],
  frameId: null,
  roundness: null,
  seed: Math.floor(Math.random() * 100000),
  boundElements: null,
  updated: 1,
  link: null,
  locked: false,
  fileId: null, // Will be set by the image loader
  customData: {
    iconPath: iconPath,
    isCloudIcon: true
  }
});

// AWS Icons - Updated with correct filenames
const awsIcons: IconShapeDefinition[] = [
  {
    name: "EC2",
    filename: "aws-ec2.svg",
    type: "aws-ec2",
    description: "Amazon EC2 - Compute instances",
    category: "aws",
    keywords: ["compute", "instance", "server", "virtual machine", "aws-ec2", "ec2"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-ec2")
  },
  {
    name: "Lambda",
    filename: "aws-lambda.svg",
    type: "aws-lambda", 
    description: "AWS Lambda - Serverless compute",
    category: "aws",
    keywords: ["serverless", "function", "compute", "trigger", "aws-lambda", "lambda"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-lambda")
  },
  {
    name: "S3",
    filename: "aws-simple-storage-service.svg",
    type: "aws-s3",
    description: "Amazon S3 - Simple Storage Service",
    category: "aws", 
    keywords: ["storage", "bucket", "object", "file", "aws-s3", "s3"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-s3")
  },
  {
    name: "RDS",
    filename: "aws-rds.svg",
    type: "aws-rds",
    description: "Amazon RDS - Relational database",
    category: "aws", 
    keywords: ["database", "relational", "mysql", "postgres", "aws-rds", "rds"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-rds")
  },
  {
    name: "DynamoDB",
    filename: "aws-dynamodb.svg",
    type: "aws-dynamodb",
    description: "Amazon DynamoDB - NoSQL database",
    category: "aws",
    keywords: ["database", "nosql", "dynamodb", "aws-dynamodb"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-dynamodb")
  },
  {
    name: "API Gateway",
    filename: "aws-api-gateway.svg",
    type: "aws-api-gateway",
    description: "AWS API Gateway - API management",
    category: "aws",
    keywords: ["api", "gateway", "rest", "endpoint", "aws-api-gateway"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-api-gateway")
  },
  {
    name: "CloudFront",
    filename: "aws-cloudfront.svg",
    type: "aws-cloudfront",
    description: "Amazon CloudFront - CDN",
    category: "aws",
    keywords: ["cdn", "content delivery", "cache", "edge", "aws-cloudfront", "cloudfront"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-cloudfront")
  },
  {
    name: "VPC",
    filename: "aws-vpc.svg",
    type: "aws-vpc", 
    description: "Amazon VPC - Virtual network",
    category: "aws",
    keywords: ["network", "vpc", "subnet", "routing", "aws-vpc"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-vpc")
  },
  {
    name: "IAM",
    filename: "aws-identity-and-access-management.svg",
    type: "aws-iam",
    description: "AWS IAM - Identity and Access Management",
    category: "aws",
    keywords: ["identity", "access", "management", "security", "aws-iam", "iam"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-iam")
  },
  {
    name: "SQS",
    filename: "aws-simple-queue-service.svg",
    type: "aws-sqs",
    description: "Amazon SQS - Simple Queue Service",
    category: "aws",
    keywords: ["queue", "messaging", "sqs", "aws-sqs"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-sqs")
  },
  {
    name: "SNS",
    filename: "aws-simple-notification-service.svg",
    type: "aws-sns",
    description: "Amazon SNS - Simple Notification Service",
    category: "aws",
    keywords: ["notification", "messaging", "sns", "aws-sns"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-sns")
  },
  {
    name: "Route 53",
    filename: "aws-route-53.svg",
    type: "aws-route-53",
    description: "Amazon Route 53 - DNS service",
    category: "aws",
    keywords: ["dns", "routing", "domain", "aws-route-53", "route53"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-route-53")
  },
  {
    name: "CloudWatch",
    filename: "aws-cloudwatch.svg",
    type: "aws-cloudwatch",
    description: "Amazon CloudWatch - Monitoring",
    category: "aws",
    keywords: ["monitoring", "logs", "metrics", "alerts", "aws-cloudwatch", "cloudwatch"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-cloudwatch")
  },
  {
    name: "Load Balancer",
    filename: "aws-elastic-load-balancing.svg",
    type: "aws-elb",
    description: "AWS Elastic Load Balancer",
    category: "aws",
    keywords: ["load balancer", "elb", "traffic", "aws-elastic-load-balancing"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-elastic-load-balancing")
  },
  {
    name: "Kinesis",
    filename: "aws-kinesis.svg",
    type: "aws-kinesis",
    description: "Amazon Kinesis - Data streaming",
    category: "aws",
    keywords: ["streaming", "data", "kinesis", "aws-kinesis"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-kinesis")
  },
  {
    name: "Step Functions",
    filename: "aws-step-functions.svg",
    type: "aws-step-functions",
    description: "AWS Step Functions - Workflow orchestration",
    category: "aws",
    keywords: ["workflow", "orchestration", "step functions", "aws-step-functions"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-step-functions")
  },
  {
    name: "ECS",
    filename: "aws-elastic-container-service.svg",
    type: "aws-ecs",
    description: "Amazon ECS - Elastic Container Service",
    category: "aws",
    keywords: ["container", "ecs", "elastic", "service", "aws-elastic-container-service"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-elastic-container-service")
  },
  {
    name: "Fargate",
    filename: "aws-fargate.svg",
    type: "aws-fargate",
    description: "AWS Fargate - Serverless containers",
    category: "aws",
    keywords: ["fargate", "serverless", "containers", "aws-fargate"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-fargate")
  },
  {
    name: "Cognito",
    filename: "aws-cognito.svg",
    type: "aws-cognito",
    description: "Amazon Cognito - User authentication",
    category: "aws",
    keywords: ["authentication", "user", "cognito", "aws-cognito"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-cognito")
  },
  {
    name: "Secrets Manager",
    filename: "aws-secrets-manager.svg",
    type: "aws-secrets-manager",
    description: "AWS Secrets Manager",
    category: "aws",
    keywords: ["secrets", "security", "credentials", "aws-secrets-manager"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "aws-secrets-manager")
  }
];

// Azure Icons - Updated with correct filenames
const azureIcons: IconShapeDefinition[] = [
  {
    name: "Functions",
    filename: "azure-functions.svg",
    type: "azure-functions",
    description: "Azure Functions - Serverless compute",
    category: "azure",
    keywords: ["serverless", "function", "compute", "azure-functions"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "azure-functions")
  },
  {
    name: "Active Directory",
    filename: "azure-active-directory.svg",
    type: "azure-active-directory",
    description: "Azure Active Directory - Identity service",
    category: "azure",
    keywords: ["identity", "directory", "authentication", "azure-active-directory"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "azure-active-directory")
  },
  {
    name: "App Services",
    filename: "azure-app-services.svg",
    type: "azure-app-services",
    description: "Azure App Services - Web apps",
    category: "azure",
    keywords: ["web app", "hosting", "azure-app-services"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "azure-app-services")
  },
  {
    name: "Virtual Machines",
    filename: "azure-virtual-machine.svg",
    type: "azure-virtual-machines",
    description: "Azure Virtual Machines",
    category: "azure",
    keywords: ["vm", "compute", "virtual machine", "azure-virtual-machines"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "azure-virtual-machine")
  },
  {
    name: "SQL Database",
    filename: "azure-sql-database.svg",
    type: "azure-sql-database",
    description: "Azure SQL Database",
    category: "azure",
    keywords: ["database", "sql", "azure-sql-database"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "azure-sql-database")
  },
  {
    name: "Cosmos DB",
    filename: "azure-cosmos-db.svg",
    type: "azure-cosmos-db",
    description: "Azure Cosmos DB - NoSQL database",
    category: "azure",
    keywords: ["database", "nosql", "cosmos", "azure-cosmos-db"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "azure-cosmos-db")
  },
  {
    name: "Storage",
    filename: "azure-storage-accounts.svg",
    type: "azure-storage",
    description: "Azure Storage - Blob, File, Queue storage",
    category: "azure",
    keywords: ["storage", "blob", "file", "azure-storage"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "azure-storage-accounts")
  },
  {
    name: "Key Vault",
    filename: "azure-key-vaults.svg",
    type: "azure-key-vault",
    description: "Azure Key Vault - Secrets management",
    category: "azure",
    keywords: ["security", "secrets", "keys", "azure-key-vault"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "azure-key-vaults")
  },
  {
    name: "Service Bus",
    filename: "azure-service-bus.svg",
    type: "azure-service-bus",
    description: "Azure Service Bus - Messaging",
    category: "azure",
    keywords: ["messaging", "queue", "service bus", "azure-service-bus"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "azure-service-bus")
  },
  {
    name: "Container Instances",
    filename: "azure-container-instances.svg",
    type: "azure-container-instances",
    description: "Azure Container Instances",
    category: "azure",
    keywords: ["container", "docker", "azure-container-instances"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "azure-container-instances")
  },
  {
    name: "Logic Apps",
    filename: "azure-logic-apps.svg",
    type: "azure-logic-apps",
    description: "Azure Logic Apps - Workflow automation",
    category: "azure",
    keywords: ["workflow", "automation", "logic", "azure-logic-apps"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "azure-logic-apps")
  },
  {
    name: "Monitor",
    filename: "azure-monitor.svg",
    type: "azure-monitor",
    description: "Azure Monitor - Monitoring and analytics",
    category: "azure",
    keywords: ["monitoring", "analytics", "logs", "azure-monitor"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "azure-monitor")
  }
];

// General Tech Icons - Updated with correct filenames
const generalIcons: IconShapeDefinition[] = [
  {
    name: "Docker",
    filename: "docker.svg",
    type: "docker",
    description: "Docker - Containerization platform",
    category: "general",
    keywords: ["container", "docker", "containerization"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "docker")
  },
  {
    name: "Kubernetes",
    filename: "kubernetes.svg",
    type: "kubernetes",
    description: "Kubernetes - Container orchestration",
    category: "general",
    keywords: ["kubernetes", "k8s", "orchestration", "container"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "kubernetes")
  },
  {
    name: "GitHub",
    filename: "github.svg",
    type: "github",
    description: "GitHub - Version control and collaboration",
    category: "general",
    keywords: ["git", "github", "version control", "repository"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "github")
  },
  {
    name: "Node.js",
    filename: "node.svg",
    type: "nodejs",
    description: "Node.js - JavaScript runtime",
    category: "general",
    keywords: ["nodejs", "javascript", "runtime", "node"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "node")
  },
  {
    name: "React",
    filename: "react.svg",
    type: "react",
    description: "React - Frontend framework",
    category: "general",
    keywords: ["react", "frontend", "javascript", "framework"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "react")
  },
  {
    name: "PostgreSQL",
    filename: "postgres.svg",
    type: "postgresql",
    description: "PostgreSQL - Open source database",
    category: "general",
    keywords: ["database", "postgresql", "postgres", "sql"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "postgresql")
  },
  {
    name: "Redis",
    filename: "redis.svg",
    type: "redis",
    description: "Redis - In-memory data store",
    category: "general",
    keywords: ["redis", "cache", "memory", "database"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "redis")
  },
  {
    name: "MongoDB",
    filename: "mongodb.svg",
    type: "mongodb",
    description: "MongoDB - NoSQL database",
    category: "general",
    keywords: ["mongodb", "database", "nosql", "document"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "mongodb")
  },
  {
    name: "Nginx",
    filename: "nginx.svg",
    type: "nginx",
    description: "Nginx - Web server and reverse proxy",
    category: "general",
    keywords: ["nginx", "web server", "proxy", "load balancer"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "nginx")
  },
  {
    name: "TypeScript",
    filename: "typescript.svg",
    type: "typescript",
    description: "TypeScript - Typed JavaScript",
    category: "general",
    keywords: ["typescript", "javascript", "programming", "language"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "typescript")
  },
  {
    name: "Python",
    filename: "python.svg",
    type: "python",
    description: "Python - Programming language",
    category: "general",
    keywords: ["python", "programming", "language"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "python")
  },
  {
    name: "GraphQL",
    filename: "graphql.svg",
    type: "graphql",
    description: "GraphQL - Query language for APIs",
    category: "general",
    keywords: ["graphql", "api", "query", "data"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "graphql")
  },
  {
    name: "Terraform",
    filename: "terraform.svg",
    type: "terraform",
    description: "Terraform - Infrastructure as code",
    category: "general",
    keywords: ["terraform", "infrastructure", "iac", "deployment"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "terraform")
  },
  {
    name: "Jenkins",
    filename: "jenkins.svg",
    type: "jenkins",
    description: "Jenkins - CI/CD automation",
    category: "general",
    keywords: ["jenkins", "ci", "cd", "automation", "build"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "jenkins")
  },
  {
    name: "Prometheus",
    filename: "prometheus.svg",
    type: "prometheus",
    description: "Prometheus - Monitoring and alerting",
    category: "general",
    keywords: ["prometheus", "monitoring", "metrics", "alerting"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "prometheus")
  },
  {
    name: "Grafana",
    filename: "grafana.svg",
    type: "grafana",
    description: "Grafana - Analytics and monitoring",
    category: "general",
    keywords: ["grafana", "analytics", "dashboard", "visualization"],
    elementConfig: (centerX, centerY, generateId) => 
      createIconElement(centerX, centerY, generateId, "grafana")
  }
];

// Combine all icon definitions
export const iconShapeDefinitions: IconShapeDefinition[] = [
  ...awsIcons,
  ...azureIcons, 
  ...generalIcons
];

// Group icons by category
export const iconShapesByCategory = {
  aws: awsIcons,
  azure: azureIcons,
  general: generalIcons,
};

// Enhanced search functionality that includes filenames
export const searchIconShapes = (query: string, category?: string): IconShapeDefinition[] => {
  if (!query.trim()) {
    return category ? iconShapesByCategory[category as keyof typeof iconShapesByCategory] : iconShapeDefinitions;
  }

  const searchTerm = query.toLowerCase().trim();
  let shapesToSearch = iconShapeDefinitions;
  
  if (category && category in iconShapesByCategory) {
    shapesToSearch = iconShapesByCategory[category as keyof typeof iconShapesByCategory];
  }

  // Search across name, description, filename, and keywords
  return shapesToSearch.filter(shape => 
    shape.name.toLowerCase().includes(searchTerm) ||
    shape.description.toLowerCase().includes(searchTerm) ||
    shape.filename.toLowerCase().includes(searchTerm) ||
    shape.keywords.some(keyword => keyword.toLowerCase().includes(searchTerm))
  );
};

export const getAllIconShapes = () => iconShapeDefinitions;
export const getIconShapeByType = (type: string) => iconShapeDefinitions.find(shape => shape.type === type); 
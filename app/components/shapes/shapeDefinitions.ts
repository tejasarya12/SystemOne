import React from 'react';

export interface ShapeDefinition {
  name: string;
  icon: string;
  svg: React.ReactElement;
  type: string;
  description: string;
  category: 'basic' | 'geometric' | 'tech' | 'diagram';
  elementConfig: (centerX: number, centerY: number, generateId: () => string) => any;
}

// Helper function to generate basic element properties
const createBaseElement = (type: string, centerX: number, centerY: number, generateId: () => string, overrides: any = {}) => ({
  type,
  version: 1,
  versionNonce: Math.random() * 1000000,
  isDeleted: false,
  id: generateId(),
  fillStyle: "hachure",
  strokeWidth: 2,
  strokeStyle: "solid",
  roughness: 1,
  opacity: 100,
  angle: 0,
  x: centerX,
  y: centerY,
  strokeColor: "#1e1e1e",
  backgroundColor: "transparent",
  width: 100,
  height: 100,
  seed: Math.floor(Math.random() * 100000),
  groupIds: [],
  frameId: null,
  roundness: null,
  boundElements: null,
  updated: 1,
  link: null,
  locked: false,
  ...overrides
});

export const shapeDefinitions: ShapeDefinition[] = [
  // Basic Shapes
  {
    name: "Rectangle",
    icon: "▢",
    svg: React.createElement('rect', { x: 2, y: 2, width: 20, height: 20 }),
    type: "rectangle",
    description: "Basic rectangle",
    category: "basic",
    elementConfig: (centerX, centerY, generateId) => 
      createBaseElement("rectangle", centerX, centerY, generateId)
  },
  {
    name: "Circle",
    icon: "●",
    svg: React.createElement('circle', { cx: 12, cy: 12, r: 10 }),
    type: "circle",
    description: "Perfect circle",
    category: "basic",
    elementConfig: (centerX, centerY, generateId) => 
      createBaseElement("ellipse", centerX, centerY, generateId)
  },
  {
    name: "Oval",
    icon: "⬭",
    svg: React.createElement('ellipse', { cx: 12, cy: 12, rx: 10, ry: 6 }),
    type: "oval",
    description: "Oval shape",
    category: "basic",
    elementConfig: (centerX, centerY, generateId) => 
      createBaseElement("ellipse", centerX, centerY, generateId, { width: 150, height: 80 })
  },
  {
    name: "Diamond",
    icon: "◆",
    svg: React.createElement('path', { d: "M12 2L2 22h20L12 2z" }),
    type: "diamond",
    description: "Diamond shape",
    category: "basic",
    elementConfig: (centerX, centerY, generateId) => 
      createBaseElement("diamond", centerX, centerY, generateId)
  },
  {
    name: "Line",
    icon: "—",
    svg: React.createElement('line', { x1: 2, y1: 12, x2: 22, y2: 12 }),
    type: "line",
    description: "Straight line",
    category: "basic",
    elementConfig: (centerX, centerY, generateId) => 
      createBaseElement("arrow", centerX, centerY, generateId, {
        height: 0,
        startArrowhead: null,
        endArrowhead: null,
        points: [[0, 0], [100, 0]]
      })
  },

  // Geometric Shapes
  {
    name: "Star",
    icon: "⭐",
    svg: React.createElement('path', { d: "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" }),
    type: "star",
    description: "Five-pointed star",
    category: "geometric",
    elementConfig: (centerX, centerY, generateId) => 
      createBaseElement("freedraw", centerX, centerY, generateId, {
        points: [
          [0, -40], [12, -12], [40, -12], [20, 8], [25, 36], 
          [0, 20], [-25, 36], [-20, 8], [-40, -12], [-12, -12]
        ],
        pressures: []
      })
  },
  {
    name: "Triangle",
    icon: "△",
    svg: React.createElement('path', { d: "M12 2L2 20h20L12 2z" }),
    type: "triangle",
    description: "Triangle shape",
    category: "geometric",
    elementConfig: (centerX, centerY, generateId) => 
      createBaseElement("freedraw", centerX, centerY, generateId, {
        points: [[0, -40], [35, 30], [-35, 30], [0, -40]],
        pressures: []
      })
  },
  {
    name: "Half Circle",
    icon: "◐",
    svg: React.createElement('path', { d: "M12 2A10 10 0 0 1 12 22Z" }),
    type: "halfCircle",
    description: "Semi-circle",
    category: "geometric",
    elementConfig: (centerX, centerY, generateId) => 
      createBaseElement("freedraw", centerX, centerY, generateId, {
        points: [
          [0, -40], [15, -38], [28, -30], [35, -18], [38, -5], 
          [38, 5], [35, 18], [28, 30], [15, 38], [0, 40], [0, -40]
        ],
        pressures: []
      })
  },
  {
    name: "Hexagon",
    icon: "⬡",
    svg: React.createElement('path', { d: "M17.5 3.5L22 12l-4.5 8.5h-9L4 12l4.5-8.5h9z" }),
    type: "hexagon",
    description: "Six-sided polygon",
    category: "geometric",
    elementConfig: (centerX, centerY, generateId) => 
      createBaseElement("freedraw", centerX, centerY, generateId, {
        points: [
          [0, -40], [35, -20], [35, 20], [0, 40], [-35, 20], [-35, -20], [0, -40]
        ],
        pressures: []
      })
  },
  {
    name: "Pentagon",
    icon: "⬟",
    svg: React.createElement('path', { d: "M12 2l9.5 6.9-3.6 11.1H6.1L2.5 8.9L12 2z" }),
    type: "pentagon",
    description: "Five-sided polygon",
    category: "geometric",
    elementConfig: (centerX, centerY, generateId) => 
      createBaseElement("freedraw", centerX, centerY, generateId, {
        points: [
          [0, -40], [38, -12], [24, 32], [-24, 32], [-38, -12], [0, -40]
        ],
        pressures: []
      })
  },

  // Tech/Diagram Shapes
  {
    name: "Database",
    icon: "🗄️",
    svg: React.createElement('path', { d: "M12 2C8 2 3 4 3 7v10c0 3 5 5 9 5s9-2 9-5V7c0-3-5-5-9-5zM3 9c0 3 5 5 9 5s9-2 9-5M3 14c0 3 5 5 9 5s9-2 9-5" }),
    type: "database",
    description: "Database symbol",
    category: "tech",
    elementConfig: (centerX, centerY, generateId) => 
      createBaseElement("freedraw", centerX, centerY, generateId, {
        points: [
          // Top ellipse
          [-30, -30], [-20, -35], [0, -35], [20, -35], [30, -30],
          [30, -25], [20, -20], [0, -20], [-20, -20], [-30, -25], [-30, -30],
          // Middle lines
          [-30, -10], [30, -10],
          [-30, 10], [30, 10],
          // Bottom ellipse
          [-30, 30], [-20, 35], [0, 35], [20, 35], [30, 30],
          [30, 25], [20, 20], [0, 20], [-20, 20], [-30, 25]
        ],
        pressures: []
      })
  },
  {
    name: "Cloud",
    icon: "☁️",
    svg: React.createElement('path', { d: "M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" }),
    type: "cloud",
    description: "Cloud shape",
    category: "tech",
    elementConfig: (centerX, centerY, generateId) => 
      createBaseElement("freedraw", centerX, centerY, generateId, {
        points: [
          [-30, 10], [-35, 0], [-30, -15], [-15, -25], [0, -20], 
          [15, -25], [35, -15], [40, 0], [35, 15], [15, 25], 
          [0, 20], [-15, 25], [-30, 15], [-30, 10]
        ],
        pressures: []
      })
  },
  {
    name: "Process",
    icon: "⚙️",
    svg: React.createElement('rect', { x: 2, y: 8, width: 20, height: 8, rx: 2 }),
    type: "process",
    description: "Process box",
    category: "diagram",
    elementConfig: (centerX, centerY, generateId) => 
      createBaseElement("rectangle", centerX, centerY, generateId, { 
        width: 120, 
        height: 60,
        roundness: { type: 1, value: 0.1 }
      })
  },
  {
    name: "Decision",
    icon: "◈",
    svg: React.createElement('path', { d: "M12 2l10 10-10 10L2 12z" }),
    type: "decision",
    description: "Decision diamond",
    category: "diagram",
    elementConfig: (centerX, centerY, generateId) => 
      createBaseElement("diamond", centerX, centerY, generateId, { width: 120, height: 80 })
  },
  {
    name: "Document",
    icon: "📄",
    svg: React.createElement('path', { d: "M6 2h8l6 6v12a2 2 0 01-2 2H6a2 2 0 01-2-2V4a2 2 0 012-2z" }),
    type: "document",
    description: "Document shape",
    category: "diagram",
    elementConfig: (centerX, centerY, generateId) => 
      createBaseElement("freedraw", centerX, centerY, generateId, {
        points: [
          [-30, -40], [20, -40], [30, -30], [30, 35], [25, 40], 
          [-25, 40], [-30, 35], [-30, -40]
        ],
        pressures: []
      })
  }
];

// Group shapes by category
export const shapesByCategory = {
  basic: shapeDefinitions.filter(shape => shape.category === 'basic'),
  geometric: shapeDefinitions.filter(shape => shape.category === 'geometric'),
  tech: shapeDefinitions.filter(shape => shape.category === 'tech'),
  diagram: shapeDefinitions.filter(shape => shape.category === 'diagram'),
};

export const getAllShapes = () => shapeDefinitions;
export const getShapeByType = (type: string) => shapeDefinitions.find(shape => shape.type === type); 
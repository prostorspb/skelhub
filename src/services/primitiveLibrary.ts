/**
 * Primitive Frame Library
 *
 * Built-in library of basic geometric frames (cube, pyramid, prism, etc.)
 * These are generated programmatically, not imported from STL.
 *
 * Search priority:
 * 1. Exact match in primitives (e.g., "cube" → cube frame)
 * 2. Keyword match in primitives
 * 3. Thingi10K search (sorted by complexity)
 */

import type { Node, Edge } from '../types';

export interface PrimitiveFrame {
  id: string;
  name: string;
  nameRu: string;
  keywords: string[];  // For search matching
  nodeCount: number;
  edgeCount: number;
  generator: (size: number) => { nodes: Record<string, Node>; edges: Record<string, Edge> };
}

/**
 * Generate a cube frame (8 nodes, 12 edges)
 */
function generateCube(size: number): { nodes: Record<string, Node>; edges: Record<string, Edge> } {
  const h = size / 2;
  const nodes: Record<string, Node> = {
    'n1': { id: 'n1', position: [-h, -h, -h] },
    'n2': { id: 'n2', position: [h, -h, -h] },
    'n3': { id: 'n3', position: [h, h, -h] },
    'n4': { id: 'n4', position: [-h, h, -h] },
    'n5': { id: 'n5', position: [-h, -h, h] },
    'n6': { id: 'n6', position: [h, -h, h] },
    'n7': { id: 'n7', position: [h, h, h] },
    'n8': { id: 'n8', position: [-h, h, h] },
  };

  const profileId = 'default';
  const edges: Record<string, Edge> = {
    // Bottom face
    'e1': { id: 'e1', fromNode: 'n1', toNode: 'n2', profileId },
    'e2': { id: 'e2', fromNode: 'n2', toNode: 'n3', profileId },
    'e3': { id: 'e3', fromNode: 'n3', toNode: 'n4', profileId },
    'e4': { id: 'e4', fromNode: 'n4', toNode: 'n1', profileId },
    // Top face
    'e5': { id: 'e5', fromNode: 'n5', toNode: 'n6', profileId },
    'e6': { id: 'e6', fromNode: 'n6', toNode: 'n7', profileId },
    'e7': { id: 'e7', fromNode: 'n7', toNode: 'n8', profileId },
    'e8': { id: 'e8', fromNode: 'n8', toNode: 'n5', profileId },
    // Vertical edges
    'e9': { id: 'e9', fromNode: 'n1', toNode: 'n5', profileId },
    'e10': { id: 'e10', fromNode: 'n2', toNode: 'n6', profileId },
    'e11': { id: 'e11', fromNode: 'n3', toNode: 'n7', profileId },
    'e12': { id: 'e12', fromNode: 'n4', toNode: 'n8', profileId },
  };

  return { nodes, edges };
}

/**
 * Generate a tetrahedron frame (4 nodes, 6 edges)
 */
function generateTetrahedron(size: number): { nodes: Record<string, Node>; edges: Record<string, Edge> } {
  const h = size / 2;
  // Regular tetrahedron vertices
  const sqrt2 = Math.sqrt(2);
  const sqrt3 = Math.sqrt(3);

  const nodes: Record<string, Node> = {
    'n1': { id: 'n1', position: [0, h * sqrt2 / sqrt3, 0] },  // Top
    'n2': { id: 'n2', position: [-h, -h / sqrt3, -h / sqrt2] },
    'n3': { id: 'n3', position: [h, -h / sqrt3, -h / sqrt2] },
    'n4': { id: 'n4', position: [0, -h / sqrt3, h * sqrt2 / 2] },
  };

  const profileId = 'default';
  const edges: Record<string, Edge> = {
    'e1': { id: 'e1', fromNode: 'n1', toNode: 'n2', profileId },
    'e2': { id: 'e2', fromNode: 'n1', toNode: 'n3', profileId },
    'e3': { id: 'e3', fromNode: 'n1', toNode: 'n4', profileId },
    'e4': { id: 'e4', fromNode: 'n2', toNode: 'n3', profileId },
    'e5': { id: 'e5', fromNode: 'n3', toNode: 'n4', profileId },
    'e6': { id: 'e6', fromNode: 'n4', toNode: 'n2', profileId },
  };

  return { nodes, edges };
}

/**
 * Generate a pyramid frame (5 nodes, 8 edges) - square base
 */
function generatePyramid(size: number): { nodes: Record<string, Node>; edges: Record<string, Edge> } {
  const h = size / 2;
  const height = size * 0.7;

  const nodes: Record<string, Node> = {
    'n1': { id: 'n1', position: [0, height, 0] },  // Apex
    'n2': { id: 'n2', position: [-h, 0, -h] },
    'n3': { id: 'n3', position: [h, 0, -h] },
    'n4': { id: 'n4', position: [h, 0, h] },
    'n5': { id: 'n5', position: [-h, 0, h] },
  };

  const profileId = 'default';
  const edges: Record<string, Edge> = {
    // Base
    'e1': { id: 'e1', fromNode: 'n2', toNode: 'n3', profileId },
    'e2': { id: 'e2', fromNode: 'n3', toNode: 'n4', profileId },
    'e3': { id: 'e3', fromNode: 'n4', toNode: 'n5', profileId },
    'e4': { id: 'e4', fromNode: 'n5', toNode: 'n2', profileId },
    // Apex edges
    'e5': { id: 'e5', fromNode: 'n1', toNode: 'n2', profileId },
    'e6': { id: 'e6', fromNode: 'n1', toNode: 'n3', profileId },
    'e7': { id: 'e7', fromNode: 'n1', toNode: 'n4', profileId },
    'e8': { id: 'e8', fromNode: 'n1', toNode: 'n5', profileId },
  };

  return { nodes, edges };
}

/**
 * Generate a triangular prism frame (6 nodes, 9 edges)
 */
function generatePrism(size: number): { nodes: Record<string, Node>; edges: Record<string, Edge> } {
  const h = size / 2;
  const height = size;
  const sqrt3 = Math.sqrt(3);

  const nodes: Record<string, Node> = {
    // Bottom triangle
    'n1': { id: 'n1', position: [0, 0, -h * 2 / sqrt3] },
    'n2': { id: 'n2', position: [-h, 0, h / sqrt3] },
    'n3': { id: 'n3', position: [h, 0, h / sqrt3] },
    // Top triangle
    'n4': { id: 'n4', position: [0, height, -h * 2 / sqrt3] },
    'n5': { id: 'n5', position: [-h, height, h / sqrt3] },
    'n6': { id: 'n6', position: [h, height, h / sqrt3] },
  };

  const profileId = 'default';
  const edges: Record<string, Edge> = {
    // Bottom triangle
    'e1': { id: 'e1', fromNode: 'n1', toNode: 'n2', profileId },
    'e2': { id: 'e2', fromNode: 'n2', toNode: 'n3', profileId },
    'e3': { id: 'e3', fromNode: 'n3', toNode: 'n1', profileId },
    // Top triangle
    'e4': { id: 'e4', fromNode: 'n4', toNode: 'n5', profileId },
    'e5': { id: 'e5', fromNode: 'n5', toNode: 'n6', profileId },
    'e6': { id: 'e6', fromNode: 'n6', toNode: 'n4', profileId },
    // Vertical edges
    'e7': { id: 'e7', fromNode: 'n1', toNode: 'n4', profileId },
    'e8': { id: 'e8', fromNode: 'n2', toNode: 'n5', profileId },
    'e9': { id: 'e9', fromNode: 'n3', toNode: 'n6', profileId },
  };

  return { nodes, edges };
}

/**
 * Generate an octahedron frame (6 nodes, 12 edges)
 */
function generateOctahedron(size: number): { nodes: Record<string, Node>; edges: Record<string, Edge> } {
  const h = size / 2;

  const nodes: Record<string, Node> = {
    'n1': { id: 'n1', position: [0, h, 0] },   // Top
    'n2': { id: 'n2', position: [0, -h, 0] },  // Bottom
    'n3': { id: 'n3', position: [h, 0, 0] },   // Right
    'n4': { id: 'n4', position: [-h, 0, 0] },  // Left
    'n5': { id: 'n5', position: [0, 0, h] },   // Front
    'n6': { id: 'n6', position: [0, 0, -h] },  // Back
  };

  const profileId = 'default';
  const edges: Record<string, Edge> = {
    // Top pyramid
    'e1': { id: 'e1', fromNode: 'n1', toNode: 'n3', profileId },
    'e2': { id: 'e2', fromNode: 'n1', toNode: 'n4', profileId },
    'e3': { id: 'e3', fromNode: 'n1', toNode: 'n5', profileId },
    'e4': { id: 'e4', fromNode: 'n1', toNode: 'n6', profileId },
    // Bottom pyramid
    'e5': { id: 'e5', fromNode: 'n2', toNode: 'n3', profileId },
    'e6': { id: 'e6', fromNode: 'n2', toNode: 'n4', profileId },
    'e7': { id: 'e7', fromNode: 'n2', toNode: 'n5', profileId },
    'e8': { id: 'e8', fromNode: 'n2', toNode: 'n6', profileId },
    // Middle square
    'e9': { id: 'e9', fromNode: 'n3', toNode: 'n5', profileId },
    'e10': { id: 'e10', fromNode: 'n5', toNode: 'n4', profileId },
    'e11': { id: 'e11', fromNode: 'n4', toNode: 'n6', profileId },
    'e12': { id: 'e12', fromNode: 'n6', toNode: 'n3', profileId },
  };

  return { nodes, edges };
}

/**
 * Generate a rectangular frame (box) - customizable proportions
 */
function generateBox(size: number): { nodes: Record<string, Node>; edges: Record<string, Edge> } {
  // Box with 2:1:1 proportions
  const w = size;
  const h = size / 2;
  const d = size / 2;

  const nodes: Record<string, Node> = {
    'n1': { id: 'n1', position: [-w/2, -h/2, -d/2] },
    'n2': { id: 'n2', position: [w/2, -h/2, -d/2] },
    'n3': { id: 'n3', position: [w/2, h/2, -d/2] },
    'n4': { id: 'n4', position: [-w/2, h/2, -d/2] },
    'n5': { id: 'n5', position: [-w/2, -h/2, d/2] },
    'n6': { id: 'n6', position: [w/2, -h/2, d/2] },
    'n7': { id: 'n7', position: [w/2, h/2, d/2] },
    'n8': { id: 'n8', position: [-w/2, h/2, d/2] },
  };

  const profileId = 'default';
  const edges: Record<string, Edge> = {
    'e1': { id: 'e1', fromNode: 'n1', toNode: 'n2', profileId },
    'e2': { id: 'e2', fromNode: 'n2', toNode: 'n3', profileId },
    'e3': { id: 'e3', fromNode: 'n3', toNode: 'n4', profileId },
    'e4': { id: 'e4', fromNode: 'n4', toNode: 'n1', profileId },
    'e5': { id: 'e5', fromNode: 'n5', toNode: 'n6', profileId },
    'e6': { id: 'e6', fromNode: 'n6', toNode: 'n7', profileId },
    'e7': { id: 'e7', fromNode: 'n7', toNode: 'n8', profileId },
    'e8': { id: 'e8', fromNode: 'n8', toNode: 'n5', profileId },
    'e9': { id: 'e9', fromNode: 'n1', toNode: 'n5', profileId },
    'e10': { id: 'e10', fromNode: 'n2', toNode: 'n6', profileId },
    'e11': { id: 'e11', fromNode: 'n3', toNode: 'n7', profileId },
    'e12': { id: 'e12', fromNode: 'n4', toNode: 'n8', profileId },
  };

  return { nodes, edges };
}

/**
 * Generate an icosahedron frame (12 nodes, 30 edges)
 */
function generateIcosahedron(size: number): { nodes: Record<string, Node>; edges: Record<string, Edge> } {
  const phi = (1 + Math.sqrt(5)) / 2; // Golden ratio
  const s = size / 2;

  // Icosahedron vertices
  const nodes: Record<string, Node> = {
    'n1': { id: 'n1', position: [0, s, s * phi] },
    'n2': { id: 'n2', position: [0, s, -s * phi] },
    'n3': { id: 'n3', position: [0, -s, s * phi] },
    'n4': { id: 'n4', position: [0, -s, -s * phi] },
    'n5': { id: 'n5', position: [s, s * phi, 0] },
    'n6': { id: 'n6', position: [s, -s * phi, 0] },
    'n7': { id: 'n7', position: [-s, s * phi, 0] },
    'n8': { id: 'n8', position: [-s, -s * phi, 0] },
    'n9': { id: 'n9', position: [s * phi, 0, s] },
    'n10': { id: 'n10', position: [-s * phi, 0, s] },
    'n11': { id: 'n11', position: [s * phi, 0, -s] },
    'n12': { id: 'n12', position: [-s * phi, 0, -s] },
  };

  const profileId = 'default';
  // All 30 edges of icosahedron
  const edgePairs = [
    ['n1', 'n3'], ['n1', 'n5'], ['n1', 'n7'], ['n1', 'n9'], ['n1', 'n10'],
    ['n2', 'n4'], ['n2', 'n5'], ['n2', 'n7'], ['n2', 'n11'], ['n2', 'n12'],
    ['n3', 'n6'], ['n3', 'n8'], ['n3', 'n9'], ['n3', 'n10'],
    ['n4', 'n6'], ['n4', 'n8'], ['n4', 'n11'], ['n4', 'n12'],
    ['n5', 'n7'], ['n5', 'n9'], ['n5', 'n11'],
    ['n6', 'n8'], ['n6', 'n9'], ['n6', 'n11'],
    ['n7', 'n10'], ['n7', 'n12'],
    ['n8', 'n10'], ['n8', 'n12'],
    ['n9', 'n11'], ['n10', 'n12'],
  ];

  const edges: Record<string, Edge> = {};
  edgePairs.forEach(([start, end], i) => {
    const id = `e${i + 1}`;
    edges[id] = { id, fromNode: start, toNode: end, profileId };
  });

  return { nodes, edges };
}

/**
 * Generate a simple table frame (8 nodes, 12 edges)
 */
function generateTable(size: number): { nodes: Record<string, Node>; edges: Record<string, Edge> } {
  const w = size;
  const d = size * 0.6;
  const h = size * 0.4;
  const legInset = size * 0.1;

  const nodes: Record<string, Node> = {
    // Table top corners
    'n1': { id: 'n1', position: [-w/2, h, -d/2] },
    'n2': { id: 'n2', position: [w/2, h, -d/2] },
    'n3': { id: 'n3', position: [w/2, h, d/2] },
    'n4': { id: 'n4', position: [-w/2, h, d/2] },
    // Leg bottoms
    'n5': { id: 'n5', position: [-w/2 + legInset, 0, -d/2 + legInset] },
    'n6': { id: 'n6', position: [w/2 - legInset, 0, -d/2 + legInset] },
    'n7': { id: 'n7', position: [w/2 - legInset, 0, d/2 - legInset] },
    'n8': { id: 'n8', position: [-w/2 + legInset, 0, d/2 - legInset] },
  };

  const profileId = 'default';
  const edges: Record<string, Edge> = {
    // Table top frame
    'e1': { id: 'e1', fromNode: 'n1', toNode: 'n2', profileId },
    'e2': { id: 'e2', fromNode: 'n2', toNode: 'n3', profileId },
    'e3': { id: 'e3', fromNode: 'n3', toNode: 'n4', profileId },
    'e4': { id: 'e4', fromNode: 'n4', toNode: 'n1', profileId },
    // Legs
    'e5': { id: 'e5', fromNode: 'n1', toNode: 'n5', profileId },
    'e6': { id: 'e6', fromNode: 'n2', toNode: 'n6', profileId },
    'e7': { id: 'e7', fromNode: 'n3', toNode: 'n7', profileId },
    'e8': { id: 'e8', fromNode: 'n4', toNode: 'n8', profileId },
    // Bottom braces
    'e9': { id: 'e9', fromNode: 'n5', toNode: 'n6', profileId },
    'e10': { id: 'e10', fromNode: 'n6', toNode: 'n7', profileId },
    'e11': { id: 'e11', fromNode: 'n7', toNode: 'n8', profileId },
    'e12': { id: 'e12', fromNode: 'n8', toNode: 'n5', profileId },
  };

  return { nodes, edges };
}

/**
 * Generate a simple chair frame (8 nodes, 12 edges)
 */
function generateChair(size: number): { nodes: Record<string, Node>; edges: Record<string, Edge> } {
  const w = size * 0.5;
  const d = size * 0.5;
  const seatH = size * 0.45;
  const backH = size;

  const nodes: Record<string, Node> = {
    // Seat corners
    'n1': { id: 'n1', position: [-w/2, seatH, -d/2] },
    'n2': { id: 'n2', position: [w/2, seatH, -d/2] },
    'n3': { id: 'n3', position: [w/2, seatH, d/2] },
    'n4': { id: 'n4', position: [-w/2, seatH, d/2] },
    // Back top
    'n5': { id: 'n5', position: [-w/2, backH, -d/2] },
    'n6': { id: 'n6', position: [w/2, backH, -d/2] },
    // Front legs bottom
    'n7': { id: 'n7', position: [w/2, 0, d/2] },
    'n8': { id: 'n8', position: [-w/2, 0, d/2] },
  };

  const profileId = 'default';
  const edges: Record<string, Edge> = {
    // Seat frame
    'e1': { id: 'e1', fromNode: 'n1', toNode: 'n2', profileId },
    'e2': { id: 'e2', fromNode: 'n2', toNode: 'n3', profileId },
    'e3': { id: 'e3', fromNode: 'n3', toNode: 'n4', profileId },
    'e4': { id: 'e4', fromNode: 'n4', toNode: 'n1', profileId },
    // Back
    'e5': { id: 'e5', fromNode: 'n1', toNode: 'n5', profileId },
    'e6': { id: 'e6', fromNode: 'n2', toNode: 'n6', profileId },
    'e7': { id: 'e7', fromNode: 'n5', toNode: 'n6', profileId },
    // Front legs
    'e8': { id: 'e8', fromNode: 'n3', toNode: 'n7', profileId },
    'e9': { id: 'e9', fromNode: 'n4', toNode: 'n8', profileId },
    // Bottom brace
    'e10': { id: 'e10', fromNode: 'n7', toNode: 'n8', profileId },
    // Side braces (optional stability)
    'e11': { id: 'e11', fromNode: 'n1', toNode: 'n8', profileId },
    'e12': { id: 'e12', fromNode: 'n2', toNode: 'n7', profileId },
  };

  return { nodes, edges };
}

/**
 * Library of primitive frames
 */
export const PRIMITIVE_LIBRARY: PrimitiveFrame[] = [
  {
    id: 'cube',
    name: 'Cube',
    nameRu: 'Куб',
    keywords: ['cube', 'box', 'куб', 'коробка', 'квадрат', 'square'],
    nodeCount: 8,
    edgeCount: 12,
    generator: generateCube,
  },
  {
    id: 'tetrahedron',
    name: 'Tetrahedron',
    nameRu: 'Тетраэдр',
    keywords: ['tetrahedron', 'тетраэдр', 'треугольник', 'triangle', 'pyramid', 'пирамида'],
    nodeCount: 4,
    edgeCount: 6,
    generator: generateTetrahedron,
  },
  {
    id: 'pyramid',
    name: 'Pyramid',
    nameRu: 'Пирамида',
    keywords: ['pyramid', 'пирамида', 'египет', 'egypt'],
    nodeCount: 5,
    edgeCount: 8,
    generator: generatePyramid,
  },
  {
    id: 'prism',
    name: 'Triangular Prism',
    nameRu: 'Треугольная призма',
    keywords: ['prism', 'призма', 'треугольная призма', 'triangular'],
    nodeCount: 6,
    edgeCount: 9,
    generator: generatePrism,
  },
  {
    id: 'octahedron',
    name: 'Octahedron',
    nameRu: 'Октаэдр',
    keywords: ['octahedron', 'октаэдр', 'diamond', 'алмаз', 'ромб'],
    nodeCount: 6,
    edgeCount: 12,
    generator: generateOctahedron,
  },
  {
    id: 'box',
    name: 'Rectangular Box',
    nameRu: 'Прямоугольник',
    keywords: ['rectangle', 'rectangular', 'box', 'прямоугольник', 'ящик', 'коробка'],
    nodeCount: 8,
    edgeCount: 12,
    generator: generateBox,
  },
  {
    id: 'icosahedron',
    name: 'Icosahedron',
    nameRu: 'Икосаэдр',
    keywords: ['icosahedron', 'икосаэдр', 'd20', 'dice', 'кубик'],
    nodeCount: 12,
    edgeCount: 30,
    generator: generateIcosahedron,
  },
  {
    id: 'table',
    name: 'Table',
    nameRu: 'Стол',
    keywords: ['table', 'стол', 'desk', 'столик', 'furniture', 'мебель'],
    nodeCount: 8,
    edgeCount: 12,
    generator: generateTable,
  },
  {
    id: 'chair',
    name: 'Chair',
    nameRu: 'Стул',
    keywords: ['chair', 'стул', 'seat', 'сиденье', 'furniture', 'мебель'],
    nodeCount: 8,
    edgeCount: 12,
    generator: generateChair,
  },
];

/**
 * Search primitives by query.
 * Returns primitives sorted by relevance (exact match first, then keyword match).
 */
export function searchPrimitives(query: string): PrimitiveFrame[] {
  const q = query.toLowerCase().trim();

  const results: Array<{ primitive: PrimitiveFrame; score: number }> = [];

  for (const primitive of PRIMITIVE_LIBRARY) {
    let score = 0;

    // Exact ID match
    if (primitive.id === q) {
      score = 100;
    }
    // Exact name match
    else if (primitive.name.toLowerCase() === q || primitive.nameRu.toLowerCase() === q) {
      score = 90;
    }
    // Keyword exact match
    else if (primitive.keywords.includes(q)) {
      score = 80;
    }
    // Partial keyword match
    else if (primitive.keywords.some(kw => kw.includes(q) || q.includes(kw))) {
      score = 50;
    }
    // Name contains query
    else if (primitive.name.toLowerCase().includes(q) || primitive.nameRu.toLowerCase().includes(q)) {
      score = 30;
    }

    if (score > 0) {
      results.push({ primitive, score });
    }
  }

  // Sort by score descending
  results.sort((a, b) => b.score - a.score);

  return results.map(r => r.primitive);
}

/**
 * Get a primitive by ID.
 */
export function getPrimitive(id: string): PrimitiveFrame | undefined {
  return PRIMITIVE_LIBRARY.find(p => p.id === id);
}

/**
 * Generate a primitive frame with the given size.
 */
export function generatePrimitive(
  id: string,
  size: number = 100
): { nodes: Record<string, Node>; edges: Record<string, Edge> } | null {
  const primitive = getPrimitive(id);
  if (!primitive) return null;
  return primitive.generator(size);
}

/**
 * Pattern Service
 *
 * Service for creating geometric patterns from frame elements.
 * Supports:
 * - Linear Array: Copy elements along a direction
 * - Radial Array: Copy elements around an axis
 * - Mirror: Mirror elements across a plane
 * - Grid Pattern: Create rectangular grid of elements
 *
 * Patterns create new nodes/edges with constraints linking them.
 */

import type { Vector3, Node, Edge } from '../types';
import type { GeometricConstraintType, PlaneDefinition } from '../types/constraints';
import { normalize, cross, dot } from './constraintService';

// ============================================
// Types
// ============================================

/**
 * Base pattern result
 */
export interface PatternResult {
  nodes: Array<{ position: Vector3; sourceNodeId?: string }>;
  edges: Array<{ fromIndex: number; toIndex: number; sourceEdgeId?: string }>;
  constraints: Array<{
    type: GeometricConstraintType;
    entityIndices: number[]; // Indices into nodes or edges arrays
    isNodeConstraint: boolean;
  }>;
}

/**
 * Linear array configuration
 */
export interface LinearArrayConfig {
  direction: Vector3;        // Direction vector (will be normalized)
  count: number;             // Number of copies (including original)
  spacing: number;           // Distance between copies
  includeOriginal: boolean;  // Include original in result
  createEqualSpacingConstraints: boolean;
}

/**
 * Radial array configuration
 */
export interface RadialArrayConfig {
  center: Vector3;           // Center point of rotation
  axis: Vector3;             // Rotation axis (will be normalized)
  count: number;             // Number of copies (including original)
  totalAngle: number;        // Total angle in degrees (360 for full circle)
  includeOriginal: boolean;
  createEqualAngleConstraints: boolean;
}

/**
 * Mirror configuration
 */
export interface MirrorConfig {
  plane: PlaneDefinition;
  includeOriginal: boolean;
  createSymmetricConstraints: boolean;
}

/**
 * Grid pattern configuration
 */
export interface GridPatternConfig {
  direction1: Vector3;       // First direction (row)
  direction2: Vector3;       // Second direction (column)
  count1: number;            // Count in first direction
  count2: number;            // Count in second direction
  spacing1: number;          // Spacing in first direction
  spacing2: number;          // Spacing in second direction
  includeOriginal: boolean;
  createEqualSpacingConstraints: boolean;
}

// ============================================
// Geometry Helpers
// ============================================

/**
 * Rotate a point around an axis
 */
function rotatePointAroundAxis(
  point: Vector3,
  center: Vector3,
  axis: Vector3,
  angleDegrees: number
): Vector3 {
  const angleRad = angleDegrees * (Math.PI / 180);
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);

  // Normalize axis
  const k = normalize(axis);

  // Translate point to origin
  const p: Vector3 = [
    point[0] - center[0],
    point[1] - center[1],
    point[2] - center[2],
  ];

  // Rodrigues' rotation formula
  // p' = p*cos(θ) + (k × p)*sin(θ) + k*(k·p)*(1-cos(θ))
  const kCrossP = cross(k, p);
  const kDotP = dot(k, p);

  const rotated: Vector3 = [
    p[0] * cos + kCrossP[0] * sin + k[0] * kDotP * (1 - cos),
    p[1] * cos + kCrossP[1] * sin + k[1] * kDotP * (1 - cos),
    p[2] * cos + kCrossP[2] * sin + k[2] * kDotP * (1 - cos),
  ];

  // Translate back
  return [
    rotated[0] + center[0],
    rotated[1] + center[1],
    rotated[2] + center[2],
  ];
}

/**
 * Mirror a point across a plane
 */
function mirrorPointAcrossPlane(
  point: Vector3,
  planeOrigin: Vector3,
  planeNormal: Vector3
): Vector3 {
  const n = normalize(planeNormal);

  // Vector from plane origin to point
  const v: Vector3 = [
    point[0] - planeOrigin[0],
    point[1] - planeOrigin[1],
    point[2] - planeOrigin[2],
  ];

  // Distance from point to plane along normal
  const d = dot(v, n);

  // Mirror: p' = p - 2*d*n
  return [
    point[0] - 2 * d * n[0],
    point[1] - 2 * d * n[1],
    point[2] - 2 * d * n[2],
  ];
}

/**
 * Get plane origin and normal from PlaneDefinition
 */
function getPlaneParams(plane: PlaneDefinition): { origin: Vector3; normal: Vector3 } {
  const origin: Vector3 = plane.origin || [0, 0, 0];
  let normal: Vector3;

  switch (plane.type) {
    case 'XY':
      normal = [0, 0, 1];
      break;
    case 'XZ':
      normal = [0, 1, 0];
      break;
    case 'YZ':
      normal = [1, 0, 0];
      break;
    case 'custom':
      normal = plane.normal ? normalize(plane.normal) : [0, 1, 0];
      break;
    default:
      normal = [0, 1, 0];
  }

  return { origin, normal };
}

// ============================================
// Linear Array
// ============================================

/**
 * Create a linear array of nodes
 */
export function createLinearArrayNodes(
  sourceNodes: Node[],
  config: LinearArrayConfig
): PatternResult {
  const { direction, count, spacing, includeOriginal, createEqualSpacingConstraints } = config;

  if (count < 1) {
    return { nodes: [], edges: [], constraints: [] };
  }

  const dir = normalize(direction);
  const result: PatternResult = { nodes: [], edges: [], constraints: [] };

  const startIndex = includeOriginal ? 0 : 1;

  for (let i = startIndex; i < count; i++) {
    const offset: Vector3 = [
      dir[0] * spacing * i,
      dir[1] * spacing * i,
      dir[2] * spacing * i,
    ];

    for (const node of sourceNodes) {
      result.nodes.push({
        position: [
          node.position[0] + offset[0],
          node.position[1] + offset[1],
          node.position[2] + offset[2],
        ],
        sourceNodeId: node.id,
      });
    }
  }

  // Create equal spacing constraints between copies
  if (createEqualSpacingConstraints && result.nodes.length > sourceNodes.length) {
    // Constraints between corresponding nodes in consecutive copies
    const nodesPerCopy = sourceNodes.length;
    const numCopies = Math.floor(result.nodes.length / nodesPerCopy);

    for (let copyIdx = 0; copyIdx < numCopies - 1; copyIdx++) {
      for (let nodeIdx = 0; nodeIdx < nodesPerCopy; nodeIdx++) {
        const idx1 = copyIdx * nodesPerCopy + nodeIdx;
        const idx2 = (copyIdx + 1) * nodesPerCopy + nodeIdx;

        result.constraints.push({
          type: 'EQUAL_LENGTH',
          entityIndices: [idx1, idx2],
          isNodeConstraint: true,
        });
      }
    }
  }

  return result;
}

/**
 * Create a linear array of nodes and edges
 */
export function createLinearArray(
  sourceNodes: Node[],
  sourceEdges: Edge[],
  config: LinearArrayConfig
): PatternResult {
  const { direction, count, spacing, includeOriginal, createEqualSpacingConstraints } = config;

  if (count < 1) {
    return { nodes: [], edges: [], constraints: [] };
  }

  const dir = normalize(direction);
  const result: PatternResult = { nodes: [], edges: [], constraints: [] };

  // Create node ID to index mapping for source nodes
  const sourceNodeIdToIndex = new Map<string, number>();
  sourceNodes.forEach((node, idx) => {
    sourceNodeIdToIndex.set(node.id, idx);
  });

  const startIndex = includeOriginal ? 0 : 1;
  const nodesPerCopy = sourceNodes.length;

  // Create copies
  for (let i = startIndex; i < count; i++) {
    const offset: Vector3 = [
      dir[0] * spacing * i,
      dir[1] * spacing * i,
      dir[2] * spacing * i,
    ];

    // Add nodes for this copy
    for (const node of sourceNodes) {
      result.nodes.push({
        position: [
          node.position[0] + offset[0],
          node.position[1] + offset[1],
          node.position[2] + offset[2],
        ],
        sourceNodeId: node.id,
      });
    }

    // Add edges for this copy
    const nodeIndexOffset = (i - startIndex) * nodesPerCopy;

    for (const edge of sourceEdges) {
      const fromSourceIdx = sourceNodeIdToIndex.get(edge.fromNode);
      const toSourceIdx = sourceNodeIdToIndex.get(edge.toNode);

      if (fromSourceIdx !== undefined && toSourceIdx !== undefined) {
        result.edges.push({
          fromIndex: nodeIndexOffset + fromSourceIdx,
          toIndex: nodeIndexOffset + toSourceIdx,
          sourceEdgeId: edge.id,
        });
      }
    }
  }

  // Create equal length constraints between corresponding edges
  if (createEqualSpacingConstraints && result.edges.length > sourceEdges.length) {
    const edgesPerCopy = sourceEdges.length;
    const numCopies = Math.floor(result.edges.length / edgesPerCopy);

    for (let copyIdx = 0; copyIdx < numCopies - 1; copyIdx++) {
      for (let edgeIdx = 0; edgeIdx < edgesPerCopy; edgeIdx++) {
        const idx1 = copyIdx * edgesPerCopy + edgeIdx;
        const idx2 = (copyIdx + 1) * edgesPerCopy + edgeIdx;

        result.constraints.push({
          type: 'EQUAL_LENGTH',
          entityIndices: [idx1, idx2],
          isNodeConstraint: false,
        });
      }
    }
  }

  return result;
}

// ============================================
// Radial Array
// ============================================

/**
 * Create a radial (circular) array of nodes
 */
export function createRadialArrayNodes(
  sourceNodes: Node[],
  config: RadialArrayConfig
): PatternResult {
  const { center, axis, count, totalAngle, includeOriginal } = config;

  if (count < 1) {
    return { nodes: [], edges: [], constraints: [] };
  }

  const result: PatternResult = { nodes: [], edges: [], constraints: [] };
  const angleStep = totalAngle / count;
  const startIndex = includeOriginal ? 0 : 1;

  for (let i = startIndex; i < count; i++) {
    const angle = angleStep * i;

    for (const node of sourceNodes) {
      const rotatedPos = rotatePointAroundAxis(node.position, center, axis, angle);
      result.nodes.push({
        position: rotatedPos,
        sourceNodeId: node.id,
      });
    }
  }

  return result;
}

/**
 * Create a radial (circular) array of nodes and edges
 */
export function createRadialArray(
  sourceNodes: Node[],
  sourceEdges: Edge[],
  config: RadialArrayConfig
): PatternResult {
  const { center, axis, count, totalAngle, includeOriginal, createEqualAngleConstraints } = config;

  if (count < 1) {
    return { nodes: [], edges: [], constraints: [] };
  }

  const result: PatternResult = { nodes: [], edges: [], constraints: [] };
  const angleStep = totalAngle / count;

  // Create node ID to index mapping for source nodes
  const sourceNodeIdToIndex = new Map<string, number>();
  sourceNodes.forEach((node, idx) => {
    sourceNodeIdToIndex.set(node.id, idx);
  });

  const startIndex = includeOriginal ? 0 : 1;
  const nodesPerCopy = sourceNodes.length;

  for (let i = startIndex; i < count; i++) {
    const angle = angleStep * i;

    // Add nodes
    for (const node of sourceNodes) {
      const rotatedPos = rotatePointAroundAxis(node.position, center, axis, angle);
      result.nodes.push({
        position: rotatedPos,
        sourceNodeId: node.id,
      });
    }

    // Add edges
    const nodeIndexOffset = (i - startIndex) * nodesPerCopy;

    for (const edge of sourceEdges) {
      const fromSourceIdx = sourceNodeIdToIndex.get(edge.fromNode);
      const toSourceIdx = sourceNodeIdToIndex.get(edge.toNode);

      if (fromSourceIdx !== undefined && toSourceIdx !== undefined) {
        result.edges.push({
          fromIndex: nodeIndexOffset + fromSourceIdx,
          toIndex: nodeIndexOffset + toSourceIdx,
          sourceEdgeId: edge.id,
        });
      }
    }
  }

  // Create equal length constraints (edges in radial array should have same length)
  if (createEqualAngleConstraints && result.edges.length > sourceEdges.length) {
    const edgesPerCopy = sourceEdges.length;
    const numCopies = Math.floor(result.edges.length / edgesPerCopy);

    for (let copyIdx = 0; copyIdx < numCopies - 1; copyIdx++) {
      for (let edgeIdx = 0; edgeIdx < edgesPerCopy; edgeIdx++) {
        const idx1 = copyIdx * edgesPerCopy + edgeIdx;
        const idx2 = (copyIdx + 1) * edgesPerCopy + edgeIdx;

        result.constraints.push({
          type: 'EQUAL_LENGTH',
          entityIndices: [idx1, idx2],
          isNodeConstraint: false,
        });
      }
    }
  }

  return result;
}

// ============================================
// Mirror
// ============================================

/**
 * Create a mirror of nodes
 */
export function createMirrorNodes(
  sourceNodes: Node[],
  config: MirrorConfig
): PatternResult {
  const { plane, includeOriginal, createSymmetricConstraints } = config;
  const { origin, normal } = getPlaneParams(plane);

  const result: PatternResult = { nodes: [], edges: [], constraints: [] };

  // Add original nodes if requested
  if (includeOriginal) {
    for (const node of sourceNodes) {
      result.nodes.push({
        position: [...node.position] as Vector3,
        sourceNodeId: node.id,
      });
    }
  }

  // Add mirrored nodes
  const mirroredStartIndex = result.nodes.length;

  for (const node of sourceNodes) {
    const mirroredPos = mirrorPointAcrossPlane(node.position, origin, normal);
    result.nodes.push({
      position: mirroredPos,
      sourceNodeId: node.id,
    });
  }

  // Create symmetric constraints
  if (createSymmetricConstraints && includeOriginal) {
    for (let i = 0; i < sourceNodes.length; i++) {
      result.constraints.push({
        type: 'SYMMETRIC',
        entityIndices: [i, mirroredStartIndex + i],
        isNodeConstraint: true,
      });
    }
  }

  return result;
}

/**
 * Create a mirror of nodes and edges
 */
export function createMirror(
  sourceNodes: Node[],
  sourceEdges: Edge[],
  config: MirrorConfig
): PatternResult {
  const { plane, includeOriginal, createSymmetricConstraints } = config;
  const { origin, normal } = getPlaneParams(plane);

  const result: PatternResult = { nodes: [], edges: [], constraints: [] };

  // Create node ID to index mapping for source nodes
  const sourceNodeIdToIndex = new Map<string, number>();
  sourceNodes.forEach((node, idx) => {
    sourceNodeIdToIndex.set(node.id, idx);
  });

  // Add original nodes if requested
  if (includeOriginal) {
    for (const node of sourceNodes) {
      result.nodes.push({
        position: [...node.position] as Vector3,
        sourceNodeId: node.id,
      });
    }

    // Add original edges
    for (const edge of sourceEdges) {
      const fromIdx = sourceNodeIdToIndex.get(edge.fromNode);
      const toIdx = sourceNodeIdToIndex.get(edge.toNode);

      if (fromIdx !== undefined && toIdx !== undefined) {
        result.edges.push({
          fromIndex: fromIdx,
          toIndex: toIdx,
          sourceEdgeId: edge.id,
        });
      }
    }
  }

  // Add mirrored nodes
  const mirroredNodeStartIndex = result.nodes.length;
  const mirroredEdgeStartIndex = result.edges.length;

  for (const node of sourceNodes) {
    const mirroredPos = mirrorPointAcrossPlane(node.position, origin, normal);
    result.nodes.push({
      position: mirroredPos,
      sourceNodeId: node.id,
    });
  }

  // Add mirrored edges (with reversed winding for proper orientation)
  for (const edge of sourceEdges) {
    const fromSourceIdx = sourceNodeIdToIndex.get(edge.fromNode);
    const toSourceIdx = sourceNodeIdToIndex.get(edge.toNode);

    if (fromSourceIdx !== undefined && toSourceIdx !== undefined) {
      // Note: We keep the same from/to order (not reversing) as edges are undirected
      result.edges.push({
        fromIndex: mirroredNodeStartIndex + fromSourceIdx,
        toIndex: mirroredNodeStartIndex + toSourceIdx,
        sourceEdgeId: edge.id,
      });
    }
  }

  // Create symmetric constraints
  if (createSymmetricConstraints && includeOriginal) {
    // Node constraints
    for (let i = 0; i < sourceNodes.length; i++) {
      result.constraints.push({
        type: 'SYMMETRIC',
        entityIndices: [i, mirroredNodeStartIndex + i],
        isNodeConstraint: true,
      });
    }

    // Edge constraints (equal length)
    for (let i = 0; i < sourceEdges.length; i++) {
      result.constraints.push({
        type: 'EQUAL_LENGTH',
        entityIndices: [i, mirroredEdgeStartIndex + i],
        isNodeConstraint: false,
      });
    }
  }

  return result;
}

// ============================================
// Grid Pattern
// ============================================

/**
 * Create a grid pattern of nodes
 */
export function createGridPatternNodes(
  sourceNodes: Node[],
  config: GridPatternConfig
): PatternResult {
  const { direction1, direction2, count1, count2, spacing1, spacing2, includeOriginal } = config;

  if (count1 < 1 || count2 < 1) {
    return { nodes: [], edges: [], constraints: [] };
  }

  const dir1 = normalize(direction1);
  const dir2 = normalize(direction2);
  const result: PatternResult = { nodes: [], edges: [], constraints: [] };

  for (let i = 0; i < count1; i++) {
    for (let j = 0; j < count2; j++) {
      // Skip original position if not including
      if (!includeOriginal && i === 0 && j === 0) continue;

      const offset: Vector3 = [
        dir1[0] * spacing1 * i + dir2[0] * spacing2 * j,
        dir1[1] * spacing1 * i + dir2[1] * spacing2 * j,
        dir1[2] * spacing1 * i + dir2[2] * spacing2 * j,
      ];

      for (const node of sourceNodes) {
        result.nodes.push({
          position: [
            node.position[0] + offset[0],
            node.position[1] + offset[1],
            node.position[2] + offset[2],
          ],
          sourceNodeId: node.id,
        });
      }
    }
  }

  return result;
}

/**
 * Create a grid pattern of nodes and edges
 */
export function createGridPattern(
  sourceNodes: Node[],
  sourceEdges: Edge[],
  config: GridPatternConfig
): PatternResult {
  const {
    direction1,
    direction2,
    count1,
    count2,
    spacing1,
    spacing2,
    includeOriginal,
    createEqualSpacingConstraints,
  } = config;

  if (count1 < 1 || count2 < 1) {
    return { nodes: [], edges: [], constraints: [] };
  }

  const dir1 = normalize(direction1);
  const dir2 = normalize(direction2);
  const result: PatternResult = { nodes: [], edges: [], constraints: [] };

  // Create node ID to index mapping for source nodes
  const sourceNodeIdToIndex = new Map<string, number>();
  sourceNodes.forEach((node, idx) => {
    sourceNodeIdToIndex.set(node.id, idx);
  });

  const nodesPerCopy = sourceNodes.length;
  let copyIndex = 0;

  for (let i = 0; i < count1; i++) {
    for (let j = 0; j < count2; j++) {
      // Skip original position if not including
      if (!includeOriginal && i === 0 && j === 0) continue;

      const offset: Vector3 = [
        dir1[0] * spacing1 * i + dir2[0] * spacing2 * j,
        dir1[1] * spacing1 * i + dir2[1] * spacing2 * j,
        dir1[2] * spacing1 * i + dir2[2] * spacing2 * j,
      ];

      // Add nodes
      for (const node of sourceNodes) {
        result.nodes.push({
          position: [
            node.position[0] + offset[0],
            node.position[1] + offset[1],
            node.position[2] + offset[2],
          ],
          sourceNodeId: node.id,
        });
      }

      // Add edges
      const nodeIndexOffset = copyIndex * nodesPerCopy;

      for (const edge of sourceEdges) {
        const fromSourceIdx = sourceNodeIdToIndex.get(edge.fromNode);
        const toSourceIdx = sourceNodeIdToIndex.get(edge.toNode);

        if (fromSourceIdx !== undefined && toSourceIdx !== undefined) {
          result.edges.push({
            fromIndex: nodeIndexOffset + fromSourceIdx,
            toIndex: nodeIndexOffset + toSourceIdx,
            sourceEdgeId: edge.id,
          });
        }
      }

      copyIndex++;
    }
  }

  // Create equal length constraints between all copies
  if (createEqualSpacingConstraints && result.edges.length > sourceEdges.length) {
    const edgesPerCopy = sourceEdges.length;
    const numCopies = Math.floor(result.edges.length / edgesPerCopy);

    // All corresponding edges should have equal length
    for (let edgeIdx = 0; edgeIdx < edgesPerCopy; edgeIdx++) {
      for (let copyIdx = 0; copyIdx < numCopies - 1; copyIdx++) {
        const idx1 = copyIdx * edgesPerCopy + edgeIdx;
        const idx2 = (copyIdx + 1) * edgesPerCopy + edgeIdx;

        result.constraints.push({
          type: 'EQUAL_LENGTH',
          entityIndices: [idx1, idx2],
          isNodeConstraint: false,
        });
      }
    }
  }

  return result;
}

// ============================================
// Utility Functions
// ============================================

/**
 * Calculate the bounding box center of nodes
 */
export function calculateCentroid(nodes: Node[]): Vector3 {
  if (nodes.length === 0) return [0, 0, 0];

  let sumX = 0, sumY = 0, sumZ = 0;

  for (const node of nodes) {
    sumX += node.position[0];
    sumY += node.position[1];
    sumZ += node.position[2];
  }

  return [
    sumX / nodes.length,
    sumY / nodes.length,
    sumZ / nodes.length,
  ];
}

/**
 * Calculate bounding box of nodes
 */
export function calculateBoundingBox(nodes: Node[]): {
  min: Vector3;
  max: Vector3;
  center: Vector3;
  size: Vector3;
} {
  if (nodes.length === 0) {
    return {
      min: [0, 0, 0],
      max: [0, 0, 0],
      center: [0, 0, 0],
      size: [0, 0, 0],
    };
  }

  const min: Vector3 = [Infinity, Infinity, Infinity];
  const max: Vector3 = [-Infinity, -Infinity, -Infinity];

  for (const node of nodes) {
    min[0] = Math.min(min[0], node.position[0]);
    min[1] = Math.min(min[1], node.position[1]);
    min[2] = Math.min(min[2], node.position[2]);
    max[0] = Math.max(max[0], node.position[0]);
    max[1] = Math.max(max[1], node.position[1]);
    max[2] = Math.max(max[2], node.position[2]);
  }

  return {
    min,
    max,
    center: [
      (min[0] + max[0]) / 2,
      (min[1] + max[1]) / 2,
      (min[2] + max[2]) / 2,
    ],
    size: [
      max[0] - min[0],
      max[1] - min[1],
      max[2] - min[2],
    ],
  };
}

/**
 * Default configurations
 */
export const DEFAULT_LINEAR_ARRAY_CONFIG: LinearArrayConfig = {
  direction: [1, 0, 0],
  count: 3,
  spacing: 50,
  includeOriginal: true,
  createEqualSpacingConstraints: true,
};

export const DEFAULT_RADIAL_ARRAY_CONFIG: RadialArrayConfig = {
  center: [0, 0, 0],
  axis: [0, 0, 1],
  count: 6,
  totalAngle: 360,
  includeOriginal: true,
  createEqualAngleConstraints: true,
};

export const DEFAULT_MIRROR_CONFIG: MirrorConfig = {
  plane: { type: 'YZ' },
  includeOriginal: true,
  createSymmetricConstraints: true,
};

export const DEFAULT_GRID_PATTERN_CONFIG: GridPatternConfig = {
  direction1: [1, 0, 0],
  direction2: [0, 1, 0],
  count1: 3,
  count2: 3,
  spacing1: 50,
  spacing2: 50,
  includeOriginal: true,
  createEqualSpacingConstraints: true,
};

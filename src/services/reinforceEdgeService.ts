/**
 * Reinforce Edge Service
 *
 * Generates reinforced edge structures by replacing a single edge
 * with multiple edges arranged in a circular pattern around the original axis.
 */

import type { Node, Edge, Vector3 } from '../types';

// ============================================
// Types
// ============================================

export interface ReinforceEdgeParams {
  /** Number of edges to create (2-12) */
  count: number;
  /** Diameter at the start node (mm) */
  diameterStart: number;
  /** Diameter at the end node (mm) */
  diameterEnd: number;
  /** Profile ID for new edges */
  profileId: string;
  /** Connect nodes at each end in a ring pattern */
  connectRings?: boolean;
}

export interface ReinforcementResult {
  /** Generated reinforcement group ID in project store */
  reinforcementId?: string;
  /** New nodes created at the start */
  startNodes: Node[];
  /** New nodes created at the end */
  endNodes: Node[];
  /** New edges connecting start to end nodes (parallel edges) */
  edges: Edge[];
  /** Ring edges connecting adjacent nodes at each end */
  ringEdges: Edge[];
  /** Spoke edges connecting ring nodes to preserved center node */
  spokeEdges: Edge[];
  /** Anchor nodes that were preserved (connected to other edges) */
  preservedNodeIds: string[];
  /** Offset applied to new nodes from anchor nodes */
  anchorOffset: number;
}

// ============================================
// Helpers
// ============================================

/**
 * Subtract two vectors: a - b
 */
function subtract(a: Vector3, b: Vector3): Vector3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

/**
 * Add two vectors: a + b
 */
function add(a: Vector3, b: Vector3): Vector3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

/**
 * Scale a vector by a scalar
 */
function scale(v: Vector3, s: number): Vector3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

/**
 * Calculate the length of a vector
 */
function length(v: Vector3): number {
  return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
}

/**
 * Normalize a vector to unit length
 */
function normalize(v: Vector3): Vector3 {
  const len = length(v);
  if (len === 0) return [0, 0, 1];
  return [v[0] / len, v[1] / len, v[2] / len];
}

/**
 * Cross product of two vectors
 */
function cross(a: Vector3, b: Vector3): Vector3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

/**
 * Dot product of two vectors
 */
function dot(a: Vector3, b: Vector3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * Find a perpendicular vector to the given vector
 */
function findPerpendicular(v: Vector3): Vector3 {
  // Find the smallest component and use that axis
  const absX = Math.abs(v[0]);
  const absY = Math.abs(v[1]);
  const absZ = Math.abs(v[2]);

  let other: Vector3;
  if (absX <= absY && absX <= absZ) {
    other = [1, 0, 0];
  } else if (absY <= absZ) {
    other = [0, 1, 0];
  } else {
    other = [0, 0, 1];
  }

  // Cross product gives perpendicular vector
  return normalize(cross(v, other));
}

/**
 * Rotate a vector around an axis by an angle (radians)
 * Uses Rodrigues' rotation formula
 */
function rotateAroundAxis(v: Vector3, axis: Vector3, angle: number): Vector3 {
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);

  // v * cos(angle) + (axis × v) * sin(angle) + axis * (axis · v) * (1 - cos(angle))
  const term1 = scale(v, cosA);
  const term2 = scale(cross(axis, v), sinA);
  const term3 = scale(axis, dot(axis, v) * (1 - cosA));

  return add(add(term1, term2), term3);
}

/**
 * Generate points arranged in a circle perpendicular to an axis
 */
function generateCirclePoints(
  center: Vector3,
  axis: Vector3,
  radius: number,
  count: number
): Vector3[] {
  const points: Vector3[] = [];
  const normalizedAxis = normalize(axis);

  // Find initial perpendicular vector
  const perpendicular = findPerpendicular(normalizedAxis);

  for (let i = 0; i < count; i++) {
    const angle = (2 * Math.PI * i) / count;
    // Rotate the perpendicular vector around the axis
    const rotated = rotateAroundAxis(perpendicular, normalizedAxis, angle);
    // Scale by radius and add to center
    const point = add(center, scale(rotated, radius));
    points.push(point);
  }

  return points;
}

/**
 * Check if a node is connected to other edges (besides the specified edge)
 */
export function isNodeConnected(
  nodeId: string,
  excludeEdgeId: string,
  edges: Record<string, Edge>
): boolean {
  for (const edge of Object.values(edges)) {
    if (edge.id === excludeEdgeId) continue;
    if (edge.fromNode === nodeId || edge.toNode === nodeId) {
      return true;
    }
  }
  return false;
}

/**
 * Get all edges connected to a node (excluding specified edge)
 */
export function getConnectedEdges(
  nodeId: string,
  excludeEdgeId: string,
  edges: Record<string, Edge>
): Edge[] {
  const connected: Edge[] = [];
  for (const edge of Object.values(edges)) {
    if (edge.id === excludeEdgeId) continue;
    if (edge.fromNode === nodeId || edge.toNode === nodeId) {
      connected.push(edge);
    }
  }
  return connected;
}

// ============================================
// Main Algorithm
// ============================================

/**
 * Generate reinforced edge structure
 *
 * Algorithm:
 * 1. Get edge direction (axis)
 * 2. For each end:
 *    - If node is connected to other edges: preserve it, offset new nodes inward
 *    - If isolated: place new nodes at the same position
 * 3. Generate N nodes at each end in a circle
 * 4. Connect corresponding nodes with edges
 */
export function generateReinforcedEdges(
  edge: Edge,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  params: ReinforceEdgeParams
): ReinforcementResult | null {
  const startNode = nodes[edge.fromNode];
  const endNode = nodes[edge.toNode];

  if (!startNode || !endNode) {
    console.error('Edge nodes not found');
    return null;
  }

  const { count, diameterStart, diameterEnd, profileId, connectRings = false } = params;

  // Calculate edge direction (axis)
  const direction = subtract(endNode.position, startNode.position);
  const edgeLength = length(direction);

  if (edgeLength < 1) {
    console.error('Edge too short');
    return null;
  }

  const axis = normalize(direction);

  // Check if nodes are connected to other edges
  const startConnected = isNodeConnected(edge.fromNode, edge.id, edges);
  const endConnected = isNodeConnected(edge.toNode, edge.id, edges);

  // Calculate anchor offset (how far to move new nodes from connected nodes)
  // Use half of the larger diameter to avoid overlap
  const anchorOffset = Math.max(diameterStart, diameterEnd) * 0.5;

  // Calculate center positions for new nodes
  let startCenter = startNode.position;
  let endCenter = endNode.position;

  // If connected, offset inward along the edge
  if (startConnected) {
    startCenter = add(startNode.position, scale(axis, anchorOffset));
  }
  if (endConnected) {
    endCenter = subtract(endNode.position, scale(axis, anchorOffset));
  }

  // Generate nodes in circles at each end
  const radiusStart = diameterStart / 2;
  const radiusEnd = diameterEnd / 2;

  const startPositions = generateCirclePoints(startCenter, axis, radiusStart, count);
  const endPositions = generateCirclePoints(endCenter, axis, radiusEnd, count);

  // Create node and edge objects
  const timestamp = Date.now();
  const startNodes: Node[] = [];
  const endNodes: Node[] = [];
  const newEdges: Edge[] = [];
  const ringEdges: Edge[] = [];
  const spokeEdges: Edge[] = [];

  for (let i = 0; i < count; i++) {
    const startNodeId = `reinforce-${timestamp}-start-${i}`;
    const endNodeId = `reinforce-${timestamp}-end-${i}`;

    startNodes.push({
      id: startNodeId,
      position: startPositions[i],
    });

    endNodes.push({
      id: endNodeId,
      position: endPositions[i],
    });

    newEdges.push({
      id: `reinforce-${timestamp}-edge-${i}`,
      fromNode: startNodeId,
      toNode: endNodeId,
      profileId,
    });
  }

  // Track preserved nodes
  const preservedNodeIds: string[] = [];
  if (startConnected) preservedNodeIds.push(edge.fromNode);
  if (endConnected) preservedNodeIds.push(edge.toNode);

  // Create ring edges (connecting adjacent nodes in each ring)
  if (connectRings && count >= 2) {
    for (let i = 0; i < count; i++) {
      const nextI = (i + 1) % count;

      // Start ring
      ringEdges.push({
        id: `reinforce-${timestamp}-ring-start-${i}`,
        fromNode: startNodes[i].id,
        toNode: startNodes[nextI].id,
        profileId,
      });

      // End ring
      ringEdges.push({
        id: `reinforce-${timestamp}-ring-end-${i}`,
        fromNode: endNodes[i].id,
        toNode: endNodes[nextI].id,
        profileId,
      });
    }

    // Create spoke edges (connecting ring nodes to preserved center node)
    if (startConnected) {
      for (let i = 0; i < count; i++) {
        spokeEdges.push({
          id: `reinforce-${timestamp}-spoke-start-${i}`,
          fromNode: edge.fromNode,
          toNode: startNodes[i].id,
          profileId,
        });
      }
    }

    if (endConnected) {
      for (let i = 0; i < count; i++) {
        spokeEdges.push({
          id: `reinforce-${timestamp}-spoke-end-${i}`,
          fromNode: edge.toNode,
          toNode: endNodes[i].id,
          profileId,
        });
      }
    }
  }

  return {
    startNodes,
    endNodes,
    edges: newEdges,
    ringEdges,
    spokeEdges,
    preservedNodeIds,
    anchorOffset,
  };
}

/**
 * Calculate default diameter based on edge length
 * Default: 1/10 of edge length, min 5mm, max 50mm
 */
export function calculateDefaultDiameter(edgeLength: number): number {
  const diameter = edgeLength / 10;
  return Math.max(5, Math.min(50, diameter));
}

/**
 * Get edge length between two nodes
 */
export function getEdgeLength(
  edge: Edge,
  nodes: Record<string, Node>
): number {
  const startNode = nodes[edge.fromNode];
  const endNode = nodes[edge.toNode];

  if (!startNode || !endNode) return 0;

  return length(subtract(endNode.position, startNode.position));
}

/**
 * Frame Generator
 *
 * Converts AI-generated frame data to project store format.
 */

import type { AIFrameResponse } from './aiService';
import type { Node, Edge } from '../types';

interface GeneratedFrame {
  nodes: Record<string, Node>;
  edges: Record<string, Edge>;
}

/**
 * Convert AI frame response to project store format
 */
export function convertAIFrameToProject(
  aiFrame: AIFrameResponse,
  defaultProfileId: string
): GeneratedFrame {
  const nodes: Record<string, Node> = {};
  const edges: Record<string, Edge> = {};

  // Map AI node IDs to new UUIDs
  const nodeIdMap = new Map<string, string>();

  // Convert nodes
  for (const aiNode of aiFrame.nodes) {
    const newId = generateId();
    nodeIdMap.set(aiNode.id, newId);

    nodes[newId] = {
      id: newId,
      position: aiNode.position,
    };
  }

  // Convert edges
  for (const aiEdge of aiFrame.edges) {
    const fromId = nodeIdMap.get(aiEdge.fromNode);
    const toId = nodeIdMap.get(aiEdge.toNode);

    if (fromId && toId) {
      const edgeId = generateId();
      edges[edgeId] = {
        id: edgeId,
        fromNode: fromId,
        toNode: toId,
        profileId: defaultProfileId,
      };
    }
  }

  return { nodes, edges };
}

/**
 * Generate a simple UUID
 */
function generateId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Validate frame structure
 */
export function validateFrame(nodes: Record<string, Node>, edges: Record<string, Edge>): string[] {
  const errors: string[] = [];

  const nodeIds = new Set(Object.keys(nodes));

  // Check edge references
  for (const edge of Object.values(edges)) {
    if (!nodeIds.has(edge.fromNode)) {
      errors.push(`Edge ${edge.id} references unknown node: ${edge.fromNode}`);
    }
    if (!nodeIds.has(edge.toNode)) {
      errors.push(`Edge ${edge.id} references unknown node: ${edge.toNode}`);
    }
  }

  // Check connectivity
  if (nodeIds.size > 0 && Object.keys(edges).length > 0) {
    const adjacency = new Map<string, Set<string>>();

    for (const nodeId of nodeIds) {
      adjacency.set(nodeId, new Set());
    }

    for (const edge of Object.values(edges)) {
      if (nodeIds.has(edge.fromNode) && nodeIds.has(edge.toNode)) {
        adjacency.get(edge.fromNode)?.add(edge.toNode);
        adjacency.get(edge.toNode)?.add(edge.fromNode);
      }
    }

    // BFS
    const visited = new Set<string>();
    const startNode = Array.from(nodeIds)[0];
    const queue = [startNode];
    visited.add(startNode);

    while (queue.length > 0) {
      const current = queue.shift()!;
      const neighbors = adjacency.get(current) || new Set();

      for (const neighbor of neighbors) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push(neighbor);
        }
      }
    }

    if (visited.size !== nodeIds.size) {
      errors.push(`Frame has isolated nodes: ${nodeIds.size - visited.size} unreachable`);
    }
  }

  return errors;
}

/**
 * Create a simple demo frame (cube)
 */
export function createDemoFrame(defaultProfileId: string): GeneratedFrame {
  const size = 100;
  const half = size / 2;

  // 8 corners of a cube
  const positions: [number, number, number][] = [
    [-half, 0, -half], // 0: bottom front left
    [half, 0, -half], // 1: bottom front right
    [half, 0, half], // 2: bottom back right
    [-half, 0, half], // 3: bottom back left
    [-half, size, -half], // 4: top front left
    [half, size, -half], // 5: top front right
    [half, size, half], // 6: top back right
    [-half, size, half], // 7: top back left
  ];

  const nodes: Record<string, Node> = {};
  const nodeIds: string[] = [];

  for (const position of positions) {
    const id = generateId();
    nodeIds.push(id);
    nodes[id] = { id, position };
  }

  // 12 edges of a cube
  const edgeConnections = [
    // Bottom face
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
    // Top face
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 4],
    // Vertical edges
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ];

  const edges: Record<string, Edge> = {};

  for (const [from, to] of edgeConnections) {
    const id = generateId();
    edges[id] = {
      id,
      fromNode: nodeIds[from],
      toNode: nodeIds[to],
      profileId: defaultProfileId,
    };
  }

  return { nodes, edges };
}

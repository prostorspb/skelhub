/**
 * Edge Geometry Operations
 *
 * Functions that work with Edge entities.
 */

import type { Vector3, Node, Edge } from '@nodeprint/types';
import { subtract, normalize as normalizeVec, length, distance } from './vector';

/**
 * Calculate edge direction vector (normalized).
 * Returns null if edge has zero length or nodes not found.
 */
export function edgeDirection(edge: Edge, nodes: Record<string, Node>): Vector3 | null {
  const from = nodes[edge.fromNode];
  const to = nodes[edge.toNode];
  if (!from || !to) return null;

  const dir = subtract(to.position, from.position);
  const len = length(dir);

  if (len < 1e-6) return null;

  return normalizeVec(dir);
}

/**
 * Calculate edge length.
 * Returns 0 if nodes not found.
 */
export function edgeLength(edge: Edge, nodes: Record<string, Node>): number {
  const from = nodes[edge.fromNode];
  const to = nodes[edge.toNode];
  if (!from || !to) return 0;

  return distance(from.position, to.position);
}

/**
 * Get edge midpoint.
 * Returns null if nodes not found.
 */
export function edgeMidpoint(edge: Edge, nodes: Record<string, Node>): Vector3 | null {
  const from = nodes[edge.fromNode];
  const to = nodes[edge.toNode];
  if (!from || !to) return null;

  return [
    (from.position[0] + to.position[0]) / 2,
    (from.position[1] + to.position[1]) / 2,
    (from.position[2] + to.position[2]) / 2,
  ];
}

/**
 * Get point along edge at parameter t (0 = from, 1 = to).
 */
export function pointOnEdge(
  edge: Edge,
  nodes: Record<string, Node>,
  t: number
): Vector3 | null {
  const from = nodes[edge.fromNode];
  const to = nodes[edge.toNode];
  if (!from || !to) return null;

  return [
    from.position[0] + (to.position[0] - from.position[0]) * t,
    from.position[1] + (to.position[1] - from.position[1]) * t,
    from.position[2] + (to.position[2] - from.position[2]) * t,
  ];
}

/**
 * Find closest point on edge to a given point.
 * Returns parameter t (clamped to [0, 1]) and the point.
 */
export function closestPointOnEdge(
  edge: Edge,
  nodes: Record<string, Node>,
  point: Vector3
): { t: number; point: Vector3 } | null {
  const from = nodes[edge.fromNode];
  const to = nodes[edge.toNode];
  if (!from || !to) return null;

  const edgeVec = subtract(to.position, from.position);
  const toPoint = subtract(point, from.position);

  const edgeLenSq = edgeVec[0] * edgeVec[0] + edgeVec[1] * edgeVec[1] + edgeVec[2] * edgeVec[2];

  if (edgeLenSq < 1e-10) {
    return { t: 0, point: [...from.position] as Vector3 };
  }

  let t = (toPoint[0] * edgeVec[0] + toPoint[1] * edgeVec[1] + toPoint[2] * edgeVec[2]) / edgeLenSq;
  t = Math.max(0, Math.min(1, t));

  return {
    t,
    point: [
      from.position[0] + edgeVec[0] * t,
      from.position[1] + edgeVec[1] * t,
      from.position[2] + edgeVec[2] * t,
    ],
  };
}

/**
 * Calculate distance from point to edge.
 */
export function distanceToEdge(
  edge: Edge,
  nodes: Record<string, Node>,
  point: Vector3
): number {
  const closest = closestPointOnEdge(edge, nodes, point);
  if (!closest) return Infinity;
  return distance(point, closest.point);
}

/**
 * Check if two edges share a node.
 */
export function edgesShareNode(edge1: Edge, edge2: Edge): string | null {
  if (edge1.fromNode === edge2.fromNode || edge1.fromNode === edge2.toNode) {
    return edge1.fromNode;
  }
  if (edge1.toNode === edge2.fromNode || edge1.toNode === edge2.toNode) {
    return edge1.toNode;
  }
  return null;
}

/**
 * Get the other node ID of an edge given one node ID.
 */
export function getOtherNode(edge: Edge, nodeId: string): string | null {
  if (edge.fromNode === nodeId) return edge.toNode;
  if (edge.toNode === nodeId) return edge.fromNode;
  return null;
}

/**
 * Check if edge connects two specific nodes (direction-independent).
 */
export function edgeConnects(edge: Edge, nodeId1: string, nodeId2: string): boolean {
  return (
    (edge.fromNode === nodeId1 && edge.toNode === nodeId2) ||
    (edge.fromNode === nodeId2 && edge.toNode === nodeId1)
  );
}

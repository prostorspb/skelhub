/**
 * Snap Service
 *
 * Comprehensive snap system for Frame Mode drawing operations.
 * Supports multiple snap types with configurable priorities:
 * - Node snap (to existing vertices)
 * - Midpoint snap (to edge midpoints)
 * - Edge snap (perpendicular/closest point on edge)
 * - Grid snap (to grid intersections)
 * - Axis snap (along X/Y/Z from origin)
 * - Polar snap (at specific angles)
 * - Stock length snap (to available rod lengths)
 */

import type { Vector3, Node, Edge } from '../types';
import type { SnapType, SnapResult } from '../types/constraints';

// ============================================
// Configuration
// ============================================

export interface SnapConfig {
  enabled: boolean;

  // Snap type toggles
  nodeSnapEnabled: boolean;
  midpointSnapEnabled: boolean;
  edgeSnapEnabled: boolean;
  gridSnapEnabled: boolean;
  axisSnapEnabled: boolean;
  polarSnapEnabled: boolean;
  stockLengthSnapEnabled: boolean;

  // Snap radii (in scene units)
  nodeSnapRadius: number;
  midpointSnapRadius: number;
  edgeSnapRadius: number;
  axisSnapRadius: number;

  // Grid settings
  gridSize: number;

  // Polar snap angles (degrees)
  polarSnapAngles: number[];
  polarSnapTolerance: number;  // degrees

  // Stock lengths
  stockLengths: number[];
  stockLengthSnapThreshold: number;
}

export const DEFAULT_SNAP_CONFIG: SnapConfig = {
  enabled: true,

  nodeSnapEnabled: true,
  midpointSnapEnabled: true,
  edgeSnapEnabled: true,
  gridSnapEnabled: false,
  axisSnapEnabled: true,
  polarSnapEnabled: true,
  stockLengthSnapEnabled: true,

  nodeSnapRadius: 15,
  midpointSnapRadius: 12,
  edgeSnapRadius: 10,
  axisSnapRadius: 8,

  gridSize: 10,

  polarSnapAngles: [0, 30, 45, 60, 90, 120, 135, 150, 180],
  polarSnapTolerance: 3,

  stockLengths: [100, 150, 200, 250, 300, 400, 500, 600, 800, 1000],
  stockLengthSnapThreshold: 5,
};

// Snap priority (lower = higher priority)
const SNAP_PRIORITY: Record<SnapType, number> = {
  node: 0,
  endpoint: 0,
  midpoint: 1,
  on_edge: 2,
  intersection: 2,
  perpendicular: 3,
  tangent: 3,
  axis: 4,
  grid: 5,
};

// ============================================
// Geometry Helpers
// ============================================

function distance3D(p1: Vector3, p2: Vector3): number {
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  const dz = p2[2] - p1[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function vectorLength(v: Vector3): number {
  return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
}

function dot3D(v1: Vector3, v2: Vector3): number {
  return v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2];
}

function subtract3D(v1: Vector3, v2: Vector3): Vector3 {
  return [v1[0] - v2[0], v1[1] - v2[1], v1[2] - v2[2]];
}

// Reserved for future use
// function add3D(v1: Vector3, v2: Vector3): Vector3 {
//   return [v1[0] + v2[0], v1[1] + v2[1], v1[2] + v2[2]];
// }

// function scale3D(v: Vector3, s: number): Vector3 {
//   return [v[0] * s, v[1] * s, v[2] * s];
// }

// function normalize3D(v: Vector3): Vector3 {
//   const len = vectorLength(v);
//   if (len < 0.0001) return [0, 0, 0];
//   return [v[0] / len, v[1] / len, v[2] / len];
// }

/**
 * Calculate closest point on line segment AB to point P
 */
function closestPointOnSegment(
  a: Vector3,
  b: Vector3,
  p: Vector3
): { point: Vector3; t: number } {
  const ab = subtract3D(b, a);
  const ap = subtract3D(p, a);

  const abLenSq = dot3D(ab, ab);
  if (abLenSq < 0.0001) {
    return { point: a, t: 0 };
  }

  let t = dot3D(ap, ab) / abLenSq;
  t = Math.max(0, Math.min(1, t));

  const point: Vector3 = [
    a[0] + t * ab[0],
    a[1] + t * ab[1],
    a[2] + t * ab[2],
  ];

  return { point, t };
}

// Reserved for future use - polar snap
// function angleBetween(v1: Vector3, v2: Vector3): number {
//   const len1 = vectorLength(v1);
//   const len2 = vectorLength(v2);
//   if (len1 < 0.0001 || len2 < 0.0001) return 0;
//   const cosAngle = dot3D(v1, v2) / (len1 * len2);
//   const clampedCos = Math.max(-1, Math.min(1, cosAngle));
//   return Math.acos(clampedCos) * (180 / Math.PI);
// }

// ============================================
// Snap Functions
// ============================================

/**
 * Find snap to existing nodes
 */
export function findNodeSnap(
  cursor: Vector3,
  nodes: Record<string, Node>,
  config: SnapConfig,
  excludeNodeIds: string[] = []
): SnapResult | null {
  if (!config.nodeSnapEnabled) return null;

  let bestSnap: SnapResult | null = null;

  for (const node of Object.values(nodes)) {
    if (excludeNodeIds.includes(node.id)) continue;

    const dist = distance3D(cursor, node.position);
    if (dist <= config.nodeSnapRadius) {
      if (!bestSnap || dist < bestSnap.distance) {
        bestSnap = {
          type: 'node',
          position: node.position,
          entityId: node.id,
          suggestedConstraint: 'COINCIDENT',
          distance: dist,
        };
      }
    }
  }

  return bestSnap;
}

/**
 * Find snap to edge midpoints
 */
export function findMidpointSnap(
  cursor: Vector3,
  edges: Record<string, Edge>,
  nodes: Record<string, Node>,
  config: SnapConfig
): SnapResult | null {
  if (!config.midpointSnapEnabled) return null;

  let bestSnap: SnapResult | null = null;

  for (const edge of Object.values(edges)) {
    const fromNode = nodes[edge.fromNode];
    const toNode = nodes[edge.toNode];
    if (!fromNode || !toNode) continue;

    const midpoint: Vector3 = [
      (fromNode.position[0] + toNode.position[0]) / 2,
      (fromNode.position[1] + toNode.position[1]) / 2,
      (fromNode.position[2] + toNode.position[2]) / 2,
    ];

    const dist = distance3D(cursor, midpoint);
    if (dist <= config.midpointSnapRadius) {
      if (!bestSnap || dist < bestSnap.distance) {
        bestSnap = {
          type: 'midpoint',
          position: midpoint,
          entityId: edge.id,
          suggestedConstraint: 'MIDPOINT',
          distance: dist,
        };
      }
    }
  }

  return bestSnap;
}

/**
 * Find snap to closest point on edges
 */
export function findEdgeSnap(
  cursor: Vector3,
  edges: Record<string, Edge>,
  nodes: Record<string, Node>,
  config: SnapConfig
): SnapResult | null {
  if (!config.edgeSnapEnabled) return null;

  let bestSnap: SnapResult | null = null;

  for (const edge of Object.values(edges)) {
    const fromNode = nodes[edge.fromNode];
    const toNode = nodes[edge.toNode];
    if (!fromNode || !toNode) continue;

    const { point, t } = closestPointOnSegment(
      fromNode.position,
      toNode.position,
      cursor
    );

    // Skip if very close to endpoints (use node snap instead)
    if (t < 0.05 || t > 0.95) continue;

    const dist = distance3D(cursor, point);
    if (dist <= config.edgeSnapRadius) {
      if (!bestSnap || dist < bestSnap.distance) {
        bestSnap = {
          type: 'on_edge',
          position: point,
          entityId: edge.id,
          suggestedConstraint: 'ON_EDGE',
          distance: dist,
        };
      }
    }
  }

  return bestSnap;
}

/**
 * Find snap to grid intersections
 */
export function findGridSnap(
  cursor: Vector3,
  config: SnapConfig
): SnapResult | null {
  if (!config.gridSnapEnabled || config.gridSize <= 0) return null;

  const gridSize = config.gridSize;
  const snappedPos: Vector3 = [
    Math.round(cursor[0] / gridSize) * gridSize,
    Math.round(cursor[1] / gridSize) * gridSize,
    Math.round(cursor[2] / gridSize) * gridSize,
  ];

  const dist = distance3D(cursor, snappedPos);

  // Only snap if within half grid cell
  if (dist <= gridSize / 2) {
    return {
      type: 'grid',
      position: snappedPos,
      distance: dist,
    };
  }

  return null;
}

/**
 * Find snap along axes from an origin point
 */
export function findAxisSnap(
  cursor: Vector3,
  origin: Vector3,
  config: SnapConfig
): SnapResult | null {
  if (!config.axisSnapEnabled) return null;

  const results: SnapResult[] = [];

  // Check X axis
  const xSnapPos: Vector3 = [cursor[0], origin[1], origin[2]];
  const xDist = Math.sqrt(
    Math.pow(cursor[1] - origin[1], 2) + Math.pow(cursor[2] - origin[2], 2)
  );
  if (xDist <= config.axisSnapRadius) {
    results.push({
      type: 'axis',
      position: xSnapPos,
      suggestedConstraint: 'ALONG_X',
      distance: xDist,
      metadata: { axis: 'X', guideStart: origin, guideEnd: xSnapPos },
    });
  }

  // Check Y axis
  const ySnapPos: Vector3 = [origin[0], cursor[1], origin[2]];
  const yDist = Math.sqrt(
    Math.pow(cursor[0] - origin[0], 2) + Math.pow(cursor[2] - origin[2], 2)
  );
  if (yDist <= config.axisSnapRadius) {
    results.push({
      type: 'axis',
      position: ySnapPos,
      suggestedConstraint: 'ALONG_Y',
      distance: yDist,
      metadata: { axis: 'Y', guideStart: origin, guideEnd: ySnapPos },
    });
  }

  // Check Z axis
  const zSnapPos: Vector3 = [origin[0], origin[1], cursor[2]];
  const zDist = Math.sqrt(
    Math.pow(cursor[0] - origin[0], 2) + Math.pow(cursor[1] - origin[1], 2)
  );
  if (zDist <= config.axisSnapRadius) {
    results.push({
      type: 'axis',
      position: zSnapPos,
      suggestedConstraint: 'ALONG_Z',
      distance: zDist,
      metadata: { axis: 'Z', guideStart: origin, guideEnd: zSnapPos },
    });
  }

  // Return closest axis snap
  if (results.length === 0) return null;
  results.sort((a, b) => a.distance - b.distance);
  return results[0];
}

/**
 * Find snap to polar angles from an origin point
 */
export function findPolarSnap(
  cursor: Vector3,
  origin: Vector3,
  config: SnapConfig,
  planeNormal: 'Y' | 'Z' | 'X' = 'Y'  // Which axis is the plane normal
): SnapResult | null {
  if (!config.polarSnapEnabled) return null;

  const vector = subtract3D(cursor, origin);
  const length = vectorLength(vector);
  if (length < 0.1) return null;

  // Calculate angle in the drawing plane
  let angle: number;
  let u: number, v: number;

  switch (planeNormal) {
    case 'Y': // XZ plane (ground)
      u = vector[0];
      v = vector[2];
      break;
    case 'Z': // XY plane (front)
      u = vector[0];
      v = vector[1];
      break;
    case 'X': // YZ plane (side)
      u = vector[1];
      v = vector[2];
      break;
  }

  angle = Math.atan2(v, u) * (180 / Math.PI);
  if (angle < 0) angle += 360;

  // Find closest snap angle
  let bestAngleDiff = Infinity;
  let bestSnapAngle = 0;

  for (const snapAngle of config.polarSnapAngles) {
    // Check both positive and negative versions
    for (const checkAngle of [snapAngle, -snapAngle, 180 + snapAngle, 180 - snapAngle]) {
      let normalizedCheck = checkAngle;
      while (normalizedCheck < 0) normalizedCheck += 360;
      while (normalizedCheck >= 360) normalizedCheck -= 360;

      const diff = Math.abs(angle - normalizedCheck);
      const wrappedDiff = Math.min(diff, 360 - diff);

      if (wrappedDiff < bestAngleDiff) {
        bestAngleDiff = wrappedDiff;
        bestSnapAngle = normalizedCheck;
      }
    }
  }

  // Check if within tolerance
  if (bestAngleDiff > config.polarSnapTolerance) return null;

  // Calculate snapped position
  const snapAngleRad = bestSnapAngle * (Math.PI / 180);
  const cosA = Math.cos(snapAngleRad);
  const sinA = Math.sin(snapAngleRad);

  let snappedPos: Vector3;
  switch (planeNormal) {
    case 'Y':
      snappedPos = [origin[0] + length * cosA, origin[1], origin[2] + length * sinA];
      break;
    case 'Z':
      snappedPos = [origin[0] + length * cosA, origin[1] + length * sinA, origin[2]];
      break;
    case 'X':
      snappedPos = [origin[0], origin[1] + length * cosA, origin[2] + length * sinA];
      break;
  }

  return {
    type: 'axis',  // Use axis type for polar (same visual)
    position: snappedPos,
    distance: bestAngleDiff,
    metadata: {
      angle: bestSnapAngle,
      guideStart: origin,
      guideEnd: snappedPos,
    },
  };
}

/**
 * Find snap to stock lengths
 */
export function findStockLengthSnap(
  currentLength: number,
  config: SnapConfig
): { snappedLength: number; difference: number } | null {
  if (!config.stockLengthSnapEnabled) return null;

  let closest: { length: number; diff: number } | null = null;

  for (const stockLength of config.stockLengths) {
    const diff = Math.abs(stockLength - currentLength);
    if (diff <= config.stockLengthSnapThreshold) {
      if (!closest || diff < closest.diff) {
        closest = { length: stockLength, diff };
      }
    }
  }

  if (!closest) return null;

  return {
    snappedLength: closest.length,
    difference: closest.length - currentLength,
  };
}

// ============================================
// Main Snap Function
// ============================================

export interface SnapContext {
  cursor: Vector3;
  nodes: Record<string, Node>;
  edges: Record<string, Edge>;
  origin?: Vector3;  // For axis/polar snap
  excludeNodeIds?: string[];
  planeNormal?: 'X' | 'Y' | 'Z';
}

/**
 * Find the best snap point for the current cursor position
 * Returns snaps in priority order (node > midpoint > edge > axis > grid)
 */
export function findBestSnap(
  context: SnapContext,
  config: SnapConfig
): SnapResult | null {
  if (!config.enabled) return null;

  const { cursor, nodes, edges, origin, excludeNodeIds = [], planeNormal = 'Y' } = context;

  const results: SnapResult[] = [];

  // 1. Node snap (highest priority)
  const nodeSnap = findNodeSnap(cursor, nodes, config, excludeNodeIds);
  if (nodeSnap) results.push(nodeSnap);

  // 2. Midpoint snap
  const midpointSnap = findMidpointSnap(cursor, edges, nodes, config);
  if (midpointSnap) results.push(midpointSnap);

  // 3. Edge snap
  const edgeSnap = findEdgeSnap(cursor, edges, nodes, config);
  if (edgeSnap) results.push(edgeSnap);

  // 4. Axis snap (if we have an origin)
  if (origin) {
    const axisSnap = findAxisSnap(cursor, origin, config);
    if (axisSnap) results.push(axisSnap);

    // 5. Polar snap
    const polarSnap = findPolarSnap(cursor, origin, config, planeNormal);
    if (polarSnap) results.push(polarSnap);
  }

  // 6. Grid snap (lowest priority)
  const gridSnap = findGridSnap(cursor, config);
  if (gridSnap) results.push(gridSnap);

  // Sort by priority, then by distance
  if (results.length === 0) return null;

  results.sort((a, b) => {
    const priorityDiff = SNAP_PRIORITY[a.type] - SNAP_PRIORITY[b.type];
    if (priorityDiff !== 0) return priorityDiff;
    return a.distance - b.distance;
  });

  return results[0];
}

/**
 * Find all snaps (for showing multiple indicators)
 */
export function findAllSnaps(
  context: SnapContext,
  config: SnapConfig
): SnapResult[] {
  if (!config.enabled) return [];

  const { cursor, nodes, edges, origin, excludeNodeIds = [], planeNormal = 'Y' } = context;

  const results: SnapResult[] = [];

  const nodeSnap = findNodeSnap(cursor, nodes, config, excludeNodeIds);
  if (nodeSnap) results.push(nodeSnap);

  const midpointSnap = findMidpointSnap(cursor, edges, nodes, config);
  if (midpointSnap) results.push(midpointSnap);

  const edgeSnap = findEdgeSnap(cursor, edges, nodes, config);
  if (edgeSnap) results.push(edgeSnap);

  if (origin) {
    const axisSnap = findAxisSnap(cursor, origin, config);
    if (axisSnap) results.push(axisSnap);

    const polarSnap = findPolarSnap(cursor, origin, config, planeNormal);
    if (polarSnap) results.push(polarSnap);
  }

  const gridSnap = findGridSnap(cursor, config);
  if (gridSnap) results.push(gridSnap);

  return results;
}

/**
 * Apply snap to a position
 * If shift is held, bypass snapping
 */
export function applySnap(
  cursor: Vector3,
  context: Omit<SnapContext, 'cursor'>,
  config: SnapConfig,
  bypassSnap: boolean = false
): { position: Vector3; snap: SnapResult | null } {
  if (bypassSnap || !config.enabled) {
    return { position: cursor, snap: null };
  }

  const snap = findBestSnap({ ...context, cursor }, config);

  if (snap) {
    return { position: snap.position, snap };
  }

  return { position: cursor, snap: null };
}

// ============================================
// Utility Functions
// ============================================

/**
 * Get snap type display name
 */
export function getSnapTypeName(type: SnapType): string {
  const names: Record<SnapType, string> = {
    node: 'Node',
    endpoint: 'Endpoint',
    midpoint: 'Midpoint',
    on_edge: 'On Edge',
    intersection: 'Intersection',
    perpendicular: 'Perpendicular',
    tangent: 'Tangent',
    axis: 'Axis',
    grid: 'Grid',
  };
  return names[type] || type;
}

/**
 * Get snap type icon/symbol
 */
export function getSnapTypeIcon(type: SnapType): string {
  const icons: Record<SnapType, string> = {
    node: '◯',
    endpoint: '◯',
    midpoint: '△',
    on_edge: '⊥',
    intersection: '✕',
    perpendicular: '∟',
    tangent: '◠',
    axis: '→',
    grid: '⊞',
  };
  return icons[type] || '•';
}

/**
 * Get snap type color
 */
export function getSnapTypeColor(type: SnapType): string {
  const colors: Record<SnapType, string> = {
    node: '#22c55e',      // Green
    endpoint: '#22c55e',  // Green
    midpoint: '#3b82f6',  // Blue
    on_edge: '#8b5cf6',   // Purple
    intersection: '#ef4444', // Red
    perpendicular: '#f97316', // Orange
    tangent: '#f97316',   // Orange
    axis: '#0ea5e9',      // Cyan
    grid: '#64748b',      // Gray
  };
  return colors[type] || '#64748b';
}

/**
 * Construction Geometry Types
 *
 * Reference geometry that doesn't become physical elements.
 * Used for layout, alignment, and finding intersections.
 */

import type { Vector3 } from './index';

/**
 * Construction Line (Осевая линия)
 * Visual reference line - does NOT create Edge/Rod
 */
export interface ConstructionLine {
  id: string;
  fromPoint: Vector3;
  toPoint: Vector3;
  // Optional: linked to nodes for dynamic updates
  fromNodeId?: string;
  toNodeId?: string;
}

/**
 * Reference Point (Опорная точка)
 * Visual reference point - does NOT create Node/Connector
 */
export interface ReferencePoint {
  id: string;
  position: Vector3;
  // Optional: created from intersection
  sourceType?: 'manual' | 'intersection' | 'center';
  // If intersection, store source line IDs
  sourceLineIds?: [string, string];
}

/**
 * Find intersection point of two lines in 3D
 * Returns null if lines don't intersect or are parallel
 */
export function findLineIntersection(
  line1Start: Vector3,
  line1End: Vector3,
  line2Start: Vector3,
  line2End: Vector3,
  tolerance: number = 0.1
): Vector3 | null {
  // Direction vectors
  const d1 = [
    line1End[0] - line1Start[0],
    line1End[1] - line1Start[1],
    line1End[2] - line1Start[2],
  ];
  const d2 = [
    line2End[0] - line2Start[0],
    line2End[1] - line2Start[1],
    line2End[2] - line2Start[2],
  ];

  // Cross product d1 x d2
  const cross = [
    d1[1] * d2[2] - d1[2] * d2[1],
    d1[2] * d2[0] - d1[0] * d2[2],
    d1[0] * d2[1] - d1[1] * d2[0],
  ];

  const crossMag = Math.sqrt(cross[0] ** 2 + cross[1] ** 2 + cross[2] ** 2);

  // Lines are parallel if cross product is zero
  if (crossMag < 0.0001) {
    return null;
  }

  // Vector from line1Start to line2Start
  const w = [
    line2Start[0] - line1Start[0],
    line2Start[1] - line1Start[1],
    line2Start[2] - line1Start[2],
  ];

  // Calculate parameters for closest points
  const a = d1[0] * d1[0] + d1[1] * d1[1] + d1[2] * d1[2];
  const b = d1[0] * d2[0] + d1[1] * d2[1] + d1[2] * d2[2];
  const c = d2[0] * d2[0] + d2[1] * d2[1] + d2[2] * d2[2];
  const d = d1[0] * w[0] + d1[1] * w[1] + d1[2] * w[2];
  const e = d2[0] * w[0] + d2[1] * w[1] + d2[2] * w[2];

  const denom = a * c - b * b;
  if (Math.abs(denom) < 0.0001) {
    return null;
  }

  const s = (b * e - c * d) / denom;
  const t = (a * e - b * d) / denom;

  // Points on each line
  const p1: Vector3 = [
    line1Start[0] + s * d1[0],
    line1Start[1] + s * d1[1],
    line1Start[2] + s * d1[2],
  ];
  const p2: Vector3 = [
    line2Start[0] + t * d2[0],
    line2Start[1] + t * d2[1],
    line2Start[2] + t * d2[2],
  ];

  // Distance between closest points
  const dist = Math.sqrt(
    (p1[0] - p2[0]) ** 2 + (p1[1] - p2[1]) ** 2 + (p1[2] - p2[2]) ** 2
  );

  // If points are close enough, lines intersect
  if (dist <= tolerance) {
    // Return midpoint
    return [
      (p1[0] + p2[0]) / 2,
      (p1[1] + p2[1]) / 2,
      (p1[2] + p2[2]) / 2,
    ];
  }

  return null;
}

/**
 * Calculate center point of a set of points
 */
export function calculateCenter(points: Vector3[]): Vector3 {
  if (points.length === 0) {
    return [0, 0, 0];
  }

  const sum = points.reduce(
    (acc, p) => [acc[0] + p[0], acc[1] + p[1], acc[2] + p[2]],
    [0, 0, 0] as Vector3
  );

  return [
    sum[0] / points.length,
    sum[1] / points.length,
    sum[2] / points.length,
  ];
}

/**
 * Shape Geometry Utilities
 *
 * Functions for generating rectangular and polygonal frame shapes.
 * Used by Rectangle and Polygon tools in Frame mode.
 */

import type { Vector3 } from '../types';

export interface ShapePoint {
  position: Vector3;
}

export interface ShapeEdge {
  fromIndex: number;
  toIndex: number;
}

export interface ShapeGeometry {
  points: ShapePoint[];
  edges: ShapeEdge[];
  center: Vector3;
}

/**
 * Generate rectangle from center point and corner point
 * @param center - Center of the rectangle
 * @param corner - One corner of the rectangle
 * @param plane - Drawing plane ('XZ' | 'XY' | 'YZ')
 * @returns Shape geometry with 4 points and 4 edges
 */
export function generateRectangle(
  center: Vector3,
  corner: Vector3,
  plane: 'XZ' | 'XY' | 'YZ'
): ShapeGeometry {
  // Calculate half-widths based on plane
  let hw1: number, hw2: number;
  let axis1: 0 | 1 | 2, axis2: 0 | 1 | 2, fixedAxis: 0 | 1 | 2;

  switch (plane) {
    case 'XZ':
      axis1 = 0; // X
      axis2 = 2; // Z
      fixedAxis = 1; // Y
      hw1 = Math.abs(corner[0] - center[0]);
      hw2 = Math.abs(corner[2] - center[2]);
      break;
    case 'XY':
      axis1 = 0; // X
      axis2 = 1; // Y
      fixedAxis = 2; // Z
      hw1 = Math.abs(corner[0] - center[0]);
      hw2 = Math.abs(corner[1] - center[1]);
      break;
    case 'YZ':
      axis1 = 1; // Y
      axis2 = 2; // Z
      fixedAxis = 0; // X
      hw1 = Math.abs(corner[1] - center[1]);
      hw2 = Math.abs(corner[2] - center[2]);
      break;
  }

  // Generate 4 corners
  const points: ShapePoint[] = [];
  const signs = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ];

  for (const [s1, s2] of signs) {
    const pos: Vector3 = [...center];
    pos[axis1] = center[axis1] + s1 * hw1;
    pos[axis2] = center[axis2] + s2 * hw2;
    pos[fixedAxis] = center[fixedAxis];
    points.push({ position: pos });
  }

  // Connect corners: 0-1, 1-2, 2-3, 3-0
  const edges: ShapeEdge[] = [
    { fromIndex: 0, toIndex: 1 },
    { fromIndex: 1, toIndex: 2 },
    { fromIndex: 2, toIndex: 3 },
    { fromIndex: 3, toIndex: 0 },
  ];

  return { points, edges, center };
}

/**
 * Generate rectangle from two corner points (diagonal corners)
 * @param corner1 - First corner of the rectangle
 * @param corner2 - Opposite corner of the rectangle
 * @param plane - Drawing plane ('XZ' | 'XY' | 'YZ')
 * @returns Shape geometry with 4 points and 4 edges
 */
export function generateRectangleFromCorners(
  corner1: Vector3,
  corner2: Vector3,
  plane: 'XZ' | 'XY' | 'YZ'
): ShapeGeometry {
  // Determine axes based on plane
  let axis1: 0 | 1 | 2, axis2: 0 | 1 | 2, fixedAxis: 0 | 1 | 2;

  switch (plane) {
    case 'XZ':
      axis1 = 0; // X
      axis2 = 2; // Z
      fixedAxis = 1; // Y
      break;
    case 'XY':
      axis1 = 0; // X
      axis2 = 1; // Y
      fixedAxis = 2; // Z
      break;
    case 'YZ':
      axis1 = 1; // Y
      axis2 = 2; // Z
      fixedAxis = 0; // X
      break;
  }

  // Calculate center
  const center: Vector3 = [
    (corner1[0] + corner2[0]) / 2,
    (corner1[1] + corner2[1]) / 2,
    (corner1[2] + corner2[2]) / 2,
  ];

  // Generate 4 corners: corner1, adjacent1, corner2, adjacent2
  const points: ShapePoint[] = [
    { position: [...corner1] as Vector3 },
    {
      position: (() => {
        const pos: Vector3 = [...corner1];
        pos[axis1] = corner2[axis1];
        pos[fixedAxis] = corner1[fixedAxis];
        return pos;
      })(),
    },
    { position: [...corner2] as Vector3 },
    {
      position: (() => {
        const pos: Vector3 = [...corner1];
        pos[axis2] = corner2[axis2];
        pos[fixedAxis] = corner1[fixedAxis];
        return pos;
      })(),
    },
  ];

  // Connect corners: 0-1, 1-2, 2-3, 3-0
  const edges: ShapeEdge[] = [
    { fromIndex: 0, toIndex: 1 },
    { fromIndex: 1, toIndex: 2 },
    { fromIndex: 2, toIndex: 3 },
    { fromIndex: 3, toIndex: 0 },
  ];

  return { points, edges, center };
}

/**
 * Get rectangle dimensions from two corners
 */
export function getRectangleDimensionsFromCorners(
  corner1: Vector3,
  corner2: Vector3,
  plane: 'XZ' | 'XY' | 'YZ'
): { width: number; height: number } {
  switch (plane) {
    case 'XZ':
      return {
        width: Math.abs(corner2[0] - corner1[0]),
        height: Math.abs(corner2[2] - corner1[2]),
      };
    case 'XY':
      return {
        width: Math.abs(corner2[0] - corner1[0]),
        height: Math.abs(corner2[1] - corner1[1]),
      };
    case 'YZ':
      return {
        width: Math.abs(corner2[1] - corner1[1]),
        height: Math.abs(corner2[2] - corner1[2]),
      };
  }
}

/**
 * Generate rectangle with optional diagonals (as construction lines)
 */
export function generateRectangleWithDiagonals(
  center: Vector3,
  corner: Vector3,
  plane: 'XZ' | 'XY' | 'YZ'
): ShapeGeometry & { diagonals: ShapeEdge[] } {
  const rect = generateRectangle(center, corner, plane);

  // Diagonals: 0-2 and 1-3
  const diagonals: ShapeEdge[] = [
    { fromIndex: 0, toIndex: 2 },
    { fromIndex: 1, toIndex: 3 },
  ];

  return { ...rect, diagonals };
}

/**
 * Generate regular polygon from center and vertex
 * @param center - Center of the polygon
 * @param vertex - One vertex (defines radius and starting angle)
 * @param sides - Number of sides (3-12)
 * @param plane - Drawing plane ('XZ' | 'XY' | 'YZ')
 * @returns Shape geometry with N points and N edges
 */
export function generatePolygon(
  center: Vector3,
  vertex: Vector3,
  sides: number,
  plane: 'XZ' | 'XY' | 'YZ'
): ShapeGeometry {
  // Clamp sides to valid range
  sides = Math.max(3, Math.min(12, Math.round(sides)));

  // Determine axes based on plane
  let axis1: 0 | 1 | 2, axis2: 0 | 1 | 2, fixedAxis: 0 | 1 | 2;

  switch (plane) {
    case 'XZ':
      axis1 = 0; // X
      axis2 = 2; // Z
      fixedAxis = 1; // Y
      break;
    case 'XY':
      axis1 = 0; // X
      axis2 = 1; // Y
      fixedAxis = 2; // Z
      break;
    case 'YZ':
      axis1 = 1; // Y
      axis2 = 2; // Z
      fixedAxis = 0; // X
      break;
  }

  // Calculate radius and starting angle from vertex
  const dx = vertex[axis1] - center[axis1];
  const dy = vertex[axis2] - center[axis2];
  const radius = Math.sqrt(dx * dx + dy * dy);
  const startAngle = Math.atan2(dy, dx);

  // Generate vertices
  const points: ShapePoint[] = [];
  const angleStep = (2 * Math.PI) / sides;

  for (let i = 0; i < sides; i++) {
    const angle = startAngle + i * angleStep;
    const pos: Vector3 = [...center];
    pos[axis1] = center[axis1] + radius * Math.cos(angle);
    pos[axis2] = center[axis2] + radius * Math.sin(angle);
    pos[fixedAxis] = center[fixedAxis];
    points.push({ position: pos });
  }

  // Connect vertices in order
  const edges: ShapeEdge[] = [];
  for (let i = 0; i < sides; i++) {
    edges.push({
      fromIndex: i,
      toIndex: (i + 1) % sides,
    });
  }

  return { points, edges, center };
}

/**
 * Generate preview points for rectangle (for visual feedback during drag)
 */
export function getRectanglePreviewPoints(
  center: Vector3,
  corner: Vector3,
  plane: 'XZ' | 'XY' | 'YZ'
): Vector3[] {
  const rect = generateRectangle(center, corner, plane);
  return rect.points.map((p) => p.position);
}

/**
 * Generate preview points for polygon (for visual feedback during drag)
 */
export function getPolygonPreviewPoints(
  center: Vector3,
  vertex: Vector3,
  sides: number,
  plane: 'XZ' | 'XY' | 'YZ'
): Vector3[] {
  const poly = generatePolygon(center, vertex, sides, plane);
  return poly.points.map((p) => p.position);
}

/**
 * Calculate dimensions of a rectangle
 */
export function getRectangleDimensions(
  center: Vector3,
  corner: Vector3,
  plane: 'XZ' | 'XY' | 'YZ'
): { width: number; height: number } {
  switch (plane) {
    case 'XZ':
      return {
        width: Math.abs(corner[0] - center[0]) * 2,
        height: Math.abs(corner[2] - center[2]) * 2,
      };
    case 'XY':
      return {
        width: Math.abs(corner[0] - center[0]) * 2,
        height: Math.abs(corner[1] - center[1]) * 2,
      };
    case 'YZ':
      return {
        width: Math.abs(corner[1] - center[1]) * 2,
        height: Math.abs(corner[2] - center[2]) * 2,
      };
  }
}

/**
 * Calculate radius of a polygon
 */
export function getPolygonRadius(
  center: Vector3,
  vertex: Vector3,
  plane: 'XZ' | 'XY' | 'YZ'
): number {
  let axis1: 0 | 1 | 2, axis2: 0 | 1 | 2;

  switch (plane) {
    case 'XZ':
      axis1 = 0;
      axis2 = 2;
      break;
    case 'XY':
      axis1 = 0;
      axis2 = 1;
      break;
    case 'YZ':
      axis1 = 1;
      axis2 = 2;
      break;
  }

  const dx = vertex[axis1] - center[axis1];
  const dy = vertex[axis2] - center[axis2];
  return Math.sqrt(dx * dx + dy * dy);
}

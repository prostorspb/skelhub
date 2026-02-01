/**
 * Plane Operations
 *
 * Functions for working with planes in 3D space.
 */

import type { Vector3, PlaneDefinition, NamedPlane } from '@nodeprint/types';
import { dot, subtract, scale, add, normalize, cross } from './vector';

/**
 * Plane represented by normal and distance from origin.
 */
export interface PlaneEquation {
  normal: Vector3;
  d: number; // distance from origin along normal
}

/**
 * Get normal vector for named plane.
 */
export function getPlaneNormal(plane: NamedPlane): Vector3 {
  switch (plane) {
    case 'XY': return [0, 0, 1];
    case 'XZ': return [0, 1, 0];
    case 'YZ': return [1, 0, 0];
  }
}

/**
 * Create plane equation from PlaneDefinition.
 */
export function planeFromDefinition(def: PlaneDefinition): PlaneEquation {
  if (def.type === 'custom' && def.normal && def.origin) {
    const n = normalize(def.normal);
    return {
      normal: n,
      d: dot(n, def.origin),
    };
  }

  const normal = getPlaneNormal(def.type as NamedPlane);
  const origin = def.origin ?? [0, 0, 0];
  return {
    normal,
    d: dot(normal, origin),
  };
}

/**
 * Create plane from three points.
 */
export function planeFromPoints(p1: Vector3, p2: Vector3, p3: Vector3): PlaneEquation | null {
  const v1 = subtract(p2, p1);
  const v2 = subtract(p3, p1);
  const normal = normalize(cross(v1, v2));

  if (normal[0] === 0 && normal[1] === 0 && normal[2] === 0) {
    return null; // Points are collinear
  }

  return {
    normal,
    d: dot(normal, p1),
  };
}

/**
 * Create plane from point and normal.
 */
export function planeFromPointNormal(point: Vector3, normal: Vector3): PlaneEquation {
  const n = normalize(normal);
  return {
    normal: n,
    d: dot(n, point),
  };
}

/**
 * Calculate signed distance from point to plane.
 * Positive = on normal side, negative = opposite side.
 */
export function signedDistanceToPlane(point: Vector3, plane: PlaneEquation): number {
  return dot(plane.normal, point) - plane.d;
}

/**
 * Calculate absolute distance from point to plane.
 */
export function distanceToPlane(point: Vector3, plane: PlaneEquation): number {
  return Math.abs(signedDistanceToPlane(point, plane));
}

/**
 * Project point onto plane.
 */
export function projectOntoPlane(point: Vector3, plane: PlaneEquation): Vector3 {
  const dist = signedDistanceToPlane(point, plane);
  return subtract(point, scale(plane.normal, dist));
}

/**
 * Check if point is on plane (within tolerance).
 */
export function isOnPlane(point: Vector3, plane: PlaneEquation, epsilon = 1e-6): boolean {
  return Math.abs(signedDistanceToPlane(point, plane)) < epsilon;
}

/**
 * Check if multiple points are coplanar.
 */
export function areCoplanar(points: Vector3[], epsilon = 1e-6): boolean {
  if (points.length < 4) return true;

  const plane = planeFromPoints(points[0], points[1], points[2]);
  if (!plane) return true; // First three are collinear, check differently

  for (let i = 3; i < points.length; i++) {
    if (!isOnPlane(points[i], plane, epsilon)) {
      return false;
    }
  }

  return true;
}

/**
 * Mirror point across plane.
 */
export function mirrorAcrossPlane(point: Vector3, plane: PlaneEquation): Vector3 {
  const dist = signedDistanceToPlane(point, plane);
  return subtract(point, scale(plane.normal, 2 * dist));
}

/**
 * Find intersection of line with plane.
 * Returns null if line is parallel to plane.
 *
 * @param lineOrigin - Point on the line
 * @param lineDirection - Direction of the line
 * @param plane - The plane
 */
export function linePlaneIntersection(
  lineOrigin: Vector3,
  lineDirection: Vector3,
  plane: PlaneEquation
): Vector3 | null {
  const denom = dot(plane.normal, lineDirection);

  if (Math.abs(denom) < 1e-10) {
    return null; // Line parallel to plane
  }

  const t = (plane.d - dot(plane.normal, lineOrigin)) / denom;
  return add(lineOrigin, scale(lineDirection, t));
}

/**
 * Find intersection line of two planes.
 * Returns null if planes are parallel.
 */
export function planePlaneIntersection(
  plane1: PlaneEquation,
  plane2: PlaneEquation
): { point: Vector3; direction: Vector3 } | null {
  const direction = cross(plane1.normal, plane2.normal);
  const dirLen = direction[0] * direction[0] + direction[1] * direction[1] + direction[2] * direction[2];

  if (dirLen < 1e-10) {
    return null; // Planes are parallel
  }

  // Find a point on the intersection line
  // Use the formula: point = (d1 * n2 - d2 * n1) x direction / |direction|^2
  const n1xn2 = cross(plane1.normal, plane2.normal);
  const n2xn1 = cross(plane2.normal, plane1.normal);

  const point: Vector3 = [
    (plane1.d * n2xn1[0] + plane2.d * n1xn2[0]) / dirLen,
    (plane1.d * n2xn1[1] + plane2.d * n1xn2[1]) / dirLen,
    (plane1.d * n2xn1[2] + plane2.d * n1xn2[2]) / dirLen,
  ];

  return {
    point,
    direction: normalize(direction),
  };
}

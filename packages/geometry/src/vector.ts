/**
 * Vector Operations
 *
 * Pure mathematical operations on Vector3 tuples.
 * No dependencies on Node/Edge entities.
 */

import type { Vector3 } from '@nodeprint/types';

// ============================================
// Basic Operations
// ============================================

/**
 * Calculate distance between two points.
 *
 * @example
 * const d = distance([0, 0, 0], [3, 4, 0]); // 5
 */
export function distance(p1: Vector3, p2: Vector3): number {
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  const dz = p2[2] - p1[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Calculate squared distance (faster, no sqrt).
 */
export function distanceSquared(p1: Vector3, p2: Vector3): number {
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  const dz = p2[2] - p1[2];
  return dx * dx + dy * dy + dz * dz;
}

/**
 * Calculate vector length (magnitude).
 */
export function length(v: Vector3): number {
  return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
}

/**
 * Calculate squared length (faster, no sqrt).
 */
export function lengthSquared(v: Vector3): number {
  return v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
}

/**
 * Normalize vector to unit length.
 * Returns [0, 0, 0] for zero-length vectors.
 */
export function normalize(v: Vector3): Vector3 {
  const len = length(v);
  if (len < 1e-10) return [0, 0, 0];
  return [v[0] / len, v[1] / len, v[2] / len];
}

// ============================================
// Vector Products
// ============================================

/**
 * Calculate dot product.
 *
 * @example
 * dot([1, 0, 0], [0, 1, 0]); // 0 (perpendicular)
 * dot([1, 0, 0], [1, 0, 0]); // 1 (parallel)
 */
export function dot(v1: Vector3, v2: Vector3): number {
  return v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2];
}

/**
 * Calculate cross product.
 *
 * @example
 * cross([1, 0, 0], [0, 1, 0]); // [0, 0, 1]
 */
export function cross(v1: Vector3, v2: Vector3): Vector3 {
  return [
    v1[1] * v2[2] - v1[2] * v2[1],
    v1[2] * v2[0] - v1[0] * v2[2],
    v1[0] * v2[1] - v1[1] * v2[0],
  ];
}

// ============================================
// Arithmetic
// ============================================

/**
 * Add two vectors.
 */
export function add(v1: Vector3, v2: Vector3): Vector3 {
  return [v1[0] + v2[0], v1[1] + v2[1], v1[2] + v2[2]];
}

/**
 * Subtract v2 from v1.
 */
export function subtract(v1: Vector3, v2: Vector3): Vector3 {
  return [v1[0] - v2[0], v1[1] - v2[1], v1[2] - v2[2]];
}

/**
 * Multiply vector by scalar.
 */
export function scale(v: Vector3, s: number): Vector3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

/**
 * Negate vector.
 */
export function negate(v: Vector3): Vector3 {
  return [-v[0], -v[1], -v[2]];
}

/**
 * Linear interpolation between two vectors.
 *
 * @param t - Interpolation factor (0 = v1, 1 = v2)
 */
export function lerp(v1: Vector3, v2: Vector3, t: number): Vector3 {
  return [
    v1[0] + (v2[0] - v1[0]) * t,
    v1[1] + (v2[1] - v1[1]) * t,
    v1[2] + (v2[2] - v1[2]) * t,
  ];
}

// ============================================
// Angles
// ============================================

/**
 * Calculate angle between two vectors in radians.
 */
export function angleBetween(v1: Vector3, v2: Vector3): number {
  const d = dot(v1, v2);
  const len1 = length(v1);
  const len2 = length(v2);

  if (len1 < 1e-10 || len2 < 1e-10) return 0;

  const cosAngle = Math.max(-1, Math.min(1, d / (len1 * len2)));
  return Math.acos(cosAngle);
}

/**
 * Calculate angle between two vectors in degrees.
 */
export function angleBetweenDeg(v1: Vector3, v2: Vector3): number {
  return angleBetween(v1, v2) * (180 / Math.PI);
}

/**
 * Convert degrees to radians.
 */
export function degToRad(degrees: number): number {
  return degrees * (Math.PI / 180);
}

/**
 * Convert radians to degrees.
 */
export function radToDeg(radians: number): number {
  return radians * (180 / Math.PI);
}

// ============================================
// Projections
// ============================================

/**
 * Project vector onto another vector.
 */
export function projectOnto(v: Vector3, onto: Vector3): Vector3 {
  const ontoLen = lengthSquared(onto);
  if (ontoLen < 1e-10) return [0, 0, 0];
  const scalar = dot(v, onto) / ontoLen;
  return scale(onto, scalar);
}

/**
 * Project point onto line defined by origin and direction.
 */
export function projectPointOntoLine(
  point: Vector3,
  lineOrigin: Vector3,
  lineDirection: Vector3
): Vector3 {
  const toPoint = subtract(point, lineOrigin);
  const projected = projectOnto(toPoint, lineDirection);
  return add(lineOrigin, projected);
}

/**
 * Get perpendicular component of v relative to onto.
 */
export function perpendicular(v: Vector3, onto: Vector3): Vector3 {
  return subtract(v, projectOnto(v, onto));
}

// ============================================
// Comparisons
// ============================================

/**
 * Check if two vectors are approximately equal.
 */
export function equals(v1: Vector3, v2: Vector3, epsilon = 1e-6): boolean {
  return (
    Math.abs(v1[0] - v2[0]) < epsilon &&
    Math.abs(v1[1] - v2[1]) < epsilon &&
    Math.abs(v1[2] - v2[2]) < epsilon
  );
}

/**
 * Check if vector is approximately zero.
 */
export function isZero(v: Vector3, epsilon = 1e-6): boolean {
  return lengthSquared(v) < epsilon * epsilon;
}

/**
 * Check if two vectors are parallel.
 */
export function isParallel(v1: Vector3, v2: Vector3, epsilon = 1e-6): boolean {
  const c = cross(v1, v2);
  return lengthSquared(c) < epsilon * epsilon;
}

/**
 * Check if two vectors are perpendicular.
 */
export function isPerpendicular(v1: Vector3, v2: Vector3, epsilon = 1e-6): boolean {
  return Math.abs(dot(v1, v2)) < epsilon;
}

// ============================================
// Utility
// ============================================

/**
 * Create a copy of vector.
 */
export function clone(v: Vector3): Vector3 {
  return [v[0], v[1], v[2]];
}

/**
 * Create vector from two points (end - start).
 */
export function fromPoints(start: Vector3, end: Vector3): Vector3 {
  return subtract(end, start);
}

/**
 * Get midpoint between two points.
 */
export function midpoint(p1: Vector3, p2: Vector3): Vector3 {
  return lerp(p1, p2, 0.5);
}

/**
 * Clamp vector components to range.
 */
export function clamp(v: Vector3, min: number, max: number): Vector3 {
  return [
    Math.max(min, Math.min(max, v[0])),
    Math.max(min, Math.min(max, v[1])),
    Math.max(min, Math.min(max, v[2])),
  ];
}

// ============================================
// Constants
// ============================================

export const ZERO: Vector3 = [0, 0, 0];
export const ONE: Vector3 = [1, 1, 1];
export const UNIT_X: Vector3 = [1, 0, 0];
export const UNIT_Y: Vector3 = [0, 1, 0];
export const UNIT_Z: Vector3 = [0, 0, 1];

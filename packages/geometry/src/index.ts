/**
 * @nodeprint/geometry
 *
 * 3D geometry utilities for NodePrint.
 *
 * @example
 * import { distance, normalize, cross } from '@nodeprint/geometry';
 * import { edgeDirection, edgeLength } from '@nodeprint/geometry';
 *
 * const len = distance([0, 0, 0], [3, 4, 0]); // 5
 */

// ============================================
// Vector Operations
// ============================================

export {
  // Basic
  distance,
  distanceSquared,
  length,
  lengthSquared,
  normalize,
  // Products
  dot,
  cross,
  // Arithmetic
  add,
  subtract,
  scale,
  negate,
  lerp,
  // Angles
  angleBetween,
  angleBetweenDeg,
  degToRad,
  radToDeg,
  // Projections
  projectOnto,
  projectPointOntoLine,
  perpendicular,
  // Comparisons
  equals,
  isZero,
  isParallel,
  isPerpendicular,
  // Utility
  clone,
  fromPoints,
  midpoint,
  clamp,
  // Constants
  ZERO,
  ONE,
  UNIT_X,
  UNIT_Y,
  UNIT_Z,
} from './vector';

// ============================================
// Edge Operations
// ============================================

export {
  edgeDirection,
  edgeLength,
  edgeMidpoint,
  pointOnEdge,
  closestPointOnEdge,
  distanceToEdge,
  edgesShareNode,
  getOtherNode,
  edgeConnects,
} from './edge';

// ============================================
// Plane Operations
// ============================================

export type { PlaneEquation } from './plane';

export {
  getPlaneNormal,
  planeFromDefinition,
  planeFromPoints,
  planeFromPointNormal,
  signedDistanceToPlane,
  distanceToPlane,
  projectOntoPlane,
  isOnPlane,
  areCoplanar,
  mirrorAcrossPlane,
  linePlaneIntersection,
  planePlaneIntersection,
} from './plane';

/**
 * Geometric Primitives
 *
 * Basic types for 3D geometry used throughout NodePrint.
 * These are pure data types with no dependencies.
 */

// ============================================
// Vector Types
// ============================================

/**
 * 3D vector as tuple [x, y, z].
 * Used for positions, directions, and offsets.
 *
 * @example
 * const position: Vector3 = [100, 0, 50];
 * const direction: Vector3 = [0, 1, 0];  // Up
 */
export type Vector3 = [number, number, number];

/**
 * 2D vector as tuple [x, y].
 * Used for UV coordinates and 2D positions.
 */
export type Vector2 = [number, number];

/**
 * Quaternion as tuple [x, y, z, w].
 * Used for rotations.
 */
export type Quaternion = [number, number, number, number];

/**
 * 4x4 transformation matrix as flat array (column-major).
 * Compatible with Three.js Matrix4.
 */
export type Matrix4x4 = number[];

// ============================================
// Bounding Volumes
// ============================================

/**
 * Axis-aligned bounding box.
 */
export interface BoundingBox {
  /** Minimum corner [x, y, z] */
  min: Vector3;
  /** Maximum corner [x, y, z] */
  max: Vector3;
}

/**
 * Bounding sphere.
 */
export interface BoundingSphere {
  /** Center position */
  center: Vector3;
  /** Radius in mm */
  radius: number;
}

// ============================================
// Plane and Ray
// ============================================

/**
 * Plane in 3D space.
 */
export interface Plane {
  /** Normal vector (unit length) */
  normal: Vector3;
  /** Distance from origin along normal */
  constant: number;
}

/**
 * Named plane types for constraints.
 */
export type NamedPlane = 'XY' | 'XZ' | 'YZ';

/**
 * Plane definition for constraints.
 */
export interface PlaneDefinition {
  type: NamedPlane | 'custom';
  /** Origin for custom planes */
  origin?: Vector3;
  /** Normal for custom planes */
  normal?: Vector3;
}

/**
 * Ray in 3D space.
 */
export interface Ray {
  /** Origin point */
  origin: Vector3;
  /** Direction (unit length) */
  direction: Vector3;
}

// ============================================
// Geometric Utilities
// ============================================

/**
 * Line segment between two points.
 */
export interface LineSegment {
  start: Vector3;
  end: Vector3;
}

/**
 * Triangle defined by three vertices.
 */
export interface Triangle {
  a: Vector3;
  b: Vector3;
  c: Vector3;
}

// ============================================
// Units
// ============================================

/**
 * Supported measurement units.
 */
export type MeasurementUnit = 'mm' | 'cm' | 'm' | 'in' | 'ft';

/**
 * Default unit is millimeters.
 */
export const DEFAULT_UNIT: MeasurementUnit = 'mm';

/**
 * Constraint Types for NodePrint Frame Mode
 *
 * Comprehensive constraint system for parametric frame design.
 * Based on research from SolidWorks, Fusion 360, Onshape, FreeCAD.
 *
 * Key concepts:
 * - Geometric constraints define relationships (parallel, perpendicular)
 * - Dimensional constraints define values (length, angle)
 * - Constraints can be "driving" (control geometry) or "driven" (display only)
 */

import type { Vector3 } from './index';

// ============================================
// Constraint Status
// ============================================

/**
 * Overall constraint system status
 */
export type ConstraintSystemStatus =
  | 'under-constrained'  // DOF > 0, geometry can move
  | 'well-constrained'   // DOF = 0, fully defined
  | 'over-constrained'   // Conflicting constraints
  | 'inconsistent';      // Cannot be solved

/**
 * Individual constraint status
 */
export type ConstraintStatus =
  | 'satisfied'    // Constraint is met
  | 'violated'     // Constraint is not met (but solvable)
  | 'conflict'     // Constraint conflicts with others
  | 'redundant';   // Constraint is unnecessary (already satisfied by others)

// ============================================
// Geometric Constraint Types
// ============================================

/**
 * All supported geometric constraint types
 */
export type GeometricConstraintType =
  // Axis alignment
  | 'ALONG_X'         // Edge parallel to X axis
  | 'ALONG_Y'         // Edge parallel to Y axis
  | 'ALONG_Z'         // Edge parallel to Z axis
  | 'HORIZONTAL'      // Edge in XY plane, parallel to X
  | 'VERTICAL'        // Edge parallel to Z axis (3D vertical)

  // Point constraints
  | 'COINCIDENT'      // Two points share position
  | 'MIDPOINT'        // Point at midpoint of edge
  | 'ON_EDGE'         // Point lies on edge

  // Line/Edge constraints
  | 'PARALLEL'        // Two edges are parallel
  | 'PERPENDICULAR'   // Two edges are perpendicular
  | 'COLLINEAR'       // Edges lie on same line
  | 'EQUAL_LENGTH'    // Edges have same length

  // Plane constraints
  | 'ON_PLANE'        // Point/edge lies on a plane
  | 'COPLANAR'        // Multiple points/edges in same plane

  // Symmetry
  | 'SYMMETRIC'       // Symmetric about plane or line

  // Lock
  | 'FIX_POSITION'    // Node fixed in space
  | 'FIX_DIRECTION';  // Edge direction fixed

// ============================================
// Dimensional Constraint Types
// ============================================

/**
 * All supported dimensional constraint types
 */
export type DimensionalConstraintType =
  | 'LENGTH'          // Edge length
  | 'DISTANCE'        // Distance between two nodes
  | 'DISTANCE_X'      // Distance along X axis
  | 'DISTANCE_Y'      // Distance along Y axis
  | 'DISTANCE_Z'      // Distance along Z axis
  | 'ANGLE'           // Angle between two edges
  | 'DIHEDRAL_ANGLE'  // Angle between two planes
  | 'RADIUS';         // Arc radius (for arc edges)

// ============================================
// Combined Constraint Type
// ============================================

export type ConstraintType = GeometricConstraintType | DimensionalConstraintType;

// ============================================
// Constraint Definitions
// ============================================

/**
 * Base constraint interface
 */
export interface BaseConstraint {
  id: string;
  type: ConstraintType;
  entityIds: string[];     // IDs of involved entities (nodes, edges)
  createdAt: number;       // Timestamp
  auto: boolean;           // Auto-generated or manual
  status?: ConstraintStatus;
}

/**
 * Geometric constraint (no value)
 */
export interface GeometricConstraint extends BaseConstraint {
  type: GeometricConstraintType;
}

/**
 * Dimensional constraint (has a value)
 */
export interface DimensionalConstraint extends BaseConstraint {
  type: DimensionalConstraintType;
  value: number;           // The dimension value (mm or degrees)
  driven: boolean;         // If true, displays value but doesn't control geometry
  tolerance?: number;      // Acceptable deviation from value
}

/**
 * Plane definition for ON_PLANE and SYMMETRIC constraints
 */
export interface PlaneDefinition {
  type: 'XY' | 'XZ' | 'YZ' | 'custom';
  origin?: Vector3;        // For custom planes
  normal?: Vector3;        // For custom planes
}

/**
 * Constraint with plane reference
 */
export interface PlaneConstraint extends BaseConstraint {
  type: 'ON_PLANE' | 'COPLANAR' | 'SYMMETRIC';
  plane: PlaneDefinition;
}

/**
 * Union type for all constraints
 */
export type Constraint = GeometricConstraint | DimensionalConstraint | PlaneConstraint;

// ============================================
// Dimension Display Types
// ============================================

/**
 * How to measure/display a dimension
 */
export type DimensionMeasureType =
  | 'direct'      // Straight-line distance
  | 'along_x'     // Projected onto X axis
  | 'along_y'     // Projected onto Y axis
  | 'along_z';    // Projected onto Z axis

/**
 * Dimension visual configuration
 */
export interface DimensionDisplay {
  constraintId: string;
  measureType: DimensionMeasureType;
  showValue: boolean;
  showUnit: boolean;
  unit: 'mm' | 'cm' | 'm' | 'in';
  precision: number;       // Decimal places
  position?: Vector3;      // Override display position
  offset?: number;         // Offset from geometry
}

// ============================================
// Constraint Solver Types
// ============================================

/**
 * Result from constraint solver
 */
export interface ConstraintSolverResult {
  status: ConstraintSystemStatus;
  degreesOfFreedom: number;
  satisfiedConstraints: string[];
  violatedConstraints: string[];
  conflictingConstraints: string[];
  redundantConstraints: string[];
  suggestedFixes?: ConstraintFix[];
  solveTime?: number;      // ms
}

/**
 * Suggested fix for constraint issues
 */
export interface ConstraintFix {
  type: 'remove' | 'modify' | 'add';
  constraintId?: string;   // For remove/modify
  description: string;
  newConstraint?: Partial<Constraint>;  // For add/modify
}

// ============================================
// Auto-Constraint Configuration
// ============================================

/**
 * Configuration for automatic constraint inference
 */
export interface AutoConstraintConfig {
  enabled: boolean;

  // Angle thresholds (degrees)
  axisSnapThreshold: number;     // ±N° from axis → Along X/Y/Z
  parallelThreshold: number;     // ±N° → Parallel
  perpendicularThreshold: number; // 90° ±N° → Perpendicular

  // Distance thresholds (pixels)
  pointSnapRadius: number;       // Snap to existing node
  edgeSnapRadius: number;        // Snap to edge
  midpointSnapRadius: number;    // Snap to midpoint

  // Enable specific auto-constraints
  autoAlongAxis: boolean;
  autoParallel: boolean;
  autoPerpendicular: boolean;
  autoCoincident: boolean;
  autoMidpoint: boolean;

  // Shift key disables auto-constraints
  shiftToDisable: boolean;
}

/**
 * Default auto-constraint configuration
 */
export const DEFAULT_AUTO_CONSTRAINT_CONFIG: AutoConstraintConfig = {
  enabled: true,
  axisSnapThreshold: 5,
  parallelThreshold: 3,
  perpendicularThreshold: 3,
  pointSnapRadius: 15,
  edgeSnapRadius: 10,
  midpointSnapRadius: 10,
  autoAlongAxis: true,
  autoParallel: true,
  autoPerpendicular: true,
  autoCoincident: true,
  autoMidpoint: true,
  shiftToDisable: true,
};

// ============================================
// Snap Types
// ============================================

/**
 * Types of snap points
 */
export type SnapType =
  | 'node'        // Existing node
  | 'midpoint'    // Midpoint of edge
  | 'endpoint'    // End of edge (same as node)
  | 'on_edge'     // Point on edge
  | 'intersection' // Intersection of edges
  | 'grid'        // Grid point
  | 'axis'        // On X/Y/Z axis from last point
  | 'perpendicular' // Perpendicular from edge
  | 'tangent';    // Tangent point

/**
 * Snap result
 */
export interface SnapResult {
  type: SnapType;
  position: Vector3;
  entityId?: string;       // ID of snapped-to entity
  suggestedConstraint?: GeometricConstraintType;
  distance: number;        // Distance from cursor (for priority)
  metadata?: {             // Additional snap info
    axis?: 'X' | 'Y' | 'Z';
    referencePoint?: Vector3;
    guideStart?: Vector3;
    guideEnd?: Vector3;
    angle?: number;
  };
}

// ============================================
// Constraint Icons & Colors
// ============================================

/**
 * Visual configuration for constraint types
 */
export interface ConstraintVisualConfig {
  icon: string;
  color: string;
  label: string;
  description: string;
}

/**
 * Visual configuration for all constraint types
 */
export const CONSTRAINT_VISUALS: Record<ConstraintType, ConstraintVisualConfig> = {
  // Axis alignment
  ALONG_X: { icon: '→', color: '#ef4444', label: 'X', description: 'Along X axis' },
  ALONG_Y: { icon: '↗', color: '#22c55e', label: 'Y', description: 'Along Y axis' },
  ALONG_Z: { icon: '↑', color: '#3b82f6', label: 'Z', description: 'Along Z axis' },
  HORIZONTAL: { icon: '═', color: '#ef4444', label: 'H', description: 'Horizontal' },
  VERTICAL: { icon: '║', color: '#3b82f6', label: 'V', description: 'Vertical' },

  // Point constraints
  COINCIDENT: { icon: '◎', color: '#8b5cf6', label: 'C', description: 'Coincident' },
  MIDPOINT: { icon: '┼', color: '#06b6d4', label: 'M', description: 'Midpoint' },
  ON_EDGE: { icon: '•', color: '#64748b', label: 'E', description: 'On edge' },

  // Line constraints
  PARALLEL: { icon: '∥', color: '#f59e0b', label: '∥', description: 'Parallel' },
  PERPENDICULAR: { icon: '⊥', color: '#06b6d4', label: '⊥', description: 'Perpendicular' },
  COLLINEAR: { icon: '—', color: '#84cc16', label: 'L', description: 'Collinear' },
  EQUAL_LENGTH: { icon: '=', color: '#ec4899', label: '=', description: 'Equal length' },

  // Plane constraints
  ON_PLANE: { icon: '◫', color: '#64748b', label: 'Pl', description: 'On plane' },
  COPLANAR: { icon: '▱', color: '#64748b', label: 'CP', description: 'Coplanar' },

  // Symmetry
  SYMMETRIC: { icon: '⟷', color: '#a855f7', label: 'Sy', description: 'Symmetric' },

  // Lock
  FIX_POSITION: { icon: '🔒', color: '#dc2626', label: 'F', description: 'Fixed position' },
  FIX_DIRECTION: { icon: '📌', color: '#dc2626', label: 'D', description: 'Fixed direction' },

  // Dimensional
  LENGTH: { icon: '↔', color: '#0ea5e9', label: 'L', description: 'Length' },
  DISTANCE: { icon: '⟺', color: '#0ea5e9', label: 'D', description: 'Distance' },
  DISTANCE_X: { icon: 'Δx', color: '#ef4444', label: 'Δx', description: 'Distance X' },
  DISTANCE_Y: { icon: 'Δy', color: '#22c55e', label: 'Δy', description: 'Distance Y' },
  DISTANCE_Z: { icon: 'Δz', color: '#3b82f6', label: 'Δz', description: 'Distance Z' },
  ANGLE: { icon: '∠', color: '#f97316', label: '∠', description: 'Angle' },
  DIHEDRAL_ANGLE: { icon: '⦦', color: '#f97316', label: 'DA', description: 'Dihedral angle' },
  RADIUS: { icon: 'R', color: '#0ea5e9', label: 'R', description: 'Radius' },
};

// ============================================
// Keyboard Shortcuts
// ============================================

/**
 * Default keyboard shortcuts for constraints
 */
export const CONSTRAINT_SHORTCUTS: Record<string, GeometricConstraintType | 'dimension'> = {
  'h': 'HORIZONTAL',
  'v': 'VERTICAL',
  'p': 'PARALLEL',
  'e': 'EQUAL_LENGTH',
  'd': 'dimension',  // Opens dimension tool
  'c': 'COINCIDENT',
  'm': 'MIDPOINT',
  'f': 'FIX_POSITION',
};

// ============================================
// Stock Length Integration
// ============================================

/**
 * Stock length snap configuration
 */
export interface StockLengthConfig {
  enabled: boolean;
  snapThreshold: number;   // mm - snap if within this distance
  stockLengths: number[];  // Available stock lengths in mm
  showSuggestion: boolean; // Show "snap to stock" suggestion
}

/**
 * Stock length snap result
 */
export interface StockLengthSnapResult {
  originalLength: number;
  stockLength: number;
  difference: number;      // stockLength - originalLength
  isSnapped: boolean;
}

// ============================================
// Type Guards
// ============================================

export function isGeometricConstraint(c: Constraint): c is GeometricConstraint {
  const geometricTypes: ConstraintType[] = [
    'ALONG_X', 'ALONG_Y', 'ALONG_Z', 'HORIZONTAL', 'VERTICAL',
    'COINCIDENT', 'MIDPOINT', 'ON_EDGE',
    'PARALLEL', 'PERPENDICULAR', 'COLLINEAR', 'EQUAL_LENGTH',
    'ON_PLANE', 'COPLANAR', 'SYMMETRIC',
    'FIX_POSITION', 'FIX_DIRECTION',
  ];
  return geometricTypes.includes(c.type);
}

export function isDimensionalConstraint(c: Constraint): c is DimensionalConstraint {
  const dimensionalTypes: ConstraintType[] = [
    'LENGTH', 'DISTANCE', 'DISTANCE_X', 'DISTANCE_Y', 'DISTANCE_Z',
    'ANGLE', 'DIHEDRAL_ANGLE', 'RADIUS',
  ];
  return dimensionalTypes.includes(c.type);
}

export function isPlaneConstraint(c: Constraint): c is PlaneConstraint {
  return c.type === 'ON_PLANE' || c.type === 'COPLANAR' || c.type === 'SYMMETRIC';
}

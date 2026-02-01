/**
 * Constraint Types
 *
 * Comprehensive constraint system for parametric frame design.
 * Based on SolidWorks, Fusion 360, Onshape, FreeCAD.
 *
 * - Geometric constraints: relationships (parallel, perpendicular)
 * - Dimensional constraints: values (length, angle)
 * - Can be "driving" (control geometry) or "driven" (display only)
 */

import type { PlaneDefinition } from './geometry';

// ============================================
// Constraint Status
// ============================================

/**
 * Overall constraint system status.
 */
export type ConstraintSystemStatus =
  | 'under-constrained'  // DOF > 0, geometry can move
  | 'well-constrained'   // DOF = 0, fully defined
  | 'over-constrained'   // Conflicting constraints
  | 'inconsistent';      // Cannot be solved

/**
 * Individual constraint status.
 */
export type ConstraintStatus =
  | 'satisfied'    // Constraint is met
  | 'violated'     // Constraint is not met (but solvable)
  | 'conflict'     // Constraint conflicts with others
  | 'redundant';   // Constraint is unnecessary

// ============================================
// Geometric Constraint Types
// ============================================

/**
 * All geometric constraint types (no value).
 */
export type GeometricConstraintType =
  // Axis alignment
  | 'ALONG_X'
  | 'ALONG_Y'
  | 'ALONG_Z'
  | 'HORIZONTAL'
  | 'VERTICAL'
  // Point constraints
  | 'COINCIDENT'
  | 'MIDPOINT'
  | 'ON_EDGE'
  // Line/Edge constraints
  | 'PARALLEL'
  | 'PERPENDICULAR'
  | 'COLLINEAR'
  | 'EQUAL_LENGTH'
  // Plane constraints
  | 'ON_PLANE'
  | 'COPLANAR'
  // Symmetry
  | 'SYMMETRIC'
  // Lock
  | 'FIX_POSITION'
  | 'FIX_DIRECTION';

// ============================================
// Dimensional Constraint Types
// ============================================

/**
 * All dimensional constraint types (has value).
 */
export type DimensionalConstraintType =
  | 'LENGTH'
  | 'DISTANCE'
  | 'DISTANCE_X'
  | 'DISTANCE_Y'
  | 'DISTANCE_Z'
  | 'ANGLE'
  | 'DIHEDRAL_ANGLE'
  | 'RADIUS';

// ============================================
// Combined Type
// ============================================

/**
 * All constraint types.
 */
export type ConstraintType = GeometricConstraintType | DimensionalConstraintType;

// ============================================
// Constraint Definitions
// ============================================

/**
 * Base constraint interface.
 */
export interface BaseConstraint {
  id: string;
  type: ConstraintType;
  /** IDs of involved entities (nodes, edges) */
  entityIds: string[];
  createdAt: number;
  /** Auto-generated or manually added */
  auto: boolean;
  status?: ConstraintStatus;
}

/**
 * Geometric constraint (no value).
 */
export interface GeometricConstraint extends BaseConstraint {
  type: GeometricConstraintType;
}

/**
 * Dimensional constraint (has value).
 */
export interface DimensionalConstraint extends BaseConstraint {
  type: DimensionalConstraintType;
  /** The dimension value (mm or degrees) */
  value: number;
  /** If true, displays value but doesn't control geometry */
  driven: boolean;
  /** Acceptable deviation from value */
  tolerance?: number;
}

/**
 * Constraint with plane reference.
 */
export interface PlaneConstraint extends BaseConstraint {
  type: 'ON_PLANE' | 'COPLANAR' | 'SYMMETRIC';
  plane: PlaneDefinition;
}

/**
 * Union of all constraint types.
 */
export type Constraint = GeometricConstraint | DimensionalConstraint | PlaneConstraint;

// ============================================
// Constraint Metadata
// ============================================

/**
 * Visual configuration for constraint indicators.
 */
export interface ConstraintVisualConfig {
  type: ConstraintType;
  icon: string;
  color: string;
  label: string;
  labelRu?: string;
}

/**
 * All constraint visual configurations.
 */
export const CONSTRAINT_VISUALS: Record<ConstraintType, ConstraintVisualConfig> = {
  // Axis alignment
  ALONG_X: { type: 'ALONG_X', icon: '→', color: '#ff4444', label: 'Along X', labelRu: 'По X' },
  ALONG_Y: { type: 'ALONG_Y', icon: '↑', color: '#44ff44', label: 'Along Y', labelRu: 'По Y' },
  ALONG_Z: { type: 'ALONG_Z', icon: '⊙', color: '#4444ff', label: 'Along Z', labelRu: 'По Z' },
  HORIZONTAL: { type: 'HORIZONTAL', icon: '—', color: '#ff8844', label: 'Horizontal', labelRu: 'Горизонталь' },
  VERTICAL: { type: 'VERTICAL', icon: '|', color: '#44ff88', label: 'Vertical', labelRu: 'Вертикаль' },

  // Point constraints
  COINCIDENT: { type: 'COINCIDENT', icon: '◉', color: '#ffff44', label: 'Coincident', labelRu: 'Совпадение' },
  MIDPOINT: { type: 'MIDPOINT', icon: '◎', color: '#ff44ff', label: 'Midpoint', labelRu: 'Середина' },
  ON_EDGE: { type: 'ON_EDGE', icon: '⊕', color: '#44ffff', label: 'On Edge', labelRu: 'На ребре' },

  // Line/Edge constraints
  PARALLEL: { type: 'PARALLEL', icon: '∥', color: '#88ff44', label: 'Parallel', labelRu: 'Параллель' },
  PERPENDICULAR: { type: 'PERPENDICULAR', icon: '⊥', color: '#ff4488', label: 'Perpendicular', labelRu: 'Перпендикуляр' },
  COLLINEAR: { type: 'COLLINEAR', icon: '≡', color: '#4488ff', label: 'Collinear', labelRu: 'Коллинеарность' },
  EQUAL_LENGTH: { type: 'EQUAL_LENGTH', icon: '=', color: '#88ffff', label: 'Equal Length', labelRu: 'Равная длина' },

  // Plane constraints
  ON_PLANE: { type: 'ON_PLANE', icon: '▭', color: '#ffff88', label: 'On Plane', labelRu: 'На плоскости' },
  COPLANAR: { type: 'COPLANAR', icon: '▢', color: '#ff88ff', label: 'Coplanar', labelRu: 'Компланарность' },

  // Symmetry
  SYMMETRIC: { type: 'SYMMETRIC', icon: '⋈', color: '#88ff88', label: 'Symmetric', labelRu: 'Симметрия' },

  // Lock
  FIX_POSITION: { type: 'FIX_POSITION', icon: '⚓', color: '#ff0000', label: 'Fixed', labelRu: 'Фиксация' },
  FIX_DIRECTION: { type: 'FIX_DIRECTION', icon: '🔒', color: '#ff8800', label: 'Fix Direction', labelRu: 'Фикс. направления' },

  // Dimensional
  LENGTH: { type: 'LENGTH', icon: '↔', color: '#0088ff', label: 'Length', labelRu: 'Длина' },
  DISTANCE: { type: 'DISTANCE', icon: '⟷', color: '#00aaff', label: 'Distance', labelRu: 'Расстояние' },
  DISTANCE_X: { type: 'DISTANCE_X', icon: 'Δx', color: '#ff4444', label: 'Distance X', labelRu: 'Расст. X' },
  DISTANCE_Y: { type: 'DISTANCE_Y', icon: 'Δy', color: '#44ff44', label: 'Distance Y', labelRu: 'Расст. Y' },
  DISTANCE_Z: { type: 'DISTANCE_Z', icon: 'Δz', color: '#4444ff', label: 'Distance Z', labelRu: 'Расст. Z' },
  ANGLE: { type: 'ANGLE', icon: '∠', color: '#ffaa00', label: 'Angle', labelRu: 'Угол' },
  DIHEDRAL_ANGLE: { type: 'DIHEDRAL_ANGLE', icon: '⌬', color: '#aaff00', label: 'Dihedral', labelRu: 'Двугранный угол' },
  RADIUS: { type: 'RADIUS', icon: 'R', color: '#00ffaa', label: 'Radius', labelRu: 'Радиус' },
};

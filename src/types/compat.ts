/**
 * Type Compatibility Layer
 *
 * This module provides deprecated re-exports of canonical types from @nodeprint/types.
 * Use this during migration period. All imports should be migrated to @nodeprint/types directly.
 *
 * Migration guide:
 * 1. Replace: import { Node } from '@/types/compat' or import { Node } from '@/types'
 * 2. With:    import { Node } from '@nodeprint/types'
 *
 * @deprecated This module will be removed in v3.0. Import from '@nodeprint/types' directly.
 */

// ============================================
// Geometry Types
// ============================================

/** @deprecated Import from '@nodeprint/types' instead */
export type { Vector3 } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { Vector2 } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { Quaternion } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { Matrix4x4 } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { BoundingBox } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { BoundingSphere } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { Plane } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { Ray } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { LineSegment } from '@nodeprint/types';

// ============================================
// Entity Types
// ============================================

/** @deprecated Import from '@nodeprint/types' instead */
export type { FrameLayer } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { FrameType } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { Node } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { EdgeType } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { Edge } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { ArcCurveType } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { ArcEdge } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { Panel } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { PanelMaterial } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { ProfileShape } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { ProfileForm } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { ProfileCategory } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { PortDefaults } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { RodProfile } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { CustomProfile } from '@nodeprint/types';

// ============================================
// Connector Types
// ============================================

/** @deprecated Import from '@nodeprint/types' instead */
export type { ConnectorType } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { CoreType } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { BionicParams } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { CoreConfig } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { ClusterMode } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { RigidConnectorGeometry } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { TubeProfile } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { CapConfig } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { ArcConnectorGeometry } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { HingePartConfig } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { HingeConnectorGeometry } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { ExtendedDOF } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { BallPartConfig } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { SocketPartConfig } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { BallJointGeometry } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { ConnectorGeometry } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { TransitionConfig } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { MotionLimits } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { ArticulationParams } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { PortProfile } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { ExternalSleeve } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { InternalPeg } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { PassThrough } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { RodPort } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { ExternalPort } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { JointPort } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { PortType } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { Port } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { ConnectorStyle } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { Connector } from '@nodeprint/types';

// ============================================
// Constraint Types
// ============================================

/** @deprecated Import from '@nodeprint/types' instead */
export type { ConstraintType } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { Constraint } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { GeometricConstraint } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { DimensionalConstraint } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { PlaneConstraint } from '@nodeprint/types';

// ============================================
// Project Types
// ============================================

/** @deprecated Import from '@nodeprint/types' instead */
export type { ConnectorConfig } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { ProjectMetadata } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { ProjectData } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { ConstructionLine } from '@nodeprint/types';
/** @deprecated Import from '@nodeprint/types' instead */
export type { ReferencePoint } from '@nodeprint/types';

// ============================================
// Runtime Values (Guards & Factories)
// ============================================

/** @deprecated Import from '@nodeprint/types' instead */
export {
  // Constants
  POPULAR_PROFILE_IDS,
  DEFAULT_CONNECTOR_CONFIG,
  PROJECT_VERSION,
  CONSTRAINT_VISUALS,

  // Type guards
  isRigidConnector,
  isArcConnector,
  isHingeConnector,
  isBallJointConnector,
  isSuperConnector,
  isRigidGeometry,
  isArcGeometry,
  isHingeGeometry,
  isBallJointGeometry,
  isRodPort,
  isExternalPort,
  isJointPort,
  isGeometricConstraint,
  isDimensionalConstraint,
  isPlaneConstraint,
  isAxisConstraint,
  isLockConstraint,

  // Factories
  createRigidConnectorGeometry,
  createArcConnectorGeometry,
  createHingeConnectorGeometry,
  createBallJointGeometry,
  createNode,
  createEdge,
  createRigidConnector,
  createPort,
  createHingePart,
  createBallPart,
  createSocketPart,
  resetCounters,
} from '@nodeprint/types';

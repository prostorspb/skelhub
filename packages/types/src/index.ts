/**
 * @nodeprint/types
 *
 * TypeScript types for NodePrint 3D frame structure designer.
 *
 * @example
 * import { Node, Edge, Connector, Vector3 } from '@nodeprint/types';
 *
 * const node: Node = {
 *   id: 'n1',
 *   position: [100, 0, 50]
 * };
 */

// ============================================
// Geometry
// ============================================

export type {
  Vector3,
  Vector2,
  Quaternion,
  Matrix4x4,
  BoundingBox,
  BoundingSphere,
  Plane,
  NamedPlane,
  PlaneDefinition,
  Ray,
  LineSegment,
  Triangle,
  MeasurementUnit,
} from './geometry';

export { DEFAULT_UNIT } from './geometry';

// ============================================
// Entities
// ============================================

export type {
  FrameLayer,
  FrameType,
  Node,
  EdgeType,
  Edge,
  ArcCurveType,
  ArcEdge,
  Panel,
  PanelMaterial,
  ProfileShape,
  ProfileForm,
  ProfileCategory,
  PortDefaults,
  PrintabilityInfo,
  RodProfile,
  CustomProfile,
  PopularProfileId,
} from './entities';

export { POPULAR_PROFILE_IDS } from './entities';

// ============================================
// Connectors
// ============================================

export type {
  ConnectorType,
  CoreType,
  BionicParams,
  CoreConfig,
  ClusterMode,
  RigidConnectorGeometry,
  TubeProfile,
  CapConfig,
  ArcConnectorGeometry,
  HingePartConfig,
  HingeConnectorGeometry,
  ExtendedDOF,
  BallPartConfig,
  SocketPartConfig,
  BallJointGeometry,
  ConnectorGeometry,
  TransitionConfig,
  MotionLimits,
  ArticulationParams,
  PortProfile,
  ExternalSleeve,
  InternalPeg,
  PassThrough,
  RodPort,
  WallMount,
  FootPad,
  ThreadedBolt,
  ExternalPort,
  JointPort,
  PortType,
  Port,
  ConnectorStyle,
  Connector,
} from './connectors';

// ============================================
// Constraints
// ============================================

export type {
  ConstraintSystemStatus,
  ConstraintStatus,
  GeometricConstraintType,
  DimensionalConstraintType,
  ConstraintType,
  BaseConstraint,
  GeometricConstraint,
  DimensionalConstraint,
  PlaneConstraint,
  Constraint,
  ConstraintVisualConfig,
} from './constraints';

export { CONSTRAINT_VISUALS } from './constraints';

// ============================================
// Project
// ============================================

export type {
  ConstructionLine,
  ReferencePoint,
  ConnectorConfig,
  StorageType,
  ProjectMetadata,
  ProjectData,
  ShareMap,
  ProjectOperationResult,
  FullProject,
} from './project';

export {
  DEFAULT_CONNECTOR_CONFIG,
  PROJECT_VERSION,
  STORAGE_KEYS,
} from './project';

// ============================================
// Type Guards
// ============================================

export {
  // Connector guards
  isRigidConnector,
  isArcConnector,
  isHingeConnector,
  isBallJointConnector,
  isSuperConnector,
  // Geometry guards
  isRigidGeometry,
  isArcGeometry,
  isHingeGeometry,
  isBallJointGeometry,
  // Port guards
  isRodPort,
  isExternalPort,
  isJointPort,
  // Constraint guards
  isGeometricConstraint,
  isDimensionalConstraint,
  isPlaneConstraint,
  isAxisConstraint,
  isLockConstraint,
} from './guards';

// ============================================
// Factory Helpers
// ============================================

export {
  // Geometry factories
  createRigidConnectorGeometry,
  createArcConnectorGeometry,
  createHingeConnectorGeometry,
  createBallJointGeometry,
  // Entity factories
  resetCounters,
  createNode,
  createEdge,
  createRigidConnector,
  createPort,
  // Part factories
  createHingePart,
  createBallPart,
  createSocketPart,
} from './factories';

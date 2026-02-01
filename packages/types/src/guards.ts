/**
 * Type Guards
 *
 * Runtime type checking functions for discriminated unions.
 */

import type {
  Connector,
  ConnectorGeometry,
  RigidConnectorGeometry,
  ArcConnectorGeometry,
  HingeConnectorGeometry,
  BallJointGeometry,
  PortType,
  RodPort,
  ExternalPort,
  JointPort,
} from './connectors';

import type {
  Constraint,
  GeometricConstraint,
  DimensionalConstraint,
  PlaneConstraint,
  GeometricConstraintType,
  DimensionalConstraintType,
} from './constraints';

// ============================================
// Connector Type Guards
// ============================================

/**
 * Check if connector is rigid type.
 */
export function isRigidConnector(
  connector: Connector
): connector is Connector & { geometry: RigidConnectorGeometry } {
  return connector.type === 'rigid' && connector.geometry?.kind === 'rigid';
}

/**
 * Check if connector is arc type.
 */
export function isArcConnector(
  connector: Connector
): connector is Connector & { geometry: ArcConnectorGeometry } {
  return connector.type === 'arc' && connector.geometry?.kind === 'arc';
}

/**
 * Check if connector is hinge type.
 */
export function isHingeConnector(
  connector: Connector
): connector is Connector & { geometry: HingeConnectorGeometry } {
  return connector.type === 'hinge' && connector.geometry?.kind === 'hinge';
}

/**
 * Check if connector is ball joint type.
 */
export function isBallJointConnector(
  connector: Connector
): connector is Connector & { geometry: BallJointGeometry } {
  return connector.type === 'ball' && connector.geometry?.kind === 'ball';
}

/**
 * Check if connector is a super-connector (multiple nodes).
 */
export function isSuperConnector(connector: Connector): boolean {
  return isRigidConnector(connector) && connector.nodeIds.length > 1;
}

// ============================================
// Geometry Type Guards
// ============================================

/**
 * Check if geometry is rigid.
 */
export function isRigidGeometry(
  geometry: ConnectorGeometry
): geometry is RigidConnectorGeometry {
  return geometry.kind === 'rigid';
}

/**
 * Check if geometry is arc.
 */
export function isArcGeometry(
  geometry: ConnectorGeometry
): geometry is ArcConnectorGeometry {
  return geometry.kind === 'arc';
}

/**
 * Check if geometry is hinge.
 */
export function isHingeGeometry(
  geometry: ConnectorGeometry
): geometry is HingeConnectorGeometry {
  return geometry.kind === 'hinge';
}

/**
 * Check if geometry is ball joint.
 */
export function isBallJointGeometry(
  geometry: ConnectorGeometry
): geometry is BallJointGeometry {
  return geometry.kind === 'ball';
}

// ============================================
// Port Type Guards
// ============================================

/**
 * Check if port is rod type.
 */
export function isRodPort(port: PortType): port is RodPort {
  return port.kind === 'rod';
}

/**
 * Check if port is external type.
 */
export function isExternalPort(port: PortType): port is ExternalPort {
  return port.kind === 'external';
}

/**
 * Check if port is joint type.
 */
export function isJointPort(port: PortType): port is JointPort {
  return port.kind === 'joint';
}

// ============================================
// Constraint Type Guards
// ============================================

const GEOMETRIC_TYPES: GeometricConstraintType[] = [
  'ALONG_X', 'ALONG_Y', 'ALONG_Z', 'HORIZONTAL', 'VERTICAL',
  'COINCIDENT', 'MIDPOINT', 'ON_EDGE',
  'PARALLEL', 'PERPENDICULAR', 'COLLINEAR', 'EQUAL_LENGTH',
  'ON_PLANE', 'COPLANAR', 'SYMMETRIC',
  'FIX_POSITION', 'FIX_DIRECTION',
];

const DIMENSIONAL_TYPES: DimensionalConstraintType[] = [
  'LENGTH', 'DISTANCE', 'DISTANCE_X', 'DISTANCE_Y', 'DISTANCE_Z',
  'ANGLE', 'DIHEDRAL_ANGLE', 'RADIUS',
];

const PLANE_TYPES = ['ON_PLANE', 'COPLANAR', 'SYMMETRIC'] as const;

/**
 * Check if constraint is geometric (no value).
 */
export function isGeometricConstraint(
  constraint: Constraint
): constraint is GeometricConstraint {
  return GEOMETRIC_TYPES.includes(constraint.type as GeometricConstraintType);
}

/**
 * Check if constraint is dimensional (has value).
 */
export function isDimensionalConstraint(
  constraint: Constraint
): constraint is DimensionalConstraint {
  return DIMENSIONAL_TYPES.includes(constraint.type as DimensionalConstraintType);
}

/**
 * Check if constraint is plane-based.
 */
export function isPlaneConstraint(
  constraint: Constraint
): constraint is PlaneConstraint {
  return PLANE_TYPES.includes(constraint.type as typeof PLANE_TYPES[number]);
}

/**
 * Check if constraint type is axis alignment.
 */
export function isAxisConstraint(type: string): boolean {
  return ['ALONG_X', 'ALONG_Y', 'ALONG_Z', 'HORIZONTAL', 'VERTICAL'].includes(type);
}

/**
 * Check if constraint type is a lock.
 */
export function isLockConstraint(type: string): boolean {
  return ['FIX_POSITION', 'FIX_DIRECTION'].includes(type);
}

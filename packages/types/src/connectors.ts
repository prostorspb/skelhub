/**
 * Connector Types
 *
 * Unified connector system supporting 4 types:
 * - rigid: Standard fixed connections
 * - arc: Curved/fillet connections
 * - hinge: Rotational joints (1 DOF)
 * - ball: Ball joints (3 DOF)
 */

import type { Vector3 } from './geometry';
import type { ArcCurveType } from './entities';

// ============================================
// Connector Type Discriminator
// ============================================

/**
 * All supported connector types.
 */
export type ConnectorType = 'rigid' | 'arc' | 'hinge' | 'ball';

// ============================================
// Core Configuration
// ============================================

/**
 * Core shape types.
 */
export type CoreType = 'sphere' | 'cube' | 'polygon' | 'hull' | 'bionic';

/**
 * Bionic generation parameters.
 */
export interface BionicParams {
  influence: number;
  noise: number;
  seed: number;
}

/**
 * Core configuration for rigid connectors.
 */
export interface CoreConfig {
  type: CoreType;
  /** Core size in mm */
  size: number;
  /** Number of sides for polygon core */
  sides?: number;
  /** Hull padding for super-connectors */
  hullPadding?: number;
  /** Hull smoothing factor (0-1) */
  hullSmoothing?: number;
  /** Bionic parameters */
  bionicParams?: BionicParams;
}

// ============================================
// Connector Geometry (Discriminated Union)
// ============================================

/**
 * Cluster mode for super-connectors.
 */
export type ClusterMode = 'auto' | 'manual' | 'none';

/**
 * Rigid connector geometry.
 */
export interface RigidConnectorGeometry {
  kind: 'rigid';
  core: CoreConfig;
  clusterMode?: ClusterMode;
  internalEdges?: string[];
}

/**
 * Tube profile for arc connectors.
 */
export interface TubeProfile {
  shape: 'round' | 'square';
  outerDiameter: number;
  wallThickness?: number;
}

/**
 * Cap configuration for arc ends.
 */
export interface CapConfig {
  type: 'integrated' | 'separate' | 'none';
  insertionDepth: number;
  chamfer: number;
}

/**
 * Arc connector geometry.
 */
export interface ArcConnectorGeometry {
  kind: 'arc';
  curveType: ArcCurveType;
  radius: number;
  controlPoints?: Vector3[];
  tubeProfile: TubeProfile;
  startCap: CapConfig;
  endCap: CapConfig;
  originalNodeId?: string;
  adjacentEdgeIds?: [string, string];
}

/**
 * Hinge part configuration.
 */
export interface HingePartConfig {
  nodeId: string;
  portIntegration: 'sleeve' | 'peg' | 'direct';
  wallThickness: number;
}

/**
 * Hinge connector geometry (1 DOF).
 */
export interface HingeConnectorGeometry {
  kind: 'hinge';
  hingeType: 'pin' | 'barrel' | 'living';
  axis: Vector3;

  // Pin hinge
  pinDiameter: number;
  pinLength?: number;
  pinClearance: number;

  // Barrel hinge
  barrelDiameter?: number;
  barrelSegments?: number;

  // Living hinge
  livingThickness?: number;
  livingWidth?: number;

  // Motion limits
  minAngle: number;
  maxAngle: number;

  // Parts
  malePart: HingePartConfig;
  femalePart: HingePartConfig;
}

/**
 * Extended DOF configuration.
 */
export interface ExtendedDOF {
  axis: 'x' | 'y' | 'z';
  type: 'rotation' | 'translation';
  range: [number, number];
}

/**
 * Ball part configuration.
 */
export interface BallPartConfig {
  nodeId: string;
  stemLength: number;
  stemDiameter: number;
  portType: 'sleeve' | 'peg';
}

/**
 * Socket part configuration.
 */
export interface SocketPartConfig {
  nodeId: string;
  mountType: 'flush' | 'offset';
  offsetDistance?: number;
  portType: 'sleeve' | 'peg';
}

/**
 * Ball joint geometry (3 DOF).
 */
export interface BallJointGeometry {
  kind: 'ball';
  ballType: 'enclosed' | 'open' | 'snap';

  // Ball
  ballDiameter: number;
  ballClearance: number;

  // Socket
  socketCoverage: number;
  socketWallThickness: number;
  socketSlitWidth?: number;

  // Motion
  coneAngle: number;
  extendedDOF?: ExtendedDOF;

  // Parts
  ballPart: BallPartConfig;
  socketPart: SocketPartConfig;
}

/**
 * Union of all connector geometries.
 */
export type ConnectorGeometry =
  | RigidConnectorGeometry
  | ArcConnectorGeometry
  | HingeConnectorGeometry
  | BallJointGeometry;

// ============================================
// Port Types
// ============================================

/**
 * Transition configuration.
 */
export interface TransitionConfig {
  type: 'sharp' | 'chamfer' | 'fillet' | 'bionic_blend';
  radius?: number;
}

/**
 * Motion limits for joints.
 */
export interface MotionLimits {
  minAngle?: number;
  maxAngle?: number;
  minTranslation?: number;
  maxTranslation?: number;
}

/**
 * Articulation parameters.
 */
export interface ArticulationParams {
  dof: 1 | 2 | 3;
  limits?: MotionLimits;
  friction?: number;
}

/**
 * Port profile (deprecated).
 */
export interface PortProfile {
  shape: 'round' | 'square';
  outerDiameter: number;
  wallThickness?: number;
}

// Rod Ports

interface RodPortBase {
  kind: 'rod';
  rodProfileId: string;
  connectedEdgeId: string;
  insertionDepth: number;
  gripLength: number;
  neckLength: number;
  clearance: number;
  chamferEntry: number;
}

export interface ExternalSleeve extends RodPortBase {
  type: 'external_sleeve';
}

export interface InternalPeg extends RodPortBase {
  type: 'internal_peg';
}

export interface PassThrough extends RodPortBase {
  type: 'pass_through';
  boreLength: number;
  canSlide: boolean;
}

export type RodPort = ExternalSleeve | InternalPeg | PassThrough;

// External Ports

interface ExternalPortBase {
  kind: 'external';
  direction: Vector3;
  mountDiameter: number;
}

export interface WallMount extends ExternalPortBase {
  type: 'wall_mount';
}

export interface FootPad extends ExternalPortBase {
  type: 'foot_pad';
}

export interface ThreadedBolt extends ExternalPortBase {
  type: 'threaded_bolt';
  threadSpec: string;
}

export type ExternalPort = WallMount | FootPad | ThreadedBolt;

// Joint Ports

export interface JointPort {
  kind: 'joint';
  role: 'male' | 'female' | 'ball' | 'socket';
  jointId: string;
  articulation: ArticulationParams;
}

/**
 * Union of all port types.
 */
export type PortType = RodPort | ExternalPort | JointPort;

/**
 * Port definition.
 */
export interface Port {
  id: string;
  connectorId?: string;
  direction: Vector3;
  portType: PortType;
  /** @deprecated Use portType */
  profile?: PortProfile;
  transition: TransitionConfig;
  connectedEdgeId?: string;
  connectedArcId?: string;
  connectedJointId?: string;
}

// ============================================
// Connector
// ============================================

/**
 * Connector style.
 */
export type ConnectorStyle = 'simple' | 'primitive' | 'bionic';

/**
 * Unified Connector interface.
 *
 * @example
 * const connector: Connector = {
 *   id: 'c1',
 *   type: 'rigid',
 *   nodeIds: ['n1'],
 *   ports: [...],
 *   geometry: { kind: 'rigid', core: { type: 'sphere', size: 15 } },
 *   style: 'simple'
 * };
 */
export interface Connector {
  id: string;
  type: ConnectorType;
  nodeIds: string[];
  ports: Port[];
  geometry: ConnectorGeometry;
  style: ConnectorStyle;
  /** @deprecated Use geometry */
  geometryId?: string;
  /** @deprecated Use geometry.core */
  coreConfig?: CoreConfig;
}

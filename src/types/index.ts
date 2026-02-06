/**
 * NodePrint Types
 * Types for SKELCAD Engine integration
 */

// Re-export auth types
export * from './auth';

// Re-export project types
export * from './project';

// Re-export nprint format types
export * from './nprint';

// Re-export constraint types
export * from './constraints';

// Re-export construction types
export * from './construction';

// Note: skeleton.ts (human skeleton poses) has name conflicts with nprint.ts
// Import directly from './skeleton' if needed for pose-related types

// ============================================
// Base Geometric Types
// ============================================

export type Vector3 = [number, number, number];
export type Quaternion = [number, number, number, number];
export type Matrix4x4 = number[];

export interface BoundingBox {
  min: Vector3;
  max: Vector3;
}

// ============================================
// Layer System (Dual Skeleton Architecture)
// ============================================

export type FrameLayer = 'skeleton' | 'bridge' | 'shell';
export type FrameType = 'exoskeleton' | 'endoskeleton' | 'hybrid';

// ============================================
// Project Entities
// ============================================

export interface Node {
  id: string;
  position: Vector3;
  connectorId?: string;
  layer?: FrameLayer;
}

export type EdgeType = 'straight' | 'arc';

export interface Edge {
  id: string;
  fromNode: string;
  toNode: string;
  profileId: string;
  type?: EdgeType;
  layer?: FrameLayer;
  reinforcementId?: string;
}

// Arc/Fillet edge
export type ArcCurveType = 'fillet' | 'bezier' | 'spline';

export interface ArcEdge {
  id: string;
  type: 'arc';
  fromNode: string;
  toNode: string;
  originalNodeId: string;
  radius: number;
  controlPoint?: Vector3;
  curveType: ArcCurveType;
  printDiameter: number;
  adjacentEdgeIds: [string, string];
}

export interface Panel {
  id: string;
  nodeIds: string[]; // ordered loop
  thickness: number;
  offset: number;
  material: PanelMaterial;
}

export interface PanelMaterial {
  type: 'printed' | 'laser_cut' | 'sheet';
  thickness: number;
  color: string;
}

// ============================================
// Rod Profiles (from Engine KB - REQ-004)
// ============================================

export type ProfileCategory = 'wood' | 'plastic' | 'metal' | 'carbon' | 'custom' | 'other';

export interface RodProfile {
  id: string;
  name: string;
  name_ru?: string;

  // Geometry
  shape: 'round' | 'square' | 'polygon';
  form: 'tube' | 'solid';
  outer_diameter: number;
  wall_thickness?: number; // for tube
  inner_diameter?: number;
  sides?: number; // for polygon

  // Material
  material_type?: ProfileCategory;
  material_id?: string;
  color?: string;

  // Manufacturing constraints
  max_stock_length?: number;
  typical_stock_lengths?: number[];

  // Connection defaults
  default_insertion_depth?: number;
  default_connection_type?: 'sleeve' | 'peg';

  // Port defaults
  portDefaults?: {
    type: 'sleeve' | 'peg';
    wallThickness: number;
    insertionDepth: number;
    gripLength: number;
    clearance: number;
    chamferEntry: number;
  };

  // Printability info
  printability?: {
    connectorType?: 'external_sleeve' | 'internal_peg' | 'slot';
    minConnectorCoreMm?: number;
    recommendedClearanceMm?: number;
    insertionDepthMm?: number;
    wallThicknessMm?: number;
    notes?: string;
  };
}

export interface CustomProfile extends RodProfile {
  isCustom: true;
  createdAt: number;
}

export const POPULAR_PROFILE_IDS = [
  'straw_6',
  'skewer_4',
  'pencil_hex_7',
  'dowel_10',
  'carbon_6',
] as const;

// ============================================
// Skeleton Generation
// ============================================

export type SkeletonPattern = 'spine' | 'spine-ribs' | 'lattice' | 'custom';

export interface SkeletonConfig {
  pattern: SkeletonPattern;
  spineAxis: 'x' | 'y' | 'z' | 'auto';
  spineSegments: number;
  ribLevels: number;
  ribsPerLevel: number;
  skeletonProfileId: string;
  bridgeProfileId: string;
  spineOffset: number;
}

export const DEFAULT_SKELETON_CONFIG: SkeletonConfig = {
  pattern: 'spine-ribs',
  spineAxis: 'auto',
  spineSegments: 5,
  ribLevels: 3,
  ribsPerLevel: 4,
  skeletonProfileId: '',
  bridgeProfileId: '',
  spineOffset: 0.5,
};

// ============================================
// Reinforcement Group (Edge Multiplication)
// ============================================

export interface ReinforcementGroup {
  id: string;
  originalEdge: {
    fromNodeId: string;
    toNodeId: string;
    fromPosition: Vector3;
    toPosition: Vector3;
    profileId: string;
  };
  count: number;
  diameterStart: number;
  diameterEnd: number;
  connectRings: boolean;
  nodeIds: string[];
  edgeIds: string[];
  ringEdgeIds: string[];
  spokeEdgeIds: string[];
  preservedStartNodeId?: string;
  preservedEndNodeId?: string;
}

// ============================================
// Connector Types (REQ-002)
// ============================================

export type ConnectorType = 'rigid' | 'arc' | 'hinge' | 'ball';
export type ClusterMode = 'auto' | 'manual' | 'none';

export interface Connector {
  id: string;
  type: ConnectorType;
  nodeIds: string[];
  geometryId?: string;
  geometry?: ConnectorGeometry;
  coreConfig?: CoreConfig;
  ports: Port[];
  style: ConnectorStyle;
}

export type ConnectorGeometry =
  | RigidConnectorGeometry
  | ArcConnectorGeometry
  | HingeConnectorGeometry
  | BallJointGeometry;

export interface RigidConnectorGeometry {
  kind: 'rigid';
  core: CoreConfig;
  clusterMode?: ClusterMode;
  internalEdges?: string[];
}

export interface TubeProfile {
  shape: 'round' | 'square';
  outerDiameter: number;
  wallThickness?: number;
}

export interface CapConfig {
  type: 'integrated' | 'separate' | 'none';
  insertionDepth: number;
  chamfer: number;
}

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

export interface HingePartConfig {
  nodeId: string;
  portIntegration: 'sleeve' | 'peg' | 'direct';
  wallThickness: number;
}

export interface HingeConnectorGeometry {
  kind: 'hinge';
  hingeType: 'pin' | 'barrel' | 'living';
  axis: Vector3;
  pinDiameter: number;
  pinLength?: number;
  pinClearance: number;
  barrelDiameter?: number;
  barrelSegments?: number;
  livingThickness?: number;
  livingWidth?: number;
  minAngle: number;
  maxAngle: number;
  malePart: HingePartConfig;
  femalePart: HingePartConfig;
}

export interface ExtendedDOF {
  axis: 'x' | 'y' | 'z';
  type: 'rotation' | 'translation';
  range: [number, number];
}

export interface BallPartConfig {
  nodeId: string;
  stemLength: number;
  stemDiameter: number;
  portType: 'sleeve' | 'peg';
}

export interface SocketPartConfig {
  nodeId: string;
  mountType: 'flush' | 'offset';
  offsetDistance?: number;
  portType: 'sleeve' | 'peg';
}

export interface BallJointGeometry {
  kind: 'ball';
  ballType: 'enclosed' | 'open' | 'snap';
  ballDiameter: number;
  ballClearance: number;
  socketCoverage: number;
  socketWallThickness: number;
  socketSlitWidth?: number;
  coneAngle: number;
  extendedDOF?: ExtendedDOF;
  ballPart: BallPartConfig;
  socketPart: SocketPartConfig;
}

export interface CoreConfig {
  type: 'sphere' | 'cube' | 'polygon' | 'hull' | 'bionic';
  size: number;
  sides?: number;
  hullPadding?: number;
  hullSmoothing?: number;
  bionicParams?: BionicParams;
}

export interface BionicParams {
  influence: number;
  noise: number;
  seed: number;
}

export interface Port {
  id: string;
  direction: Vector3;
  portType: RodPort | ExternalPort;
  transition: TransitionConfig;
}

// Rod Port Types
export interface RodPortBase {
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

// External Port Types
export interface ExternalPortBase {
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

export interface TransitionConfig {
  type: 'sharp' | 'chamfer' | 'fillet' | 'bionic_blend';
  radius?: number;
}

export type ConnectorStyle = 'simple' | 'primitive' | 'bionic';

// ============================================
// Type Guards
// ============================================

export function isRigidConnector(c: Connector): c is Connector & { type: 'rigid' } {
  return c.type === 'rigid';
}

export function isArcConnector(c: Connector): c is Connector & { type: 'arc' } {
  return c.type === 'arc';
}

export function isHingeConnector(c: Connector): c is Connector & { type: 'hinge' } {
  return c.type === 'hinge';
}

export function isBallJointConnector(c: Connector): c is Connector & { type: 'ball' } {
  return c.type === 'ball';
}

export function isSuperConnector(c: Connector): boolean {
  return isRigidConnector(c) && c.nodeIds.length > 1;
}

export function isRigidGeometry(g: ConnectorGeometry): g is RigidConnectorGeometry {
  return g.kind === 'rigid';
}

export function isArcGeometry(g: ConnectorGeometry): g is ArcConnectorGeometry {
  return g.kind === 'arc';
}

export function isHingeGeometry(g: ConnectorGeometry): g is HingeConnectorGeometry {
  return g.kind === 'hinge';
}

export function isBallJointGeometry(g: ConnectorGeometry): g is BallJointGeometry {
  return g.kind === 'ball';
}

// ============================================
// Geometry Factories
// ============================================

export function createRigidConnectorGeometry(
  core: CoreConfig,
  options?: { clusterMode?: ClusterMode; internalEdges?: string[] }
): RigidConnectorGeometry {
  return {
    kind: 'rigid',
    core,
    clusterMode: options?.clusterMode,
    internalEdges: options?.internalEdges,
  };
}

export function createArcConnectorGeometry(
  curveType: ArcCurveType,
  radius: number,
  printDiameter: number,
  options?: {
    controlPoints?: Vector3[];
    originalNodeId?: string;
    adjacentEdgeIds?: [string, string];
    insertionDepth?: number;
    chamfer?: number;
  }
): ArcConnectorGeometry {
  const insertionDepth = options?.insertionDepth ?? 10;
  const chamfer = options?.chamfer ?? 1;

  return {
    kind: 'arc',
    curveType,
    radius,
    tubeProfile: {
      shape: 'round',
      outerDiameter: printDiameter,
    },
    startCap: { type: 'integrated', insertionDepth, chamfer },
    endCap: { type: 'integrated', insertionDepth, chamfer },
    controlPoints: options?.controlPoints,
    originalNodeId: options?.originalNodeId,
    adjacentEdgeIds: options?.adjacentEdgeIds,
  };
}

export function createHingeConnectorGeometry(
  hingeType: 'pin' | 'barrel' | 'living',
  axis: Vector3,
  malePart: HingePartConfig,
  femalePart: HingePartConfig,
  options?: Partial<HingeConnectorGeometry>
): HingeConnectorGeometry {
  return {
    kind: 'hinge',
    hingeType,
    axis,
    pinDiameter: options?.pinDiameter ?? 3,
    pinClearance: options?.pinClearance ?? 0.2,
    minAngle: options?.minAngle ?? 0,
    maxAngle: options?.maxAngle ?? 180,
    malePart,
    femalePart,
    ...options,
  };
}

export function createBallJointGeometry(
  ballType: 'enclosed' | 'open' | 'snap',
  ballPart: BallPartConfig,
  socketPart: SocketPartConfig,
  options?: Partial<BallJointGeometry>
): BallJointGeometry {
  return {
    kind: 'ball',
    ballType,
    ballDiameter: options?.ballDiameter ?? 10,
    ballClearance: options?.ballClearance ?? 0.3,
    socketCoverage: options?.socketCoverage ?? 0.7,
    socketWallThickness: options?.socketWallThickness ?? 2,
    coneAngle: options?.coneAngle ?? 30,
    ballPart,
    socketPart,
    ...options,
  };
}

// ============================================
// Engine API Types
// ============================================

// STL Export (REQ-001)
export interface ExportSTLRequest {
  snapshotId: string;
  entityIds: string[];
  format: 'binary' | 'ascii';
  options?: STLExportOptions;
}

export interface STLExportOptions {
  linearDeflection?: number;
  angularDeflection?: number;
  mergeAll?: boolean;
}

export interface ExportSTLResponse {
  bundle?: STLBundle;
  mergedStl?: ArrayBuffer;
}

export interface STLBundle {
  stlByEntity: Record<string, ArrayBuffer>;
}

// Connector Generation (REQ-002)
export interface GenerateConnectorRequest {
  snapshotId: string;
  nodeId: string;
  coreConfig: CoreConfig;
  ports?: PortConfig[];
  tolerance: number;
}

export interface PortConfig {
  direction: Vector3;
  rod?: RodPortConfig;
  external?: ExternalPortConfig;
  transition: TransitionConfig;
}

export interface RodPortConfig {
  type: 'external_sleeve' | 'internal_peg' | 'pass_through';
  rodProfileId: string;
  insertionDepth: number;
  gripLength: number;
  neckLength: number;
  clearance: number;
  chamferEntry: number;
}

export interface ExternalPortConfig {
  type: 'wall_mount' | 'foot_pad' | 'threaded_bolt' | 'threaded_nut';
  mountDiameter: number;
  threadSpec?: string;
}

export interface GenerateConnectorResponse {
  connectorId: string;
  geometryId: string;
  warnings: Warning[];
  boundingBox: BoundingBox;
  estimatedVolumeCm3: number;
  estimatedPrintTimeMin?: number;
}

export interface Warning {
  type: string;
  message: string;
  severity: 'error' | 'warning' | 'info';
}

// BOM Generation (REQ-003)
export interface GenerateBOMRequest {
  snapshotId: string;
  options?: BOMOptions;
}

export interface BOMOptions {
  includeOptimization?: boolean;
  stockLengths?: Record<string, number[]>;
}

export interface BOMResponse {
  rodCuts: RodCut[];
  summary: BOMSummary;
  optimization?: CuttingOptimization;
}

export interface RodCut {
  edgeId: string;
  profileId: string;
  profileName: string;
  cutLength: number;
  rawLength: number;
  quantity: number;
}

export interface BOMSummary {
  totalCuts: number;
  byProfile: Record<string, { count: number; totalLength: number }>;
}

export interface CuttingOptimization {
  stockUsed: number;
  waste: number;
  cuts: CutPlan[];
}

export interface CutPlan {
  stockLength: number;
  cuts: number[];
  waste: number;
}

// Printability Validation (REQ-005)
export interface PrintabilityReport {
  isPrintable: boolean;
  issues: PrintabilityIssue[];
  suggestions: string[];
}

export interface PrintabilityIssue {
  type: 'thin_wall' | 'overhang' | 'inaccessible_cavity' | 'small_feature';
  severity: 'error' | 'warning';
  location?: BoundingBox;
  description: string;
}

// ============================================
// Project State Types
// ============================================

export interface ProjectState {
  id: string;
  name: string;
  nodes: Record<string, Node>;
  edges: Record<string, Edge>;
  connectors: Record<string, Connector>;
  panels: Record<string, Panel>;
  profiles: Record<string, RodProfile>;
}

export interface Snapshot {
  id: string;
  projectId: string;
  branchId: string;
  timestamp: number;
}

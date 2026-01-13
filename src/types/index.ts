/**
 * NodePrint Types
 * Types for SKELCAD Engine integration
 */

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
// Project Entities
// ============================================

export interface Node {
  id: string;
  position: Vector3;
  connectorId?: string;
}

export interface Edge {
  id: string;
  fromNode: string;
  toNode: string;
  profileId: string;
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

export interface RodProfile {
  id: string;
  name: string;
  name_ru?: string;

  // Geometry
  shape: 'round' | 'square' | 'polygon';
  form: 'tube' | 'solid';
  outer_diameter: number;
  wall_thickness?: number; // for tube
  sides?: number; // for polygon

  // Material
  material_type?: 'wood' | 'plastic' | 'metal' | 'carbon';
  color: string;

  // Manufacturing constraints
  max_stock_length: number;
  typical_stock_lengths?: number[];

  // Connection defaults
  default_insertion_depth: number;
  default_connection_type: 'sleeve' | 'peg';
}

// ============================================
// Connector Types (REQ-002)
// ============================================

export interface Connector {
  id: string;
  nodeIds: string[];
  geometryId: string;
  coreConfig: CoreConfig;
  ports: Port[];
  style: ConnectorStyle;
}

export interface CoreConfig {
  type: 'sphere' | 'cube' | 'polygon' | 'hull' | 'bionic';
  size: number;
  sides?: number;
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

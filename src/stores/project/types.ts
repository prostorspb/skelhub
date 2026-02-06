/**
 * Project Store - Types
 *
 * Shared type definitions for project store slices.
 */

import type {
  Node,
  Edge,
  ArcEdge,
  ArcCurveType,
  Connector,
  Panel,
  RodProfile,
  CustomProfile,
  CoreConfig,
  BOMResponse,
  GenerateConnectorResponse,
  Vector3,
  Constraint,
  ConstraintType,
  DimensionalConstraintType,
  ProjectData,
  FrameType,
  SkeletonConfig,
  ReinforcementGroup,
} from '../../types';
import type { ConstructionLine, ReferencePoint } from '../../types/construction';
import type { NPrintExportOptions, NPrintImportOptions, LoadedNPrintFile } from '../../types/nprint';
import type {
  LinearArrayConfig,
  RadialArrayConfig,
  MirrorConfig,
  GridPatternConfig,
  PatternResult,
  SkeletonGenerationResult,
  SkeletonStats,
  ReinforcementResult,
} from '../../services';

// ============================================
// State Types
// ============================================

export interface ConnectorConfig {
  coreConfig: CoreConfig;
  tolerance: number;
  wallThickness: number;
  insertionDepth: number;
  gripLength: number;
  neckLength: number;
  chamferEntry: number;
  chamferTransition: number;
  transitionType: 'sharp' | 'chamfer' | 'fillet';
  clusterThreshold: number;
  enableClustering: boolean;
}

export interface ProjectState {
  // Project metadata
  projectId: string | null;
  branchId: string | null;
  snapshotId: string | null;
  name: string;

  // Multi-project support
  currentProjectId: string | null;

  // Graph data
  nodes: Record<string, Node>;
  edges: Record<string, Edge>;
  arcEdges: Record<string, ArcEdge>;
  connectors: Record<string, Connector>;
  panels: Record<string, Panel>;
  constraints: Record<string, Constraint>;
  reinforcements: Record<string, ReinforcementGroup>;

  // Construction geometry
  constructionLines: Record<string, ConstructionLine>;
  referencePoints: Record<string, ReferencePoint>;

  // Profiles
  profiles: Record<string, RodProfile>;
  profilesLoaded: boolean;
  customProfiles: Record<string, CustomProfile>;

  // Connector settings
  connectorConfig: ConnectorConfig;

  // Dual skeleton system
  frameType: FrameType;
  skeletonConfig: SkeletonConfig;
  isGeneratingSkeleton: boolean;

  // UI state
  isGeneratingConnectors: boolean;
  isExporting: boolean;
  lastError: string | null;
}

// ============================================
// Action Types
// ============================================

export interface NodeActions {
  addNode: (position: Vector3) => string;
  updateNode: (id: string, updates: Partial<Node>) => void;
  deleteNode: (id: string) => void;
  moveNode: (id: string, position: Vector3) => void;
  duplicateNode: (id: string) => string | null;
}

export interface EdgeActions {
  addEdge: (fromNode: string, toNode: string, profileId: string) => string | null;
  updateEdge: (id: string, updates: Partial<Edge>) => void;
  deleteEdge: (id: string) => void;
}

export interface ArcActions {
  applyFillet: (nodeId: string, radius: number) => string | null;
  applyFilletBetweenEdges: (edge1Id: string, edge2Id: string, radius: number) => string | null;
  addArcEdge: (
    fromNode: string,
    toNode: string,
    controlPoint: Vector3,
    curveType?: ArcCurveType
  ) => string | null;
  removeArcEdge: (arcId: string) => void;
  updateArcRadius: (arcId: string, radius: number) => void;
  updateArcControlPoint: (arcId: string, controlPoint: Vector3) => void;
  getAdjacentEdges: (nodeId: string) => Edge[];
}

export interface ConnectorActions {
  generateConnector: (nodeId: string) => Promise<GenerateConnectorResponse | null>;
  generateAllConnectors: () => Promise<void>;
  updateConnectorConfig: (config: Partial<ConnectorConfig>) => void;
}

export interface PanelActions {
  addPanel: (nodeIds: string[]) => string;
  updatePanel: (id: string, updates: Partial<Panel>) => void;
  deletePanel: (id: string) => void;
}

export interface ConstraintActions {
  addConstraint: (type: ConstraintType, entityIds: string[], auto?: boolean) => string;
  addDimensionalConstraint: (type: DimensionalConstraintType, entityIds: string[], value: number, driven?: boolean) => string;
  deleteConstraint: (id: string) => void;
  getConstraintsForEntity: (entityId: string) => Constraint[];
  clearAutoConstraints: () => void;
}

export interface ConstructionActions {
  addConstructionLine: (fromPoint: Vector3, toPoint: Vector3, fromNodeId?: string, toNodeId?: string) => string;
  deleteConstructionLine: (id: string) => void;
  addReferencePoint: (position: Vector3, sourceType?: ReferencePoint['sourceType'], sourceLineIds?: [string, string]) => string;
  deleteReferencePoint: (id: string) => void;
  convertConstructionLineToEdge: (lineId: string, profileId: string) => string | null;
  convertReferencePointToNode: (pointId: string) => string | null;
  convertEdgeToConstructionLine: (edgeId: string) => string | null;
  convertNodeToReferencePoint: (nodeId: string) => string | null;
}

export interface BOMActions {
  generateBOM: () => Promise<BOMResponse | null>;
}

export interface ProfileActions {
  loadProfiles: () => Promise<void>;
  addCustomProfile: (profile: Omit<CustomProfile, 'id' | 'createdAt' | 'isCustom'>) => string;
  updateCustomProfile: (id: string, updates: Partial<Omit<CustomProfile, 'id' | 'isCustom'>>) => void;
  deleteCustomProfile: (id: string) => void;
  calculateSuggestedDiameter: () => number;
}

export interface ClusterActions {
  getClusters: () => string[][];
}

export interface PatternActions {
  applyLinearArray: (nodeIds: string[], edgeIds: string[], config: LinearArrayConfig) => PatternResult | null;
  applyRadialArray: (nodeIds: string[], edgeIds: string[], config: RadialArrayConfig) => PatternResult | null;
  applyMirror: (nodeIds: string[], edgeIds: string[], config: MirrorConfig) => PatternResult | null;
  applyGridPattern: (nodeIds: string[], edgeIds: string[], config: GridPatternConfig) => PatternResult | null;
}

export interface SkeletonActions {
  setFrameType: (frameType: FrameType) => void;
  updateSkeletonConfig: (config: Partial<SkeletonConfig>) => void;
  generateSkeleton: () => SkeletonGenerationResult | null;
  clearSkeleton: () => void;
  getSkeletonStats: () => SkeletonStats;
}

export interface ReinforceActions {
  reinforceEdge: (edgeId: string, count: number, diameterStart: number, diameterEnd: number, connectRings: boolean) => ReinforcementResult | null;
  updateReinforcement: (reinforcementId: string, count: number, diameterStart: number, diameterEnd: number, connectRings: boolean) => ReinforcementResult | null;
  deleteReinforcement: (reinforcementId: string) => void;
  getReinforceDiameterDefault: (edgeId: string) => number;
}

export interface UtilsActions {
  clearProject: () => void;
  setError: (error: string | null) => void;
  setGraph: (nodes: Record<string, Node>, edges: Record<string, Edge>) => void;
}

export interface FileIoActions {
  createProject: (name: string) => Promise<void>;
  loadProject: (projectId: string, branchId: string) => Promise<void>;
  exportProjectState: () => object;
  importProjectState: (state: object) => void;
  downloadProjectFile: (filename?: string) => void;
  loadProjectFile: (file: File) => Promise<void>;
  getShareDataUrl: () => string;
  exportToNPrint: (options?: NPrintExportOptions & {
    author?: string;
    description?: string;
    tags?: string[];
    thumbnail?: Blob;
  }) => Promise<Blob>;
  downloadNPrintFile: (filename?: string, options?: NPrintExportOptions) => Promise<void>;
  importFromFile: (file: File, options?: NPrintImportOptions) => Promise<void>;
  loadNPrintFile: (file: File, options?: NPrintImportOptions) => Promise<LoadedNPrintFile>;
}

export interface MultiProjectActions {
  toProjectData: (id: string) => ProjectData;
  loadFromProjectData: (data: ProjectData) => void;
  setCurrentProjectId: (id: string | null) => void;
}

// Combined actions interface
export interface ProjectActions extends
  NodeActions,
  EdgeActions,
  ArcActions,
  ConnectorActions,
  PanelActions,
  ConstraintActions,
  ConstructionActions,
  BOMActions,
  ProfileActions,
  ClusterActions,
  PatternActions,
  SkeletonActions,
  ReinforceActions,
  UtilsActions,
  FileIoActions,
  MultiProjectActions {}

// Full store type
export type ProjectStore = ProjectState & ProjectActions;

// ============================================
// Slice Creator Type
// ============================================

/**
 * Slice creator function type.
 * Each slice receives set/get and returns its action subset.
 */
export type SliceCreator<T> = (
  set: (fn: (state: ProjectStore) => Partial<ProjectStore>) => void,
  get: () => ProjectStore
) => T;

// Re-export types for convenience
export type {
  Node,
  Edge,
  ArcEdge,
  ArcCurveType,
  Connector,
  Panel,
  RodProfile,
  CustomProfile,
  CoreConfig,
  BOMResponse,
  GenerateConnectorResponse,
  Vector3,
  Constraint,
  ConstraintType,
  DimensionalConstraintType,
  ProjectData,
  FrameType,
  SkeletonConfig,
  ReinforcementGroup,
  ConstructionLine,
  ReferencePoint,
  NPrintExportOptions,
  NPrintImportOptions,
  LoadedNPrintFile,
  LinearArrayConfig,
  RadialArrayConfig,
  MirrorConfig,
  GridPatternConfig,
  PatternResult,
  SkeletonGenerationResult,
  SkeletonStats,
  ReinforcementResult,
};

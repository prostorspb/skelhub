import React from 'react';

export type Vector3Tuple = [number, number, number];
export type DrawingAxis = 'xy' | 'yz' | 'zx' | null;
export type Language = 'ru' | 'en';
export type AppModule = 'frame' | 'builder' | 'studio';

export type ConnectorType = 'simple' | 'primitive' | 'bionic' | 'ai_strict' | 'ai_organic';
export type ConnectorPrimitive = 'sphere' | 'cube' | 'polygon';

export type ProfileShape = 'round' | 'square' | 'polygon';
export type ProfileForm = 'tube' | 'solid';
export type ConnectionStyle = 'sleeve' | 'peg';

export interface Material {
  id: string;
  name: string;
  color: string;
  shape: ProfileShape;
  form: ProfileForm;
  connectionType: ConnectionStyle;
  outerDimension: number;
  wallThickness: number;
  sides: number;
  innerDiameter: number;
  outerDiameter: number;
  insertionDepth: number;
  maxLength: number;
}

export interface AIVisualParams {
  color: string;
  metalness: number;
  roughness: number;
  shapeType: 'organic' | 'crystalline' | 'architectural';
  distortion: number; // 0.0 to 2.0
  detail: number; // 0 to 1
}

export interface Node {
  id: string;
  position: Vector3Tuple;
  connectorType?: ConnectorType;
  customScad?: string; // AI generated specific SCAD for this node
  aiParams?: AIVisualParams; // Semantic parameters for procedural visualization
}

export interface Edge {
  id: string;
  fromNode: string;
  toNode: string;
  materialId: string;
}

export interface Panel {
  id: string;
  nodeIds: string[]; // Ordered list of nodes forming the loop
  thickness: number;
  offset: number; // Gap from the edges
  color: string;
  opacity: number;
}

export type ToolType = 'select' | 'draw' | 'delete';

export type SelectionTarget = 'node' | 'edge' | 'panel';

export interface Selection {
  type: 'node' | 'edge' | 'panel' | 'ghost'; // Added 'ghost'
  id: string; // For ghosts, this is a generated ID string
  data?: any; // Optional data payload (e.g. nodeIds for ghost)
}

// --- AI Flow Types ---
export interface AIClarification {
  question: string;
  options: { label: string; value: string }[];
  fieldType: 'select' | 'number' | 'text';
}

export interface AIFlowState {
  stage: 'idle' | 'analyzing' | 'clarifying' | 'generating';
  clarifications: AIClarification[];
  userAnswers: Record<string, string>;
  originalPrompt: string;
}

// --- Template Types ---
export interface Template {
  id: string;
  name: string;
  icon: string;
  config: Record<string, any>;
}

export interface TemplatesData {
  connectors: Template[];
  materials: Template[];
  panels: Template[];
}

export interface ProjectDocs {
  readme: string;
  todo: string;
}

export interface ConnectorConfig {
  baseSize: number;
  thickening: number;
  taper: number;
  neckLength: number; 
  smoothness: number;
  primitiveShape: ConnectorPrimitive;
  // Production
  idTagsEnabled: boolean;
  printTreeMode: boolean;
}

export interface GraphState {
  nodes: Record<string, Node>;
  edges: Record<string, Edge>;
  materials: Record<string, Material>;
  panels: Record<string, Panel>; // New panels record
  activeTool: ToolType;
  activeModule: AppModule;
  selection: Selection | null;
  gridSnap: number;
  docs: ProjectDocs;
  language: Language;
  defaultConnectorType: ConnectorType;
  connectorConfig: ConnectorConfig;
  tolerance: number;
  savedProjects: SavedProject[];
  currentUser: UserProfile | null;
  isImporting: boolean; // Loading state for import operations
  importThreshold: number; // Angle in degrees for mesh simplification
  isGeneratingConnector: boolean;
  highlightedNodeIds: string[];
  // New V2 fields
  focusTarget: { type: SelectionTarget; id: string } | null;
  aiFlowState: AIFlowState;
  pendingSTLFile: File | null;
}

export interface UserProfile {
  name: string;
  avatar?: string;
}

export interface SavedProject {
  id: string;
  name: string;
  lastModified: number;
  data: ProjectData;
  preview?: string;
}

export interface ProjectData {
  nodes: Record<string, Node>;
  edges: Record<string, Edge>;
  materials: Record<string, Material>;
  panels?: Record<string, Panel>; // Added panels to save format
  gridSnap: number;
  version: string;
  tolerance?: number;
  connectorConfig?: ConnectorConfig;
}

export interface HistoryState {
  nodes: Record<string, Node>;
  edges: Record<string, Edge>;
  panels?: Record<string, Panel>;
}

export interface GraphActions {
  setActiveModule: (module: AppModule) => void;
  addNode: (position: Vector3Tuple) => string;
  updateNode: (id: string, updates: Partial<Node>) => void;
  addEdge: (fromNodeId: string, toNodeId: string) => void;
  deleteNode: (id: string) => void;
  deleteEdge: (id: string) => void;
  moveNode: (id: string, position: Vector3Tuple) => void;
  // Panel Actions
  addPanel: (nodeIds: string[], config?: Partial<Panel>) => void;
  updatePanel: (id: string, updates: Partial<Panel>) => void;
  deletePanel: (id: string) => void;

  setTool: (tool: ToolType) => void;
  setSelection: (selection: Selection | null) => void;
  updateMaterial: (id: string, updates: Partial<Material>) => void;
  addMaterial: (material: Omit<Material, 'id'>) => void;
  updateEdge: (id: string, updates: Partial<Edge>) => void;
  setGridSnap: (snap: number) => void;
  requestedView: CameraView | null;
  requestView: (view: CameraView) => void;
  lockedAxis: DrawingAxis;
  setLockedAxis: (axis: DrawingAxis) => void;
  undo: () => void;
  saveHistory: () => void;
  setGraph: (nodes: Node[], edges: { fromNode: string; toNode: string }[]) => void;
  loadFullProject: (project: ProjectData) => void;
  resetToDemo: () => void;
  createNewProject: () => void;
  saveProjectLocal: (name: string) => void;
  loadProjectLocal: (id: string) => void;
  deleteProjectLocal: (id: string) => void;
  loginMock: (username: string) => void;
  logoutMock: () => void;
  updateEdgeLength: (edgeId: string, newLength: number) => void;
  scaleGlobal: (factor: number) => void;
  updateDoc: (key: keyof ProjectDocs, content: string) => void;
  setLanguage: (lang: Language) => void;
  t: () => any;
  setDefaultConnectorType: (type: ConnectorType) => void;
  setTolerance: (val: number) => void;
  updateConnectorConfig: (config: Partial<ConnectorConfig>) => void;
  splitAllLongEdges: () => void;
  importMesh: (file: File) => Promise<void>;
  setImportThreshold: (angle: number) => void;
  importTestModel: () => void;
  consolidateNodes: (threshold: number) => void;
  generateAIConnector: (nodeId: string, mode: 'strict' | 'organic', prompt: string) => Promise<void>;
  // New V2 actions
  setFocusTarget: (target: { type: SelectionTarget; id: string } | null) => void;
  analyzePrompt: (prompt: string) => Promise<void>;
  submitClarifications: (answers: Record<string, string>) => void;
  generateFromClarified: () => Promise<void>;
  resetAIFlow: () => void;
  setPendingSTLFile: (file: File | null) => void;
  reimportSTL: (threshold: number) => Promise<void>;
}

export type CameraView = 'top' | 'front' | 'right' | 'iso' | null;

declare global {
  namespace JSX {
    interface IntrinsicElements {
      group: any;
      mesh: any;
      cylinderGeometry: any;
      meshStandardMaterial: any;
      meshBasicMaterial: any;
      coneGeometry: any;
      sphereGeometry: any;
      ambientLight: any;
      pointLight: any;
      gridHelper: any;
      color: any;
      primitive: any;
      points: any;
      pointsMaterial: any;
      bufferGeometry: any;
      bufferAttribute: any;
      lineSegments: any;
      edgesGeometry: any;
      instancedMesh: any;
      [elemName: string]: any;
    }
  }
}

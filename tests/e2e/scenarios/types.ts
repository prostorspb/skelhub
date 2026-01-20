/**
 * Scenario DSL Types
 *
 * TypeScript definitions for YAML-based test scenarios.
 * Scenarios can be used for both automated testing and video tutorials.
 */

// ==========================================
// Core Types
// ==========================================

/**
 * Vector3 position in 3D space
 */
export type Vector3 = [number, number, number];

/**
 * Supported view presets
 */
export type ViewPreset = 'top' | 'front' | 'right' | 'left' | 'back' | 'bottom' | 'iso';

/**
 * Supported tools
 */
export type ToolType = 'select' | 'draw' | 'move' | 'arc' | 'measure';

/**
 * Draw planes
 */
export type DrawPlane = 'XZ' | 'XY' | 'YZ';

/**
 * Mouse button types
 */
export type MouseButton = 'left' | 'right' | 'middle';

// ==========================================
// Step Types
// ==========================================

/**
 * Base step with common properties
 */
interface BaseStep {
  /** Optional step description for documentation */
  description?: string;
  /** Delay after step in ms (default: 300) */
  delay?: number;
  /** Screenshot name to capture after step */
  screenshot?: string;
  /** Whether this step should be highlighted in video */
  highlight?: boolean;
}

/**
 * Add a node at position
 */
export interface AddNodeStep extends BaseStep {
  action: 'addNode';
  position: Vector3;
  /** Variable name to store node ID */
  as?: string;
}

/**
 * Add an edge between two nodes
 */
export interface AddEdgeStep extends BaseStep {
  action: 'addEdge';
  from: string; // Node ID or variable reference ($nodeA)
  to: string;
  profileId?: string;
  /** Variable name to store edge ID */
  as?: string;
}

/**
 * Delete a node
 */
export interface DeleteNodeStep extends BaseStep {
  action: 'deleteNode';
  id: string;
}

/**
 * Delete an edge
 */
export interface DeleteEdgeStep extends BaseStep {
  action: 'deleteEdge';
  id: string;
}

/**
 * Move a node to new position
 */
export interface MoveNodeStep extends BaseStep {
  action: 'moveNode';
  id: string;
  position: Vector3;
}

/**
 * Select a node
 */
export interface SelectNodeStep extends BaseStep {
  action: 'selectNode';
  id: string;
}

/**
 * Select an edge
 */
export interface SelectEdgeStep extends BaseStep {
  action: 'selectEdge';
  id: string;
}

/**
 * Clear current selection
 */
export interface ClearSelectionStep extends BaseStep {
  action: 'clearSelection';
}

/**
 * Set active tool
 */
export interface SetToolStep extends BaseStep {
  action: 'setTool';
  tool: ToolType;
}

/**
 * Set draw plane
 */
export interface SetPlaneStep extends BaseStep {
  action: 'setPlane';
  plane: DrawPlane;
}

/**
 * Set camera view
 */
export interface SetViewStep extends BaseStep {
  action: 'setView';
  view: ViewPreset;
}

/**
 * Set grid snap value
 */
export interface SetGridSnapStep extends BaseStep {
  action: 'setGridSnap';
  value: number;
}

/**
 * Click at 3D position
 */
export interface Click3DStep extends BaseStep {
  action: 'click3D';
  position: Vector3;
  button?: MouseButton;
  shift?: boolean;
  ctrl?: boolean;
}

/**
 * Drag from one position to another
 */
export interface Drag3DStep extends BaseStep {
  action: 'drag3D';
  from: Vector3;
  to: Vector3;
  steps?: number;
}

/**
 * Drag a specific node
 */
export interface DragNodeStep extends BaseStep {
  action: 'dragNode';
  id: string;
  to: Vector3;
}

/**
 * Click on UI element by test ID
 */
export interface ClickUIStep extends BaseStep {
  action: 'clickUI';
  testId: string;
}

/**
 * Type text into input
 */
export interface TypeTextStep extends BaseStep {
  action: 'typeText';
  testId: string;
  text: string;
}

/**
 * Press keyboard key
 */
export interface PressKeyStep extends BaseStep {
  action: 'pressKey';
  key: string; // e.g., 'Delete', 'Escape', 'Enter', 'Control+z'
}

/**
 * Undo last action
 */
export interface UndoStep extends BaseStep {
  action: 'undo';
}

/**
 * Redo last undone action
 */
export interface RedoStep extends BaseStep {
  action: 'redo';
}

/**
 * Wait for specified time
 */
export interface WaitStep extends BaseStep {
  action: 'wait';
  ms: number;
}

/**
 * Wait for idle state
 */
export interface WaitIdleStep extends BaseStep {
  action: 'waitIdle';
  timeout?: number;
}

/**
 * Wait for render frame
 */
export interface WaitRenderStep extends BaseStep {
  action: 'waitRender';
}

/**
 * Load a project from JSON
 */
export interface LoadProjectStep extends BaseStep {
  action: 'loadProject';
  /** Path to project file or inline project data */
  project: string | object;
}

/**
 * Clear current project
 */
export interface ClearProjectStep extends BaseStep {
  action: 'clearProject';
}

/**
 * Assert node count
 */
export interface AssertNodeCountStep extends BaseStep {
  action: 'assertNodeCount';
  expected: number;
}

/**
 * Assert edge count
 */
export interface AssertEdgeCountStep extends BaseStep {
  action: 'assertEdgeCount';
  expected: number;
}

/**
 * Assert node exists
 */
export interface AssertNodeExistsStep extends BaseStep {
  action: 'assertNodeExists';
  id: string;
}

/**
 * Assert node position
 */
export interface AssertNodePositionStep extends BaseStep {
  action: 'assertNodePosition';
  id: string;
  position: Vector3;
  tolerance?: number;
}

/**
 * Assert current selection
 */
export interface AssertSelectionStep extends BaseStep {
  action: 'assertSelection';
  type: 'node' | 'edge' | null;
  id?: string;
}

/**
 * Assert active tool
 */
export interface AssertToolStep extends BaseStep {
  action: 'assertTool';
  tool: ToolType;
}

/**
 * Take visual snapshot for comparison
 */
export interface SnapshotStep extends BaseStep {
  action: 'snapshot';
  name: string;
  maxDiffPixels?: number;
  threshold?: number;
}

/**
 * Log message (for debugging/documentation)
 */
export interface LogStep extends BaseStep {
  action: 'log';
  message: string;
}

/**
 * Show narration text (for video tutorials)
 */
export interface NarrateStep extends BaseStep {
  action: 'narrate';
  text: string;
  /** Duration to show narration in ms */
  duration?: number;
  /** Position of narration overlay */
  position?: 'top' | 'bottom' | 'center';
}

/**
 * Union of all step types
 */
export type ScenarioStep =
  | AddNodeStep
  | AddEdgeStep
  | DeleteNodeStep
  | DeleteEdgeStep
  | MoveNodeStep
  | SelectNodeStep
  | SelectEdgeStep
  | ClearSelectionStep
  | SetToolStep
  | SetPlaneStep
  | SetViewStep
  | SetGridSnapStep
  | Click3DStep
  | Drag3DStep
  | DragNodeStep
  | ClickUIStep
  | TypeTextStep
  | PressKeyStep
  | UndoStep
  | RedoStep
  | WaitStep
  | WaitIdleStep
  | WaitRenderStep
  | LoadProjectStep
  | ClearProjectStep
  | AssertNodeCountStep
  | AssertEdgeCountStep
  | AssertNodeExistsStep
  | AssertNodePositionStep
  | AssertSelectionStep
  | AssertToolStep
  | SnapshotStep
  | LogStep
  | NarrateStep;

// ==========================================
// Scenario Definition
// ==========================================

/**
 * Scenario metadata
 */
export interface ScenarioMeta {
  /** Scenario name */
  name: string;
  /** Description */
  description?: string;
  /** Author */
  author?: string;
  /** Version */
  version?: string;
  /** Tags for categorization */
  tags?: string[];
  /** Estimated duration in seconds (for video) */
  duration?: number;
  /** Language code (ru, en) */
  language?: string;
}

/**
 * Scenario setup configuration
 */
export interface ScenarioSetup {
  /** Initial view preset */
  view?: ViewPreset;
  /** Initial tool */
  tool?: ToolType;
  /** Initial draw plane */
  plane?: DrawPlane;
  /** Initial grid snap */
  gridSnap?: number;
  /** Project to load at start */
  project?: string | object;
  /** Viewport size */
  viewport?: { width: number; height: number };
}

/**
 * Complete scenario definition
 */
export interface Scenario {
  /** Scenario metadata */
  meta: ScenarioMeta;
  /** Setup configuration */
  setup?: ScenarioSetup;
  /** Scenario steps */
  steps: ScenarioStep[];
}

// ==========================================
// Execution Context
// ==========================================

/**
 * Variables stored during scenario execution
 */
export interface ScenarioVariables {
  [key: string]: string; // Variable name -> value (usually IDs)
}

/**
 * Scenario execution result
 */
export interface ScenarioResult {
  /** Whether scenario passed */
  success: boolean;
  /** Scenario name */
  name: string;
  /** Duration in ms */
  duration: number;
  /** Number of steps executed */
  stepsExecuted: number;
  /** Total steps */
  totalSteps: number;
  /** Error message if failed */
  error?: string;
  /** Failed step index */
  failedStep?: number;
  /** Screenshots captured */
  screenshots: string[];
}

/**
 * Test Bridge - Type Definitions
 *
 * Provides external access to NodePrint state and actions for automated testing.
 * Available in dev mode via window.__NODEPRINT_TEST__
 *
 * @module testBridge
 */

import type { Vector3 } from '../types';

// ============================================
// State Access Types
// ============================================

/**
 * Read-only access to application state
 */
export interface TestBridgeState {
  /**
   * Get current project state snapshot
   * @returns Project store state (nodes, edges, connectors, etc.)
   */
  project: () => {
    nodes: Record<string, { id: string; position: Vector3 }>;
    edges: Record<string, { id: string; fromNode: string; toNode: string; profileId: string }>;
    arcEdges: Record<string, unknown>;
    connectors: Record<string, unknown>;
    panels: Record<string, unknown>;
    constraints: Record<string, unknown>;
    profiles: Record<string, unknown>;
    connectorConfig: unknown;
  };

  /**
   * Get current UI state snapshot
   * @returns UI store state (tool, selection, module, etc.)
   */
  ui: () => {
    activeModule: string;
    activeTool: string;
    selection: { type: string; id: string } | null;
    drawPlane: 'XZ' | 'XY' | 'YZ';
    gridSnap: number;
    activeProfileId: string | null;
    showGrid: boolean;
    language: string;
  };

  /**
   * Get current constraint state snapshot
   */
  constraints: () => {
    snapEnabled: boolean;
    gridSnapEnabled: boolean;
    gridSize: number;
    showConstraints: boolean;
    showDimensions: boolean;
  };
}

// ============================================
// Action Types
// ============================================

/**
 * Store actions for manipulating state
 */
export interface TestBridgeActions {
  // Node operations
  addNode: (position: Vector3) => string;
  deleteNode: (id: string) => void;
  moveNode: (id: string, position: Vector3) => void;

  // Edge operations
  addEdge: (fromId: string, toId: string, profileId?: string) => string | null;
  deleteEdge: (id: string) => void;

  // Project operations
  loadProject: (json: string) => void;
  clearProject: () => void;
  undo: () => void;
  redo: () => void;

  // UI operations
  setTool: (tool: string) => void;
  setSelection: (type: 'node' | 'edge' | 'connector' | null, id?: string) => void;
  clearSelection: () => void;
  setDrawPlane: (plane: 'XZ' | 'XY' | 'YZ') => void;
  setGridSnap: (snap: number) => void;
  setActiveProfile: (id: string) => void;
  setModule: (module: 'builder' | 'assembly' | 'preview') => void;
}

// ============================================
// Viewport Interaction Types
// ============================================

/**
 * Click options for 3D interactions
 */
export interface Click3DOptions {
  button?: 'left' | 'right' | 'middle';
  shiftKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
}

/**
 * Drag options for 3D interactions
 */
export interface Drag3DOptions {
  /** Number of interpolation steps (default: 10) */
  steps?: number;
  /** Duration of drag in ms (default: 200) */
  duration?: number;
  /** Button to use (default: left) */
  button?: 'left' | 'right' | 'middle';
}

/**
 * Raycast result from viewport
 */
export interface RaycastResult {
  type: 'node' | 'edge' | 'connector' | 'ground' | 'panel' | null;
  id?: string;
  point?: Vector3;
  distance?: number;
}

/**
 * 3D viewport interactions
 */
export interface TestBridgeViewport {
  /**
   * Simulate click at world position
   * Projects 3D point to screen and dispatches pointer events
   */
  click3D: (worldPos: Vector3, options?: Click3DOptions) => Promise<void>;

  /**
   * Simulate drag from one world position to another
   * @param from Starting world position
   * @param to Ending world position
   * @param options Drag configuration
   */
  drag3D: (from: Vector3, to: Vector3, options?: Drag3DOptions) => Promise<void>;

  /**
   * Drag a specific node to a new position
   * @param nodeId Node ID to drag
   * @param to Target world position
   */
  dragNode: (nodeId: string, to: Vector3, options?: Drag3DOptions) => Promise<void>;

  /**
   * Get canvas as base64 PNG image
   * @returns Base64 encoded PNG or null if canvas not available
   */
  getSnapshot: () => string | null;

  /**
   * Perform raycast at screen coordinates
   * @param screenX Screen X coordinate
   * @param screenY Screen Y coordinate
   * @returns Raycast result with hit info
   */
  raycast: (screenX: number, screenY: number) => RaycastResult;

  /**
   * Set camera to predefined view
   * @param view View preset
   */
  setView: (view: 'top' | 'front' | 'right' | 'left' | 'back' | 'iso') => void;

  /**
   * Set camera position and target directly
   * @param position Camera position in world coordinates
   * @param target Look-at target (default: origin)
   */
  setCameraPosition: (position: Vector3, target?: Vector3) => void;

  /**
   * Get current camera position
   */
  getCameraPosition: () => { position: Vector3; target: Vector3 };

  /**
   * Zoom camera to fit all objects or specific bounds
   * @param padding Padding factor (default: 1.2)
   */
  zoomToFit: (padding?: number) => void;

  /**
   * Get canvas element for direct manipulation
   */
  getCanvas: () => HTMLCanvasElement | null;
}

// ============================================
// Synchronization Types
// ============================================

/**
 * Synchronization utilities for test timing
 */
export interface TestBridgeWait {
  /**
   * Wait for next animation frame
   */
  forRender: () => Promise<void>;

  /**
   * Wait until no pending state updates
   * @param timeout Max wait time in ms (default: 5000)
   */
  forIdle: (timeout?: number) => Promise<void>;

  /**
   * Wait for condition to be true
   * @param predicate Function that returns true when condition is met
   * @param timeout Max wait time in ms (default: 5000)
   */
  forCondition: (predicate: () => boolean, timeout?: number) => Promise<void>;

  /**
   * Wait for specific node to exist
   * @param nodeId Node ID to wait for
   * @param timeout Max wait time in ms (default: 5000)
   */
  forNode: (nodeId: string, timeout?: number) => Promise<void>;

  /**
   * Wait for animation to complete
   * @param duration Animation duration in ms
   */
  forAnimation: (duration: number) => Promise<void>;
}

// ============================================
// Debug Types
// ============================================

/**
 * Performance metrics
 */
export interface PerformanceMetrics {
  fps: number;
  renderTime: number;
  nodeCount: number;
  edgeCount: number;
  triangleCount: number;
}

/**
 * Debug utilities
 */
export interface TestBridgeDebug {
  /**
   * Highlight element in viewport
   * @param type Element type
   * @param id Element ID
   * @param duration Highlight duration in ms (default: 2000)
   */
  highlight: (type: 'node' | 'edge' | 'connector', id: string, duration?: number) => void;

  /**
   * Log message to test output
   * @param message Log message
   * @param data Optional data to log
   */
  log: (message: string, data?: unknown) => void;

  /**
   * Get performance metrics
   */
  getPerformanceMetrics: () => PerformanceMetrics;

  /**
   * Enable/disable debug overlay
   */
  setDebugOverlay: (enabled: boolean) => void;

  /**
   * Take multiple snapshots for comparison
   * @param count Number of snapshots
   * @param interval Interval between snapshots in ms
   */
  captureSequence: (count: number, interval: number) => Promise<string[]>;
}

// ============================================
// Main Bridge Interface
// ============================================

/**
 * Complete Test Bridge interface
 * Available at window.__NODEPRINT_TEST__ in dev mode
 */
export interface TestBridge {
  /** Version of the test bridge */
  version: string;

  /** Read-only state access */
  state: TestBridgeState;

  /** Store actions */
  actions: TestBridgeActions;

  /** 3D viewport interactions */
  viewport: TestBridgeViewport;

  /** Synchronization utilities */
  wait: TestBridgeWait;

  /** Debug utilities */
  debug: TestBridgeDebug;

  /** Check if bridge is ready */
  isReady: () => boolean;

  /** Get bridge initialization time */
  getInitTime: () => number;
}

// ============================================
// Global Declaration
// ============================================

declare global {
  interface Window {
    __NODEPRINT_TEST__?: TestBridge;
  }
}

export {};

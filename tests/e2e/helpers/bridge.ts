/**
 * Test Bridge Helper
 *
 * Playwright helper for interacting with NodePrint via TestBridge API.
 * Provides type-safe wrappers around window.__NODEPRINT_TEST__ methods.
 */

import { Page, expect } from '@playwright/test';

/**
 * Vector3 type for positions
 */
type Vector3 = [number, number, number];

/**
 * Node data from project store
 */
interface NodeData {
  id: string;
  position: Vector3;
  connectorId?: string;
  layer?: string;
}

/**
 * Edge data from project store
 */
interface EdgeData {
  id: string;
  fromNode: string;
  toNode: string;
  profileId: string;
}

/**
 * Test Bridge Client
 * Provides async methods for interacting with NodePrint via Playwright
 */
export interface TestBridgeClient {
  // ==========================================
  // State Access
  // ==========================================

  /** Get full project state snapshot */
  getProjectState: () => Promise<{
    nodes: Record<string, NodeData>;
    edges: Record<string, EdgeData>;
    arcEdges: Record<string, unknown>;
    connectors: Record<string, unknown>;
    profiles: Record<string, unknown>;
  }>;

  /** Get full UI state snapshot */
  getUIState: () => Promise<{
    activeModule: string;
    activeTool: string;
    selection: { type: string; id: string } | null;
    drawPlane: string;
    gridSnap: number;
    activeProfileId: string;
    language: string;
  }>;

  /** Get number of nodes in project */
  getNodeCount: () => Promise<number>;

  /** Get number of edges in project */
  getEdgeCount: () => Promise<number>;

  /** Get specific node by ID */
  getNode: (id: string) => Promise<NodeData | undefined>;

  /** Get specific edge by ID */
  getEdge: (id: string) => Promise<EdgeData | undefined>;

  /** Get all node IDs */
  getNodeIds: () => Promise<string[]>;

  /** Get all edge IDs */
  getEdgeIds: () => Promise<string[]>;

  // ==========================================
  // Actions
  // ==========================================

  /** Add a node at position, returns node ID */
  addNode: (position: Vector3) => Promise<string>;

  /** Delete a node by ID */
  deleteNode: (id: string) => Promise<void>;

  /** Move a node to new position */
  moveNode: (id: string, position: Vector3) => Promise<void>;

  /** Add an edge between two nodes, returns edge ID */
  addEdge: (fromId: string, toId: string, profileId?: string) => Promise<string>;

  /** Delete an edge by ID */
  deleteEdge: (id: string) => Promise<void>;

  /** Set active tool */
  setTool: (tool: string) => Promise<void>;

  /** Select a node */
  selectNode: (id: string) => Promise<void>;

  /** Select an edge */
  selectEdge: (id: string) => Promise<void>;

  /** Clear current selection */
  clearSelection: () => Promise<void>;

  /** Set draw plane */
  setDrawPlane: (plane: 'XZ' | 'XY' | 'YZ') => Promise<void>;

  /** Set grid snap value */
  setGridSnap: (snap: number) => Promise<void>;

  /** Load project from JSON object */
  loadProject: (data: object) => Promise<void>;

  /** Clear current project */
  clearProject: () => Promise<void>;

  /** Undo last action */
  undo: () => Promise<void>;

  /** Redo last undone action */
  redo: () => Promise<void>;

  // ==========================================
  // Viewport Interactions
  // ==========================================

  /** Click at 3D world position */
  click3D: (position: Vector3, options?: {
    button?: 'left' | 'right' | 'middle';
    shiftKey?: boolean;
    ctrlKey?: boolean;
  }) => Promise<void>;

  /** Drag from one 3D position to another */
  drag3D: (from: Vector3, to: Vector3, options?: {
    steps?: number;
    duration?: number;
  }) => Promise<void>;

  /** Drag a specific node to new position */
  dragNode: (nodeId: string, to: Vector3) => Promise<void>;

  /** Set camera view preset */
  setView: (view: 'top' | 'front' | 'right' | 'iso') => Promise<void>;

  /** Get canvas snapshot as base64 PNG */
  getSnapshot: () => Promise<string>;

  // ==========================================
  // Synchronization
  // ==========================================

  /** Wait for next render frame */
  waitForRender: () => Promise<void>;

  /** Wait for idle state (no pending updates) */
  waitForIdle: (timeout?: number) => Promise<void>;

  /** Wait for specific node to exist */
  waitForNode: (nodeId: string, timeout?: number) => Promise<void>;

  /** Wait for specific edge to exist */
  waitForEdge: (edgeId: string, timeout?: number) => Promise<void>;

  // ==========================================
  // Debug
  // ==========================================

  /** Check if bridge is ready */
  isReady: () => Promise<boolean>;

  /** Highlight an element for debugging */
  highlight: (type: 'node' | 'edge', id: string) => Promise<void>;

  /** Log message via bridge */
  log: (message: string, data?: unknown) => Promise<void>;
}

/**
 * Get TestBridge client for a page
 * Waits for bridge to be available before returning
 */
export async function getBridge(page: Page): Promise<TestBridgeClient> {
  // Wait for bridge to be initialized
  await page.waitForFunction(
    () => window.__NODEPRINT_TEST__ !== undefined,
    { timeout: 30000 }
  );

  // Wait for viewport to be registered
  await page.waitForFunction(
    () => window.__NODEPRINT_TEST__?.isReady() === true,
    { timeout: 30000 }
  );

  return {
    // State Access
    getProjectState: () => page.evaluate(() => window.__NODEPRINT_TEST__!.state.project()),

    getUIState: () => page.evaluate(() => window.__NODEPRINT_TEST__!.state.ui()),

    getNodeCount: () => page.evaluate(
      () => Object.keys(window.__NODEPRINT_TEST__!.state.project().nodes).length
    ),

    getEdgeCount: () => page.evaluate(
      () => Object.keys(window.__NODEPRINT_TEST__!.state.project().edges).length
    ),

    getNode: (id) => page.evaluate(
      (nodeId) => window.__NODEPRINT_TEST__!.state.project().nodes[nodeId],
      id
    ),

    getEdge: (id) => page.evaluate(
      (edgeId) => window.__NODEPRINT_TEST__!.state.project().edges[edgeId],
      id
    ),

    getNodeIds: () => page.evaluate(
      () => Object.keys(window.__NODEPRINT_TEST__!.state.project().nodes)
    ),

    getEdgeIds: () => page.evaluate(
      () => Object.keys(window.__NODEPRINT_TEST__!.state.project().edges)
    ),

    // Actions
    addNode: (position) => page.evaluate(
      (pos) => window.__NODEPRINT_TEST__!.actions.addNode(pos as [number, number, number]),
      position
    ),

    deleteNode: (id) => page.evaluate(
      (nodeId) => window.__NODEPRINT_TEST__!.actions.deleteNode(nodeId),
      id
    ),

    moveNode: (id, position) => page.evaluate(
      ([nodeId, pos]) => window.__NODEPRINT_TEST__!.actions.moveNode(nodeId, pos as [number, number, number]),
      [id, position] as const
    ),

    addEdge: (fromId, toId, profileId) => page.evaluate(
      ([from, to, profile]) => window.__NODEPRINT_TEST__!.actions.addEdge(from, to, profile),
      [fromId, toId, profileId] as const
    ),

    deleteEdge: (id) => page.evaluate(
      (edgeId) => window.__NODEPRINT_TEST__!.actions.deleteEdge(edgeId),
      id
    ),

    setTool: (tool) => page.evaluate(
      (t) => window.__NODEPRINT_TEST__!.actions.setTool(t),
      tool
    ),

    selectNode: (id) => page.evaluate(
      (nodeId) => window.__NODEPRINT_TEST__!.actions.setSelection('node', nodeId),
      id
    ),

    selectEdge: (id) => page.evaluate(
      (edgeId) => window.__NODEPRINT_TEST__!.actions.setSelection('edge', edgeId),
      id
    ),

    clearSelection: () => page.evaluate(
      () => window.__NODEPRINT_TEST__!.actions.clearSelection()
    ),

    setDrawPlane: (plane) => page.evaluate(
      (p) => window.__NODEPRINT_TEST__!.actions.setDrawPlane(p as 'XZ' | 'XY' | 'YZ'),
      plane
    ),

    setGridSnap: (snap) => page.evaluate(
      (s) => window.__NODEPRINT_TEST__!.actions.setGridSnap(s),
      snap
    ),

    loadProject: (data) => page.evaluate(
      (json) => window.__NODEPRINT_TEST__!.actions.loadProject(JSON.stringify(json)),
      data
    ),

    clearProject: () => page.evaluate(
      () => window.__NODEPRINT_TEST__!.actions.clearProject()
    ),

    undo: () => page.evaluate(
      () => window.__NODEPRINT_TEST__!.actions.undo()
    ),

    redo: () => page.evaluate(
      () => window.__NODEPRINT_TEST__!.actions.redo()
    ),

    // Viewport
    click3D: (position, options) => page.evaluate(
      ([pos, opts]) => window.__NODEPRINT_TEST__!.viewport.click3D(
        pos as [number, number, number],
        opts as any
      ),
      [position, options] as const
    ),

    drag3D: (from, to, options) => page.evaluate(
      ([f, t, opts]) => window.__NODEPRINT_TEST__!.viewport.drag3D(
        f as [number, number, number],
        t as [number, number, number],
        opts as any
      ),
      [from, to, options] as const
    ),

    dragNode: (nodeId, to) => page.evaluate(
      ([id, pos]) => window.__NODEPRINT_TEST__!.viewport.dragNode(
        id,
        pos as [number, number, number]
      ),
      [nodeId, to] as const
    ),

    setView: (view) => page.evaluate(
      (v) => window.__NODEPRINT_TEST__!.viewport.setView(v as any),
      view
    ),

    getSnapshot: () => page.evaluate(
      () => window.__NODEPRINT_TEST__!.viewport.getSnapshot() || ''
    ),

    // Synchronization
    waitForRender: () => page.evaluate(
      () => window.__NODEPRINT_TEST__!.wait.forRender()
    ),

    waitForIdle: (timeout) => page.evaluate(
      (t) => window.__NODEPRINT_TEST__!.wait.forIdle(t),
      timeout
    ),

    waitForNode: (nodeId, timeout) => page.evaluate(
      ([id, t]) => window.__NODEPRINT_TEST__!.wait.forNode(id, t),
      [nodeId, timeout] as const
    ),

    waitForEdge: (edgeId, timeout) => page.evaluate(
      ([id, t]) => window.__NODEPRINT_TEST__!.wait.forCondition(
        () => !!window.__NODEPRINT_TEST__!.state.project().edges[id],
        t
      ),
      [edgeId, timeout] as const
    ),

    // Debug
    isReady: () => page.evaluate(
      () => window.__NODEPRINT_TEST__!.isReady()
    ),

    highlight: (type, id) => page.evaluate(
      ([t, i]) => window.__NODEPRINT_TEST__!.debug.highlight(t as any, i),
      [type, id] as const
    ),

    log: (message, data) => page.evaluate(
      ([msg, d]) => window.__NODEPRINT_TEST__!.debug.log(msg, d),
      [message, data] as const
    ),
  };
}

// ==========================================
// Custom Assertions
// ==========================================

/**
 * Assert that project has exactly N nodes
 */
export async function expectNodeCount(bridge: TestBridgeClient, expected: number) {
  const actual = await bridge.getNodeCount();
  expect(actual, `Expected ${expected} nodes, got ${actual}`).toBe(expected);
}

/**
 * Assert that project has exactly N edges
 */
export async function expectEdgeCount(bridge: TestBridgeClient, expected: number) {
  const actual = await bridge.getEdgeCount();
  expect(actual, `Expected ${expected} edges, got ${actual}`).toBe(expected);
}

/**
 * Assert that a node exists
 */
export async function expectNodeExists(bridge: TestBridgeClient, nodeId: string) {
  const node = await bridge.getNode(nodeId);
  expect(node, `Node ${nodeId} should exist`).toBeDefined();
}

/**
 * Assert that a node does not exist
 */
export async function expectNodeNotExists(bridge: TestBridgeClient, nodeId: string) {
  const node = await bridge.getNode(nodeId);
  expect(node, `Node ${nodeId} should not exist`).toBeUndefined();
}

/**
 * Assert that an edge exists
 */
export async function expectEdgeExists(bridge: TestBridgeClient, edgeId: string) {
  const edge = await bridge.getEdge(edgeId);
  expect(edge, `Edge ${edgeId} should exist`).toBeDefined();
}

/**
 * Assert that a node is at specific position (within tolerance)
 */
export async function expectNodePosition(
  bridge: TestBridgeClient,
  nodeId: string,
  expectedPosition: Vector3,
  tolerance = 1
) {
  const node = await bridge.getNode(nodeId);
  expect(node, `Node ${nodeId} should exist`).toBeDefined();

  const [x, y, z] = node!.position;
  const [ex, ey, ez] = expectedPosition;

  expect(
    Math.abs(x - ex),
    `Node X: expected ${ex}, got ${x}`
  ).toBeLessThanOrEqual(tolerance);

  expect(
    Math.abs(y - ey),
    `Node Y: expected ${ey}, got ${y}`
  ).toBeLessThanOrEqual(tolerance);

  expect(
    Math.abs(z - ez),
    `Node Z: expected ${ez}, got ${z}`
  ).toBeLessThanOrEqual(tolerance);
}

/**
 * Assert that active tool matches expected
 */
export async function expectActiveTool(bridge: TestBridgeClient, expected: string) {
  const state = await bridge.getUIState();
  expect(state.activeTool, `Expected tool ${expected}, got ${state.activeTool}`).toBe(expected);
}

/**
 * Assert that draw plane matches expected
 */
export async function expectDrawPlane(bridge: TestBridgeClient, expected: string) {
  const state = await bridge.getUIState();
  expect(state.drawPlane, `Expected plane ${expected}, got ${state.drawPlane}`).toBe(expected);
}

/**
 * Assert that selection matches expected
 */
export async function expectSelection(
  bridge: TestBridgeClient,
  type: 'node' | 'edge' | null,
  id?: string
) {
  const state = await bridge.getUIState();

  if (type === null) {
    expect(state.selection, 'Expected no selection').toBeNull();
  } else {
    expect(state.selection, 'Expected selection to exist').not.toBeNull();
    expect(state.selection?.type, `Expected selection type ${type}`).toBe(type);
    if (id) {
      expect(state.selection?.id, `Expected selection id ${id}`).toBe(id);
    }
  }
}

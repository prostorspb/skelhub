/**
 * Test Bridge - Implementation
 *
 * Provides external access to NodePrint state and actions for automated testing.
 * Initialize with initTestBridge() at app startup.
 *
 * @module testBridge.impl
 */

import * as THREE from 'three';
import type {
  TestBridge,
  TestBridgeState,
  TestBridgeActions,
  TestBridgeViewport,
  TestBridgeWait,
  TestBridgeDebug,
  Click3DOptions,
  RaycastResult,
  PerformanceMetrics,
} from './testBridge';
import type { Vector3 } from '../types';
import { useProjectStore } from '../stores/projectStore';
import { useUIStore } from '../stores/uiStore';
import { useConstraintStore } from '../stores/constraintStore';

// ============================================
// Viewport Registration
// ============================================

let canvasElement: HTMLCanvasElement | null = null;
let _threeRenderer: THREE.WebGLRenderer | null = null;
let threeCamera: THREE.Camera | null = null;
let threeScene: THREE.Scene | null = null;
let orbitControls: any = null;
let initTime: number = 0;

/**
 * Register viewport components from inside Canvas
 * Called by ViewportBridge component
 */
export function registerViewport(
  canvas: HTMLCanvasElement,
  renderer: THREE.WebGLRenderer,
  camera: THREE.Camera,
  scene: THREE.Scene,
  controls?: any
) {
  canvasElement = canvas;
  _threeRenderer = renderer;
  threeCamera = camera;
  threeScene = scene;
  orbitControls = controls;

  if (import.meta.env.DEV) {
    console.log('[TestBridge] Viewport registered');
  }
}

/**
 * Unregister viewport (cleanup)
 */
export function unregisterViewport() {
  canvasElement = null;
  _threeRenderer = null;
  threeCamera = null;
  threeScene = null;
  orbitControls = null;
}

// ============================================
// Store Access
// ============================================

function getProjectStore() {
  return useProjectStore;
}

function getUIStore() {
  return useUIStore;
}

function getConstraintStore() {
  return useConstraintStore;
}

// ============================================
// State Implementation
// ============================================

function createStateAccess(): TestBridgeState {
  return {
    project: () => {
      const store = getProjectStore();
      const state = store.getState();
      return {
        nodes: state.nodes,
        edges: state.edges,
        arcEdges: state.arcEdges,
        connectors: state.connectors,
        panels: state.panels,
        constraints: state.constraints,
        profiles: state.profiles,
        connectorConfig: state.connectorConfig,
      };
    },

    ui: () => {
      const store = getUIStore();
      const state = store.getState();
      return {
        activeModule: state.activeModule,
        activeTool: state.activeTool,
        selection: state.selection,
        drawPlane: state.drawPlane,
        gridSnap: state.gridSnap,
        activeProfileId: state.activeProfileId,
        showGrid: state.showGrid,
        language: state.language,
      };
    },

    constraints: () => {
      const store = getConstraintStore();
      const state = store.getState();
      return {
        snapEnabled: state.snapEnabled,
        gridSnapEnabled: state.gridSnapEnabled,
        gridSize: state.gridSize,
        showConstraints: state.showConstraints,
        showDimensions: state.showDimensions,
      };
    },
  };
}

// ============================================
// Actions Implementation
// ============================================

function createActions(): TestBridgeActions {
  return {
    addNode: (position: Vector3) => {
      const store = getProjectStore();
      return store.getState().addNode(position);
    },

    deleteNode: (id: string) => {
      const store = getProjectStore();
      const uiStore = getUIStore();
      // Clear selection if this node is selected
      const selection = uiStore.getState().selection;
      if (selection?.type === 'node' && selection?.id === id) {
        uiStore.getState().clearSelection();
      }
      store.getState().deleteNode(id);
    },

    moveNode: (id: string, position: Vector3) => {
      const store = getProjectStore();
      store.getState().moveNode(id, position);
    },

    addEdge: (fromId: string, toId: string, profileId?: string) => {
      const store = getProjectStore();
      const uiStore = getUIStore();
      const pid = profileId || uiStore.getState().activeProfileId || 'skewer_4';
      return store.getState().addEdge(fromId, toId, pid);
    },

    deleteEdge: (id: string) => {
      const store = getProjectStore();
      const uiStore = getUIStore();
      // Clear selection if this edge is selected
      const selection = uiStore.getState().selection;
      if (selection?.type === 'edge' && selection?.id === id) {
        uiStore.getState().clearSelection();
      }
      store.getState().deleteEdge(id);
    },

    loadProject: (json: string) => {
      const store = getProjectStore();
      const data = JSON.parse(json);
      // Use importProjectState which sets nodes/edges directly
      store.getState().importProjectState(data);
    },

    clearProject: () => {
      const store = getProjectStore();
      store.getState().clearProject();
    },

    undo: () => {
      const store = getProjectStore();
      // zundo temporal store
      const temporalStore = (store as any).temporal;
      if (temporalStore?.getState?.().undo) {
        temporalStore.getState().undo();
      }
    },

    redo: () => {
      const store = getProjectStore();
      // zundo temporal store
      const temporalStore = (store as any).temporal;
      if (temporalStore?.getState?.().redo) {
        temporalStore.getState().redo();
      }
    },

    setTool: (tool: string) => {
      const store = getUIStore();
      store.getState().setTool(tool as any);
    },

    setSelection: (type, id) => {
      const store = getUIStore();
      if (type && id) {
        store.getState().setSelection({ type, id });
      } else {
        store.getState().clearSelection();
      }
    },

    clearSelection: () => {
      const store = getUIStore();
      store.getState().clearSelection();
    },

    setDrawPlane: (plane) => {
      const store = getUIStore();
      store.getState().setDrawPlane(plane);
    },

    setGridSnap: (snap: number) => {
      const store = getUIStore();
      store.getState().setGridSnap(snap);
    },

    setActiveProfile: (id: string) => {
      const store = getUIStore();
      store.getState().setActiveProfileId(id);
    },

    setModule: (module) => {
      const store = getUIStore();
      store.getState().setActiveModule(module);
    },
  };
}

// ============================================
// Viewport Implementation
// ============================================

function createViewport(): TestBridgeViewport {
  const raycaster = new THREE.Raycaster();

  /**
   * Project 3D world position to 2D screen coordinates
   */
  function worldToScreen(worldPos: Vector3): { x: number; y: number } | null {
    if (!canvasElement || !threeCamera) return null;

    const vec = new THREE.Vector3(...worldPos);
    vec.project(threeCamera);

    const rect = canvasElement.getBoundingClientRect();
    const x = (vec.x + 1) / 2 * rect.width + rect.left;
    const y = (-vec.y + 1) / 2 * rect.height + rect.top;

    return { x, y };
  }

  /**
   * Dispatch pointer event at screen position
   */
  function dispatchPointerEvent(
    type: string,
    screenX: number,
    screenY: number,
    options: Click3DOptions = {}
  ) {
    if (!canvasElement) return;

    const eventInit: PointerEventInit = {
      bubbles: true,
      cancelable: true,
      clientX: screenX,
      clientY: screenY,
      button: options.button === 'right' ? 2 : options.button === 'middle' ? 1 : 0,
      buttons: options.button === 'right' ? 2 : options.button === 'middle' ? 4 : 1,
      shiftKey: options.shiftKey || false,
      ctrlKey: options.ctrlKey || false,
      altKey: options.altKey || false,
      pointerId: 1,
      pointerType: 'mouse',
      isPrimary: true,
    };

    canvasElement.dispatchEvent(new PointerEvent(type, eventInit));
  }

  return {
    click3D: async (worldPos, options = {}) => {
      const screen = worldToScreen(worldPos);
      if (!screen) {
        throw new Error('Viewport not registered or position invalid');
      }

      // Pointer down
      dispatchPointerEvent('pointerdown', screen.x, screen.y, options);
      await new Promise(r => setTimeout(r, 16));

      // Pointer up
      dispatchPointerEvent('pointerup', screen.x, screen.y, options);

      // Click event
      if (!canvasElement) return;
      const clickInit: MouseEventInit = {
        bubbles: true,
        cancelable: true,
        clientX: screen.x,
        clientY: screen.y,
        button: options.button === 'right' ? 2 : options.button === 'middle' ? 1 : 0,
        shiftKey: options.shiftKey || false,
        ctrlKey: options.ctrlKey || false,
        altKey: options.altKey || false,
      };
      canvasElement.dispatchEvent(new MouseEvent('click', clickInit));

      // Wait for React to process
      await new Promise(r => requestAnimationFrame(r));
    },

    drag3D: async (from, to, options = {}) => {
      const { steps = 10, duration = 200 } = options;

      const fromScreen = worldToScreen(from);
      const toScreen = worldToScreen(to);

      if (!fromScreen || !toScreen) {
        throw new Error('Viewport not registered or positions invalid');
      }

      // Pointer down at start
      dispatchPointerEvent('pointerdown', fromScreen.x, fromScreen.y, {
        button: options.button || 'left',
      });

      // Interpolate movement
      const stepDelay = duration / steps;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const x = fromScreen.x + (toScreen.x - fromScreen.x) * t;
        const y = fromScreen.y + (toScreen.y - fromScreen.y) * t;

        dispatchPointerEvent('pointermove', x, y, {
          button: options.button || 'left',
        });

        await new Promise(r => setTimeout(r, stepDelay));
      }

      // Pointer up at end
      dispatchPointerEvent('pointerup', toScreen.x, toScreen.y, {
        button: options.button || 'left',
      });

      // Wait for React to process
      await new Promise(r => requestAnimationFrame(r));
    },

    dragNode: async (nodeId, to, _options = {}) => {
      const store = getProjectStore();
      const node = store.getState().nodes[nodeId];

      if (!node) {
        throw new Error(`Node ${nodeId} not found`);
      }

      // Select the node first
      const uiStore = getUIStore();
      uiStore.getState().setSelection({ type: 'node', id: nodeId });
      await new Promise(r => requestAnimationFrame(r));

      // Move the node directly (what drag ultimately does)
      // This is more reliable than simulating pointer events
      store.getState().moveNode(nodeId, to);
      await new Promise(r => requestAnimationFrame(r));
    },

    getSnapshot: () => {
      if (!canvasElement) return null;

      try {
        return canvasElement.toDataURL('image/png');
      } catch (e) {
        console.error('[TestBridge] Failed to get snapshot:', e);
        return null;
      }
    },

    raycast: (screenX, screenY): RaycastResult => {
      if (!canvasElement || !threeCamera || !threeScene) {
        return { type: null };
      }

      const rect = canvasElement.getBoundingClientRect();
      const x = ((screenX - rect.left) / rect.width) * 2 - 1;
      const y = -((screenY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(new THREE.Vector2(x, y), threeCamera);
      const intersects = raycaster.intersectObjects(threeScene.children, true);

      for (const hit of intersects) {
        const userData = hit.object.userData;

        if (userData?.nodeId) {
          return {
            type: 'node',
            id: userData.nodeId,
            point: hit.point.toArray() as Vector3,
            distance: hit.distance,
          };
        }

        if (userData?.edgeId) {
          return {
            type: 'edge',
            id: userData.edgeId,
            point: hit.point.toArray() as Vector3,
            distance: hit.distance,
          };
        }

        if (userData?.connectorId) {
          return {
            type: 'connector',
            id: userData.connectorId,
            point: hit.point.toArray() as Vector3,
            distance: hit.distance,
          };
        }

        if (userData?.panelId) {
          return {
            type: 'panel',
            id: userData.panelId,
            point: hit.point.toArray() as Vector3,
            distance: hit.distance,
          };
        }
      }

      // Check for ground plane hit
      const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const intersection = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(groundPlane, intersection)) {
        return {
          type: 'ground',
          point: intersection.toArray() as Vector3,
        };
      }

      return { type: null };
    },

    setView: (view) => {
      const store = getUIStore();
      store.getState().requestView(view as any);
    },

    setCameraPosition: (position, target) => {
      if (!threeCamera || !orbitControls) return;

      threeCamera.position.set(...position);
      if (target) {
        orbitControls.target.set(...target);
      }
      orbitControls.update();
    },

    getCameraPosition: () => {
      if (!threeCamera || !orbitControls) {
        return { position: [0, 0, 0], target: [0, 0, 0] };
      }

      return {
        position: threeCamera.position.toArray() as Vector3,
        target: orbitControls.target.toArray() as Vector3,
      };
    },

    zoomToFit: (padding = 1.2) => {
      if (!threeCamera || !orbitControls || !threeScene) return;

      const box = new THREE.Box3().setFromObject(threeScene);
      if (box.isEmpty()) return;

      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z) * padding;

      orbitControls.target.copy(center);
      threeCamera.position.copy(center);
      threeCamera.position.z += maxDim;
      orbitControls.update();
    },

    getCanvas: () => canvasElement,
  };
}

// ============================================
// Wait Implementation
// ============================================

function createWait(): TestBridgeWait {
  return {
    forRender: () => new Promise<void>(r => requestAnimationFrame(() => r())),

    forIdle: (timeout = 5000) => {
      return new Promise((resolve, reject) => {
        const startTime = Date.now();
        let lastState = '';
        let stableCount = 0;

        const check = () => {
          if (Date.now() - startTime > timeout) {
            reject(new Error('Timeout waiting for idle'));
            return;
          }

          // Get current state hash
          const store = getProjectStore();
          const state = store.getState();
          const currentState = JSON.stringify({
            nodes: Object.keys(state.nodes).length,
            edges: Object.keys(state.edges).length,
          });

          if (currentState === lastState) {
            stableCount++;
            if (stableCount >= 3) {
              resolve();
              return;
            }
          } else {
            stableCount = 0;
            lastState = currentState;
          }

          requestAnimationFrame(check);
        };

        requestAnimationFrame(check);
      });
    },

    forCondition: (predicate, timeout = 5000) => {
      return new Promise((resolve, reject) => {
        const startTime = Date.now();

        const check = () => {
          if (predicate()) {
            resolve();
            return;
          }

          if (Date.now() - startTime > timeout) {
            reject(new Error('Condition timeout'));
            return;
          }

          requestAnimationFrame(check);
        };

        check();
      });
    },

    forNode: (nodeId, timeout = 5000) => {
      return createWait().forCondition(() => {
        const store = getProjectStore();
        return !!store.getState().nodes[nodeId];
      }, timeout);
    },

    forAnimation: (duration) => {
      return new Promise(r => setTimeout(r, duration));
    },
  };
}

// ============================================
// Debug Implementation
// ============================================

function createDebug(): TestBridgeDebug {
  return {
    highlight: (type, id, duration = 2000) => {
      const store = getUIStore();

      if (type === 'node') {
        store.getState().setHighlightedNodes([id]);
        setTimeout(() => {
          store.getState().setHighlightedNodes([]);
        }, duration);
      }
      // Edge and connector highlighting could be added similarly
    },

    log: (message, data) => {
      console.log(`[TestBridge] ${message}`, data !== undefined ? data : '');
    },

    getPerformanceMetrics: (): PerformanceMetrics => {
      const store = getProjectStore();
      const state = store.getState();

      // Estimate triangle count based on geometry
      const nodeCount = Object.keys(state.nodes).length;
      const edgeCount = Object.keys(state.edges).length;

      // Rough estimates: node sphere ~500 tris, edge cylinder ~100 tris
      const triangleCount = nodeCount * 500 + edgeCount * 100;

      return {
        fps: 60, // TODO: Actual FPS measurement
        renderTime: 16, // TODO: Actual render time
        nodeCount,
        edgeCount,
        triangleCount,
      };
    },

    setDebugOverlay: (enabled) => {
      // Could toggle a debug overlay component
      if (import.meta.env.DEV) {
        console.log(`[TestBridge] Debug overlay: ${enabled}`);
      }
    },

    captureSequence: async (count, interval) => {
      const snapshots: string[] = [];
      const viewport = createViewport();

      for (let i = 0; i < count; i++) {
        const snapshot = viewport.getSnapshot();
        if (snapshot) {
          snapshots.push(snapshot);
        }
        if (i < count - 1) {
          await new Promise(r => setTimeout(r, interval));
        }
      }

      return snapshots;
    },
  };
}

// ============================================
// Bridge Factory
// ============================================

function createTestBridge(): TestBridge & { getStore?: () => typeof useProjectStore } {
  return {
    version: '1.0.0',
    state: createStateAccess(),
    actions: createActions(),
    viewport: createViewport(),
    wait: createWait(),
    debug: createDebug(),

    isReady: () => {
      return canvasElement !== null && threeCamera !== null && _threeRenderer !== null;
    },

    getInitTime: () => initTime,

    // Expose store for E2E tests (import/export testing)
    getStore: () => useProjectStore,
  };
}

// ============================================
// Initialization
// ============================================

/**
 * Initialize Test Bridge
 * Call this at app startup (e.g., in App.tsx)
 *
 * Bridge is only initialized in dev mode or when VITE_ENABLE_TEST_BRIDGE is set
 */
export function initTestBridge(): void {
  const shouldInit =
    import.meta.env.DEV ||
    import.meta.env.VITE_ENABLE_TEST_BRIDGE === 'true';

  if (!shouldInit) {
    return;
  }

  if (window.__NODEPRINT_TEST__) {
    console.warn('[TestBridge] Already initialized');
    return;
  }

  initTime = Date.now();
  window.__NODEPRINT_TEST__ = createTestBridge();

  console.log(
    '%c[TestBridge] Initialized. Access via window.__NODEPRINT_TEST__',
    'color: #22c55e; font-weight: bold'
  );
}

/**
 * Cleanup Test Bridge
 */
export function destroyTestBridge(): void {
  if (window.__NODEPRINT_TEST__) {
    delete window.__NODEPRINT_TEST__;
    unregisterViewport();
    console.log('[TestBridge] Destroyed');
  }
}

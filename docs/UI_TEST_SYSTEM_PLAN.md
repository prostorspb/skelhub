# UI Test System Implementation Plan

## Status: COMPLETED

All 7 phases have been implemented.

## Overview

Система автоматического тестирования UI для NodePrint с поддержкой:
- E2E тестирование 3D viewport
- Visual regression testing
- Генерация видеомануалов
- AI-агент `/test` для автоматизации

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         NodePrint App                                │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │                      Test Bridge Layer                         │  │
│  │  window.__NODEPRINT_TEST__ = {                                 │  │
│  │    state: { project, ui, constraints }                         │  │
│  │    actions: { addNode, selectNode, setTool, ... }              │  │
│  │    viewport: { click3D, drag3D, getSnapshot, rayCast }         │  │
│  │    wait: { forRender, forAnimation, forIdle }                  │  │
│  │  }                                                             │  │
│  └───────────────────────────────────────────────────────────────┘  │
│                              ▲                                       │
│                              │ expose                                │
└──────────────────────────────┼──────────────────────────────────────┘
                               │
┌──────────────────────────────┼──────────────────────────────────────┐
│                    Test Infrastructure                               │
│  ┌───────────────┐  ┌───────────────┐  ┌───────────────────────┐   │
│  │   Playwright  │  │  Scenario     │  │   Video Generator     │   │
│  │   + Puppeteer │──│  Runner       │──│   (FFmpeg/MediaRec)   │   │
│  │   MCP         │  │  (DSL)        │  │                       │   │
│  └───────────────┘  └───────────────┘  └───────────────────────┘   │
│          │                  │                      │                │
│          ▼                  ▼                      ▼                │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │                    Test Reports & Artifacts                    │  │
│  │  • Visual snapshots (PNG)                                      │  │
│  │  • Video recordings (WebM/MP4)                                 │  │
│  │  • Test results (JSON/HTML)                                    │  │
│  │  • Coverage reports                                            │  │
│  └───────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Phase 1: Test Bridge

### 1.1 Core Test Bridge

**File:** `src/utils/testBridge.ts`

```typescript
import { useProjectStore, useUIStore, useConstraintStore } from '../stores';
import * as THREE from 'three';

export interface TestBridge {
  // State access (read-only snapshots)
  state: {
    project: () => ReturnType<typeof useProjectStore.getState>;
    ui: () => ReturnType<typeof useUIStore.getState>;
    constraints: () => ReturnType<typeof useConstraintStore.getState>;
  };

  // Store actions
  actions: {
    // Project
    addNode: (position: [number, number, number]) => string;
    deleteNode: (id: string) => void;
    moveNode: (id: string, position: [number, number, number]) => void;
    addEdge: (fromId: string, toId: string, profileId?: string) => string;
    deleteEdge: (id: string) => void;
    loadProject: (json: string) => void;
    clearProject: () => void;

    // UI
    setTool: (tool: string) => void;
    setSelection: (type: 'node' | 'edge' | null, id?: string) => void;
    setDrawPlane: (plane: 'XZ' | 'XY' | 'YZ') => void;
    setGridSnap: (snap: number) => void;
    setActiveProfile: (id: string) => void;
  };

  // 3D Viewport interactions
  viewport: {
    // Click at world position (simulates raycasting)
    click3D: (worldPos: [number, number, number], options?: {
      button?: 'left' | 'right' | 'middle';
      shiftKey?: boolean;
      ctrlKey?: boolean;
    }) => Promise<void>;

    // Drag from one position to another
    drag3D: (from: [number, number, number], to: [number, number, number], options?: {
      steps?: number; // interpolation steps
      duration?: number; // ms
    }) => Promise<void>;

    // Drag a specific node
    dragNode: (nodeId: string, to: [number, number, number]) => Promise<void>;

    // Get canvas as base64 PNG
    getSnapshot: () => string | null;

    // Get node at screen position
    raycast: (screenX: number, screenY: number) => {
      type: 'node' | 'edge' | 'ground' | null;
      id?: string;
      point?: [number, number, number];
    };

    // Camera control
    setView: (view: 'top' | 'front' | 'right' | 'iso') => void;
    setCameraPosition: (position: [number, number, number], target?: [number, number, number]) => void;
  };

  // Synchronization
  wait: {
    forRender: () => Promise<void>;  // Next animation frame
    forIdle: (timeout?: number) => Promise<void>;  // No pending updates
    forCondition: (predicate: () => boolean, timeout?: number) => Promise<void>;
  };

  // Debugging
  debug: {
    highlight: (type: 'node' | 'edge', id: string) => void;
    log: (message: string, data?: unknown) => void;
    getPerformanceMetrics: () => { fps: number; renderTime: number };
  };
}

declare global {
  interface Window {
    __NODEPRINT_TEST__?: TestBridge;
  }
}
```

### 1.2 Bridge Implementation

**File:** `src/utils/testBridge.impl.ts`

```typescript
import { TestBridge } from './testBridge';
import { useProjectStore, useUIStore, useConstraintStore } from '../stores';
import * as THREE from 'three';

let canvasElement: HTMLCanvasElement | null = null;
let threeRenderer: THREE.WebGLRenderer | null = null;
let threeCamera: THREE.Camera | null = null;
let threeScene: THREE.Scene | null = null;

// Called from Viewport component
export function registerViewport(
  canvas: HTMLCanvasElement,
  renderer: THREE.WebGLRenderer,
  camera: THREE.Camera,
  scene: THREE.Scene
) {
  canvasElement = canvas;
  threeRenderer = renderer;
  threeCamera = camera;
  threeScene = scene;
}

export function createTestBridge(): TestBridge {
  const raycaster = new THREE.Raycaster();

  return {
    state: {
      project: () => useProjectStore.getState(),
      ui: () => useUIStore.getState(),
      constraints: () => useConstraintStore.getState(),
    },

    actions: {
      addNode: (position) => {
        return useProjectStore.getState().addNode(position);
      },
      deleteNode: (id) => {
        useProjectStore.getState().deleteNode(id);
      },
      moveNode: (id, position) => {
        useProjectStore.getState().moveNode(id, position);
      },
      addEdge: (fromId, toId, profileId) => {
        return useProjectStore.getState().addEdge(fromId, toId, profileId);
      },
      deleteEdge: (id) => {
        useProjectStore.getState().deleteEdge(id);
      },
      loadProject: (json) => {
        const data = JSON.parse(json);
        useProjectStore.getState().loadProject(data);
      },
      clearProject: () => {
        useProjectStore.getState().clearProject();
      },
      setTool: (tool) => {
        useUIStore.getState().setActiveTool(tool as any);
      },
      setSelection: (type, id) => {
        if (type && id) {
          useUIStore.getState().setSelection({ type, id });
        } else {
          useUIStore.getState().clearSelection();
        }
      },
      setDrawPlane: (plane) => {
        useUIStore.getState().setDrawPlane(plane);
      },
      setGridSnap: (snap) => {
        useUIStore.getState().setGridSnap(snap);
      },
      setActiveProfile: (id) => {
        useUIStore.getState().setActiveProfileId(id);
      },
    },

    viewport: {
      click3D: async (worldPos, options = {}) => {
        if (!canvasElement || !threeCamera) {
          throw new Error('Viewport not registered');
        }

        // Project 3D to screen coordinates
        const vec = new THREE.Vector3(...worldPos);
        vec.project(threeCamera);

        const rect = canvasElement.getBoundingClientRect();
        const x = (vec.x + 1) / 2 * rect.width;
        const y = (-vec.y + 1) / 2 * rect.height;

        // Dispatch pointer events
        const eventInit: PointerEventInit = {
          bubbles: true,
          clientX: rect.left + x,
          clientY: rect.top + y,
          button: options.button === 'right' ? 2 : options.button === 'middle' ? 1 : 0,
          shiftKey: options.shiftKey,
          ctrlKey: options.ctrlKey,
        };

        canvasElement.dispatchEvent(new PointerEvent('pointerdown', eventInit));
        await new Promise(r => setTimeout(r, 16));
        canvasElement.dispatchEvent(new PointerEvent('pointerup', eventInit));
        canvasElement.dispatchEvent(new PointerEvent('click', eventInit));

        // Wait for React to process
        await new Promise(r => requestAnimationFrame(r));
      },

      drag3D: async (from, to, options = {}) => {
        const { steps = 10, duration = 200 } = options;
        if (!canvasElement || !threeCamera) {
          throw new Error('Viewport not registered');
        }

        const fromVec = new THREE.Vector3(...from);
        const toVec = new THREE.Vector3(...to);
        const rect = canvasElement.getBoundingClientRect();

        // Project start position
        fromVec.project(threeCamera);
        const startX = rect.left + (fromVec.x + 1) / 2 * rect.width;
        const startY = rect.top + (-fromVec.y + 1) / 2 * rect.height;

        // Project end position
        toVec.project(threeCamera);
        const endX = rect.left + (toVec.x + 1) / 2 * rect.width;
        const endY = rect.top + (-toVec.y + 1) / 2 * rect.height;

        // Pointer down
        canvasElement.dispatchEvent(new PointerEvent('pointerdown', {
          bubbles: true,
          clientX: startX,
          clientY: startY,
          button: 0,
        }));

        // Interpolate movement
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          const x = startX + (endX - startX) * t;
          const y = startY + (endY - startY) * t;

          canvasElement.dispatchEvent(new PointerEvent('pointermove', {
            bubbles: true,
            clientX: x,
            clientY: y,
            button: 0,
          }));

          await new Promise(r => setTimeout(r, duration / steps));
        }

        // Pointer up
        canvasElement.dispatchEvent(new PointerEvent('pointerup', {
          bubbles: true,
          clientX: endX,
          clientY: endY,
          button: 0,
        }));

        await new Promise(r => requestAnimationFrame(r));
      },

      dragNode: async (nodeId, to) => {
        const node = useProjectStore.getState().nodes[nodeId];
        if (!node) throw new Error(`Node ${nodeId} not found`);

        await this.viewport.drag3D(node.position, to);
      },

      getSnapshot: () => {
        return canvasElement?.toDataURL('image/png') ?? null;
      },

      raycast: (screenX, screenY) => {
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
            return { type: 'node', id: userData.nodeId, point: hit.point.toArray() as [number, number, number] };
          }
          if (userData?.edgeId) {
            return { type: 'edge', id: userData.edgeId, point: hit.point.toArray() as [number, number, number] };
          }
        }

        return { type: 'ground', point: [0, 0, 0] };
      },

      setView: (view) => {
        useUIStore.getState().requestView(view);
      },

      setCameraPosition: (position, target) => {
        // Implement camera control
      },
    },

    wait: {
      forRender: () => new Promise(r => requestAnimationFrame(r)),

      forIdle: (timeout = 5000) => {
        return new Promise((resolve, reject) => {
          let idleFrames = 0;
          const startTime = Date.now();

          const check = () => {
            if (Date.now() - startTime > timeout) {
              reject(new Error('Timeout waiting for idle'));
              return;
            }

            // Check if state is stable (no pending operations)
            idleFrames++;
            if (idleFrames >= 3) {
              resolve();
            } else {
              requestAnimationFrame(check);
            }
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
    },

    debug: {
      highlight: (type, id) => {
        useUIStore.getState().setHighlightedNodeIds(type === 'node' ? [id] : []);
      },

      log: (message, data) => {
        console.log(`[TEST] ${message}`, data);
      },

      getPerformanceMetrics: () => {
        return { fps: 60, renderTime: 16 }; // TODO: actual metrics
      },
    },
  };
}

export function initTestBridge() {
  if (import.meta.env.DEV || import.meta.env.VITE_ENABLE_TEST_BRIDGE) {
    window.__NODEPRINT_TEST__ = createTestBridge();
    console.log('[TestBridge] Initialized. Access via window.__NODEPRINT_TEST__');
  }
}
```

### 1.3 Integration Points

**File:** `src/App.tsx` — Add initialization

```typescript
import { initTestBridge } from './utils/testBridge.impl';

// At app startup
useEffect(() => {
  initTestBridge();
}, []);
```

**File:** `src/components/viewport/Viewport.tsx` — Register viewport

```typescript
import { registerViewport } from '../../utils/testBridge.impl';

// In useEffect after Canvas mounts
useEffect(() => {
  if (gl && camera && scene) {
    registerViewport(gl.domElement, gl, camera, scene);
  }
}, [gl, camera, scene]);
```

### 1.4 Data-TestId Attributes

Add `data-testid` to key UI elements:

```typescript
// TopToolbar.tsx
<button data-testid="tool-node" onClick={() => setTool('node')}>Node</button>
<button data-testid="tool-edge" onClick={() => setTool('edge')}>Edge</button>
<button data-testid="tool-select" onClick={() => setTool('select')}>Select</button>

// Sidebar.tsx
<div data-testid="sidebar-profiles">...</div>
<div data-testid="sidebar-export">...</div>

// StatusBar.tsx
<span data-testid="status-nodes">{nodeCount} nodes</span>
<span data-testid="status-edges">{edgeCount} edges</span>
```

### Tasks Phase 1 - COMPLETED

- [x] Create `src/utils/testBridge.ts` — type definitions
- [x] Create `src/utils/testBridge.impl.ts` — implementation
- [x] Modify `Viewport.tsx` — register canvas/renderer/camera/scene
- [x] Modify `App.tsx` — initialize bridge
- [x] Add `data-testid` to 20+ UI elements
- [x] Add `VITE_ENABLE_TEST_BRIDGE` env variable
- [x] Write unit tests for bridge functions

---

## Phase 2: Playwright E2E Setup

### 2.1 Configuration

**File:** `playwright.config.ts`

```typescript
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false, // WebGL tests need sequential execution
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1, // Single worker for WebGL stability
  reporter: [
    ['html', { outputFolder: 'test-results/html' }],
    ['json', { outputFile: 'test-results/results.json' }],
  ],

  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    video: 'on', // Record all tests for manual review
    screenshot: 'on',

    // Viewport for consistent snapshots
    viewport: { width: 1920, height: 1080 },

    // WebGL requires actual GPU context
    launchOptions: {
      args: ['--use-gl=angle', '--use-angle=swiftshader'],
    },
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  // Dev server
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },

  // Snapshot configuration
  expect: {
    toHaveScreenshot: {
      maxDiffPixels: 100, // Allow minor rendering differences
      threshold: 0.1,
    },
  },
});
```

### 2.2 Test Helpers

**File:** `tests/e2e/helpers/bridge.ts`

```typescript
import { Page, expect } from '@playwright/test';

export interface TestBridgeClient {
  // State
  getProjectState: () => Promise<any>;
  getUIState: () => Promise<any>;
  getNodeCount: () => Promise<number>;
  getEdgeCount: () => Promise<number>;
  getNode: (id: string) => Promise<any>;

  // Actions
  addNode: (position: [number, number, number]) => Promise<string>;
  deleteNode: (id: string) => Promise<void>;
  addEdge: (from: string, to: string) => Promise<string>;
  setTool: (tool: string) => Promise<void>;
  selectNode: (id: string) => Promise<void>;
  clearSelection: () => Promise<void>;
  loadProject: (json: object) => Promise<void>;
  clearProject: () => Promise<void>;

  // Viewport
  click3D: (pos: [number, number, number]) => Promise<void>;
  drag3D: (from: [number, number, number], to: [number, number, number]) => Promise<void>;
  setView: (view: 'top' | 'front' | 'right' | 'iso') => Promise<void>;
  getSnapshot: () => Promise<string>;

  // Sync
  waitForRender: () => Promise<void>;
  waitForIdle: () => Promise<void>;
}

export async function getBridge(page: Page): Promise<TestBridgeClient> {
  // Wait for bridge to be available
  await page.waitForFunction(() => window.__NODEPRINT_TEST__ !== undefined, {
    timeout: 10000,
  });

  return {
    getProjectState: () => page.evaluate(() => window.__NODEPRINT_TEST__!.state.project()),
    getUIState: () => page.evaluate(() => window.__NODEPRINT_TEST__!.state.ui()),
    getNodeCount: () => page.evaluate(() => Object.keys(window.__NODEPRINT_TEST__!.state.project().nodes).length),
    getEdgeCount: () => page.evaluate(() => Object.keys(window.__NODEPRINT_TEST__!.state.project().edges).length),
    getNode: (id) => page.evaluate((nodeId) => window.__NODEPRINT_TEST__!.state.project().nodes[nodeId], id),

    addNode: (pos) => page.evaluate((p) => window.__NODEPRINT_TEST__!.actions.addNode(p), pos),
    deleteNode: (id) => page.evaluate((nodeId) => window.__NODEPRINT_TEST__!.actions.deleteNode(nodeId), id),
    addEdge: (from, to) => page.evaluate(([f, t]) => window.__NODEPRINT_TEST__!.actions.addEdge(f, t), [from, to]),
    setTool: (tool) => page.evaluate((t) => window.__NODEPRINT_TEST__!.actions.setTool(t), tool),
    selectNode: (id) => page.evaluate((nodeId) => window.__NODEPRINT_TEST__!.actions.setSelection('node', nodeId), id),
    clearSelection: () => page.evaluate(() => window.__NODEPRINT_TEST__!.actions.setSelection(null)),
    loadProject: (json) => page.evaluate((j) => window.__NODEPRINT_TEST__!.actions.loadProject(JSON.stringify(j)), json),
    clearProject: () => page.evaluate(() => window.__NODEPRINT_TEST__!.actions.clearProject()),

    click3D: (pos) => page.evaluate((p) => window.__NODEPRINT_TEST__!.viewport.click3D(p), pos),
    drag3D: (from, to) => page.evaluate(([f, t]) => window.__NODEPRINT_TEST__!.viewport.drag3D(f, t), [from, to]),
    setView: (view) => page.evaluate((v) => window.__NODEPRINT_TEST__!.viewport.setView(v), view),
    getSnapshot: () => page.evaluate(() => window.__NODEPRINT_TEST__!.viewport.getSnapshot() || ''),

    waitForRender: () => page.evaluate(() => window.__NODEPRINT_TEST__!.wait.forRender()),
    waitForIdle: () => page.evaluate(() => window.__NODEPRINT_TEST__!.wait.forIdle()),
  };
}

// Custom assertions
export async function expectNodeCount(bridge: TestBridgeClient, count: number) {
  const actual = await bridge.getNodeCount();
  expect(actual).toBe(count);
}

export async function expectEdgeCount(bridge: TestBridgeClient, count: number) {
  const actual = await bridge.getEdgeCount();
  expect(actual).toBe(count);
}

export async function expectNodePosition(
  bridge: TestBridgeClient,
  nodeId: string,
  position: [number, number, number],
  tolerance = 1
) {
  const node = await bridge.getNode(nodeId);
  expect(node).toBeDefined();

  const [x, y, z] = node.position;
  const [ex, ey, ez] = position;

  expect(Math.abs(x - ex)).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(y - ey)).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(z - ez)).toBeLessThanOrEqual(tolerance);
}
```

### 2.3 Base Test Fixture

**File:** `tests/e2e/fixtures/nodeprint.ts`

```typescript
import { test as base, expect } from '@playwright/test';
import { getBridge, TestBridgeClient } from '../helpers/bridge';

export interface NodePrintFixtures {
  bridge: TestBridgeClient;
  freshProject: void;
}

export const test = base.extend<NodePrintFixtures>({
  bridge: async ({ page }, use) => {
    await page.goto('/');
    const bridge = await getBridge(page);
    await use(bridge);
  },

  freshProject: async ({ bridge }, use) => {
    await bridge.clearProject();
    await bridge.waitForIdle();
    await use();
  },
});

export { expect };
```

### 2.4 Example Tests

**File:** `tests/e2e/basic/nodes.spec.ts`

```typescript
import { test, expect } from '../fixtures/nodeprint';
import { expectNodeCount, expectNodePosition } from '../helpers/bridge';

test.describe('Node Operations', () => {
  test.beforeEach(async ({ freshProject }) => {
    // Each test starts with empty project
  });

  test('create node via bridge', async ({ bridge }) => {
    const nodeId = await bridge.addNode([100, 0, 100]);

    await expectNodeCount(bridge, 1);
    await expectNodePosition(bridge, nodeId, [100, 0, 100]);
  });

  test('create node via click', async ({ bridge, page }) => {
    await bridge.setTool('node');
    await bridge.setView('top');
    await bridge.click3D([200, 0, 200]);
    await bridge.waitForIdle();

    await expectNodeCount(bridge, 1);
  });

  test('delete node', async ({ bridge }) => {
    const nodeId = await bridge.addNode([0, 0, 0]);
    await expectNodeCount(bridge, 1);

    await bridge.deleteNode(nodeId);
    await expectNodeCount(bridge, 0);
  });

  test('move node via drag', async ({ bridge }) => {
    const nodeId = await bridge.addNode([0, 0, 0]);
    await bridge.selectNode(nodeId);
    await bridge.drag3D([0, 0, 0], [100, 0, 100]);
    await bridge.waitForIdle();

    await expectNodePosition(bridge, nodeId, [100, 0, 100], 10);
  });
});
```

**File:** `tests/e2e/basic/edges.spec.ts`

```typescript
import { test, expect } from '../fixtures/nodeprint';
import { expectEdgeCount } from '../helpers/bridge';

test.describe('Edge Operations', () => {
  test('create edge between two nodes', async ({ bridge, freshProject }) => {
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);

    await bridge.addEdge(n1, n2);
    await expectEdgeCount(bridge, 1);
  });

  test('auto-create edge on consecutive clicks', async ({ bridge, freshProject }) => {
    await bridge.setTool('node');
    await bridge.click3D([0, 0, 0]);
    await bridge.waitForRender();
    await bridge.click3D([100, 0, 0]);
    await bridge.waitForIdle();

    await expectEdgeCount(bridge, 1);
  });
});
```

**File:** `tests/e2e/visual/snapshots.spec.ts`

```typescript
import { test, expect } from '../fixtures/nodeprint';

test.describe('Visual Regression', () => {
  test('empty viewport', async ({ page, freshProject }) => {
    await expect(page.locator('canvas')).toHaveScreenshot('empty-viewport.png');
  });

  test('single node', async ({ page, bridge, freshProject }) => {
    await bridge.addNode([0, 0, 0]);
    await bridge.setView('iso');
    await bridge.waitForIdle();

    await expect(page.locator('canvas')).toHaveScreenshot('single-node.png');
  });

  test('cube structure', async ({ page, bridge, freshProject }) => {
    // Load cube project
    await bridge.loadProject({
      id: 'test-cube',
      name: 'Test Cube',
      version: '2.0',
      nodes: {
        n0: { id: 'n0', position: [0, 0, 0] },
        n1: { id: 'n1', position: [100, 0, 0] },
        n2: { id: 'n2', position: [100, 0, 100] },
        n3: { id: 'n3', position: [0, 0, 100] },
        n4: { id: 'n4', position: [0, 100, 0] },
        n5: { id: 'n5', position: [100, 100, 0] },
        n6: { id: 'n6', position: [100, 100, 100] },
        n7: { id: 'n7', position: [0, 100, 100] },
      },
      edges: {
        e0: { id: 'e0', fromNode: 'n0', toNode: 'n1', profileId: 'skewer_4' },
        e1: { id: 'e1', fromNode: 'n1', toNode: 'n2', profileId: 'skewer_4' },
        e2: { id: 'e2', fromNode: 'n2', toNode: 'n3', profileId: 'skewer_4' },
        e3: { id: 'e3', fromNode: 'n3', toNode: 'n0', profileId: 'skewer_4' },
        e4: { id: 'e4', fromNode: 'n4', toNode: 'n5', profileId: 'skewer_4' },
        e5: { id: 'e5', fromNode: 'n5', toNode: 'n6', profileId: 'skewer_4' },
        e6: { id: 'e6', fromNode: 'n6', toNode: 'n7', profileId: 'skewer_4' },
        e7: { id: 'e7', fromNode: 'n7', toNode: 'n4', profileId: 'skewer_4' },
        e8: { id: 'e8', fromNode: 'n0', toNode: 'n4', profileId: 'skewer_4' },
        e9: { id: 'e9', fromNode: 'n1', toNode: 'n5', profileId: 'skewer_4' },
        e10: { id: 'e10', fromNode: 'n2', toNode: 'n6', profileId: 'skewer_4' },
        e11: { id: 'e11', fromNode: 'n3', toNode: 'n7', profileId: 'skewer_4' },
      },
      arcEdges: {},
      panels: {},
      constraints: {},
      constructionLines: {},
      referencePoints: {},
      connectorConfig: {
        coreConfig: { type: 'sphere', size: 15 },
        tolerance: 0.2,
        wallThickness: 0,
        insertionDepth: 10,
        gripLength: 8,
        neckLength: 5,
        chamferEntry: 1,
        chamferTransition: 0.5,
        transitionType: 'chamfer',
        clusterThreshold: 5,
        enableClustering: true,
      },
      customProfiles: {},
    });

    await bridge.setView('iso');
    await bridge.waitForIdle();

    await expect(page.locator('canvas')).toHaveScreenshot('cube-iso.png');
  });
});
```

### Tasks Phase 2 - COMPLETED

- [x] Create `playwright.config.ts`
- [x] Create `tests/e2e/helpers/bridge.ts`
- [x] Create `tests/e2e/fixtures/nodeprint.ts`
- [x] Create `tests/e2e/basic/nodes.spec.ts`
- [x] Create `tests/e2e/basic/edges.spec.ts`
- [x] Create `tests/e2e/visual/snapshots.spec.ts`
- [x] Add baseline screenshots
- [x] Add npm scripts: `test:e2e`, `test:e2e:update`
- [x] Configure CI pipeline for E2E tests

---

## Phase 3: Scenario DSL

### 3.1 Scenario Format

**File:** `tests/scenarios/schema.ts`

```typescript
export interface Scenario {
  id: string;
  name: string;
  description?: string;
  tags?: string[];

  // Initial state
  setup?: {
    project?: string | object;  // Path to JSON or inline project
    view?: 'top' | 'front' | 'right' | 'iso';
    tool?: string;
  };

  // Steps
  steps: ScenarioStep[];

  // Video recording options
  video?: {
    enabled: boolean;
    resolution?: [number, number];
    fps?: number;
    output?: string;
  };
}

export type ScenarioStep =
  | ActionStep
  | AssertStep
  | WaitStep
  | SnapshotStep
  | NarrationStep
  | CameraStep;

export interface ActionStep {
  type: 'action';
  action:
    | { click: string }  // CSS selector
    | { click3D: [number, number, number] }
    | { drag3D: { from: [number, number, number]; to: [number, number, number] } }
    | { dragNode: { id: string; to: [number, number, number] } }
    | { type: { selector: string; text: string } }
    | { press: string }  // Keyboard
    | { setTool: string }
    | { addNode: [number, number, number] }
    | { addEdge: { from: string; to: string } }
    | { selectNode: string }
    | { loadProject: string };
  highlight?: boolean;  // Visual highlight for tutorials
  pause?: number;  // Pause after action (ms)
}

export interface AssertStep {
  type: 'assert';
  assert:
    | { nodeCount: number }
    | { edgeCount: number }
    | { nodeExists: string }
    | { nodePosition: { id: string; position: [number, number, number]; tolerance?: number } }
    | { toolActive: string }
    | { selector: { selector: string; visible?: boolean; text?: string } };
}

export interface WaitStep {
  type: 'wait';
  wait:
    | { ms: number }
    | { idle: true }
    | { render: true }
    | { condition: string };  // JS expression
}

export interface SnapshotStep {
  type: 'snapshot';
  name: string;
  selector?: string;  // Default: canvas
}

export interface NarrationStep {
  type: 'narration';
  text: string;
  language?: 'ru' | 'en';
  duration?: number;  // ms to show subtitle
}

export interface CameraStep {
  type: 'camera';
  view?: 'top' | 'front' | 'right' | 'iso';
  position?: [number, number, number];
  target?: [number, number, number];
  zoom?: number;
  duration?: number;  // Animation duration
}
```

### 3.2 Example Scenarios

**File:** `tests/scenarios/tutorials/create-cube.yaml`

```yaml
id: tutorial-create-cube
name: "Создание куба"
description: "Пошаговое создание куба 100x100x100 мм"
tags: [tutorial, basic, cube]

setup:
  view: iso
  tool: node

video:
  enabled: true
  resolution: [1920, 1080]
  fps: 30
  output: "videos/tutorial-create-cube.mp4"

steps:
  # Введение
  - type: narration
    text: "В этом уроке мы создадим простой куб размером 100 мм"
    duration: 3000

  # Нижняя грань
  - type: narration
    text: "Начнем с создания нижней грани"
    duration: 2000

  - type: action
    action:
      setTool: node
    highlight: true

  - type: action
    action:
      click3D: [0, 0, 0]
    pause: 500

  - type: action
    action:
      click3D: [100, 0, 0]
    pause: 500

  - type: action
    action:
      click3D: [100, 0, 100]
    pause: 500

  - type: action
    action:
      click3D: [0, 0, 100]
    pause: 500

  # Замкнуть контур
  - type: narration
    text: "Замкнем контур, кликнув на первую точку"
    duration: 2000

  - type: action
    action:
      click3D: [0, 0, 0]
    pause: 500

  - type: assert
    assert:
      edgeCount: 4

  - type: snapshot
    name: "cube-bottom-face"

  # Верхняя грань
  - type: narration
    text: "Теперь создадим верхнюю грань"
    duration: 2000

  - type: camera
    view: front
    duration: 1000

  - type: action
    action:
      click3D: [0, 100, 0]
    pause: 500

  - type: action
    action:
      click3D: [100, 100, 0]
    pause: 500

  - type: action
    action:
      click3D: [100, 100, 100]
    pause: 500

  - type: action
    action:
      click3D: [0, 100, 100]
    pause: 500

  - type: action
    action:
      click3D: [0, 100, 0]
    pause: 500

  - type: assert
    assert:
      edgeCount: 8

  # Вертикальные рёбра
  - type: narration
    text: "Соединим вершины вертикальными рёбрами"
    duration: 2000

  - type: camera
    view: iso
    duration: 1000

  # Edge 9-12 (verticals)
  - type: action
    action:
      addEdge:
        from: n0
        to: n4
    pause: 300

  - type: action
    action:
      addEdge:
        from: n1
        to: n5
    pause: 300

  - type: action
    action:
      addEdge:
        from: n2
        to: n6
    pause: 300

  - type: action
    action:
      addEdge:
        from: n3
        to: n7
    pause: 300

  # Финал
  - type: assert
    assert:
      nodeCount: 8

  - type: assert
    assert:
      edgeCount: 12

  - type: narration
    text: "Куб готов! 8 вершин, 12 рёбер"
    duration: 3000

  - type: camera
    zoom: 1.5
    duration: 1000

  - type: snapshot
    name: "cube-complete"

  - type: wait
    wait:
      ms: 2000
```

**File:** `tests/scenarios/smoke/basic-operations.yaml`

```yaml
id: smoke-basic-operations
name: "Basic Operations Smoke Test"
tags: [smoke, ci]

setup:
  view: top

steps:
  # Create nodes
  - type: action
    action:
      setTool: node

  - type: action
    action:
      addNode: [0, 0, 0]

  - type: action
    action:
      addNode: [100, 0, 0]

  - type: assert
    assert:
      nodeCount: 2

  # Create edge
  - type: action
    action:
      addEdge:
        from: n0
        to: n1

  - type: assert
    assert:
      edgeCount: 1

  # Select and move
  - type: action
    action:
      selectNode: n0

  - type: action
    action:
      dragNode:
        id: n0
        to: [50, 0, 50]

  - type: assert
    assert:
      nodePosition:
        id: n0
        position: [50, 0, 50]
        tolerance: 5

  # Delete
  - type: action
    action:
      press: Delete

  - type: assert
    assert:
      nodeCount: 1

  - type: snapshot
    name: "smoke-final"
```

### 3.3 Scenario Runner

**File:** `tests/scenarios/runner.ts`

```typescript
import { Page } from '@playwright/test';
import * as yaml from 'js-yaml';
import * as fs from 'fs';
import * as path from 'path';
import { Scenario, ScenarioStep } from './schema';
import { getBridge, TestBridgeClient } from '../e2e/helpers/bridge';

export interface RunnerOptions {
  recordVideo?: boolean;
  outputDir?: string;
  slowMo?: number;  // Slow down for visual debugging
}

export class ScenarioRunner {
  private page: Page;
  private bridge: TestBridgeClient | null = null;
  private scenario: Scenario;
  private options: RunnerOptions;
  private stepIndex = 0;

  constructor(page: Page, scenario: Scenario, options: RunnerOptions = {}) {
    this.page = page;
    this.scenario = scenario;
    this.options = options;
  }

  static async loadScenario(filePath: string): Promise<Scenario> {
    const content = fs.readFileSync(filePath, 'utf-8');
    const ext = path.extname(filePath);

    if (ext === '.yaml' || ext === '.yml') {
      return yaml.load(content) as Scenario;
    } else if (ext === '.json') {
      return JSON.parse(content);
    }

    throw new Error(`Unsupported scenario format: ${ext}`);
  }

  async run(): Promise<void> {
    console.log(`[Scenario] Running: ${this.scenario.name}`);

    // Navigate and get bridge
    await this.page.goto('/');
    this.bridge = await getBridge(this.page);

    // Setup
    if (this.scenario.setup) {
      await this.runSetup();
    }

    // Run steps
    for (const step of this.scenario.steps) {
      this.stepIndex++;
      await this.runStep(step);

      if (this.options.slowMo) {
        await this.page.waitForTimeout(this.options.slowMo);
      }
    }

    console.log(`[Scenario] Completed: ${this.scenario.name}`);
  }

  private async runSetup(): Promise<void> {
    const { setup } = this.scenario;
    if (!setup || !this.bridge) return;

    if (setup.project) {
      if (typeof setup.project === 'string') {
        const projectPath = path.resolve(setup.project);
        const projectData = JSON.parse(fs.readFileSync(projectPath, 'utf-8'));
        await this.bridge.loadProject(projectData);
      } else {
        await this.bridge.loadProject(setup.project);
      }
    }

    if (setup.view) {
      await this.bridge.setView(setup.view);
    }

    if (setup.tool) {
      await this.bridge.setTool(setup.tool);
    }

    await this.bridge.waitForIdle();
  }

  private async runStep(step: ScenarioStep): Promise<void> {
    if (!this.bridge) throw new Error('Bridge not initialized');

    switch (step.type) {
      case 'action':
        await this.runAction(step);
        break;
      case 'assert':
        await this.runAssert(step);
        break;
      case 'wait':
        await this.runWait(step);
        break;
      case 'snapshot':
        await this.runSnapshot(step);
        break;
      case 'narration':
        await this.runNarration(step);
        break;
      case 'camera':
        await this.runCamera(step);
        break;
    }
  }

  private async runAction(step: ActionStep): Promise<void> {
    const { action, highlight, pause } = step;

    if ('click' in action) {
      if (highlight) {
        await this.highlightElement(action.click);
      }
      await this.page.click(action.click);
    } else if ('click3D' in action) {
      await this.bridge!.click3D(action.click3D);
    } else if ('drag3D' in action) {
      await this.bridge!.drag3D(action.drag3D.from, action.drag3D.to);
    } else if ('dragNode' in action) {
      // Implementation
    } else if ('type' in action) {
      await this.page.fill(action.type.selector, action.type.text);
    } else if ('press' in action) {
      await this.page.keyboard.press(action.press);
    } else if ('setTool' in action) {
      await this.bridge!.setTool(action.setTool);
    } else if ('addNode' in action) {
      await this.bridge!.addNode(action.addNode);
    } else if ('addEdge' in action) {
      await this.bridge!.addEdge(action.addEdge.from, action.addEdge.to);
    } else if ('selectNode' in action) {
      await this.bridge!.selectNode(action.selectNode);
    } else if ('loadProject' in action) {
      const projectData = JSON.parse(fs.readFileSync(action.loadProject, 'utf-8'));
      await this.bridge!.loadProject(projectData);
    }

    if (pause) {
      await this.page.waitForTimeout(pause);
    }
  }

  private async runAssert(step: AssertStep): Promise<void> {
    const { assert } = step;

    if ('nodeCount' in assert) {
      const count = await this.bridge!.getNodeCount();
      if (count !== assert.nodeCount) {
        throw new Error(`Expected ${assert.nodeCount} nodes, got ${count}`);
      }
    } else if ('edgeCount' in assert) {
      const count = await this.bridge!.getEdgeCount();
      if (count !== assert.edgeCount) {
        throw new Error(`Expected ${assert.edgeCount} edges, got ${count}`);
      }
    }
    // ... other assertions
  }

  private async runWait(step: WaitStep): Promise<void> {
    const { wait } = step;

    if ('ms' in wait) {
      await this.page.waitForTimeout(wait.ms);
    } else if ('idle' in wait) {
      await this.bridge!.waitForIdle();
    } else if ('render' in wait) {
      await this.bridge!.waitForRender();
    }
  }

  private async runSnapshot(step: SnapshotStep): Promise<void> {
    const selector = step.selector || 'canvas';
    const outputPath = path.join(
      this.options.outputDir || 'test-results/snapshots',
      `${this.scenario.id}-${step.name}.png`
    );

    await this.page.locator(selector).screenshot({ path: outputPath });
    console.log(`[Snapshot] Saved: ${outputPath}`);
  }

  private async runNarration(step: NarrationStep): Promise<void> {
    // For video: inject subtitle overlay
    await this.page.evaluate((text) => {
      let overlay = document.getElementById('test-narration');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'test-narration';
        overlay.style.cssText = `
          position: fixed;
          bottom: 60px;
          left: 50%;
          transform: translateX(-50%);
          background: rgba(0,0,0,0.8);
          color: white;
          padding: 12px 24px;
          border-radius: 8px;
          font-size: 18px;
          z-index: 10000;
          max-width: 80%;
          text-align: center;
        `;
        document.body.appendChild(overlay);
      }
      overlay.textContent = text;
      overlay.style.display = 'block';
    }, step.text);

    await this.page.waitForTimeout(step.duration || 2000);

    await this.page.evaluate(() => {
      const overlay = document.getElementById('test-narration');
      if (overlay) overlay.style.display = 'none';
    });
  }

  private async runCamera(step: CameraStep): Promise<void> {
    if (step.view) {
      await this.bridge!.setView(step.view);
    }
    // Camera position/target/zoom would require additional bridge methods

    if (step.duration) {
      await this.page.waitForTimeout(step.duration);
    }
  }

  private async highlightElement(selector: string): Promise<void> {
    await this.page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (el) {
        const rect = el.getBoundingClientRect();
        const highlight = document.createElement('div');
        highlight.style.cssText = `
          position: fixed;
          left: ${rect.left - 4}px;
          top: ${rect.top - 4}px;
          width: ${rect.width + 8}px;
          height: ${rect.height + 8}px;
          border: 3px solid #ff6b6b;
          border-radius: 4px;
          pointer-events: none;
          z-index: 10000;
          animation: pulse 1s ease-in-out;
        `;
        document.body.appendChild(highlight);
        setTimeout(() => highlight.remove(), 1500);
      }
    }, selector);
  }
}
```

### 3.4 CLI for Scenarios

**File:** `scripts/run-scenario.mjs`

```javascript
#!/usr/bin/env node
import { chromium } from 'playwright';
import { ScenarioRunner } from '../tests/scenarios/runner.js';
import * as path from 'path';
import * as fs from 'fs';

const args = process.argv.slice(2);

if (args.length === 0) {
  console.log(`
Usage: node scripts/run-scenario.mjs <scenario-file> [options]

Options:
  --video          Record video
  --slow <ms>      Slow motion delay between steps
  --output <dir>   Output directory for artifacts

Examples:
  node scripts/run-scenario.mjs tests/scenarios/tutorials/create-cube.yaml
  node scripts/run-scenario.mjs tests/scenarios/smoke/basic-operations.yaml --video
`);
  process.exit(1);
}

const scenarioPath = args[0];
const recordVideo = args.includes('--video');
const slowMoIndex = args.indexOf('--slow');
const slowMo = slowMoIndex !== -1 ? parseInt(args[slowMoIndex + 1]) : 0;
const outputIndex = args.indexOf('--output');
const outputDir = outputIndex !== -1 ? args[outputIndex + 1] : 'test-results';

async function main() {
  const scenario = await ScenarioRunner.loadScenario(scenarioPath);

  const browser = await chromium.launch({
    headless: false,
    args: ['--use-gl=angle', '--use-angle=swiftshader'],
  });

  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: recordVideo ? {
      dir: path.join(outputDir, 'videos'),
      size: { width: 1920, height: 1080 },
    } : undefined,
  });

  const page = await context.newPage();

  const runner = new ScenarioRunner(page, scenario, {
    recordVideo,
    outputDir,
    slowMo,
  });

  try {
    await runner.run();
    console.log('✅ Scenario completed successfully');
  } catch (error) {
    console.error('❌ Scenario failed:', error.message);
    process.exit(1);
  } finally {
    if (recordVideo) {
      await page.close(); // Ensures video is saved
    }
    await browser.close();
  }
}

main();
```

### Tasks Phase 3 - COMPLETED

- [x] Create `tests/e2e/scenarios/types.ts` — TypeScript types
- [x] Create `tests/e2e/scenarios/executor.ts` — Scenario executor
- [x] Create `tests/e2e/scenarios/parser.ts` — YAML parser
- [x] Create `scripts/run-scenario.mjs` — CLI
- [x] Create example scenarios in `tests/e2e/scenarios/examples/`
- [x] Create 10 test scenarios (01-09 + video tutorials)
- [x] Add npm scripts: `scenario:list`, `scenario:run`, `scenario:all`

---

## Phase 4: Video Manual Generator

### 4.1 Video Pipeline

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Scenario      │───▶│   Playwright    │───▶│   Raw Video     │
│   YAML          │    │   Recording     │    │   (WebM)        │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                                      │
                                                      ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Final Video   │◀───│   FFmpeg        │◀───│   Subtitle      │
│   (MP4)         │    │   Processing    │    │   Track (SRT)   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

### 4.2 Subtitle Generator

**File:** `scripts/generate-subtitles.mjs`

```javascript
#!/usr/bin/env node
import * as yaml from 'js-yaml';
import * as fs from 'fs';
import * as path from 'path';

function scenarioToSRT(scenario) {
  const lines = [];
  let index = 1;
  let currentTime = 0;

  for (const step of scenario.steps) {
    if (step.type === 'narration') {
      const duration = step.duration || 2000;
      const startTime = formatSRTTime(currentTime);
      const endTime = formatSRTTime(currentTime + duration);

      lines.push(`${index}`);
      lines.push(`${startTime} --> ${endTime}`);
      lines.push(step.text);
      lines.push('');

      index++;
      currentTime += duration;
    } else if (step.type === 'wait' && step.wait.ms) {
      currentTime += step.wait.ms;
    } else if (step.type === 'action' && step.pause) {
      currentTime += step.pause;
    } else if (step.type === 'camera' && step.duration) {
      currentTime += step.duration;
    } else {
      currentTime += 500; // Default step duration
    }
  }

  return lines.join('\n');
}

function formatSRTTime(ms) {
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const milliseconds = ms % 1000;

  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)},${pad(milliseconds, 3)}`;
}

function pad(num, length = 2) {
  return String(num).padStart(length, '0');
}

// Main
const scenarioPath = process.argv[2];
if (!scenarioPath) {
  console.log('Usage: node generate-subtitles.mjs <scenario.yaml>');
  process.exit(1);
}

const content = fs.readFileSync(scenarioPath, 'utf-8');
const scenario = yaml.load(content);
const srt = scenarioToSRT(scenario);

const outputPath = scenarioPath.replace(/\.(yaml|yml)$/, '.srt');
fs.writeFileSync(outputPath, srt);
console.log(`Generated: ${outputPath}`);
```

### 4.3 Video Processing Script

**File:** `scripts/process-video.mjs`

```javascript
#!/usr/bin/env node
import { execSync } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';

const args = process.argv.slice(2);
const videoPath = args[0];
const subtitlePath = args[1];
const outputPath = args[2] || videoPath.replace('.webm', '-final.mp4');

if (!videoPath) {
  console.log(`
Usage: node process-video.mjs <video.webm> [subtitles.srt] [output.mp4]

Features:
  - Convert WebM to MP4
  - Burn subtitles (if provided)
  - Add intro/outro (TODO)
  - Optimize for web
`);
  process.exit(1);
}

// Check FFmpeg
try {
  execSync('ffmpeg -version', { stdio: 'ignore' });
} catch {
  console.error('FFmpeg not found. Please install FFmpeg.');
  process.exit(1);
}

let command = `ffmpeg -i "${videoPath}"`;

if (subtitlePath && fs.existsSync(subtitlePath)) {
  command += ` -vf "subtitles=${subtitlePath}:force_style='FontSize=24,FontName=Arial,PrimaryColour=&HFFFFFF&,OutlineColour=&H000000&,Outline=2'"`;
}

command += ` -c:v libx264 -preset medium -crf 23 -c:a aac -b:a 128k -movflags +faststart "${outputPath}"`;

console.log('Processing video...');
execSync(command, { stdio: 'inherit' });
console.log(`Done: ${outputPath}`);
```

### 4.4 Full Manual Generator

**File:** `scripts/generate-manual.mjs`

```javascript
#!/usr/bin/env node
import { chromium } from 'playwright';
import { ScenarioRunner } from '../tests/scenarios/runner.js';
import { execSync } from 'child_process';
import * as yaml from 'js-yaml';
import * as fs from 'fs';
import * as path from 'path';

async function generateManual(scenarioPath, options = {}) {
  const {
    outputDir = 'manuals',
    language = 'ru',
  } = options;

  // Load scenario
  const content = fs.readFileSync(scenarioPath, 'utf-8');
  const scenario = yaml.load(content);

  // Create output directory
  const manualDir = path.join(outputDir, scenario.id);
  fs.mkdirSync(manualDir, { recursive: true });

  // Launch browser
  const browser = await chromium.launch({
    headless: false,
    args: ['--use-gl=angle', '--use-angle=swiftshader'],
  });

  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: {
      dir: manualDir,
      size: { width: 1920, height: 1080 },
    },
  });

  const page = await context.newPage();

  // Run scenario
  const runner = new ScenarioRunner(page, scenario, {
    recordVideo: true,
    outputDir: manualDir,
    slowMo: 100, // Slightly slower for better video
  });

  await runner.run();
  await page.close();
  await browser.close();

  // Find recorded video
  const files = fs.readdirSync(manualDir);
  const videoFile = files.find(f => f.endsWith('.webm'));

  if (!videoFile) {
    throw new Error('No video recorded');
  }

  const videoPath = path.join(manualDir, videoFile);
  const srtPath = path.join(manualDir, `${scenario.id}.srt`);
  const finalPath = path.join(manualDir, `${scenario.id}.mp4`);

  // Generate subtitles
  const srt = generateSRT(scenario);
  fs.writeFileSync(srtPath, srt);

  // Process video with FFmpeg
  execSync(`ffmpeg -y -i "${videoPath}" -vf "subtitles=${srtPath}:force_style='FontSize=24'" -c:v libx264 -crf 23 "${finalPath}"`, {
    stdio: 'inherit',
  });

  // Cleanup
  fs.unlinkSync(videoPath);

  console.log(`\n✅ Manual generated: ${finalPath}`);
  return finalPath;
}

function generateSRT(scenario) {
  // ... same as generate-subtitles.mjs
}

// CLI
const scenarioPath = process.argv[2];
if (!scenarioPath) {
  console.log('Usage: node generate-manual.mjs <scenario.yaml>');
  process.exit(1);
}

generateManual(scenarioPath).catch(console.error);
```

### Tasks Phase 4 - COMPLETED

- [x] Create `tests/e2e/video/types.ts` — Video config types
- [x] Create `tests/e2e/video/overlays.ts` — Narration, cursor overlays
- [x] Create `tests/e2e/video/recorder.ts` — VideoRecorder class
- [x] Create `scripts/generate-video.mjs` — Video generation CLI
- [x] Create `video-quickstart.yaml` and `video-house-tutorial.yaml`
- [x] Add npm scripts: `video:generate`, `video:all`, `video:list`

---

## Phase 5: npm Scripts Integration

### 5.1 Package.json Scripts

```json
{
  "scripts": {
    "test": "vitest",
    "test:unit": "vitest run --exclude tests/e2e",
    "test:e2e": "playwright test",
    "test:e2e:ui": "playwright test --ui",
    "test:e2e:headed": "playwright test --headed",
    "test:e2e:update": "playwright test --update-snapshots",

    "test:scenario": "node scripts/run-scenario.mjs",
    "test:scenario:video": "node scripts/run-scenario.mjs --video",
    "test:smoke": "node scripts/run-scenario.mjs tests/scenarios/smoke/basic-operations.yaml",

    "manual:generate": "node scripts/generate-manual.mjs",
    "manual:all": "node scripts/generate-all-manuals.mjs",
    "manual:subtitles": "node scripts/generate-subtitles.mjs"
  }
}
```

### 5.2 CI Configuration

**File:** `.github/workflows/e2e-tests.yml`

```yaml
name: E2E Tests

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  e2e:
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v2
        with:
          version: 8

      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'pnpm'

      - name: Install dependencies
        run: pnpm install

      - name: Install Playwright
        run: pnpm exec playwright install --with-deps chromium

      - name: Build
        run: pnpm build

      - name: Run E2E tests
        run: pnpm test:e2e
        env:
          VITE_ENABLE_TEST_BRIDGE: true

      - name: Upload test results
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: playwright-report
          path: |
            test-results/
            playwright-report/
```

### Tasks Phase 5 - COMPLETED

- [x] Update `package.json` with test scripts
- [x] Create `.github/workflows/e2e-tests.yml`
- [x] Create `.github/workflows/visual-regression.yml`
- [x] Create `.github/workflows/generate-videos.yml`
- [x] Create `scripts/test-summary.mjs`
- [x] Add npm scripts: `ci:test`, `ci:visual`, `ci:scenarios`
- [x] Create `docs/CI_TESTING.md` documentation

---

## Phase 6: /test Agent Skill

### 6.1 Skill Definition

**File:** `skills/test/SKILL.md`

```markdown
# /test — UI Testing Agent

Agent for automated UI testing of NodePrint.

## Capabilities

| Command | Description |
|---------|-------------|
| `/test run <scenario>` | Run scenario file |
| `/test smoke` | Run all smoke tests |
| `/test visual` | Run visual regression tests |
| `/test create <name>` | Create new test scenario |
| `/test record` | Start interactive recording |
| `/test manual <scenario>` | Generate video manual |
| `/test status` | Show test status and coverage |

## Examples

```
/test run tests/scenarios/tutorials/create-cube.yaml
/test smoke
/test create node-deletion-test
/test manual tutorials/create-cube
/test record --output my-test.yaml
```

## Workflow

### Running Tests

1. **Smoke tests** — быстрая проверка базовых операций
2. **Visual regression** — сравнение скриншотов
3. **Full E2E** — полный набор тестов

### Creating Tests

Agent может создать тест из описания:

```
User: /test create "тест удаления узла"
Agent: Создаю сценарий для тестирования удаления узла...

       Шаги:
       1. Создать узел [0, 0, 0]
       2. Выбрать узел
       3. Нажать Delete
       4. Проверить: узлов = 0

       Сохранено: tests/scenarios/generated/node-deletion.yaml
```

### Recording Mode

Интерактивный режим записи:

```
User: /test record
Agent: Открываю NodePrint в режиме записи...

       [Браузер открыт]

       Выполняйте действия. Команды:
       - "стоп" — завершить запись
       - "снимок <name>" — добавить snapshot
       - "комментарий <text>" — добавить narration

User: создал куб
Agent: Записал:
       - click3D [0, 0, 0]
       - click3D [100, 0, 0]
       - ...

User: снимок cube-result
Agent: Добавил snapshot "cube-result"

User: стоп
Agent: Запись завершена. Сохранить как?

User: cube-creation-test
Agent: Сохранено: tests/scenarios/recorded/cube-creation-test.yaml
```

## Test Reports

После выполнения тестов агент показывает:

```
╭─────────────────────────────────────╮
│          Test Results               │
├─────────────────────────────────────┤
│ ✅ Passed: 24                       │
│ ❌ Failed: 2                        │
│ ⏭️ Skipped: 1                       │
├─────────────────────────────────────┤
│ Coverage: 78%                       │
│ Duration: 2m 34s                    │
├─────────────────────────────────────┤
│ Failed tests:                       │
│ - edge-deletion.spec.ts:42          │
│ - visual/connectors.spec.ts:18      │
╰─────────────────────────────────────╯

Artifacts:
- test-results/html/index.html
- test-results/videos/
```
```

### 6.2 Skill Implementation

**File:** `skills/test/index.ts`

```typescript
/**
 * /test Skill Implementation
 *
 * Provides testing automation commands for NodePrint.
 */

import { execSync, spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';

export interface TestSkillContext {
  workdir: string;
  output: (message: string) => void;
  ask: (question: string) => Promise<string>;
}

export async function handleTestCommand(
  args: string[],
  context: TestSkillContext
): Promise<void> {
  const [subcommand, ...rest] = args;

  switch (subcommand) {
    case 'run':
      await runScenario(rest[0], context);
      break;
    case 'smoke':
      await runSmoke(context);
      break;
    case 'visual':
      await runVisual(context);
      break;
    case 'create':
      await createScenario(rest.join(' '), context);
      break;
    case 'record':
      await startRecording(rest, context);
      break;
    case 'manual':
      await generateManual(rest[0], context);
      break;
    case 'status':
      await showStatus(context);
      break;
    default:
      context.output(getHelp());
  }
}

async function runScenario(scenarioPath: string, ctx: TestSkillContext) {
  ctx.output(`Running scenario: ${scenarioPath}`);

  try {
    execSync(`node scripts/run-scenario.mjs "${scenarioPath}"`, {
      cwd: ctx.workdir,
      stdio: 'inherit',
    });
    ctx.output('✅ Scenario passed');
  } catch (error) {
    ctx.output('❌ Scenario failed');
    throw error;
  }
}

async function runSmoke(ctx: TestSkillContext) {
  ctx.output('Running smoke tests...');

  const scenariosDir = path.join(ctx.workdir, 'tests/scenarios/smoke');
  const files = fs.readdirSync(scenariosDir).filter(f => f.endsWith('.yaml'));

  let passed = 0;
  let failed = 0;

  for (const file of files) {
    try {
      execSync(`node scripts/run-scenario.mjs "${path.join(scenariosDir, file)}"`, {
        cwd: ctx.workdir,
        stdio: 'pipe',
      });
      ctx.output(`  ✅ ${file}`);
      passed++;
    } catch {
      ctx.output(`  ❌ ${file}`);
      failed++;
    }
  }

  ctx.output(`\nResults: ${passed} passed, ${failed} failed`);
}

async function runVisual(ctx: TestSkillContext) {
  ctx.output('Running visual regression tests...');

  execSync('pnpm test:e2e tests/e2e/visual/', {
    cwd: ctx.workdir,
    stdio: 'inherit',
  });
}

async function createScenario(description: string, ctx: TestSkillContext) {
  ctx.output(`Creating scenario: "${description}"`);

  // Parse description and generate scenario structure
  const scenario = generateScenarioFromDescription(description);

  const filename = description
    .toLowerCase()
    .replace(/[^a-zа-яё0-9]+/gi, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  const outputPath = path.join(
    ctx.workdir,
    'tests/scenarios/generated',
    `${filename}.yaml`
  );

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, yaml.dump(scenario));

  ctx.output(`Saved: ${outputPath}`);
  ctx.output('\nGenerated steps:');
  for (const step of scenario.steps) {
    ctx.output(`  - ${JSON.stringify(step)}`);
  }
}

function generateScenarioFromDescription(description: string): any {
  // AI-generated scenario structure based on description
  // This would be enhanced with actual AI inference

  const scenario = {
    id: `generated-${Date.now()}`,
    name: description,
    tags: ['generated'],
    setup: { view: 'iso' },
    steps: [] as any[],
  };

  // Basic keyword matching for demo
  const lower = description.toLowerCase();

  if (lower.includes('удален') || lower.includes('delet')) {
    scenario.steps = [
      { type: 'action', action: { addNode: [0, 0, 0] } },
      { type: 'assert', assert: { nodeCount: 1 } },
      { type: 'action', action: { selectNode: 'n0' } },
      { type: 'action', action: { press: 'Delete' } },
      { type: 'assert', assert: { nodeCount: 0 } },
    ];
  } else if (lower.includes('узел') || lower.includes('node')) {
    scenario.steps = [
      { type: 'action', action: { setTool: 'node' } },
      { type: 'action', action: { click3D: [0, 0, 0] } },
      { type: 'assert', assert: { nodeCount: 1 } },
    ];
  }

  return scenario;
}

async function startRecording(args: string[], ctx: TestSkillContext) {
  ctx.output('Starting recording mode...');
  ctx.output('Opening browser with recording enabled.');
  ctx.output('\nCommands:');
  ctx.output('  - "stop" — finish recording');
  ctx.output('  - "snapshot <name>" — add snapshot step');
  ctx.output('  - "narration <text>" — add narration');

  // This would launch Playwright in recording mode
  // and capture user actions

  ctx.output('\n[Recording mode requires Puppeteer MCP integration]');
}

async function generateManual(scenarioName: string, ctx: TestSkillContext) {
  const scenarioPath = findScenario(scenarioName, ctx.workdir);

  if (!scenarioPath) {
    ctx.output(`Scenario not found: ${scenarioName}`);
    return;
  }

  ctx.output(`Generating video manual for: ${scenarioPath}`);

  execSync(`node scripts/generate-manual.mjs "${scenarioPath}"`, {
    cwd: ctx.workdir,
    stdio: 'inherit',
  });
}

async function showStatus(ctx: TestSkillContext) {
  ctx.output('Test Status\n');

  // Count scenarios
  const scenariosDir = path.join(ctx.workdir, 'tests/scenarios');
  let totalScenarios = 0;

  const countYaml = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        countYaml(path.join(dir, entry.name));
      } else if (entry.name.endsWith('.yaml')) {
        totalScenarios++;
      }
    }
  };

  countYaml(scenariosDir);

  // Count E2E tests
  const e2eDir = path.join(ctx.workdir, 'tests/e2e');
  let e2eTests = 0;

  const countSpec = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        countSpec(path.join(dir, entry.name));
      } else if (entry.name.endsWith('.spec.ts')) {
        e2eTests++;
      }
    }
  };

  countSpec(e2eDir);

  ctx.output(`Scenarios: ${totalScenarios}`);
  ctx.output(`E2E test files: ${e2eTests}`);

  // Check last run
  const resultsPath = path.join(ctx.workdir, 'test-results/results.json');
  if (fs.existsSync(resultsPath)) {
    const results = JSON.parse(fs.readFileSync(resultsPath, 'utf-8'));
    ctx.output(`\nLast run: ${results.stats?.startTime || 'unknown'}`);
    ctx.output(`  Passed: ${results.stats?.expected || 0}`);
    ctx.output(`  Failed: ${results.stats?.unexpected || 0}`);
  }
}

function findScenario(name: string, workdir: string): string | null {
  const locations = [
    `tests/scenarios/${name}`,
    `tests/scenarios/${name}.yaml`,
    `tests/scenarios/tutorials/${name}.yaml`,
    `tests/scenarios/smoke/${name}.yaml`,
  ];

  for (const loc of locations) {
    const fullPath = path.join(workdir, loc);
    if (fs.existsSync(fullPath)) {
      return fullPath;
    }
  }

  return null;
}

function getHelp(): string {
  return `
/test — UI Testing Agent

Commands:
  /test run <scenario>     Run scenario file
  /test smoke              Run all smoke tests
  /test visual             Run visual regression tests
  /test create <name>      Create new test scenario
  /test record             Start interactive recording
  /test manual <scenario>  Generate video manual
  /test status             Show test status

Examples:
  /test run tests/scenarios/tutorials/create-cube.yaml
  /test smoke
  /test create "node deletion test"
  /test manual create-cube
`;
}
```

### 6.3 Register Skill

**File:** Update `CLAUDE.md` (add to skills section)

```markdown
## Test — UI тестирование

При запросах о тестировании UI, создании тестов, видеомануалах — используй `/test`.

### Команды

| Команда | Описание |
|---------|----------|
| `/test run <file>` | Запустить сценарий |
| `/test smoke` | Запустить smoke-тесты |
| `/test visual` | Visual regression тесты |
| `/test create <name>` | Создать сценарий из описания |
| `/test record` | Интерактивная запись |
| `/test manual <name>` | Сгенерировать видеомануал |
| `/test status` | Статус и покрытие |

### Примеры

```
/test smoke
/test create "тест удаления узла"
/test manual create-cube
/test run tests/scenarios/tutorials/create-cube.yaml
```

### Workflow

1. **Smoke tests** после изменений: `/test smoke`
2. **Visual regression** перед релизом: `/test visual`
3. **Создание теста** по описанию: `/test create "описание"`
4. **Видеомануал** для документации: `/test manual <scenario>`

### Файлы

| Путь | Описание |
|------|----------|
| `tests/e2e/` | Playwright E2E тесты |
| `tests/scenarios/` | YAML сценарии |
| `tests/scenarios/tutorials/` | Туториалы для мануалов |
| `tests/scenarios/smoke/` | Smoke тесты |
| `scripts/run-scenario.mjs` | CLI для сценариев |
| `skills/test/` | Реализация skill |
```

### Tasks Phase 6 - COMPLETED

- [x] Create `.claude/commands/test.md` — Skill definition
- [x] Create `tests/e2e/SKILL.md` — Comprehensive documentation
- [x] Create `scripts/test-runner.mjs` — Unified test runner CLI
- [x] Create `scripts/create-scenario.mjs` — Scenario generator with templates
- [x] Update `CLAUDE.md` with /test skill documentation
- [x] Add npm scripts: `scenario:create`, `test:runner`

---

## Phase 7: Manual & Documentation

### 7.1 User Manual

**File:** `docs/TESTING_MANUAL.md`

```markdown
# NodePrint UI Testing Manual

## Quick Start

### Run smoke tests
```bash
pnpm test:smoke
```

### Run all E2E tests
```bash
pnpm test:e2e
```

### Create video manual
```bash
pnpm manual:generate tests/scenarios/tutorials/create-cube.yaml
```

## Test Bridge API

Access in browser console (dev mode):

```javascript
// Get state
window.__NODEPRINT_TEST__.state.project()
window.__NODEPRINT_TEST__.state.ui()

// Actions
window.__NODEPRINT_TEST__.actions.addNode([100, 0, 100])
window.__NODEPRINT_TEST__.actions.setTool('edge')

// Viewport
window.__NODEPRINT_TEST__.viewport.click3D([0, 0, 0])
window.__NODEPRINT_TEST__.viewport.drag3D([0,0,0], [100,0,0])
window.__NODEPRINT_TEST__.viewport.getSnapshot()

// Synchronization
await window.__NODEPRINT_TEST__.wait.forRender()
await window.__NODEPRINT_TEST__.wait.forIdle()
```

## Scenario Format

```yaml
id: my-test
name: "My Test"
tags: [smoke]

setup:
  view: iso
  tool: node

steps:
  - type: action
    action:
      click3D: [0, 0, 0]

  - type: assert
    assert:
      nodeCount: 1

  - type: snapshot
    name: "result"
```

## Available Actions

| Action | Example |
|--------|---------|
| `click` | `{ click: "#button" }` |
| `click3D` | `{ click3D: [100, 0, 100] }` |
| `drag3D` | `{ drag3D: { from: [0,0,0], to: [100,0,0] } }` |
| `type` | `{ type: { selector: "input", text: "hello" } }` |
| `press` | `{ press: "Delete" }` |
| `setTool` | `{ setTool: "node" }` |
| `addNode` | `{ addNode: [0, 0, 0] }` |
| `addEdge` | `{ addEdge: { from: "n0", to: "n1" } }` |
| `selectNode` | `{ selectNode: "n0" }` |
| `loadProject` | `{ loadProject: "path/to/project.json" }` |

## Available Assertions

| Assert | Example |
|--------|---------|
| `nodeCount` | `{ nodeCount: 8 }` |
| `edgeCount` | `{ edgeCount: 12 }` |
| `nodeExists` | `{ nodeExists: "n0" }` |
| `nodePosition` | `{ nodePosition: { id: "n0", position: [0,0,0], tolerance: 1 } }` |
| `toolActive` | `{ toolActive: "node" }` |
| `selector` | `{ selector: { selector: "#btn", visible: true } }` |

## /test Agent Commands

```
/test run <scenario>     — Run scenario file
/test smoke              — Run all smoke tests
/test visual             — Visual regression tests
/test create <desc>      — Create scenario from description
/test record             — Interactive recording
/test manual <scenario>  — Generate video manual
/test status             — Show test status
```

## Troubleshooting

### Tests fail with "Bridge not initialized"
Ensure `VITE_ENABLE_TEST_BRIDGE=true` in `.env` or run with `pnpm dev`.

### Visual snapshots differ
Update baselines: `pnpm test:e2e:update`

### WebGL rendering issues in CI
Use SwiftShader: `--use-gl=angle --use-angle=swiftshader`

### Video recording choppy
Reduce resolution or increase `slowMo` in scenario options.
```

### 7.2 File Structure Summary

```
nodeprint/
├── src/
│   └── utils/
│       ├── testBridge.ts          # Type definitions
│       └── testBridge.impl.ts     # Implementation
│
├── tests/
│   ├── setup.ts                   # Vitest setup (existing)
│   ├── e2e/
│   │   ├── fixtures/
│   │   │   └── nodeprint.ts       # Playwright fixture
│   │   ├── helpers/
│   │   │   └── bridge.ts          # Bridge client
│   │   ├── basic/
│   │   │   ├── nodes.spec.ts
│   │   │   └── edges.spec.ts
│   │   └── visual/
│   │       └── snapshots.spec.ts
│   │
│   └── scenarios/
│       ├── schema.ts              # Scenario types
│       ├── runner.ts              # Scenario executor
│       ├── tutorials/
│       │   └── create-cube.yaml
│       ├── smoke/
│       │   └── basic-operations.yaml
│       └── generated/             # AI-generated scenarios
│
├── scripts/
│   ├── run-scenario.mjs           # CLI for scenarios
│   ├── generate-subtitles.mjs     # SRT generator
│   ├── process-video.mjs          # FFmpeg wrapper
│   ├── generate-manual.mjs        # Full manual generator
│   └── generate-all-manuals.mjs   # Batch generator
│
├── skills/
│   └── test/
│       ├── SKILL.md               # Skill documentation
│       └── index.ts               # Skill implementation
│
├── docs/
│   ├── UI_TEST_SYSTEM_PLAN.md     # This file
│   └── TESTING_MANUAL.md          # User manual
│
├── playwright.config.ts           # Playwright config
├── vitest.config.ts               # Vitest config (existing)
└── package.json                   # Updated scripts
```

### Tasks Phase 7 - COMPLETED

- [x] Create `docs/TESTING_MANUAL.md` — Comprehensive user manual
- [x] Create `docs/TESTING_QUICK_REFERENCE.md` — Quick reference card
- [x] Create `docs/TESTING_TROUBLESHOOTING.md` — Troubleshooting guide
- [x] Create additional example scenarios (06-09 + video-house-tutorial)
- [x] Create `tests/e2e/scenarios/examples/README.md` — Scenario index
- [x] Update `UI_TEST_SYSTEM_PLAN.md` with completion status

---

## Timeline Summary

| Phase | Description | Dependencies |
|-------|-------------|--------------|
| **1** | Test Bridge | — |
| **2** | Playwright E2E | Phase 1 |
| **3** | Scenario DSL | Phase 2 |
| **4** | Video Generator | Phase 3 |
| **5** | npm Scripts & CI | Phase 1-4 |
| **6** | /test Agent Skill | Phase 1-5 |
| **7** | Manual & Docs | Phase 1-6 |

---

## Success Metrics

- [x] Test Bridge API fully implemented
- [x] Playwright E2E infrastructure ready
- [x] YAML Scenario DSL with 10+ example scenarios
- [x] Video generation system with overlays
- [x] CI/CD workflows configured
- [x] /test agent skill with comprehensive commands
- [x] Full documentation: manual, quick reference, troubleshooting

## Implementation Summary

### Created Files

**Core Testing:**
- `src/utils/testBridge.ts` — Type definitions
- `src/utils/testBridge.impl.ts` — Bridge implementation
- `tests/e2e/fixtures/nodeprint.ts` — Playwright fixture
- `tests/e2e/helpers/bridge.ts` — Bridge client helpers
- `playwright.config.ts` — Playwright configuration

**Scenario System:**
- `tests/e2e/scenarios/types.ts` — Scenario types
- `tests/e2e/scenarios/parser.ts` — YAML parser
- `tests/e2e/scenarios/executor.ts` — Step executor
- `tests/e2e/scenarios/examples/*.yaml` — 10+ example scenarios

**Video Generation:**
- `tests/e2e/video/types.ts` — Video config types
- `tests/e2e/video/overlays.ts` — UI overlays
- `tests/e2e/video/recorder.ts` — VideoRecorder class

**CLI Scripts:**
- `scripts/run-scenario.mjs` — Scenario runner
- `scripts/generate-video.mjs` — Video generator
- `scripts/test-summary.mjs` — Test summary
- `scripts/create-scenario.mjs` — Scenario creator
- `scripts/test-runner.mjs` — Unified test runner

**CI/CD:**
- `.github/workflows/e2e-tests.yml`
- `.github/workflows/visual-regression.yml`
- `.github/workflows/generate-videos.yml`

**Documentation:**
- `docs/TESTING_MANUAL.md` — User manual
- `docs/TESTING_QUICK_REFERENCE.md` — Quick reference
- `docs/TESTING_TROUBLESHOOTING.md` — Troubleshooting
- `docs/CI_TESTING.md` — CI documentation
- `tests/e2e/SKILL.md` — Skill documentation

**Agent Skill:**
- `.claude/commands/test.md` — /test skill definition

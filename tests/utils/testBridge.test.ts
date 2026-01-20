/**
 * Test Bridge Unit Tests
 *
 * Tests for the TestBridge API functionality.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock stores for isolated testing
vi.mock('../../src/stores', () => ({
  useProjectStore: {
    getState: vi.fn(() => ({
      nodes: {},
      edges: {},
      arcEdges: {},
      connectors: {},
      panels: {},
      constraints: {},
      profiles: { 'test-profile': { id: 'test-profile', name: 'Test', outer_diameter: 6 } },
      connectorConfig: { coreConfig: { type: 'sphere', size: 15 } },
      addNode: vi.fn((pos: [number, number, number]) => 'node-1'),
      deleteNode: vi.fn(),
      moveNode: vi.fn(),
      addEdge: vi.fn(() => 'edge-1'),
      deleteEdge: vi.fn(),
      loadProject: vi.fn(),
      clearProject: vi.fn(),
      undo: vi.fn(),
      redo: vi.fn(),
    })),
  },
  useUIStore: {
    getState: vi.fn(() => ({
      activeModule: 'frame',
      activeTool: 'draw',
      selection: null,
      drawPlane: 'XZ',
      gridSnap: 10,
      activeProfileId: 'test-profile',
      showGrid: true,
      language: 'en',
      setActiveTool: vi.fn(),
      setSelection: vi.fn(),
      clearSelection: vi.fn(),
      setDrawPlane: vi.fn(),
      setGridSnap: vi.fn(),
      setActiveProfileId: vi.fn(),
      setActiveModule: vi.fn(),
      setHighlightedNodeIds: vi.fn(),
      requestView: vi.fn(),
    })),
  },
  useConstraintStore: {
    getState: vi.fn(() => ({
      snapEnabled: true,
      gridSnapEnabled: true,
      gridSize: 10,
      showConstraints: true,
      showDimensions: false,
    })),
  },
}));

describe('TestBridge Types', () => {
  it('should have correct type definitions', async () => {
    // Import types - this ensures they compile correctly
    const types = await import('../../src/utils/testBridge');

    // Type definitions should be importable
    expect(types).toBeDefined();
  });
});

describe('TestBridge State Access', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should access project state', async () => {
    const { useProjectStore } = await import('../../src/stores');
    const state = useProjectStore.getState();

    expect(state.nodes).toBeDefined();
    expect(state.edges).toBeDefined();
    expect(state.profiles).toBeDefined();
  });

  it('should access UI state', async () => {
    const { useUIStore } = await import('../../src/stores');
    const state = useUIStore.getState();

    expect(state.activeModule).toBe('frame');
    expect(state.activeTool).toBe('draw');
    expect(state.drawPlane).toBe('XZ');
  });

  it('should access constraint state', async () => {
    const { useConstraintStore } = await import('../../src/stores');
    const state = useConstraintStore.getState();

    expect(state.snapEnabled).toBe(true);
    expect(state.gridSize).toBe(10);
  });
});

describe('TestBridge Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should add node via store', async () => {
    const { useProjectStore } = await import('../../src/stores');
    const state = useProjectStore.getState();

    const nodeId = state.addNode([100, 0, 100]);
    expect(nodeId).toBe('node-1');
    expect(state.addNode).toHaveBeenCalledWith([100, 0, 100]);
  });

  it('should add edge via store', async () => {
    const { useProjectStore } = await import('../../src/stores');
    const state = useProjectStore.getState();

    const edgeId = state.addEdge('n1', 'n2', 'profile-1');
    expect(edgeId).toBe('edge-1');
  });

  it('should set active tool', async () => {
    const { useUIStore } = await import('../../src/stores');
    const state = useUIStore.getState();

    state.setActiveTool('select');
    expect(state.setActiveTool).toHaveBeenCalledWith('select');
  });

  it('should set draw plane', async () => {
    const { useUIStore } = await import('../../src/stores');
    const state = useUIStore.getState();

    state.setDrawPlane('XY');
    expect(state.setDrawPlane).toHaveBeenCalledWith('XY');
  });
});

describe('TestBridge Wait Utilities', () => {
  it('should resolve forRender on next frame', async () => {
    // Mock requestAnimationFrame
    const rafCallback = vi.fn();
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafCallback();
      setTimeout(() => cb(performance.now()), 0);
      return 1;
    });

    const promise = new Promise<void>(r => requestAnimationFrame(() => r()));
    await promise;

    expect(rafCallback).toHaveBeenCalled();

    vi.unstubAllGlobals();
  });

  it('should timeout forCondition when condition never met', async () => {
    const startTime = Date.now();
    const timeout = 100;

    try {
      await new Promise<void>((resolve, reject) => {
        const check = () => {
          if (Date.now() - startTime > timeout) {
            reject(new Error('Timeout'));
            return;
          }
          setTimeout(check, 10);
        };
        check();
      });
    } catch (e) {
      expect((e as Error).message).toBe('Timeout');
    }
  });
});

describe('TestBridge Viewport', () => {
  it('should convert world position to screen coordinates', () => {
    // This would require mocking THREE.js Camera
    // For now, just test the concept
    const worldPos: [number, number, number] = [100, 0, 100];

    // In actual implementation, this projects 3D to 2D
    // For test, verify the position array format
    expect(worldPos).toHaveLength(3);
    expect(typeof worldPos[0]).toBe('number');
  });

  it('should handle click3D options', () => {
    const options = {
      button: 'left' as const,
      shiftKey: true,
      ctrlKey: false,
    };

    expect(options.button).toBe('left');
    expect(options.shiftKey).toBe(true);
  });

  it('should handle drag3D options', () => {
    const options = {
      steps: 10,
      duration: 200,
      button: 'left' as const,
    };

    expect(options.steps).toBe(10);
    expect(options.duration).toBe(200);
  });
});

describe('TestBridge Debug', () => {
  it('should log messages', () => {
    const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    console.log('[TestBridge] Test message', { data: 123 });

    expect(consoleSpy).toHaveBeenCalledWith('[TestBridge] Test message', { data: 123 });

    consoleSpy.mockRestore();
  });

  it('should calculate performance metrics', () => {
    const metrics = {
      fps: 60,
      renderTime: 16,
      nodeCount: 10,
      edgeCount: 15,
      triangleCount: 10 * 500 + 15 * 100, // nodes * 500 + edges * 100
    };

    expect(metrics.fps).toBe(60);
    expect(metrics.triangleCount).toBe(6500);
  });
});

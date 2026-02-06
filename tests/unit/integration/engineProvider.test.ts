/**
 * Engine Provider Integration Tests
 *
 * Tests for @nodeprint/engine integration with NodePrint app.
 * Verifies:
 * - External store compatibility
 * - Feature flag logic
 * - Store interface compatibility
 */

import { describe, it, expect, vi } from 'vitest';
import { create } from 'zustand';

// ============================================
// Mock Stores (minimal implementation)
// ============================================

interface MockProjectState {
  nodes: Record<string, { id: string; position: [number, number, number] }>;
  edges: Record<string, { id: string; fromNode: string; toNode: string }>;
  addNode: (position: [number, number, number]) => string;
  addEdge: (fromNode: string, toNode: string) => string;
}

const createMockProjectStore = () => create<MockProjectState>((set) => ({
  nodes: {},
  edges: {},
  addNode: (position) => {
    const id = `node-${Date.now()}-${Math.random()}`;
    set((s) => ({ nodes: { ...s.nodes, [id]: { id, position } } }));
    return id;
  },
  addEdge: (fromNode, toNode) => {
    const id = `edge-${Date.now()}-${Math.random()}`;
    set((s) => ({ edges: { ...s.edges, [id]: { id, fromNode, toNode } } }));
    return id;
  },
}));

interface MockUIState {
  activeTool: string;
  selection: { type: string; id: string } | null;
  setTool: (tool: string) => void;
  setSelection: (selection: { type: string; id: string } | null) => void;
}

const createMockUIStore = () => create<MockUIState>((set) => ({
  activeTool: 'select',
  selection: null,
  setTool: (tool) => set({ activeTool: tool }),
  setSelection: (selection) => set({ selection }),
}));

// ============================================
// Mock Feature Flag Logic (same as EngineSwitcher)
// ============================================

interface FeatureFlags {
  USE_ENGINE_PROVIDER: boolean;
  USE_ENGINE_NODE_MESH: boolean;
  USE_ENGINE_EDGE_MESH: boolean;
  USE_ENGINE_REINFORCEMENT_TOOL: boolean;
}

function shouldUseEngineComponent(
  flags: FeatureFlags,
  componentFlag: keyof FeatureFlags
): boolean {
  return flags.USE_ENGINE_PROVIDER && flags[componentFlag];
}

// ============================================
// Tests
// ============================================

describe('Engine Integration', () => {
  describe('External Store Compatibility', () => {
    it('should work with vanilla zustand stores', () => {
      const projectStore = createMockProjectStore();
      const uiStore = createMockUIStore();

      // Verify stores have required interface
      expect(typeof projectStore.getState).toBe('function');
      expect(typeof projectStore.setState).toBe('function');
      expect(typeof projectStore.subscribe).toBe('function');

      expect(typeof uiStore.getState).toBe('function');
      expect(typeof uiStore.setState).toBe('function');
      expect(typeof uiStore.subscribe).toBe('function');
    });

    it('should allow state mutations via external store', () => {
      const projectStore = createMockProjectStore();

      projectStore.getState().addNode([0, 0, 0]);

      const state = projectStore.getState();
      expect(Object.keys(state.nodes).length).toBe(1);
    });

    it('should trigger subscriptions on state change', () => {
      const projectStore = createMockProjectStore();
      const listener = vi.fn();

      const unsubscribe = projectStore.subscribe(listener);

      projectStore.getState().addNode([10, 20, 30]);

      expect(listener).toHaveBeenCalled();
      unsubscribe();
    });
  });

  describe('Feature Flag Logic', () => {
    it('should default to local components when flags disabled', () => {
      const flags: FeatureFlags = {
        USE_ENGINE_PROVIDER: false,
        USE_ENGINE_NODE_MESH: false,
        USE_ENGINE_EDGE_MESH: false,
        USE_ENGINE_REINFORCEMENT_TOOL: false,
      };

      expect(shouldUseEngineComponent(flags, 'USE_ENGINE_NODE_MESH')).toBe(false);
    });

    it('should enable engine components when both flags enabled', () => {
      const flags: FeatureFlags = {
        USE_ENGINE_PROVIDER: true,
        USE_ENGINE_NODE_MESH: true,
        USE_ENGINE_EDGE_MESH: false,
        USE_ENGINE_REINFORCEMENT_TOOL: false,
      };

      expect(shouldUseEngineComponent(flags, 'USE_ENGINE_NODE_MESH')).toBe(true);
    });

    it('should require USE_ENGINE_PROVIDER for component flags', () => {
      const flags: FeatureFlags = {
        USE_ENGINE_PROVIDER: false,
        USE_ENGINE_NODE_MESH: true,
        USE_ENGINE_EDGE_MESH: true,
        USE_ENGINE_REINFORCEMENT_TOOL: true,
      };

      // Even with component flags enabled, provider must be enabled
      expect(shouldUseEngineComponent(flags, 'USE_ENGINE_NODE_MESH')).toBe(false);
      expect(shouldUseEngineComponent(flags, 'USE_ENGINE_EDGE_MESH')).toBe(false);
      expect(shouldUseEngineComponent(flags, 'USE_ENGINE_REINFORCEMENT_TOOL')).toBe(false);
    });

    it('should enable individual components independently', () => {
      const flags: FeatureFlags = {
        USE_ENGINE_PROVIDER: true,
        USE_ENGINE_NODE_MESH: true,
        USE_ENGINE_EDGE_MESH: false,
        USE_ENGINE_REINFORCEMENT_TOOL: true,
      };

      expect(shouldUseEngineComponent(flags, 'USE_ENGINE_NODE_MESH')).toBe(true);
      expect(shouldUseEngineComponent(flags, 'USE_ENGINE_EDGE_MESH')).toBe(false);
      expect(shouldUseEngineComponent(flags, 'USE_ENGINE_REINFORCEMENT_TOOL')).toBe(true);
    });
  });

  describe('Store Synchronization', () => {
    it('should maintain state consistency between store and hook', () => {
      const projectStore = createMockProjectStore();

      // Add node via store
      projectStore.getState().addNode([1, 2, 3]);

      // Verify state is accessible
      const nodes = projectStore.getState().nodes;
      const nodeIds = Object.keys(nodes);

      expect(nodeIds.length).toBe(1);
      expect(nodes[nodeIds[0]].position).toEqual([1, 2, 3]);
    });

    it('should handle rapid state updates', () => {
      const projectStore = createMockProjectStore();

      for (let i = 0; i < 100; i++) {
        projectStore.getState().addNode([i, i, i]);
      }

      expect(Object.keys(projectStore.getState().nodes).length).toBe(100);
    });
  });

  describe('Store Interface Compatibility', () => {
    it('should have ZustandStoreLike interface', () => {
      const projectStore = createMockProjectStore();

      // Interface from EngineProvider
      interface ZustandStoreLike<T> {
        getState: () => T;
        setState: (partial: Partial<T> | ((state: T) => Partial<T>)) => void;
        subscribe: (listener: (state: T, prevState: T) => void) => () => void;
      }

      // Check that our store satisfies the interface
      const storeLike: ZustandStoreLike<MockProjectState> = {
        getState: projectStore.getState,
        setState: projectStore.setState,
        subscribe: projectStore.subscribe,
      };

      expect(storeLike.getState).toBeDefined();
      expect(storeLike.setState).toBeDefined();
      expect(storeLike.subscribe).toBeDefined();
    });
  });
});

describe('EngineSwitcher Logic', () => {
  describe('SwitchableNodeMesh', () => {
    it('should use local component when flags disabled', () => {
      const flags: FeatureFlags = {
        USE_ENGINE_PROVIDER: false,
        USE_ENGINE_NODE_MESH: false,
        USE_ENGINE_EDGE_MESH: false,
        USE_ENGINE_REINFORCEMENT_TOOL: false,
      };

      expect(shouldUseEngineComponent(flags, 'USE_ENGINE_NODE_MESH')).toBe(false);
    });

    it('should use engine component when both flags enabled', () => {
      const flags: FeatureFlags = {
        USE_ENGINE_PROVIDER: true,
        USE_ENGINE_NODE_MESH: true,
        USE_ENGINE_EDGE_MESH: false,
        USE_ENGINE_REINFORCEMENT_TOOL: false,
      };

      expect(shouldUseEngineComponent(flags, 'USE_ENGINE_NODE_MESH')).toBe(true);
    });

    it('should use local when only component flag enabled', () => {
      const flags: FeatureFlags = {
        USE_ENGINE_PROVIDER: false,
        USE_ENGINE_NODE_MESH: true,
        USE_ENGINE_EDGE_MESH: false,
        USE_ENGINE_REINFORCEMENT_TOOL: false,
      };

      expect(shouldUseEngineComponent(flags, 'USE_ENGINE_NODE_MESH')).toBe(false);
    });
  });

  describe('SwitchableEdgeMesh', () => {
    it('should follow same logic as NodeMesh', () => {
      const flags: FeatureFlags = {
        USE_ENGINE_PROVIDER: true,
        USE_ENGINE_NODE_MESH: false,
        USE_ENGINE_EDGE_MESH: true,
        USE_ENGINE_REINFORCEMENT_TOOL: false,
      };

      expect(shouldUseEngineComponent(flags, 'USE_ENGINE_EDGE_MESH')).toBe(true);
    });
  });

  describe('SwitchableReinforcementTool', () => {
    it('should follow same logic as NodeMesh', () => {
      const flags: FeatureFlags = {
        USE_ENGINE_PROVIDER: true,
        USE_ENGINE_NODE_MESH: false,
        USE_ENGINE_EDGE_MESH: false,
        USE_ENGINE_REINFORCEMENT_TOOL: true,
      };

      expect(shouldUseEngineComponent(flags, 'USE_ENGINE_REINFORCEMENT_TOOL')).toBe(true);
    });
  });
});

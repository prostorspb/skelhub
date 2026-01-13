/**
 * Project Store
 *
 * Manages project state with SKELCAD Engine integration.
 * Replaces local state management from nodeprint1/store.ts.
 *
 * Key differences from nodeprint1:
 * - Connectors are generated via Engine API, not locally
 * - Profiles are loaded from Engine KB, not hardcoded
 * - STL export uses Engine, not OpenSCAD
 * - BOM uses Engine calculation, not local math
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { temporal } from 'zundo';
import {
  getSkelcadClient,
  generateConnector,
  generateAllConnectors,
  generateBOM,
  getProfiles,
  detectClusters,
} from '../services';
import type {
  Node,
  Edge,
  Connector,
  Panel,
  RodProfile,
  CoreConfig,
  BOMResponse,
  GenerateConnectorResponse,
  Vector3,
} from '../types';

// ============================================
// State Types
// ============================================

interface ProjectState {
  // Project metadata
  projectId: string | null;
  branchId: string | null;
  snapshotId: string | null;
  name: string;

  // Graph data
  nodes: Record<string, Node>;
  edges: Record<string, Edge>;
  connectors: Record<string, Connector>;
  panels: Record<string, Panel>;

  // Profiles (from Engine KB)
  profiles: Record<string, RodProfile>;
  profilesLoaded: boolean;

  // Connector settings
  connectorConfig: {
    coreConfig: CoreConfig;
    tolerance: number;
  };

  // UI state
  isGeneratingConnectors: boolean;
  isExporting: boolean;
  lastError: string | null;
}

interface ProjectActions {
  // Initialization
  loadProfiles: () => Promise<void>;
  createProject: (name: string) => Promise<void>;
  loadProject: (projectId: string, branchId: string) => Promise<void>;

  // Node operations
  addNode: (position: Vector3) => string;
  updateNode: (id: string, updates: Partial<Node>) => void;
  deleteNode: (id: string) => void;
  moveNode: (id: string, position: Vector3) => void;
  duplicateNode: (id: string) => string | null;

  // Edge operations
  addEdge: (fromNode: string, toNode: string, profileId: string) => string | null;
  updateEdge: (id: string, updates: Partial<Edge>) => void;
  deleteEdge: (id: string) => void;

  // Connector operations (via Engine API)
  generateConnector: (nodeId: string) => Promise<GenerateConnectorResponse | null>;
  generateAllConnectors: () => Promise<void>;
  updateConnectorConfig: (config: Partial<ProjectState['connectorConfig']>) => void;

  // Panel operations
  addPanel: (nodeIds: string[]) => string;
  updatePanel: (id: string, updates: Partial<Panel>) => void;
  deletePanel: (id: string) => void;

  // BOM (via Engine API)
  generateBOM: () => Promise<BOMResponse | null>;

  // Clusters
  getClusters: () => string[][];

  // Utilities
  clearProject: () => void;
  setError: (error: string | null) => void;
  setGraph: (nodes: Record<string, Node>, edges: Record<string, Edge>) => void;
}

type ProjectStore = ProjectState & ProjectActions;

// ============================================
// Initial State
// ============================================

const initialState: ProjectState = {
  projectId: null,
  branchId: null,
  snapshotId: null,
  name: 'Untitled Project',

  nodes: {},
  edges: {},
  connectors: {},
  panels: {},

  profiles: {},
  profilesLoaded: false,

  connectorConfig: {
    coreConfig: {
      type: 'sphere',
      size: 12,
    },
    tolerance: 0.2,
  },

  isGeneratingConnectors: false,
  isExporting: false,
  lastError: null,
};

// ============================================
// Store
// ============================================

export const useProjectStore = create<ProjectStore>()(
  persist(
    temporal(
      (set, get) => ({
        ...initialState,

      // ========================================
      // Initialization
      // ========================================

      loadProfiles: async () => {
        try {
          const profiles = await getProfiles();
          const profilesMap: Record<string, RodProfile> = {};
          for (const profile of profiles) {
            profilesMap[profile.id] = profile;
          }
          set({ profiles: profilesMap, profilesLoaded: true });
        } catch (error) {
          console.error('Failed to load profiles:', error);
          set({ lastError: 'Failed to load rod profiles' });
        }
      },

      createProject: async (name: string) => {
        try {
          const client = getSkelcadClient();
          const { projectId, branchId } = await client.createProject(name);
          set({
            projectId,
            branchId,
            name,
            nodes: {},
            edges: {},
            connectors: {},
            panels: {},
          });
        } catch (error) {
          console.error('Failed to create project:', error);
          set({ lastError: 'Failed to create project' });
        }
      },

      loadProject: async (projectId: string, branchId: string) => {
        try {
          const client = getSkelcadClient();
          const snapshot = await client.getSnapshot(projectId, branchId);
          set({
            projectId,
            branchId,
            snapshotId: snapshot.id,
            // TODO: Parse snapshot data into nodes/edges/connectors
          });
        } catch (error) {
          console.error('Failed to load project:', error);
          set({ lastError: 'Failed to load project' });
        }
      },

      // ========================================
      // Node Operations
      // ========================================

      addNode: (position: Vector3) => {
        const id = crypto.randomUUID();
        set((state) => ({
          nodes: { ...state.nodes, [id]: { id, position } },
        }));
        return id;
      },

      updateNode: (id: string, updates: Partial<Node>) => {
        set((state) => ({
          nodes: {
            ...state.nodes,
            [id]: { ...state.nodes[id], ...updates },
          },
        }));
      },

      deleteNode: (id: string) => {
        set((state) => {
          const newNodes = { ...state.nodes };
          delete newNodes[id];

          // Delete connected edges
          const newEdges = { ...state.edges };
          for (const [edgeId, edge] of Object.entries(newEdges)) {
            if (edge.fromNode === id || edge.toNode === id) {
              delete newEdges[edgeId];
            }
          }

          // Delete connector for this node
          const newConnectors = { ...state.connectors };
          for (const [connId, conn] of Object.entries(newConnectors)) {
            if (conn.nodeIds.includes(id)) {
              delete newConnectors[connId];
            }
          }

          // Delete panels containing this node
          const newPanels = { ...state.panels };
          for (const [panelId, panel] of Object.entries(newPanels)) {
            if (panel.nodeIds.includes(id)) {
              delete newPanels[panelId];
            }
          }

          return {
            nodes: newNodes,
            edges: newEdges,
            connectors: newConnectors,
            panels: newPanels,
          };
        });
      },

      moveNode: (id: string, position: Vector3) => {
        set((state) => ({
          nodes: {
            ...state.nodes,
            [id]: { ...state.nodes[id], position },
          },
        }));
      },

      duplicateNode: (id: string) => {
        const { nodes } = get();
        const originalNode = nodes[id];

        if (!originalNode) return null;

        const newId = crypto.randomUUID();
        const offset: Vector3 = [20, 0, 20];
        const newPosition: Vector3 = [
          originalNode.position[0] + offset[0],
          originalNode.position[1] + offset[1],
          originalNode.position[2] + offset[2],
        ];

        set((state) => ({
          nodes: {
            ...state.nodes,
            [newId]: { id: newId, position: newPosition },
          },
        }));

        return newId;
      },

      // ========================================
      // Edge Operations
      // ========================================

      addEdge: (fromNode: string, toNode: string, profileId: string) => {
        const { nodes, edges } = get();

        // Validate nodes exist
        if (!nodes[fromNode] || !nodes[toNode]) {
          return null;
        }

        // Prevent self-loops
        if (fromNode === toNode) {
          return null;
        }

        // Prevent duplicate edges
        for (const edge of Object.values(edges)) {
          if (
            (edge.fromNode === fromNode && edge.toNode === toNode) ||
            (edge.fromNode === toNode && edge.toNode === fromNode)
          ) {
            return null;
          }
        }

        const id = crypto.randomUUID();
        set((state) => ({
          edges: {
            ...state.edges,
            [id]: { id, fromNode, toNode, profileId },
          },
        }));
        return id;
      },

      updateEdge: (id: string, updates: Partial<Edge>) => {
        set((state) => ({
          edges: {
            ...state.edges,
            [id]: { ...state.edges[id], ...updates },
          },
        }));
      },

      deleteEdge: (id: string) => {
        set((state) => {
          const newEdges = { ...state.edges };
          delete newEdges[id];
          return { edges: newEdges };
        });
      },

      // ========================================
      // Connector Operations (Engine API)
      // ========================================

      generateConnector: async (nodeId: string) => {
        const { snapshotId, connectorConfig, nodes } = get();

        if (!nodes[nodeId]) {
          set({ lastError: 'Node not found' });
          return null;
        }

        if (!snapshotId) {
          set({ lastError: 'No active snapshot' });
          return null;
        }

        set({ isGeneratingConnectors: true, lastError: null });

        try {
          const result = await generateConnector(snapshotId, nodeId, {
            coreConfig: connectorConfig.coreConfig,
            tolerance: connectorConfig.tolerance,
            style: 'simple',
          });

          // Store connector
          set((state) => ({
            connectors: {
              ...state.connectors,
              [result.connectorId]: {
                id: result.connectorId,
                nodeIds: [nodeId],
                geometryId: result.geometryId,
                coreConfig: connectorConfig.coreConfig,
                ports: [],
                style: 'simple',
              },
            },
            isGeneratingConnectors: false,
          }));

          return result;
        } catch (error) {
          console.error('Failed to generate connector:', error);
          set({
            isGeneratingConnectors: false,
            lastError: 'Failed to generate connector',
          });
          return null;
        }
      },

      generateAllConnectors: async () => {
        const { snapshotId, nodes, edges, profiles, connectorConfig } = get();

        if (!snapshotId) {
          set({ lastError: 'No active snapshot' });
          return;
        }

        set({ isGeneratingConnectors: true, lastError: null });

        try {
          // Get clusters (super-connectors)
          const clusters = detectClusters(nodes, edges, profiles);

          // Generate one connector per cluster
          const clusterLeaders = clusters.map((cluster) => cluster[0]);

          const { results, failed } = await generateAllConnectors(
            snapshotId,
            clusterLeaders,
            {
              coreConfig: connectorConfig.coreConfig,
              tolerance: connectorConfig.tolerance,
              style: 'simple',
            }
          );

          // Update connectors
          const newConnectors: Record<string, Connector> = {};
          for (let i = 0; i < results.length; i++) {
            const result = results[i];
            const cluster = clusters[i];
            newConnectors[result.connectorId] = {
              id: result.connectorId,
              nodeIds: cluster,
              geometryId: result.geometryId,
              coreConfig: connectorConfig.coreConfig,
              ports: [],
              style: 'simple',
            };
          }

          set({
            connectors: newConnectors,
            isGeneratingConnectors: false,
            lastError:
              failed.length > 0
                ? `${failed.length} connector(s) failed to generate`
                : null,
          });
        } catch (error) {
          console.error('Failed to generate connectors:', error);
          set({
            isGeneratingConnectors: false,
            lastError: 'Failed to generate connectors',
          });
        }
      },

      updateConnectorConfig: (config) => {
        set((state) => ({
          connectorConfig: {
            ...state.connectorConfig,
            ...config,
            coreConfig: config.coreConfig
              ? { ...state.connectorConfig.coreConfig, ...config.coreConfig }
              : state.connectorConfig.coreConfig,
          },
        }));
      },

      // ========================================
      // Panel Operations
      // ========================================

      addPanel: (nodeIds: string[]) => {
        if (nodeIds.length < 3) {
          set({ lastError: 'Panel requires at least 3 nodes' });
          return '';
        }

        const id = crypto.randomUUID();
        set((state) => ({
          panels: {
            ...state.panels,
            [id]: {
              id,
              nodeIds,
              thickness: 2,
              offset: 0,
              material: {
                type: 'printed',
                thickness: 2,
                color: '#FFFFFF',
              },
            },
          },
        }));
        return id;
      },

      updatePanel: (id: string, updates: Partial<Panel>) => {
        set((state) => ({
          panels: {
            ...state.panels,
            [id]: { ...state.panels[id], ...updates },
          },
        }));
      },

      deletePanel: (id: string) => {
        set((state) => {
          const newPanels = { ...state.panels };
          delete newPanels[id];
          return { panels: newPanels };
        });
      },

      // ========================================
      // BOM (Engine API)
      // ========================================

      generateBOM: async () => {
        const { snapshotId } = get();

        if (!snapshotId) {
          set({ lastError: 'No active snapshot' });
          return null;
        }

        try {
          const bom = await generateBOM(snapshotId);
          return bom;
        } catch (error) {
          console.error('Failed to generate BOM:', error);
          set({ lastError: 'Failed to generate BOM' });
          return null;
        }
      },

      // ========================================
      // Clusters
      // ========================================

      getClusters: () => {
        const { nodes, edges, profiles } = get();
        return detectClusters(nodes, edges, profiles);
      },

      // ========================================
      // Utilities
      // ========================================

      clearProject: () => {
        set({
          ...initialState,
          profiles: get().profiles, // Keep loaded profiles
          profilesLoaded: get().profilesLoaded,
        });
      },

      setError: (error: string | null) => {
        set({ lastError: error });
      },

      setGraph: (nodes, edges) => {
        set({
          nodes,
          edges,
          panels: {},
          connectors: {},
        });
      },
    }),
    {
      // Temporal options: only track geometry changes for undo/redo
      limit: 50,
      partialize: (state) => ({
        nodes: state.nodes,
        edges: state.edges,
        panels: state.panels,
      }),
      equality: (pastState, currentState) =>
        JSON.stringify(pastState) === JSON.stringify(currentState),
    }
    ),
    {
      name: 'nodeprint-project',
      partialize: (state) => ({
        nodes: state.nodes,
        edges: state.edges,
        panels: state.panels,
        connectorConfig: state.connectorConfig,
        name: state.name,
      }),
    }
  )
);

// ============================================
// Selectors
// ============================================

export const selectNodes = (state: ProjectStore) => state.nodes;
export const selectEdges = (state: ProjectStore) => state.edges;
export const selectConnectors = (state: ProjectStore) => state.connectors;
export const selectPanels = (state: ProjectStore) => state.panels;
export const selectProfiles = (state: ProjectStore) => state.profiles;
export const selectIsLoading = (state: ProjectStore) =>
  state.isGeneratingConnectors || state.isExporting;
export const selectError = (state: ProjectStore) => state.lastError;

// ============================================
// Hooks for common operations
// ============================================

export function useConnectorGeneration() {
  const generateConnector = useProjectStore((s) => s.generateConnector);
  const generateAll = useProjectStore((s) => s.generateAllConnectors);
  const isGenerating = useProjectStore((s) => s.isGeneratingConnectors);
  const config = useProjectStore((s) => s.connectorConfig);
  const updateConfig = useProjectStore((s) => s.updateConnectorConfig);

  return {
    generateConnector,
    generateAllConnectors: generateAll,
    isGenerating,
    config,
    updateConfig,
  };
}

export function useBOM() {
  const generate = useProjectStore((s) => s.generateBOM);
  const edges = useProjectStore((s) => s.edges);
  const profiles = useProjectStore((s) => s.profiles);

  return {
    generateBOM: generate,
    hasEdges: Object.keys(edges).length > 0,
    profiles,
  };
}

// ============================================
// Undo/Redo Hooks
// ============================================

export function useUndo() {
  const temporalStore = useProjectStore.temporal;
  const undo = temporalStore.getState().undo;
  const pastStates = temporalStore.getState().pastStates;
  const canUndo = pastStates.length > 0;
  return { undo, canUndo };
}

export function useRedo() {
  const temporalStore = useProjectStore.temporal;
  const redo = temporalStore.getState().redo;
  const futureStates = temporalStore.getState().futureStates;
  const canRedo = futureStates.length > 0;
  return { redo, canRedo };
}

export function useHistory() {
  const temporalStore = useProjectStore.temporal;
  const { undo, pastStates } = temporalStore.getState();
  const { redo, futureStates } = temporalStore.getState();
  const { clear } = temporalStore.getState();

  return {
    undo,
    redo,
    canUndo: pastStates.length > 0,
    canRedo: futureStates.length > 0,
    clear,
  };
}

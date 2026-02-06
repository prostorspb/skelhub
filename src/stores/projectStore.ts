/**
 * Project Store
 *
 * Manages project state with SKELCAD Engine integration.
 * Refactored to use slice-based architecture (ADR-0002).
 *
 * Key differences from nodeprint1:
 * - Connectors are generated via Engine API, not locally
 * - Profiles are loaded from Engine KB, not hardcoded
 * - STL export uses Engine, not OpenSCAD
 * - BOM uses Engine calculation, not local math
 */

import { create, useStore } from 'zustand';
import { persist } from 'zustand/middleware';
import { temporal } from 'zundo';

// Types
import type { ProjectStore, ProjectState, RodProfile } from './project/types';

// Initial state
import { initialState } from './project/initialState';

// Slices
import {
  createNodesSlice,
  createEdgesSlice,
  createArcsSlice,
  createConnectorsSlice,
  createPanelsSlice,
  createConstraintsSlice,
  createConstructionSlice,
  createProfilesSlice,
  createClusterSlice,
  createPatternsSlice,
  createSkeletonSlice,
  createReinforceSlice,
  createUtilsSlice,
  createBOMSlice,
  createFileIoSlice,
  createMultiProjectSlice,
} from './project/slices';

// ============================================
// Store Creation
// ============================================

export const useProjectStore = create<ProjectStore>()(
  persist(
    temporal(
      (set, get) => ({
        // Initial state
        ...initialState,

        // Compose all slices
        ...createNodesSlice(set, get),
        ...createEdgesSlice(set, get),
        ...createArcsSlice(set, get),
        ...createConnectorsSlice(set, get),
        ...createPanelsSlice(set, get),
        ...createConstraintsSlice(set, get),
        ...createConstructionSlice(set, get),
        ...createProfilesSlice(set, get),
        ...createClusterSlice(set, get),
        ...createPatternsSlice(set, get),
        ...createSkeletonSlice(set, get),
        ...createReinforceSlice(set, get),
        ...createUtilsSlice(set, get),
        ...createBOMSlice(set, get),
        ...createFileIoSlice(set, get),
        ...createMultiProjectSlice(set, get),
      }),
      {
        // Temporal options: only track geometry changes for undo/redo
        limit: 50,
        partialize: (state) => ({
          nodes: state.nodes,
          edges: state.edges,
          arcEdges: state.arcEdges,
          panels: state.panels,
          constraints: state.constraints,
          constructionLines: state.constructionLines,
          referencePoints: state.referencePoints,
        }),
        // Optimized equality: shallow reference comparison instead of JSON.stringify
        // Works because Zustand uses immutable updates (new object = changed)
        equality: (pastState, currentState) =>
          pastState.nodes === currentState.nodes &&
          pastState.edges === currentState.edges &&
          pastState.arcEdges === currentState.arcEdges &&
          pastState.panels === currentState.panels &&
          pastState.constraints === currentState.constraints &&
          pastState.constructionLines === currentState.constructionLines &&
          pastState.referencePoints === currentState.referencePoints,
      }
    ),
    {
      name: 'nodeprint-project',
      partialize: (state) => ({
        nodes: state.nodes,
        edges: state.edges,
        arcEdges: state.arcEdges,
        panels: state.panels,
        constraints: state.constraints,
        constructionLines: state.constructionLines,
        referencePoints: state.referencePoints,
        connectorConfig: state.connectorConfig,
        customProfiles: state.customProfiles,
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
export const selectArcEdges = (state: ProjectStore) => state.arcEdges;
export const selectConnectors = (state: ProjectStore) => state.connectors;
export const selectPanels = (state: ProjectStore) => state.panels;
export const selectConstraints = (state: ProjectStore) => state.constraints;
export const selectConstructionLines = (state: ProjectStore) => state.constructionLines;
export const selectReferencePoints = (state: ProjectStore) => state.referencePoints;
export const selectProfiles = (state: ProjectStore) => state.profiles;
export const selectCustomProfiles = (state: ProjectStore) => state.customProfiles;
export const selectIsLoading = (state: ProjectStore) =>
  state.isGeneratingConnectors || state.isExporting;
export const selectError = (state: ProjectStore) => state.lastError;
export const selectCurrentProjectId = (state: ProjectStore) => state.currentProjectId;
export const selectProjectName = (state: ProjectStore) => state.name;

// ============================================
// Hooks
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
// History Hooks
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

  // Subscribe to temporal store changes using useStore
  const pastStates = useStore(temporalStore, (s) => s.pastStates);
  const futureStates = useStore(temporalStore, (s) => s.futureStates);
  const undo = useStore(temporalStore, (s) => s.undo);
  const redo = useStore(temporalStore, (s) => s.redo);
  const clear = useStore(temporalStore, (s) => s.clear);

  return {
    undo,
    redo,
    canUndo: pastStates.length > 0,
    canRedo: futureStates.length > 0,
    clear,
  };
}

// ============================================
// File I/O Hooks
// ============================================

export function useProjectFileIO() {
  const exportState = useProjectStore((s) => s.exportProjectState);
  const importState = useProjectStore((s) => s.importProjectState);
  const download = useProjectStore((s) => s.downloadProjectFile);
  const loadFile = useProjectStore((s) => s.loadProjectFile);

  return {
    exportState,
    importState,
    downloadProjectFile: download,
    loadProjectFile: loadFile,
  };
}

// ============================================
// Debug Utilities
// ============================================

// Export store for debugging from browser console
// Usage: window.nodeprintDebug.exportState() or window.nodeprintDebug.download()
if (typeof window !== 'undefined') {
  (window as unknown as { nodeprintDebug: object }).nodeprintDebug = {
    getState: () => useProjectStore.getState(),
    exportState: () => useProjectStore.getState().exportProjectState(),
    download: (filename?: string) => useProjectStore.getState().downloadProjectFile(filename),
    shareUrl: () => useProjectStore.getState().getShareDataUrl(),
    logState: () => {
      const state = useProjectStore.getState().exportProjectState();
      console.log('NodePrint Project State:', state);
      console.log('JSON:', JSON.stringify(state, null, 2));
      return state;
    },
    // Auto-save to console every N seconds (for debugging)
    startAutoLog: (intervalSec = 10) => {
      const id = setInterval(() => {
        const state = useProjectStore.getState().exportProjectState();
        console.log(`[Auto-log ${new Date().toISOString()}] NodePrint State:`, state);
      }, intervalSec * 1000);
      console.log(`Auto-logging started (every ${intervalSec}s). Call window.nodeprintDebug.stopAutoLog(${id}) to stop.`);
      return id;
    },
    stopAutoLog: (id: number) => {
      clearInterval(id);
      console.log('Auto-logging stopped.');
    },
  };
}

// ============================================
// Re-exports for convenience
// ============================================

export type { ProjectStore, ProjectState, RodProfile };
export { initialState };

/**
 * Constraint Store
 *
 * Manages constraint-specific state and operations for Frame Mode.
 * Works in conjunction with projectStore (which holds the actual constraints).
 *
 * Responsibilities:
 * - Auto-constraint configuration
 * - Snap settings
 * - Constraint solver state
 * - Dimension display settings
 * - Constraint visibility toggles
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AutoConstraintConfig,
  ConstraintSolverResult,
  DimensionMeasureType,
  SnapResult,
  StockLengthConfig,
  GeometricConstraintType,
} from '../types/constraints';
import { DEFAULT_AUTO_CONSTRAINT_CONFIG } from '../types/constraints';
import type { Vector3, Node, Edge } from '../types';

// Import geometry functions from services (NPREF-701)
import {
  calculateEdgeLength as calcEdgeLength,
  calculateAngleBetweenEdges as calcAngleBetweenEdges,
  inferConstraintFromEdge as inferConstraint,
} from '../services/constraintService';
import {
  findBestSnap,
  findStockLengthSnap,
  type SnapConfig,
} from '../services/snapService';

// ============================================
// State Types
// ============================================

interface ConstraintStoreState {
  // Auto-constraint settings
  autoConstraintConfig: AutoConstraintConfig;

  // Snap settings
  snapEnabled: boolean;
  gridSnapEnabled: boolean;
  gridSize: number;  // mm
  polarSnapEnabled: boolean;
  polarSnapAngles: number[];  // degrees

  // Stock length settings
  stockLengthConfig: StockLengthConfig;

  // Constraint visibility
  showConstraints: boolean;
  showDimensions: boolean;
  showGrid: boolean;
  highlightConstraintedElements: boolean;

  // Active dimension tool state
  dimensionToolActive: boolean;
  activeDimensionType: DimensionMeasureType;

  // Solver state
  solverResult: ConstraintSolverResult | null;
  isSolving: boolean;

  // Current snap state (during drawing)
  currentSnap: SnapResult | null;
}

interface ConstraintStoreActions {
  // Auto-constraint config
  setAutoConstraintConfig: (config: Partial<AutoConstraintConfig>) => void;
  toggleAutoConstraints: () => void;

  // Snap settings
  setSnapEnabled: (enabled: boolean) => void;
  setGridSnapEnabled: (enabled: boolean) => void;
  setGridSize: (size: number) => void;
  setPolarSnapEnabled: (enabled: boolean) => void;
  setPolarSnapAngles: (angles: number[]) => void;

  // Stock length settings
  setStockLengthConfig: (config: Partial<StockLengthConfig>) => void;

  // Visibility toggles
  toggleConstraintVisibility: () => void;
  toggleDimensionVisibility: () => void;
  toggleGridVisibility: () => void;
  setShowConstraints: (show: boolean) => void;
  setShowDimensions: (show: boolean) => void;
  setShowGrid: (show: boolean) => void;

  // Dimension tool
  setDimensionToolActive: (active: boolean) => void;
  setActiveDimensionType: (type: DimensionMeasureType) => void;
  cycleDimensionType: () => void;

  // Solver
  setSolverResult: (result: ConstraintSolverResult | null) => void;
  setIsSolving: (solving: boolean) => void;

  // Snap
  setCurrentSnap: (snap: SnapResult | null) => void;

  // Constraint helpers
  inferConstraintFromEdge: (
    edge: Edge,
    nodes: Record<string, Node>
  ) => GeometricConstraintType | null;

  findSnapPoint: (
    cursorPosition: Vector3,
    nodes: Record<string, Node>,
    edges: Record<string, Edge>,
    excludeNodeIds?: string[]
  ) => SnapResult | null;

  calculateEdgeLength: (
    edge: Edge,
    nodes: Record<string, Node>
  ) => number;

  calculateAngleBetweenEdges: (
    edge1: Edge,
    edge2: Edge,
    nodes: Record<string, Node>
  ) => number | null;

  snapToStockLength: (length: number) => { snappedLength: number; difference: number } | null;
}

type ConstraintStore = ConstraintStoreState & ConstraintStoreActions;

// ============================================
// Initial State
// ============================================

const initialState: ConstraintStoreState = {
  autoConstraintConfig: DEFAULT_AUTO_CONSTRAINT_CONFIG,

  snapEnabled: true,
  gridSnapEnabled: false,
  gridSize: 10,
  polarSnapEnabled: true,
  polarSnapAngles: [0, 30, 45, 60, 90, 120, 135, 150, 180],

  stockLengthConfig: {
    enabled: true,
    snapThreshold: 5,  // mm
    stockLengths: [100, 150, 200, 250, 300, 400, 500, 600, 800, 1000],
    showSuggestion: true,
  },

  showConstraints: true,
  showDimensions: true,
  showGrid: true,
  highlightConstraintedElements: true,

  dimensionToolActive: false,
  activeDimensionType: 'direct',

  solverResult: null,
  isSolving: false,

  currentSnap: null,
};

// ============================================
// Store
// ============================================

export const useConstraintStore = create<ConstraintStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      // ========================================
      // Auto-constraint config
      // ========================================

      setAutoConstraintConfig: (config) => {
        set((state) => ({
          autoConstraintConfig: { ...state.autoConstraintConfig, ...config },
        }));
      },

      toggleAutoConstraints: () => {
        set((state) => ({
          autoConstraintConfig: {
            ...state.autoConstraintConfig,
            enabled: !state.autoConstraintConfig.enabled,
          },
        }));
      },

      // ========================================
      // Snap settings
      // ========================================

      setSnapEnabled: (enabled) => set({ snapEnabled: enabled }),
      setGridSnapEnabled: (enabled) => set({ gridSnapEnabled: enabled }),
      setGridSize: (size) => set({ gridSize: size }),
      setPolarSnapEnabled: (enabled) => set({ polarSnapEnabled: enabled }),
      setPolarSnapAngles: (angles) => set({ polarSnapAngles: angles }),

      // ========================================
      // Stock length settings
      // ========================================

      setStockLengthConfig: (config) => {
        set((state) => ({
          stockLengthConfig: { ...state.stockLengthConfig, ...config },
        }));
      },

      // ========================================
      // Visibility toggles
      // ========================================

      toggleConstraintVisibility: () => {
        set((state) => ({ showConstraints: !state.showConstraints }));
      },

      toggleDimensionVisibility: () => {
        set((state) => ({ showDimensions: !state.showDimensions }));
      },

      toggleGridVisibility: () => {
        set((state) => ({ showGrid: !state.showGrid }));
      },

      setShowConstraints: (show) => set({ showConstraints: show }),
      setShowDimensions: (show) => set({ showDimensions: show }),
      setShowGrid: (show) => set({ showGrid: show }),

      // ========================================
      // Dimension tool
      // ========================================

      setDimensionToolActive: (active) => set({ dimensionToolActive: active }),

      setActiveDimensionType: (type) => set({ activeDimensionType: type }),

      cycleDimensionType: () => {
        const types: DimensionMeasureType[] = ['direct', 'along_x', 'along_y', 'along_z'];
        set((state) => {
          const currentIndex = types.indexOf(state.activeDimensionType);
          const nextIndex = (currentIndex + 1) % types.length;
          return { activeDimensionType: types[nextIndex] };
        });
      },

      // ========================================
      // Solver
      // ========================================

      setSolverResult: (result) => set({ solverResult: result }),
      setIsSolving: (solving) => set({ isSolving: solving }),

      // ========================================
      // Snap
      // ========================================

      setCurrentSnap: (snap) => set({ currentSnap: snap }),

      // ========================================
      // Constraint helpers (delegating to services - NPREF-701)
      // ========================================

      inferConstraintFromEdge: (edge, nodes) => {
        const { autoConstraintConfig } = get();
        // Delegate to constraintService
        return inferConstraint(edge, nodes, {
          enabled: autoConstraintConfig.enabled,
          autoAlongAxis: autoConstraintConfig.autoAlongAxis,
          axisSnapThreshold: autoConstraintConfig.axisSnapThreshold,
        });
      },

      findSnapPoint: (cursorPosition, nodes, edges, excludeNodeIds = []) => {
        const { snapEnabled, autoConstraintConfig, gridSnapEnabled, gridSize } = get();
        if (!snapEnabled) return null;

        // Build snap config from store state
        const snapConfig: SnapConfig = {
          enabled: snapEnabled,
          nodeSnapEnabled: true,
          midpointSnapEnabled: true,
          edgeSnapEnabled: true,
          gridSnapEnabled,
          axisSnapEnabled: false,
          polarSnapEnabled: false,
          stockLengthSnapEnabled: false,
          nodeSnapRadius: autoConstraintConfig.pointSnapRadius,
          midpointSnapRadius: autoConstraintConfig.midpointSnapRadius,
          edgeSnapRadius: 10,
          axisSnapRadius: 8,
          gridSize,
          polarSnapAngles: [],
          polarSnapTolerance: 3,
          stockLengths: [],
          stockLengthSnapThreshold: 5,
        };

        // Delegate to snapService
        return findBestSnap(
          { cursor: cursorPosition, nodes, edges, excludeNodeIds },
          snapConfig
        );
      },

      calculateEdgeLength: (edge, nodes) => {
        // Delegate to constraintService
        return calcEdgeLength(edge, nodes);
      },

      calculateAngleBetweenEdges: (edge1, edge2, nodes) => {
        // Delegate to constraintService
        return calcAngleBetweenEdges(edge1, edge2, nodes);
      },

      snapToStockLength: (length) => {
        const { stockLengthConfig } = get();
        if (!stockLengthConfig.enabled) return null;

        // Build snap config for stock length
        const snapConfig: SnapConfig = {
          enabled: true,
          nodeSnapEnabled: false,
          midpointSnapEnabled: false,
          edgeSnapEnabled: false,
          gridSnapEnabled: false,
          axisSnapEnabled: false,
          polarSnapEnabled: false,
          stockLengthSnapEnabled: true,
          nodeSnapRadius: 0,
          midpointSnapRadius: 0,
          edgeSnapRadius: 0,
          axisSnapRadius: 0,
          gridSize: 0,
          polarSnapAngles: [],
          polarSnapTolerance: 0,
          stockLengths: stockLengthConfig.stockLengths,
          stockLengthSnapThreshold: stockLengthConfig.snapThreshold,
        };

        // Delegate to snapService
        return findStockLengthSnap(length, snapConfig);
      },
    }),
    {
      name: 'nodeprint-constraints',
      partialize: (state) => ({
        autoConstraintConfig: state.autoConstraintConfig,
        snapEnabled: state.snapEnabled,
        gridSnapEnabled: state.gridSnapEnabled,
        gridSize: state.gridSize,
        polarSnapEnabled: state.polarSnapEnabled,
        polarSnapAngles: state.polarSnapAngles,
        stockLengthConfig: state.stockLengthConfig,
        showConstraints: state.showConstraints,
        showDimensions: state.showDimensions,
        showGrid: state.showGrid,
      }),
    }
  )
);

// ============================================
// Selectors
// ============================================

export const selectAutoConstraintConfig = (state: ConstraintStore) => state.autoConstraintConfig;
export const selectSnapEnabled = (state: ConstraintStore) => state.snapEnabled;
export const selectGridSnapEnabled = (state: ConstraintStore) => state.gridSnapEnabled;
export const selectGridSize = (state: ConstraintStore) => state.gridSize;
export const selectShowConstraints = (state: ConstraintStore) => state.showConstraints;
export const selectShowDimensions = (state: ConstraintStore) => state.showDimensions;
export const selectShowGrid = (state: ConstraintStore) => state.showGrid;
export const selectDimensionToolActive = (state: ConstraintStore) => state.dimensionToolActive;
export const selectActiveDimensionType = (state: ConstraintStore) => state.activeDimensionType;
export const selectSolverResult = (state: ConstraintStore) => state.solverResult;
export const selectCurrentSnap = (state: ConstraintStore) => state.currentSnap;
export const selectStockLengthConfig = (state: ConstraintStore) => state.stockLengthConfig;

// ============================================
// Hooks
// ============================================

export function useConstraintSettings() {
  const autoConfig = useConstraintStore((s) => s.autoConstraintConfig);
  const setAutoConfig = useConstraintStore((s) => s.setAutoConstraintConfig);
  const toggleAuto = useConstraintStore((s) => s.toggleAutoConstraints);
  const showConstraints = useConstraintStore((s) => s.showConstraints);
  const toggleVisibility = useConstraintStore((s) => s.toggleConstraintVisibility);

  return {
    autoConfig,
    setAutoConfig,
    toggleAuto,
    showConstraints,
    toggleVisibility,
  };
}

export function useSnapSettings() {
  const snapEnabled = useConstraintStore((s) => s.snapEnabled);
  const setSnapEnabled = useConstraintStore((s) => s.setSnapEnabled);
  const gridSnapEnabled = useConstraintStore((s) => s.gridSnapEnabled);
  const setGridSnapEnabled = useConstraintStore((s) => s.setGridSnapEnabled);
  const gridSize = useConstraintStore((s) => s.gridSize);
  const setGridSize = useConstraintStore((s) => s.setGridSize);
  const currentSnap = useConstraintStore((s) => s.currentSnap);
  const findSnapPoint = useConstraintStore((s) => s.findSnapPoint);

  return {
    snapEnabled,
    setSnapEnabled,
    gridSnapEnabled,
    setGridSnapEnabled,
    gridSize,
    setGridSize,
    currentSnap,
    findSnapPoint,
  };
}

export function useGridSettings() {
  const showGrid = useConstraintStore((s) => s.showGrid);
  const setShowGrid = useConstraintStore((s) => s.setShowGrid);
  const toggleGrid = useConstraintStore((s) => s.toggleGridVisibility);
  const gridSize = useConstraintStore((s) => s.gridSize);
  const setGridSize = useConstraintStore((s) => s.setGridSize);
  const gridSnapEnabled = useConstraintStore((s) => s.gridSnapEnabled);
  const setGridSnapEnabled = useConstraintStore((s) => s.setGridSnapEnabled);

  return {
    showGrid,
    setShowGrid,
    toggleGrid,
    gridSize,
    setGridSize,
    gridSnapEnabled,
    setGridSnapEnabled,
  };
}

export function useDimensionTool() {
  const active = useConstraintStore((s) => s.dimensionToolActive);
  const setActive = useConstraintStore((s) => s.setDimensionToolActive);
  const measureType = useConstraintStore((s) => s.activeDimensionType);
  const setMeasureType = useConstraintStore((s) => s.setActiveDimensionType);
  const cycleMeasureType = useConstraintStore((s) => s.cycleDimensionType);
  const showDimensions = useConstraintStore((s) => s.showDimensions);
  const toggleDimensions = useConstraintStore((s) => s.toggleDimensionVisibility);

  return {
    active,
    setActive,
    measureType,
    setMeasureType,
    cycleMeasureType,
    showDimensions,
    toggleDimensions,
  };
}

export function useConstraintSolver() {
  const result = useConstraintStore((s) => s.solverResult);
  const isSolving = useConstraintStore((s) => s.isSolving);
  const setResult = useConstraintStore((s) => s.setSolverResult);
  const setIsSolving = useConstraintStore((s) => s.setIsSolving);

  return {
    result,
    isSolving,
    setResult,
    setIsSolving,
  };
}

export function useStockLengthSnap() {
  const config = useConstraintStore((s) => s.stockLengthConfig);
  const setConfig = useConstraintStore((s) => s.setStockLengthConfig);
  const snapToStock = useConstraintStore((s) => s.snapToStockLength);

  return {
    config,
    setConfig,
    snapToStock,
  };
}

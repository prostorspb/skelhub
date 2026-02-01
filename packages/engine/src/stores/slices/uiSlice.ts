/**
 * UI Slice
 *
 * Manages UI state for the frame editor: tool, selection, drawing plane.
 * This slice is for engine-related UI state only.
 */

import type { StateCreator } from 'zustand';

export type ToolType =
  | 'select'
  | 'draw'
  | 'delete'
  | 'rectangle'
  | 'polygon'
  | 'fillet'
  | 'dimension'
  | 'constraint'
  | 'reinforce';

export type DrawPlane = 'XZ' | 'XY' | 'YZ';

export type EditorModule = 'frame' | 'builder' | 'assembly' | 'preview';

export interface Selection {
  type: 'node' | 'edge' | 'connector' | 'panel';
  id: string;
}

export interface UISliceState {
  // Module & Tool
  activeModule: EditorModule;
  activeTool: ToolType;

  // Selection
  selection: Selection | null;
  highlightedNodeIds: string[];

  // Active profile for new edges
  activeProfileId: string | null;

  // Grid
  gridSnap: number;
  showGrid: boolean;

  // Drawing plane (for 3D sketch)
  drawPlane: DrawPlane;

  // Axis snap state (for visual guide)
  axisSnapEnabled: boolean;
  currentSnapAxis: 'X' | 'Y' | 'Z' | null;
  snapGuideStart: [number, number, number] | null;
  snapGuideEnd: [number, number, number] | null;

  // Cursor 3D position (for status bar)
  cursor3DPosition: [number, number, number] | null;

  // Manipulator state (to block GroundPlane clicks)
  isManipulatorHovered: boolean;

  // Construction mode (when active, new lines become construction lines)
  constructionMode: boolean;

  // Shape tool options
  polygonSides: number;
  rectangleIncludeDiagonals: boolean;
  rectangleIncludeCenter: boolean;
  shapeFromCenter: boolean;

  // Fillet tool state
  filletRadius: number;
  filletPreviewNodeId: string | null;
  filletFirstEdgeId: string | null;
  filletSecondEdgeId: string | null;
  filletCommonNodeId: string | null;

  // Reinforce tool state
  activeReinforcementEdgeId: string | null;
  reinforceCount: number;
  reinforceDiameterStart: number;
  reinforceDiameterEnd: number;
  reinforceConnectRings: boolean;
}

export interface UISliceActions {
  setModule: (module: EditorModule) => void;
  setTool: (tool: ToolType) => void;
  setSelection: (selection: Selection | null) => void;
  clearSelection: () => void;
  setHighlightedNodes: (nodeIds: string[]) => void;
  setActiveProfileId: (profileId: string | null) => void;
  setGridSnap: (snap: number) => void;
  setShowGrid: (show: boolean) => void;
  setDrawPlane: (plane: DrawPlane) => void;
  setAxisSnap: (enabled: boolean) => void;
  setSnapGuide: (axis: 'X' | 'Y' | 'Z' | null, start: [number, number, number] | null, end: [number, number, number] | null) => void;
  setCursor3DPosition: (position: [number, number, number] | null) => void;
  setManipulatorHovered: (hovered: boolean) => void;
  setConstructionMode: (mode: boolean) => void;
  setPolygonSides: (sides: number) => void;
  setRectangleOptions: (options: { includeDiagonals?: boolean; includeCenter?: boolean }) => void;
  setShapeFromCenter: (fromCenter: boolean) => void;
  setFilletRadius: (radius: number) => void;
  setFilletPreview: (nodeId: string | null) => void;
  setFilletEdges: (firstEdgeId: string | null, secondEdgeId: string | null, commonNodeId: string | null) => void;
  setFilletFirstEdge: (edgeId: string | null, commonNodeId: string | null) => void;
  setFilletSecondEdge: (edgeId: string | null) => void;
  // Reinforce tool
  setReinforceEdge: (edgeId: string | null) => void;
  updateReinforceCount: (count: number) => void;
  updateReinforceDiameters: (start: number, end: number) => void;
  setReinforceConnectRings: (connect: boolean) => void;
  clearReinforcement: () => void;
}

export type UISlice = UISliceState & UISliceActions;

const initialState: UISliceState = {
  activeModule: 'frame',
  activeTool: 'select',
  selection: null,
  highlightedNodeIds: [],
  activeProfileId: null,
  gridSnap: 10,
  showGrid: true,
  drawPlane: 'XZ',
  axisSnapEnabled: true,
  currentSnapAxis: null,
  snapGuideStart: null,
  snapGuideEnd: null,
  cursor3DPosition: null,
  isManipulatorHovered: false,
  constructionMode: false,
  polygonSides: 6,
  rectangleIncludeDiagonals: false,
  rectangleIncludeCenter: false,
  shapeFromCenter: true,
  filletRadius: 50,
  filletPreviewNodeId: null,
  filletFirstEdgeId: null,
  filletSecondEdgeId: null,
  filletCommonNodeId: null,
  activeReinforcementEdgeId: null,
  reinforceCount: 3,
  reinforceDiameterStart: 50,
  reinforceDiameterEnd: 50,
  reinforceConnectRings: false,
};

export const createUISlice: StateCreator<
  UISlice,
  [],
  [],
  UISlice
> = (set) => ({
  ...initialState,

  setModule: (module: EditorModule) => set({ activeModule: module }),

  setTool: (tool: ToolType) => set({ activeTool: tool, selection: null }),

  setSelection: (selection: Selection | null) => set({ selection }),

  clearSelection: () => set({ selection: null }),

  setHighlightedNodes: (nodeIds: string[]) => set({ highlightedNodeIds: nodeIds }),

  setActiveProfileId: (profileId: string | null) => set({ activeProfileId: profileId }),

  setGridSnap: (snap: number) => set({ gridSnap: snap }),

  setShowGrid: (show: boolean) => set({ showGrid: show }),

  setDrawPlane: (plane: DrawPlane) => set({ drawPlane: plane }),

  setAxisSnap: (enabled: boolean) => set({ axisSnapEnabled: enabled }),

  setSnapGuide: (
    axis: 'X' | 'Y' | 'Z' | null,
    start: [number, number, number] | null,
    end: [number, number, number] | null
  ) => set({
    currentSnapAxis: axis,
    snapGuideStart: start,
    snapGuideEnd: end,
  }),

  setCursor3DPosition: (position: [number, number, number] | null) => set({ cursor3DPosition: position }),

  setManipulatorHovered: (hovered: boolean) => set({ isManipulatorHovered: hovered }),

  setConstructionMode: (mode: boolean) => set({ constructionMode: mode }),

  setPolygonSides: (sides: number) => set({ polygonSides: sides }),

  setRectangleOptions: (options: { includeDiagonals?: boolean; includeCenter?: boolean }) => set((state) => ({
    rectangleIncludeDiagonals: options.includeDiagonals ?? state.rectangleIncludeDiagonals,
    rectangleIncludeCenter: options.includeCenter ?? state.rectangleIncludeCenter,
  })),

  setShapeFromCenter: (fromCenter: boolean) => set({ shapeFromCenter: fromCenter }),

  setFilletRadius: (radius: number) => set({ filletRadius: radius }),

  setFilletPreview: (nodeId: string | null) => set({ filletPreviewNodeId: nodeId }),

  setFilletEdges: (
    firstEdgeId: string | null,
    secondEdgeId: string | null,
    commonNodeId: string | null
  ) => set({
    filletFirstEdgeId: firstEdgeId,
    filletSecondEdgeId: secondEdgeId,
    filletCommonNodeId: commonNodeId,
  }),

  setFilletFirstEdge: (edgeId: string | null, commonNodeId: string | null) => set({
    filletFirstEdgeId: edgeId,
    filletCommonNodeId: commonNodeId,
    filletSecondEdgeId: null,
  }),

  setFilletSecondEdge: (edgeId: string | null) => set({
    filletSecondEdgeId: edgeId,
  }),

  // Reinforce tool actions
  setReinforceEdge: (edgeId: string | null) => set({ activeReinforcementEdgeId: edgeId }),

  updateReinforceCount: (count: number) => {
    const clampedCount = Math.max(2, Math.min(12, count));
    set({ reinforceCount: clampedCount });
  },

  updateReinforceDiameters: (start: number, end: number) => set({
    reinforceDiameterStart: Math.max(10, start),
    reinforceDiameterEnd: Math.max(10, end),
  }),

  setReinforceConnectRings: (connect: boolean) => set({ reinforceConnectRings: connect }),

  clearReinforcement: () => set({
    activeReinforcementEdgeId: null,
    reinforceCount: 3,
    reinforceDiameterStart: 50,
    reinforceDiameterEnd: 50,
    reinforceConnectRings: false,
  }),
});

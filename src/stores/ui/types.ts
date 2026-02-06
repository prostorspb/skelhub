/**
 * UI Store - Types
 *
 * Shared type definitions for UI store slices.
 */

import type { Language } from '../../locales';
import type { translations } from '../../locales';
import type { UnitSystem } from '../../utils/units';

// ============================================
// Basic Types
// ============================================

export type AppModule = 'home' | 'create' | 'frame' | 'builder' | 'assembly' | 'preview';
export type ToolType = 'select' | 'draw' | 'delete' | 'rectangle' | 'polygon' | 'fillet' | 'dimension' | 'constraint' | 'reinforce';
export type DrawPlane = 'XZ' | 'XY' | 'YZ';
export type PolygonSides = 3 | 4 | 5 | 6 | 8 | 12;
export type CameraView = 'top' | 'front' | 'right' | 'iso';
export type ZoomDirection = 'in' | 'out' | 'reset';
export type AIFlowStage = 'idle' | 'analyzing' | 'clarifying' | 'generating';
export type StudioViewMode = 'preview' | 'assembly';
export type AppTheme = 'light' | 'dark';
export type GenerationStage = 'idle' | 'generating' | 'ready' | 'refining' | 'error';

// ============================================
// Complex Types
// ============================================

export interface Selection {
  type: 'node' | 'edge' | 'connector' | 'panel';
  id: string;
}

export interface FocusTarget {
  type: 'node' | 'edge' | 'panel';
  id: string;
}

export interface ClarificationQuestion {
  question: string;
  fieldType: 'select' | 'number' | 'text';
  options: Array<{ label: string; value: string }>;
}

export interface AIFlowState {
  stage: AIFlowStage;
  originalPrompt: string;
  clarifications: ClarificationQuestion[];
  clarifiedAnswers: Record<string, string>;
  error: string | null;
}

export interface GenerationSession {
  query: string;
  originalQuery: string;
  refinements: string[];
  allResults: Array<{
    fileId: string;
    score: number;
    name?: string;
  }>;
  currentIndex: number;
  rejectedIds: string[];
  stage: GenerationStage;
  error: string | null;
  totalAvailable: number;
}

// ============================================
// State Types
// ============================================

export interface UIState {
  // Module & Tool
  activeModule: AppModule;
  activeTool: ToolType;

  // Selection
  selection: Selection | null;
  highlightedNodeIds: string[];
  focusTarget: FocusTarget | null;

  // Active profile
  activeProfileId: string | null;

  // Camera
  requestedView: CameraView | null;
  zoomRequest: ZoomDirection | null;
  focusRequest: boolean;

  // Language, Theme & Units
  language: Language;
  theme: AppTheme;
  unitSystem: UnitSystem;

  // Grid
  gridSnap: number;
  showGrid: boolean;

  // Drawing plane
  drawPlane: DrawPlane;

  // Axis snap
  axisSnapEnabled: boolean;
  currentSnapAxis: 'X' | 'Y' | 'Z' | null;
  snapGuideStart: [number, number, number] | null;
  snapGuideEnd: [number, number, number] | null;

  // Quick toolbar
  quickToolbarOpen: boolean;
  quickToolbarPosition: { x: number; y: number } | null;
  quickToolbarPinnedPosition: { x: number; y: number };

  // Cursor 3D position
  cursor3DPosition: [number, number, number] | null;

  // AI Generation
  aiFlowState: AIFlowState;

  // STL Import
  pendingSTLFile: File | null;
  importThreshold: number;
  isImporting: boolean;

  // Manipulator state
  isManipulatorHovered: boolean;

  // Construction mode
  constructionMode: boolean;

  // Profile favorites
  favoriteProfileIds: string[];
  isCustomProfileFormOpen: boolean;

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

  // Studio mode
  studioViewMode: StudioViewMode;
  studioFocusedConnector: number | null;
  studioHoveredConnector: number | null;
  studioHoveredRod: number | null;

  // Thingi10K Generation
  generationSession: GenerationSession | null;

  // Preview share ID
  previewShareId: string | null;

  // Reinforce tool state
  activeReinforcementEdgeId: string | null;
  reinforceCount: number;
  reinforceDiameterStart: number;
  reinforceDiameterEnd: number;
  reinforceConnectRings: boolean;
}

// ============================================
// Action Types
// ============================================

export interface NavigationActions {
  setActiveModule: (module: AppModule) => void;
  goToHome: () => void;
  goToCreate: () => void;
  goToPreview: (shareId: string) => void;
}

export interface ToolActions {
  setTool: (tool: ToolType) => void;
}

export interface SelectionActions {
  setSelection: (selection: Selection | null) => void;
  setHighlightedNodes: (ids: string[]) => void;
  clearSelection: () => void;
  setFocusTarget: (target: FocusTarget | null) => void;
}

export interface CameraActions {
  requestView: (view: CameraView) => void;
  clearViewRequest: () => void;
  requestZoom: (direction: ZoomDirection) => void;
  clearZoomRequest: () => void;
  requestFocusOnSelection: () => void;
  clearFocusRequest: () => void;
}

export interface PreferencesActions {
  setLanguage: (lang: Language) => void;
  setTheme: (theme: AppTheme) => void;
  toggleTheme: () => void;
  t: () => typeof translations.en;
  setUnitSystem: (system: UnitSystem) => void;
  toggleUnitSystem: () => void;
  setGridSnap: (snap: number) => void;
  toggleGrid: () => void;
  setDrawPlane: (plane: DrawPlane) => void;
  cyclePlane: () => void;
}

export interface AxisSnapActions {
  toggleAxisSnap: () => void;
  setAxisSnapState: (
    axis: 'X' | 'Y' | 'Z' | null,
    guideStart: [number, number, number] | null,
    guideEnd: [number, number, number] | null
  ) => void;
  clearAxisSnap: () => void;
}

export interface QuickToolbarActions {
  openQuickToolbar: (x: number, y: number) => void;
  closeQuickToolbar: () => void;
  toggleQuickToolbar: (x: number, y: number) => void;
  setQuickToolbarPinnedPosition: (position: { x: number; y: number }) => void;
}

export interface CursorActions {
  setCursor3DPosition: (position: [number, number, number] | null) => void;
}

export interface ProfileUiActions {
  setActiveProfileId: (profileId: string | null) => void;
  toggleFavorite: (profileId: string) => void;
  isFavorite: (profileId: string) => boolean;
  openCustomProfileForm: () => void;
  closeCustomProfileForm: () => void;
}

export interface AIFlowActions {
  setAIFlowStage: (stage: AIFlowStage) => void;
  setAIOriginalPrompt: (prompt: string) => void;
  setAIClarifications: (clarifications: ClarificationQuestion[]) => void;
  submitClarifications: (answers: Record<string, string>) => void;
  setAIError: (error: string | null) => void;
  resetAIFlow: () => void;
}

export interface STLImportActions {
  setPendingSTLFile: (file: File | null) => void;
  setImportThreshold: (threshold: number) => void;
  setIsImporting: (importing: boolean) => void;
}

export interface ManipulatorActions {
  setManipulatorHovered: (hovered: boolean) => void;
}

export interface ConstructionActions {
  toggleConstructionMode: () => void;
  setConstructionMode: (enabled: boolean) => void;
}

export interface ShapeToolActions {
  setPolygonSides: (sides: number) => void;
  setRectangleIncludeDiagonals: (include: boolean) => void;
  setRectangleIncludeCenter: (include: boolean) => void;
  toggleShapeFromCenter: () => void;
  setShapeFromCenter: (fromCenter: boolean) => void;
}

export interface FilletUiActions {
  setFilletRadius: (radius: number) => void;
  setFilletPreviewNode: (nodeId: string | null) => void;
  clearFilletPreview: () => void;
  setFilletFirstEdge: (edgeId: string | null, commonNodeId?: string | null) => void;
  setFilletSecondEdge: (edgeId: string | null) => void;
  clearFilletEdgeSelection: () => void;
}

export interface StudioActions {
  setStudioViewMode: (mode: StudioViewMode) => void;
  toggleStudioViewMode: () => void;
  setStudioFocusedConnector: (index: number | null) => void;
  setStudioHoveredConnector: (index: number | null) => void;
  setStudioHoveredRod: (index: number | null) => void;
}

export interface ReinforceUiActions {
  setReinforceEdge: (edgeId: string | null) => void;
  updateReinforceCount: (count: number) => void;
  updateReinforceDiameters: (start: number, end: number) => void;
  setReinforceConnectRings: (connect: boolean) => void;
  clearReinforcement: () => void;
}

export interface GenerationActions {
  startGeneration: (query: string) => void;
  setGenerationResults: (results: Array<{ fileId: string; score: number; name?: string }>) => void;
  setGenerationStage: (stage: GenerationStage) => void;
  setGenerationError: (error: string | null) => void;
  rejectCurrentAndNext: () => string | null;
  addRefinement: (text: string) => void;
  acceptGeneration: () => void;
  cancelGeneration: () => void;
  getCurrentResult: () => { fileId: string; score: number; name?: string } | null;
}

// Combined actions interface
export interface UIActions extends
  NavigationActions,
  ToolActions,
  SelectionActions,
  CameraActions,
  PreferencesActions,
  AxisSnapActions,
  QuickToolbarActions,
  CursorActions,
  ProfileUiActions,
  AIFlowActions,
  STLImportActions,
  ManipulatorActions,
  ConstructionActions,
  ShapeToolActions,
  FilletUiActions,
  StudioActions,
  ReinforceUiActions,
  GenerationActions {}

// Full store type
export type UIStore = UIState & UIActions;

// ============================================
// Slice Creator Type
// ============================================

export type SliceCreator<T> = (
  set: (fn: (state: UIStore) => Partial<UIStore>) => void,
  get: () => UIStore
) => T;

// Re-export for convenience
export type { Language, UnitSystem };

/**
 * UI Store
 *
 * Manages UI state: active module, tool, selection, language.
 * Refactored to use slice-based architecture (ADR-0002).
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// Types
import type { UIStore } from './ui/types';

// Initial state
import { initialState } from './ui/initialState';

// Slices
import {
  createNavigationSlice,
  createToolSlice,
  createSelectionSlice,
  createCameraSlice,
  createPreferencesSlice,
  createAxisSnapSlice,
  createQuickToolbarSlice,
  createCursorSlice,
  createProfileUiSlice,
  createAIFlowSlice,
  createSTLImportSlice,
  createManipulatorSlice,
  createConstructionSlice,
  createShapeToolSlice,
  createFilletUiSlice,
  createStudioSlice,
  createReinforceUiSlice,
  createGenerationSlice,
} from './ui/slices';

// ============================================
// Store Creation
// ============================================

export const useUIStore = create<UIStore>()(
  persist(
    (set, get) => ({
      // Initial state
      ...initialState,

      // Compose all slices
      ...createNavigationSlice(set, get),
      ...createToolSlice(set, get),
      ...createSelectionSlice(set, get),
      ...createCameraSlice(set, get),
      ...createPreferencesSlice(set, get),
      ...createAxisSnapSlice(set, get),
      ...createQuickToolbarSlice(set, get),
      ...createCursorSlice(set, get),
      ...createProfileUiSlice(set, get),
      ...createAIFlowSlice(set, get),
      ...createSTLImportSlice(set, get),
      ...createManipulatorSlice(set, get),
      ...createConstructionSlice(set, get),
      ...createShapeToolSlice(set, get),
      ...createFilletUiSlice(set, get),
      ...createStudioSlice(set, get),
      ...createReinforceUiSlice(set, get),
      ...createGenerationSlice(set, get),
    }),
    {
      name: 'nodeprint-ui',
      partialize: (state) => ({
        // Navigation state
        activeModule: state.activeModule,
        // User preferences
        language: state.language,
        theme: state.theme,
        unitSystem: state.unitSystem,
        gridSnap: state.gridSnap,
        showGrid: state.showGrid,
        drawPlane: state.drawPlane,
        axisSnapEnabled: state.axisSnapEnabled,
        activeProfileId: state.activeProfileId,
        importThreshold: state.importThreshold,
        favoriteProfileIds: state.favoriteProfileIds,
        polygonSides: state.polygonSides,
        rectangleIncludeDiagonals: state.rectangleIncludeDiagonals,
        rectangleIncludeCenter: state.rectangleIncludeCenter,
        shapeFromCenter: state.shapeFromCenter,
        filletRadius: state.filletRadius,
        quickToolbarPinnedPosition: state.quickToolbarPinnedPosition,
      }),
    }
  )
);

// ============================================
// Selectors
// ============================================

export const selectActiveModule = (state: UIStore) => state.activeModule;
export const selectActiveTool = (state: UIStore) => state.activeTool;
export const selectSelection = (state: UIStore) => state.selection;
export const selectLanguage = (state: UIStore) => state.language;
export const selectUnitSystem = (state: UIStore) => state.unitSystem;
export const selectConstructionMode = (state: UIStore) => state.constructionMode;

// ============================================
// Re-exports for convenience
// ============================================

export type {
  UIStore,
  UIState,
  AppModule,
  ToolType,
  DrawPlane,
  PolygonSides,
  CameraView,
  ZoomDirection,
  AIFlowStage,
  StudioViewMode,
  AppTheme,
  GenerationStage,
  Selection,
  FocusTarget,
  ClarificationQuestion,
  AIFlowState,
  GenerationSession,
} from './ui/types';

export { initialState } from './ui/initialState';

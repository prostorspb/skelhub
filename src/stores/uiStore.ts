/**
 * UI Store
 *
 * Manages UI state: active module, tool, selection, language.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Language } from '../locales';
import { translations } from '../locales';

// ============================================
// Types
// ============================================

export type AppModule = 'frame' | 'builder' | 'studio';
export type ToolType = 'select' | 'draw' | 'delete';
export type CameraView = 'top' | 'front' | 'right' | 'iso';
export type ZoomDirection = 'in' | 'out' | 'reset';
export type AIFlowStage = 'idle' | 'analyzing' | 'clarifying' | 'generating';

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

interface UIState {
  // Module & Tool
  activeModule: AppModule;
  activeTool: ToolType;

  // Selection
  selection: Selection | null;
  highlightedNodeIds: string[];

  // Focus target for FloatingEditor
  focusTarget: FocusTarget | null;

  // Active profile for new edges
  activeProfileId: string | null;

  // Camera
  requestedView: CameraView | null;
  zoomRequest: ZoomDirection | null;
  focusRequest: boolean;

  // Language
  language: Language;

  // Grid
  gridSnap: number;
  showGrid: boolean;

  // AI Generation
  aiFlowState: AIFlowState;

  // STL Import
  pendingSTLFile: File | null;
  importThreshold: number;
  isImporting: boolean;
}

interface UIActions {
  // Module
  setActiveModule: (module: AppModule) => void;

  // Tool
  setTool: (tool: ToolType) => void;

  // Selection
  setSelection: (selection: Selection | null) => void;
  setHighlightedNodes: (ids: string[]) => void;
  clearSelection: () => void;

  // Focus target for FloatingEditor
  setFocusTarget: (target: FocusTarget | null) => void;

  // Camera
  requestView: (view: CameraView) => void;
  clearViewRequest: () => void;
  requestZoom: (direction: ZoomDirection) => void;
  clearZoomRequest: () => void;
  requestFocusOnSelection: () => void;
  clearFocusRequest: () => void;

  // Language
  setLanguage: (lang: Language) => void;
  t: () => typeof translations.en;

  // Grid
  setGridSnap: (snap: number) => void;
  toggleGrid: () => void;

  // Profile
  setActiveProfileId: (profileId: string | null) => void;

  // AI Flow
  setAIFlowStage: (stage: AIFlowStage) => void;
  setAIOriginalPrompt: (prompt: string) => void;
  setAIClarifications: (clarifications: ClarificationQuestion[]) => void;
  submitClarifications: (answers: Record<string, string>) => void;
  setAIError: (error: string | null) => void;
  resetAIFlow: () => void;

  // STL Import
  setPendingSTLFile: (file: File | null) => void;
  setImportThreshold: (threshold: number) => void;
  setIsImporting: (importing: boolean) => void;
}

type UIStore = UIState & UIActions;

// ============================================
// Initial State
// ============================================

const initialAIFlowState: AIFlowState = {
  stage: 'idle',
  originalPrompt: '',
  clarifications: [],
  clarifiedAnswers: {},
  error: null,
};

const initialState: UIState = {
  activeModule: 'frame',
  activeTool: 'select',
  selection: null,
  highlightedNodeIds: [],
  focusTarget: null,
  activeProfileId: null,
  requestedView: null,
  zoomRequest: null,
  focusRequest: false,
  language: 'en',
  gridSnap: 10,
  showGrid: true,
  aiFlowState: initialAIFlowState,
  pendingSTLFile: null,
  importThreshold: 15,
  isImporting: false,
};

// ============================================
// Store
// ============================================

export const useUIStore = create<UIStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      setActiveModule: (module) => {
        set({
          activeModule: module,
          selection: null,
          activeTool: 'select',
          highlightedNodeIds: [],
          focusTarget: null,
        });
      },

      setTool: (tool) => {
        set({
          activeTool: tool,
          selection: tool === 'draw' ? get().selection : null,
          highlightedNodeIds: [],
          focusTarget: null,
        });
      },

      setSelection: (selection) => {
        set({ selection, highlightedNodeIds: [] });
      },

      setHighlightedNodes: (ids) => {
        set({ highlightedNodeIds: ids });
      },

      clearSelection: () => {
        set({ selection: null, highlightedNodeIds: [], focusTarget: null });
      },

      setFocusTarget: (target) => {
        set({ focusTarget: target });
      },

      requestView: (view) => {
        set({ requestedView: view });
      },

      clearViewRequest: () => {
        set({ requestedView: null });
      },

      requestZoom: (direction) => {
        set({ zoomRequest: direction });
      },

      clearZoomRequest: () => {
        set({ zoomRequest: null });
      },

      requestFocusOnSelection: () => {
        set({ focusRequest: true });
      },

      clearFocusRequest: () => {
        set({ focusRequest: false });
      },

      setLanguage: (lang) => {
        set({ language: lang });
      },

      t: () => {
        return translations[get().language];
      },

      setGridSnap: (snap) => {
        set({ gridSnap: snap });
      },

      toggleGrid: () => {
        set((state) => ({ showGrid: !state.showGrid }));
      },

      setActiveProfileId: (profileId) => {
        set({ activeProfileId: profileId });
      },

      // AI Flow actions
      setAIFlowStage: (stage) => {
        set((state) => ({
          aiFlowState: { ...state.aiFlowState, stage },
        }));
      },

      setAIOriginalPrompt: (prompt) => {
        set((state) => ({
          aiFlowState: { ...state.aiFlowState, originalPrompt: prompt },
        }));
      },

      setAIClarifications: (clarifications) => {
        set((state) => ({
          aiFlowState: { ...state.aiFlowState, clarifications, stage: 'clarifying' },
        }));
      },

      submitClarifications: (answers) => {
        set((state) => ({
          aiFlowState: { ...state.aiFlowState, clarifiedAnswers: answers },
        }));
      },

      setAIError: (error) => {
        set((state) => ({
          aiFlowState: { ...state.aiFlowState, error, stage: 'idle' },
        }));
      },

      resetAIFlow: () => {
        set({ aiFlowState: initialAIFlowState });
      },

      // STL Import actions
      setPendingSTLFile: (file) => {
        set({ pendingSTLFile: file });
      },

      setImportThreshold: (threshold) => {
        set({ importThreshold: threshold });
      },

      setIsImporting: (importing) => {
        set({ isImporting: importing });
      },
    }),
    {
      name: 'nodeprint-ui',
      partialize: (state) => ({
        language: state.language,
        gridSnap: state.gridSnap,
        showGrid: state.showGrid,
        activeProfileId: state.activeProfileId,
        importThreshold: state.importThreshold,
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

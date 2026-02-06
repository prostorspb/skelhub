/**
 * UI Store - Initial State
 *
 * Default values for UI state.
 */

import type { UIState, AIFlowState } from './types';
import type { Language } from '../../locales';
import { isLanguageSupported } from '../../constants/i18n';
import type { UnitSystem } from '../../utils/units';

// ============================================
// Language Initialization
// ============================================

const LANGUAGE_STORAGE_KEY = 'nodeprint-language';
const UNIT_SYSTEM_STORAGE_KEY = 'nodeprint-unit-system';

/**
 * Get initial language from localStorage or browser settings
 */
export function getInitialLanguage(): Language {
  if (typeof window === 'undefined') return 'en';

  // Try localStorage first
  const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
  if (stored && isLanguageSupported(stored)) {
    return stored;
  }

  // Try browser language
  const browserLang = navigator.language.split('-')[0];
  if (isLanguageSupported(browserLang)) {
    return browserLang;
  }

  // Default to English
  return 'en';
}

/**
 * Get initial unit system from localStorage or browser locale
 */
export function getInitialUnitSystem(): UnitSystem {
  if (typeof window === 'undefined') return 'metric';

  // Try localStorage first
  const stored = localStorage.getItem(UNIT_SYSTEM_STORAGE_KEY);
  if (stored === 'metric' || stored === 'imperial') {
    return stored;
  }

  // Try to infer from browser locale (US uses imperial)
  const locale = navigator.language;
  if (locale === 'en-US') {
    return 'imperial';
  }

  // Default to metric for everyone else
  return 'metric';
}

// ============================================
// Initial States
// ============================================

export const initialAIFlowState: AIFlowState = {
  stage: 'idle',
  originalPrompt: '',
  clarifications: [],
  clarifiedAnswers: {},
  error: null,
};

export const initialState: UIState = {
  // Module & Tool
  activeModule: 'home',
  activeTool: 'select',

  // Selection
  selection: null,
  highlightedNodeIds: [],
  focusTarget: null,

  // Active profile
  activeProfileId: null,

  // Camera
  requestedView: null,
  zoomRequest: null,
  focusRequest: false,

  // Language, Theme & Units
  language: getInitialLanguage(),
  theme: 'dark',
  unitSystem: getInitialUnitSystem(),

  // Grid
  gridSnap: 10,
  showGrid: true,

  // Drawing plane
  drawPlane: 'XZ',

  // Axis snap
  axisSnapEnabled: true,
  currentSnapAxis: null,
  snapGuideStart: null,
  snapGuideEnd: null,

  // Quick toolbar
  quickToolbarOpen: false,
  quickToolbarPosition: null,
  quickToolbarPinnedPosition: { x: 20, y: 100 },

  // Cursor 3D position
  cursor3DPosition: null,

  // AI Generation
  aiFlowState: initialAIFlowState,

  // STL Import
  pendingSTLFile: null,
  importThreshold: 15,
  isImporting: false,

  // Manipulator state
  isManipulatorHovered: false,

  // Construction mode
  constructionMode: false,

  // Profile favorites
  favoriteProfileIds: [],
  isCustomProfileFormOpen: false,

  // Shape tool options
  polygonSides: 6,
  rectangleIncludeDiagonals: false,
  rectangleIncludeCenter: false,
  shapeFromCenter: true,

  // Fillet tool state
  filletRadius: 15,
  filletPreviewNodeId: null,
  filletFirstEdgeId: null,
  filletSecondEdgeId: null,
  filletCommonNodeId: null,

  // Studio mode
  studioViewMode: 'preview',
  studioFocusedConnector: null,
  studioHoveredConnector: null,
  studioHoveredRod: null,

  // Thingi10K Generation
  generationSession: null,

  // Preview share ID
  previewShareId: null,

  // Reinforce tool state
  activeReinforcementEdgeId: null,
  reinforceCount: 3,
  reinforceDiameterStart: 10,
  reinforceDiameterEnd: 10,
  reinforceConnectRings: true,
};

// Export storage keys for use in slices
export { LANGUAGE_STORAGE_KEY, UNIT_SYSTEM_STORAGE_KEY };

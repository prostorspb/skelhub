/**
 * UI Store - Navigation Slice
 *
 * Module navigation actions.
 */

import type { SliceCreator, NavigationActions, AppModule } from '../types';

export const createNavigationSlice: SliceCreator<NavigationActions> = (set, _get) => ({
  setActiveModule: (module: AppModule) => {
    set(() => ({
      activeModule: module,
      selection: null,
      activeTool: 'select',
      highlightedNodeIds: [],
      focusTarget: null,
    }));
  },

  goToHome: () => {
    set(() => ({
      activeModule: 'home',
      selection: null,
      activeTool: 'select',
      highlightedNodeIds: [],
      focusTarget: null,
      generationSession: null,
      previewShareId: null,
    }));
  },

  goToCreate: () => {
    set(() => ({
      activeModule: 'create',
      selection: null,
      activeTool: 'select',
      highlightedNodeIds: [],
      focusTarget: null,
      previewShareId: null,
    }));
  },

  goToPreview: (shareId: string) => {
    set(() => ({
      activeModule: 'preview',
      previewShareId: shareId,
      selection: null,
      activeTool: 'select',
      highlightedNodeIds: [],
      focusTarget: null,
    }));
  },
});

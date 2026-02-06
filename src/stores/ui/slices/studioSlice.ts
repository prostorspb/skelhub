/**
 * UI Store - Studio Slice
 *
 * Studio mode state.
 */

import type { SliceCreator, StudioActions, StudioViewMode } from '../types';

export const createStudioSlice: SliceCreator<StudioActions> = (set, _get) => ({
  setStudioViewMode: (mode: StudioViewMode) => {
    set(() => ({ studioViewMode: mode }));
  },

  toggleStudioViewMode: () => {
    set((state) => ({
      studioViewMode: state.studioViewMode === 'preview' ? 'assembly' : 'preview',
    }));
  },

  setStudioFocusedConnector: (index: number | null) => {
    set(() => ({ studioFocusedConnector: index }));
  },

  setStudioHoveredConnector: (index: number | null) => {
    set(() => ({ studioHoveredConnector: index }));
  },

  setStudioHoveredRod: (index: number | null) => {
    set(() => ({ studioHoveredRod: index }));
  },
});

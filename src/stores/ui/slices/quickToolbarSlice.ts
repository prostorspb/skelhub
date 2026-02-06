/**
 * UI Store - Quick Toolbar Slice
 *
 * Quick toolbar state management.
 */

import type { SliceCreator, QuickToolbarActions } from '../types';

export const createQuickToolbarSlice: SliceCreator<QuickToolbarActions> = (set, _get) => ({
  openQuickToolbar: (x: number, y: number) => {
    set(() => ({
      quickToolbarOpen: true,
      quickToolbarPosition: { x, y },
    }));
  },

  closeQuickToolbar: () => {
    set(() => ({
      quickToolbarOpen: false,
      quickToolbarPosition: null,
    }));
  },

  toggleQuickToolbar: (x: number, y: number) => {
    set((state) => ({
      quickToolbarOpen: !state.quickToolbarOpen,
      quickToolbarPosition: state.quickToolbarOpen ? null : { x, y },
    }));
  },

  setQuickToolbarPinnedPosition: (position: { x: number; y: number }) => {
    set(() => ({ quickToolbarPinnedPosition: position }));
  },
});

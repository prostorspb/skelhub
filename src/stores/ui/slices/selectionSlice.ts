/**
 * UI Store - Selection Slice
 *
 * Selection and focus target management.
 */

import type { SliceCreator, SelectionActions, Selection, FocusTarget } from '../types';

export const createSelectionSlice: SliceCreator<SelectionActions> = (set, _get) => ({
  setSelection: (selection: Selection | null) => {
    set(() => ({ selection, highlightedNodeIds: [] }));
  },

  setHighlightedNodes: (ids: string[]) => {
    set(() => ({ highlightedNodeIds: ids }));
  },

  clearSelection: () => {
    set(() => ({ selection: null, highlightedNodeIds: [], focusTarget: null }));
  },

  setFocusTarget: (target: FocusTarget | null) => {
    set(() => ({ focusTarget: target }));
  },
});

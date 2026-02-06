/**
 * UI Store - Construction Slice
 *
 * Construction mode toggle.
 */

import type { SliceCreator, ConstructionActions } from '../types';

export const createConstructionSlice: SliceCreator<ConstructionActions> = (set, _get) => ({
  toggleConstructionMode: () => {
    set((state) => ({ constructionMode: !state.constructionMode }));
  },

  setConstructionMode: (enabled: boolean) => {
    set(() => ({ constructionMode: enabled }));
  },
});

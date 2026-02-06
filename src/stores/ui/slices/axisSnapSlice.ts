/**
 * UI Store - Axis Snap Slice
 *
 * Axis snap state for visual guides.
 */

import type { SliceCreator, AxisSnapActions } from '../types';

export const createAxisSnapSlice: SliceCreator<AxisSnapActions> = (set, _get) => ({
  toggleAxisSnap: () => {
    set((state) => ({ axisSnapEnabled: !state.axisSnapEnabled }));
  },

  setAxisSnapState: (
    axis: 'X' | 'Y' | 'Z' | null,
    guideStart: [number, number, number] | null,
    guideEnd: [number, number, number] | null
  ) => {
    set(() => ({
      currentSnapAxis: axis,
      snapGuideStart: guideStart,
      snapGuideEnd: guideEnd,
    }));
  },

  clearAxisSnap: () => {
    set(() => ({
      currentSnapAxis: null,
      snapGuideStart: null,
      snapGuideEnd: null,
    }));
  },
});

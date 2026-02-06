/**
 * UI Store - Cursor Slice
 *
 * 3D cursor position for status bar.
 */

import type { SliceCreator, CursorActions } from '../types';

export const createCursorSlice: SliceCreator<CursorActions> = (set, _get) => ({
  setCursor3DPosition: (position: [number, number, number] | null) => {
    set(() => ({ cursor3DPosition: position }));
  },
});

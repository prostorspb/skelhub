/**
 * UI Store - STL Import Slice
 *
 * STL import state.
 */

import type { SliceCreator, STLImportActions } from '../types';

export const createSTLImportSlice: SliceCreator<STLImportActions> = (set, _get) => ({
  setPendingSTLFile: (file: File | null) => {
    set(() => ({ pendingSTLFile: file }));
  },

  setImportThreshold: (threshold: number) => {
    set(() => ({ importThreshold: threshold }));
  },

  setIsImporting: (importing: boolean) => {
    set(() => ({ isImporting: importing }));
  },
});

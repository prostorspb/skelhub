/**
 * UI Store - Fillet UI Slice
 *
 * Fillet tool UI state.
 */

import type { SliceCreator, FilletUiActions } from '../types';

export const createFilletUiSlice: SliceCreator<FilletUiActions> = (set, _get) => ({
  setFilletRadius: (radius: number) => {
    set(() => ({ filletRadius: Math.max(1, Math.min(100, radius)) }));
  },

  setFilletPreviewNode: (nodeId: string | null) => {
    set(() => ({ filletPreviewNodeId: nodeId }));
  },

  clearFilletPreview: () => {
    set(() => ({ filletPreviewNodeId: null }));
  },

  setFilletFirstEdge: (edgeId: string | null, commonNodeId: string | null = null) => {
    set(() => ({
      filletFirstEdgeId: edgeId,
      filletSecondEdgeId: null,
      filletCommonNodeId: commonNodeId,
    }));
  },

  setFilletSecondEdge: (edgeId: string | null) => {
    set(() => ({ filletSecondEdgeId: edgeId }));
  },

  clearFilletEdgeSelection: () => {
    set(() => ({
      filletFirstEdgeId: null,
      filletSecondEdgeId: null,
      filletCommonNodeId: null,
    }));
  },
});

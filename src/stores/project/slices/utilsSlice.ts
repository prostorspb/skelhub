/**
 * Project Store - Utils Slice
 *
 * Utility operations and BOM generation.
 */

import type { SliceCreator, UtilsActions, BOMActions, Node, Edge } from '../types';
import { generateBOM } from '../../../services';
import { initialState } from '../initialState';

export const createUtilsSlice: SliceCreator<UtilsActions> = (set, get) => ({
  clearProject: () => {
    set(() => ({
      ...initialState,
      profiles: get().profiles,
      profilesLoaded: get().profilesLoaded,
      customProfiles: get().customProfiles,
    }));
  },

  setError: (error: string | null) => {
    set(() => ({ lastError: error }));
  },

  setGraph: (nodes: Record<string, Node>, edges: Record<string, Edge>) => {
    set(() => ({
      nodes,
      edges,
      arcEdges: {},
      panels: {},
      connectors: {},
      constraints: {},
      constructionLines: {},
      referencePoints: {},
    }));
  },
});

export const createBOMSlice: SliceCreator<BOMActions> = (set, get) => ({
  generateBOM: async () => {
    const { snapshotId } = get();

    if (!snapshotId) {
      set(() => ({ lastError: 'No active snapshot' }));
      return null;
    }

    try {
      const bom = await generateBOM(snapshotId);
      return bom;
    } catch (error) {
      console.error('Failed to generate BOM:', error);
      set(() => ({ lastError: 'Failed to generate BOM' }));
      return null;
    }
  },
});

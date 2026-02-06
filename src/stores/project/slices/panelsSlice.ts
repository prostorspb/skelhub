/**
 * Project Store - Panels Slice
 *
 * Panel CRUD operations.
 */

import type { SliceCreator, PanelActions, Panel } from '../types';

export const createPanelsSlice: SliceCreator<PanelActions> = (set, _get) => ({
  addPanel: (nodeIds: string[]) => {
    if (nodeIds.length < 3) {
      set(() => ({ lastError: 'Panel requires at least 3 nodes' }));
      return '';
    }

    const id = crypto.randomUUID();
    set((state) => ({
      panels: {
        ...state.panels,
        [id]: {
          id,
          nodeIds,
          thickness: 2,
          offset: 0,
          material: {
            type: 'printed',
            thickness: 2,
            color: '#FFFFFF',
          },
        },
      },
    }));
    return id;
  },

  updatePanel: (id: string, updates: Partial<Panel>) => {
    set((state) => ({
      panels: {
        ...state.panels,
        [id]: { ...state.panels[id], ...updates },
      },
    }));
  },

  deletePanel: (id: string) => {
    set((state) => {
      const newPanels = { ...state.panels };
      delete newPanels[id];
      return { panels: newPanels };
    });
  },
});

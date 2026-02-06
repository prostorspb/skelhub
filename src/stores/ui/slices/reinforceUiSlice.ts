/**
 * UI Store - Reinforce UI Slice
 *
 * Reinforce tool UI state.
 */

import type { SliceCreator, ReinforceUiActions } from '../types';

export const createReinforceUiSlice: SliceCreator<ReinforceUiActions> = (set, _get) => ({
  setReinforceEdge: (edgeId: string | null) => {
    set(() => ({ activeReinforcementEdgeId: edgeId }));
  },

  updateReinforceCount: (count: number) => {
    set(() => ({ reinforceCount: Math.max(2, Math.min(12, count)) }));
  },

  updateReinforceDiameters: (start: number, end: number) => {
    set(() => ({
      reinforceDiameterStart: Math.max(1, start),
      reinforceDiameterEnd: Math.max(1, end),
    }));
  },

  setReinforceConnectRings: (connect: boolean) => {
    set(() => ({ reinforceConnectRings: connect }));
  },

  clearReinforcement: () => {
    set(() => ({ activeReinforcementEdgeId: null }));
  },
});

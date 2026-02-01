/**
 * Reinforcements Slice
 *
 * Manages edge reinforcement groups: create, update, delete.
 * Reinforcement replaces a single edge with multiple parallel edges.
 */

import type { StateCreator } from 'zustand';
import type { Vector3 } from '@nodeprint/types';

// Reinforcement group stores all data needed to undo/redo
export interface ReinforcementGroup {
  id: string;
  originalEdge: {
    fromNodeId: string;
    toNodeId: string;
    fromPosition: Vector3;
    toPosition: Vector3;
    profileId: string;
  };
  count: number;
  diameterStart: number;
  diameterEnd: number;
  connectRings: boolean;
  nodeIds: string[];       // IDs of ring nodes
  edgeIds: string[];       // IDs of main edges (parallel to original)
  ringEdgeIds: string[];   // IDs of ring connection edges
  spokeEdgeIds: string[];  // IDs of spoke edges (connect center to ring)
  preservedStartNodeId?: string;
  preservedEndNodeId?: string;
}

export interface ReinforcementsSliceState {
  reinforcements: Record<string, ReinforcementGroup>;
}

export interface ReinforcementsSliceActions {
  addReinforcement: (group: ReinforcementGroup) => void;
  updateReinforcementGroup: (id: string, updates: Partial<ReinforcementGroup>) => void;
  deleteReinforcementGroup: (id: string) => void;
  getReinforcement: (id: string) => ReinforcementGroup | undefined;
}

export type ReinforcementsSlice = ReinforcementsSliceState & ReinforcementsSliceActions;

const initialState: ReinforcementsSliceState = {
  reinforcements: {},
};

export const createReinforcementsSlice: StateCreator<
  ReinforcementsSlice,
  [],
  [],
  ReinforcementsSlice
> = (set, get) => ({
  ...initialState,

  addReinforcement: (group: ReinforcementGroup) => {
    set((state) => ({
      reinforcements: {
        ...state.reinforcements,
        [group.id]: group,
      },
    }));
  },

  updateReinforcementGroup: (id: string, updates: Partial<ReinforcementGroup>) => {
    set((state) => ({
      reinforcements: {
        ...state.reinforcements,
        [id]: { ...state.reinforcements[id], ...updates },
      },
    }));
  },

  deleteReinforcementGroup: (id: string) => {
    set((state) => {
      const newReinforcements = { ...state.reinforcements };
      delete newReinforcements[id];
      return { reinforcements: newReinforcements };
    });
  },

  getReinforcement: (id: string) => {
    return get().reinforcements[id];
  },
});

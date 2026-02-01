/**
 * Nodes Slice
 *
 * Manages node state: add, update, delete, move operations.
 * This is a slice creator for use with vanilla Zustand store.
 */

import type { StateCreator } from 'zustand';
import type { Node, Vector3 } from '@nodeprint/types';

export interface NodesSliceState {
  nodes: Record<string, Node>;
}

export interface NodesSliceActions {
  addNode: (position: Vector3) => string;
  updateNode: (id: string, updates: Partial<Node>) => void;
  deleteNode: (id: string) => void;
  moveNode: (id: string, position: Vector3) => void;
  duplicateNode: (id: string) => string | null;
}

export type NodesSlice = NodesSliceState & NodesSliceActions;

const initialState: NodesSliceState = {
  nodes: {},
};

export const createNodesSlice: StateCreator<
  NodesSlice,
  [],
  [],
  NodesSlice
> = (set, get) => ({
  ...initialState,

  addNode: (position: Vector3) => {
    const id = crypto.randomUUID();
    set((state) => ({
      nodes: { ...state.nodes, [id]: { id, position } },
    }));
    return id;
  },

  updateNode: (id: string, updates: Partial<Node>) => {
    set((state) => ({
      nodes: {
        ...state.nodes,
        [id]: { ...state.nodes[id], ...updates },
      },
    }));
  },

  deleteNode: (id: string) => {
    set((state) => {
      const newNodes = { ...state.nodes };
      delete newNodes[id];
      return { nodes: newNodes };
    });
  },

  moveNode: (id: string, position: Vector3) => {
    set((state) => ({
      nodes: {
        ...state.nodes,
        [id]: { ...state.nodes[id], position },
      },
    }));
  },

  duplicateNode: (id: string) => {
    const { nodes } = get();
    const originalNode = nodes[id];

    if (!originalNode) return null;

    const newId = crypto.randomUUID();
    const offset: Vector3 = [20, 0, 20];
    const newPosition: Vector3 = [
      originalNode.position[0] + offset[0],
      originalNode.position[1] + offset[1],
      originalNode.position[2] + offset[2],
    ];

    set((state) => ({
      nodes: {
        ...state.nodes,
        [newId]: { id: newId, position: newPosition },
      },
    }));

    return newId;
  },
});

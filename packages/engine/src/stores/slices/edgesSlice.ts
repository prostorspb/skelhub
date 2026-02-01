/**
 * Edges Slice
 *
 * Manages edge state: add, update, delete operations.
 * Depends on NodesSlice for validation.
 */

import type { StateCreator } from 'zustand';
import type { Edge } from '@nodeprint/types';
import type { NodesSliceState } from './nodesSlice';

export interface EdgesSliceState {
  edges: Record<string, Edge>;
}

export interface EdgesSliceActions {
  addEdge: (fromNode: string, toNode: string, profileId: string) => string | null;
  updateEdge: (id: string, updates: Partial<Edge>) => void;
  deleteEdge: (id: string) => void;
}

export type EdgesSlice = EdgesSliceState & EdgesSliceActions;

// Dependencies - EdgesSlice needs access to nodes
type EdgesSliceDependencies = NodesSliceState;

const initialState: EdgesSliceState = {
  edges: {},
};

export const createEdgesSlice: StateCreator<
  EdgesSlice & EdgesSliceDependencies,
  [],
  [],
  EdgesSlice
> = (set, get) => ({
  ...initialState,

  addEdge: (fromNode: string, toNode: string, profileId: string) => {
    const { nodes, edges } = get();

    // Validate nodes exist
    if (!nodes[fromNode] || !nodes[toNode]) {
      return null;
    }

    // Prevent self-loops
    if (fromNode === toNode) {
      return null;
    }

    // Prevent duplicate edges
    for (const edge of Object.values(edges)) {
      if (
        (edge.fromNode === fromNode && edge.toNode === toNode) ||
        (edge.fromNode === toNode && edge.toNode === fromNode)
      ) {
        return null;
      }
    }

    const id = crypto.randomUUID();
    set((state) => ({
      edges: {
        ...state.edges,
        [id]: { id, fromNode, toNode, profileId },
      },
    }));
    return id;
  },

  updateEdge: (id: string, updates: Partial<Edge>) => {
    set((state) => ({
      edges: {
        ...state.edges,
        [id]: { ...state.edges[id], ...updates },
      },
    }));
  },

  deleteEdge: (id: string) => {
    set((state) => {
      const newEdges = { ...state.edges };
      delete newEdges[id];
      return { edges: newEdges };
    });
  },
});

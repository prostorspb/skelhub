/**
 * Project Store - Edges Slice
 *
 * Edge CRUD operations.
 */

import type { SliceCreator, EdgeActions, Edge } from '../types';

export const createEdgesSlice: SliceCreator<EdgeActions> = (set, get) => ({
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

      // Also delete constraints for this edge
      const newConstraints = { ...state.constraints };
      for (const [constraintId, constraint] of Object.entries(newConstraints)) {
        if (constraint.entityIds.includes(id)) {
          delete newConstraints[constraintId];
        }
      }

      return { edges: newEdges, constraints: newConstraints };
    });
  },
});

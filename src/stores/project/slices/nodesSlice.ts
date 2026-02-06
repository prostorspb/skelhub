/**
 * Project Store - Nodes Slice
 *
 * Node CRUD operations.
 */

import type { SliceCreator, NodeActions, Vector3 } from '../types';

export const createNodesSlice: SliceCreator<NodeActions> = (set, get) => ({
  addNode: (position: Vector3) => {
    const id = crypto.randomUUID();
    set((state) => ({
      nodes: { ...state.nodes, [id]: { id, position } },
    }));
    return id;
  },

  updateNode: (id: string, updates) => {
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

      // Delete connected edges
      const newEdges = { ...state.edges };
      for (const [edgeId, edge] of Object.entries(newEdges)) {
        if (edge.fromNode === id || edge.toNode === id) {
          delete newEdges[edgeId];
        }
      }

      // Delete connector for this node
      const newConnectors = { ...state.connectors };
      for (const [connId, conn] of Object.entries(newConnectors)) {
        if (conn.nodeIds.includes(id)) {
          delete newConnectors[connId];
        }
      }

      // Delete panels containing this node
      const newPanels = { ...state.panels };
      for (const [panelId, panel] of Object.entries(newPanels)) {
        if (panel.nodeIds.includes(id)) {
          delete newPanels[panelId];
        }
      }

      return {
        nodes: newNodes,
        edges: newEdges,
        connectors: newConnectors,
        panels: newPanels,
      };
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

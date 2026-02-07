/**
 * Project Store - Reinforce Slice
 *
 * Edge reinforcement operations.
 */

import type { SliceCreator, ReinforceActions, Edge, Node, ReinforcementGroup } from '../types';
import type { ReinforceEdgeParams } from '../../../services';
import {
  generateReinforcedEdges,
  calculateDefaultDiameter,
  getReinforceEdgeLength,
} from '../../../services';

export const createReinforceSlice: SliceCreator<ReinforceActions> = (set, get) => ({
  reinforceEdge: (edgeId, count, diameterStart, diameterEnd, connectRings) => {
    const { nodes, edges } = get();
    const edge = edges[edgeId];

    if (!edge) {
      set(() => ({ lastError: 'Edge not found' }));
      return null;
    }

    const fromNode = nodes[edge.fromNode];
    const toNode = nodes[edge.toNode];
    if (!fromNode || !toNode) {
      set(() => ({ lastError: 'Edge nodes not found' }));
      return null;
    }

    const profileId = edge.profileId;

    const params: ReinforceEdgeParams = {
      count,
      diameterStart,
      diameterEnd,
      profileId,
      connectRings,
    };

    const result = generateReinforcedEdges(edge, nodes, edges, params);

    if (!result) {
      set(() => ({ lastError: 'Failed to generate reinforced edges' }));
      return null;
    }

    const reinforcementId = `reinforce_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const reinforcementGroup: ReinforcementGroup = {
      id: reinforcementId,
      originalEdge: {
        fromNodeId: edge.fromNode,
        toNodeId: edge.toNode,
        fromPosition: fromNode.position,
        toPosition: toNode.position,
        profileId: edge.profileId,
      },
      count,
      diameterStart,
      diameterEnd,
      connectRings,
      nodeIds: [
        ...result.startNodes.map((n) => n.id),
        ...result.endNodes.map((n) => n.id),
      ],
      edgeIds: result.edges.map((e) => e.id),
      ringEdgeIds: result.ringEdges.map((e) => e.id),
      spokeEdgeIds: result.spokeEdges.map((e) => e.id),
      preservedStartNodeId: result.preservedNodeIds.includes(edge.fromNode) ? edge.fromNode : undefined,
      preservedEndNodeId: result.preservedNodeIds.includes(edge.toNode) ? edge.toNode : undefined,
    };

    set((state) => {
      const newNodes = { ...state.nodes };
      const newEdges = { ...state.edges };
      const newReinforcements = { ...state.reinforcements };

      delete newEdges[edgeId];

      if (!result.preservedNodeIds.includes(edge.fromNode)) {
        delete newNodes[edge.fromNode];
      }
      if (!result.preservedNodeIds.includes(edge.toNode)) {
        delete newNodes[edge.toNode];
      }

      for (const node of result.startNodes) {
        newNodes[node.id] = node;
      }
      for (const node of result.endNodes) {
        newNodes[node.id] = node;
      }

      for (const newEdge of result.edges) {
        newEdges[newEdge.id] = { ...newEdge, reinforcementId };
      }

      for (const ringEdge of result.ringEdges) {
        newEdges[ringEdge.id] = { ...ringEdge, reinforcementId };
      }

      for (const spokeEdge of result.spokeEdges) {
        newEdges[spokeEdge.id] = { ...spokeEdge, reinforcementId };
      }

      newReinforcements[reinforcementId] = reinforcementGroup;

      return {
        nodes: newNodes,
        edges: newEdges,
        reinforcements: newReinforcements,
        lastError: null,
      };
    });

    return { ...result, reinforcementId };
  },

  updateReinforcement: (reinforcementId, count, diameterStart, diameterEnd, connectRings) => {
    const { reinforcements } = get();
    const reinforcement = reinforcements[reinforcementId];

    if (!reinforcement) {
      set(() => ({ lastError: 'Reinforcement not found' }));
      return null;
    }

    // First delete existing
    set((state) => {
      const newNodes = { ...state.nodes };
      const newEdges = { ...state.edges };

      for (const eId of reinforcement.edgeIds) {
        delete newEdges[eId];
      }
      for (const eId of reinforcement.ringEdgeIds || []) {
        delete newEdges[eId];
      }
      for (const eId of reinforcement.spokeEdgeIds || []) {
        delete newEdges[eId];
      }

      for (const nodeId of reinforcement.nodeIds) {
        if (nodeId !== reinforcement.preservedStartNodeId &&
            nodeId !== reinforcement.preservedEndNodeId) {
          delete newNodes[nodeId];
        }
      }

      return { nodes: newNodes, edges: newEdges };
    });

    // Create temp edge for regeneration
    const tempEdge: Edge = {
      id: 'temp_reinforce',
      fromNode: reinforcement.preservedStartNodeId || 'temp_from',
      toNode: reinforcement.preservedEndNodeId || 'temp_to',
      profileId: reinforcement.originalEdge.profileId,
    };

    const tempNodes: Record<string, Node> = { ...get().nodes };
    if (!reinforcement.preservedStartNodeId) {
      tempNodes['temp_from'] = {
        id: 'temp_from',
        position: reinforcement.originalEdge.fromPosition,
      };
      tempEdge.fromNode = 'temp_from';
    }
    if (!reinforcement.preservedEndNodeId) {
      tempNodes['temp_to'] = {
        id: 'temp_to',
        position: reinforcement.originalEdge.toPosition,
      };
      tempEdge.toNode = 'temp_to';
    }

    const params: ReinforceEdgeParams = {
      count,
      diameterStart,
      diameterEnd,
      profileId: reinforcement.originalEdge.profileId,
      connectRings,
    };

    const result = generateReinforcedEdges(tempEdge, tempNodes, get().edges, params);

    if (!result) {
      set(() => ({ lastError: 'Failed to regenerate reinforcement' }));
      return null;
    }

    set((state) => {
      const newNodes = { ...state.nodes };
      const newEdges = { ...state.edges };
      const newReinforcements = { ...state.reinforcements };

      for (const node of result.startNodes) {
        newNodes[node.id] = node;
      }
      for (const node of result.endNodes) {
        newNodes[node.id] = node;
      }

      for (const newEdge of result.edges) {
        newEdges[newEdge.id] = { ...newEdge, reinforcementId };
      }

      for (const ringEdge of result.ringEdges) {
        newEdges[ringEdge.id] = { ...ringEdge, reinforcementId };
      }

      for (const spokeEdge of result.spokeEdges) {
        newEdges[spokeEdge.id] = { ...spokeEdge, reinforcementId };
      }

      newReinforcements[reinforcementId] = {
        ...reinforcement,
        count,
        diameterStart,
        diameterEnd,
        connectRings,
        nodeIds: [
          ...result.startNodes.map((n) => n.id),
          ...result.endNodes.map((n) => n.id),
        ],
        edgeIds: result.edges.map((e) => e.id),
        ringEdgeIds: result.ringEdges.map((e) => e.id),
        spokeEdgeIds: result.spokeEdges.map((e) => e.id),
      };

      return {
        nodes: newNodes,
        edges: newEdges,
        reinforcements: newReinforcements,
        lastError: null,
      };
    });

    return result;
  },

  deleteReinforcement: (reinforcementId) => {
    const { reinforcements } = get();
    const reinforcement = reinforcements[reinforcementId];

    if (!reinforcement) {
      set(() => ({ lastError: 'Reinforcement not found' }));
      return;
    }

    set((state) => {
      const newNodes = { ...state.nodes };
      const newEdges = { ...state.edges };
      const newReinforcements = { ...state.reinforcements };

      for (const eId of reinforcement.edgeIds) {
        delete newEdges[eId];
      }
      for (const eId of reinforcement.ringEdgeIds || []) {
        delete newEdges[eId];
      }
      for (const eId of reinforcement.spokeEdgeIds || []) {
        delete newEdges[eId];
      }

      for (const nodeId of reinforcement.nodeIds) {
        if (nodeId !== reinforcement.preservedStartNodeId &&
            nodeId !== reinforcement.preservedEndNodeId) {
          delete newNodes[nodeId];
        }
      }

      const originalEdgeId = `edge_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      let fromNodeId = reinforcement.preservedStartNodeId;
      if (!fromNodeId) {
        fromNodeId = `node_${Date.now()}_from`;
        newNodes[fromNodeId] = {
          id: fromNodeId,
          position: reinforcement.originalEdge.fromPosition,
        };
      }

      let toNodeId = reinforcement.preservedEndNodeId;
      if (!toNodeId) {
        toNodeId = `node_${Date.now()}_to`;
        newNodes[toNodeId] = {
          id: toNodeId,
          position: reinforcement.originalEdge.toPosition,
        };
      }

      newEdges[originalEdgeId] = {
        id: originalEdgeId,
        fromNode: fromNodeId,
        toNode: toNodeId,
        profileId: reinforcement.originalEdge.profileId,
      };

      delete newReinforcements[reinforcementId];

      return {
        nodes: newNodes,
        edges: newEdges,
        reinforcements: newReinforcements,
        lastError: null,
      };
    });
  },

  getReinforceDiameterDefault: (edgeId) => {
    const { nodes, edges } = get();
    const edge = edges[edgeId];

    if (!edge) return 10;

    const length = getReinforceEdgeLength(edge, nodes);
    return calculateDefaultDiameter(length);
  },
});

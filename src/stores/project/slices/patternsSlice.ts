/**
 * Project Store - Patterns Slice
 *
 * Pattern operations (linear array, radial array, mirror, grid).
 */

import type {
  SliceCreator,
  PatternActions,
  LinearArrayConfig,
  RadialArrayConfig,
  MirrorConfig,
  GridPatternConfig,
  Constraint,
} from '../types';
import {
  createLinearArray,
  createRadialArray,
  createMirror,
  createGridPattern,
} from '../../../services';

export const createPatternsSlice: SliceCreator<PatternActions> = (set, get) => ({
  applyLinearArray: (nodeIds: string[], edgeIds: string[], config: LinearArrayConfig) => {
    const { nodes, edges } = get();

    const sourceNodes = nodeIds.map(id => nodes[id]).filter(Boolean);
    const sourceEdges = edgeIds.map(id => edges[id]).filter(Boolean);

    if (sourceNodes.length === 0) {
      set(() => ({ lastError: 'No valid nodes selected for array' }));
      return null;
    }

    const result = createLinearArray(sourceNodes, sourceEdges, config);

    set((state) => {
      const newNodes = { ...state.nodes };
      const newEdges = { ...state.edges };
      const newNodeIds: string[] = [];

      for (const nodeData of result.nodes) {
        const id = crypto.randomUUID();
        newNodeIds.push(id);
        newNodes[id] = {
          id,
          position: nodeData.position as [number, number, number],
        };
      }

      for (const edgeData of result.edges) {
        const fromId = newNodeIds[edgeData.fromIndex];
        const toId = newNodeIds[edgeData.toIndex];
        if (fromId && toId) {
          const sourceEdge = edgeData.sourceEdgeId ? edges[edgeData.sourceEdgeId] : sourceEdges[0];
          const profileId = sourceEdge?.profileId || Object.values(state.profiles)[0]?.id || 'default';

          const id = crypto.randomUUID();
          newEdges[id] = { id, fromNode: fromId, toNode: toId, profileId };
        }
      }

      return { nodes: newNodes, edges: newEdges };
    });

    return result;
  },

  applyRadialArray: (nodeIds: string[], edgeIds: string[], config: RadialArrayConfig) => {
    const { nodes, edges } = get();

    const sourceNodes = nodeIds.map(id => nodes[id]).filter(Boolean);
    const sourceEdges = edgeIds.map(id => edges[id]).filter(Boolean);

    if (sourceNodes.length === 0) {
      set(() => ({ lastError: 'No valid nodes selected for radial array' }));
      return null;
    }

    const result = createRadialArray(sourceNodes, sourceEdges, config);

    set((state) => {
      const newNodes = { ...state.nodes };
      const newEdges = { ...state.edges };
      const newNodeIds: string[] = [];

      for (const nodeData of result.nodes) {
        const id = crypto.randomUUID();
        newNodeIds.push(id);
        newNodes[id] = {
          id,
          position: nodeData.position as [number, number, number],
        };
      }

      for (const edgeData of result.edges) {
        const fromId = newNodeIds[edgeData.fromIndex];
        const toId = newNodeIds[edgeData.toIndex];
        if (fromId && toId) {
          const sourceEdge = edgeData.sourceEdgeId ? edges[edgeData.sourceEdgeId] : sourceEdges[0];
          const profileId = sourceEdge?.profileId || Object.values(state.profiles)[0]?.id || 'default';

          const id = crypto.randomUUID();
          newEdges[id] = { id, fromNode: fromId, toNode: toId, profileId };
        }
      }

      return { nodes: newNodes, edges: newEdges };
    });

    return result;
  },

  applyMirror: (nodeIds: string[], edgeIds: string[], config: MirrorConfig) => {
    const { nodes, edges } = get();

    const sourceNodes = nodeIds.map(id => nodes[id]).filter(Boolean);
    const sourceEdges = edgeIds.map(id => edges[id]).filter(Boolean);

    if (sourceNodes.length === 0) {
      set(() => ({ lastError: 'No valid nodes selected for mirror' }));
      return null;
    }

    const result = createMirror(sourceNodes, sourceEdges, config);

    set((state) => {
      const newNodes = { ...state.nodes };
      const newEdges = { ...state.edges };
      const newConstraints = { ...state.constraints };
      const newNodeIds: string[] = [];

      for (const nodeData of result.nodes) {
        const id = crypto.randomUUID();
        newNodeIds.push(id);
        newNodes[id] = {
          id,
          position: nodeData.position as [number, number, number],
        };
      }

      for (const edgeData of result.edges) {
        const fromId = newNodeIds[edgeData.fromIndex];
        const toId = newNodeIds[edgeData.toIndex];
        if (fromId && toId) {
          const sourceEdge = edgeData.sourceEdgeId ? edges[edgeData.sourceEdgeId] : sourceEdges[0];
          const profileId = sourceEdge?.profileId || Object.values(state.profiles)[0]?.id || 'default';

          const id = crypto.randomUUID();
          newEdges[id] = { id, fromNode: fromId, toNode: toId, profileId };
        }
      }

      // Add symmetric constraints
      for (const constraintData of result.constraints) {
        if (constraintData.isNodeConstraint) {
          const originalNodeId = nodeIds[constraintData.entityIndices[0]];
          const mirroredNodeId = newNodeIds[constraintData.entityIndices[1]];
          if (originalNodeId && mirroredNodeId) {
            const cId = crypto.randomUUID();
            newConstraints[cId] = {
              id: cId,
              type: constraintData.type as 'SYMMETRIC',
              entityIds: [originalNodeId, mirroredNodeId],
              createdAt: Date.now(),
              auto: true,
            } as Constraint;
          }
        }
      }

      return { nodes: newNodes, edges: newEdges, constraints: newConstraints };
    });

    return result;
  },

  applyGridPattern: (nodeIds: string[], edgeIds: string[], config: GridPatternConfig) => {
    const { nodes, edges } = get();

    const sourceNodes = nodeIds.map(id => nodes[id]).filter(Boolean);
    const sourceEdges = edgeIds.map(id => edges[id]).filter(Boolean);

    if (sourceNodes.length === 0) {
      set(() => ({ lastError: 'No valid nodes selected for grid pattern' }));
      return null;
    }

    const result = createGridPattern(sourceNodes, sourceEdges, config);

    set((state) => {
      const newNodes = { ...state.nodes };
      const newEdges = { ...state.edges };
      const newNodeIds: string[] = [];

      for (const nodeData of result.nodes) {
        const id = crypto.randomUUID();
        newNodeIds.push(id);
        newNodes[id] = {
          id,
          position: nodeData.position as [number, number, number],
        };
      }

      for (const edgeData of result.edges) {
        const fromId = newNodeIds[edgeData.fromIndex];
        const toId = newNodeIds[edgeData.toIndex];
        if (fromId && toId) {
          const sourceEdge = edgeData.sourceEdgeId ? edges[edgeData.sourceEdgeId] : sourceEdges[0];
          const profileId = sourceEdge?.profileId || Object.values(state.profiles)[0]?.id || 'default';

          const id = crypto.randomUUID();
          newEdges[id] = { id, fromNode: fromId, toNode: toId, profileId };
        }
      }

      return { nodes: newNodes, edges: newEdges };
    });

    return result;
  },
});

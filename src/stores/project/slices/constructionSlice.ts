/**
 * Project Store - Construction Slice
 *
 * Construction lines and reference points for visual aids.
 */

import type { SliceCreator, ConstructionActions, Vector3, ReferencePoint } from '../types';

export const createConstructionSlice: SliceCreator<ConstructionActions> = (set, get) => ({
  addConstructionLine: (
    fromPoint: Vector3,
    toPoint: Vector3,
    fromNodeId?: string,
    toNodeId?: string
  ) => {
    const id = crypto.randomUUID();
    set((state) => ({
      constructionLines: {
        ...state.constructionLines,
        [id]: { id, fromPoint, toPoint, fromNodeId, toNodeId },
      },
    }));
    return id;
  },

  deleteConstructionLine: (id: string) => {
    set((state) => {
      const newLines = { ...state.constructionLines };
      delete newLines[id];
      return { constructionLines: newLines };
    });
  },

  addReferencePoint: (
    position: Vector3,
    sourceType?: ReferencePoint['sourceType'],
    sourceLineIds?: [string, string]
  ) => {
    const id = crypto.randomUUID();
    set((state) => ({
      referencePoints: {
        ...state.referencePoints,
        [id]: { id, position, sourceType, sourceLineIds },
      },
    }));
    return id;
  },

  deleteReferencePoint: (id: string) => {
    set((state) => {
      const newPoints = { ...state.referencePoints };
      delete newPoints[id];
      return { referencePoints: newPoints };
    });
  },

  convertConstructionLineToEdge: (lineId: string, profileId: string) => {
    const { constructionLines, nodes } = get();
    const line = constructionLines[lineId];
    if (!line) return null;

    let fromNodeId = line.fromNodeId;
    let toNodeId = line.toNodeId;

    if (!fromNodeId || !nodes[fromNodeId]) {
      fromNodeId = get().addNode(line.fromPoint);
    }
    if (!toNodeId || !nodes[toNodeId]) {
      toNodeId = get().addNode(line.toPoint);
    }

    const edgeId = get().addEdge(fromNodeId, toNodeId, profileId);

    if (edgeId) {
      get().deleteConstructionLine(lineId);
    }

    return edgeId;
  },

  convertReferencePointToNode: (pointId: string) => {
    const { referencePoints } = get();
    const point = referencePoints[pointId];
    if (!point) return null;

    const nodeId = get().addNode(point.position);
    get().deleteReferencePoint(pointId);

    return nodeId;
  },

  convertEdgeToConstructionLine: (edgeId: string) => {
    const { edges, nodes } = get();
    const edge = edges[edgeId];
    if (!edge) return null;

    const fromNode = nodes[edge.fromNode];
    const toNode = nodes[edge.toNode];
    if (!fromNode || !toNode) return null;

    const lineId = get().addConstructionLine(
      fromNode.position,
      toNode.position,
      edge.fromNode,
      edge.toNode
    );

    get().deleteEdge(edgeId);

    return lineId;
  },

  convertNodeToReferencePoint: (nodeId: string) => {
    const { nodes, edges } = get();
    const node = nodes[nodeId];
    if (!node) return null;

    const hasConnectedEdges = Object.values(edges).some(
      (e) => e.fromNode === nodeId || e.toNode === nodeId
    );
    if (hasConnectedEdges) {
      return null;
    }

    const pointId = get().addReferencePoint(node.position, 'manual');
    get().deleteNode(nodeId);

    return pointId;
  },
});

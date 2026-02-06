/**
 * Project Store - Arcs Slice
 *
 * Arc/fillet operations including complex geometry calculations.
 */

import type { SliceCreator, ArcActions, Vector3, ArcCurveType, Edge } from '../types';

export const createArcsSlice: SliceCreator<ArcActions> = (set, get) => ({
  getAdjacentEdges: (nodeId: string): Edge[] => {
    const { edges } = get();
    return Object.values(edges).filter(
      (e) => e.fromNode === nodeId || e.toNode === nodeId
    );
  },

  applyFillet: (nodeId: string, radius: number) => {
    const { nodes, edges, profiles, connectorConfig } = get();
    const node = nodes[nodeId];
    if (!node) return null;

    // Find all adjacent edges
    const adjacentEdges = Object.values(edges).filter(
      (e) => e.fromNode === nodeId || e.toNode === nodeId
    );

    if (adjacentEdges.length < 2) {
      console.warn('Fillet requires at least 2 adjacent edges');
      return null;
    }

    // Helper: get direction vector from node to the other end of an edge
    const getEdgeDirection = (edge: typeof adjacentEdges[0]) => {
      const otherId = edge.fromNode === nodeId ? edge.toNode : edge.fromNode;
      const other = nodes[otherId];
      if (!other) return null;
      const v: Vector3 = [
        other.position[0] - node.position[0],
        other.position[1] - node.position[1],
        other.position[2] - node.position[2],
      ];
      const len = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
      if (len < 0.001) return null;
      return {
        direction: [v[0] / len, v[1] / len, v[2] / len] as Vector3,
        length: len,
        otherId,
      };
    };

    // Get edge data with directions
    const edgeData = adjacentEdges.map(edge => ({
      edge,
      ...getEdgeDirection(edge),
    })).filter(d => d.direction !== null) as Array<{
      edge: typeof adjacentEdges[0];
      direction: Vector3;
      length: number;
      otherId: string;
    }>;

    if (edgeData.length < 2) {
      console.warn('Not enough valid edges for fillet');
      return null;
    }

    // Sort edges by angle in 3D (using spherical coordinates)
    const ref = edgeData[0].direction;
    const d0 = edgeData[0].direction;
    const d1 = edgeData[1].direction;
    const up: Vector3 = [
      d0[1] * d1[2] - d0[2] * d1[1],
      d0[2] * d1[0] - d0[0] * d1[2],
      d0[0] * d1[1] - d0[1] * d1[0],
    ];
    const upLen = Math.sqrt(up[0] * up[0] + up[1] * up[1] + up[2] * up[2]);

    const upNorm: Vector3 = upLen > 0.001
      ? [up[0] / upLen, up[1] / upLen, up[2] / upLen]
      : [0, 1, 0];

    const getAngle = (dir: Vector3) => {
      const dot = dir[0] * upNorm[0] + dir[1] * upNorm[1] + dir[2] * upNorm[2];
      const proj: Vector3 = [
        dir[0] - dot * upNorm[0],
        dir[1] - dot * upNorm[1],
        dir[2] - dot * upNorm[2],
      ];
      const projLen = Math.sqrt(proj[0] * proj[0] + proj[1] * proj[1] + proj[2] * proj[2]);
      if (projLen < 0.001) return 0;
      const projNorm: Vector3 = [proj[0] / projLen, proj[1] / projLen, proj[2] / projLen];

      const refDot = ref[0] * upNorm[0] + ref[1] * upNorm[1] + ref[2] * upNorm[2];
      const refProj: Vector3 = [
        ref[0] - refDot * upNorm[0],
        ref[1] - refDot * upNorm[1],
        ref[2] - refDot * upNorm[2],
      ];
      const refProjLen = Math.sqrt(refProj[0] * refProj[0] + refProj[1] * refProj[1] + refProj[2] * refProj[2]);
      if (refProjLen < 0.001) return 0;
      const refProjNorm: Vector3 = [refProj[0] / refProjLen, refProj[1] / refProjLen, refProj[2] / refProjLen];

      const cosAngle = projNorm[0] * refProjNorm[0] + projNorm[1] * refProjNorm[1] + projNorm[2] * refProjNorm[2];
      const cross: Vector3 = [
        projNorm[1] * refProjNorm[2] - projNorm[2] * refProjNorm[1],
        projNorm[2] * refProjNorm[0] - projNorm[0] * refProjNorm[2],
        projNorm[0] * refProjNorm[1] - projNorm[1] * refProjNorm[0],
      ];
      const sign = cross[0] * upNorm[0] + cross[1] * upNorm[1] + cross[2] * upNorm[2];
      return Math.atan2(sign, cosAngle);
    };

    const sortedEdgeData = [...edgeData].sort((a, b) => getAngle(a.direction) - getAngle(b.direction));

    // Calculate print diameter
    const tolerance = connectorConfig.tolerance || 0.2;
    const minWallThickness = 1.5;
    const wallRatio = 0.25;
    let maxRodDiameter = 6;
    for (const ed of sortedEdgeData) {
      const profile = profiles[ed.edge.profileId];
      if (profile) {
        maxRodDiameter = Math.max(maxRodDiameter, profile.outer_diameter);
      }
    }
    const wallThickness = connectorConfig.wallThickness > 0
      ? connectorConfig.wallThickness
      : Math.max(maxRodDiameter * wallRatio, minWallThickness);
    const printDiameter = maxRodDiameter + (tolerance + wallThickness) * 2;

    // Calculate minimum angle and max tangent length
    let minAngle = Math.PI;
    let minEdgeLength = Infinity;
    const n = sortedEdgeData.length;

    for (let i = 0; i < n; i++) {
      const curr = sortedEdgeData[i];
      const next = sortedEdgeData[(i + 1) % n];
      const dot = curr.direction[0] * next.direction[0] +
                  curr.direction[1] * next.direction[1] +
                  curr.direction[2] * next.direction[2];
      const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
      if (angle < minAngle) minAngle = angle;
      if (curr.length < minEdgeLength) minEdgeLength = curr.length;
    }

    if (minAngle < 0.1 || minAngle > Math.PI - 0.1) {
      console.warn('Angle too small or edges nearly parallel');
      return null;
    }

    const halfAngle = (Math.PI - minAngle) / 2;
    let tangentLength = radius / Math.tan(halfAngle);

    const maxTangentLength = minEdgeLength * 0.45;
    if (tangentLength > maxTangentLength) {
      tangentLength = maxTangentLength;
    }

    // Create tangent nodes and arcs
    const tangentNodeIds: string[] = [];
    const tangentPositions: Vector3[] = [];
    const arcIds: string[] = [];

    for (const ed of sortedEdgeData) {
      const tangentNodeId = crypto.randomUUID();
      tangentNodeIds.push(tangentNodeId);

      const tangentPos: Vector3 = [
        node.position[0] + ed.direction[0] * tangentLength,
        node.position[1] + ed.direction[1] * tangentLength,
        node.position[2] + ed.direction[2] * tangentLength,
      ];
      tangentPositions.push(tangentPos);
    }

    for (let i = 0; i < n; i++) {
      arcIds.push(crypto.randomUUID());
    }

    set((state) => {
      const newNodes = { ...state.nodes };
      for (let i = 0; i < n; i++) {
        newNodes[tangentNodeIds[i]] = {
          id: tangentNodeIds[i],
          position: tangentPositions[i],
        };
      }
      delete newNodes[nodeId];

      const newEdges = { ...state.edges };
      for (let i = 0; i < n; i++) {
        const ed = sortedEdgeData[i];
        if (ed.edge.fromNode === nodeId) {
          newEdges[ed.edge.id] = { ...ed.edge, fromNode: tangentNodeIds[i] };
        } else {
          newEdges[ed.edge.id] = { ...ed.edge, toNode: tangentNodeIds[i] };
        }
      }

      const newArcEdges = { ...state.arcEdges };
      for (let i = 0; i < n; i++) {
        const currIdx = i;
        const nextIdx = (i + 1) % n;

        const currDir = sortedEdgeData[currIdx].direction;
        const nextDir = sortedEdgeData[nextIdx].direction;

        const bisector: Vector3 = [
          (currDir[0] + nextDir[0]) / 2,
          (currDir[1] + nextDir[1]) / 2,
          (currDir[2] + nextDir[2]) / 2,
        ];
        const bisectorLen = Math.sqrt(
          bisector[0] * bisector[0] + bisector[1] * bisector[1] + bisector[2] * bisector[2]
        );

        let controlPoint: Vector3;
        if (bisectorLen > 0.001) {
          const bisectorNorm: Vector3 = [
            bisector[0] / bisectorLen,
            bisector[1] / bisectorLen,
            bisector[2] / bisectorLen,
          ];
          const dot = currDir[0] * nextDir[0] + currDir[1] * nextDir[1] + currDir[2] * nextDir[2];
          const pairAngle = Math.acos(Math.max(-1, Math.min(1, dot)));
          const pairHalfAngle = (Math.PI - pairAngle) / 2;

          const arcPeakDist = radius / Math.sin(pairHalfAngle);
          const controlPointDist = arcPeakDist - radius;

          controlPoint = [
            node.position[0] + bisectorNorm[0] * controlPointDist,
            node.position[1] + bisectorNorm[1] * controlPointDist,
            node.position[2] + bisectorNorm[2] * controlPointDist,
          ];
        } else {
          controlPoint = [...node.position];
        }

        newArcEdges[arcIds[i]] = {
          id: arcIds[i],
          type: 'arc' as const,
          fromNode: tangentNodeIds[currIdx],
          toNode: tangentNodeIds[nextIdx],
          originalNodeId: nodeId,
          radius,
          controlPoint,
          curveType: 'fillet' as const,
          printDiameter,
          adjacentEdgeIds: [sortedEdgeData[currIdx].edge.id, sortedEdgeData[nextIdx].edge.id] as [string, string],
        };
      }

      const newConnectors = { ...state.connectors };
      for (const [connId, conn] of Object.entries(newConnectors)) {
        if (conn.nodeIds.includes(nodeId)) {
          delete newConnectors[connId];
        }
      }

      return {
        nodes: newNodes,
        edges: newEdges,
        arcEdges: newArcEdges,
        connectors: newConnectors,
      };
    });

    return arcIds[0];
  },

  applyFilletBetweenEdges: (edge1Id: string, edge2Id: string, radius: number) => {
    const { nodes, edges, profiles, connectorConfig } = get();

    const edge1 = edges[edge1Id];
    const edge2 = edges[edge2Id];
    if (!edge1 || !edge2) {
      console.warn('One or both edges not found');
      return null;
    }

    const edge1Nodes = [edge1.fromNode, edge1.toNode];
    const edge2Nodes = [edge2.fromNode, edge2.toNode];
    const commonNodeId = edge1Nodes.find(n => edge2Nodes.includes(n));

    if (!commonNodeId) {
      console.warn('Edges do not share a common node');
      return null;
    }

    const node = nodes[commonNodeId];
    if (!node) {
      console.warn('Common node not found');
      return null;
    }

    const allAdjacentEdges = Object.values(edges).filter(
      (e) => e.fromNode === commonNodeId || e.toNode === commonNodeId
    );

    const keepNode = allAdjacentEdges.length > 2;

    const other1Id = edge1.fromNode === commonNodeId ? edge1.toNode : edge1.fromNode;
    const other2Id = edge2.fromNode === commonNodeId ? edge2.toNode : edge2.fromNode;
    const other1 = nodes[other1Id];
    const other2 = nodes[other2Id];
    if (!other1 || !other2) return null;

    const v1: Vector3 = [
      other1.position[0] - node.position[0],
      other1.position[1] - node.position[1],
      other1.position[2] - node.position[2],
    ];
    const v2: Vector3 = [
      other2.position[0] - node.position[0],
      other2.position[1] - node.position[1],
      other2.position[2] - node.position[2],
    ];

    const len1 = Math.sqrt(v1[0] * v1[0] + v1[1] * v1[1] + v1[2] * v1[2]);
    const len2 = Math.sqrt(v2[0] * v2[0] + v2[1] * v2[1] + v2[2] * v2[2]);

    const d1: Vector3 = [v1[0] / len1, v1[1] / len1, v1[2] / len1];
    const d2: Vector3 = [v2[0] / len2, v2[1] / len2, v2[2] / len2];

    const dot = d1[0] * d2[0] + d1[1] * d2[1] + d1[2] * d2[2];
    const angle = Math.acos(Math.max(-1, Math.min(1, dot)));

    if (angle < 0.1 || angle > Math.PI - 0.1) {
      console.warn('Angle too small or too large for fillet');
      return null;
    }

    const halfAngle = (Math.PI - angle) / 2;
    const tangentLength = radius / Math.tan(halfAngle);

    if (tangentLength > len1 * 0.9 || tangentLength > len2 * 0.9) {
      console.warn('Radius too large for edge lengths');
      return null;
    }

    const tangent1Pos: Vector3 = [
      node.position[0] + d1[0] * tangentLength,
      node.position[1] + d1[1] * tangentLength,
      node.position[2] + d1[2] * tangentLength,
    ];
    const tangent2Pos: Vector3 = [
      node.position[0] + d2[0] * tangentLength,
      node.position[1] + d2[1] * tangentLength,
      node.position[2] + d2[2] * tangentLength,
    ];

    const bisector: Vector3 = [
      (d1[0] + d2[0]) / 2,
      (d1[1] + d2[1]) / 2,
      (d1[2] + d2[2]) / 2,
    ];
    const bisectorLen = Math.sqrt(
      bisector[0] * bisector[0] + bisector[1] * bisector[1] + bisector[2] * bisector[2]
    );
    if (bisectorLen < 0.001) {
      console.warn('Cannot calculate bisector for fillet');
      return null;
    }
    const bisectorNorm: Vector3 = [
      bisector[0] / bisectorLen,
      bisector[1] / bisectorLen,
      bisector[2] / bisectorLen,
    ];

    const arcPeakDist = radius / Math.sin(halfAngle);
    const controlPoint: Vector3 = [
      node.position[0] + bisectorNorm[0] * (arcPeakDist - radius),
      node.position[1] + bisectorNorm[1] * (arcPeakDist - radius),
      node.position[2] + bisectorNorm[2] * (arcPeakDist - radius),
    ];

    const profile1 = profiles[edge1.profileId];
    const profile2 = profiles[edge2.profileId];
    const rodDiameter = Math.max(
      profile1?.outer_diameter || 6,
      profile2?.outer_diameter || 6
    );
    const tolerance = connectorConfig.tolerance || 0.2;
    const minWallThickness = 1.5;
    const wallRatio = 0.25;
    const wallThickness = connectorConfig.wallThickness > 0
      ? connectorConfig.wallThickness
      : Math.max(rodDiameter * wallRatio, minWallThickness);
    const printDiameter = rodDiameter + (tolerance + wallThickness) * 2;

    const arcId = crypto.randomUUID();
    const tangent1NodeId = crypto.randomUUID();
    const tangent2NodeId = crypto.randomUUID();

    set((state) => {
      const newNodes = {
        ...state.nodes,
        [tangent1NodeId]: { id: tangent1NodeId, position: tangent1Pos },
        [tangent2NodeId]: { id: tangent2NodeId, position: tangent2Pos },
      };

      if (!keepNode) {
        delete newNodes[commonNodeId];
      }

      const newEdges = { ...state.edges };
      if (edge1.fromNode === commonNodeId) {
        newEdges[edge1.id] = { ...edge1, fromNode: tangent1NodeId };
      } else {
        newEdges[edge1.id] = { ...edge1, toNode: tangent1NodeId };
      }
      if (edge2.fromNode === commonNodeId) {
        newEdges[edge2.id] = { ...edge2, fromNode: tangent2NodeId };
      } else {
        newEdges[edge2.id] = { ...edge2, toNode: tangent2NodeId };
      }

      const newArcEdges = {
        ...state.arcEdges,
        [arcId]: {
          id: arcId,
          type: 'arc' as const,
          fromNode: tangent1NodeId,
          toNode: tangent2NodeId,
          originalNodeId: commonNodeId,
          radius,
          controlPoint,
          curveType: 'fillet' as const,
          printDiameter,
          adjacentEdgeIds: [edge1.id, edge2.id] as [string, string],
        },
      };

      const newConnectors = { ...state.connectors };
      for (const [connId, conn] of Object.entries(newConnectors)) {
        if (conn.nodeIds.includes(commonNodeId)) {
          delete newConnectors[connId];
        }
      }

      return {
        nodes: newNodes,
        edges: newEdges,
        arcEdges: newArcEdges,
        connectors: newConnectors,
      };
    });

    return arcId;
  },

  addArcEdge: (
    fromNode: string,
    toNode: string,
    controlPoint: Vector3,
    curveType: ArcCurveType = 'bezier'
  ) => {
    const { nodes, profiles, edges } = get();

    if (!nodes[fromNode] || !nodes[toNode]) return null;
    if (fromNode === toNode) return null;

    const from = nodes[fromNode];
    const to = nodes[toNode];
    const midX = (from.position[0] + to.position[0]) / 2;
    const midY = (from.position[1] + to.position[1]) / 2;
    const midZ = (from.position[2] + to.position[2]) / 2;

    const dx = controlPoint[0] - midX;
    const dy = controlPoint[1] - midY;
    const dz = controlPoint[2] - midZ;
    const radius = Math.sqrt(dx * dx + dy * dy + dz * dz) * 2;

    let printDiameter = 6;
    const connectedEdges = Object.values(edges).filter(
      (e) =>
        e.fromNode === fromNode ||
        e.toNode === fromNode ||
        e.fromNode === toNode ||
        e.toNode === toNode
    );
    for (const edge of connectedEdges) {
      const profile = profiles[edge.profileId];
      if (profile) {
        printDiameter = Math.max(printDiameter, profile.outer_diameter);
      }
    }

    const id = crypto.randomUUID();
    set((state) => ({
      arcEdges: {
        ...state.arcEdges,
        [id]: {
          id,
          type: 'arc' as const,
          fromNode,
          toNode,
          originalNodeId: '',
          radius,
          controlPoint,
          curveType,
          printDiameter,
          adjacentEdgeIds: ['', ''] as [string, string],
        },
      },
    }));
    return id;
  },

  removeArcEdge: (arcId: string) => {
    const { arcEdges } = get();
    const arc = arcEdges[arcId];
    if (!arc) return;

    set((state) => {
      const newArcEdges = { ...state.arcEdges };
      delete newArcEdges[arcId];
      return { arcEdges: newArcEdges };
    });
  },

  updateArcRadius: (arcId: string, radius: number) => {
    const { arcEdges } = get();
    const arc = arcEdges[arcId];
    if (!arc) return;

    set((state) => ({
      arcEdges: {
        ...state.arcEdges,
        [arcId]: { ...state.arcEdges[arcId], radius },
      },
    }));
  },

  updateArcControlPoint: (arcId: string, controlPoint: Vector3) => {
    set((state) => ({
      arcEdges: {
        ...state.arcEdges,
        [arcId]: { ...state.arcEdges[arcId], controlPoint },
      },
    }));
  },
});

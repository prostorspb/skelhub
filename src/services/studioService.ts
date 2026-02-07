/**
 * Studio Service
 *
 * Helper functions for Studio mode data structures.
 * Provides ConnectorInfo and RodInfo for carousels and navigation.
 */

import * as THREE from 'three';
import type { Node, Edge, RodProfile, Vector3 } from '../types';

// ============================================
// Types
// ============================================

export interface ConnectorInfo {
  index: number;              // 1-based index for display
  nodeId: string;
  valence: number;            // number of connected edges
  position: Vector3;          // 3D position
  connectedEdgeIds: string[]; // IDs of connected edges
  portTypes: ('sleeve' | 'peg')[];  // port types
}

export interface RodInfo {
  index: number;              // 1-based index for display
  edgeId: string;
  length: number;             // mm
  profileId: string;
  profileName: string;
  profileColor: string;
  fromConnector: number;      // 1-based connector index
  toConnector: number;        // 1-based connector index
  fromNodeId: string;
  toNodeId: string;
}

// ============================================
// Connector Info
// ============================================

/**
 * Get list of connectors with full info for Studio mode.
 */
export function getConnectorInfoList(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>
): ConnectorInfo[] {
  const result: ConnectorInfo[] = [];
  let index = 1;

  // Sort nodes by position for consistent ordering
  const sortedNodes = Object.values(nodes).sort((a, b) => {
    // Sort by Z, then X, then Y
    if (a.position[2] !== b.position[2]) return a.position[2] - b.position[2];
    if (a.position[0] !== b.position[0]) return a.position[0] - b.position[0];
    return a.position[1] - b.position[1];
  });

  for (const node of sortedNodes) {
    const connectedEdges = Object.values(edges).filter(
      (e) => e.fromNode === node.id || e.toNode === node.id
    );

    if (connectedEdges.length === 0) continue;

    // Determine port types
    const portTypes: ('sleeve' | 'peg')[] = [];
    const connectedEdgeIds: string[] = [];

    for (const edge of connectedEdges) {
      connectedEdgeIds.push(edge.id);
      const profile = profiles[edge.profileId];
      if (profile) {
        const isTube = profile.form === 'tube' && profile.wall_thickness && profile.wall_thickness > 0;
        portTypes.push(isTube ? 'peg' : 'sleeve');
      } else {
        portTypes.push('sleeve');
      }
    }

    result.push({
      index,
      nodeId: node.id,
      valence: connectedEdges.length,
      position: node.position,
      connectedEdgeIds,
      portTypes,
    });

    index++;
  }

  return result;
}

// ============================================
// Rod Info
// ============================================

/**
 * Get list of rods with full info for Studio mode.
 */
export function getRodInfoList(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>,
  connectorInfoList: ConnectorInfo[]
): RodInfo[] {
  const result: RodInfo[] = [];
  let index = 1;

  // Create nodeId -> connector index map
  const nodeToConnectorIndex: Record<string, number> = {};
  for (const connector of connectorInfoList) {
    nodeToConnectorIndex[connector.nodeId] = connector.index;
  }

  // Sort edges by length for consistent ordering
  const sortedEdges = Object.values(edges).sort((a, b) => {
    const n1a = nodes[a.fromNode];
    const n2a = nodes[a.toNode];
    const n1b = nodes[b.fromNode];
    const n2b = nodes[b.toNode];

    if (!n1a || !n2a || !n1b || !n2b) return 0;

    const lenA = new THREE.Vector3(...n1a.position).distanceTo(new THREE.Vector3(...n2a.position));
    const lenB = new THREE.Vector3(...n1b.position).distanceTo(new THREE.Vector3(...n2b.position));

    return lenA - lenB;
  });

  for (const edge of sortedEdges) {
    const n1 = nodes[edge.fromNode];
    const n2 = nodes[edge.toNode];

    if (!n1 || !n2) continue;

    const p1 = new THREE.Vector3(...n1.position);
    const p2 = new THREE.Vector3(...n2.position);
    const length = Math.round(p1.distanceTo(p2));

    const profile = profiles[edge.profileId];
    const profileName = profile?.name || 'Unknown';
    const profileColor = profile?.color || '#94a3b8';

    const fromConnector = nodeToConnectorIndex[edge.fromNode] || 0;
    const toConnector = nodeToConnectorIndex[edge.toNode] || 0;

    result.push({
      index,
      edgeId: edge.id,
      length,
      profileId: edge.profileId,
      profileName,
      profileColor,
      fromConnector,
      toConnector,
      fromNodeId: edge.fromNode,
      toNodeId: edge.toNode,
    });

    index++;
  }

  return result;
}

// ============================================
// Stats
// ============================================

export interface StudioStats {
  connectorCount: number;
  connectorsByValence: Record<number, number>;
  rodCount: number;
  rodsByLength: Record<number, number>;
  totalLength: number;  // mm
}

/**
 * Get comprehensive stats for Studio mode.
 */
export function getStudioStats(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>
): StudioStats {
  const connectorsByValence: Record<number, number> = {};
  let connectorCount = 0;

  for (const node of Object.values(nodes)) {
    const connectedEdges = Object.values(edges).filter(
      (e) => e.fromNode === node.id || e.toNode === node.id
    );

    if (connectedEdges.length > 0) {
      const valence = connectedEdges.length;
      connectorsByValence[valence] = (connectorsByValence[valence] || 0) + 1;
      connectorCount++;
    }
  }

  const rodsByLength: Record<number, number> = {};
  let rodCount = 0;
  let totalLength = 0;

  for (const edge of Object.values(edges)) {
    const n1 = nodes[edge.fromNode];
    const n2 = nodes[edge.toNode];

    if (n1 && n2) {
      const p1 = new THREE.Vector3(...n1.position);
      const p2 = new THREE.Vector3(...n2.position);
      const length = Math.round(p1.distanceTo(p2));

      rodsByLength[length] = (rodsByLength[length] || 0) + 1;
      rodCount++;
      totalLength += length;
    }
  }

  return {
    connectorCount,
    connectorsByValence,
    rodCount,
    rodsByLength,
    totalLength,
  };
}

// ============================================
// Focus/Navigation
// ============================================

/**
 * Find connector by index.
 */
export function findConnectorByIndex(
  connectorInfoList: ConnectorInfo[],
  index: number
): ConnectorInfo | undefined {
  return connectorInfoList.find(c => c.index === index);
}

/**
 * Find rods connected to a connector.
 */
export function findRodsForConnector(
  rodInfoList: RodInfo[],
  connectorIndex: number
): RodInfo[] {
  return rodInfoList.filter(
    r => r.fromConnector === connectorIndex || r.toConnector === connectorIndex
  );
}

/**
 * Find connectors connected to a rod.
 */
export function findConnectorsForRod(
  connectorInfoList: ConnectorInfo[],
  rod: RodInfo
): [ConnectorInfo | undefined, ConnectorInfo | undefined] {
  const from = connectorInfoList.find(c => c.index === rod.fromConnector);
  const to = connectorInfoList.find(c => c.index === rod.toConnector);
  return [from, to];
}

/**
 * Connector Service
 *
 * Handles connector generation using SKELCAD Engine API.
 * Replaces local OpenSCAD generation (nodeprint1/exportService.ts).
 *
 * OLD (nodeprint1): generateOpenSCAD() → SCAD string → OpenSCAD → STL
 * NEW (Engine): generateConnector() → Engine API → B-Rep → STL
 */

import { getSkelcadClient, SkelcadError } from './skelcadClient';
import type {
  Node,
  Edge,
  RodProfile,
  CoreConfig,
  GenerateConnectorResponse,
  ConnectorStyle,
  PortConfig,
  Vector3,
} from '../types';

// ============================================
// Connector Generation
// ============================================

export interface ConnectorParams {
  coreConfig: CoreConfig;
  tolerance: number;
  style: ConnectorStyle;
}

const DEFAULT_CONNECTOR_PARAMS: ConnectorParams = {
  coreConfig: {
    type: 'sphere',
    size: 12,
  },
  tolerance: 0.2,
  style: 'simple',
};

/**
 * Generate a connector for a single node.
 *
 * Uses SKELCAD Engine API instead of local OpenSCAD generation.
 * Engine automatically computes ports from connected edges.
 */
export async function generateConnector(
  snapshotId: string,
  nodeId: string,
  params: Partial<ConnectorParams> = {}
): Promise<GenerateConnectorResponse> {
  const client = getSkelcadClient();
  const { coreConfig, tolerance } = { ...DEFAULT_CONNECTOR_PARAMS, ...params };

  const response = await client.generateConnector({
    snapshotId,
    nodeId,
    coreConfig,
    tolerance,
  });

  return response;
}

/**
 * Generate connectors for all nodes in a project.
 *
 * Returns results with warnings for problematic connectors.
 */
export async function generateAllConnectors(
  snapshotId: string,
  nodeIds: string[],
  params: Partial<ConnectorParams> = {}
): Promise<{
  results: GenerateConnectorResponse[];
  failed: Array<{ nodeId: string; error: string }>;
}> {
  const client = getSkelcadClient();
  const { coreConfig, tolerance } = { ...DEFAULT_CONNECTOR_PARAMS, ...params };

  const results: GenerateConnectorResponse[] = [];
  const failed: Array<{ nodeId: string; error: string }> = [];

  try {
    const responses = await client.generateAllConnectors(
      snapshotId,
      nodeIds,
      coreConfig,
      tolerance
    );
    results.push(...responses);
  } catch {
    // Fallback: generate one by one if batch fails
    for (const nodeId of nodeIds) {
      try {
        const response = await client.generateConnector({
          snapshotId,
          nodeId,
          coreConfig,
          tolerance,
        });
        results.push(response);
      } catch (e) {
        const message =
          e instanceof SkelcadError ? e.message : 'Unknown error';
        failed.push({ nodeId, error: message });
      }
    }
  }

  return { results, failed };
}

/**
 * Generate a connector with custom port configuration.
 *
 * Use this when you need explicit control over ports
 * (e.g., adding foot pads, wall mounts).
 */
export async function generateCustomConnector(
  snapshotId: string,
  nodeId: string,
  ports: PortConfig[],
  params: Partial<ConnectorParams> = {}
): Promise<GenerateConnectorResponse> {
  const client = getSkelcadClient();
  const { coreConfig, tolerance } = { ...DEFAULT_CONNECTOR_PARAMS, ...params };

  return client.generateConnector({
    snapshotId,
    nodeId,
    coreConfig,
    ports,
    tolerance,
  });
}

// ============================================
// Port Auto-Computation (for UI preview)
// ============================================

/**
 * Compute port directions for a node based on connected edges.
 *
 * This is a client-side preview function.
 * Engine does this automatically, but UI may need it for visualization.
 */
export function computePortDirections(
  node: Node,
  edges: Edge[],
  nodes: Record<string, Node>
): Vector3[] {
  const directions: Vector3[] = [];
  const nodePos = node.position;

  for (const edge of edges) {
    if (edge.fromNode !== node.id && edge.toNode !== node.id) {
      continue;
    }

    const otherId = edge.fromNode === node.id ? edge.toNode : edge.fromNode;
    const otherNode = nodes[otherId];
    if (!otherNode) continue;

    // Direction from node to connected node
    const dx = otherNode.position[0] - nodePos[0];
    const dy = otherNode.position[1] - nodePos[1];
    const dz = otherNode.position[2] - nodePos[2];

    const length = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (length < 0.001) continue;

    directions.push([dx / length, dy / length, dz / length]);
  }

  return directions;
}

/**
 * Determine connection type (sleeve/peg) based on profile.
 *
 * Tube profiles → peg (connector inserts into tube)
 * Solid profiles → sleeve (rod inserts into connector)
 */
export function determineConnectionType(
  profile: RodProfile
): 'external_sleeve' | 'internal_peg' {
  if (profile.form === 'tube' && profile.wall_thickness) {
    return 'internal_peg';
  }
  return 'external_sleeve';
}

// ============================================
// Cluster Detection (Super-Connectors)
// ============================================

/**
 * Detect clusters of nodes that are close together.
 *
 * Nodes within threshold distance are grouped into super-connectors.
 * Engine handles the actual geometry merging.
 *
 * @param customThreshold - Override threshold (mm). If not provided, uses 2.5x rod diameter.
 */
export function detectClusters(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>,
  customThreshold?: number
): string[][] {
  const unionFind = new Map<string, string>();
  const nodeIds = Object.keys(nodes);

  // Initialize each node as its own parent
  nodeIds.forEach((id) => unionFind.set(id, id));

  const find = (id: string): string => {
    if (unionFind.get(id) !== id) {
      unionFind.set(id, find(unionFind.get(id)!));
    }
    return unionFind.get(id)!;
  };

  const union = (id1: string, id2: string) => {
    const root1 = find(id1);
    const root2 = find(id2);
    if (root1 !== root2) {
      unionFind.set(root1, root2);
    }
  };

  // Merge nodes connected by short edges
  for (const edge of Object.values(edges)) {
    const profile = profiles[edge.profileId];
    if (!profile) continue;

    const n1 = nodes[edge.fromNode];
    const n2 = nodes[edge.toNode];
    if (!n1 || !n2) continue;

    const dx = n2.position[0] - n1.position[0];
    const dy = n2.position[1] - n1.position[1];
    const dz = n2.position[2] - n1.position[2];
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

    // Use custom threshold or calculate from rod diameter
    const threshold = customThreshold ?? Math.max(profile.outer_diameter * 2.5, 20.0);
    if (dist < threshold) {
      union(edge.fromNode, edge.toNode);
    }
  }

  // Group by cluster root
  const clusters: Record<string, string[]> = {};
  nodeIds.forEach((id) => {
    const root = find(id);
    if (!clusters[root]) clusters[root] = [];
    clusters[root].push(id);
  });

  return Object.values(clusters);
}

/**
 * Check if an edge is internal to a cluster.
 *
 * Internal edges don't need separate rods - they're part of the connector.
 */
export function isInternalEdge(
  edge: Edge,
  clusters: string[][]
): boolean {
  for (const cluster of clusters) {
    if (cluster.includes(edge.fromNode) && cluster.includes(edge.toNode)) {
      return true;
    }
  }
  return false;
}

// ============================================
// Connector Preview Geometry (Client-Side)
// ============================================

/**
 * Generate simple preview geometry for connector visualization.
 *
 * This is NOT for export - just for UI preview while Engine generates real geometry.
 * Returns parameters for Three.js SphereGeometry/BoxGeometry.
 */
export interface PreviewGeometry {
  type: 'sphere' | 'box';
  position: Vector3;
  size: number;
  ports: Array<{
    direction: Vector3;
    length: number;
    radius: number;
  }>;
}

export function generatePreviewGeometry(
  node: Node,
  edges: Edge[],
  nodes: Record<string, Node>,
  profiles: Record<string, RodProfile>,
  coreConfig: CoreConfig
): PreviewGeometry {
  const directions = computePortDirections(node, edges, nodes);

  const ports = directions.map((dir) => {
    // Find the edge for this direction to get profile
    const edge = edges.find(
      (e) =>
        (e.fromNode === node.id || e.toNode === node.id) &&
        matchesDirection(node, nodes, e, dir)
    );

    const profile = edge ? profiles[edge.profileId] : null;
    const radius = profile ? profile.outer_diameter / 2 : coreConfig.size / 4;

    return {
      direction: dir,
      length: coreConfig.size,
      radius,
    };
  });

  return {
    type: coreConfig.type === 'cube' ? 'box' : 'sphere',
    position: node.position,
    size: coreConfig.size,
    ports,
  };
}

function matchesDirection(
  node: Node,
  nodes: Record<string, Node>,
  edge: Edge,
  direction: Vector3
): boolean {
  const otherId = edge.fromNode === node.id ? edge.toNode : edge.fromNode;
  const otherNode = nodes[otherId];
  if (!otherNode) return false;

  const dx = otherNode.position[0] - node.position[0];
  const dy = otherNode.position[1] - node.position[1];
  const dz = otherNode.position[2] - node.position[2];
  const length = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (length < 0.001) return false;

  const nx = dx / length;
  const ny = dy / length;
  const nz = dz / length;

  // Dot product should be close to 1 for matching direction
  const dot = nx * direction[0] + ny * direction[1] + nz * direction[2];
  return dot > 0.99;
}

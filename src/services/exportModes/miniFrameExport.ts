/**
 * Mini-Frame Export Mode
 *
 * Exports all connectors in a scaled-down frame position.
 * The printed model serves as a physical assembly instruction.
 *
 * Algorithm:
 * 1. Calculate scale factor to achieve minimum edge length
 * 2. Scale all node positions relative to centroid
 * 3. Generate connector geometry at scaled positions
 * 4. Merge all meshes into single STL
 */

import * as THREE from 'three';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildConnectorMesh } from '../connectorCSG';
import type { Node, Edge, RodProfile, CoreConfig } from '../../types';

// ============================================
// Types
// ============================================

export interface MiniFrameOptions {
  minEdgeLength: number;  // Minimum distance between connectors (default: 15mm)
  preserveProportions: boolean;  // Keep original frame proportions
}

export interface MiniFrameExportConfig {
  coreConfig: CoreConfig;
  tolerance: number;
  wallThickness?: number;
  insertionDepth?: number;
  gripLength?: number;
}

const DEFAULT_OPTIONS: MiniFrameOptions = {
  minEdgeLength: 15,
  preserveProportions: true,
};

// ============================================
// Main Export Function
// ============================================

/**
 * Export connectors as mini-frame assembly.
 */
export function exportMiniFrame(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>,
  config: MiniFrameExportConfig,
  options: Partial<MiniFrameOptions> = {}
): Blob {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  // 1. Find minimum edge length in original frame
  const originalMinEdge = findMinEdgeLength(nodes, edges);
  if (originalMinEdge === 0) {
    throw new Error('No edges in frame');
  }

  // 2. Calculate scale factor
  const scaleFactor = opts.minEdgeLength / originalMinEdge;

  // 3. Find centroid
  const centroid = computeCentroid(nodes);

  // 4. Scale positions
  const scaledNodes = scalePositions(nodes, centroid, scaleFactor);

  // 5. Calculate port lengths for each edge (gap of 1mm between port ends)
  const PORT_GAP = 1; // mm gap between port ends
  const portLengthByEdge: Record<string, number> = {};

  for (const edge of Object.values(edges)) {
    const node1 = scaledNodes[edge.fromNode];
    const node2 = scaledNodes[edge.toNode];
    if (node1 && node2) {
      const p1 = new THREE.Vector3(...node1.position);
      const p2 = new THREE.Vector3(...node2.position);
      const edgeLength = p1.distanceTo(p2);
      // Port length = (edge length - gap) / 2, minus some margin for core
      const portLength = Math.max((edgeLength - PORT_GAP) / 2 - 3, 2); // -3 for core radius margin, min 2mm
      portLengthByEdge[edge.id] = portLength;
    }
  }

  // 6. Generate connector geometries at scaled positions
  const geometries: THREE.BufferGeometry[] = [];

  for (const node of Object.values(scaledNodes)) {
    // Find connected edges for this node
    const connectedEdges = Object.values(edges).filter(
      (e) => e.fromNode === node.id || e.toNode === node.id
    );

    if (connectedEdges.length === 0) continue;

    // Build connector geometry with per-edge port lengths
    const connectorGeom = buildConnectorMesh({
      node,
      connectedEdges,
      nodes: scaledNodes,
      profiles,
      coreConfig: config.coreConfig,
      globalTolerance: config.tolerance,
      globalWallThickness: config.wallThickness,
      portLengthByEdge, // Pass calculated port lengths
    });

    // Translate to node position
    connectorGeom.translate(node.position[0], node.position[1], node.position[2]);
    geometries.push(connectorGeom);
  }

  if (geometries.length === 0) {
    throw new Error('No connectors to export');
  }

  // 7. Merge all geometries
  const merged = mergeGeometries(geometries, false);
  if (!merged) {
    throw new Error('Failed to merge geometries');
  }

  // 8. Export to STL
  const material = new THREE.MeshStandardMaterial();
  const mesh = new THREE.Mesh(merged, material);

  const exporter = new STLExporter();
  const stlBinary = exporter.parse(mesh, { binary: true });

  return new Blob([stlBinary], { type: 'application/sla' });
}

// ============================================
// Helper Functions
// ============================================

/**
 * Find the minimum edge length in the frame.
 */
function findMinEdgeLength(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>
): number {
  let minLength = Infinity;

  for (const edge of Object.values(edges)) {
    const n1 = nodes[edge.fromNode];
    const n2 = nodes[edge.toNode];

    if (n1 && n2) {
      const p1 = new THREE.Vector3(...n1.position);
      const p2 = new THREE.Vector3(...n2.position);
      const length = p1.distanceTo(p2);

      if (length > 0 && length < minLength) {
        minLength = length;
      }
    }
  }

  return minLength === Infinity ? 0 : minLength;
}

/**
 * Compute centroid of all nodes.
 */
function computeCentroid(nodes: Record<string, Node>): THREE.Vector3 {
  const nodeArray = Object.values(nodes);
  if (nodeArray.length === 0) {
    return new THREE.Vector3(0, 0, 0);
  }

  const sum = new THREE.Vector3(0, 0, 0);
  for (const node of nodeArray) {
    sum.add(new THREE.Vector3(...node.position));
  }

  return sum.divideScalar(nodeArray.length);
}

/**
 * Scale node positions relative to centroid.
 */
function scalePositions(
  nodes: Record<string, Node>,
  centroid: THREE.Vector3,
  scaleFactor: number
): Record<string, Node> {
  const scaled: Record<string, Node> = {};

  for (const [id, node] of Object.entries(nodes)) {
    const pos = new THREE.Vector3(...node.position);
    const offset = pos.clone().sub(centroid);
    const scaledOffset = offset.multiplyScalar(scaleFactor);
    const newPos = centroid.clone().add(scaledOffset);

    scaled[id] = {
      ...node,
      position: [newPos.x, newPos.y, newPos.z],
    };
  }

  return scaled;
}

// ============================================
// Export Info
// ============================================

/**
 * Get info about mini-frame export.
 */
export function getMiniFrameInfo(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  options: Partial<MiniFrameOptions> = {}
): {
  originalMinEdge: number;
  scaleFactor: number;
  scaledBoundingBox: { width: number; height: number; depth: number };
  connectorCount: number;
} {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  const originalMinEdge = findMinEdgeLength(nodes, edges);
  const scaleFactor = originalMinEdge > 0 ? opts.minEdgeLength / originalMinEdge : 1;

  // Calculate scaled bounding box
  const centroid = computeCentroid(nodes);
  const scaledNodes = scalePositions(nodes, centroid, scaleFactor);

  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  for (const node of Object.values(scaledNodes)) {
    const [x, y, z] = node.position;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }

  // Count connectors (nodes with edges)
  let connectorCount = 0;
  for (const node of Object.values(nodes)) {
    const hasEdges = Object.values(edges).some(
      (e) => e.fromNode === node.id || e.toNode === node.id
    );
    if (hasEdges) connectorCount++;
  }

  return {
    originalMinEdge,
    scaleFactor,
    scaledBoundingBox: {
      width: maxX - minX,
      height: maxY - minY,
      depth: maxZ - minZ,
    },
    connectorCount,
  };
}

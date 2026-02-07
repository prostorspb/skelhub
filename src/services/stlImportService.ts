/**
 * STL Import Service
 *
 * Parses STL files and converts mesh to wireframe structure.
 * Uses Three.js STLLoader and simplification algorithms.
 *
 * Workflow:
 * 1. Parse STL → simplify to INITIAL_TARGET_NODES
 * 2. User sets target dimension (mm) → scale model
 * 3. Calculate node limits based on MIN_EDGE_LENGTH constraint
 * 4. User adjusts node count with slider
 */

import * as THREE from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';

// Minimum edge length based on connector diameter (5mm minimum)
export const MIN_CONNECTOR_DIAMETER = 5;
export const MIN_EDGE_LENGTH = MIN_CONNECTOR_DIAMETER; // 5mm minimum edge for connectors

// Initial target for first simplification pass
export const INITIAL_TARGET_NODES = 1000;

// Absolute limits
export const MIN_NODES = 4; // Tetrahedron minimum
export const MAX_NODES = 500; // Performance limit

// Coplanarity threshold - relative distance for considering points coplanar
export const COPLANAR_THRESHOLD = 0.08; // 8% relative distance

// Collinearity threshold for degree-2 node removal
export const COLLINEAR_THRESHOLD = 0.15; // 15% deviation from line (more aggressive)

export interface ParsedMesh {
  vertices: THREE.Vector3[];
  edges: Array<[number, number]>;
  boundingBox: THREE.Box3;
  originalVertexCount: number;
}

export interface SimplifiedFrame {
  nodes: Array<{ id: string; position: [number, number, number] }>;
  edges: Array<{ fromNode: string; toNode: string }>;
  stats: {
    originalVertices: number;
    resultNodes: number;
    boundingSize: [number, number, number];
    minEdgeLength: number;
    maxEdgeLength: number;
  };
}

export interface NodeLimits {
  min: number;
  max: number;
  recommended: number;
}

export interface ScaledMesh extends ParsedMesh {
  scale: number; // Applied scale factor
  targetDimension: number; // User-specified dimension in mm
}

/**
 * Parse STL file and extract mesh data
 */
export async function parseSTLFile(file: File): Promise<ParsedMesh> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const arrayBuffer = event.target?.result as ArrayBuffer;
        const loader = new STLLoader();
        const geometry = loader.parse(arrayBuffer);

        // Get vertices from geometry
        const positionAttr = geometry.getAttribute('position');
        const vertices: THREE.Vector3[] = [];
        const vertexMap = new Map<string, number>();

        // Extract unique vertices
        for (let i = 0; i < positionAttr.count; i++) {
          const x = positionAttr.getX(i);
          const y = positionAttr.getY(i);
          const z = positionAttr.getZ(i);

          // Round to avoid floating point issues
          const key = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;

          if (!vertexMap.has(key)) {
            vertexMap.set(key, vertices.length);
            vertices.push(new THREE.Vector3(x, y, z));
          }
        }

        // Extract edges from triangles
        const edgeSet = new Set<string>();
        const edges: Array<[number, number]> = [];

        for (let i = 0; i < positionAttr.count; i += 3) {
          const indices: number[] = [];

          for (let j = 0; j < 3; j++) {
            const x = positionAttr.getX(i + j);
            const y = positionAttr.getY(i + j);
            const z = positionAttr.getZ(i + j);
            const key = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
            indices.push(vertexMap.get(key)!);
          }

          // Add edges of triangle
          const triEdges: Array<[number, number]> = [
            [indices[0], indices[1]],
            [indices[1], indices[2]],
            [indices[2], indices[0]],
          ];

          for (const [a, b] of triEdges) {
            const edgeKey = a < b ? `${a}-${b}` : `${b}-${a}`;
            if (!edgeSet.has(edgeKey)) {
              edgeSet.add(edgeKey);
              edges.push([Math.min(a, b), Math.max(a, b)]);
            }
          }
        }

        // Calculate bounding box
        const boundingBox = new THREE.Box3();
        vertices.forEach((v) => boundingBox.expandByPoint(v));

        resolve({
          vertices,
          edges,
          boundingBox,
          originalVertexCount: positionAttr.count,
        });
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Parse STL from ArrayBuffer directly (for Thingi10K models)
 */
export function parseSTLBuffer(arrayBuffer: ArrayBuffer): ParsedMesh {
  const loader = new STLLoader();
  const geometry = loader.parse(arrayBuffer);

  // Get vertices from geometry
  const positionAttr = geometry.getAttribute('position');
  const vertices: THREE.Vector3[] = [];
  const vertexMap = new Map<string, number>();

  // Extract unique vertices
  for (let i = 0; i < positionAttr.count; i++) {
    const x = positionAttr.getX(i);
    const y = positionAttr.getY(i);
    const z = positionAttr.getZ(i);

    // Round to avoid floating point issues
    const key = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;

    if (!vertexMap.has(key)) {
      vertexMap.set(key, vertices.length);
      vertices.push(new THREE.Vector3(x, y, z));
    }
  }

  // Extract edges from triangles
  const edgeSet = new Set<string>();
  const edges: Array<[number, number]> = [];

  for (let i = 0; i < positionAttr.count; i += 3) {
    const indices: number[] = [];

    for (let j = 0; j < 3; j++) {
      const x = positionAttr.getX(i + j);
      const y = positionAttr.getY(i + j);
      const z = positionAttr.getZ(i + j);
      const key = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
      indices.push(vertexMap.get(key)!);
    }

    // Add edges of triangle
    const triEdges: Array<[number, number]> = [
      [indices[0], indices[1]],
      [indices[1], indices[2]],
      [indices[2], indices[0]],
    ];

    for (const [a, b] of triEdges) {
      const edgeKey = a < b ? `${a}-${b}` : `${b}-${a}`;
      if (!edgeSet.has(edgeKey)) {
        edgeSet.add(edgeKey);
        edges.push([Math.min(a, b), Math.max(a, b)]);
      }
    }
  }

  // Calculate bounding box
  const boundingBox = new THREE.Box3();
  vertices.forEach((v) => boundingBox.expandByPoint(v));

  return {
    vertices,
    edges,
    boundingBox,
    originalVertexCount: positionAttr.count,
  };
}

/**
 * Scale mesh to fit target dimension (largest axis)
 * Preserves proportions
 */
export function scaleMesh(mesh: ParsedMesh, targetDimension: number): ScaledMesh {
  const size = new THREE.Vector3();
  mesh.boundingBox.getSize(size);
  const maxDimension = Math.max(size.x, size.y, size.z);

  // Calculate scale factor
  const scale = targetDimension / maxDimension;

  // Scale all vertices
  const scaledVertices = mesh.vertices.map((v) => v.clone().multiplyScalar(scale));

  // Calculate new bounding box
  const scaledBoundingBox = new THREE.Box3();
  scaledVertices.forEach((v) => scaledBoundingBox.expandByPoint(v));

  return {
    vertices: scaledVertices,
    edges: mesh.edges,
    boundingBox: scaledBoundingBox,
    originalVertexCount: mesh.originalVertexCount,
    scale,
    targetDimension,
  };
}

/**
 * Calculate node count limits based on scaled mesh dimensions
 * Ensures minimum edge length of MIN_EDGE_LENGTH (5mm)
 */
export function calculateNodeLimits(mesh: ParsedMesh | ScaledMesh): NodeLimits {
  const size = new THREE.Vector3();
  mesh.boundingBox.getSize(size);
  const maxDimension = Math.max(size.x, size.y, size.z);
  const minDimension = Math.min(size.x, size.y, size.z);

  // Maximum nodes: limited by minimum edge length
  // If we have N nodes uniformly distributed, average edge length ≈ maxDim / ∛N
  // For minEdge >= MIN_EDGE_LENGTH: ∛N <= maxDim / MIN_EDGE_LENGTH
  // N <= (maxDim / MIN_EDGE_LENGTH)³
  const maxByEdgeLength = Math.pow(maxDimension / MIN_EDGE_LENGTH, 3);

  // Also consider that we need at least one node per MIN_EDGE_LENGTH along smallest axis
  const maxBySmallestAxis = Math.pow(minDimension / MIN_EDGE_LENGTH + 1, 3);

  // Take the more conservative limit
  const calculatedMax = Math.min(maxByEdgeLength, maxBySmallestAxis, MAX_NODES);

  // Recommended: balance between detail and printability
  // Roughly 1 node per (2 * MIN_EDGE_LENGTH)³ volume
  const avgEdgeTarget = MIN_EDGE_LENGTH * 2; // 10mm average edge
  const recommended = Math.pow(maxDimension / avgEdgeTarget, 3);

  return {
    min: MIN_NODES,
    max: Math.max(MIN_NODES, Math.floor(calculatedMax)),
    recommended: Math.max(MIN_NODES, Math.min(Math.floor(recommended), Math.floor(calculatedMax))),
  };
}

/**
 * Remove coplanar (internal) edges that divide flat surfaces
 * An edge is coplanar if it has exactly 2 common neighbors and all 4 points lie in the same plane
 *
 * @param nodes - Array of nodes with positions
 * @param edges - Array of edges
 * @returns Filtered edges with coplanar ones removed
 */
function removeCoplanarEdges(
  nodes: Array<{ id: string; position: [number, number, number] }>,
  edges: Array<{ fromNode: string; toNode: string }>
): Array<{ fromNode: string; toNode: string }> {
  // Build adjacency map: nodeId -> Set of connected nodeIds
  const adjacency = new Map<string, Set<string>>();
  for (const node of nodes) {
    adjacency.set(node.id, new Set());
  }
  for (const edge of edges) {
    adjacency.get(edge.fromNode)?.add(edge.toNode);
    adjacency.get(edge.toNode)?.add(edge.fromNode);
  }

  // Build node position lookup
  const nodePos = new Map<string, THREE.Vector3>();
  for (const node of nodes) {
    nodePos.set(node.id, new THREE.Vector3(...node.position));
  }

  // Check if 4 points are coplanar
  const areCoplanar = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3): boolean => {
    // Create vectors from point A
    const ab = new THREE.Vector3().subVectors(b, a);
    const ac = new THREE.Vector3().subVectors(c, a);
    const ad = new THREE.Vector3().subVectors(d, a);

    // Normal of plane ABC
    const normal = new THREE.Vector3().crossVectors(ab, ac);
    const normalLength = normal.length();

    // Degenerate triangle - skip
    if (normalLength < 0.001) return false;

    normal.normalize();

    // Distance from D to plane ABC
    const dist = Math.abs(ad.dot(normal));

    // Normalize by the size of the triangle
    const maxSize = Math.max(ab.length(), ac.length(), ad.length());
    const relativeDistance = dist / maxSize;

    // Coplanar if relative distance is small
    return relativeDistance < COPLANAR_THRESHOLD;
  };

  // Filter edges - remove coplanar ones
  const filteredEdges: Array<{ fromNode: string; toNode: string }> = [];

  for (const edge of edges) {
    const neighborsA = adjacency.get(edge.fromNode);
    const neighborsB = adjacency.get(edge.toNode);

    if (!neighborsA || !neighborsB) {
      filteredEdges.push(edge);
      continue;
    }

    // Find common neighbors (nodes connected to both A and B)
    const commonNeighbors: string[] = [];
    for (const n of neighborsA) {
      if (n !== edge.toNode && neighborsB.has(n)) {
        commonNeighbors.push(n);
      }
    }

    // Edge needs exactly 2 common neighbors to potentially be internal
    if (commonNeighbors.length !== 2) {
      filteredEdges.push(edge);
      continue;
    }

    // Get positions
    const posA = nodePos.get(edge.fromNode)!;
    const posB = nodePos.get(edge.toNode)!;
    const posC = nodePos.get(commonNeighbors[0])!;
    const posD = nodePos.get(commonNeighbors[1])!;

    // Check if all 4 points are coplanar
    if (areCoplanar(posA, posB, posC, posD)) {
      // This is an internal edge - skip it (don't add to filtered)
      continue;
    }

    // Not coplanar - keep the edge
    filteredEdges.push(edge);
  }

  return filteredEdges;
}

/**
 * Remove degree-2 nodes that lie on a line between their neighbors
 * These are redundant intermediate points on edges
 *
 * @param nodes - Array of nodes
 * @param edges - Array of edges
 * @returns Object with cleaned nodes and edges
 */
function collapseDegree2Nodes(
  nodes: Array<{ id: string; position: [number, number, number] }>,
  edges: Array<{ fromNode: string; toNode: string }>
): {
  nodes: Array<{ id: string; position: [number, number, number] }>;
  edges: Array<{ fromNode: string; toNode: string }>;
} {
  let currentNodes = [...nodes];
  let currentEdges = [...edges];
  let changed = true;

  // Iterate until no more changes (some collapses may create new degree-2 nodes)
  while (changed) {
    changed = false;

    // Build adjacency map
    const adjacency = new Map<string, Set<string>>();
    for (const node of currentNodes) {
      adjacency.set(node.id, new Set());
    }
    for (const edge of currentEdges) {
      adjacency.get(edge.fromNode)?.add(edge.toNode);
      adjacency.get(edge.toNode)?.add(edge.fromNode);
    }

    // Build position lookup
    const nodePos = new Map<string, THREE.Vector3>();
    for (const node of currentNodes) {
      nodePos.set(node.id, new THREE.Vector3(...node.position));
    }

    // Find degree-2 nodes that are collinear with neighbors
    const nodesToRemove = new Set<string>();
    const newEdgesToAdd: Array<{ fromNode: string; toNode: string }> = [];

    for (const node of currentNodes) {
      const neighbors = adjacency.get(node.id);
      if (!neighbors || neighbors.size !== 2) continue;

      const neighborIds = Array.from(neighbors);
      const posA = nodePos.get(neighborIds[0])!;
      const posB = nodePos.get(node.id)!;
      const posC = nodePos.get(neighborIds[1])!;

      // Check if B lies on line AC (collinearity test)
      const ab = new THREE.Vector3().subVectors(posB, posA);
      const ac = new THREE.Vector3().subVectors(posC, posA);

      // Cross product should be near zero for collinear points
      const cross = new THREE.Vector3().crossVectors(ab, ac);
      const crossLength = cross.length();
      const lineLength = ac.length();

      // Relative deviation from line
      const deviation = lineLength > 0.001 ? crossLength / (lineLength * ab.length() + 0.001) : 1;

      if (deviation < COLLINEAR_THRESHOLD) {
        // This node is on a line - remove it and connect neighbors directly
        nodesToRemove.add(node.id);

        // Add direct edge between neighbors (if not already exists)
        const edgeExists = currentEdges.some(
          (e) =>
            (e.fromNode === neighborIds[0] && e.toNode === neighborIds[1]) ||
            (e.fromNode === neighborIds[1] && e.toNode === neighborIds[0])
        );

        if (!edgeExists) {
          newEdgesToAdd.push({ fromNode: neighborIds[0], toNode: neighborIds[1] });
        }

        changed = true;
      }
    }

    if (changed) {
      // Remove nodes
      currentNodes = currentNodes.filter((n) => !nodesToRemove.has(n.id));

      // Remove edges connected to removed nodes and add new edges
      currentEdges = currentEdges.filter(
        (e) => !nodesToRemove.has(e.fromNode) && !nodesToRemove.has(e.toNode)
      );
      currentEdges.push(...newEdgesToAdd);

      // Deduplicate edges
      const edgeSet = new Set<string>();
      currentEdges = currentEdges.filter((e) => {
        const key = e.fromNode < e.toNode ? `${e.fromNode}-${e.toNode}` : `${e.toNode}-${e.fromNode}`;
        if (edgeSet.has(key)) return false;
        edgeSet.add(key);
        return true;
      });
    }
  }

  return { nodes: currentNodes, edges: currentEdges };
}

/**
 * Snap nodes to planes if they and their neighbors are nearly coplanar
 * This fixes slight deviations from flat surfaces caused by vertex clustering
 */
function snapNodesToPlanes(
  nodes: Array<{ id: string; position: [number, number, number] }>,
  edges: Array<{ fromNode: string; toNode: string }>
): Array<{ id: string; position: [number, number, number] }> {
  // Build adjacency
  const adjacency = new Map<string, Set<string>>();
  for (const node of nodes) {
    adjacency.set(node.id, new Set());
  }
  for (const edge of edges) {
    adjacency.get(edge.fromNode)?.add(edge.toNode);
    adjacency.get(edge.toNode)?.add(edge.fromNode);
  }

  // Build position map (mutable)
  const positions = new Map<string, THREE.Vector3>();
  for (const node of nodes) {
    positions.set(node.id, new THREE.Vector3(...node.position));
  }

  // For each node, check if it should be snapped to a plane
  for (const node of nodes) {
    const neighbors = adjacency.get(node.id);
    if (!neighbors || neighbors.size < 3) continue;

    const neighborIds = Array.from(neighbors);
    const nodePos = positions.get(node.id)!;

    // Try to find a dominant plane among neighbors
    // Take first 3 neighbors to define a plane
    const p1 = positions.get(neighborIds[0])!;
    const p2 = positions.get(neighborIds[1])!;
    const p3 = positions.get(neighborIds[2])!;

    const v1 = new THREE.Vector3().subVectors(p2, p1);
    const v2 = new THREE.Vector3().subVectors(p3, p1);
    const normal = new THREE.Vector3().crossVectors(v1, v2);

    if (normal.length() < 0.001) continue;
    normal.normalize();

    // Check if all other neighbors are also on this plane
    let allOnPlane = true;
    for (let i = 3; i < neighborIds.length; i++) {
      const p = positions.get(neighborIds[i])!;
      const toP = new THREE.Vector3().subVectors(p, p1);
      const dist = Math.abs(toP.dot(normal));
      const maxDim = Math.max(v1.length(), v2.length());
      if (dist / maxDim > COPLANAR_THRESHOLD) {
        allOnPlane = false;
        break;
      }
    }

    if (!allOnPlane) continue;

    // Check if current node is close to this plane
    const toNode = new THREE.Vector3().subVectors(nodePos, p1);
    const distToPlane = toNode.dot(normal);
    const maxDim = Math.max(v1.length(), v2.length());

    // If node is close but not exactly on plane, snap it
    if (Math.abs(distToPlane) / maxDim < COPLANAR_THRESHOLD * 2) {
      // Project node onto plane
      const projected = nodePos.clone().sub(normal.clone().multiplyScalar(distToPlane));
      positions.set(node.id, projected);
    }
  }

  // Return updated nodes
  return nodes.map((node) => {
    const pos = positions.get(node.id)!;
    return {
      id: node.id,
      position: [
        Math.round(pos.x * 10) / 10,
        Math.round(pos.y * 10) / 10,
        Math.round(pos.z * 10) / 10,
      ] as [number, number, number],
    };
  });
}

/**
 * Simplify mesh to wireframe with target node count
 * Uses vertex clustering algorithm
 *
 * @param mesh - Parsed mesh data (original or scaled)
 * @param targetNodes - Target number of nodes
 * @param minEdgeLength - Minimum edge length to keep (default: MIN_EDGE_LENGTH)
 */
export function simplifyMesh(
  mesh: ParsedMesh | ScaledMesh,
  targetNodes: number,
  minEdgeLength: number = MIN_EDGE_LENGTH
): SimplifiedFrame {
  const { vertices, edges, boundingBox, originalVertexCount } = mesh;

  // Calculate size
  const size = new THREE.Vector3();
  boundingBox.getSize(size);
  const maxDimension = Math.max(size.x, size.y, size.z);

  // Clamp target nodes to valid range
  const clampedTargetNodes = Math.max(MIN_NODES, Math.min(targetNodes, MAX_NODES));

  // Calculate grid cell size based on target node count
  // Grid cells cluster nearby vertices together
  const cellSize = Math.max(
    minEdgeLength,
    maxDimension / Math.cbrt(clampedTargetNodes)
  );

  // Cluster vertices into grid cells
  const clusters = new Map<string, { center: THREE.Vector3; indices: number[] }>();

  for (let i = 0; i < vertices.length; i++) {
    const v = vertices[i];
    const cellX = Math.floor(v.x / cellSize);
    const cellY = Math.floor(v.y / cellSize);
    const cellZ = Math.floor(v.z / cellSize);
    const key = `${cellX},${cellY},${cellZ}`;

    if (!clusters.has(key)) {
      clusters.set(key, { center: new THREE.Vector3(), indices: [] });
    }

    const cluster = clusters.get(key)!;
    cluster.center.add(v);
    cluster.indices.push(i);
  }

  // Calculate cluster centers and create nodes
  const clusterArray = Array.from(clusters.values());
  const oldToNew = new Map<number, number>();
  const nodes: Array<{ id: string; position: [number, number, number] }> = [];

  clusterArray.forEach((cluster, newIndex) => {
    cluster.center.divideScalar(cluster.indices.length);

    // Center the model at origin
    const centered = cluster.center.clone().sub(
      new THREE.Vector3(
        (boundingBox.min.x + boundingBox.max.x) / 2,
        boundingBox.min.y, // Keep bottom at Y=0
        (boundingBox.min.z + boundingBox.max.z) / 2
      )
    );

    nodes.push({
      id: `n${newIndex}`,
      position: [
        Math.round(centered.x * 10) / 10,
        Math.round(centered.y * 10) / 10,
        Math.round(centered.z * 10) / 10,
      ],
    });

    cluster.indices.forEach((oldIndex) => {
      oldToNew.set(oldIndex, newIndex);
    });
  });

  // Remap edges to new indices and filter duplicates/self-loops
  const newEdges: Array<{ fromNode: string; toNode: string }> = [];
  const edgeSet = new Set<string>();

  for (const [a, b] of edges) {
    const newA = oldToNew.get(a);
    const newB = oldToNew.get(b);

    if (newA !== undefined && newB !== undefined && newA !== newB) {
      const edgeKey = newA < newB ? `${newA}-${newB}` : `${newB}-${newA}`;

      if (!edgeSet.has(edgeKey)) {
        edgeSet.add(edgeKey);

        // Check edge length
        const nodeA = nodes[newA];
        const nodeB = nodes[newB];
        const length = Math.sqrt(
          Math.pow(nodeA.position[0] - nodeB.position[0], 2) +
            Math.pow(nodeA.position[1] - nodeB.position[1], 2) +
            Math.pow(nodeA.position[2] - nodeB.position[2], 2)
        );

        // Only add edges that are long enough
        if (length >= minEdgeLength) {
          newEdges.push({
            fromNode: nodeA.id,
            toNode: nodeB.id,
          });
        }
      }
    }
  }

  // Snap nodes to planes to fix vertex clustering deviations
  const snappedNodes = snapNodesToPlanes(nodes, newEdges);

  // Remove coplanar (internal) edges to get polygon outlines instead of triangles
  const afterCoplanar = removeCoplanarEdges(snappedNodes, newEdges);

  // Collapse degree-2 nodes that lie on a line between neighbors
  const { nodes: cleanedNodes, edges: cleanedEdges } = collapseDegree2Nodes(snappedNodes, afterCoplanar);

  // Calculate edge length stats
  let statsMinEdge = Infinity;
  let statsMaxEdge = 0;

  // Build position lookup for cleaned nodes
  const cleanedNodePos = new Map<string, [number, number, number]>();
  for (const node of cleanedNodes) {
    cleanedNodePos.set(node.id, node.position);
  }

  for (const edge of cleanedEdges) {
    const posA = cleanedNodePos.get(edge.fromNode);
    const posB = cleanedNodePos.get(edge.toNode);
    if (!posA || !posB) continue;

    const length = Math.sqrt(
      Math.pow(posA[0] - posB[0], 2) +
        Math.pow(posA[1] - posB[1], 2) +
        Math.pow(posA[2] - posB[2], 2)
    );
    statsMinEdge = Math.min(statsMinEdge, length);
    statsMaxEdge = Math.max(statsMaxEdge, length);
  }

  // Remove isolated nodes (nodes with no edges)
  const connectedNodeIds = new Set<string>();
  for (const edge of cleanedEdges) {
    connectedNodeIds.add(edge.fromNode);
    connectedNodeIds.add(edge.toNode);
  }

  const connectedNodes = cleanedNodes.filter((n) => connectedNodeIds.has(n.id));

  return {
    nodes: connectedNodes,
    edges: cleanedEdges,
    stats: {
      originalVertices: originalVertexCount,
      resultNodes: connectedNodes.length,
      boundingSize: [
        Math.round(size.x),
        Math.round(size.y),
        Math.round(size.z),
      ],
      minEdgeLength: Math.round(statsMinEdge * 10) / 10,
      maxEdgeLength: Math.round(statsMaxEdge * 10) / 10,
    },
  };
}

/**
 * Convert simplified frame to project store format
 */
export function convertToProjectFormat(
  frame: SimplifiedFrame,
  defaultProfileId: string
): {
  nodes: Record<string, { id: string; position: [number, number, number] }>;
  edges: Record<string, { id: string; fromNode: string; toNode: string; profileId: string }>;
} {
  const nodes: Record<string, { id: string; position: [number, number, number] }> = {};
  const edges: Record<string, { id: string; fromNode: string; toNode: string; profileId: string }> = {};

  // Create node ID mapping
  const nodeIdMap = new Map<string, string>();

  for (const node of frame.nodes) {
    const newId = crypto.randomUUID();
    nodeIdMap.set(node.id, newId);
    nodes[newId] = {
      id: newId,
      position: node.position,
    };
  }

  for (const edge of frame.edges) {
    const fromId = nodeIdMap.get(edge.fromNode);
    const toId = nodeIdMap.get(edge.toNode);

    if (fromId && toId) {
      const edgeId = crypto.randomUUID();
      edges[edgeId] = {
        id: edgeId,
        fromNode: fromId,
        toNode: toId,
        profileId: defaultProfileId,
      };
    }
  }

  return { nodes, edges };
}

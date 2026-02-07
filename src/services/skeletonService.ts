/**
 * Skeleton Generation Service
 *
 * Generates internal skeleton structures for hybrid frames.
 * Implements spine-ribs pattern: central spine with radial ribs to shell.
 */

import type {
  Node,
  Edge,
  Vector3,
  SkeletonConfig,
  FrameLayer,
  BoundingBox,
} from '../types';

// ============================================
// Types
// ============================================

export interface SkeletonGenerationResult {
  /** New skeleton nodes (spine) */
  skeletonNodes: Node[];

  /** New bridge nodes (connection points on spine for ribs) */
  bridgeNodes: Node[];

  /** Edges connecting spine nodes */
  spineEdges: Edge[];

  /** Edges connecting spine to shell (ribs) */
  ribEdges: Edge[];

  /** Spine axis that was used */
  spineAxis: 'x' | 'y' | 'z';

  /** Bounding box of the shell */
  shellBounds: BoundingBox;
}

// ============================================
// Helpers
// ============================================

/**
 * Calculate bounding box of nodes
 */
function calculateBoundingBox(nodes: Node[]): BoundingBox {
  if (nodes.length === 0) {
    return { min: [0, 0, 0], max: [0, 0, 0] };
  }

  const min: Vector3 = [...nodes[0].position];
  const max: Vector3 = [...nodes[0].position];

  for (const node of nodes) {
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], node.position[i]);
      max[i] = Math.max(max[i], node.position[i]);
    }
  }

  return { min, max };
}

/**
 * Get the center of a bounding box
 */
function getBoundingBoxCenter(bbox: BoundingBox): Vector3 {
  return [
    (bbox.min[0] + bbox.max[0]) / 2,
    (bbox.min[1] + bbox.max[1]) / 2,
    (bbox.min[2] + bbox.max[2]) / 2,
  ];
}

/**
 * Get dimensions of a bounding box
 */
function getBoundingBoxSize(bbox: BoundingBox): Vector3 {
  return [
    bbox.max[0] - bbox.min[0],
    bbox.max[1] - bbox.min[1],
    bbox.max[2] - bbox.min[2],
  ];
}

/**
 * Determine the longest axis of a bounding box
 */
function getLongestAxis(bbox: BoundingBox): 'x' | 'y' | 'z' {
  const size = getBoundingBoxSize(bbox);
  const axes: ('x' | 'y' | 'z')[] = ['x', 'y', 'z'];
  let maxIdx = 0;

  for (let i = 1; i < 3; i++) {
    if (size[i] > size[maxIdx]) {
      maxIdx = i;
    }
  }

  return axes[maxIdx];
}

/**
 * Get axis index (x=0, y=1, z=2)
 */
function axisToIndex(axis: 'x' | 'y' | 'z'): number {
  return axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
}

/**
 * Calculate distance between two points
 */
function distance(a: Vector3, b: Vector3): number {
  return Math.sqrt(
    (a[0] - b[0]) ** 2 +
    (a[1] - b[1]) ** 2 +
    (a[2] - b[2]) ** 2
  );
}

/**
 * Find N nearest nodes to a point
 */
function findNearestNodes(
  point: Vector3,
  nodes: Node[],
  count: number,
  excludeIds: Set<string> = new Set()
): Node[] {
  const sortedNodes = nodes
    .filter(n => !excludeIds.has(n.id))
    .map(node => ({
      node,
      dist: distance(point, node.position),
    }))
    .sort((a, b) => a.dist - b.dist);

  return sortedNodes.slice(0, count).map(item => item.node);
}

/**
 * Get shell nodes at a specific position along an axis (with tolerance)
 */
function getNodesNearPlane(
  nodes: Node[],
  axisIdx: number,
  position: number,
  tolerance: number
): Node[] {
  return nodes.filter(node =>
    Math.abs(node.position[axisIdx] - position) <= tolerance
  );
}

/**
 * Calculate cross-section center at a given position along axis
 */
function calculateCrossSectionCenter(
  nodes: Node[],
  axisIdx: number,
  position: number,
  tolerance: number
): Vector3 {
  const nearbyNodes = getNodesNearPlane(nodes, axisIdx, position, tolerance);

  if (nearbyNodes.length === 0) {
    // Fall back to overall center for other axes
    const center: Vector3 = [0, 0, 0];
    for (const node of nodes) {
      center[0] += node.position[0];
      center[1] += node.position[1];
      center[2] += node.position[2];
    }
    center[0] /= nodes.length;
    center[1] /= nodes.length;
    center[2] /= nodes.length;
    center[axisIdx] = position;
    return center;
  }

  const center: Vector3 = [0, 0, 0];
  for (const node of nearbyNodes) {
    center[0] += node.position[0];
    center[1] += node.position[1];
    center[2] += node.position[2];
  }
  center[0] /= nearbyNodes.length;
  center[1] /= nearbyNodes.length;
  center[2] /= nearbyNodes.length;
  center[axisIdx] = position; // Ensure exact position on axis

  return center;
}

// ============================================
// Main Algorithm
// ============================================

/**
 * Generate spine-ribs skeleton structure
 *
 * Algorithm:
 * 1. Get all shell nodes and calculate bounding box
 * 2. Determine spine axis (longest dimension or specified)
 * 3. Create spine nodes along axis at cross-section centers
 * 4. Connect spine nodes with edges
 * 5. For each spine level, create ribs to nearest shell nodes
 */
export function generateSpineRibsSkeleton(
  shellNodes: Node[],
  config: SkeletonConfig,
  skeletonProfileId: string,
  bridgeProfileId: string
): SkeletonGenerationResult {
  // Need at least a few nodes to generate skeleton
  if (shellNodes.length < 3) {
    return {
      skeletonNodes: [],
      bridgeNodes: [],
      spineEdges: [],
      ribEdges: [],
      spineAxis: 'y',
      shellBounds: calculateBoundingBox(shellNodes),
    };
  }

  // Step 1: Calculate bounding box of shell
  const shellBounds = calculateBoundingBox(shellNodes);
  const size = getBoundingBoxSize(shellBounds);

  // Step 2: Determine spine axis
  const spineAxis: 'x' | 'y' | 'z' =
    config.spineAxis === 'auto'
      ? getLongestAxis(shellBounds)
      : config.spineAxis;

  const axisIdx = axisToIndex(spineAxis);
  const axisLength = size[axisIdx];

  // If structure is too small, don't generate skeleton
  if (axisLength < 10) {
    return {
      skeletonNodes: [],
      bridgeNodes: [],
      spineEdges: [],
      ribEdges: [],
      spineAxis,
      shellBounds,
    };
  }

  // Step 3: Create spine nodes
  const skeletonNodes: Node[] = [];
  const spineEdges: Edge[] = [];

  // Calculate positions for spine nodes
  const numSpineNodes = Math.max(2, config.spineSegments + 1);
  const spineStart = shellBounds.min[axisIdx] + axisLength * 0.1; // 10% inset
  const spineEnd = shellBounds.max[axisIdx] - axisLength * 0.1;
  const spineLength = spineEnd - spineStart;

  // Tolerance for finding nearby nodes (10% of cross-section size)
  const crossSectionTolerance = Math.max(
    size[(axisIdx + 1) % 3],
    size[(axisIdx + 2) % 3]
  ) * 0.15;

  for (let i = 0; i < numSpineNodes; i++) {
    const t = i / (numSpineNodes - 1);
    const axisPosition = spineStart + t * spineLength;

    // Calculate center of cross-section at this position
    const position = calculateCrossSectionCenter(
      shellNodes,
      axisIdx,
      axisPosition,
      crossSectionTolerance
    );

    // Apply spine offset (move towards center)
    const center = getBoundingBoxCenter(shellBounds);
    const offsetFactor = config.spineOffset;
    for (let j = 0; j < 3; j++) {
      if (j !== axisIdx) {
        position[j] = position[j] * (1 - offsetFactor) + center[j] * offsetFactor;
      }
    }

    const spineNode: Node = {
      id: `skeleton-spine-${i}`,
      position,
      layer: 'skeleton' as FrameLayer,
    };
    skeletonNodes.push(spineNode);

    // Create edge to previous spine node
    if (i > 0) {
      const spineEdge: Edge = {
        id: `skeleton-spine-edge-${i - 1}-${i}`,
        fromNode: skeletonNodes[i - 1].id,
        toNode: spineNode.id,
        profileId: skeletonProfileId,
        layer: 'skeleton' as FrameLayer,
      };
      spineEdges.push(spineEdge);
    }
  }

  // Step 4: Create ribs (bridges) from spine to shell
  const ribEdges: Edge[] = [];
  const usedShellNodes = new Set<string>();

  // Determine which spine nodes get ribs
  const ribSpacing = Math.max(1, Math.floor(numSpineNodes / config.ribLevels));
  const ribSpineIndices: number[] = [];

  for (let i = 0; i < numSpineNodes; i += ribSpacing) {
    ribSpineIndices.push(i);
  }
  // Always include last spine node if not already
  if (ribSpineIndices[ribSpineIndices.length - 1] !== numSpineNodes - 1) {
    ribSpineIndices.push(numSpineNodes - 1);
  }

  for (const spineIdx of ribSpineIndices) {
    const spineNode = skeletonNodes[spineIdx];

    // Find nearest shell nodes for ribs
    const nearestShellNodes = findNearestNodes(
      spineNode.position,
      shellNodes,
      config.ribsPerLevel,
      usedShellNodes
    );

    for (let j = 0; j < nearestShellNodes.length; j++) {
      const shellNode = nearestShellNodes[j];

      // Don't connect to very close nodes (would make tiny ribs)
      const dist = distance(spineNode.position, shellNode.position);
      if (dist < 5) continue;

      const ribEdge: Edge = {
        id: `skeleton-rib-${spineIdx}-${j}`,
        fromNode: spineNode.id,
        toNode: shellNode.id,
        profileId: bridgeProfileId,
        layer: 'bridge' as FrameLayer,
      };
      ribEdges.push(ribEdge);

      // Mark this shell node as used to avoid multiple ribs to same node
      usedShellNodes.add(shellNode.id);
    }
  }

  return {
    skeletonNodes,
    bridgeNodes: [], // For spine-ribs, spine nodes serve as bridge points
    spineEdges,
    ribEdges,
    spineAxis,
    shellBounds,
  };
}

/**
 * Remove all skeleton and bridge elements from nodes and edges
 */
export function clearSkeletonElements(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>
): { nodes: Record<string, Node>; edges: Record<string, Edge> } {
  const filteredNodes: Record<string, Node> = {};
  const filteredEdges: Record<string, Edge> = {};

  // Keep only shell nodes
  for (const [id, node] of Object.entries(nodes)) {
    if (!node.layer || node.layer === 'shell') {
      filteredNodes[id] = node;
    }
  }

  // Keep only shell edges (and edges that reference existing nodes)
  for (const [id, edge] of Object.entries(edges)) {
    if (!edge.layer || edge.layer === 'shell') {
      // Also verify both nodes still exist
      if (filteredNodes[edge.fromNode] && filteredNodes[edge.toNode]) {
        filteredEdges[id] = edge;
      }
    }
  }

  return { nodes: filteredNodes, edges: filteredEdges };
}

/**
 * Get statistics about skeleton structure
 */
export interface SkeletonStats {
  spineNodeCount: number;
  ribEdgeCount: number;
  spineLength: number;
  averageRibLength: number;
}

export function getSkeletonStats(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>
): SkeletonStats {
  const skeletonNodes = Object.values(nodes).filter(n => n.layer === 'skeleton');
  const spineEdges = Object.values(edges).filter(e => e.layer === 'skeleton');
  const ribEdges = Object.values(edges).filter(e => e.layer === 'bridge');

  // Calculate spine length
  let spineLength = 0;
  for (const edge of spineEdges) {
    const fromNode = nodes[edge.fromNode];
    const toNode = nodes[edge.toNode];
    if (fromNode && toNode) {
      spineLength += distance(fromNode.position, toNode.position);
    }
  }

  // Calculate average rib length
  let totalRibLength = 0;
  for (const edge of ribEdges) {
    const fromNode = nodes[edge.fromNode];
    const toNode = nodes[edge.toNode];
    if (fromNode && toNode) {
      totalRibLength += distance(fromNode.position, toNode.position);
    }
  }
  const averageRibLength = ribEdges.length > 0
    ? totalRibLength / ribEdges.length
    : 0;

  return {
    spineNodeCount: skeletonNodes.length,
    ribEdgeCount: ribEdges.length,
    spineLength,
    averageRibLength,
  };
}

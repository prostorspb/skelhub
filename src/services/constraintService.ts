/**
 * Constraint Service
 *
 * Low-level geometry and validation functions for constraint operations.
 * Part of the constraint system layered architecture:
 *
 * - constraintOrchestrator (entry point for UI)
 *   └── constraintService (geometry validation, basic application) ← THIS FILE
 *   └── constraintSolver (DOF, conflicts, iterative solving)
 *
 * Naming conventions:
 * - check*: Validate geometry against a constraint type (returns boolean)
 * - is*: Predicate about constraint state (returns boolean)
 * - calculate*: Compute a value (returns number/object)
 * - apply*: Modify geometry to satisfy constraint (returns new position)
 * - infer*: Detect constraint from geometry (returns constraint type or null)
 *
 * Note: UI components should use ConstraintOrchestrator, not this service directly.
 * See: src/services/constraintOrchestrator.ts
 */

import type {
  Vector3,
  Node,
  Edge,
  Constraint,
  GeometricConstraintType,
  ConstraintSystemStatus,
  ConstraintSolverResult,
} from '../types';

// ============================================
// Geometry Helpers
// ============================================

/**
 * Calculate distance between two points
 */
export function distance(p1: Vector3, p2: Vector3): number {
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  const dz = p2[2] - p1[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Calculate edge direction vector (normalized)
 */
export function edgeDirection(edge: Edge, nodes: Record<string, Node>): Vector3 | null {
  const from = nodes[edge.fromNode];
  const to = nodes[edge.toNode];
  if (!from || !to) return null;

  const dx = to.position[0] - from.position[0];
  const dy = to.position[1] - from.position[1];
  const dz = to.position[2] - from.position[2];
  const len = Math.sqrt(dx * dx + dy * dy + dz * dz);

  if (len < 0.0001) return null;

  return [dx / len, dy / len, dz / len];
}

/**
 * Calculate dot product of two vectors
 */
export function dot(v1: Vector3, v2: Vector3): number {
  return v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2];
}

/**
 * Calculate cross product of two vectors
 */
export function cross(v1: Vector3, v2: Vector3): Vector3 {
  return [
    v1[1] * v2[2] - v1[2] * v2[1],
    v1[2] * v2[0] - v1[0] * v2[2],
    v1[0] * v2[1] - v1[1] * v2[0],
  ];
}

/**
 * Calculate vector length
 */
export function vectorLength(v: Vector3): number {
  return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
}

/**
 * Normalize vector
 */
export function normalize(v: Vector3): Vector3 {
  const len = vectorLength(v);
  if (len < 0.0001) return [0, 0, 0];
  return [v[0] / len, v[1] / len, v[2] / len];
}

/**
 * Calculate angle between two vectors (in degrees)
 */
export function angleBetweenVectors(v1: Vector3, v2: Vector3): number {
  const d = dot(v1, v2);
  const len1 = vectorLength(v1);
  const len2 = vectorLength(v2);

  if (len1 < 0.0001 || len2 < 0.0001) return 0;

  const cosAngle = Math.max(-1, Math.min(1, d / (len1 * len2)));
  return Math.acos(cosAngle) * (180 / Math.PI);
}

// ============================================
// Constraint Validation
// ============================================

const TOLERANCE = 0.001; // 0.001mm tolerance
// const ANGLE_TOLERANCE = 0.1; // 0.1 degree tolerance (reserved for future use)

/**
 * Check if an edge satisfies ALONG_X constraint
 */
export function checkAlongX(edge: Edge, nodes: Record<string, Node>): boolean {
  const dir = edgeDirection(edge, nodes);
  if (!dir) return false;

  // Along X means Y and Z components are near zero
  return Math.abs(dir[1]) < TOLERANCE && Math.abs(dir[2]) < TOLERANCE;
}

/**
 * Check if an edge satisfies ALONG_Y constraint
 */
export function checkAlongY(edge: Edge, nodes: Record<string, Node>): boolean {
  const dir = edgeDirection(edge, nodes);
  if (!dir) return false;

  // Along Y means X and Z components are near zero
  return Math.abs(dir[0]) < TOLERANCE && Math.abs(dir[2]) < TOLERANCE;
}

/**
 * Check if an edge satisfies ALONG_Z constraint
 */
export function checkAlongZ(edge: Edge, nodes: Record<string, Node>): boolean {
  const dir = edgeDirection(edge, nodes);
  if (!dir) return false;

  // Along Z means X and Y components are near zero
  return Math.abs(dir[0]) < TOLERANCE && Math.abs(dir[1]) < TOLERANCE;
}

/**
 * Check if two edges are parallel
 */
export function checkParallel(
  edge1: Edge,
  edge2: Edge,
  nodes: Record<string, Node>
): boolean {
  const dir1 = edgeDirection(edge1, nodes);
  const dir2 = edgeDirection(edge2, nodes);

  if (!dir1 || !dir2) return false;

  // Parallel if cross product is near zero (or dot product is ±1)
  const crossProd = cross(dir1, dir2);
  const crossLen = vectorLength(crossProd);

  return crossLen < TOLERANCE;
}

/**
 * Check if two edges are perpendicular
 */
export function checkPerpendicular(
  edge1: Edge,
  edge2: Edge,
  nodes: Record<string, Node>
): boolean {
  const dir1 = edgeDirection(edge1, nodes);
  const dir2 = edgeDirection(edge2, nodes);

  if (!dir1 || !dir2) return false;

  // Perpendicular if dot product is near zero
  const d = Math.abs(dot(dir1, dir2));

  return d < TOLERANCE;
}

/**
 * Check if two edges have equal length
 */
export function checkEqualLength(
  edge1: Edge,
  edge2: Edge,
  nodes: Record<string, Node>
): boolean {
  const from1 = nodes[edge1.fromNode];
  const to1 = nodes[edge1.toNode];
  const from2 = nodes[edge2.fromNode];
  const to2 = nodes[edge2.toNode];

  if (!from1 || !to1 || !from2 || !to2) return false;

  const len1 = distance(from1.position, to1.position);
  const len2 = distance(from2.position, to2.position);

  return Math.abs(len1 - len2) < TOLERANCE;
}

/**
 * Check if two nodes are coincident
 */
export function checkCoincident(
  node1: Node,
  node2: Node
): boolean {
  return distance(node1.position, node2.position) < TOLERANCE;
}

/**
 * Check if a node is at the midpoint of an edge
 */
export function checkMidpoint(
  node: Node,
  edge: Edge,
  nodes: Record<string, Node>
): boolean {
  const from = nodes[edge.fromNode];
  const to = nodes[edge.toNode];

  if (!from || !to) return false;

  const midpoint: Vector3 = [
    (from.position[0] + to.position[0]) / 2,
    (from.position[1] + to.position[1]) / 2,
    (from.position[2] + to.position[2]) / 2,
  ];

  return distance(node.position, midpoint) < TOLERANCE;
}

/**
 * Check if two edges are collinear
 */
export function checkCollinear(
  edge1: Edge,
  edge2: Edge,
  nodes: Record<string, Node>
): boolean {
  // First check parallel
  if (!checkParallel(edge1, edge2, nodes)) return false;

  // Then check if any endpoint of edge2 lies on the line of edge1
  const from1 = nodes[edge1.fromNode];
  const to1 = nodes[edge1.toNode];
  const from2 = nodes[edge2.fromNode];

  if (!from1 || !to1 || !from2) return false;

  // Vector from edge1.from to edge2.from
  const v: Vector3 = [
    from2.position[0] - from1.position[0],
    from2.position[1] - from1.position[1],
    from2.position[2] - from1.position[2],
  ];

  const dir1 = edgeDirection(edge1, nodes);
  if (!dir1) return false;

  // Cross product should be zero if collinear
  const crossProd = cross(v, dir1);
  const crossLen = vectorLength(crossProd);

  return crossLen < TOLERANCE;
}

/**
 * Check if a point lies on a plane
 */
export function checkOnPlane(
  point: Vector3,
  planeType: 'XY' | 'XZ' | 'YZ' | 'custom',
  planeOrigin?: Vector3,
  planeNormal?: Vector3
): boolean {
  let normal: Vector3;
  let origin: Vector3 = planeOrigin || [0, 0, 0];

  switch (planeType) {
    case 'XY':
      normal = [0, 0, 1];
      break;
    case 'XZ':
      normal = [0, 1, 0];
      break;
    case 'YZ':
      normal = [1, 0, 0];
      break;
    case 'custom':
      if (!planeNormal) return false;
      normal = normalize(planeNormal);
      break;
    default:
      return false;
  }

  // Distance from point to plane = dot(point - origin, normal)
  const v: Vector3 = [
    point[0] - origin[0],
    point[1] - origin[1],
    point[2] - origin[2],
  ];

  const dist = Math.abs(dot(v, normal));
  return dist < TOLERANCE;
}

/**
 * Check if multiple points are coplanar
 */
export function checkCoplanar(points: Vector3[]): boolean {
  if (points.length < 4) return true; // 3 or fewer points are always coplanar

  // Use first three points to define a plane
  const v1: Vector3 = [
    points[1][0] - points[0][0],
    points[1][1] - points[0][1],
    points[1][2] - points[0][2],
  ];
  const v2: Vector3 = [
    points[2][0] - points[0][0],
    points[2][1] - points[0][1],
    points[2][2] - points[0][2],
  ];

  const normal = cross(v1, v2);
  const normalLen = vectorLength(normal);

  // If first 3 points are collinear, use a different set
  if (normalLen < TOLERANCE) {
    return true; // Degenerate case - all points might be collinear
  }

  const normalNorm = normalize(normal);

  // Check if all other points lie on this plane
  for (let i = 3; i < points.length; i++) {
    const v: Vector3 = [
      points[i][0] - points[0][0],
      points[i][1] - points[0][1],
      points[i][2] - points[0][2],
    ];
    const dist = Math.abs(dot(v, normalNorm));
    if (dist > TOLERANCE) {
      return false;
    }
  }

  return true;
}

/**
 * Check if two nodes are symmetric about a plane
 */
export function checkSymmetricNodes(
  node1: Node,
  node2: Node,
  planeType: 'XY' | 'XZ' | 'YZ' | 'custom',
  planeOrigin?: Vector3,
  planeNormal?: Vector3
): boolean {
  let normal: Vector3;
  const origin: Vector3 = planeOrigin || [0, 0, 0];

  switch (planeType) {
    case 'XY':
      normal = [0, 0, 1];
      break;
    case 'XZ':
      normal = [0, 1, 0];
      break;
    case 'YZ':
      normal = [1, 0, 0];
      break;
    case 'custom':
      if (!planeNormal) return false;
      normal = normalize(planeNormal);
      break;
    default:
      return false;
  }

  // Mirror node1 across the plane and check if it matches node2
  // Mirror formula: p' = p - 2 * dot(p - origin, n) * n
  const p1 = node1.position;
  const v: Vector3 = [p1[0] - origin[0], p1[1] - origin[1], p1[2] - origin[2]];
  const d = dot(v, normal);

  const mirrored: Vector3 = [
    p1[0] - 2 * d * normal[0],
    p1[1] - 2 * d * normal[1],
    p1[2] - 2 * d * normal[2],
  ];

  return distance(mirrored, node2.position) < TOLERANCE;
}

/**
 * Check if two edges are symmetric about a plane
 */
export function checkSymmetricEdges(
  edge1: Edge,
  edge2: Edge,
  nodes: Record<string, Node>,
  planeType: 'XY' | 'XZ' | 'YZ' | 'custom',
  planeOrigin?: Vector3,
  planeNormal?: Vector3
): boolean {
  const from1 = nodes[edge1.fromNode];
  const to1 = nodes[edge1.toNode];
  const from2 = nodes[edge2.fromNode];
  const to2 = nodes[edge2.toNode];

  if (!from1 || !to1 || !from2 || !to2) return false;

  // Check if endpoints are symmetric (try both orderings)
  const sym1 =
    checkSymmetricNodes(from1, from2, planeType, planeOrigin, planeNormal) &&
    checkSymmetricNodes(to1, to2, planeType, planeOrigin, planeNormal);

  const sym2 =
    checkSymmetricNodes(from1, to2, planeType, planeOrigin, planeNormal) &&
    checkSymmetricNodes(to1, from2, planeType, planeOrigin, planeNormal);

  return sym1 || sym2;
}

/**
 * Check if an edge is horizontal (in XY plane, Z constant)
 */
export function checkHorizontal(edge: Edge, nodes: Record<string, Node>): boolean {
  const from = nodes[edge.fromNode];
  const to = nodes[edge.toNode];

  if (!from || !to) return false;

  // Horizontal means Z difference is near zero
  return Math.abs(to.position[2] - from.position[2]) < TOLERANCE;
}

/**
 * Check if an edge is vertical (parallel to Z axis)
 */
export function checkVertical(edge: Edge, nodes: Record<string, Node>): boolean {
  const dir = edgeDirection(edge, nodes);
  if (!dir) return false;

  // Vertical means X and Y components are near zero
  return Math.abs(dir[0]) < TOLERANCE && Math.abs(dir[1]) < TOLERANCE;
}

/**
 * Check if a node lies on an edge (between endpoints)
 */
export function checkOnEdge(
  node: Node,
  edge: Edge,
  nodes: Record<string, Node>
): boolean {
  const from = nodes[edge.fromNode];
  const to = nodes[edge.toNode];

  if (!from || !to) return false;

  const p = node.position;
  const a = from.position;
  const b = to.position;

  // Vector from a to b
  const ab: Vector3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  // Vector from a to p
  const ap: Vector3 = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];

  const abLen = vectorLength(ab);
  if (abLen < TOLERANCE) return false;

  // Parameter t where the closest point is a + t * ab
  const t = dot(ap, ab) / (abLen * abLen);

  // Check if t is between 0 and 1 (point is between endpoints)
  if (t < -TOLERANCE || t > 1 + TOLERANCE) return false;

  // Calculate closest point on edge
  const closest: Vector3 = [a[0] + t * ab[0], a[1] + t * ab[1], a[2] + t * ab[2]];

  return distance(p, closest) < TOLERANCE;
}

/**
 * Get plane normal from plane type
 */
export function getPlaneNormal(
  planeType: 'XY' | 'XZ' | 'YZ' | 'custom',
  customNormal?: Vector3
): Vector3 {
  switch (planeType) {
    case 'XY':
      return [0, 0, 1];
    case 'XZ':
      return [0, 1, 0];
    case 'YZ':
      return [1, 0, 0];
    case 'custom':
      return customNormal ? normalize(customNormal) : [0, 1, 0];
    default:
      return [0, 1, 0];
  }
}

/**
 * Mirror a point across a plane
 */
export function mirrorPoint(
  point: Vector3,
  planeType: 'XY' | 'XZ' | 'YZ' | 'custom',
  planeOrigin?: Vector3,
  planeNormal?: Vector3
): Vector3 {
  const origin: Vector3 = planeOrigin || [0, 0, 0];
  const normal = planeNormal ? normalize(planeNormal) : getPlaneNormal(planeType);

  const v: Vector3 = [point[0] - origin[0], point[1] - origin[1], point[2] - origin[2]];
  const d = dot(v, normal);

  return [
    point[0] - 2 * d * normal[0],
    point[1] - 2 * d * normal[1],
    point[2] - 2 * d * normal[2],
  ];
}

// ============================================
// Constraint Validation Dispatcher
// ============================================

/**
 * Check if a constraint is satisfied
 */
export function isConstraintSatisfied(
  constraint: Constraint,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>
): boolean {
  const { type, entityIds } = constraint;

  switch (type) {
    case 'ALONG_X': {
      const edge = edges[entityIds[0]];
      return edge ? checkAlongX(edge, nodes) : false;
    }

    case 'ALONG_Y': {
      const edge = edges[entityIds[0]];
      return edge ? checkAlongY(edge, nodes) : false;
    }

    case 'ALONG_Z': {
      const edge = edges[entityIds[0]];
      return edge ? checkAlongZ(edge, nodes) : false;
    }

    case 'HORIZONTAL': {
      const edge = edges[entityIds[0]];
      return edge ? checkHorizontal(edge, nodes) : false;
    }

    case 'VERTICAL': {
      const edge = edges[entityIds[0]];
      return edge ? checkVertical(edge, nodes) : false;
    }

    case 'PARALLEL': {
      const edge1 = edges[entityIds[0]];
      const edge2 = edges[entityIds[1]];
      return edge1 && edge2 ? checkParallel(edge1, edge2, nodes) : false;
    }

    case 'PERPENDICULAR': {
      const edge1 = edges[entityIds[0]];
      const edge2 = edges[entityIds[1]];
      return edge1 && edge2 ? checkPerpendicular(edge1, edge2, nodes) : false;
    }

    case 'EQUAL_LENGTH': {
      const edge1 = edges[entityIds[0]];
      const edge2 = edges[entityIds[1]];
      return edge1 && edge2 ? checkEqualLength(edge1, edge2, nodes) : false;
    }

    case 'COINCIDENT': {
      const node1 = nodes[entityIds[0]];
      const node2 = nodes[entityIds[1]];
      return node1 && node2 ? checkCoincident(node1, node2) : false;
    }

    case 'MIDPOINT': {
      const node = nodes[entityIds[0]];
      const edge = edges[entityIds[1]];
      return node && edge ? checkMidpoint(node, edge, nodes) : false;
    }

    case 'COLLINEAR': {
      const edge1 = edges[entityIds[0]];
      const edge2 = edges[entityIds[1]];
      return edge1 && edge2 ? checkCollinear(edge1, edge2, nodes) : false;
    }

    case 'ON_EDGE': {
      const node = nodes[entityIds[0]];
      const edge = edges[entityIds[1]];
      return node && edge ? checkOnEdge(node, edge, nodes) : false;
    }

    case 'ON_PLANE': {
      // ON_PLANE requires a PlaneConstraint with plane definition
      const planeConstraint = constraint as import('../types/constraints').PlaneConstraint;
      if (!planeConstraint.plane) return false;

      const node = nodes[entityIds[0]];
      if (!node) return false;

      return checkOnPlane(
        node.position,
        planeConstraint.plane.type,
        planeConstraint.plane.origin,
        planeConstraint.plane.normal
      );
    }

    case 'COPLANAR': {
      // Check if all referenced nodes are coplanar
      const points: Vector3[] = [];
      for (const id of entityIds) {
        const node = nodes[id];
        if (node) {
          points.push(node.position);
        }
      }
      return points.length >= 3 ? checkCoplanar(points) : true;
    }

    case 'SYMMETRIC': {
      const planeConstraint = constraint as import('../types/constraints').PlaneConstraint;
      if (!planeConstraint.plane) return false;

      // Can be symmetric nodes or symmetric edges
      if (entityIds.length === 2) {
        // Check if they're nodes or edges
        const node1 = nodes[entityIds[0]];
        const node2 = nodes[entityIds[1]];
        const edge1 = edges[entityIds[0]];
        const edge2 = edges[entityIds[1]];

        if (node1 && node2) {
          return checkSymmetricNodes(
            node1,
            node2,
            planeConstraint.plane.type,
            planeConstraint.plane.origin,
            planeConstraint.plane.normal
          );
        }

        if (edge1 && edge2) {
          return checkSymmetricEdges(
            edge1,
            edge2,
            nodes,
            planeConstraint.plane.type,
            planeConstraint.plane.origin,
            planeConstraint.plane.normal
          );
        }
      }
      return false;
    }

    case 'FIX_POSITION': {
      // FIX_POSITION is always satisfied (it's a reference, not a check)
      return true;
    }

    case 'FIX_DIRECTION': {
      // FIX_DIRECTION is always satisfied (it's a reference, not a check)
      return true;
    }

    default:
      // For dimensional and other constraints, return true by default
      // (full validation would require the constraint value)
      return true;
  }
}

// ============================================
// Auto-Constraint Inference
// ============================================

/**
 * Infer constraints for a new edge based on its geometry
 */
export function inferEdgeConstraints(
  edge: Edge,
  nodes: Record<string, Node>,
  existingEdges: Record<string, Edge>,
  thresholdDegrees: number = 5
): GeometricConstraintType[] {
  const inferred: GeometricConstraintType[] = [];
  const dir = edgeDirection(edge, nodes);

  if (!dir) return inferred;

  const threshold = Math.sin(thresholdDegrees * (Math.PI / 180));

  // Check axis alignment
  const absX = Math.abs(dir[0]);
  const absY = Math.abs(dir[1]);
  const absZ = Math.abs(dir[2]);

  // Along X: X component close to 1, others close to 0
  if (absX > 1 - threshold && absY < threshold && absZ < threshold) {
    inferred.push('ALONG_X');
  }
  // Along Y
  else if (absY > 1 - threshold && absX < threshold && absZ < threshold) {
    inferred.push('ALONG_Y');
  }
  // Along Z (Vertical)
  else if (absZ > 1 - threshold && absX < threshold && absY < threshold) {
    inferred.push('ALONG_Z');
  }
  // Horizontal (in XY plane)
  else if (absZ < threshold) {
    inferred.push('HORIZONTAL');
  }

  // Check parallelism with existing edges
  const parallelThreshold = Math.sin(3 * (Math.PI / 180)); // 3 degrees
  for (const existingEdge of Object.values(existingEdges)) {
    if (existingEdge.id === edge.id) continue;

    const existingDir = edgeDirection(existingEdge, nodes);
    if (!existingDir) continue;

    const crossProd = cross(dir, existingDir);
    const crossLen = vectorLength(crossProd);

    if (crossLen < parallelThreshold) {
      // Found parallel edge - don't add PARALLEL constraint automatically
      // as it might create too many constraints
      // inferred.push('PARALLEL');
    }

    // Check perpendicular
    const d = Math.abs(dot(dir, existingDir));
    if (d < parallelThreshold) {
      // Found perpendicular edge
      // inferred.push('PERPENDICULAR');
    }
  }

  return inferred;
}

// ============================================
// Simple Constraint Solver
// ============================================

/**
 * Simple constraint solver - validates all constraints and reports status
 *
 * Note: This is a validation-only solver. Full geometric constraint solving
 * requires a dedicated solver (D-Cubed, LEDAS, or similar) which should be
 * implemented in SKELCAD Engine as an ENGINE REQUEST.
 */
export function solveConstraints(
  constraints: Record<string, Constraint>,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>
): ConstraintSolverResult {
  const startTime = performance.now();

  const satisfied: string[] = [];
  const violated: string[] = [];
  const conflicting: string[] = [];
  const redundant: string[] = [];

  // Check each constraint
  for (const constraint of Object.values(constraints)) {
    const isSatisfied = isConstraintSatisfied(constraint, nodes, edges);

    if (isSatisfied) {
      satisfied.push(constraint.id);
    } else {
      violated.push(constraint.id);
    }
  }

  // Determine overall status
  let status: ConstraintSystemStatus;
  if (violated.length > 0) {
    status = 'over-constrained'; // Simplified - real solver would distinguish
  } else if (Object.keys(constraints).length === 0) {
    status = 'under-constrained';
  } else {
    status = 'well-constrained';
  }

  // Calculate degrees of freedom (simplified)
  // Real DOF calculation requires knowing which nodes are fixed
  const nodeCount = Object.keys(nodes).length;
  const constraintCount = Object.keys(constraints).length;
  // Each node has 3 DOF, each constraint removes some
  const estimatedDOF = Math.max(0, nodeCount * 3 - constraintCount);

  const endTime = performance.now();

  return {
    status,
    degreesOfFreedom: estimatedDOF,
    satisfiedConstraints: satisfied,
    violatedConstraints: violated,
    conflictingConstraints: conflicting,
    redundantConstraints: redundant,
    solveTime: endTime - startTime,
  };
}

// ============================================
// Constraint Application Helpers
// ============================================

/**
 * Calculate the position that would satisfy an ALONG_X constraint
 * Returns new position for the "to" node given the "from" node is fixed
 */
export function applyAlongX(
  fromPos: Vector3,
  toPos: Vector3
): Vector3 {
  // Keep X position of toPos, but set Y and Z to match fromPos
  const length = distance(fromPos, toPos);
  const dx = toPos[0] - fromPos[0];
  const sign = dx >= 0 ? 1 : -1;

  return [
    fromPos[0] + sign * length,
    fromPos[1],
    fromPos[2],
  ];
}

/**
 * Calculate the position that would satisfy an ALONG_Y constraint
 */
export function applyAlongY(
  fromPos: Vector3,
  toPos: Vector3
): Vector3 {
  const length = distance(fromPos, toPos);
  const dy = toPos[1] - fromPos[1];
  const sign = dy >= 0 ? 1 : -1;

  return [
    fromPos[0],
    fromPos[1] + sign * length,
    fromPos[2],
  ];
}

/**
 * Calculate the position that would satisfy an ALONG_Z constraint
 */
export function applyAlongZ(
  fromPos: Vector3,
  toPos: Vector3
): Vector3 {
  const length = distance(fromPos, toPos);
  const dz = toPos[2] - fromPos[2];
  const sign = dz >= 0 ? 1 : -1;

  return [
    fromPos[0],
    fromPos[1],
    fromPos[2] + sign * length,
  ];
}

/**
 * Calculate the position that would satisfy a specific length constraint
 */
export function applyLength(
  fromPos: Vector3,
  toPos: Vector3,
  targetLength: number
): Vector3 {
  const dx = toPos[0] - fromPos[0];
  const dy = toPos[1] - fromPos[1];
  const dz = toPos[2] - fromPos[2];
  const currentLength = Math.sqrt(dx * dx + dy * dy + dz * dz);

  if (currentLength < 0.0001) {
    // If current length is zero, extend along X
    return [fromPos[0] + targetLength, fromPos[1], fromPos[2]];
  }

  const scale = targetLength / currentLength;

  return [
    fromPos[0] + dx * scale,
    fromPos[1] + dy * scale,
    fromPos[2] + dz * scale,
  ];
}

// ============================================
// Edge Calculation Functions
// (Extracted from constraintStore for proper separation)
// ============================================

/**
 * Calculate the length of an edge
 */
export function calculateEdgeLength(
  edge: Edge,
  nodes: Record<string, Node>
): number {
  const fromNode = nodes[edge.fromNode];
  const toNode = nodes[edge.toNode];
  if (!fromNode || !toNode) return 0;
  return distance(fromNode.position, toNode.position);
}

/**
 * Calculate angle between two edges that share a common node
 * Returns angle in degrees, or null if edges don't share a node
 */
export function calculateAngleBetweenEdges(
  edge1: Edge,
  edge2: Edge,
  nodes: Record<string, Node>
): number | null {
  // Find common node
  const edge1Nodes = [edge1.fromNode, edge1.toNode];
  const edge2Nodes = [edge2.fromNode, edge2.toNode];
  const commonNodeId = edge1Nodes.find((n) => edge2Nodes.includes(n));

  if (!commonNodeId) return null;

  const commonNode = nodes[commonNodeId];
  if (!commonNode) return null;

  // Get other nodes
  const other1Id = edge1.fromNode === commonNodeId ? edge1.toNode : edge1.fromNode;
  const other2Id = edge2.fromNode === commonNodeId ? edge2.toNode : edge2.fromNode;

  const other1 = nodes[other1Id];
  const other2 = nodes[other2Id];
  if (!other1 || !other2) return null;

  // Calculate vectors from common node
  const v1: Vector3 = [
    other1.position[0] - commonNode.position[0],
    other1.position[1] - commonNode.position[1],
    other1.position[2] - commonNode.position[2],
  ];
  const v2: Vector3 = [
    other2.position[0] - commonNode.position[0],
    other2.position[1] - commonNode.position[1],
    other2.position[2] - commonNode.position[2],
  ];

  return angleBetweenVectors(v1, v2);
}

/**
 * Configuration for auto-constraint inference
 */
export interface InferConstraintConfig {
  enabled: boolean;
  autoAlongAxis: boolean;
  axisSnapThreshold: number; // degrees
}

/**
 * Infer a constraint type from edge geometry
 * Used for auto-constraint feature
 */
export function inferConstraintFromEdge(
  edge: Edge,
  nodes: Record<string, Node>,
  config: InferConstraintConfig
): GeometricConstraintType | null {
  if (!config.enabled) return null;

  const fromNode = nodes[edge.fromNode];
  const toNode = nodes[edge.toNode];
  if (!fromNode || !toNode) return null;

  const dx = toNode.position[0] - fromNode.position[0];
  const dy = toNode.position[1] - fromNode.position[1];
  const dz = toNode.position[2] - fromNode.position[2];
  const length = Math.sqrt(dx * dx + dy * dy + dz * dz);

  if (length < 0.001) return null;

  // Normalize direction
  const nx = dx / length;
  const ny = dy / length;
  const nz = dz / length;

  const threshold = config.axisSnapThreshold * (Math.PI / 180);

  // Check Along X (direction close to [1,0,0] or [-1,0,0])
  if (config.autoAlongAxis) {
    const dotX = Math.abs(nx);
    const dotY = Math.abs(ny);
    const dotZ = Math.abs(nz);

    // Along X: high X component, low Y and Z
    if (dotX > Math.cos(threshold) && dotY < Math.sin(threshold) && dotZ < Math.sin(threshold)) {
      return 'ALONG_X';
    }

    // Along Y: high Y component, low X and Z
    if (dotY > Math.cos(threshold) && dotX < Math.sin(threshold) && dotZ < Math.sin(threshold)) {
      return 'ALONG_Y';
    }

    // Along Z: high Z component, low X and Y
    if (dotZ > Math.cos(threshold) && dotX < Math.sin(threshold) && dotY < Math.sin(threshold)) {
      return 'ALONG_Z';
    }
  }

  return null;
}

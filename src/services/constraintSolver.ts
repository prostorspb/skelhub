/**
 * Constraint Solver Service
 *
 * DOF calculation, conflict detection, and iterative solving.
 * Part of the constraint system layered architecture:
 *
 * - constraintOrchestrator (entry point for UI)
 *   └── constraintService (geometry validation, basic application)
 *   └── constraintSolver (DOF, conflicts, iterative solving) ← THIS FILE
 *
 * Naming conventions:
 * - calculate*: Compute DOF values (returns number/object)
 * - check*: Validate constraint relationships (returns boolean)
 * - is*: Predicate about constraint state (returns boolean)
 * - find*: Search for constraints matching criteria (returns IDs or pairs)
 * - run*: Execute iterative algorithm (returns result object)
 * - generate*: Create suggestions (returns array)
 * - solve*: Full system solving (returns result object)
 *
 * Note: UI components should use ConstraintOrchestrator, not this service directly.
 * See: src/services/constraintOrchestrator.ts
 *
 * Limitation: This is a simplified solver. Full parametric constraint solving
 * requires a dedicated solver (D-Cubed, LEDAS) - see ENGINE_REQUESTS.md.
 */

import type {
  Vector3,
  Node,
  Edge,
  Constraint,
  ConstraintSystemStatus,
  ConstraintSolverResult,
  ConstraintFix,
  ConstraintStatus,
} from '../types';
import type {
  GeometricConstraintType,
  DimensionalConstraint,
} from '../types/constraints';
import {
  isConstraintSatisfied,
  distance,
  applyAlongX,
  applyAlongY,
  applyAlongZ,
  applyLength,
} from './constraintService';

// ============================================
// DOF Calculation
// ============================================

/**
 * DOF contribution per constraint type
 * These are approximations - real DOF depends on constraint configuration
 */
const CONSTRAINT_DOF_REMOVED: Record<string, number> = {
  // Axis constraints remove 2 DOF (fix 2 directions)
  ALONG_X: 2,
  ALONG_Y: 2,
  ALONG_Z: 2,
  HORIZONTAL: 1,  // Only fixes Z component
  VERTICAL: 2,    // Fixes X and Y

  // Point constraints
  COINCIDENT: 3,  // Merges two points
  MIDPOINT: 3,    // Fixes point on edge
  ON_EDGE: 2,     // Point can still slide along edge (1 DOF left)

  // Line constraints
  PARALLEL: 2,    // Fixes 2 rotational DOF
  PERPENDICULAR: 1,  // Fixes 1 angle
  COLLINEAR: 4,   // Parallel + on same line
  EQUAL_LENGTH: 1,  // Fixes 1 dimensional DOF

  // Plane constraints
  ON_PLANE: 1,    // Removes 1 DOF (normal direction)
  COPLANAR: 1,    // Per additional point

  // Symmetry
  SYMMETRIC: 3,   // Per point pair

  // Lock
  FIX_POSITION: 3,  // Fixes all 3 coordinates
  FIX_DIRECTION: 2, // Fixes direction

  // Dimensional
  LENGTH: 1,
  DISTANCE: 1,
  DISTANCE_X: 1,
  DISTANCE_Y: 1,
  DISTANCE_Z: 1,
  ANGLE: 1,
  DIHEDRAL_ANGLE: 1,
  RADIUS: 1,
};

/**
 * Calculate total Degrees of Freedom for the system
 *
 * DOF = 3 * (number of free nodes) - (constraints removed)
 *
 * Fixed nodes have 0 DOF contribution
 */
export function calculateDOF(
  nodes: Record<string, Node>,
  _edges: Record<string, Edge>,
  constraints: Record<string, Constraint>
): number {
  const nodeCount = Object.keys(nodes).length;

  // Start with 3 DOF per node
  let totalDOF = nodeCount * 3;

  // Subtract DOF removed by each constraint
  for (const constraint of Object.values(constraints)) {
    const dofRemoved = CONSTRAINT_DOF_REMOVED[constraint.type] || 0;
    totalDOF -= dofRemoved;
  }

  // DOF cannot be negative (over-constrained shows as 0)
  return Math.max(0, totalDOF);
}

/**
 * Calculate DOF per node
 * Returns map of nodeId -> remaining DOF
 */
export function calculateNodeDOF(
  nodes: Record<string, Node>,
  constraints: Record<string, Constraint>
): Record<string, number> {
  const nodeDOF: Record<string, number> = {};

  // Initialize all nodes with 3 DOF
  for (const nodeId of Object.keys(nodes)) {
    nodeDOF[nodeId] = 3;
  }

  // Reduce DOF based on constraints
  for (const constraint of Object.values(constraints)) {
    const dofRemoved = CONSTRAINT_DOF_REMOVED[constraint.type] || 0;

    // Distribute DOF reduction across involved nodes
    const involvedNodes = constraint.entityIds.filter(id => nodes[id]);
    if (involvedNodes.length === 0) continue;

    const dofPerNode = dofRemoved / involvedNodes.length;

    for (const nodeId of involvedNodes) {
      nodeDOF[nodeId] = Math.max(0, nodeDOF[nodeId] - dofPerNode);
    }
  }

  return nodeDOF;
}

// ============================================
// Conflict Detection
// ============================================

/**
 * Check if two constraints conflict
 */
export function checkConstraintConflict(
  c1: Constraint,
  c2: Constraint,
  _nodes: Record<string, Node>,
  edges: Record<string, Edge>
): boolean {
  // Same entity, incompatible types
  const sharedEntities = c1.entityIds.filter(id => c2.entityIds.includes(id));
  if (sharedEntities.length === 0) return false;

  // Check specific conflicts
  const type1 = c1.type;
  const type2 = c2.type;

  // Axis alignment conflicts
  const axisTypes: GeometricConstraintType[] = ['ALONG_X', 'ALONG_Y', 'ALONG_Z'];
  if (axisTypes.includes(type1 as GeometricConstraintType) &&
      axisTypes.includes(type2 as GeometricConstraintType) &&
      type1 !== type2) {
    // Same edge cannot be along different axes
    if (sharedEntities.some(id => edges[id])) {
      return true;
    }
  }

  // HORIZONTAL and VERTICAL conflict
  if ((type1 === 'HORIZONTAL' && type2 === 'VERTICAL') ||
      (type1 === 'VERTICAL' && type2 === 'HORIZONTAL')) {
    if (sharedEntities.some(id => edges[id])) {
      return true;
    }
  }

  // PARALLEL and PERPENDICULAR conflict
  if ((type1 === 'PARALLEL' && type2 === 'PERPENDICULAR') ||
      (type1 === 'PERPENDICULAR' && type2 === 'PARALLEL')) {
    // Check if same edge pair
    const edges1 = c1.entityIds.filter(id => edges[id]).sort();
    const edges2 = c2.entityIds.filter(id => edges[id]).sort();
    if (edges1.length === 2 && edges2.length === 2 &&
        edges1[0] === edges2[0] && edges1[1] === edges2[1]) {
      return true;
    }
  }

  // LENGTH constraints with different values
  if (type1 === 'LENGTH' && type2 === 'LENGTH') {
    const dc1 = c1 as DimensionalConstraint;
    const dc2 = c2 as DimensionalConstraint;
    if (Math.abs(dc1.value - dc2.value) > 0.001) {
      // Same edge, different lengths
      if (sharedEntities.some(id => edges[id])) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Find all conflicting constraint pairs
 */
export function findConflicts(
  constraints: Record<string, Constraint>,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>
): Array<[string, string]> {
  const conflicts: Array<[string, string]> = [];
  const constraintList = Object.values(constraints);

  for (let i = 0; i < constraintList.length; i++) {
    for (let j = i + 1; j < constraintList.length; j++) {
      if (checkConstraintConflict(constraintList[i], constraintList[j], nodes, edges)) {
        conflicts.push([constraintList[i].id, constraintList[j].id]);
      }
    }
  }

  return conflicts;
}

// ============================================
// Redundancy Detection
// ============================================

/**
 * Check if a constraint is redundant (implied by others)
 */
export function isConstraintRedundant(
  constraint: Constraint,
  otherConstraints: Constraint[],
  _nodes: Record<string, Node>,
  _edges: Record<string, Edge>
): boolean {
  // A constraint is redundant if removing it doesn't change
  // whether the geometry satisfies all constraints

  // For now, detect simple redundancies:

  // 1. Duplicate constraints
  for (const other of otherConstraints) {
    if (other.id === constraint.id) continue;

    if (other.type === constraint.type) {
      const sameEntities =
        constraint.entityIds.length === other.entityIds.length &&
        constraint.entityIds.every(id => other.entityIds.includes(id));

      if (sameEntities) {
        return true;
      }
    }
  }

  // 2. ALONG_X implies HORIZONTAL
  if (constraint.type === 'HORIZONTAL') {
    const hasAlongX = otherConstraints.some(
      c => c.type === 'ALONG_X' &&
           c.entityIds.some(id => constraint.entityIds.includes(id))
    );
    if (hasAlongX) return true;
  }

  // 3. ALONG_Z implies VERTICAL
  if (constraint.type === 'VERTICAL') {
    const hasAlongZ = otherConstraints.some(
      c => c.type === 'ALONG_Z' &&
           c.entityIds.some(id => constraint.entityIds.includes(id))
    );
    if (hasAlongZ) return true;
  }

  // 4. COLLINEAR implies PARALLEL
  if (constraint.type === 'PARALLEL') {
    const hasCollinear = otherConstraints.some(
      c => c.type === 'COLLINEAR' &&
           c.entityIds.every(id => constraint.entityIds.includes(id))
    );
    if (hasCollinear) return true;
  }

  return false;
}

/**
 * Find all redundant constraints
 */
export function findRedundant(
  constraints: Record<string, Constraint>,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>
): string[] {
  const redundant: string[] = [];
  const constraintList = Object.values(constraints);

  for (const constraint of constraintList) {
    const others = constraintList.filter(c => c.id !== constraint.id);
    if (isConstraintRedundant(constraint, others, nodes, edges)) {
      redundant.push(constraint.id);
    }
  }

  return redundant;
}

// ============================================
// Iterative Solver
// ============================================

const MAX_ITERATIONS = 100;
const CONVERGENCE_THRESHOLD = 0.0001;

// ----------------------------------------
// Constraint Solvers (decomposed helpers)
// ----------------------------------------

/**
 * Solve edge-based axis constraint (ALONG_X, ALONG_Y, ALONG_Z)
 */
function solveAxisConstraint(
  edge: Edge,
  nodes: Record<string, Node>,
  fixedNodeIds: Set<string>,
  applyFn: (from: Vector3, to: Vector3) => Vector3
): boolean {
  const fromNode = nodes[edge.fromNode];
  const toNode = nodes[edge.toNode];
  if (!fromNode || !toNode) return false;

  if (!fixedNodeIds.has(edge.toNode)) {
    const newPos = applyFn(fromNode.position, toNode.position);
    nodes[edge.toNode] = { ...toNode, position: newPos };
    return true;
  } else if (!fixedNodeIds.has(edge.fromNode)) {
    const newPos = applyFn(toNode.position, fromNode.position);
    nodes[edge.fromNode] = { ...fromNode, position: newPos };
    return true;
  }
  return false;
}

/**
 * Solve LENGTH constraint
 */
function solveLengthConstraint(
  edge: Edge,
  nodes: Record<string, Node>,
  fixedNodeIds: Set<string>,
  targetLength: number
): boolean {
  const fromNode = nodes[edge.fromNode];
  const toNode = nodes[edge.toNode];
  if (!fromNode || !toNode) return false;

  if (!fixedNodeIds.has(edge.toNode)) {
    const newPos = applyLength(fromNode.position, toNode.position, targetLength);
    nodes[edge.toNode] = { ...toNode, position: newPos };
    return true;
  } else if (!fixedNodeIds.has(edge.fromNode)) {
    const newPos = applyLength(toNode.position, fromNode.position, targetLength);
    nodes[edge.fromNode] = { ...fromNode, position: newPos };
    return true;
  }
  return false;
}

/**
 * Solve COINCIDENT constraint
 */
function solveCoincidentConstraint(
  nodeId1: string,
  nodeId2: string,
  nodes: Record<string, Node>,
  fixedNodeIds: Set<string>
): boolean {
  const node1 = nodes[nodeId1];
  const node2 = nodes[nodeId2];
  if (!node1 || !node2) return false;

  if (!fixedNodeIds.has(nodeId2)) {
    nodes[nodeId2] = { ...node2, position: [...node1.position] };
    return true;
  } else if (!fixedNodeIds.has(nodeId1)) {
    nodes[nodeId1] = { ...node1, position: [...node2.position] };
    return true;
  }
  return false;
}

/**
 * Solve MIDPOINT constraint
 */
function solveMidpointConstraint(
  nodeId: string,
  edge: Edge,
  nodes: Record<string, Node>,
  fixedNodeIds: Set<string>
): boolean {
  const node = nodes[nodeId];
  const fromNode = nodes[edge.fromNode];
  const toNode = nodes[edge.toNode];
  if (!node || !fromNode || !toNode) return false;

  if (!fixedNodeIds.has(nodeId)) {
    const midpoint: Vector3 = [
      (fromNode.position[0] + toNode.position[0]) / 2,
      (fromNode.position[1] + toNode.position[1]) / 2,
      (fromNode.position[2] + toNode.position[2]) / 2,
    ];
    nodes[nodeId] = { ...node, position: midpoint };
    return true;
  }
  return false;
}

/**
 * Solve HORIZONTAL constraint (Z aligned)
 */
function solveHorizontalConstraint(
  edge: Edge,
  nodes: Record<string, Node>,
  fixedNodeIds: Set<string>
): boolean {
  const fromNode = nodes[edge.fromNode];
  const toNode = nodes[edge.toNode];
  if (!fromNode || !toNode) return false;

  if (!fixedNodeIds.has(edge.toNode)) {
    const newPos: Vector3 = [
      toNode.position[0],
      toNode.position[1],
      fromNode.position[2],
    ];
    nodes[edge.toNode] = { ...toNode, position: newPos };
    return true;
  }
  return false;
}

/**
 * Solve VERTICAL constraint (X,Y aligned)
 */
function solveVerticalConstraint(
  edge: Edge,
  nodes: Record<string, Node>,
  fixedNodeIds: Set<string>
): boolean {
  const fromNode = nodes[edge.fromNode];
  const toNode = nodes[edge.toNode];
  if (!fromNode || !toNode) return false;

  if (!fixedNodeIds.has(edge.toNode)) {
    const len = distance(fromNode.position, toNode.position);
    const dz = toNode.position[2] - fromNode.position[2];
    const sign = dz >= 0 ? 1 : -1;
    const newPos: Vector3 = [
      fromNode.position[0],
      fromNode.position[1],
      fromNode.position[2] + sign * len,
    ];
    nodes[edge.toNode] = { ...toNode, position: newPos };
    return true;
  }
  return false;
}

// ----------------------------------------
// Main constraint solver dispatcher
// ----------------------------------------

/**
 * Solve a single constraint by moving nodes
 * Returns true if constraint was applied, false if already satisfied
 */
function solveConstraint(
  constraint: Constraint,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  fixedNodeIds: Set<string>
): boolean {
  if (isConstraintSatisfied(constraint, nodes, edges)) {
    return false;
  }

  const { type, entityIds } = constraint;

  switch (type) {
    case 'ALONG_X': {
      const edge = edges[entityIds[0]];
      return edge ? solveAxisConstraint(edge, nodes, fixedNodeIds, applyAlongX) : false;
    }

    case 'ALONG_Y': {
      const edge = edges[entityIds[0]];
      return edge ? solveAxisConstraint(edge, nodes, fixedNodeIds, applyAlongY) : false;
    }

    case 'ALONG_Z': {
      const edge = edges[entityIds[0]];
      return edge ? solveAxisConstraint(edge, nodes, fixedNodeIds, applyAlongZ) : false;
    }

    case 'LENGTH': {
      const dc = constraint as DimensionalConstraint;
      const edge = edges[entityIds[0]];
      return edge ? solveLengthConstraint(edge, nodes, fixedNodeIds, dc.value) : false;
    }

    case 'COINCIDENT': {
      return solveCoincidentConstraint(entityIds[0], entityIds[1], nodes, fixedNodeIds);
    }

    case 'MIDPOINT': {
      const edge = edges[entityIds[1]];
      return edge ? solveMidpointConstraint(entityIds[0], edge, nodes, fixedNodeIds) : false;
    }

    case 'HORIZONTAL': {
      const edge = edges[entityIds[0]];
      return edge ? solveHorizontalConstraint(edge, nodes, fixedNodeIds) : false;
    }

    case 'VERTICAL': {
      const edge = edges[entityIds[0]];
      return edge ? solveVerticalConstraint(edge, nodes, fixedNodeIds) : false;
    }

    default:
      return false;
  }
}

/**
 * Calculate total error (sum of unsatisfied constraints)
 */
function calculateError(
  constraints: Record<string, Constraint>,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>
): number {
  let error = 0;

  for (const constraint of Object.values(constraints)) {
    if (!isConstraintSatisfied(constraint, nodes, edges)) {
      error += 1;
    }
  }

  return error;
}

/**
 * Run iterative constraint solver
 *
 * This is a simple iterative solver that applies constraints one by one
 * until convergence or max iterations.
 *
 * Returns modified nodes (creates a copy, doesn't mutate input)
 */
export function runIterativeSolver(
  constraints: Record<string, Constraint>,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  fixedNodeIds: string[] = []
): {
  nodes: Record<string, Node>;
  iterations: number;
  converged: boolean;
  finalError: number;
} {
  // Create mutable copy of nodes
  const workingNodes: Record<string, Node> = {};
  for (const [id, node] of Object.entries(nodes)) {
    workingNodes[id] = { ...node, position: [...node.position] };
  }

  const fixedSet = new Set(fixedNodeIds);

  // Find nodes with FIX_POSITION constraints
  for (const constraint of Object.values(constraints)) {
    if (constraint.type === 'FIX_POSITION') {
      for (const entityId of constraint.entityIds) {
        if (nodes[entityId]) {
          fixedSet.add(entityId);
        }
      }
    }
  }

  let prevError = calculateError(constraints, workingNodes, edges);
  let iterations = 0;
  let converged = false;

  while (iterations < MAX_ITERATIONS) {
    iterations++;

    // Apply each constraint
    for (const constraint of Object.values(constraints)) {
      solveConstraint(constraint, workingNodes, edges, fixedSet);
    }

    // Check convergence
    const currentError = calculateError(constraints, workingNodes, edges);

    if (currentError === 0) {
      converged = true;
      break;
    }

    if (Math.abs(prevError - currentError) < CONVERGENCE_THRESHOLD) {
      // Stuck - no progress
      break;
    }

    prevError = currentError;
  }

  return {
    nodes: workingNodes,
    iterations,
    converged,
    finalError: calculateError(constraints, workingNodes, edges),
  };
}

// ============================================
// Suggested Fixes
// ============================================

/**
 * Generate suggested fixes for constraint issues
 */
export function generateSuggestedFixes(
  constraints: Record<string, Constraint>,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  conflicts: Array<[string, string]>,
  redundant: string[],
  _violated: string[]
): ConstraintFix[] {
  const fixes: ConstraintFix[] = [];

  // Suggest removing redundant constraints
  for (const constraintId of redundant) {
    const constraint = constraints[constraintId];
    if (constraint) {
      fixes.push({
        type: 'remove',
        constraintId,
        description: `Remove redundant ${constraint.type} constraint`,
      });
    }
  }

  // Suggest removing one of each conflicting pair
  for (const [id1, id2] of conflicts) {
    const c1 = constraints[id1];
    const c2 = constraints[id2];
    if (c1 && c2) {
      // Prefer removing auto-generated constraints
      if (c1.auto && !c2.auto) {
        fixes.push({
          type: 'remove',
          constraintId: id1,
          description: `Remove conflicting ${c1.type} (conflicts with ${c2.type})`,
        });
      } else if (c2.auto && !c1.auto) {
        fixes.push({
          type: 'remove',
          constraintId: id2,
          description: `Remove conflicting ${c2.type} (conflicts with ${c1.type})`,
        });
      } else {
        // Both manual or both auto - suggest removing the newer one
        const newer = (c1.createdAt || 0) > (c2.createdAt || 0) ? c1 : c2;
        fixes.push({
          type: 'remove',
          constraintId: newer.id,
          description: `Remove conflicting ${newer.type}`,
        });
      }
    }
  }

  // Suggest adding FIX_POSITION to anchor the system
  const nodeCount = Object.keys(nodes).length;
  const hasFixedNode = Object.values(constraints).some(c => c.type === 'FIX_POSITION');

  if (nodeCount > 0 && !hasFixedNode) {
    // Find a good node to fix (one with most connections)
    let bestNode = Object.keys(nodes)[0];
    let maxConnections = 0;

    for (const nodeId of Object.keys(nodes)) {
      const connections = Object.values(edges).filter(
        e => e.fromNode === nodeId || e.toNode === nodeId
      ).length;
      if (connections > maxConnections) {
        maxConnections = connections;
        bestNode = nodeId;
      }
    }

    fixes.push({
      type: 'add',
      description: 'Fix a reference node to anchor the system',
      newConstraint: {
        type: 'FIX_POSITION',
        entityIds: [bestNode],
        auto: false,
      },
    });
  }

  return fixes;
}

// ============================================
// Main Solver Function
// ============================================

/**
 * Comprehensive constraint solver
 *
 * Analyzes constraints, detects issues, attempts to solve,
 * and provides suggestions for fixing problems.
 */
export function solveConstraintSystem(
  constraints: Record<string, Constraint>,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  options: {
    attemptSolve?: boolean;
    maxIterations?: number;
  } = {}
): ConstraintSolverResult & {
  solvedNodes?: Record<string, Node>;
} {
  const startTime = performance.now();

  const { attemptSolve = false } = options;

  // 1. Validate all constraints
  const satisfied: string[] = [];
  const violated: string[] = [];
  const constraintStatuses: Record<string, ConstraintStatus> = {};

  for (const constraint of Object.values(constraints)) {
    const isSatisfied = isConstraintSatisfied(constraint, nodes, edges);
    if (isSatisfied) {
      satisfied.push(constraint.id);
      constraintStatuses[constraint.id] = 'satisfied';
    } else {
      violated.push(constraint.id);
      constraintStatuses[constraint.id] = 'violated';
    }
  }

  // 2. Find conflicts
  const conflictPairs = findConflicts(constraints, nodes, edges);
  const conflicting = [...new Set(conflictPairs.flat())];

  // Update status for conflicting constraints
  for (const id of conflicting) {
    constraintStatuses[id] = 'conflict';
  }

  // 3. Find redundant constraints
  const redundant = findRedundant(constraints, nodes, edges);

  // Update status for redundant constraints
  for (const id of redundant) {
    if (constraintStatuses[id] !== 'conflict') {
      constraintStatuses[id] = 'redundant';
    }
  }

  // 4. Calculate DOF
  const dof = calculateDOF(nodes, edges, constraints);

  // 5. Determine system status
  let status: ConstraintSystemStatus;
  if (conflicting.length > 0) {
    status = 'over-constrained';
  } else if (violated.length > 0 && dof === 0) {
    status = 'inconsistent';
  } else if (dof > 0) {
    status = 'under-constrained';
  } else {
    status = 'well-constrained';
  }

  // 6. Generate suggested fixes
  const suggestedFixes = generateSuggestedFixes(
    constraints,
    nodes,
    edges,
    conflictPairs,
    redundant,
    violated
  );

  // 7. Attempt to solve (if requested)
  let solvedNodes: Record<string, Node> | undefined;
  if (attemptSolve && violated.length > 0 && conflicting.length === 0) {
    const solverResult = runIterativeSolver(constraints, nodes, edges);
    if (solverResult.converged || solverResult.finalError < violated.length) {
      solvedNodes = solverResult.nodes;
    }
  }

  const endTime = performance.now();

  return {
    status,
    degreesOfFreedom: dof,
    satisfiedConstraints: satisfied,
    violatedConstraints: violated,
    conflictingConstraints: conflicting,
    redundantConstraints: redundant,
    suggestedFixes,
    solveTime: endTime - startTime,
    solvedNodes,
  };
}

// ============================================
// Exports for use in constraintStore
// ============================================

export {
  CONSTRAINT_DOF_REMOVED,
};

/**
 * Constraint Orchestrator
 *
 * Unified API for constraint operations in Frame Mode.
 * Combines constraintService (validation/helpers) and constraintSolver (solving)
 * into a single coherent interface.
 *
 * This is the primary entry point for UI components that need to:
 * - Validate constraints
 * - Calculate system status (DOF, conflicts, redundancy)
 * - Apply constraints to geometry
 * - Get suggested fixes
 *
 * Created as part of NPREF-702: Constraint orchestrator service
 */

import type {
  Vector3,
  Node,
  Edge,
  Constraint,
  ConstraintSolverResult,
  ConstraintFix,
} from '../types';
import type {
  GeometricConstraintType,
} from '../types/constraints';

// Import from constraintService (validation/geometry)
import {
  isConstraintSatisfied,
  distance,
  edgeDirection,
  calculateEdgeLength,
  calculateAngleBetweenEdges,
  inferConstraintFromEdge,
  type InferConstraintConfig,
  // Validation functions
  checkAlongX,
  checkAlongY,
  checkAlongZ,
  checkParallel,
  checkPerpendicular,
  checkEqualLength,
  checkCoincident,
  checkMidpoint,
  checkCollinear,
  checkHorizontal,
  checkVertical,
  // Application functions
  applyAlongX,
  applyAlongY,
  applyAlongZ,
  applyLength,
} from './constraintService';

// Import from constraintSolver (solving/analysis)
import {
  calculateDOF,
  calculateNodeDOF,
  findConflicts,
  findRedundant,
  runIterativeSolver,
  generateSuggestedFixes,
  solveConstraintSystem,
} from './constraintSolver';

// ============================================
// Types
// ============================================

export interface ConstraintSystemState {
  nodes: Record<string, Node>;
  edges: Record<string, Edge>;
  constraints: Record<string, Constraint>;
}

export interface ConstraintAnalysis {
  dof: number;
  status: 'under-constrained' | 'well-constrained' | 'over-constrained';
  conflictPairs: Array<[string, string]>;
  redundantIds: string[];
  unsatisfiedIds: string[];
}

export interface ConstraintApplicationResult {
  success: boolean;
  updatedNodes: Record<string, Node>;
  message?: string;
}

// ============================================
// Orchestrator Class
// ============================================

/**
 * Constraint Orchestrator
 *
 * Stateless utility class that provides a unified API for constraint operations.
 * All methods are static - no instance needed.
 */
export class ConstraintOrchestrator {
  // ========================================
  // Analysis
  // ========================================

  /**
   * Analyze the constraint system
   * Returns DOF, conflicts, redundant constraints, and status
   */
  static analyze(state: ConstraintSystemState): ConstraintAnalysis {
    const { nodes, edges, constraints } = state;

    const dof = calculateDOF(nodes, edges, constraints);
    const conflictPairs = findConflicts(constraints, nodes, edges);
    const redundantIds = findRedundant(constraints, nodes, edges);

    // Find unsatisfied constraints
    const unsatisfiedIds: string[] = [];
    for (const constraint of Object.values(constraints)) {
      if (!isConstraintSatisfied(constraint, nodes, edges)) {
        unsatisfiedIds.push(constraint.id);
      }
    }

    // Determine overall status
    let status: 'under-constrained' | 'well-constrained' | 'over-constrained';
    if (conflictPairs.length > 0 || redundantIds.length > 0) {
      status = 'over-constrained';
    } else if (dof > 0) {
      status = 'under-constrained';
    } else {
      status = 'well-constrained';
    }

    return { dof, status, conflictPairs, redundantIds, unsatisfiedIds };
  }

  /**
   * Get DOF for all nodes
   * Returns mapping of nodeId -> remaining DOF
   */
  static getNodesDOF(
    state: ConstraintSystemState
  ): Record<string, number> {
    const { nodes, constraints } = state;
    return calculateNodeDOF(nodes, constraints);
  }

  // ========================================
  // Validation
  // ========================================

  /**
   * Check if a constraint is satisfied by current geometry
   */
  static isSatisfied(
    constraint: Constraint,
    state: ConstraintSystemState
  ): boolean {
    return isConstraintSatisfied(constraint, state.nodes, state.edges);
  }

  /**
   * Validate a specific constraint type against geometry
   */
  static validateConstraint(
    type: GeometricConstraintType,
    entityIds: string[],
    state: ConstraintSystemState
  ): boolean {
    const { nodes, edges } = state;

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

      case 'HORIZONTAL': {
        const edge = edges[entityIds[0]];
        return edge ? checkHorizontal(edge, nodes) : false;
      }

      case 'VERTICAL': {
        const edge = edges[entityIds[0]];
        return edge ? checkVertical(edge, nodes) : false;
      }

      default:
        return false;
    }
  }

  // ========================================
  // Solving
  // ========================================

  /**
   * Solve the constraint system
   * Returns updated node positions and status
   */
  static solve(state: ConstraintSystemState, options?: {
    attemptSolve?: boolean;
    maxIterations?: number;
  }): ConstraintSolverResult & { solvedNodes?: Record<string, Node> } {
    const { nodes, edges, constraints } = state;
    return solveConstraintSystem(constraints, nodes, edges, options);
  }

  /**
   * Run iterative solver (for real-time dragging)
   * Faster but less accurate than full solve
   */
  static solveIterative(
    state: ConstraintSystemState,
    fixedNodeIds: string[] = []
  ): {
    nodes: Record<string, Node>;
    iterations: number;
    converged: boolean;
    finalError: number;
  } {
    const { nodes, edges, constraints } = state;
    return runIterativeSolver(constraints, nodes, edges, fixedNodeIds);
  }

  /**
   * Get suggested fixes for constraint issues
   */
  static getSuggestedFixes(
    state: ConstraintSystemState
  ): ConstraintFix[] {
    const { nodes, edges, constraints } = state;

    // First analyze to get conflicts, redundant, violated
    const conflictPairs = findConflicts(constraints, nodes, edges);
    const redundantIds = findRedundant(constraints, nodes, edges);

    // Find violated constraints
    const violatedIds: string[] = [];
    for (const constraint of Object.values(constraints)) {
      if (!isConstraintSatisfied(constraint, nodes, edges)) {
        violatedIds.push(constraint.id);
      }
    }

    return generateSuggestedFixes(
      constraints,
      nodes,
      edges,
      conflictPairs,
      redundantIds,
      violatedIds
    );
  }

  // ========================================
  // Geometry Helpers
  // ========================================

  /**
   * Calculate edge length
   */
  static getEdgeLength(
    edgeId: string,
    state: ConstraintSystemState
  ): number {
    const edge = state.edges[edgeId];
    if (!edge) return 0;
    return calculateEdgeLength(edge, state.nodes);
  }

  /**
   * Calculate angle between two edges
   * Returns angle in degrees, or null if edges don't share a node
   */
  static getAngleBetweenEdges(
    edgeId1: string,
    edgeId2: string,
    state: ConstraintSystemState
  ): number | null {
    const edge1 = state.edges[edgeId1];
    const edge2 = state.edges[edgeId2];
    if (!edge1 || !edge2) return null;
    return calculateAngleBetweenEdges(edge1, edge2, state.nodes);
  }

  /**
   * Calculate distance between two nodes
   */
  static getDistanceBetweenNodes(
    nodeId1: string,
    nodeId2: string,
    state: ConstraintSystemState
  ): number {
    const node1 = state.nodes[nodeId1];
    const node2 = state.nodes[nodeId2];
    if (!node1 || !node2) return 0;
    return distance(node1.position, node2.position);
  }

  /**
   * Get edge direction (normalized)
   */
  static getEdgeDirection(
    edgeId: string,
    state: ConstraintSystemState
  ): Vector3 | null {
    const edge = state.edges[edgeId];
    if (!edge) return null;
    return edgeDirection(edge, state.nodes);
  }

  // ========================================
  // Auto-constraint
  // ========================================

  /**
   * Infer constraint type from edge geometry
   * Used for auto-constraint feature
   */
  static inferConstraint(
    edgeId: string,
    state: ConstraintSystemState,
    config: InferConstraintConfig
  ): GeometricConstraintType | null {
    const edge = state.edges[edgeId];
    if (!edge) return null;
    return inferConstraintFromEdge(edge, state.nodes, config);
  }

  // ========================================
  // Application
  // ========================================

  /**
   * Apply a constraint to geometry
   * Returns updated node positions
   */
  static applyConstraint(
    type: GeometricConstraintType | 'LENGTH',
    entityIds: string[],
    state: ConstraintSystemState,
    value?: number
  ): ConstraintApplicationResult {
    const { nodes, edges } = state;
    const updatedNodes = { ...nodes };

    try {
      switch (type) {
        case 'ALONG_X': {
          const edge = edges[entityIds[0]];
          if (!edge) return { success: false, updatedNodes, message: 'Edge not found' };

          const fromNode = updatedNodes[edge.fromNode];
          const toNode = updatedNodes[edge.toNode];
          if (!fromNode || !toNode) return { success: false, updatedNodes, message: 'Node not found' };

          const newPos = applyAlongX(fromNode.position, toNode.position);
          updatedNodes[edge.toNode] = { ...toNode, position: newPos };
          return { success: true, updatedNodes };
        }

        case 'ALONG_Y': {
          const edge = edges[entityIds[0]];
          if (!edge) return { success: false, updatedNodes, message: 'Edge not found' };

          const fromNode = updatedNodes[edge.fromNode];
          const toNode = updatedNodes[edge.toNode];
          if (!fromNode || !toNode) return { success: false, updatedNodes, message: 'Node not found' };

          const newPos = applyAlongY(fromNode.position, toNode.position);
          updatedNodes[edge.toNode] = { ...toNode, position: newPos };
          return { success: true, updatedNodes };
        }

        case 'ALONG_Z': {
          const edge = edges[entityIds[0]];
          if (!edge) return { success: false, updatedNodes, message: 'Edge not found' };

          const fromNode = updatedNodes[edge.fromNode];
          const toNode = updatedNodes[edge.toNode];
          if (!fromNode || !toNode) return { success: false, updatedNodes, message: 'Node not found' };

          const newPos = applyAlongZ(fromNode.position, toNode.position);
          updatedNodes[edge.toNode] = { ...toNode, position: newPos };
          return { success: true, updatedNodes };
        }

        case 'LENGTH': {
          if (value === undefined) {
            return { success: false, updatedNodes, message: 'Length value required' };
          }

          const edge = edges[entityIds[0]];
          if (!edge) return { success: false, updatedNodes, message: 'Edge not found' };

          const fromNode = updatedNodes[edge.fromNode];
          const toNode = updatedNodes[edge.toNode];
          if (!fromNode || !toNode) return { success: false, updatedNodes, message: 'Node not found' };

          const newPos = applyLength(fromNode.position, toNode.position, value);
          updatedNodes[edge.toNode] = { ...toNode, position: newPos };
          return { success: true, updatedNodes };
        }

        default:
          return { success: false, updatedNodes, message: `Constraint type ${type} not yet supported for direct application` };
      }
    } catch (error) {
      return {
        success: false,
        updatedNodes,
        message: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }
}

// ============================================
// Convenience Exports
// ============================================

// Re-export commonly used types
export type { InferConstraintConfig };

// Export individual functions for cases where class syntax is not preferred
export const analyzeConstraintSystem = ConstraintOrchestrator.analyze;
export const validateConstraint = ConstraintOrchestrator.validateConstraint;
export const solveConstraintSystemUnified = ConstraintOrchestrator.solve;
export const getSuggestedFixes = ConstraintOrchestrator.getSuggestedFixes;
export const orchestratorGetEdgeLength = ConstraintOrchestrator.getEdgeLength;
export const orchestratorGetAngle = ConstraintOrchestrator.getAngleBetweenEdges;

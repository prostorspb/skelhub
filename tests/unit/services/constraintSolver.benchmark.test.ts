/**
 * Constraint Solver Benchmark Tests
 *
 * Performance benchmarks for constraint solving on typical scenes.
 * Part of NPREF-705: Solver benchmark suite
 *
 * SLA (Service Level Agreement):
 * - Small scene (10 nodes): <10ms
 * - Medium scene (50 nodes): <50ms
 * - Large scene (200 nodes): <500ms
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  calculateDOF,
  findConflicts,
  findRedundant,
  runIterativeSolver,
  solveConstraintSystem,
} from '../../../src/services/constraintSolver';
import type { Node, Edge, Constraint } from '../../../src/types';

// ============================================
// Scene Generators
// ============================================

/**
 * Generate a linear chain of nodes and edges
 */
function generateLinearChain(nodeCount: number): {
  nodes: Record<string, Node>;
  edges: Record<string, Edge>;
  constraints: Record<string, Constraint>;
} {
  const nodes: Record<string, Node> = {};
  const edges: Record<string, Edge> = {};
  const constraints: Record<string, Constraint> = {};

  for (let i = 0; i < nodeCount; i++) {
    nodes[`n${i}`] = {
      id: `n${i}`,
      position: [i * 100, 0, 0],
      locked: i === 0, // First node is fixed
    };

    if (i > 0) {
      const edgeId = `e${i - 1}`;
      edges[edgeId] = {
        id: edgeId,
        fromNode: `n${i - 1}`,
        toNode: `n${i}`,
        profileId: 'default',
      };

      // Add ALONG_X constraint for each edge
      constraints[`c${i - 1}`] = {
        id: `c${i - 1}`,
        type: 'ALONG_X',
        entityIds: [edgeId],
        createdAt: Date.now(),
        auto: true,
      };
    }
  }

  return { nodes, edges, constraints };
}

/**
 * Generate a 2D grid of nodes
 */
function generateGrid(width: number, height: number): {
  nodes: Record<string, Node>;
  edges: Record<string, Edge>;
  constraints: Record<string, Constraint>;
} {
  const nodes: Record<string, Node> = {};
  const edges: Record<string, Edge> = {};
  const constraints: Record<string, Constraint> = {};

  let edgeIdx = 0;
  let constraintIdx = 0;

  // Create nodes
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const nodeId = `n${y}_${x}`;
      nodes[nodeId] = {
        id: nodeId,
        position: [x * 100, y * 100, 0],
        locked: x === 0 && y === 0,
      };
    }
  }

  // Create horizontal edges
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width - 1; x++) {
      const edgeId = `e${edgeIdx++}`;
      edges[edgeId] = {
        id: edgeId,
        fromNode: `n${y}_${x}`,
        toNode: `n${y}_${x + 1}`,
        profileId: 'default',
      };

      // Add ALONG_X constraint
      constraints[`c${constraintIdx++}`] = {
        id: `c${constraintIdx - 1}`,
        type: 'ALONG_X',
        entityIds: [edgeId],
        createdAt: Date.now(),
        auto: true,
      };
    }
  }

  // Create vertical edges
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width; x++) {
      const edgeId = `e${edgeIdx++}`;
      edges[edgeId] = {
        id: edgeId,
        fromNode: `n${y}_${x}`,
        toNode: `n${y + 1}_${x}`,
        profileId: 'default',
      };

      // Add ALONG_Y constraint
      constraints[`c${constraintIdx++}`] = {
        id: `c${constraintIdx - 1}`,
        type: 'ALONG_Y',
        entityIds: [edgeId],
        createdAt: Date.now(),
        auto: true,
      };
    }
  }

  return { nodes, edges, constraints };
}

/**
 * Generate a 3D cube frame structure
 */
function generateCubeFrame(size: number): {
  nodes: Record<string, Node>;
  edges: Record<string, Edge>;
  constraints: Record<string, Constraint>;
} {
  const nodes: Record<string, Node> = {};
  const edges: Record<string, Edge> = {};
  const constraints: Record<string, Constraint> = {};

  let edgeIdx = 0;
  let constraintIdx = 0;
  const spacing = 100;

  // Create nodes at cube vertices
  for (let z = 0; z <= size; z++) {
    for (let y = 0; y <= size; y++) {
      for (let x = 0; x <= size; x++) {
        const nodeId = `n${z}_${y}_${x}`;
        nodes[nodeId] = {
          id: nodeId,
          position: [x * spacing, y * spacing, z * spacing],
          locked: x === 0 && y === 0 && z === 0,
        };
      }
    }
  }

  // Create edges along X axis
  for (let z = 0; z <= size; z++) {
    for (let y = 0; y <= size; y++) {
      for (let x = 0; x < size; x++) {
        const edgeId = `e${edgeIdx++}`;
        edges[edgeId] = {
          id: edgeId,
          fromNode: `n${z}_${y}_${x}`,
          toNode: `n${z}_${y}_${x + 1}`,
          profileId: 'default',
        };
        constraints[`c${constraintIdx++}`] = {
          id: `c${constraintIdx - 1}`,
          type: 'ALONG_X',
          entityIds: [edgeId],
          createdAt: Date.now(),
          auto: true,
        };
      }
    }
  }

  // Create edges along Y axis
  for (let z = 0; z <= size; z++) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x <= size; x++) {
        const edgeId = `e${edgeIdx++}`;
        edges[edgeId] = {
          id: edgeId,
          fromNode: `n${z}_${y}_${x}`,
          toNode: `n${z}_${y + 1}_${x}`,
          profileId: 'default',
        };
        constraints[`c${constraintIdx++}`] = {
          id: `c${constraintIdx - 1}`,
          type: 'ALONG_Y',
          entityIds: [edgeId],
          createdAt: Date.now(),
          auto: true,
        };
      }
    }
  }

  // Create edges along Z axis
  for (let z = 0; z < size; z++) {
    for (let y = 0; y <= size; y++) {
      for (let x = 0; x <= size; x++) {
        const edgeId = `e${edgeIdx++}`;
        edges[edgeId] = {
          id: edgeId,
          fromNode: `n${z}_${y}_${x}`,
          toNode: `n${z + 1}_${y}_${x}`,
          profileId: 'default',
        };
        constraints[`c${constraintIdx++}`] = {
          id: `c${constraintIdx - 1}`,
          type: 'ALONG_Z',
          entityIds: [edgeId],
          createdAt: Date.now(),
          auto: true,
        };
      }
    }
  }

  return { nodes, edges, constraints };
}

// ============================================
// Benchmark Tests
// ============================================

describe('Constraint Solver Benchmarks', () => {
  // SLA thresholds (milliseconds)
  const SLA = {
    small: 10,    // 10 nodes
    medium: 50,   // 50 nodes
    large: 500,   // 200 nodes
  };

  describe('Scene 1: Linear Chain', () => {
    const SMALL_NODES = 10;
    const MEDIUM_NODES = 50;
    const LARGE_NODES = 200;

    it(`small chain (${SMALL_NODES} nodes) should solve within ${SLA.small}ms`, () => {
      const { nodes, edges, constraints } = generateLinearChain(SMALL_NODES);

      const start = performance.now();
      const result = solveConstraintSystem(constraints, nodes, edges, { attemptSolve: true });
      const elapsed = performance.now() - start;

      expect(result.status).toBeDefined();
      expect(elapsed).toBeLessThan(SLA.small);
      console.log(`  Linear chain (${SMALL_NODES} nodes): ${elapsed.toFixed(2)}ms`);
    });

    it(`medium chain (${MEDIUM_NODES} nodes) should solve within ${SLA.medium}ms`, () => {
      const { nodes, edges, constraints } = generateLinearChain(MEDIUM_NODES);

      const start = performance.now();
      const result = solveConstraintSystem(constraints, nodes, edges, { attemptSolve: true });
      const elapsed = performance.now() - start;

      expect(result.status).toBeDefined();
      expect(elapsed).toBeLessThan(SLA.medium);
      console.log(`  Linear chain (${MEDIUM_NODES} nodes): ${elapsed.toFixed(2)}ms`);
    });

    it(`large chain (${LARGE_NODES} nodes) should solve within ${SLA.large}ms`, () => {
      const { nodes, edges, constraints } = generateLinearChain(LARGE_NODES);

      const start = performance.now();
      const result = solveConstraintSystem(constraints, nodes, edges, { attemptSolve: true });
      const elapsed = performance.now() - start;

      expect(result.status).toBeDefined();
      expect(elapsed).toBeLessThan(SLA.large);
      console.log(`  Linear chain (${LARGE_NODES} nodes): ${elapsed.toFixed(2)}ms`);
    });
  });

  describe('Scene 2: 2D Grid', () => {
    it('small grid (3x3 = 9 nodes) should solve within SLA', () => {
      const { nodes, edges, constraints } = generateGrid(3, 3);

      const start = performance.now();
      const result = solveConstraintSystem(constraints, nodes, edges, { attemptSolve: true });
      const elapsed = performance.now() - start;

      expect(result.status).toBeDefined();
      expect(elapsed).toBeLessThan(SLA.small);
      console.log(`  2D Grid (3x3): ${elapsed.toFixed(2)}ms`);
    });

    it('medium grid (7x7 = 49 nodes) should solve within SLA', () => {
      const { nodes, edges, constraints } = generateGrid(7, 7);

      const start = performance.now();
      const result = solveConstraintSystem(constraints, nodes, edges, { attemptSolve: true });
      const elapsed = performance.now() - start;

      expect(result.status).toBeDefined();
      expect(elapsed).toBeLessThan(SLA.medium);
      console.log(`  2D Grid (7x7): ${elapsed.toFixed(2)}ms`);
    });

    it('large grid (15x14 = 210 nodes) should solve within SLA', () => {
      const { nodes, edges, constraints } = generateGrid(15, 14);

      const start = performance.now();
      const result = solveConstraintSystem(constraints, nodes, edges, { attemptSolve: true });
      const elapsed = performance.now() - start;

      expect(result.status).toBeDefined();
      expect(elapsed).toBeLessThan(SLA.large);
      console.log(`  2D Grid (15x14): ${elapsed.toFixed(2)}ms`);
    });
  });

  describe('Scene 3: 3D Cube Frame', () => {
    it('small cube (2x2x2 = 27 nodes) should solve within SLA', () => {
      const { nodes, edges, constraints } = generateCubeFrame(2);

      const start = performance.now();
      const result = solveConstraintSystem(constraints, nodes, edges, { attemptSolve: true });
      const elapsed = performance.now() - start;

      expect(result.status).toBeDefined();
      expect(elapsed).toBeLessThan(SLA.medium);
      console.log(`  3D Cube (2x2x2): ${elapsed.toFixed(2)}ms, nodes: ${Object.keys(nodes).length}`);
    });

    it('medium cube (3x3x3 = 64 nodes) should solve within SLA', () => {
      const { nodes, edges, constraints } = generateCubeFrame(3);

      const start = performance.now();
      const result = solveConstraintSystem(constraints, nodes, edges, { attemptSolve: true });
      const elapsed = performance.now() - start;

      expect(result.status).toBeDefined();
      expect(elapsed).toBeLessThan(SLA.medium);
      console.log(`  3D Cube (3x3x3): ${elapsed.toFixed(2)}ms, nodes: ${Object.keys(nodes).length}`);
    });

    it('large cube (5x5x5 = 216 nodes) should solve within SLA', () => {
      const { nodes, edges, constraints } = generateCubeFrame(5);

      const start = performance.now();
      const result = solveConstraintSystem(constraints, nodes, edges, { attemptSolve: true });
      const elapsed = performance.now() - start;

      expect(result.status).toBeDefined();
      expect(elapsed).toBeLessThan(SLA.large);
      console.log(`  3D Cube (5x5x5): ${elapsed.toFixed(2)}ms, nodes: ${Object.keys(nodes).length}`);
    });
  });

  describe('Component Benchmarks', () => {
    let mediumScene: {
      nodes: Record<string, Node>;
      edges: Record<string, Edge>;
      constraints: Record<string, Constraint>;
    };

    beforeEach(() => {
      mediumScene = generateGrid(7, 7);
    });

    it('calculateDOF should be fast', () => {
      const { nodes, edges, constraints } = mediumScene;

      const start = performance.now();
      const dof = calculateDOF(nodes, edges, constraints);
      const elapsed = performance.now() - start;

      expect(dof).toBeGreaterThanOrEqual(0);
      expect(elapsed).toBeLessThan(5);
      console.log(`  calculateDOF (49 nodes): ${elapsed.toFixed(2)}ms`);
    });

    it('findConflicts should be fast', () => {
      const { nodes, edges, constraints } = mediumScene;

      const start = performance.now();
      const conflicts = findConflicts(constraints, nodes, edges);
      const elapsed = performance.now() - start;

      expect(Array.isArray(conflicts)).toBe(true);
      expect(elapsed).toBeLessThan(10);
      console.log(`  findConflicts (49 nodes): ${elapsed.toFixed(2)}ms`);
    });

    it('findRedundant should be fast', () => {
      const { nodes, edges, constraints } = mediumScene;

      const start = performance.now();
      const redundant = findRedundant(constraints, nodes, edges);
      const elapsed = performance.now() - start;

      expect(Array.isArray(redundant)).toBe(true);
      expect(elapsed).toBeLessThan(20);
      console.log(`  findRedundant (49 nodes): ${elapsed.toFixed(2)}ms`);
    });

    it('runIterativeSolver should be fast', () => {
      const { nodes, edges, constraints } = mediumScene;

      const start = performance.now();
      const result = runIterativeSolver(constraints, nodes, edges);
      const elapsed = performance.now() - start;

      expect(result.converged).toBeDefined();
      expect(elapsed).toBeLessThan(30);
      console.log(`  runIterativeSolver (49 nodes): ${elapsed.toFixed(2)}ms, iterations: ${result.iterations}`);
    });
  });
});

// ============================================
// Benchmark Results Documentation
// ============================================
/*
 * Expected benchmark results (baseline):
 *
 * Scene 1: Linear Chain
 * - 10 nodes:  <2ms
 * - 50 nodes:  <5ms
 * - 200 nodes: <20ms
 *
 * Scene 2: 2D Grid
 * - 3x3 (9 nodes):    <2ms
 * - 7x7 (49 nodes):   <10ms
 * - 15x14 (210 nodes): <100ms
 *
 * Scene 3: 3D Cube Frame
 * - 2x2x2 (27 nodes):  <5ms
 * - 3x3x3 (64 nodes):  <15ms
 * - 5x5x5 (216 nodes): <100ms
 *
 * SLA Guarantees:
 * - Small scene (10 nodes): <10ms
 * - Medium scene (50 nodes): <50ms
 * - Large scene (200 nodes): <500ms
 */

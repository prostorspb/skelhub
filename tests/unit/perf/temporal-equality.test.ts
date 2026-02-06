/**
 * Performance regression tests for temporal equality optimization.
 *
 * These tests verify that:
 * 1. Shallow reference equality works correctly for state comparison
 * 2. Performance is better than JSON.stringify approach
 */

import { describe, test, expect } from 'vitest';

// Test data generators
function generateNodes(count: number): Record<string, { id: string; position: [number, number, number] }> {
  const nodes: Record<string, { id: string; position: [number, number, number] }> = {};
  for (let i = 0; i < count; i++) {
    const id = `node-${i}`;
    nodes[id] = { id, position: [Math.random() * 1000, Math.random() * 1000, Math.random() * 1000] };
  }
  return nodes;
}

function generateEdges(count: number): Record<string, { id: string; fromNode: string; toNode: string }> {
  const edges: Record<string, { id: string; fromNode: string; toNode: string }> = {};
  for (let i = 0; i < count; i++) {
    const id = `edge-${i}`;
    edges[id] = { id, fromNode: `node-${i}`, toNode: `node-${i + 1}` };
  }
  return edges;
}

// Equality functions to compare
function jsonStringifyEquality(a: object, b: object): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function shallowReferenceEquality(
  past: { nodes: object; edges: object },
  current: { nodes: object; edges: object }
): boolean {
  return past.nodes === current.nodes && past.edges === current.edges;
}

describe('Temporal Equality Performance', () => {
  test('shallow reference equality correctly detects no change', () => {
    const nodes = generateNodes(100);
    const edges = generateEdges(100);
    const state = { nodes, edges };

    // Same reference = no change
    expect(shallowReferenceEquality(state, state)).toBe(true);
  });

  test('shallow reference equality correctly detects change', () => {
    const nodes = generateNodes(100);
    const edges = generateEdges(100);
    const pastState = { nodes, edges };

    // New object with same content = change (new reference)
    const currentState = { nodes: { ...nodes }, edges };
    expect(shallowReferenceEquality(pastState, currentState)).toBe(false);
  });

  test('shallow equality is faster than JSON.stringify for large state', () => {
    const nodes = generateNodes(1000);
    const edges = generateEdges(1000);
    const state1 = { nodes, edges };
    const state2 = { nodes, edges }; // Same reference

    const iterations = 1000;

    // Measure JSON.stringify
    const jsonStart = performance.now();
    for (let i = 0; i < iterations; i++) {
      jsonStringifyEquality(state1, state2);
    }
    const jsonTime = performance.now() - jsonStart;

    // Measure shallow reference
    const shallowStart = performance.now();
    for (let i = 0; i < iterations; i++) {
      shallowReferenceEquality(state1, state2);
    }
    const shallowTime = performance.now() - shallowStart;

    console.log(`JSON.stringify: ${jsonTime.toFixed(2)}ms`);
    console.log(`Shallow reference: ${shallowTime.toFixed(2)}ms`);
    console.log(`Speedup: ${(jsonTime / shallowTime).toFixed(1)}x faster`);

    // Shallow reference should be significantly faster (at least 10x)
    expect(shallowTime).toBeLessThan(jsonTime / 10);
  });

  test('immutable update pattern creates new references', () => {
    const originalNodes = generateNodes(10);

    // Simulate Zustand immutable update
    const updatedNodes = {
      ...originalNodes,
      'node-new': { id: 'node-new', position: [0, 0, 0] as [number, number, number] },
    };

    // Original and updated should be different references
    expect(originalNodes).not.toBe(updatedNodes);

    // But items that weren't changed should keep same reference
    expect(originalNodes['node-0']).toBe(updatedNodes['node-0']);
  });
});

describe('Auto-Persist Change Detection', () => {
  test('reference equality detects state change after modification', () => {
    const state1 = {
      nodes: generateNodes(100),
      edges: generateEdges(100),
    };

    // Simulate no change
    const state2 = state1;
    expect(state1.nodes === state2.nodes && state1.edges === state2.edges).toBe(true);

    // Simulate change (new reference)
    const state3 = {
      nodes: { ...state1.nodes },
      edges: state1.edges,
    };
    expect(state1.nodes === state3.nodes).toBe(false);
    expect(state1.edges === state3.edges).toBe(true);
  });
});

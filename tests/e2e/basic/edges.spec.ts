/**
 * Edge Operations E2E Tests
 *
 * Tests for creating, selecting, and deleting edges.
 */

import { test, expect } from '../fixtures/nodeprint';
import {
  expectNodeCount,
  expectEdgeCount,
  expectEdgeExists,
  expectSelection,
} from '../helpers/bridge';

test.describe('Edge Creation', () => {
  test.beforeEach(async ({ freshProject }) => {
    // Each test starts with empty project
  });

  test('create edge between two nodes', async ({ bridge }) => {
    // Create two nodes
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);

    // Create edge
    const edgeId = await bridge.addEdge(n1, n2);

    // Verify edge was created
    await expectEdgeCount(bridge, 1);
    await expectEdgeExists(bridge, edgeId);

    // Verify edge endpoints
    const edge = await bridge.getEdge(edgeId);
    expect(edge?.fromNode).toBe(n1);
    expect(edge?.toNode).toBe(n2);
  });

  test('create multiple edges', async ({ bridge }) => {
    // Create triangle of nodes
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);
    const n3 = await bridge.addNode([50, 0, 100]);

    // Create three edges
    await bridge.addEdge(n1, n2);
    await bridge.addEdge(n2, n3);
    await bridge.addEdge(n3, n1);

    // Verify all edges exist
    await expectEdgeCount(bridge, 3);
  });

  test('edge has correct profile', async ({ bridge }) => {
    // Create nodes
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);

    // Create edge with specific profile
    const edgeId = await bridge.addEdge(n1, n2, 'skewer_4');

    // Verify profile
    const edge = await bridge.getEdge(edgeId);
    expect(edge?.profileId).toBe('skewer_4');
  });

  test('auto-create edge on consecutive clicks in draw mode', async ({ bridge }) => {
    // Set draw tool
    await bridge.setTool('draw');
    await bridge.setView('top');
    await bridge.waitForRender();

    // First click creates node
    await bridge.click3D([0, 0, 0]);
    await bridge.waitForIdle();

    // Second click should create node + edge
    await bridge.click3D([100, 0, 0]);
    await bridge.waitForIdle();

    // Should have 2 nodes and 1 edge
    const nodeCount = await bridge.getNodeCount();
    const edgeCount = await bridge.getEdgeCount();

    expect(nodeCount).toBeGreaterThanOrEqual(2);
    expect(edgeCount).toBeGreaterThanOrEqual(1);
  });
});

test.describe('Edge Selection', () => {
  test.beforeEach(async ({ freshProject }) => {});

  test('select edge via bridge', async ({ bridge }) => {
    // Create connected nodes
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);
    const edgeId = await bridge.addEdge(n1, n2);

    // Initially no selection
    await expectSelection(bridge, null);

    // Select the edge
    await bridge.selectEdge(edgeId);

    // Verify selection
    await expectSelection(bridge, 'edge', edgeId);
  });

  test('selecting edge deselects node', async ({ bridge }) => {
    // Create connected nodes
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);
    const edgeId = await bridge.addEdge(n1, n2);

    // Select node first
    await bridge.selectNode(n1);
    await expectSelection(bridge, 'node', n1);

    // Select edge
    await bridge.selectEdge(edgeId);
    await expectSelection(bridge, 'edge', edgeId);
  });
});

test.describe('Edge Deletion', () => {
  test.beforeEach(async ({ freshProject }) => {});

  test('delete edge via bridge', async ({ bridge }) => {
    // Create connected nodes
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);
    const edgeId = await bridge.addEdge(n1, n2);

    await expectEdgeCount(bridge, 1);

    // Delete edge
    await bridge.deleteEdge(edgeId);

    // Verify deletion
    await expectEdgeCount(bridge, 0);

    // Nodes should still exist
    await expectNodeCount(bridge, 2);
  });

  test('delete edge preserves other edges', async ({ bridge }) => {
    // Create triangle
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);
    const n3 = await bridge.addNode([50, 0, 100]);

    const e1 = await bridge.addEdge(n1, n2);
    const e2 = await bridge.addEdge(n2, n3);
    const e3 = await bridge.addEdge(n3, n1);

    await expectEdgeCount(bridge, 3);

    // Delete middle edge
    await bridge.deleteEdge(e2);

    // Two edges should remain
    await expectEdgeCount(bridge, 2);
    await expectEdgeExists(bridge, e1);
    await expectEdgeExists(bridge, e3);
  });

  test('delete clears selection if selected edge deleted', async ({ bridge }) => {
    // Create and select edge
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);
    const edgeId = await bridge.addEdge(n1, n2);

    await bridge.selectEdge(edgeId);
    await expectSelection(bridge, 'edge', edgeId);

    // Delete selected edge
    await bridge.deleteEdge(edgeId);

    // Selection should be cleared
    await expectSelection(bridge, null);
  });
});

test.describe('Edge Undo/Redo', () => {
  test.beforeEach(async ({ freshProject }) => {});

  test('undo edge creation', async ({ bridge }) => {
    // Create nodes and edge
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);
    await bridge.addEdge(n1, n2);

    await expectEdgeCount(bridge, 1);

    // Undo (should undo edge)
    await bridge.undo();
    await bridge.waitForIdle();

    // Edge should be removed
    await expectEdgeCount(bridge, 0);

    // Nodes should still exist
    await expectNodeCount(bridge, 2);
  });

  test('redo edge creation', async ({ bridge }) => {
    // Create nodes and edge
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);
    await bridge.addEdge(n1, n2);

    // Undo
    await bridge.undo();
    await expectEdgeCount(bridge, 0);

    // Redo
    await bridge.redo();
    await bridge.waitForIdle();

    // Edge should be back
    await expectEdgeCount(bridge, 1);
  });

  test('undo edge deletion', async ({ bridge }) => {
    // Create edge
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);
    const edgeId = await bridge.addEdge(n1, n2);

    // Delete edge
    await bridge.deleteEdge(edgeId);
    await expectEdgeCount(bridge, 0);

    // Undo
    await bridge.undo();
    await bridge.waitForIdle();

    // Edge should be restored
    await expectEdgeCount(bridge, 1);
  });
});

test.describe('Edge with Project Loading', () => {
  test('load cube project has correct edges', async ({ bridge, cubeProject }) => {
    // Cube should have 8 nodes and 12 edges
    await expectNodeCount(bridge, 8);
    await expectEdgeCount(bridge, 12);
  });

  test('edges connect correct nodes after load', async ({ bridge, cubeProject }) => {
    // Check a specific edge
    const edge = await bridge.getEdge('e0');
    expect(edge).toBeDefined();
    expect(edge?.fromNode).toBe('n0');
    expect(edge?.toNode).toBe('n1');
    expect(edge?.profileId).toBe('skewer_4');
  });

  test('can add edge to loaded project', async ({ bridge, cubeProject }) => {
    await expectEdgeCount(bridge, 12);

    // Add diagonal edge
    const edgeId = await bridge.addEdge('n0', 'n6');

    // Should now have 13 edges
    await expectEdgeCount(bridge, 13);
    await expectEdgeExists(bridge, edgeId);
  });
});

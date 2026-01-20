/**
 * Node Operations E2E Tests
 *
 * Tests for creating, selecting, moving, and deleting nodes.
 */

import { test, expect } from '../fixtures/nodeprint';
import {
  expectNodeCount,
  expectNodeExists,
  expectNodeNotExists,
  expectNodePosition,
  expectSelection,
  expectActiveTool,
} from '../helpers/bridge';

test.describe('Node Creation', () => {
  test.beforeEach(async ({ freshProject }) => {
    // Each test starts with empty project
  });

  test('create node via bridge API', async ({ bridge }) => {
    // Create a single node
    const nodeId = await bridge.addNode([100, 0, 100]);

    // Verify node was created
    await expectNodeCount(bridge, 1);
    await expectNodeExists(bridge, nodeId);
    await expectNodePosition(bridge, nodeId, [100, 0, 100]);
  });

  test('create multiple nodes', async ({ bridge }) => {
    // Create several nodes
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);
    const n3 = await bridge.addNode([100, 0, 100]);

    // Verify all nodes exist
    await expectNodeCount(bridge, 3);
    await expectNodeExists(bridge, n1);
    await expectNodeExists(bridge, n2);
    await expectNodeExists(bridge, n3);
  });

  test('create node via viewport click', async ({ bridge, page }) => {
    // Set draw tool
    await bridge.setTool('draw');
    await expectActiveTool(bridge, 'draw');

    // Set top view for predictable click position
    await bridge.setView('top');
    await bridge.waitForRender();

    // Click at world position
    await bridge.click3D([50, 0, 50]);
    await bridge.waitForIdle();

    // Should have at least one node (exact ID may vary)
    const nodeCount = await bridge.getNodeCount();
    expect(nodeCount).toBeGreaterThanOrEqual(1);
  });

  test('nodes have correct initial positions', async ({ bridge }) => {
    // Create nodes at specific positions
    const positions: [number, number, number][] = [
      [0, 0, 0],
      [100, 50, 200],
      [-50, 100, -50],
    ];

    for (const pos of positions) {
      const nodeId = await bridge.addNode(pos);
      await expectNodePosition(bridge, nodeId, pos);
    }
  });
});

test.describe('Node Selection', () => {
  test.beforeEach(async ({ freshProject }) => {});

  test('select node via bridge', async ({ bridge }) => {
    // Create a node
    const nodeId = await bridge.addNode([100, 0, 100]);

    // Initially no selection
    await expectSelection(bridge, null);

    // Select the node
    await bridge.selectNode(nodeId);

    // Verify selection
    await expectSelection(bridge, 'node', nodeId);
  });

  test('clear selection', async ({ bridge }) => {
    // Create and select a node
    const nodeId = await bridge.addNode([0, 0, 0]);
    await bridge.selectNode(nodeId);
    await expectSelection(bridge, 'node', nodeId);

    // Clear selection
    await bridge.clearSelection();
    await expectSelection(bridge, null);
  });

  test('selecting new node deselects previous', async ({ bridge }) => {
    // Create two nodes
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);

    // Select first node
    await bridge.selectNode(n1);
    await expectSelection(bridge, 'node', n1);

    // Select second node
    await bridge.selectNode(n2);
    await expectSelection(bridge, 'node', n2);
  });
});

test.describe('Node Movement', () => {
  test.beforeEach(async ({ freshProject }) => {});

  test('move node via bridge', async ({ bridge }) => {
    // Create a node
    const nodeId = await bridge.addNode([0, 0, 0]);
    await expectNodePosition(bridge, nodeId, [0, 0, 0]);

    // Move node
    await bridge.moveNode(nodeId, [200, 50, 200]);

    // Verify new position
    await expectNodePosition(bridge, nodeId, [200, 50, 200]);
  });

  test('move node via drag', async ({ bridge }) => {
    // Create a node
    const nodeId = await bridge.addNode([0, 0, 0]);

    // Select and drag
    await bridge.selectNode(nodeId);
    await bridge.setView('top');
    await bridge.waitForRender();

    // Drag the node
    await bridge.dragNode(nodeId, [100, 0, 100]);
    await bridge.waitForIdle();

    // Position should have changed (may not be exact due to snapping)
    const node = await bridge.getNode(nodeId);
    expect(node).toBeDefined();

    // At minimum, the node should have moved from origin
    const distance = Math.sqrt(
      node!.position[0] ** 2 +
      node!.position[1] ** 2 +
      node!.position[2] ** 2
    );
    expect(distance).toBeGreaterThan(0);
  });

  test('move preserves node connections', async ({ bridge }) => {
    // Create two connected nodes
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);
    const edgeId = await bridge.addEdge(n1, n2);

    // Move first node
    await bridge.moveNode(n1, [50, 0, 50]);

    // Edge should still exist
    const edge = await bridge.getEdge(edgeId);
    expect(edge).toBeDefined();
    expect(edge?.fromNode).toBe(n1);
    expect(edge?.toNode).toBe(n2);
  });
});

test.describe('Node Deletion', () => {
  test.beforeEach(async ({ freshProject }) => {});

  test('delete node via bridge', async ({ bridge }) => {
    // Create a node
    const nodeId = await bridge.addNode([0, 0, 0]);
    await expectNodeCount(bridge, 1);

    // Delete node
    await bridge.deleteNode(nodeId);

    // Verify deletion
    await expectNodeCount(bridge, 0);
    await expectNodeNotExists(bridge, nodeId);
  });

  test('delete node removes connected edges', async ({ bridge }) => {
    // Create connected nodes
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);
    const n3 = await bridge.addNode([50, 0, 100]);

    // Create edges
    await bridge.addEdge(n1, n2);
    await bridge.addEdge(n2, n3);

    // Verify edges exist
    const edgesBefore = await bridge.getEdgeCount();
    expect(edgesBefore).toBe(2);

    // Delete middle node
    await bridge.deleteNode(n2);

    // Both edges should be deleted
    const edgesAfter = await bridge.getEdgeCount();
    expect(edgesAfter).toBe(0);

    // Other nodes should still exist
    await expectNodeExists(bridge, n1);
    await expectNodeExists(bridge, n3);
  });

  test('delete clears selection if selected node deleted', async ({ bridge }) => {
    // Create and select a node
    const nodeId = await bridge.addNode([0, 0, 0]);
    await bridge.selectNode(nodeId);
    await expectSelection(bridge, 'node', nodeId);

    // Delete the selected node
    await bridge.deleteNode(nodeId);

    // Selection should be cleared
    await expectSelection(bridge, null);
  });
});

test.describe('Node Undo/Redo', () => {
  test.beforeEach(async ({ freshProject }) => {});

  test('undo node creation', async ({ bridge }) => {
    // Create a node
    await bridge.addNode([0, 0, 0]);
    await expectNodeCount(bridge, 1);

    // Undo
    await bridge.undo();
    await bridge.waitForIdle();

    // Node should be removed
    await expectNodeCount(bridge, 0);
  });

  test('redo node creation', async ({ bridge }) => {
    // Create and undo
    const nodeId = await bridge.addNode([0, 0, 0]);
    await bridge.undo();
    await expectNodeCount(bridge, 0);

    // Redo
    await bridge.redo();
    await bridge.waitForIdle();

    // Node should be back (might have different ID)
    await expectNodeCount(bridge, 1);
  });

  test('undo node deletion', async ({ bridge }) => {
    // Create a node
    const nodeId = await bridge.addNode([100, 0, 100]);
    await expectNodeCount(bridge, 1);

    // Delete it
    await bridge.deleteNode(nodeId);
    await expectNodeCount(bridge, 0);

    // Undo deletion
    await bridge.undo();
    await bridge.waitForIdle();

    // Node should be restored
    await expectNodeCount(bridge, 1);
  });
});

/**
 * Characterization Tests for ProjectStore - Graph Operations
 *
 * These tests capture the CURRENT behavior of projectStore graph operations.
 * They serve as a safety net during refactoring - any change in behavior
 * will cause these tests to fail.
 *
 * DO NOT modify these tests to match new behavior during refactoring.
 * If behavior must change, document the change and update tests explicitly.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useProjectStore } from '@/stores/projectStore';
import type { Vector3 } from '@/types';

describe('ProjectStore - Graph Operations (Characterization)', () => {
  beforeEach(() => {
    // Reset store to initial state before each test
    useProjectStore.setState({
      nodes: {},
      edges: {},
      arcEdges: {},
      connectors: {},
      panels: {},
      constraints: {},
      reinforcements: {},
    });
  });

  // =============================================
  // SECTION: Node Operations
  // =============================================

  describe('addNode', () => {
    it('creates a node with given position and returns id', () => {
      const position: Vector3 = [100, 50, 200];
      const id = useProjectStore.getState().addNode(position);

      expect(id).toBeDefined();
      expect(typeof id).toBe('string');
      expect(id.length).toBeGreaterThan(0);

      const { nodes } = useProjectStore.getState();
      expect(nodes[id]).toBeDefined();
      expect(nodes[id].position).toEqual(position);
    });

    it('creates unique ids for each node', () => {
      const id1 = useProjectStore.getState().addNode([0, 0, 0]);
      const id2 = useProjectStore.getState().addNode([100, 0, 0]);
      const id3 = useProjectStore.getState().addNode([200, 0, 0]);

      expect(id1).not.toBe(id2);
      expect(id2).not.toBe(id3);
      expect(id1).not.toBe(id3);
    });

    it('preserves existing nodes when adding new ones', () => {
      const id1 = useProjectStore.getState().addNode([0, 0, 0]);
      const id2 = useProjectStore.getState().addNode([100, 0, 0]);

      const { nodes } = useProjectStore.getState();
      expect(Object.keys(nodes)).toHaveLength(2);
      expect(nodes[id1]).toBeDefined();
      expect(nodes[id2]).toBeDefined();
    });
  });

  describe('moveNode', () => {
    it('updates node position', () => {
      const id = useProjectStore.getState().addNode([0, 0, 0]);
      const newPosition: Vector3 = [500, 250, 100];

      useProjectStore.getState().moveNode(id, newPosition);

      const { nodes } = useProjectStore.getState();
      expect(nodes[id].position).toEqual(newPosition);
    });

    it('preserves node id after move', () => {
      const id = useProjectStore.getState().addNode([0, 0, 0]);
      useProjectStore.getState().moveNode(id, [100, 100, 100]);

      const { nodes } = useProjectStore.getState();
      expect(nodes[id].id).toBe(id);
    });
  });

  describe('deleteNode', () => {
    it('removes the node from state', () => {
      const id = useProjectStore.getState().addNode([0, 0, 0]);
      expect(useProjectStore.getState().nodes[id]).toBeDefined();

      useProjectStore.getState().deleteNode(id);

      expect(useProjectStore.getState().nodes[id]).toBeUndefined();
    });

    it('removes connected edges when node is deleted', () => {
      // Create triangle: A - B - C - A
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);
      const nodeC = useProjectStore.getState().addNode([50, 100, 0]);

      const edgeAB = useProjectStore.getState().addEdge(nodeA, nodeB, 'default');
      const edgeBC = useProjectStore.getState().addEdge(nodeB, nodeC, 'default');
      const edgeCA = useProjectStore.getState().addEdge(nodeC, nodeA, 'default');

      expect(Object.keys(useProjectStore.getState().edges)).toHaveLength(3);

      // Delete node B - should remove edges AB and BC, keep CA
      useProjectStore.getState().deleteNode(nodeB);

      const { edges } = useProjectStore.getState();
      expect(Object.keys(edges)).toHaveLength(1);
      expect(edges[edgeAB!]).toBeUndefined();
      expect(edges[edgeBC!]).toBeUndefined();
      expect(edges[edgeCA!]).toBeDefined();
    });

    it('removes panels containing the deleted node', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);
      const nodeC = useProjectStore.getState().addNode([50, 100, 0]);

      // Create panel with all three nodes
      const panelId = useProjectStore.getState().addPanel([nodeA, nodeB, nodeC]);
      expect(useProjectStore.getState().panels[panelId]).toBeDefined();

      // Delete one node - panel should be removed
      useProjectStore.getState().deleteNode(nodeB);

      expect(useProjectStore.getState().panels[panelId]).toBeUndefined();
    });
  });

  describe('duplicateNode', () => {
    it('creates a copy with offset [20, 0, 20]', () => {
      const originalPos: Vector3 = [100, 50, 200];
      const originalId = useProjectStore.getState().addNode(originalPos);

      const newId = useProjectStore.getState().duplicateNode(originalId);

      expect(newId).not.toBeNull();
      expect(newId).not.toBe(originalId);

      const { nodes } = useProjectStore.getState();
      const newNode = nodes[newId!];

      // Characterization: offset is [20, 0, 20]
      expect(newNode.position).toEqual([120, 50, 220]);
    });

    it('returns null for non-existent node', () => {
      const result = useProjectStore.getState().duplicateNode('non-existent-id');
      expect(result).toBeNull();
    });

    it('does not affect original node', () => {
      const originalPos: Vector3 = [100, 50, 200];
      const originalId = useProjectStore.getState().addNode(originalPos);

      useProjectStore.getState().duplicateNode(originalId);

      const { nodes } = useProjectStore.getState();
      expect(nodes[originalId].position).toEqual(originalPos);
    });
  });

  // =============================================
  // SECTION: Edge Operations
  // =============================================

  describe('addEdge', () => {
    it('creates an edge between two nodes', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);

      const edgeId = useProjectStore.getState().addEdge(nodeA, nodeB, 'profile-1');

      expect(edgeId).not.toBeNull();

      const { edges } = useProjectStore.getState();
      expect(edges[edgeId!]).toBeDefined();
      expect(edges[edgeId!].fromNode).toBe(nodeA);
      expect(edges[edgeId!].toNode).toBe(nodeB);
      expect(edges[edgeId!].profileId).toBe('profile-1');
    });

    it('returns null for non-existent fromNode', () => {
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);

      const edgeId = useProjectStore.getState().addEdge('fake-id', nodeB, 'default');

      expect(edgeId).toBeNull();
    });

    it('returns null for non-existent toNode', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);

      const edgeId = useProjectStore.getState().addEdge(nodeA, 'fake-id', 'default');

      expect(edgeId).toBeNull();
    });

    it('prevents self-loops (same node)', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);

      const edgeId = useProjectStore.getState().addEdge(nodeA, nodeA, 'default');

      expect(edgeId).toBeNull();
    });

    it('prevents duplicate edges (A→B when A→B exists)', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);

      const edge1 = useProjectStore.getState().addEdge(nodeA, nodeB, 'default');
      const edge2 = useProjectStore.getState().addEdge(nodeA, nodeB, 'default');

      expect(edge1).not.toBeNull();
      expect(edge2).toBeNull();
    });

    it('prevents duplicate edges (B→A when A→B exists)', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);

      const edge1 = useProjectStore.getState().addEdge(nodeA, nodeB, 'default');
      const edge2 = useProjectStore.getState().addEdge(nodeB, nodeA, 'default');

      expect(edge1).not.toBeNull();
      expect(edge2).toBeNull();
    });
  });

  describe('deleteEdge', () => {
    it('removes the edge from state', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);
      const edgeId = useProjectStore.getState().addEdge(nodeA, nodeB, 'default');

      expect(useProjectStore.getState().edges[edgeId!]).toBeDefined();

      useProjectStore.getState().deleteEdge(edgeId!);

      expect(useProjectStore.getState().edges[edgeId!]).toBeUndefined();
    });

    it('removes constraints associated with the edge', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);
      const edgeId = useProjectStore.getState().addEdge(nodeA, nodeB, 'default');

      // Add a constraint for this edge
      const constraintId = useProjectStore.getState().addConstraint(
        'horizontal',
        [edgeId!]
      );

      expect(useProjectStore.getState().constraints[constraintId]).toBeDefined();

      // Delete edge - constraint should be removed
      useProjectStore.getState().deleteEdge(edgeId!);

      expect(useProjectStore.getState().constraints[constraintId]).toBeUndefined();
    });

    it('does not affect nodes when edge is deleted', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);
      const edgeId = useProjectStore.getState().addEdge(nodeA, nodeB, 'default');

      useProjectStore.getState().deleteEdge(edgeId!);

      const { nodes } = useProjectStore.getState();
      expect(nodes[nodeA]).toBeDefined();
      expect(nodes[nodeB]).toBeDefined();
    });
  });

  describe('updateEdge', () => {
    it('updates edge profile', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);
      const edgeId = useProjectStore.getState().addEdge(nodeA, nodeB, 'profile-1');

      useProjectStore.getState().updateEdge(edgeId!, { profileId: 'profile-2' });

      const { edges } = useProjectStore.getState();
      expect(edges[edgeId!].profileId).toBe('profile-2');
    });

    it('preserves fromNode and toNode when updating profile', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);
      const edgeId = useProjectStore.getState().addEdge(nodeA, nodeB, 'profile-1');

      useProjectStore.getState().updateEdge(edgeId!, { profileId: 'profile-2' });

      const { edges } = useProjectStore.getState();
      expect(edges[edgeId!].fromNode).toBe(nodeA);
      expect(edges[edgeId!].toNode).toBe(nodeB);
    });
  });

  // =============================================
  // SECTION: Graph Integrity
  // =============================================

  describe('Graph Integrity', () => {
    it('maintains referential integrity: no orphan edges', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);
      const nodeC = useProjectStore.getState().addNode([200, 0, 0]);

      useProjectStore.getState().addEdge(nodeA, nodeB, 'default');
      useProjectStore.getState().addEdge(nodeB, nodeC, 'default');

      // Delete middle node
      useProjectStore.getState().deleteNode(nodeB);

      // Check: no edges reference deleted node
      const { nodes, edges } = useProjectStore.getState();
      const nodeIds = new Set(Object.keys(nodes));

      for (const edge of Object.values(edges)) {
        expect(nodeIds.has(edge.fromNode)).toBe(true);
        expect(nodeIds.has(edge.toNode)).toBe(true);
      }
    });

    it('snapshot: simple triangle has 3 nodes and 3 edges', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);
      const nodeC = useProjectStore.getState().addNode([50, 87, 0]);

      useProjectStore.getState().addEdge(nodeA, nodeB, 'default');
      useProjectStore.getState().addEdge(nodeB, nodeC, 'default');
      useProjectStore.getState().addEdge(nodeC, nodeA, 'default');

      const { nodes, edges } = useProjectStore.getState();

      // Snapshot assertion
      expect(Object.keys(nodes)).toHaveLength(3);
      expect(Object.keys(edges)).toHaveLength(3);
    });

    it('snapshot: cube has 8 nodes and 12 edges', () => {
      // Create cube vertices
      const size = 100;
      const vertices: Vector3[] = [
        [0, 0, 0],
        [size, 0, 0],
        [size, size, 0],
        [0, size, 0],
        [0, 0, size],
        [size, 0, size],
        [size, size, size],
        [0, size, size],
      ];

      const nodeIds = vertices.map((pos) => useProjectStore.getState().addNode(pos));

      // Connect cube edges (12 edges)
      const cubeEdges: [number, number][] = [
        // Bottom face
        [0, 1], [1, 2], [2, 3], [3, 0],
        // Top face
        [4, 5], [5, 6], [6, 7], [7, 4],
        // Vertical edges
        [0, 4], [1, 5], [2, 6], [3, 7],
      ];

      cubeEdges.forEach(([from, to]) => {
        useProjectStore.getState().addEdge(nodeIds[from], nodeIds[to], 'default');
      });

      const { nodes, edges } = useProjectStore.getState();

      // Snapshot assertion
      expect(Object.keys(nodes)).toHaveLength(8);
      expect(Object.keys(edges)).toHaveLength(12);
    });
  });
});

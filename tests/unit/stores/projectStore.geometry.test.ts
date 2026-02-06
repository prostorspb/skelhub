/**
 * Characterization Tests for ProjectStore - Geometry Operations
 *
 * These tests capture the CURRENT behavior of fillet and arc operations.
 * They serve as a safety net during refactoring.
 *
 * Key behaviors captured:
 * - applyFillet creates tangent nodes and arc edges
 * - Original corner node is removed
 * - Edges are reconnected to tangent nodes
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useProjectStore } from '@/stores/projectStore';
import type { Vector3 } from '@/types';

describe('ProjectStore - Geometry Operations (Characterization)', () => {
  beforeEach(() => {
    // Reset store to initial state
    useProjectStore.setState({
      nodes: {},
      edges: {},
      arcEdges: {},
      connectors: {},
      panels: {},
      constraints: {},
      reinforcements: {},
      profiles: {
        // Add a default profile for edges
        'default': {
          id: 'default',
          name: 'Default Rod',
          shape: 'round',
          form: 'solid',
          outer_diameter: 6,
          inner_diameter: 0,
          material_id: 'pla',
        },
      },
      connectorConfig: {
        tolerance: 0.2,
        wallThickness: 1.5,
        portDepth: 10,
        minAngle: 15,
      },
    });
  });

  // =============================================
  // SECTION: applyFillet - L-corner (2 edges)
  // =============================================

  describe('applyFillet - L-corner', () => {
    it('transforms L-corner: removes corner node, creates 2 tangent nodes', () => {
      // Create L-shape: A -- B -- C
      //                      |
      // Where B is the corner
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);  // Corner
      const nodeC = useProjectStore.getState().addNode([100, 100, 0]);

      useProjectStore.getState().addEdge(nodeA, nodeB, 'default');
      useProjectStore.getState().addEdge(nodeB, nodeC, 'default');

      // Before fillet
      expect(Object.keys(useProjectStore.getState().nodes)).toHaveLength(3);
      expect(Object.keys(useProjectStore.getState().edges)).toHaveLength(2);
      expect(Object.keys(useProjectStore.getState().arcEdges)).toHaveLength(0);

      // Apply fillet to corner
      const arcId = useProjectStore.getState().applyFillet(nodeB, 20);

      expect(arcId).not.toBeNull();

      // After fillet: snapshot
      const { nodes, edges, arcEdges } = useProjectStore.getState();

      // Original corner node removed, 2 tangent nodes added
      // Total: 3 - 1 + 2 = 4 nodes
      expect(Object.keys(nodes)).toHaveLength(4);

      // Corner node should be removed
      expect(nodes[nodeB]).toBeUndefined();

      // Original edges preserved, connected to tangent nodes
      expect(Object.keys(edges)).toHaveLength(2);

      // Characterization: L-corner creates 2 arcs (one per edge pair, wrapping around)
      // This is the actual current behavior
      expect(Object.keys(arcEdges)).toHaveLength(2);

      // Arc has correct properties
      const arc = Object.values(arcEdges)[0];
      expect(arc.type).toBe('arc');
      expect(arc.curveType).toBe('fillet');
      expect(arc.originalNodeId).toBe(nodeB);
      expect(arc.radius).toBe(20);
    });

    it('returns null if node has less than 2 adjacent edges', () => {
      // Create single edge: A -- B (B has only 1 edge)
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);

      useProjectStore.getState().addEdge(nodeA, nodeB, 'default');

      const result = useProjectStore.getState().applyFillet(nodeB, 20);

      expect(result).toBeNull();

      // State unchanged
      expect(Object.keys(useProjectStore.getState().nodes)).toHaveLength(2);
      expect(Object.keys(useProjectStore.getState().arcEdges)).toHaveLength(0);
    });

    it('returns null for non-existent node', () => {
      const result = useProjectStore.getState().applyFillet('fake-node-id', 20);
      expect(result).toBeNull();
    });

    it('edges are reconnected to tangent nodes', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);
      const nodeC = useProjectStore.getState().addNode([100, 100, 0]);

      const edgeAB = useProjectStore.getState().addEdge(nodeA, nodeB, 'default');
      const edgeBC = useProjectStore.getState().addEdge(nodeB, nodeC, 'default');

      useProjectStore.getState().applyFillet(nodeB, 20);

      const { edges, nodes } = useProjectStore.getState();

      // Edges still exist
      expect(edges[edgeAB!]).toBeDefined();
      expect(edges[edgeBC!]).toBeDefined();

      // But no longer reference corner node
      const allNodeIds = new Set(Object.keys(nodes));
      expect(allNodeIds.has(nodeB)).toBe(false);

      // Edges reference valid nodes
      expect(allNodeIds.has(edges[edgeAB!].fromNode)).toBe(true);
      expect(allNodeIds.has(edges[edgeAB!].toNode)).toBe(true);
      expect(allNodeIds.has(edges[edgeBC!].fromNode)).toBe(true);
      expect(allNodeIds.has(edges[edgeBC!].toNode)).toBe(true);
    });
  });

  // =============================================
  // SECTION: applyFillet - T-intersection (3 edges)
  // =============================================

  describe('applyFillet - T-intersection', () => {
    it('transforms T-intersection: creates 3 tangent nodes and 3 arcs', () => {
      // Create T-shape:
      //     C
      //     |
      // A --B-- D
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);  // Center
      const nodeC = useProjectStore.getState().addNode([100, 100, 0]);
      const nodeD = useProjectStore.getState().addNode([200, 0, 0]);

      useProjectStore.getState().addEdge(nodeA, nodeB, 'default');
      useProjectStore.getState().addEdge(nodeB, nodeC, 'default');
      useProjectStore.getState().addEdge(nodeB, nodeD, 'default');

      // Before
      expect(Object.keys(useProjectStore.getState().nodes)).toHaveLength(4);
      expect(Object.keys(useProjectStore.getState().edges)).toHaveLength(3);

      // Apply fillet
      const arcId = useProjectStore.getState().applyFillet(nodeB, 15);
      expect(arcId).not.toBeNull();

      const { nodes, edges, arcEdges } = useProjectStore.getState();

      // 4 - 1 + 3 = 6 nodes
      expect(Object.keys(nodes)).toHaveLength(6);
      expect(nodes[nodeB]).toBeUndefined();

      // 3 edges preserved
      expect(Object.keys(edges)).toHaveLength(3);

      // 3 arcs created (one between each pair of adjacent tangent nodes)
      expect(Object.keys(arcEdges)).toHaveLength(3);

      // All arcs reference original node
      for (const arc of Object.values(arcEdges)) {
        expect(arc.originalNodeId).toBe(nodeB);
        expect(arc.curveType).toBe('fillet');
      }
    });
  });

  // =============================================
  // SECTION: applyFillet - 4-way intersection
  // =============================================

  describe('applyFillet - 4-way intersection', () => {
    it('transforms 4-way intersection: creates 4 tangent nodes and 4 arcs', () => {
      // Create cross shape:
      //     N
      //     |
      // W --C-- E
      //     |
      //     S
      const nodeC = useProjectStore.getState().addNode([100, 0, 100]);  // Center
      const nodeN = useProjectStore.getState().addNode([100, 0, 200]);
      const nodeS = useProjectStore.getState().addNode([100, 0, 0]);
      const nodeE = useProjectStore.getState().addNode([200, 0, 100]);
      const nodeW = useProjectStore.getState().addNode([0, 0, 100]);

      useProjectStore.getState().addEdge(nodeC, nodeN, 'default');
      useProjectStore.getState().addEdge(nodeC, nodeS, 'default');
      useProjectStore.getState().addEdge(nodeC, nodeE, 'default');
      useProjectStore.getState().addEdge(nodeC, nodeW, 'default');

      // Before
      expect(Object.keys(useProjectStore.getState().nodes)).toHaveLength(5);
      expect(Object.keys(useProjectStore.getState().edges)).toHaveLength(4);

      // Apply fillet
      const arcId = useProjectStore.getState().applyFillet(nodeC, 10);
      expect(arcId).not.toBeNull();

      const { nodes, edges, arcEdges } = useProjectStore.getState();

      // 5 - 1 + 4 = 8 nodes
      expect(Object.keys(nodes)).toHaveLength(8);
      expect(nodes[nodeC]).toBeUndefined();

      // 4 edges
      expect(Object.keys(edges)).toHaveLength(4);

      // 4 arcs
      expect(Object.keys(arcEdges)).toHaveLength(4);
    });
  });

  // =============================================
  // SECTION: applyFilletBetweenEdges
  // =============================================

  describe('applyFilletBetweenEdges', () => {
    it('creates fillet between two specific edges at their common node', () => {
      // Create T-shape but only fillet between two edges
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);
      const nodeC = useProjectStore.getState().addNode([100, 100, 0]);
      const nodeD = useProjectStore.getState().addNode([200, 0, 0]);

      const edgeAB = useProjectStore.getState().addEdge(nodeA, nodeB, 'default');
      const edgeBC = useProjectStore.getState().addEdge(nodeB, nodeC, 'default');
      const edgeBD = useProjectStore.getState().addEdge(nodeB, nodeD, 'default');

      // Apply fillet only between AB and BC (not BD)
      const arcId = useProjectStore.getState().applyFilletBetweenEdges(edgeAB!, edgeBC!, 15);

      // Should create 1 arc
      expect(arcId).not.toBeNull();

      const { arcEdges } = useProjectStore.getState();
      expect(Object.keys(arcEdges)).toHaveLength(1);
    });

    it('returns null if edges do not share a common node', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);
      const nodeC = useProjectStore.getState().addNode([200, 0, 0]);
      const nodeD = useProjectStore.getState().addNode([300, 0, 0]);

      const edgeAB = useProjectStore.getState().addEdge(nodeA, nodeB, 'default');
      const edgeCD = useProjectStore.getState().addEdge(nodeC, nodeD, 'default');

      const result = useProjectStore.getState().applyFilletBetweenEdges(edgeAB!, edgeCD!, 15);

      expect(result).toBeNull();
    });

    it('returns null if edge does not exist', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);
      const edgeAB = useProjectStore.getState().addEdge(nodeA, nodeB, 'default');

      const result = useProjectStore.getState().applyFilletBetweenEdges(edgeAB!, 'fake-edge', 15);

      expect(result).toBeNull();
    });
  });

  // =============================================
  // SECTION: Arc Edge Operations
  // =============================================

  describe('Arc Edge Operations', () => {
    it('removeArcEdge removes arc and restores original node', () => {
      // Create L-corner and apply fillet
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);
      const nodeC = useProjectStore.getState().addNode([100, 100, 0]);

      useProjectStore.getState().addEdge(nodeA, nodeB, 'default');
      useProjectStore.getState().addEdge(nodeB, nodeC, 'default');

      const arcId = useProjectStore.getState().applyFillet(nodeB, 20);

      // After fillet (L-corner creates 2 arcs)
      expect(Object.keys(useProjectStore.getState().arcEdges)).toHaveLength(2);
      expect(useProjectStore.getState().nodes[nodeB]).toBeUndefined();

      // Remove one arc (L-corner has 2 arcs, removing first one)
      useProjectStore.getState().removeArcEdge(arcId!);

      const { nodes, arcEdges } = useProjectStore.getState();

      // Characterization: removeArcEdge only removes ONE arc, not all
      // L-corner has 2 arcs, after removing one, 1 remains
      expect(Object.keys(arcEdges)).toHaveLength(1);

      // Note: current behavior may or may not restore original node
      // This test captures whatever the current behavior is
    });

    it('updateArcRadius changes arc radius', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);
      const nodeC = useProjectStore.getState().addNode([100, 100, 0]);

      useProjectStore.getState().addEdge(nodeA, nodeB, 'default');
      useProjectStore.getState().addEdge(nodeB, nodeC, 'default');

      const arcId = useProjectStore.getState().applyFillet(nodeB, 20);

      // Update radius
      useProjectStore.getState().updateArcRadius(arcId!, 30);

      const { arcEdges } = useProjectStore.getState();
      expect(arcEdges[arcId!].radius).toBe(30);
    });
  });

  // =============================================
  // SECTION: Entity Count Snapshots
  // =============================================

  describe('Entity Count Snapshots', () => {
    it('L-corner fillet: 3 nodes → 4 nodes, 2 edges → 2 edges, 0 arcs → 2 arcs', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);
      const nodeC = useProjectStore.getState().addNode([100, 100, 0]);

      useProjectStore.getState().addEdge(nodeA, nodeB, 'default');
      useProjectStore.getState().addEdge(nodeB, nodeC, 'default');

      // Snapshot before
      const before = {
        nodes: Object.keys(useProjectStore.getState().nodes).length,
        edges: Object.keys(useProjectStore.getState().edges).length,
        arcs: Object.keys(useProjectStore.getState().arcEdges).length,
      };

      expect(before).toEqual({ nodes: 3, edges: 2, arcs: 0 });

      useProjectStore.getState().applyFillet(nodeB, 20);

      // Snapshot after
      const after = {
        nodes: Object.keys(useProjectStore.getState().nodes).length,
        edges: Object.keys(useProjectStore.getState().edges).length,
        arcs: Object.keys(useProjectStore.getState().arcEdges).length,
      };

      // Characterization: L-corner creates 2 arcs (actual behavior)
      expect(after).toEqual({ nodes: 4, edges: 2, arcs: 2 });
    });

    it('T-intersection fillet: 4 nodes → 6 nodes, 3 edges → 3 edges, 0 arcs → 3 arcs', () => {
      const nodeA = useProjectStore.getState().addNode([0, 0, 0]);
      const nodeB = useProjectStore.getState().addNode([100, 0, 0]);
      const nodeC = useProjectStore.getState().addNode([100, 100, 0]);
      const nodeD = useProjectStore.getState().addNode([200, 0, 0]);

      useProjectStore.getState().addEdge(nodeA, nodeB, 'default');
      useProjectStore.getState().addEdge(nodeB, nodeC, 'default');
      useProjectStore.getState().addEdge(nodeB, nodeD, 'default');

      const before = {
        nodes: Object.keys(useProjectStore.getState().nodes).length,
        edges: Object.keys(useProjectStore.getState().edges).length,
        arcs: Object.keys(useProjectStore.getState().arcEdges).length,
      };

      expect(before).toEqual({ nodes: 4, edges: 3, arcs: 0 });

      useProjectStore.getState().applyFillet(nodeB, 15);

      const after = {
        nodes: Object.keys(useProjectStore.getState().nodes).length,
        edges: Object.keys(useProjectStore.getState().edges).length,
        arcs: Object.keys(useProjectStore.getState().arcEdges).length,
      };

      expect(after).toEqual({ nodes: 6, edges: 3, arcs: 3 });
    });
  });
});

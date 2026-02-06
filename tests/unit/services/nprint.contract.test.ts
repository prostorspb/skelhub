/**
 * Contract Tests for NPrint Import/Export
 *
 * These tests verify that the nprint format maintains data integrity:
 * - Round-trip: export → import preserves all required fields
 * - Backward compatibility with format version
 * - Validation catches malformed files
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  createNPrintZip,
  loadNPrintZip,
  nprintToProjectData,
  validateNPrintContainer,
} from '@/services/nprintContainerService';
import type { ProjectData } from '@/types/project';
import type { Node, Edge, ArcEdge } from '@/types';
import type { ConnectorConfig } from '@/types/project';

// =============================================
// Test Fixtures
// =============================================

function createMinimalProject(): ProjectData {
  return {
    id: 'test-project-001',
    name: 'Test Project',
    version: '2.0',
    nodes: {
      'node-1': { id: 'node-1', position: [0, 0, 0] },
      'node-2': { id: 'node-2', position: [100, 0, 0] },
      'node-3': { id: 'node-3', position: [100, 100, 0] },
    },
    edges: {
      'edge-1': { id: 'edge-1', fromNode: 'node-1', toNode: 'node-2', profileId: 'default' },
      'edge-2': { id: 'edge-2', fromNode: 'node-2', toNode: 'node-3', profileId: 'default' },
    },
    arcEdges: {},
    panels: {},
    constraints: {},
    constructionLines: {},
    referencePoints: {},
    connectorConfig: {
      tolerance: 0.2,
      wallThickness: 1.5,
      insertionDepth: 10,
      gripLength: 5,
    } as ConnectorConfig,
    customProfiles: {},
  };
}

function createComplexProject(): ProjectData {
  const base = createMinimalProject();
  return {
    ...base,
    name: 'Complex Project with Special Chars: тест "quotes" <xml>',
    arcEdges: {
      'arc-1': {
        id: 'arc-1',
        type: 'arc',
        fromNode: 'tangent-1',
        toNode: 'tangent-2',
        radius: 20,
        controlPoint: [95, 5, 0],
        curveType: 'fillet',
        originalNodeId: 'node-2',
        printDiameter: 12,
        adjacentEdgeIds: ['edge-1', 'edge-2'],
      } as ArcEdge,
    },
    panels: {
      'panel-1': {
        id: 'panel-1',
        nodeIds: ['node-1', 'node-2', 'node-3'],
        thickness: 3,
        material: 'plywood',
      },
    },
    constraints: {
      'constraint-1': {
        id: 'constraint-1',
        type: 'horizontal',
        entityIds: ['edge-1'],
        auto: false,
      },
    },
  };
}

// =============================================
// Round-trip Tests
// =============================================

describe('NPrint Round-trip (export → import)', () => {
  it('preserves node count after round-trip', async () => {
    const original = createMinimalProject();
    const nodeCount = Object.keys(original.nodes).length;

    // Export
    const zip = await createNPrintZip(original, {});

    // Import
    const loaded = await loadNPrintZip(zip);
    const restored = nprintToProjectData(loaded);

    expect(Object.keys(restored.nodes)).toHaveLength(nodeCount);
  });

  it('preserves node positions after round-trip', async () => {
    const original = createMinimalProject();

    const zip = await createNPrintZip(original, {});
    const loaded = await loadNPrintZip(zip);
    const restored = nprintToProjectData(loaded);

    for (const [id, node] of Object.entries(original.nodes)) {
      const restoredNode = restored.nodes[id];
      expect(restoredNode).toBeDefined();
      expect(restoredNode.position).toEqual(node.position);
    }
  });

  it('preserves edge count after round-trip', async () => {
    const original = createMinimalProject();
    const edgeCount = Object.keys(original.edges).length;

    const zip = await createNPrintZip(original, {});
    const loaded = await loadNPrintZip(zip);
    const restored = nprintToProjectData(loaded);

    expect(Object.keys(restored.edges)).toHaveLength(edgeCount);
  });

  it('preserves edge connections after round-trip', async () => {
    const original = createMinimalProject();

    const zip = await createNPrintZip(original, {});
    const loaded = await loadNPrintZip(zip);
    const restored = nprintToProjectData(loaded);

    for (const [id, edge] of Object.entries(original.edges)) {
      const restoredEdge = restored.edges[id];
      expect(restoredEdge).toBeDefined();
      expect(restoredEdge.fromNode).toBe(edge.fromNode);
      expect(restoredEdge.toNode).toBe(edge.toNode);
      expect(restoredEdge.profileId).toBe(edge.profileId);
    }
  });

  it('preserves project name after round-trip', async () => {
    const original = createMinimalProject();

    const zip = await createNPrintZip(original, {});
    const loaded = await loadNPrintZip(zip);

    expect(loaded.container.meta.name).toBe(original.name);
  });

  it('preserves project ID after round-trip', async () => {
    const original = createMinimalProject();

    const zip = await createNPrintZip(original, {});
    const loaded = await loadNPrintZip(zip);

    expect(loaded.container.meta.id).toBe(original.id);
  });

  it('preserves arcEdges with NodePrint extension', async () => {
    const original = createComplexProject();
    const arcCount = Object.keys(original.arcEdges).length;

    const zip = await createNPrintZip(original, {}, {
      includeNodePrintExtension: true,
    });
    const loaded = await loadNPrintZip(zip);
    const restored = nprintToProjectData(loaded);

    expect(Object.keys(restored.arcEdges)).toHaveLength(arcCount);
  });

  it('preserves panels with NodePrint extension', async () => {
    const original = createComplexProject();
    const panelCount = Object.keys(original.panels).length;

    const zip = await createNPrintZip(original, {}, {
      includeNodePrintExtension: true,
    });
    const loaded = await loadNPrintZip(zip);
    const restored = nprintToProjectData(loaded);

    expect(Object.keys(restored.panels)).toHaveLength(panelCount);
  });

  it('preserves constraints with NodePrint extension', async () => {
    const original = createComplexProject();
    const constraintCount = Object.keys(original.constraints).length;

    const zip = await createNPrintZip(original, {}, {
      includeNodePrintExtension: true,
    });
    const loaded = await loadNPrintZip(zip);
    const restored = nprintToProjectData(loaded);

    expect(Object.keys(restored.constraints)).toHaveLength(constraintCount);
  });

  it('handles special characters in project name', async () => {
    const original = createComplexProject();

    const zip = await createNPrintZip(original, {});
    const loaded = await loadNPrintZip(zip);

    // Name should be preserved exactly
    expect(loaded.container.meta.name).toBe(original.name);
  });
});

// =============================================
// Skeleton-only Mode
// =============================================

describe('NPrint Skeleton-only Export', () => {
  it('excludes arcEdges when skeletonOnly=true', async () => {
    const original = createComplexProject();
    expect(Object.keys(original.arcEdges).length).toBeGreaterThan(0);

    const zip = await createNPrintZip(original, {}, {
      skeletonOnly: true,
    });
    const loaded = await loadNPrintZip(zip);
    const restored = nprintToProjectData(loaded, { skeletonOnly: true });

    expect(Object.keys(restored.arcEdges)).toHaveLength(0);
  });

  it('preserves nodes and edges in skeleton-only mode', async () => {
    const original = createComplexProject();
    const nodeCount = Object.keys(original.nodes).length;
    const edgeCount = Object.keys(original.edges).length;

    const zip = await createNPrintZip(original, {}, {
      skeletonOnly: true,
    });
    const loaded = await loadNPrintZip(zip);
    const restored = nprintToProjectData(loaded, { skeletonOnly: true });

    expect(Object.keys(restored.nodes)).toHaveLength(nodeCount);
    expect(Object.keys(restored.edges)).toHaveLength(edgeCount);
  });
});

// =============================================
// Edge Cases
// =============================================

describe('NPrint Edge Cases', () => {
  it('handles empty project (no nodes, no edges)', async () => {
    const emptyProject: ProjectData = {
      id: 'empty-project',
      name: 'Empty',
      version: '2.0',
      nodes: {},
      edges: {},
      arcEdges: {},
      panels: {},
      constraints: {},
      constructionLines: {},
      referencePoints: {},
      connectorConfig: {} as ConnectorConfig,
      customProfiles: {},
    };

    const zip = await createNPrintZip(emptyProject, {});
    const loaded = await loadNPrintZip(zip);
    const restored = nprintToProjectData(loaded);

    expect(Object.keys(restored.nodes)).toHaveLength(0);
    expect(Object.keys(restored.edges)).toHaveLength(0);
  });

  it('handles large node coordinates', async () => {
    const project: ProjectData = {
      id: 'large-coords',
      name: 'Large Coordinates',
      version: '2.0',
      nodes: {
        'n1': { id: 'n1', position: [999999.123, -888888.456, 777777.789] },
      },
      edges: {},
      arcEdges: {},
      panels: {},
      constraints: {},
      constructionLines: {},
      referencePoints: {},
      connectorConfig: {} as ConnectorConfig,
      customProfiles: {},
    };

    const zip = await createNPrintZip(project, {});
    const loaded = await loadNPrintZip(zip);
    const restored = nprintToProjectData(loaded);

    const restoredNode = restored.nodes['n1'];
    expect(restoredNode.position[0]).toBeCloseTo(999999.123, 2);
    expect(restoredNode.position[1]).toBeCloseTo(-888888.456, 2);
    expect(restoredNode.position[2]).toBeCloseTo(777777.789, 2);
  });

  it('handles zero-length edges (same position nodes)', async () => {
    const project: ProjectData = {
      id: 'zero-edge',
      name: 'Zero Length Edge',
      version: '2.0',
      nodes: {
        'n1': { id: 'n1', position: [0, 0, 0] },
        'n2': { id: 'n2', position: [0, 0, 0] }, // Same position
      },
      edges: {
        'e1': { id: 'e1', fromNode: 'n1', toNode: 'n2', profileId: 'default' },
      },
      arcEdges: {},
      panels: {},
      constraints: {},
      constructionLines: {},
      referencePoints: {},
      connectorConfig: {} as ConnectorConfig,
      customProfiles: {},
    };

    const zip = await createNPrintZip(project, {});
    const loaded = await loadNPrintZip(zip);
    const restored = nprintToProjectData(loaded);

    expect(restored.edges['e1']).toBeDefined();
  });
});

// =============================================
// Validation Tests
// =============================================

describe('NPrint Validation', () => {
  it('validates correct container without errors', async () => {
    const project = createMinimalProject();
    const zip = await createNPrintZip(project, {});
    const loaded = await loadNPrintZip(zip);

    const result = validateNPrintContainer(loaded.container);

    expect(result.errors).toHaveLength(0);
  });

  it('rejects container without formatVersion', () => {
    const invalidContainer = {
      meta: { id: 'test', name: 'Test' },
      skeleton: { nodes: [], edges: [] },
      extensions: {},
    } as any;

    const result = validateNPrintContainer(invalidContainer);

    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors.some(e => e.code === 'MISSING_VERSION')).toBe(true);
  });
});

// =============================================
// Stats Verification
// =============================================

describe('NPrint Stats', () => {
  it('includes correct node count in stats', async () => {
    const project = createMinimalProject();
    const nodeCount = Object.keys(project.nodes).length;

    const zip = await createNPrintZip(project, {});
    const loaded = await loadNPrintZip(zip);

    expect(loaded.container.meta.stats.nodeCount).toBe(nodeCount);
  });

  it('includes correct edge count in stats', async () => {
    const project = createMinimalProject();
    const edgeCount = Object.keys(project.edges).length;

    const zip = await createNPrintZip(project, {});
    const loaded = await loadNPrintZip(zip);

    expect(loaded.container.meta.stats.edgeCount).toBe(edgeCount);
  });
});

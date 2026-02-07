/**
 * NPrint Container Service Unit Tests
 *
 * Tests for .nprint file creation, loading, and validation.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import JSZip from 'jszip';
import {
  createNPrintZip,
  loadNPrintZip,
  projectDataToNPrint,
  nprintToProjectData,
  validateNPrintContainer,
  validateNodePrintExtension,
  detectFileType,
  isValidNPrintFile,
  extractSkeleton,
  createSkeletonOnlyNPrint,
} from '../../../src/services/nprintContainerService';
import type { ProjectData } from '../../../src/types/project';
import type { NPrintContainer, SkeletonData } from '../../../src/types/nprint';

// ============================================
// Test Data
// ============================================

const CUBE_PROJECT: ProjectData = {
  id: 'test-cube-123',
  name: 'Test Cube',
  version: '2.0',
  nodes: {
    n0: { id: 'n0', position: [0, 0, 0] },
    n1: { id: 'n1', position: [100, 0, 0] },
    n2: { id: 'n2', position: [100, 0, 100] },
    n3: { id: 'n3', position: [0, 0, 100] },
  },
  edges: {
    e0: { id: 'e0', fromNode: 'n0', toNode: 'n1', profileId: 'skewer_4' },
    e1: { id: 'e1', fromNode: 'n1', toNode: 'n2', profileId: 'skewer_4' },
    e2: { id: 'e2', fromNode: 'n2', toNode: 'n3', profileId: 'skewer_4' },
    e3: { id: 'e3', fromNode: 'n3', toNode: 'n0', profileId: 'skewer_4' },
  },
  arcEdges: {},
  panels: {},
  constraints: {},
  constructionLines: {},
  referencePoints: {},
  connectorConfig: {
    coreConfig: { type: 'sphere', size: 15 },
    tolerance: 0.2,
    wallThickness: 0,
    insertionDepth: 10,
    gripLength: 8,
    neckLength: 5,
    chamferEntry: 1,
    chamferTransition: 0.5,
    transitionType: 'chamfer',
    clusterThreshold: 5,
    enableClustering: true,
  },
  customProfiles: {},
};

const EMPTY_PROJECT: ProjectData = {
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
  connectorConfig: {
    coreConfig: { type: 'sphere', size: 15 },
    tolerance: 0.2,
    wallThickness: 0,
    insertionDepth: 10,
    gripLength: 8,
    neckLength: 5,
    chamferEntry: 1,
    chamferTransition: 0.5,
    transitionType: 'chamfer',
    clusterThreshold: 5,
    enableClustering: true,
  },
  customProfiles: {},
};

// ============================================
// Conversion Tests
// ============================================

describe('projectDataToNPrint', () => {
  it('converts project data to NPrint format', () => {
    const { container, extension } = projectDataToNPrint(CUBE_PROJECT);

    // Check container structure
    expect(container.formatVersion).toBe('1.0');
    expect(container.meta.id).toBe('test-cube-123');
    expect(container.meta.name).toBe('Test Cube');
    expect(container.meta.stats.nodeCount).toBe(4);
    expect(container.meta.stats.edgeCount).toBe(4);

    // Check skeleton
    expect(container.skeleton.schemaVersion).toBe('1.0');
    expect(container.skeleton.units).toBe('mm');
    expect(Object.keys(container.skeleton.nodes)).toHaveLength(4);
    expect(Object.keys(container.skeleton.edges)).toHaveLength(4);

    // Check extension
    expect(extension.extensionType).toBe('nodeprint');
    expect(extension.connectorConfig.coreConfig.type).toBe('sphere');
  });

  it('includes optional metadata', () => {
    const { container } = projectDataToNPrint(CUBE_PROJECT, {
      author: 'Test Author',
      description: 'Test description',
      tags: ['test', 'cube'],
    });

    expect(container.meta.author).toBe('Test Author');
    expect(container.meta.description).toBe('Test description');
    expect(container.meta.tags).toEqual(['test', 'cube']);
  });

  it('handles empty project', () => {
    const { container, extension } = projectDataToNPrint(EMPTY_PROJECT);

    expect(container.meta.stats.nodeCount).toBe(0);
    expect(container.meta.stats.edgeCount).toBe(0);
    expect(Object.keys(container.skeleton.nodes)).toHaveLength(0);
    expect(Object.keys(container.skeleton.edges)).toHaveLength(0);
  });
});

describe('nprintToProjectData', () => {
  it('converts NPrint back to project data', () => {
    const { container, extension } = projectDataToNPrint(CUBE_PROJECT);

    const loaded = {
      container,
      nodeprintExtension: extension,
      extensionData: { nodeprint: extension },
    };

    const projectData = nprintToProjectData(loaded);

    expect(projectData.id).toBe('test-cube-123');
    expect(projectData.name).toBe('Test Cube');
    expect(Object.keys(projectData.nodes)).toHaveLength(4);
    expect(Object.keys(projectData.edges)).toHaveLength(4);
    expect(projectData.connectorConfig.coreConfig.type).toBe('sphere');
  });

  it('handles skeleton-only import', () => {
    const { container, extension } = projectDataToNPrint(CUBE_PROJECT);

    const loaded = {
      container,
      nodeprintExtension: extension,
      extensionData: { nodeprint: extension },
    };

    const projectData = nprintToProjectData(loaded, { skeletonOnly: true });

    // Should have nodes and edges from skeleton
    expect(Object.keys(projectData.nodes)).toHaveLength(4);
    expect(Object.keys(projectData.edges)).toHaveLength(4);

    // But extension data should be empty/default
    expect(Object.keys(projectData.arcEdges)).toHaveLength(0);
    expect(Object.keys(projectData.panels)).toHaveLength(0);
  });
});

// ============================================
// ZIP Creation Tests
// ============================================

describe('createNPrintZip', () => {
  it('creates valid ZIP file', async () => {
    const blob = await createNPrintZip(CUBE_PROJECT, {});

    expect(blob).toBeInstanceOf(Blob);
    expect(blob.size).toBeGreaterThan(0);

    // Verify it's a valid ZIP
    const zip = await JSZip.loadAsync(blob);
    expect(zip.file('[Content_Types].xml')).not.toBeNull();
    expect(zip.file('_rels/.rels')).not.toBeNull();
    expect(zip.file('meta/manifest.json')).not.toBeNull();
    expect(zip.file('skeleton/skeleton.json')).not.toBeNull();
    expect(zip.file('extensions/nodeprint/extension.json')).not.toBeNull();
  });

  it('includes OPC standard files', async () => {
    const blob = await createNPrintZip(CUBE_PROJECT, {});
    const zip = await JSZip.loadAsync(blob);

    // Check [Content_Types].xml
    const contentTypesFile = zip.file('[Content_Types].xml');
    const contentTypes = await contentTypesFile!.async('string');
    expect(contentTypes).toContain('application/json');
    expect(contentTypes).toContain('xmlns="http://schemas.openxmlformats.org/package/2006/content-types"');

    // Check _rels/.rels
    const relsFile = zip.file('_rels/.rels');
    const rels = await relsFile!.async('string');
    expect(rels).toContain('Relationship');
    expect(rels).toContain('manifest.json');
  });

  it('creates skeleton-only ZIP when requested', async () => {
    const blob = await createNPrintZip(CUBE_PROJECT, {}, { skeletonOnly: true });
    const zip = await JSZip.loadAsync(blob);

    // Should have skeleton but no extension
    expect(zip.file('skeleton/skeleton.json')).not.toBeNull();
    expect(zip.file('extensions/nodeprint/extension.json')).toBeNull();
  });

  it('includes connectors in extension', async () => {
    const connectors = {
      conn1: { id: 'conn1', nodeIds: ['n0'], type: 'rigid' },
    };

    const blob = await createNPrintZip(CUBE_PROJECT, connectors);
    const zip = await JSZip.loadAsync(blob);

    const extFile = zip.file('extensions/nodeprint/extension.json');
    const extJson = await extFile!.async('string');
    const extension = JSON.parse(extJson);

    expect(extension.connectors.conn1).toBeDefined();
    expect(extension.connectors.conn1.id).toBe('conn1');
  });
});

// ============================================
// ZIP Loading Tests
// ============================================

describe('loadNPrintZip', () => {
  it('loads created ZIP file', async () => {
    const blob = await createNPrintZip(CUBE_PROJECT, {});
    const loaded = await loadNPrintZip(blob);

    expect(loaded.container.formatVersion).toBe('1.0');
    expect(loaded.container.meta.name).toBe('Test Cube');
    expect(Object.keys(loaded.container.skeleton.nodes)).toHaveLength(4);
    expect(loaded.nodeprintExtension).toBeDefined();
    expect(loaded.nodeprintExtension!.extensionType).toBe('nodeprint');
  });

  it('throws on invalid ZIP', async () => {
    const invalidBlob = new Blob(['not a zip file'], { type: 'text/plain' });

    await expect(loadNPrintZip(invalidBlob)).rejects.toThrow();
  });

  it('throws on ZIP without manifest', async () => {
    const zip = new JSZip();
    zip.file('test.txt', 'hello');
    const blob = await zip.generateAsync({ type: 'blob' });

    await expect(loadNPrintZip(blob)).rejects.toThrow('missing meta/manifest.json');
  });
});

// ============================================
// Roundtrip Tests
// ============================================

describe('roundtrip conversion', () => {
  it('preserves project data through export/import cycle', async () => {
    // Export
    const blob = await createNPrintZip(CUBE_PROJECT, {});

    // Import
    const loaded = await loadNPrintZip(blob);
    const restored = nprintToProjectData(loaded);

    // Verify
    expect(restored.id).toBe(CUBE_PROJECT.id);
    expect(restored.name).toBe(CUBE_PROJECT.name);
    expect(Object.keys(restored.nodes)).toHaveLength(Object.keys(CUBE_PROJECT.nodes).length);
    expect(Object.keys(restored.edges)).toHaveLength(Object.keys(CUBE_PROJECT.edges).length);

    // Check node positions
    expect(restored.nodes.n0.position).toEqual(CUBE_PROJECT.nodes.n0.position);
    expect(restored.nodes.n1.position).toEqual(CUBE_PROJECT.nodes.n1.position);

    // Check edge references
    expect(restored.edges.e0.fromNode).toBe(CUBE_PROJECT.edges.e0.fromNode);
    expect(restored.edges.e0.toNode).toBe(CUBE_PROJECT.edges.e0.toNode);
    expect(restored.edges.e0.profileId).toBe(CUBE_PROJECT.edges.e0.profileId);

    // Check connector config
    expect(restored.connectorConfig.coreConfig.type).toBe(
      CUBE_PROJECT.connectorConfig.coreConfig.type
    );
    expect(restored.connectorConfig.tolerance).toBe(CUBE_PROJECT.connectorConfig.tolerance);
  });
});

// ============================================
// Validation Tests
// ============================================

describe('validateNPrintContainer', () => {
  it('validates correct container', () => {
    const { container } = projectDataToNPrint(CUBE_PROJECT);
    const result = validateNPrintContainer(container);

    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('detects missing format version', () => {
    const { container } = projectDataToNPrint(CUBE_PROJECT);
    // @ts-expect-error Testing invalid data
    container.formatVersion = undefined;

    const result = validateNPrintContainer(container);

    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'MISSING_VERSION')).toBe(true);
  });

  it('detects missing meta', () => {
    const { container } = projectDataToNPrint(CUBE_PROJECT);
    // @ts-expect-error Testing invalid data
    container.meta = undefined;

    const result = validateNPrintContainer(container);

    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'MISSING_META')).toBe(true);
  });

  it('detects missing skeleton', () => {
    const { container } = projectDataToNPrint(CUBE_PROJECT);
    // @ts-expect-error Testing invalid data
    container.skeleton = undefined;

    const result = validateNPrintContainer(container);

    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'MISSING_SKELETON')).toBe(true);
  });

  it('detects invalid edge references', () => {
    const { container } = projectDataToNPrint(CUBE_PROJECT);
    // Add edge with invalid node reference
    container.skeleton.edges.badEdge = {
      id: 'badEdge',
      fromNode: 'nonexistent',
      toNode: 'n0',
      profileId: 'test',
    };

    const result = validateNPrintContainer(container);

    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'INVALID_REF')).toBe(true);
  });
});

describe('validateNodePrintExtension', () => {
  it('validates correct extension', () => {
    const { container, extension } = projectDataToNPrint(CUBE_PROJECT);
    const result = validateNodePrintExtension(extension, container.skeleton);

    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('detects wrong extension type', () => {
    const { container, extension } = projectDataToNPrint(CUBE_PROJECT);
    // @ts-expect-error Testing invalid data
    extension.extensionType = 'wrong';

    const result = validateNodePrintExtension(extension, container.skeleton);

    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.code === 'WRONG_TYPE')).toBe(true);
  });
});

// ============================================
// File Detection Tests
// ============================================

describe('detectFileType', () => {
  it('detects .nprint extension', () => {
    const file = new File([''], 'project.nprint');
    expect(detectFileType(file)).toBe('nprint');
  });

  it('detects .json extension', () => {
    const file = new File([''], 'project.json');
    expect(detectFileType(file)).toBe('json');
  });

  it('detects .NPRINT uppercase extension', () => {
    const file = new File([''], 'project.NPRINT');
    expect(detectFileType(file)).toBe('nprint');
  });

  it('returns unknown for other extensions', () => {
    const file = new File([''], 'project.txt');
    expect(detectFileType(file)).toBe('unknown');
  });
});

describe('isValidNPrintFile', () => {
  it('returns true for valid nprint file', async () => {
    const blob = await createNPrintZip(CUBE_PROJECT, {});
    const result = await isValidNPrintFile(blob);
    expect(result).toBe(true);
  });

  it('returns false for invalid file', async () => {
    const invalidBlob = new Blob(['not a zip'], { type: 'text/plain' });
    const result = await isValidNPrintFile(invalidBlob);
    expect(result).toBe(false);
  });

  it('returns false for ZIP without manifest', async () => {
    const zip = new JSZip();
    zip.file('test.txt', 'hello');
    const blob = await zip.generateAsync({ type: 'blob' });

    const result = await isValidNPrintFile(blob);
    expect(result).toBe(false);
  });
});

// ============================================
// Utility Function Tests
// ============================================

describe('extractSkeleton', () => {
  it('extracts skeleton data from nprint file', async () => {
    const blob = await createNPrintZip(CUBE_PROJECT, {});
    const skeleton = await extractSkeleton(blob);

    expect(skeleton.schemaVersion).toBe('1.0');
    expect(skeleton.units).toBe('mm');
    expect(Object.keys(skeleton.nodes)).toHaveLength(4);
    expect(Object.keys(skeleton.edges)).toHaveLength(4);
  });
});

describe('createSkeletonOnlyNPrint', () => {
  it('creates skeleton-only nprint file', async () => {
    const skeleton: SkeletonData = {
      schemaVersion: '1.0',
      units: 'mm',
      nodes: {
        n0: { id: 'n0', position: [0, 0, 0] },
        n1: { id: 'n1', position: [100, 0, 0] },
      },
      edges: {
        e0: { id: 'e0', fromNode: 'n0', toNode: 'n1', profileId: 'test' },
      },
      customProfiles: {},
    };

    const blob = await createSkeletonOnlyNPrint(skeleton, {
      name: 'Skeleton Only',
    });

    // Verify structure
    const zip = await JSZip.loadAsync(blob);
    expect(zip.file('skeleton/skeleton.json')).not.toBeNull();
    expect(zip.file('extensions/nodeprint/extension.json')).toBeNull();

    // Verify content
    const loaded = await loadNPrintZip(blob);
    expect(loaded.container.meta.name).toBe('Skeleton Only');
    expect(Object.keys(loaded.container.skeleton.nodes)).toHaveLength(2);
    expect(loaded.nodeprintExtension).toBeUndefined();
  });
});

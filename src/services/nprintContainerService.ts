/**
 * NPrint Container Service
 *
 * Handles creation, loading, and validation of .nprint files (ZIP containers).
 * Follows OPC (Open Packaging Conventions) standard for interoperability.
 */

import JSZip from 'jszip';
import type {
  NPrintContainer,
  NPrintMeta,
  SkeletonData,
  SkeletonNode,
  SkeletonEdge,
  SkeletonProfile,
  NodePrintExtension,
  LoadedNPrintFile,
  NPrintValidationResult,
  NPrintValidationError,
  NPrintValidationWarning,
  NPrintExportOptions,
  NPrintImportOptions,
  OPCContentType,
  OPCRelationship,
} from '../types/nprint';
import { DEFAULT_CONNECTOR_CONFIG } from '../types/nprint';
import type { ProjectData, ConnectorConfig } from '../types/project';
import type { Node, Edge, CustomProfile } from '../types';

// ============================================
// OPC Standard Content
// ============================================

const OPC_CONTENT_TYPES: OPCContentType[] = [
  { extension: 'json', contentType: 'application/json' },
  { extension: 'png', contentType: 'image/png' },
  { extension: 'xml', contentType: 'application/xml' },
  { partName: '/meta/manifest.json', contentType: 'application/vnd.nodeprint.manifest+json' },
  { partName: '/skeleton/skeleton.json', contentType: 'application/vnd.nodeprint.skeleton+json' },
];

const OPC_RELATIONSHIPS: OPCRelationship[] = [
  {
    id: 'rManifest',
    type: 'http://schemas.nodeprint.dev/package/2024/relationships/manifest',
    target: '/meta/manifest.json',
  },
  {
    id: 'rSkeleton',
    type: 'http://schemas.nodeprint.dev/package/2024/relationships/skeleton',
    target: '/skeleton/skeleton.json',
  },
  {
    id: 'rThumbnail',
    type: 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail',
    target: '/meta/thumbnail.png',
  },
];

/**
 * Generate [Content_Types].xml for OPC standard
 */
function generateContentTypesXml(hasNodePrintExtension: boolean): string {
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n';

  // Default extensions
  for (const ct of OPC_CONTENT_TYPES) {
    if (ct.extension) {
      xml += `  <Default Extension="${ct.extension}" ContentType="${ct.contentType}"/>\n`;
    }
  }

  // Override for specific parts
  for (const ct of OPC_CONTENT_TYPES) {
    if (ct.partName) {
      xml += `  <Override PartName="${ct.partName}" ContentType="${ct.contentType}"/>\n`;
    }
  }

  // NodePrint extension
  if (hasNodePrintExtension) {
    xml += `  <Override PartName="/extensions/nodeprint/extension.json" ContentType="application/vnd.nodeprint.extension+json"/>\n`;
  }

  xml += '</Types>';
  return xml;
}

/**
 * Generate _rels/.rels for OPC standard
 */
function generateRelsXml(hasNodePrintExtension: boolean, hasThumbnail: boolean): string {
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n';

  for (const rel of OPC_RELATIONSHIPS) {
    // Skip thumbnail if not present
    if (rel.id === 'rThumbnail' && !hasThumbnail) continue;

    xml += `  <Relationship Id="${rel.id}" Type="${rel.type}" Target="${rel.target}"/>\n`;
  }

  // NodePrint extension relationship
  if (hasNodePrintExtension) {
    xml += `  <Relationship Id="rNodePrint" Type="http://schemas.nodeprint.dev/package/2024/relationships/extension" Target="/extensions/nodeprint/extension.json"/>\n`;
  }

  xml += '</Relationships>';
  return xml;
}

// ============================================
// Conversion: ProjectData -> NPrint
// ============================================

/**
 * Convert ProjectData nodes to SkeletonNodes
 */
function convertNodesToSkeleton(nodes: Record<string, Node>): Record<string, SkeletonNode> {
  const result: Record<string, SkeletonNode> = {};
  for (const [id, node] of Object.entries(nodes)) {
    result[id] = {
      id: node.id,
      position: node.position,
      layer: node.layer,
    };
  }
  return result;
}

/**
 * Convert ProjectData edges to SkeletonEdges
 */
function convertEdgesToSkeleton(edges: Record<string, Edge>): Record<string, SkeletonEdge> {
  const result: Record<string, SkeletonEdge> = {};
  for (const [id, edge] of Object.entries(edges)) {
    result[id] = {
      id: edge.id,
      fromNode: edge.fromNode,
      toNode: edge.toNode,
      profileId: edge.profileId,
    };
  }
  return result;
}

/**
 * Convert CustomProfile to SkeletonProfile
 */
function convertProfilesToSkeleton(
  profiles: Record<string, CustomProfile>
): Record<string, SkeletonProfile> {
  const result: Record<string, SkeletonProfile> = {};
  for (const [id, profile] of Object.entries(profiles)) {
    result[id] = {
      id: profile.id,
      name: profile.name,
      shape: profile.shape,
      form: profile.form,
      outerDiameter: profile.outer_diameter,
      wallThickness: profile.wall_thickness,
      sides: profile.sides,
    };
  }
  return result;
}

/**
 * Convert ConnectorConfig to NPrintConnectorConfig
 */
function convertConnectorConfig(config: ConnectorConfig): NodePrintExtension['connectorConfig'] {
  return {
    coreConfig: config.coreConfig,
    tolerance: config.tolerance,
    wallThickness: config.wallThickness,
    insertionDepth: config.insertionDepth,
    gripLength: config.gripLength,
    neckLength: config.neckLength,
    chamferEntry: config.chamferEntry,
    chamferTransition: config.chamferTransition,
    transitionType: config.transitionType,
    clusterThreshold: config.clusterThreshold,
    enableClustering: config.enableClustering,
  };
}

/**
 * Convert ProjectData to NPrint container format
 */
export function projectDataToNPrint(
  project: ProjectData,
  options?: {
    author?: string;
    description?: string;
    tags?: string[];
  }
): { container: NPrintContainer; extension: NodePrintExtension } {
  const now = new Date().toISOString();

  // Build skeleton data
  const skeleton: SkeletonData = {
    schemaVersion: '1.0',
    units: 'mm',
    nodes: convertNodesToSkeleton(project.nodes),
    edges: convertEdgesToSkeleton(project.edges),
    customProfiles: convertProfilesToSkeleton(project.customProfiles),
  };

  // Build NodePrint extension
  const extension: NodePrintExtension = {
    extensionType: 'nodeprint',
    schemaVersion: '1.0',
    connectorConfig: convertConnectorConfig(project.connectorConfig),
    connectors: {}, // Will be populated from store
    arcEdges: project.arcEdges,
    panels: project.panels,
    constraints: project.constraints,
    construction: {
      lines: project.constructionLines,
      referencePoints: project.referencePoints,
    },
  };

  // Build metadata
  const meta: NPrintMeta = {
    id: project.id,
    name: project.name,
    description: options?.description,
    author: options?.author,
    createdAt: now,
    modifiedAt: now,
    createdBy: 'NodePrint',
    appVersion: project.version || '2.0',
    tags: options?.tags,
    stats: {
      nodeCount: Object.keys(project.nodes).length,
      edgeCount: Object.keys(project.edges).length,
      connectorCount: 0, // Will be updated
    },
  };

  // Build container
  const container: NPrintContainer = {
    formatVersion: '1.0',
    meta,
    skeleton,
    extensions: {
      nodeprint: {
        type: 'nodeprint',
        path: 'extensions/nodeprint/extension.json',
        schemaVersion: '1.0',
        name: 'NodePrint Extension',
        description: 'Connectors, panels, and constraints',
      },
    },
  };

  return { container, extension };
}

// ============================================
// Conversion: NPrint -> ProjectData
// ============================================

/**
 * Convert SkeletonNodes to ProjectData nodes
 */
function convertSkeletonToNodes(nodes: Record<string, SkeletonNode>): Record<string, Node> {
  const result: Record<string, Node> = {};
  for (const [id, node] of Object.entries(nodes)) {
    result[id] = {
      id: node.id,
      position: node.position,
      layer: node.layer as 'skeleton' | 'bridge' | 'shell' | undefined,
    };
  }
  return result;
}

/**
 * Convert SkeletonEdges to ProjectData edges
 */
function convertSkeletonToEdges(edges: Record<string, SkeletonEdge>): Record<string, Edge> {
  const result: Record<string, Edge> = {};
  for (const [id, edge] of Object.entries(edges)) {
    result[id] = {
      id: edge.id,
      fromNode: edge.fromNode,
      toNode: edge.toNode,
      profileId: edge.profileId,
    };
  }
  return result;
}

/**
 * Convert SkeletonProfile to CustomProfile
 */
function convertSkeletonToProfiles(
  profiles: Record<string, SkeletonProfile>
): Record<string, CustomProfile> {
  const result: Record<string, CustomProfile> = {};
  for (const [id, profile] of Object.entries(profiles)) {
    result[id] = {
      id: profile.id,
      name: profile.name,
      shape: profile.shape,
      form: profile.form,
      outer_diameter: profile.outerDiameter,
      wall_thickness: profile.wallThickness,
      sides: profile.sides,
      isCustom: true,
      createdAt: Date.now(),
    };
  }
  return result;
}

/**
 * Convert NPrint to ProjectData format
 */
export function nprintToProjectData(
  loaded: LoadedNPrintFile,
  options?: NPrintImportOptions
): ProjectData {
  const { container, nodeprintExtension } = loaded;

  // Base project from skeleton
  const project: ProjectData = {
    id: container.meta.id,
    name: container.meta.name,
    version: '2.0',
    nodes: convertSkeletonToNodes(container.skeleton.nodes),
    edges: convertSkeletonToEdges(container.skeleton.edges),
    arcEdges: {},
    panels: {},
    constraints: {},
    constructionLines: {},
    referencePoints: {},
    connectorConfig: { ...DEFAULT_CONNECTOR_CONFIG },
    customProfiles: convertSkeletonToProfiles(container.skeleton.customProfiles),
  };

  // Apply NodePrint extension if present and not skeletonOnly
  if (nodeprintExtension && !options?.skeletonOnly) {
    project.arcEdges = nodeprintExtension.arcEdges || {};
    project.panels = nodeprintExtension.panels || {};
    project.constraints = nodeprintExtension.constraints || {};
    project.constructionLines = nodeprintExtension.construction?.lines || {};
    project.referencePoints = nodeprintExtension.construction?.referencePoints || {};

    if (nodeprintExtension.connectorConfig) {
      project.connectorConfig = {
        coreConfig: nodeprintExtension.connectorConfig.coreConfig,
        tolerance: nodeprintExtension.connectorConfig.tolerance,
        wallThickness: nodeprintExtension.connectorConfig.wallThickness,
        insertionDepth: nodeprintExtension.connectorConfig.insertionDepth,
        gripLength: nodeprintExtension.connectorConfig.gripLength,
        neckLength: nodeprintExtension.connectorConfig.neckLength,
        chamferEntry: nodeprintExtension.connectorConfig.chamferEntry,
        chamferTransition: nodeprintExtension.connectorConfig.chamferTransition,
        transitionType: nodeprintExtension.connectorConfig.transitionType,
        clusterThreshold: nodeprintExtension.connectorConfig.clusterThreshold,
        enableClustering: nodeprintExtension.connectorConfig.enableClustering,
      };
    }
  }

  return project;
}

// ============================================
// ZIP Operations
// ============================================

/**
 * Create .nprint ZIP file from project data
 */
export async function createNPrintZip(
  project: ProjectData,
  connectors: Record<string, unknown>,
  options?: NPrintExportOptions & {
    author?: string;
    description?: string;
    tags?: string[];
    thumbnail?: Blob;
  }
): Promise<Blob> {
  const zip = new JSZip();
  const compressionLevel = options?.compressionLevel ?? 6;
  const includeExtension = options?.includeNodePrintExtension !== false && !options?.skeletonOnly;
  const hasThumbnail = !!options?.thumbnail && options?.includeThumbnail !== false;

  // Convert to NPrint format
  const { container, extension } = projectDataToNPrint(project, {
    author: options?.author,
    description: options?.description,
    tags: options?.tags,
  });

  // Add connectors to extension
  extension.connectors = connectors as Record<string, NodePrintExtension['connectors'][string]>;
  container.meta.stats.connectorCount = Object.keys(connectors).length;

  // If skeleton only, remove extensions
  if (options?.skeletonOnly) {
    container.extensions = {};
  }

  // OPC files
  zip.file('[Content_Types].xml', generateContentTypesXml(includeExtension));
  zip.folder('_rels');
  zip.file('_rels/.rels', generateRelsXml(includeExtension, hasThumbnail));

  // Meta folder
  const metaFolder = zip.folder('meta');
  metaFolder?.file('manifest.json', JSON.stringify(container, null, 2));

  // Thumbnail
  if (hasThumbnail && options?.thumbnail) {
    metaFolder?.file('thumbnail.png', options.thumbnail);
  }

  // Skeleton folder
  const skeletonFolder = zip.folder('skeleton');
  skeletonFolder?.file('skeleton.json', JSON.stringify(container.skeleton, null, 2));

  // Extensions folder
  if (includeExtension) {
    const extFolder = zip.folder('extensions/nodeprint');
    extFolder?.file('extension.json', JSON.stringify(extension, null, 2));
  }

  // Generate ZIP
  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: compressionLevel },
  });

  return blob;
}

/**
 * Load .nprint file from Blob/File
 */
export async function loadNPrintZip(file: Blob | File): Promise<LoadedNPrintFile> {
  const zip = await JSZip.loadAsync(file);

  // Load manifest
  const manifestFile = zip.file('meta/manifest.json');
  if (!manifestFile) {
    throw new Error('Invalid .nprint file: missing meta/manifest.json');
  }
  const manifestJson = await manifestFile.async('string');
  const container: NPrintContainer = JSON.parse(manifestJson);

  // Load skeleton (override manifest skeleton with full file)
  const skeletonFile = zip.file('skeleton/skeleton.json');
  if (skeletonFile) {
    const skeletonJson = await skeletonFile.async('string');
    container.skeleton = JSON.parse(skeletonJson);
  }

  // Initialize result
  const result: LoadedNPrintFile = {
    container,
    extensionData: {},
  };

  // Load NodePrint extension if present
  const nodeprintExtFile = zip.file('extensions/nodeprint/extension.json');
  if (nodeprintExtFile) {
    const extJson = await nodeprintExtFile.async('string');
    result.nodeprintExtension = JSON.parse(extJson);
    result.extensionData['nodeprint'] = result.nodeprintExtension;
  }

  // Load thumbnail if present
  const thumbnailFile = zip.file('meta/thumbnail.png');
  if (thumbnailFile) {
    const thumbBlob = await thumbnailFile.async('blob');
    result.thumbnail = await blobToDataUrl(thumbBlob);
  }

  return result;
}

/**
 * Convert Blob to data URL
 */
async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// ============================================
// Validation
// ============================================

/**
 * Validate NPrint container
 */
export function validateNPrintContainer(container: NPrintContainer): NPrintValidationResult {
  const errors: NPrintValidationError[] = [];
  const warnings: NPrintValidationWarning[] = [];

  // Check format version
  if (!container.formatVersion) {
    errors.push({ code: 'MISSING_VERSION', message: 'Missing formatVersion' });
  } else if (container.formatVersion !== '1.0') {
    warnings.push({
      code: 'UNKNOWN_VERSION',
      message: `Unknown format version: ${container.formatVersion}`,
    });
  }

  // Check metadata
  if (!container.meta) {
    errors.push({ code: 'MISSING_META', message: 'Missing meta section' });
  } else {
    if (!container.meta.id) {
      errors.push({ code: 'MISSING_ID', message: 'Missing project ID', path: 'meta.id' });
    }
    if (!container.meta.name) {
      warnings.push({ code: 'MISSING_NAME', message: 'Missing project name', path: 'meta.name' });
    }
  }

  // Check skeleton
  if (!container.skeleton) {
    errors.push({ code: 'MISSING_SKELETON', message: 'Missing skeleton section' });
  } else {
    if (!container.skeleton.schemaVersion) {
      errors.push({
        code: 'MISSING_SCHEMA',
        message: 'Missing skeleton schema version',
        path: 'skeleton.schemaVersion',
      });
    }
    if (!container.skeleton.nodes || typeof container.skeleton.nodes !== 'object') {
      errors.push({
        code: 'INVALID_NODES',
        message: 'Invalid or missing nodes',
        path: 'skeleton.nodes',
      });
    }
    if (!container.skeleton.edges || typeof container.skeleton.edges !== 'object') {
      errors.push({
        code: 'INVALID_EDGES',
        message: 'Invalid or missing edges',
        path: 'skeleton.edges',
      });
    }

    // Validate edge references
    if (container.skeleton.nodes && container.skeleton.edges) {
      for (const [edgeId, edge] of Object.entries(container.skeleton.edges)) {
        if (!container.skeleton.nodes[edge.fromNode]) {
          errors.push({
            code: 'INVALID_REF',
            message: `Edge ${edgeId} references non-existent node ${edge.fromNode}`,
            path: `skeleton.edges.${edgeId}.fromNode`,
          });
        }
        if (!container.skeleton.nodes[edge.toNode]) {
          errors.push({
            code: 'INVALID_REF',
            message: `Edge ${edgeId} references non-existent node ${edge.toNode}`,
            path: `skeleton.edges.${edgeId}.toNode`,
          });
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Validate NodePrint extension
 */
export function validateNodePrintExtension(
  extension: NodePrintExtension,
  skeleton: SkeletonData
): NPrintValidationResult {
  const errors: NPrintValidationError[] = [];
  const warnings: NPrintValidationWarning[] = [];

  if (extension.extensionType !== 'nodeprint') {
    errors.push({
      code: 'WRONG_TYPE',
      message: 'Extension type is not nodeprint',
    });
  }

  // Validate constraints reference valid entities
  if (extension.constraints) {
    for (const [constraintId, constraint] of Object.entries(extension.constraints)) {
      for (const entityId of constraint.entityIds) {
        const isNode = skeleton.nodes[entityId];
        const isEdge = skeleton.edges[entityId];
        if (!isNode && !isEdge) {
          warnings.push({
            code: 'ORPHAN_CONSTRAINT',
            message: `Constraint ${constraintId} references non-existent entity ${entityId}`,
            path: `constraints.${constraintId}`,
          });
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

// ============================================
// File Detection
// ============================================

/**
 * Detect file type from extension or content
 */
export function detectFileType(file: File): 'nprint' | 'json' | 'unknown' {
  const name = file.name.toLowerCase();
  if (name.endsWith('.nprint')) return 'nprint';
  if (name.endsWith('.json')) return 'json';

  // Check MIME type
  if (file.type === 'application/zip' || file.type === 'application/vnd.nodeprint.project+zip') {
    return 'nprint';
  }
  if (file.type === 'application/json') {
    return 'json';
  }

  return 'unknown';
}

/**
 * Check if file is a valid NPrint container (quick check)
 */
export async function isValidNPrintFile(file: Blob | File): Promise<boolean> {
  try {
    const zip = await JSZip.loadAsync(file);
    return zip.file('meta/manifest.json') !== null && zip.file('skeleton/skeleton.json') !== null;
  } catch {
    return false;
  }
}

// ============================================
// Utility Functions
// ============================================

/**
 * Extract only skeleton data from NPrint (for external apps)
 */
export async function extractSkeleton(file: Blob | File): Promise<SkeletonData> {
  const loaded = await loadNPrintZip(file);
  return loaded.container.skeleton;
}

/**
 * Add custom extension to existing NPrint file
 */
export async function addExtension(
  file: Blob | File,
  extensionType: string,
  extensionData: unknown
): Promise<Blob> {
  const zip = await JSZip.loadAsync(file);

  // Load existing manifest
  const manifestFile = zip.file('meta/manifest.json');
  if (!manifestFile) {
    throw new Error('Invalid .nprint file');
  }
  const manifestJson = await manifestFile.async('string');
  const container: NPrintContainer = JSON.parse(manifestJson);

  // Add extension manifest entry
  container.extensions[extensionType] = {
    type: extensionType,
    path: `extensions/${extensionType}/extension.json`,
    schemaVersion: '1.0',
  };

  // Update manifest
  zip.file('meta/manifest.json', JSON.stringify(container, null, 2));

  // Add extension data
  const extFolder = zip.folder(`extensions/${extensionType}`);
  extFolder?.file('extension.json', JSON.stringify(extensionData, null, 2));

  // Regenerate ZIP
  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

/**
 * Create a minimal skeleton-only NPrint file
 */
export async function createSkeletonOnlyNPrint(skeleton: SkeletonData, meta: Partial<NPrintMeta>): Promise<Blob> {
  const zip = new JSZip();

  const container: NPrintContainer = {
    formatVersion: '1.0',
    meta: {
      id: meta.id || crypto.randomUUID(),
      name: meta.name || 'Untitled',
      createdAt: new Date().toISOString(),
      modifiedAt: new Date().toISOString(),
      createdBy: meta.createdBy || 'Unknown',
      appVersion: meta.appVersion || '1.0',
      stats: {
        nodeCount: Object.keys(skeleton.nodes).length,
        edgeCount: Object.keys(skeleton.edges).length,
        connectorCount: 0,
      },
    },
    skeleton,
    extensions: {},
  };

  // OPC files
  zip.file('[Content_Types].xml', generateContentTypesXml(false));
  zip.folder('_rels');
  zip.file('_rels/.rels', generateRelsXml(false, false));

  // Meta
  const metaFolder = zip.folder('meta');
  metaFolder?.file('manifest.json', JSON.stringify(container, null, 2));

  // Skeleton
  const skeletonFolder = zip.folder('skeleton');
  skeletonFolder?.file('skeleton.json', JSON.stringify(skeleton, null, 2));

  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

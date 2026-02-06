/**
 * NPrint Format Types
 *
 * Modular project format (.nprint) with layered architecture:
 * - Skeleton Layer: Universal nodes/edges (portable to any application)
 * - Extension Layer: App-specific data (connectors, panels, constraints)
 *
 * Based on OPC (Open Packaging Conventions) standard.
 */

import type { Vector3, Connector, ArcEdge, Panel, CoreConfig } from './index';
import type { Constraint } from './constraints';
import type { ConstructionLine, ReferencePoint } from './construction';

// ============================================
// Format Constants
// ============================================

export const NPRINT_FORMAT_VERSION = '1.0';
export const NPRINT_EXTENSION = '.nprint';
export const NPRINT_MIME_TYPE = 'application/vnd.nodeprint.project+zip';

// ============================================
// Skeleton Layer (Universal)
// ============================================

/**
 * Units of measurement for the skeleton
 */
export type SkeletonUnits = 'mm' | 'cm' | 'm' | 'in';

/**
 * Minimal node representation for skeleton
 */
export interface SkeletonNode {
  id: string;
  position: Vector3;
  /** Optional layer hint (for multi-layer frames) */
  layer?: string;
}

/**
 * Minimal edge representation for skeleton
 */
export interface SkeletonEdge {
  id: string;
  fromNode: string;
  toNode: string;
  profileId: string;
}

/**
 * Profile definition for skeleton (portable)
 */
export interface SkeletonProfile {
  id: string;
  name: string;
  shape: 'round' | 'square' | 'polygon';
  form: 'tube' | 'solid';
  outerDiameter: number;
  wallThickness?: number;
  sides?: number;
}

/**
 * Universal skeleton data - the core portable layer.
 * Any application can read this to get basic geometry.
 */
export interface SkeletonData {
  /** Schema version for skeleton format */
  schemaVersion: '1.0';

  /** Units of measurement */
  units: SkeletonUnits;

  /** Nodes (vertices of the frame) */
  nodes: Record<string, SkeletonNode>;

  /** Edges (connections between nodes) */
  edges: Record<string, SkeletonEdge>;

  /** Custom profiles defined in this project */
  customProfiles: Record<string, SkeletonProfile>;

  /** Default profile ID for new edges */
  defaultProfileId?: string;
}

// ============================================
// Extension Layer (App-Specific)
// ============================================

/**
 * Base interface for all extensions
 */
export interface ExtensionBase {
  /** Extension type identifier */
  extensionType: string;

  /** Schema version for this extension */
  schemaVersion: string;
}

/**
 * Connector configuration (NodePrint-specific)
 */
export interface NPrintConnectorConfig {
  coreConfig: CoreConfig;
  tolerance: number;
  wallThickness: number;
  insertionDepth: number;
  gripLength: number;
  neckLength: number;
  chamferEntry: number;
  chamferTransition: number;
  transitionType: 'sharp' | 'chamfer' | 'fillet';
  clusterThreshold: number;
  enableClustering: boolean;
}

/**
 * Construction geometry (NodePrint-specific)
 */
export interface NPrintConstruction {
  lines: Record<string, ConstructionLine>;
  referencePoints: Record<string, ReferencePoint>;
}

/**
 * NodePrint extension data - app-specific features
 */
export interface NodePrintExtension extends ExtensionBase {
  extensionType: 'nodeprint';
  schemaVersion: '1.0';

  /** Global connector configuration */
  connectorConfig: NPrintConnectorConfig;

  /** Generated connectors */
  connectors: Record<string, Connector>;

  /** Arc/curved edges (deprecated, kept for compatibility) */
  arcEdges: Record<string, ArcEdge>;

  /** Surface panels */
  panels: Record<string, Panel>;

  /** Geometric constraints */
  constraints: Record<string, Constraint>;

  /** Construction geometry */
  construction: NPrintConstruction;
}

/**
 * Extension manifest entry
 */
export interface ExtensionManifest {
  /** Extension type identifier */
  type: string;

  /** Path to extension data within ZIP */
  path: string;

  /** Schema version */
  schemaVersion: string;

  /** Human-readable name */
  name?: string;

  /** Extension description */
  description?: string;
}

// ============================================
// Project Metadata
// ============================================

/**
 * Project metadata stored in manifest
 */
export interface NPrintMeta {
  /** Unique project identifier (UUID) */
  id: string;

  /** Project name */
  name: string;

  /** Project description */
  description?: string;

  /** Author information */
  author?: string;

  /** Creation timestamp (ISO 8601) */
  createdAt: string;

  /** Last modification timestamp (ISO 8601) */
  modifiedAt: string;

  /** Application that created this file */
  createdBy: string;

  /** Application version */
  appVersion: string;

  /** Tags for categorization */
  tags?: string[];

  /** Statistics for quick preview */
  stats: {
    nodeCount: number;
    edgeCount: number;
    connectorCount: number;
  };
}

// ============================================
// OPC Standard Files
// ============================================

/**
 * Content type mapping for OPC [Content_Types].xml
 */
export interface OPCContentType {
  extension?: string;
  partName?: string;
  contentType: string;
}

/**
 * Relationship for OPC _rels/.rels
 */
export interface OPCRelationship {
  id: string;
  type: string;
  target: string;
}

// ============================================
// Full Container
// ============================================

/**
 * Complete NPrint container structure
 */
export interface NPrintContainer {
  /** Format version */
  formatVersion: '1.0';

  /** Project metadata */
  meta: NPrintMeta;

  /** Universal skeleton data */
  skeleton: SkeletonData;

  /** Registered extensions */
  extensions: Record<string, ExtensionManifest>;
}

/**
 * Loaded NPrint file with extension data
 */
export interface LoadedNPrintFile {
  /** Container manifest */
  container: NPrintContainer;

  /** NodePrint extension data (if present) */
  nodeprintExtension?: NodePrintExtension;

  /** Raw extension data by type */
  extensionData: Record<string, unknown>;

  /** Thumbnail image (data URL) */
  thumbnail?: string;
}

// ============================================
// Validation
// ============================================

/**
 * Validation result
 */
export interface NPrintValidationResult {
  valid: boolean;
  errors: NPrintValidationError[];
  warnings: NPrintValidationWarning[];
}

export interface NPrintValidationError {
  code: string;
  message: string;
  path?: string;
}

export interface NPrintValidationWarning {
  code: string;
  message: string;
  path?: string;
}

// ============================================
// Export Options
// ============================================

/**
 * Options for exporting to NPrint format
 */
export interface NPrintExportOptions {
  /** Include thumbnail image */
  includeThumbnail?: boolean;

  /** Compression level (0-9, default 6) */
  compressionLevel?: number;

  /** Include NodePrint extension */
  includeNodePrintExtension?: boolean;

  /** Export only skeleton (no extensions) */
  skeletonOnly?: boolean;
}

/**
 * Options for importing NPrint files
 */
export interface NPrintImportOptions {
  /** Import only skeleton, ignore extensions */
  skeletonOnly?: boolean;

  /** Merge with existing project instead of replace */
  merge?: boolean;

  /** Offset for merged nodes */
  mergeOffset?: Vector3;
}

// ============================================
// Type Guards
// ============================================

export function isNodePrintExtension(ext: ExtensionBase): ext is NodePrintExtension {
  return ext.extensionType === 'nodeprint';
}

export function isSkeletonNode(node: unknown): node is SkeletonNode {
  return (
    typeof node === 'object' &&
    node !== null &&
    'id' in node &&
    'position' in node &&
    Array.isArray((node as SkeletonNode).position) &&
    (node as SkeletonNode).position.length === 3
  );
}

export function isSkeletonEdge(edge: unknown): edge is SkeletonEdge {
  return (
    typeof edge === 'object' &&
    edge !== null &&
    'id' in edge &&
    'fromNode' in edge &&
    'toNode' in edge &&
    'profileId' in edge
  );
}

// ============================================
// Default Values
// ============================================

export const DEFAULT_CONNECTOR_CONFIG: NPrintConnectorConfig = {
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
};

export const DEFAULT_SKELETON_DATA: SkeletonData = {
  schemaVersion: '1.0',
  units: 'mm',
  nodes: {},
  edges: {},
  customProfiles: {},
};

export const DEFAULT_NODEPRINT_EXTENSION: NodePrintExtension = {
  extensionType: 'nodeprint',
  schemaVersion: '1.0',
  connectorConfig: DEFAULT_CONNECTOR_CONFIG,
  connectors: {},
  arcEdges: {},
  panels: {},
  constraints: {},
  construction: {
    lines: {},
    referencePoints: {},
  },
};

/**
 * Project Types
 *
 * Types for project storage and management.
 * Two-state model: Current (working) and Backup (checkpoint).
 */

import type { Node, Edge, ArcEdge, Panel, CustomProfile } from './entities';
import type { CoreConfig } from './connectors';
import type { Constraint } from './constraints';
import type { Vector3 } from './geometry';

// ============================================
// Construction Geometry
// ============================================

/**
 * Construction line for reference.
 */
export interface ConstructionLine {
  id: string;
  type: 'infinite' | 'ray' | 'segment';
  start: Vector3;
  end?: Vector3;
  direction?: Vector3;
  color?: string;
  label?: string;
}

/**
 * Reference point for construction.
 */
export interface ReferencePoint {
  id: string;
  position: Vector3;
  label?: string;
  color?: string;
}

// ============================================
// Connector Configuration
// ============================================

/**
 * Global connector settings for the project.
 */
export interface ConnectorConfig {
  coreConfig: CoreConfig;
  /** Clearance between rod and connector */
  tolerance: number;
  /** Wall thickness of ports */
  wallThickness: number;
  /** How deep rods insert */
  insertionDepth: number;
  /** Length of grip section */
  gripLength: number;
  /** Length of neck section */
  neckLength: number;
  /** Entry chamfer */
  chamferEntry: number;
  /** Transition chamfer */
  chamferTransition: number;
  /** Transition type */
  transitionType: 'sharp' | 'chamfer' | 'fillet';
  /** Distance threshold for clustering nodes */
  clusterThreshold: number;
  /** Enable automatic clustering */
  enableClustering: boolean;
}

/**
 * Default connector configuration.
 */
export const DEFAULT_CONNECTOR_CONFIG: ConnectorConfig = {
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

// ============================================
// Project Metadata
// ============================================

/**
 * Storage type for projects.
 */
export type StorageType = 'local' | 'cloud';

/**
 * Project metadata (stored in projects list).
 */
export interface ProjectMetadata {
  /** Unique project identifier (UUID) */
  id: string;
  /** Short ID for share links (8 chars) */
  shareId: string;
  /** Project name */
  name: string;
  /** Creation timestamp */
  createdAt: number;
  /** Last modification timestamp */
  modifiedAt: number;
  /** Backup creation timestamp (null = no backup) */
  backupAt: number | null;
  /** Number of nodes */
  nodeCount: number;
  /** Number of edges */
  edgeCount: number;
  /** Thumbnail as data URL */
  thumbnailDataUrl?: string;
  /** Storage location */
  storageType: StorageType;
}

// ============================================
// Project Data
// ============================================

/**
 * Full project data.
 */
export interface ProjectData {
  /** Project ID (matches metadata) */
  id: string;
  /** Project name */
  name: string;
  /** Schema version for migrations */
  version: string;

  // Graph structure
  nodes: Record<string, Node>;
  edges: Record<string, Edge>;
  /** @deprecated Use Connector with type: 'arc' */
  arcEdges: Record<string, ArcEdge>;
  panels: Record<string, Panel>;
  constraints: Record<string, Constraint>;

  // Construction geometry
  constructionLines: Record<string, ConstructionLine>;
  referencePoints: Record<string, ReferencePoint>;

  // Settings
  connectorConfig: ConnectorConfig;
  customProfiles: Record<string, CustomProfile>;
}

/**
 * Current schema version.
 */
export const PROJECT_VERSION = '2.0';

// ============================================
// Storage Keys
// ============================================

/**
 * LocalStorage key patterns.
 */
export const STORAGE_KEYS = {
  /** List of all projects metadata */
  PROJECTS_LIST: 'nodeprint-projects-list',
  /** Current (working) state of a project */
  projectCurrent: (id: string) => `nodeprint-project-${id}-current`,
  /** Backup (checkpoint) state of a project */
  projectBackup: (id: string) => `nodeprint-project-${id}-backup`,
  /** Currently active project ID */
  ACTIVE_PROJECT: 'nodeprint-active-project',
  /** Share ID to project ID mapping */
  SHARE_MAP: 'nodeprint-share-map',
  /** Legacy key (for migration) */
  LEGACY_PROJECT: 'nodeprint-project',
} as const;

// ============================================
// Helper Types
// ============================================

/**
 * Share ID to Project ID mapping.
 */
export type ShareMap = Record<string, string>;

/**
 * Result of project operations.
 */
export interface ProjectOperationResult {
  success: boolean;
  error?: string;
}

/**
 * Project with both metadata and data.
 */
export interface FullProject {
  metadata: ProjectMetadata;
  current: ProjectData;
  backup: ProjectData | null;
}

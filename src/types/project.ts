/**
 * Project Storage Types
 *
 * Types for multi-project management with two-state model:
 * - Current (working) - auto-persisted, always latest
 * - Backup (checkpoint) - created explicitly via Save button
 */

import type {
  Node,
  Edge,
  ArcEdge,
  Panel,
  Constraint,
  CustomProfile,
  CoreConfig,
} from './index';
import type { ConstructionLine, ReferencePoint } from './construction';

// ============================================
// Project Metadata (stored in projects list)
// ============================================

export interface ProjectMetadata {
  /** Unique project identifier (UUID) */
  id: string;

  /** Short ID for share links (8 chars) */
  shareId: string;

  /** Project name */
  name: string;

  /** Creation timestamp */
  createdAt: number;

  /** Last modification timestamp (of current state) */
  modifiedAt: number;

  /** When backup was created (null = no backup) */
  backupAt: number | null;

  /** Number of nodes in the project */
  nodeCount: number;

  /** Number of edges in the project */
  edgeCount: number;

  /** Base64 thumbnail for project list */
  thumbnailDataUrl?: string;

  /** Storage location */
  storageType: 'local' | 'cloud';
}

// ============================================
// Project Data (full project state)
// ============================================

export interface ConnectorConfig {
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

export interface ProjectData {
  /** Project ID (matches metadata) */
  id: string;

  /** Project name */
  name: string;

  /** Schema version for migrations */
  version: string;

  /** Graph structure */
  nodes: Record<string, Node>;
  edges: Record<string, Edge>;
  arcEdges: Record<string, ArcEdge>;
  panels: Record<string, Panel>;
  constraints: Record<string, Constraint>;

  /** Construction geometry */
  constructionLines: Record<string, ConstructionLine>;
  referencePoints: Record<string, ReferencePoint>;

  /** Settings */
  connectorConfig: ConnectorConfig;
  customProfiles: Record<string, CustomProfile>;
}

// ============================================
// Storage Keys
// ============================================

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
// Current Schema Version
// ============================================

export const PROJECT_VERSION = '2.0';

// ============================================
// Helper Types
// ============================================

/** Share ID to Project ID mapping */
export type ShareMap = Record<string, string>;

/** Result of project operations */
export interface ProjectOperationResult {
  success: boolean;
  error?: string;
}

/** Project with both metadata and data */
export interface FullProject {
  metadata: ProjectMetadata;
  current: ProjectData;
  backup: ProjectData | null;
}

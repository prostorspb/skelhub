/**
 * Project Store - Initial State
 *
 * Default values for project state.
 */

import type { ProjectState, FrameType } from './types';
import { DEFAULT_SKELETON_CONFIG } from '../../types';

export const initialState: ProjectState = {
  // Project metadata
  projectId: null,
  branchId: null,
  snapshotId: null,
  name: 'Untitled Project',

  // Multi-project support
  currentProjectId: null,

  // Graph data
  nodes: {},
  edges: {},
  arcEdges: {},
  connectors: {},
  panels: {},
  constraints: {},
  reinforcements: {},

  // Construction geometry
  constructionLines: {},
  referencePoints: {},

  // Profiles
  profiles: {},
  profilesLoaded: false,
  customProfiles: {},

  // Connector settings
  connectorConfig: {
    coreConfig: {
      type: 'sphere',
      size: 0, // 0 = auto-size based on largest port
    },
    tolerance: 0.2,        // Global clearance (always applied)
    wallThickness: 0,      // 0 = auto from profile (1/5 diameter, min 1mm)
    insertionDepth: 0,     // 0 = auto from profile
    gripLength: 0,         // 0 = auto from profile (= insertionDepth)
    neckLength: 0,         // Distance from core to grip
    chamferEntry: 0,       // 0 = auto from profile (1mm default)
    chamferTransition: 0,  // 0 = auto (45° chamfer, 0.5mm)
    transitionType: 'chamfer',
    clusterThreshold: 50,  // Nodes within 50mm form super-connectors
    enableClustering: true,
  },

  // Dual skeleton system
  frameType: 'free' as FrameType,
  skeletonConfig: DEFAULT_SKELETON_CONFIG,
  isGeneratingSkeleton: false,

  // UI state
  isGeneratingConnectors: false,
  isExporting: false,
  lastError: null,
};

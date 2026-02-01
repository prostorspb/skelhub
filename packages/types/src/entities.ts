/**
 * Core Entities
 *
 * Node, Edge, Panel, and Profile types that form the graph structure.
 */

import type { Vector3 } from './geometry';

// ============================================
// Frame Layer System
// ============================================

/**
 * Layer defines where an element belongs in the dual skeleton system:
 * - skeleton: Internal load-bearing structure (spine, main supports)
 * - bridge: Connections between skeleton and shell (ribs, struts)
 * - shell: External surface/form-defining structure
 */
export type FrameLayer = 'skeleton' | 'bridge' | 'shell';

/**
 * Frame type defines the structural approach:
 * - exoskeleton: Only external frame (current default behavior)
 * - endoskeleton: Only internal skeleton
 * - hybrid: Both skeleton and shell with bridges
 */
export type FrameType = 'exoskeleton' | 'endoskeleton' | 'hybrid';

// ============================================
// Node
// ============================================

/**
 * Node represents a point in 3D space where edges meet.
 *
 * @example
 * const node: Node = {
 *   id: 'n1',
 *   position: [100, 0, 50],
 *   layer: 'skeleton'
 * };
 */
export interface Node {
  /** Unique identifier */
  id: string;
  /** Position in 3D space [x, y, z] in mm */
  position: Vector3;
  /** Associated connector ID (if any) */
  connectorId?: string;
  /** Layer in dual skeleton system (default: 'shell') */
  layer?: FrameLayer;
}

// ============================================
// Edge
// ============================================

/**
 * Edge type discriminator.
 */
export type EdgeType = 'straight' | 'arc';

/**
 * Edge represents a rod connecting two nodes.
 *
 * @example
 * const edge: Edge = {
 *   id: 'e1',
 *   fromNode: 'n1',
 *   toNode: 'n2',
 *   profileId: 'skewer_4'
 * };
 */
export interface Edge {
  /** Unique identifier */
  id: string;
  /** Source node ID */
  fromNode: string;
  /** Target node ID */
  toNode: string;
  /** Rod profile ID */
  profileId: string;
  /** Edge type (default: 'straight') */
  type?: EdgeType;
  /** Layer in dual skeleton system (default: 'shell') */
  layer?: FrameLayer;
}

/**
 * Arc curve types for ArcEdge.
 */
export type ArcCurveType = 'fillet' | 'bezier' | 'spline';

/**
 * Arc edge for curved connections.
 * @deprecated Use Connector with type: 'arc' instead.
 */
export interface ArcEdge {
  id: string;
  type: 'arc';
  fromNode: string;
  toNode: string;
  originalNodeId: string;
  radius: number;
  controlPoint?: Vector3;
  curveType: ArcCurveType;
  printDiameter: number;
  adjacentEdgeIds: [string, string];
}

// ============================================
// Panel
// ============================================

/**
 * Panel material type.
 */
export interface PanelMaterial {
  type: 'printed' | 'laser_cut' | 'sheet';
  thickness: number;
  color: string;
}

/**
 * Panel defined by a loop of nodes.
 */
export interface Panel {
  id: string;
  /** Ordered node IDs forming a closed loop */
  nodeIds: string[];
  thickness: number;
  offset: number;
  material: PanelMaterial;
}

// ============================================
// Rod Profiles
// ============================================

/**
 * Profile shape.
 */
export type ProfileShape = 'round' | 'square' | 'polygon';

/**
 * Profile form (solid or hollow).
 */
export type ProfileForm = 'tube' | 'solid';

/**
 * Profile material category.
 */
export type ProfileCategory = 'wood' | 'plastic' | 'metal' | 'carbon' | 'custom' | 'other';

/**
 * Port defaults for connector generation.
 * Defines how connectors should grip this profile.
 */
export interface PortDefaults {
  /** sleeve for solid rods, peg for tubes */
  type: 'sleeve' | 'peg';
  /** Wall thickness of the port */
  wallThickness: number;
  /** How deep the rod inserts */
  insertionDepth: number;
  /** Length of grip section */
  gripLength: number;
  /** Clearance for fit */
  clearance: number;
  /** Entry chamfer */
  chamferEntry: number;
}

/**
 * Printability info from knowledge base.
 * @deprecated Use portDefaults instead.
 */
export interface PrintabilityInfo {
  connectorType?: 'external_sleeve' | 'internal_peg' | 'slot';
  minConnectorCoreMm?: number;
  recommendedClearanceMm?: number;
  insertionDepthMm?: number;
  wallThicknessMm?: number;
  notes?: string;
}

/**
 * Rod profile definition.
 *
 * @example
 * const profile: RodProfile = {
 *   id: 'skewer_4',
 *   name: 'Wooden Skewer',
 *   shape: 'round',
 *   form: 'solid',
 *   outer_diameter: 4
 * };
 */
export interface RodProfile {
  /** Unique identifier */
  id: string;
  /** Display name */
  name: string;
  /** Russian name (optional) */
  name_ru?: string;

  // Geometry
  shape: ProfileShape;
  form: ProfileForm;
  /** Outer diameter in mm */
  outer_diameter: number;
  /** Wall thickness for tubes */
  wall_thickness?: number;
  /** Number of sides for polygon */
  sides?: number;

  // Material
  material_type?: ProfileCategory;
  color?: string;

  // Manufacturing
  max_stock_length?: number;
  typical_stock_lengths?: number[];

  // Connection defaults
  default_insertion_depth?: number;
  default_connection_type?: 'sleeve' | 'peg';

  // Port configuration
  portDefaults?: PortDefaults;

  /** @deprecated Use portDefaults */
  printability?: PrintabilityInfo;
}

/**
 * User-created custom profile.
 */
export interface CustomProfile extends RodProfile {
  isCustom: true;
  createdAt: number;
}

// ============================================
// Popular Profiles
// ============================================

/**
 * IDs of most commonly used profiles.
 */
export const POPULAR_PROFILE_IDS = [
  'straw_6',        // Cocktail straws
  'skewer_4',       // Wooden skewers
  'pencil_hex_7',   // Hex pencils
  'dowel_10',       // Wooden dowels
  'carbon_6',       // Carbon rods
] as const;

export type PopularProfileId = typeof POPULAR_PROFILE_IDS[number];

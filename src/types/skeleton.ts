/**
 * Skeleton and Pose Types for Human Skeleton Project
 *
 * This module defines types for:
 * - Joint types and their movement capabilities
 * - Joint metadata for anatomically accurate constraints
 * - Pose definitions for storing joint configurations
 * - Kinematic chain definitions for IK solving
 */

// ============================================
// SECTION: Joint Types
// ============================================

/**
 * Anatomical joint types based on synovial joint classification
 */
export type JointType =
  | 'ball_socket'  // 3 DOF - shoulder, hip
  | 'hinge'        // 1 DOF - elbow, knee, ankle
  | 'pivot'        // 1 DOF rotation - C1-C2, radioulnar
  | 'condyloid'    // 2 DOF - wrist, MCP, atlantooccipital
  | 'saddle'       // 2 DOF - thumb CMC, sternoclavicular
  | 'planar'       // 3 DOF limited - intervertebral, SI
  | 'fixed';       // 0 DOF - skull sutures, sacrococcygeal

/**
 * Movement axis definitions
 */
export type Axis = 'x' | 'y' | 'z';

/**
 * Common movement types for joints
 */
export type MovementType =
  // Sagittal plane (x-axis)
  | 'flexion'
  | 'extension'
  | 'dorsiflexion'
  | 'plantarflexion'
  // Frontal plane (z-axis)
  | 'abduction'
  | 'adduction'
  | 'lateral_flexion'
  | 'radial_deviation'
  | 'ulnar_deviation'
  | 'inversion'
  | 'eversion'
  // Transverse plane (y-axis)
  | 'internal_rotation'
  | 'external_rotation'
  | 'rotation'
  | 'pronation'
  | 'supination'
  // Special
  | 'depression'
  | 'elevation'
  | 'protraction'
  | 'retraction'
  | 'protrusion'
  | 'lateral_deviation'
  | 'nutation'
  | 'counternutation';

// ============================================
// SECTION: Joint Metadata
// ============================================

/**
 * Range of motion limits for a movement [min, max] in degrees
 */
export type AngleLimits = [number, number];

/**
 * Complete joint metadata for anatomically accurate movements
 */
export interface JointMetadata {
  /** Type of synovial joint */
  type: JointType;

  /** Human-readable anatomical name */
  anatomicalName: string;

  /** Movement axes configuration */
  axes: {
    primary?: Axis;
    secondary?: Axis;
  };

  /** Range of motion limits for each movement type */
  limits: Record<string, AngleLimits>;

  /** Current angle values for each movement type */
  currentAngles: Record<string, number>;
}

/**
 * Joint definition from joints.json
 */
export interface JointDefinition {
  type: JointType;
  anatomicalName: string;
  location: string;
  axes: {
    primary?: Axis;
    secondary?: Axis;
  };
  limits: Record<string, AngleLimits>;
  defaultAngles: Record<string, number>;
}

// ============================================
// SECTION: Pose Types
// ============================================

/**
 * A saved pose configuration
 */
export interface Pose {
  /** Unique identifier */
  id: string;

  /** Human-readable name */
  name: string;

  /** Description of the pose */
  description?: string;

  /** Whether this is the default pose */
  isDefault?: boolean;

  /** Joint angles indexed by joint alias */
  joints: Record<string, Record<string, number>>;
}

/**
 * Update for a single joint angle
 */
export interface JointUpdate {
  /** Joint address (alias or full path) */
  address: string;

  /** Movement type (e.g., 'flexion', 'abduction') */
  angle: string;

  /** New angle value in degrees */
  value: number;
}

/**
 * Current state of a joint
 */
export interface JointState {
  /** Full address of the joint */
  address: string;

  /** Joint metadata */
  metadata: JointMetadata;

  /** Whether the joint is within its limits */
  isValid: boolean;

  /** Warnings about current position */
  warnings?: string[];
}

// ============================================
// SECTION: Kinematic Chains
// ============================================

/**
 * Kinematic chain for IK solving
 */
export interface KinematicChain {
  /** Chain identifier */
  id: string;

  /** Human-readable description */
  description: string;

  /** Ordered list of joint IDs from root to end effector */
  joints: string[];
}

/**
 * Result of applying a pose or joint change
 */
export interface PoseResult {
  /** Whether the operation succeeded */
  success: boolean;

  /** Error message if failed */
  error?: string;

  /** Warnings about the new pose */
  warnings?: string[];

  /** Joints that were modified */
  modifiedJoints?: string[];

  /** New positions of affected nodes */
  nodePositions?: Record<string, [number, number, number]>;
}

// ============================================
// SECTION: Skeleton Manifest Types
// ============================================

/**
 * Skeleton-specific manifest configuration
 */
export interface SkeletonManifest {
  /** Total bone count */
  totalBones: number;

  /** Total joint count */
  totalJoints: number;

  /** Root node address */
  rootNode: string;

  /** Unit of measurement (default: mm) */
  unit: string;

  /** Scale factor */
  scale: number;
}

/**
 * Pose configuration in manifest
 */
export interface PoseConfig {
  /** Default pose ID */
  defaultPose: string;

  /** Available pose IDs */
  availablePoses: string[];

  /** Joint alias mappings (shorthand -> full address) */
  jointAliases: Record<string, string>;
}

/**
 * Profile definition for bone rendering
 */
export interface BoneProfile {
  /** Human-readable name */
  name: string;

  /** Cross-section shape */
  shape: 'round' | 'square';

  /** Form (solid or tube) */
  form: 'solid' | 'tube';

  /** Outer diameter in mm */
  outer_diameter: number;

  /** Wall thickness for tubes */
  wall_thickness?: number;
}

// ============================================
// SECTION: Component Types
// ============================================

/**
 * Edge with joint metadata (from component JSON)
 */
export interface SkeletonEdge {
  id: string;
  fromNode: string;
  toNode: string;
  profileId: string;
  bone?: string;
  joint?: JointMetadata;
}

/**
 * Node with optional label (from component JSON)
 */
export interface SkeletonNode {
  id: string;
  position: [number, number, number];
  label?: string;
}

/**
 * Port definition for component connections
 */
export interface ComponentPort {
  node: string;
  direction: [number, number, number];
  label?: string;
  joint?: string;
}

/**
 * Skeleton component (bone group)
 */
export interface SkeletonComponent {
  id: string;
  name: string;
  description: string;
  boneCount: number;
  side?: 'left' | 'right';
  nodes: Record<string, SkeletonNode>;
  edges: Record<string, SkeletonEdge>;
  ports: Record<string, ComponentPort>;
}

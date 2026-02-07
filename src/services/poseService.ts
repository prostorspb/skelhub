/**
 * Pose Service for Human Skeleton
 *
 * Manages pose reading, modification, and application for the poseable skeleton project.
 * Handles joint angle updates, pose application, and constraint validation.
 */

import * as THREE from 'three';
import type {
  Pose,
  JointState,
  JointUpdate,
  JointMetadata,
  PoseResult,
  JointDefinition,
  KinematicChain,
} from '../types/skeleton';

// ============================================
// SECTION: Types
// ============================================

interface SkeletonData {
  nodes: Record<string, { position: [number, number, number] }>;
  edges: Record<string, { fromNode: string; toNode: string; joint?: JointMetadata }>;
  jointAliases: Record<string, string>;
  poses: Record<string, Pose>;
  jointDefinitions: Record<string, JointDefinition>;
  kinematicChains: Record<string, KinematicChain>;
}

interface PoseServiceState {
  currentPose: Pose | null;
  skeletonData: SkeletonData | null;
  isLoaded: boolean;
}

// ============================================
// SECTION: State
// ============================================

const state: PoseServiceState = {
  currentPose: null,
  skeletonData: null,
  isLoaded: false,
};

// ============================================
// SECTION: Initialization
// ============================================

/**
 * Initialize the pose service with skeleton data
 */
export function initializePoseService(data: SkeletonData): void {
  state.skeletonData = data;
  state.isLoaded = true;

  // Apply default pose if available
  const defaultPoseId = Object.keys(data.poses).find(
    (id) => data.poses[id].isDefault
  );
  if (defaultPoseId) {
    applyPose(defaultPoseId);
  }
}

/**
 * Check if the pose service is initialized
 */
export function isPoseServiceReady(): boolean {
  return state.isLoaded && state.skeletonData !== null;
}

// ============================================
// SECTION: Pose Reading
// ============================================

/**
 * Get the current pose
 */
export function getCurrentPose(): Pose | null {
  return state.currentPose;
}

/**
 * Get the state of a specific joint
 */
export function getJointState(address: string): JointState | null {
  if (!state.skeletonData) return null;

  // Resolve alias to full address
  const fullAddress = resolveJointAddress(address);
  if (!fullAddress) return null;

  // Find the joint in edges
  const joint = findJointByAddress(fullAddress);
  if (!joint) return null;

  // Validate current angles
  const warnings: string[] = [];
  const isValid = validateJointAngles(joint.metadata, warnings);

  return {
    address: fullAddress,
    metadata: joint.metadata,
    isValid,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}

/**
 * Get a text description of the current pose
 */
export function getPoseDescription(): string {
  if (!state.currentPose) {
    return 'No pose loaded';
  }

  const pose = state.currentPose;
  const lines: string[] = [
    `Current Pose: ${pose.name}`,
    pose.description || '',
    '',
    'Joint Angles:',
  ];

  for (const [jointAlias, angles] of Object.entries(pose.joints)) {
    const angleStr = Object.entries(angles)
      .map(([name, value]) => `${name}: ${value}°`)
      .join(', ');
    lines.push(`  ${jointAlias}: ${angleStr}`);
  }

  return lines.join('\n');
}

/**
 * Get available poses
 */
export function getAvailablePoses(): string[] {
  if (!state.skeletonData) return [];
  return Object.keys(state.skeletonData.poses);
}

// ============================================
// SECTION: Pose Modification
// ============================================

/**
 * Set a single joint angle
 */
export function setJointAngle(
  address: string,
  angle: string,
  value: number
): PoseResult {
  return setJointAngles([{ address, angle, value }]);
}

/**
 * Set multiple joint angles at once
 */
export function setJointAngles(updates: JointUpdate[]): PoseResult {
  if (!state.skeletonData) {
    return { success: false, error: 'Pose service not initialized' };
  }

  const warnings: string[] = [];
  const modifiedJoints: string[] = [];

  // Ensure we have a current pose to modify
  if (!state.currentPose) {
    state.currentPose = createEmptyPose();
  }

  for (const update of updates) {
    // Resolve alias
    const fullAddress = resolveJointAddress(update.address);
    if (!fullAddress) {
      warnings.push(`Unknown joint: ${update.address}`);
      continue;
    }

    // Find joint definition
    const joint = findJointByAddress(fullAddress);
    if (!joint) {
      warnings.push(`Joint not found: ${fullAddress}`);
      continue;
    }

    // Validate angle name
    if (!(update.angle in joint.metadata.limits)) {
      warnings.push(
        `Invalid angle '${update.angle}' for joint ${update.address}. ` +
          `Valid angles: ${Object.keys(joint.metadata.limits).join(', ')}`
      );
      continue;
    }

    // Validate and clamp value
    const [min, max] = joint.metadata.limits[update.angle];
    let clampedValue = update.value;
    if (update.value < min) {
      clampedValue = min;
      warnings.push(
        `${update.address}.${update.angle}: ${update.value}° clamped to min ${min}°`
      );
    } else if (update.value > max) {
      clampedValue = max;
      warnings.push(
        `${update.address}.${update.angle}: ${update.value}° clamped to max ${max}°`
      );
    }

    // Update the pose
    const alias = getJointAlias(fullAddress) || fullAddress;
    if (!state.currentPose.joints[alias]) {
      state.currentPose.joints[alias] = {};
    }
    state.currentPose.joints[alias][update.angle] = clampedValue;

    // Update the joint metadata
    joint.metadata.currentAngles[update.angle] = clampedValue;

    modifiedJoints.push(alias);
  }

  // Recalculate node positions
  const nodePositions = recalculateNodePositions(modifiedJoints);

  return {
    success: true,
    warnings: warnings.length > 0 ? warnings : undefined,
    modifiedJoints,
    nodePositions,
  };
}

/**
 * Apply a named pose
 */
export function applyPose(poseName: string): PoseResult {
  if (!state.skeletonData) {
    return { success: false, error: 'Pose service not initialized' };
  }

  const pose = state.skeletonData.poses[poseName];
  if (!pose) {
    return {
      success: false,
      error: `Unknown pose: ${poseName}. Available: ${Object.keys(state.skeletonData.poses).join(', ')}`,
    };
  }

  // Convert pose to joint updates
  const updates: JointUpdate[] = [];
  for (const [jointAlias, angles] of Object.entries(pose.joints)) {
    for (const [angle, value] of Object.entries(angles)) {
      updates.push({ address: jointAlias, angle, value });
    }
  }

  // Apply all updates
  const result = setJointAngles(updates);

  // Update current pose reference
  state.currentPose = { ...pose };

  return result;
}

/**
 * Reset to default pose
 */
export function resetPose(): PoseResult {
  if (!state.skeletonData) {
    return { success: false, error: 'Pose service not initialized' };
  }

  const defaultPoseId = Object.keys(state.skeletonData.poses).find(
    (id) => state.skeletonData!.poses[id].isDefault
  );

  if (defaultPoseId) {
    return applyPose(defaultPoseId);
  }

  // If no default, apply neutral pose
  if (state.skeletonData.poses['neutral']) {
    return applyPose('neutral');
  }

  return { success: false, error: 'No default or neutral pose found' };
}

// ============================================
// SECTION: Helper Functions
// ============================================

/**
 * Resolve a joint alias to its full address
 */
function resolveJointAddress(address: string): string | null {
  if (!state.skeletonData) return null;

  // Check if it's already a full address
  if (address.includes('/')) {
    return address;
  }

  // Check aliases
  return state.skeletonData.jointAliases[address] || null;
}

/**
 * Get the alias for a full joint address
 */
function getJointAlias(fullAddress: string): string | null {
  if (!state.skeletonData) return null;

  for (const [alias, addr] of Object.entries(state.skeletonData.jointAliases)) {
    if (addr === fullAddress) {
      return alias;
    }
  }
  return null;
}

/**
 * Find a joint by its address
 */
function findJointByAddress(
  address: string
): { edgeId: string; metadata: JointMetadata } | null {
  if (!state.skeletonData) return null;

  // Search through edges for matching joint
  for (const [edgeId, edge] of Object.entries(state.skeletonData.edges)) {
    if (edge.joint) {
      // Check if edge path matches address
      if (edgeId.includes(address) || address.includes(edgeId)) {
        return { edgeId, metadata: edge.joint };
      }
    }
  }

  return null;
}

/**
 * Validate joint angles are within limits
 */
function validateJointAngles(
  metadata: JointMetadata,
  warnings: string[]
): boolean {
  let isValid = true;

  for (const [angle, value] of Object.entries(metadata.currentAngles)) {
    const limits = metadata.limits[angle];
    if (!limits) continue;

    const [min, max] = limits;
    if (value < min || value > max) {
      isValid = false;
      warnings.push(
        `${angle}: ${value}° is outside limits [${min}°, ${max}°]`
      );
    }
  }

  return isValid;
}

/**
 * Create an empty pose
 */
function createEmptyPose(): Pose {
  return {
    id: 'custom',
    name: 'Custom Pose',
    joints: {},
  };
}

/**
 * Recalculate node positions based on joint angles
 * Uses forward kinematics from the root node
 */
function recalculateNodePositions(
  _modifiedJoints: string[]
): Record<string, [number, number, number]> {
  const positions: Record<string, [number, number, number]> = {};

  if (!state.skeletonData) return positions;

  // For now, return current positions
  // Full FK implementation would traverse the kinematic chains
  for (const [nodeId, node] of Object.entries(state.skeletonData.nodes)) {
    positions[nodeId] = [...node.position] as [number, number, number];
  }

  // TODO: Implement forward kinematics
  // 1. Start from root (pelvis)
  // 2. For each kinematic chain, apply rotations in order
  // 3. Update child node positions based on parent transformations

  return positions;
}

// ============================================
// SECTION: Forward Kinematics (Placeholder)
// ============================================

/**
 * Apply rotation to a point around an axis
 */
export function rotatePoint(
  point: THREE.Vector3,
  origin: THREE.Vector3,
  axis: THREE.Vector3,
  angleDegrees: number
): THREE.Vector3 {
  const angleRadians = THREE.MathUtils.degToRad(angleDegrees);
  const quaternion = new THREE.Quaternion().setFromAxisAngle(
    axis.normalize(),
    angleRadians
  );

  const rotated = point.clone().sub(origin);
  rotated.applyQuaternion(quaternion);
  rotated.add(origin);

  return rotated;
}

/**
 * Get the rotation axis for a movement type
 */
export function getMovementAxis(movementType: string): THREE.Vector3 {
  const axes: Record<string, THREE.Vector3> = {
    // Sagittal plane (around X)
    flexion: new THREE.Vector3(1, 0, 0),
    extension: new THREE.Vector3(1, 0, 0),
    dorsiflexion: new THREE.Vector3(1, 0, 0),
    plantarflexion: new THREE.Vector3(1, 0, 0),

    // Frontal plane (around Z)
    abduction: new THREE.Vector3(0, 0, 1),
    adduction: new THREE.Vector3(0, 0, 1),
    lateral_flexion: new THREE.Vector3(0, 0, 1),
    radial_deviation: new THREE.Vector3(0, 0, 1),
    ulnar_deviation: new THREE.Vector3(0, 0, 1),
    inversion: new THREE.Vector3(0, 0, 1),
    eversion: new THREE.Vector3(0, 0, 1),

    // Transverse plane (around Y)
    rotation: new THREE.Vector3(0, 1, 0),
    internal_rotation: new THREE.Vector3(0, 1, 0),
    external_rotation: new THREE.Vector3(0, 1, 0),
    pronation: new THREE.Vector3(0, 1, 0),
    supination: new THREE.Vector3(0, 1, 0),
  };

  return axes[movementType] || new THREE.Vector3(1, 0, 0);
}

// ============================================
// SECTION: Export
// ============================================

export const poseService = {
  initialize: initializePoseService,
  isReady: isPoseServiceReady,
  getCurrentPose,
  getJointState,
  getPoseDescription,
  getAvailablePoses,
  setJointAngle,
  setJointAngles,
  applyPose,
  resetPose,
  rotatePoint,
  getMovementAxis,
};

export default poseService;

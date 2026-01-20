/**
 * Test Utility Types
 *
 * Shared types for testing utilities.
 */

import type * as THREE from 'three';

// ============================================
// Mesh Validation Types
// ============================================

export interface ManifoldResult {
  isManifold: boolean;
  nonManifoldEdges: Array<[number, number]>;
  error?: string;
}

export interface WatertightResult {
  isWatertight: boolean;
  openEdges: Array<[number, number]>;
  holeCount: number;
}

export interface SelfIntersectionResult {
  hasSelfIntersection: boolean;
  intersectionCount: number;
  intersectingTriangles: Array<{ i: number; j: number }>;
}

export interface WallThicknessResult {
  minThickness: number;
  maxThickness: number;
  averageThickness: number;
  thinAreas: Array<{
    position: THREE.Vector3;
    thickness: number;
  }>;
}

export interface VolumeResult {
  volume: number; // mm³
  surfaceArea: number; // mm²
  isValid: boolean;
}

// ============================================
// Collision Detection Types
// ============================================

export interface CollisionResult {
  hasCollision: boolean;
  minDistance: number;
  collisionPoints?: THREE.Vector3[];
  penetrationDepth?: number;
}

export interface ClearanceResult {
  min: number;
  max: number;
  average: number;
  distribution: Map<number, number>; // thickness -> count
}

// ============================================
// Range of Motion Types
// ============================================

export interface AxisRange {
  min: number; // degrees
  max: number; // degrees
  total: number;
}

export interface BallJointROM {
  axes: {
    x: AxisRange;
    y: AxisRange;
    z: AxisRange;
  };
  coneAngle: number;
  isSymmetric: boolean;
}

export interface HingeROM {
  minAngle: number;
  maxAngle: number;
  totalRange: number;
  hasStops: boolean;
}

// ============================================
// Geometry Snapshot Types
// ============================================

export interface GeometrySnapshot {
  vertexCount: number;
  triangleCount: number;
  boundingBox: {
    min: [number, number, number];
    max: [number, number, number];
    size: [number, number, number];
  };
  volume: number;
  surfaceArea: number;
  vertexHash: string;
  indexHash: string | null;
  timestamp: string;
}

export interface SnapshotComparison {
  matches: boolean;
  differences: string[];
  tolerance: number;
}

// ============================================
// Print Simulation Types
// ============================================

export interface PrintOrientation {
  upVector: [number, number, number];
  rotation: [number, number, number]; // Euler angles
  supportVolume: number;
  buildPlateContact: number; // mm²
}

export interface SupportAnalysis {
  totalVolume: number; // mm³
  internalSupports: boolean;
  overhangAngles: number[];
  maxOverhangAngle: number;
}

export interface SlicerResult {
  layerCount: number;
  estimatedTimeMinutes: number;
  materialUsageG: number;
  errors: string[];
  warnings: string[];
}

// ============================================
// Physical Test Types
// ============================================

export interface PhysicalTestCase {
  id: string;
  name: string;
  jointType: 'ball' | 'hinge';
  config: Record<string, unknown>;
  expectedResults: {
    assembles: boolean;
    rotationSmooth?: boolean;
    coneAngle?: number;
    retention?: 'none' | 'weak' | 'good' | 'strong';
    snapInSound?: boolean;
    disassembles?: boolean;
    stopsAtLimit?: boolean;
    noWobble?: boolean;
    bendsWithoutBreaking?: boolean;
    cycleCount?: number;
    returnsToNeutral?: boolean;
  };
  printSettings: {
    material: string;
    layerHeight: number;
    infill?: number;
  };
}

export interface PhysicalTestResult {
  testCaseId: string;
  printDate: string;
  printer: string;
  material: string;
  measurements: {
    ballDiameter?: number;
    socketInnerDiameter?: number;
    actualClearance?: number;
    pinDiameter?: number;
    holeDiameter?: number;
  };
  assemblySuccess: boolean;
  motionQuality: 'smooth' | 'rough' | 'stuck';
  rangeOfMotionAchieved: number;
  cyclesTested: number;
  failureMode?: string;
  photoUrls?: string[];
  videoUrl?: string;
  notes: string;
}

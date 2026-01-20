/**
 * Test Utilities Index
 *
 * Re-exports all testing utilities for convenient importing.
 */

// Validators
export { MeshValidator } from './mesh-validator';
export { CollisionDetector } from './collision-detector';

// Snapshots
export {
  createSnapshot,
  compareSnapshots,
  assertSnapshotMatch,
  assertGeometryBounds,
  measureDiameter,
  measureLength,
  measureInnerDiameter,
} from './geometry-snapshot';

// Types
export type {
  // Mesh validation
  ManifoldResult,
  WatertightResult,
  SelfIntersectionResult,
  WallThicknessResult,
  VolumeResult,

  // Collision detection
  CollisionResult,
  ClearanceResult,

  // Range of motion
  AxisRange,
  BallJointROM,
  HingeROM,

  // Snapshots
  GeometrySnapshot,
  SnapshotComparison,

  // Print simulation
  PrintOrientation,
  SupportAnalysis,
  SlicerResult,

  // Physical tests
  PhysicalTestCase,
  PhysicalTestResult,
} from './types';

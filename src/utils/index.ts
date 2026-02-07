/**
 * Utilities
 */

export {
  detectAxisSnap,
  getAxisLabel,
  getAxisColor,
  type SnapAxis,
  type AxisSnapResult,
} from './axisSnap';

// Unit System
export {
  type UnitSystem,
  mmToInches,
  inchesToMm,
  formatInchFraction,
  formatLength,
  formatDiameter,
  formatWallThickness,
  formatBOMLength,
  formatBOMDiameter,
  getUnitLabel,
  getDimensionPlaceholder,
  parseLength,
  isImperialProfile,
  profileMatchesUnitSystem,
  imperialFractionToMm,
  findClosestFraction,
  STANDARD_IMPERIAL_FRACTIONS,
} from './units';

// Test Bridge
export type {
  TestBridge,
  TestBridgeState,
  TestBridgeActions,
  TestBridgeViewport,
  TestBridgeWait,
  TestBridgeDebug,
  Click3DOptions,
  Drag3DOptions,
  RaycastResult,
  PerformanceMetrics,
} from './testBridge';

export {
  initTestBridge,
  destroyTestBridge,
  registerViewport,
  unregisterViewport,
} from './testBridge.impl';

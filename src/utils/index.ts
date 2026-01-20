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

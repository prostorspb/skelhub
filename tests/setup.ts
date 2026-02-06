/**
 * Vitest Setup File
 *
 * Global setup for all tests.
 */

import { vi, expect } from 'vitest';
import * as THREE from 'three';

// Mock sharp module (used by @xenova/transformers, not needed for unit tests)
vi.mock('sharp', () => ({
  default: vi.fn(),
}));

// Mock @xenova/transformers to avoid native dependencies
vi.mock('@xenova/transformers', () => ({
  pipeline: vi.fn(),
  env: { allowLocalModels: true },
}));

// Extend expect with custom matchers
expect.extend({
  /**
   * Check if a number is close to expected within tolerance
   */
  toBeCloseToValue(received: number, expected: number, tolerance = 0.01) {
    const pass = Math.abs(received - expected) <= tolerance;
    return {
      pass,
      message: () =>
        pass
          ? `Expected ${received} not to be close to ${expected} (±${tolerance})`
          : `Expected ${received} to be close to ${expected} (±${tolerance}), difference: ${Math.abs(received - expected)}`,
    };
  },

  /**
   * Check if a Vector3 equals expected within tolerance
   */
  toEqualVector3(
    received: THREE.Vector3 | [number, number, number],
    expected: THREE.Vector3 | [number, number, number],
    tolerance = 0.001
  ) {
    const r = Array.isArray(received) ? new THREE.Vector3(...received) : received;
    const e = Array.isArray(expected) ? new THREE.Vector3(...expected) : expected;

    const pass = r.distanceTo(e) <= tolerance;
    return {
      pass,
      message: () =>
        pass
          ? `Expected [${r.x}, ${r.y}, ${r.z}] not to equal [${e.x}, ${e.y}, ${e.z}]`
          : `Expected [${r.x}, ${r.y}, ${r.z}] to equal [${e.x}, ${e.y}, ${e.z}], distance: ${r.distanceTo(e)}`,
    };
  },
});

// Declare custom matchers for TypeScript
declare module 'vitest' {
  interface Assertion<T = unknown> {
    toBeCloseToValue(expected: number, tolerance?: number): T;
    toEqualVector3(expected: THREE.Vector3 | [number, number, number], tolerance?: number): T;
  }
  interface AsymmetricMatchersContaining {
    toBeCloseToValue(expected: number, tolerance?: number): unknown;
    toEqualVector3(expected: THREE.Vector3 | [number, number, number], tolerance?: number): unknown;
  }
}

// Global test utilities
globalThis.createTestGeometry = {
  sphere: (radius: number, segments = 32) => new THREE.SphereGeometry(radius, segments, segments),
  box: (width: number, height: number, depth: number) => new THREE.BoxGeometry(width, height, depth),
  cylinder: (radiusTop: number, radiusBottom: number, height: number, segments = 32) =>
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments),
};

declare global {
  var createTestGeometry: {
    sphere: (radius: number, segments?: number) => THREE.SphereGeometry;
    box: (width: number, height: number, depth: number) => THREE.BoxGeometry;
    cylinder: (radiusTop: number, radiusBottom: number, height: number, segments?: number) => THREE.CylinderGeometry;
  };
}

export {};

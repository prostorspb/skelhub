/**
 * Geometry Snapshot Tests
 *
 * Tests for geometry snapshot creation and comparison.
 */

import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  createSnapshot,
  compareSnapshots,
  assertSnapshotMatch,
  assertGeometryBounds,
  measureDiameter,
  measureLength,
} from '../utils';

describe('Geometry Snapshots', () => {
  describe('createSnapshot', () => {
    it('creates snapshot for sphere', () => {
      const geometry = new THREE.SphereGeometry(10, 32, 32);
      const snapshot = createSnapshot(geometry);

      expect(snapshot.vertexCount).toBeGreaterThan(0);
      expect(snapshot.triangleCount).toBeGreaterThan(0);
      expect(snapshot.volume).toBeGreaterThan(0);
      expect(snapshot.surfaceArea).toBeGreaterThan(0);
      expect(snapshot.vertexHash).toMatch(/^[0-9a-f]{8}$/);
      expect(snapshot.boundingBox.size[0]).toBeCloseTo(20, 0);
    });

    it('creates snapshot for box', () => {
      const geometry = new THREE.BoxGeometry(10, 20, 30);
      const snapshot = createSnapshot(geometry);

      expect(snapshot.boundingBox.size[0]).toBeCloseTo(10, 0);
      expect(snapshot.boundingBox.size[1]).toBeCloseTo(20, 0);
      expect(snapshot.boundingBox.size[2]).toBeCloseTo(30, 0);
      expect(snapshot.volume).toBeCloseTo(6000, 0);
    });

    it('includes index hash when geometry has indices', () => {
      const geometry = new THREE.BoxGeometry(10, 10, 10);
      const snapshot = createSnapshot(geometry);

      expect(snapshot.indexHash).not.toBeNull();
    });
  });

  describe('compareSnapshots', () => {
    it('identical geometries match', () => {
      const geometry1 = new THREE.SphereGeometry(10, 32, 32);
      const geometry2 = new THREE.SphereGeometry(10, 32, 32);

      const snapshot1 = createSnapshot(geometry1);
      const snapshot2 = createSnapshot(geometry2);

      const comparison = compareSnapshots(snapshot1, snapshot2);

      expect(comparison.matches).toBe(true);
      expect(comparison.differences).toHaveLength(0);
    });

    it('different sizes are detected', () => {
      const geometry1 = new THREE.SphereGeometry(10, 32, 32);
      const geometry2 = new THREE.SphereGeometry(15, 32, 32);

      const snapshot1 = createSnapshot(geometry1);
      const snapshot2 = createSnapshot(geometry2);

      const comparison = compareSnapshots(snapshot1, snapshot2);

      expect(comparison.matches).toBe(false);
      expect(comparison.differences.length).toBeGreaterThan(0);
    });

    it('different resolutions are detected', () => {
      const geometry1 = new THREE.SphereGeometry(10, 16, 16);
      const geometry2 = new THREE.SphereGeometry(10, 32, 32);

      const snapshot1 = createSnapshot(geometry1);
      const snapshot2 = createSnapshot(geometry2);

      const comparison = compareSnapshots(snapshot1, snapshot2);

      expect(comparison.matches).toBe(false);
      // Should detect vertex count or triangle count difference
      expect(comparison.differences.length).toBeGreaterThan(0);
    });

    it('respects tolerance for volume', () => {
      // Use same size spheres with same resolution
      const geometry1 = new THREE.SphereGeometry(10, 32, 32);
      const geometry2 = new THREE.SphereGeometry(10, 32, 32);

      const snapshot1 = createSnapshot(geometry1);
      const snapshot2 = createSnapshot(geometry2);

      // Same geometries with default tolerance should match
      const comparison = compareSnapshots(snapshot1, snapshot2, {
        tolerance: 0.01,
      });
      expect(comparison.matches).toBe(true);

      // Now test with different sizes
      const geometry3 = new THREE.SphereGeometry(15, 32, 32);
      const snapshot3 = createSnapshot(geometry3);

      // Different sizes with strict tolerance should not match
      const strictComparison = compareSnapshots(snapshot1, snapshot3, {
        tolerance: 0.01,
      });
      expect(strictComparison.matches).toBe(false);
      expect(strictComparison.differences.length).toBeGreaterThan(0);
    });
  });

  describe('assertSnapshotMatch', () => {
    it('passes for matching geometry', () => {
      const geometry = new THREE.BoxGeometry(10, 10, 10);
      const expected = createSnapshot(geometry);

      // Should not throw
      expect(() => assertSnapshotMatch(geometry, expected)).not.toThrow();
    });

    it('throws for mismatched geometry', () => {
      const geometry1 = new THREE.BoxGeometry(10, 10, 10);
      const geometry2 = new THREE.BoxGeometry(20, 20, 20);
      const expected = createSnapshot(geometry1);

      expect(() => assertSnapshotMatch(geometry2, expected)).toThrow(
        /snapshot mismatch/
      );
    });
  });

  describe('assertGeometryBounds', () => {
    it('passes when geometry is within bounds', () => {
      const geometry = new THREE.SphereGeometry(10, 32, 32);

      expect(() =>
        assertGeometryBounds(geometry, {
          minVertices: 100,
          maxVertices: 10000,
          minVolume: 1000,
          maxVolume: 10000,
        })
      ).not.toThrow();
    });

    it('fails when vertices exceed maximum', () => {
      const geometry = new THREE.SphereGeometry(10, 64, 64);

      expect(() =>
        assertGeometryBounds(geometry, {
          maxVertices: 100,
        })
      ).toThrow(/maxVertices/);
    });

    it('fails when volume is below minimum', () => {
      const geometry = new THREE.SphereGeometry(1, 16, 16);

      expect(() =>
        assertGeometryBounds(geometry, {
          minVolume: 1000,
        })
      ).toThrow(/minVolume/);
    });
  });

  describe('measureDiameter', () => {
    it('measures sphere diameter correctly', () => {
      const radius = 15;
      const geometry = new THREE.SphereGeometry(radius, 32, 32);

      expect(measureDiameter(geometry, 'x')).toBeCloseTo(radius * 2, 0);
      expect(measureDiameter(geometry, 'y')).toBeCloseTo(radius * 2, 0);
      expect(measureDiameter(geometry, 'z')).toBeCloseTo(radius * 2, 0);
    });

    it('measures cylinder diameter correctly', () => {
      const radius = 10;
      const height = 50;
      const geometry = new THREE.CylinderGeometry(radius, radius, height, 32);

      // Cylinder is along Y axis by default
      expect(measureDiameter(geometry, 'y')).toBeCloseTo(radius * 2, 0);
    });
  });

  describe('measureLength', () => {
    it('measures box dimensions correctly', () => {
      const geometry = new THREE.BoxGeometry(10, 20, 30);

      expect(measureLength(geometry, 'x')).toBeCloseTo(10, 0);
      expect(measureLength(geometry, 'y')).toBeCloseTo(20, 0);
      expect(measureLength(geometry, 'z')).toBeCloseTo(30, 0);
    });

    it('measures cylinder height correctly', () => {
      const height = 50;
      const geometry = new THREE.CylinderGeometry(5, 5, height, 32);

      expect(measureLength(geometry, 'y')).toBeCloseTo(height, 0);
    });
  });
});

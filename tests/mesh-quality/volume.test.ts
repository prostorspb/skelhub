/**
 * Volume Tests
 *
 * Tests for mesh volume calculations.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';
import { MeshValidator } from '../utils';

describe('MeshValidator: Volume', () => {
  let validator: MeshValidator;

  beforeEach(() => {
    validator = new MeshValidator();
  });

  describe('calculateVolume', () => {
    it('calculates sphere volume correctly', () => {
      const radius = 10;
      const geometry = new THREE.SphereGeometry(radius, 64, 64);
      const result = validator.calculateVolume(geometry);

      const expectedVolume = (4 / 3) * Math.PI * Math.pow(radius, 3);

      expect(result.isValid).toBe(true);
      // Allow 1% tolerance due to mesh approximation
      const tolerance = expectedVolume * 0.01;
      expect(Math.abs(result.volume - expectedVolume)).toBeLessThan(tolerance);
    });

    it('calculates box volume correctly', () => {
      const width = 10;
      const height = 20;
      const depth = 30;
      const geometry = new THREE.BoxGeometry(width, height, depth);
      const result = validator.calculateVolume(geometry);

      const expectedVolume = width * height * depth;

      expect(result.isValid).toBe(true);
      expect(result.volume).toBeCloseTo(expectedVolume, 0);
    });

    it('calculates cylinder volume correctly', () => {
      const radius = 5;
      const height = 20;
      const geometry = new THREE.CylinderGeometry(radius, radius, height, 64);
      const result = validator.calculateVolume(geometry);

      const expectedVolume = Math.PI * Math.pow(radius, 2) * height;

      expect(result.isValid).toBe(true);
      // Allow 1% tolerance
      expect(result.volume).toBeCloseTo(expectedVolume, -1);
    });

    it('calculates surface area for sphere', () => {
      const radius = 10;
      const geometry = new THREE.SphereGeometry(radius, 64, 64);
      const result = validator.calculateVolume(geometry);

      const expectedSurfaceArea = 4 * Math.PI * Math.pow(radius, 2);

      expect(result.surfaceArea).toBeCloseTo(expectedSurfaceArea, -1);
    });

    it('calculates surface area for box', () => {
      const width = 10;
      const height = 20;
      const depth = 30;
      const geometry = new THREE.BoxGeometry(width, height, depth);
      const result = validator.calculateVolume(geometry);

      const expectedSurfaceArea =
        2 * (width * height + height * depth + width * depth);

      expect(result.surfaceArea).toBeCloseTo(expectedSurfaceArea, 0);
    });
  });

  describe('getBoundingBox', () => {
    it('returns correct bounding box for sphere', () => {
      const radius = 10;
      const geometry = new THREE.SphereGeometry(radius, 32, 32);
      const box = validator.getBoundingBox(geometry);

      expect(box.size.x).toBeCloseTo(radius * 2, 0);
      expect(box.size.y).toBeCloseTo(radius * 2, 0);
      expect(box.size.z).toBeCloseTo(radius * 2, 0);

      expect(box.center.x).toBeCloseTo(0, 0);
      expect(box.center.y).toBeCloseTo(0, 0);
      expect(box.center.z).toBeCloseTo(0, 0);
    });

    it('returns correct bounding box for offset geometry', () => {
      const geometry = new THREE.BoxGeometry(10, 10, 10);
      geometry.translate(100, 50, 25);

      const box = validator.getBoundingBox(geometry);

      expect(box.center.x).toBeCloseTo(100, 0);
      expect(box.center.y).toBeCloseTo(50, 0);
      expect(box.center.z).toBeCloseTo(25, 0);
    });
  });
});

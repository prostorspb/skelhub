/**
 * Manifold Tests
 *
 * Tests for mesh manifold validation.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';
import { MeshValidator } from '../utils';

describe('MeshValidator: Manifold', () => {
  let validator: MeshValidator;

  beforeEach(() => {
    validator = new MeshValidator();
  });

  describe('checkManifold', () => {
    it('sphere is manifold', () => {
      const geometry = new THREE.SphereGeometry(10, 32, 32);
      const result = validator.checkManifold(geometry);

      expect(result.isManifold).toBe(true);
      expect(result.nonManifoldEdges).toHaveLength(0);
    });

    it('box is manifold', () => {
      const geometry = new THREE.BoxGeometry(10, 10, 10);
      const result = validator.checkManifold(geometry);

      expect(result.isManifold).toBe(true);
      expect(result.nonManifoldEdges).toHaveLength(0);
    });

    it('cylinder is manifold', () => {
      const geometry = new THREE.CylinderGeometry(5, 5, 10, 32);
      const result = validator.checkManifold(geometry);

      expect(result.isManifold).toBe(true);
      expect(result.nonManifoldEdges).toHaveLength(0);
    });

    it('torus is manifold', () => {
      const geometry = new THREE.TorusGeometry(10, 3, 16, 100);
      const result = validator.checkManifold(geometry);

      expect(result.isManifold).toBe(true);
      expect(result.nonManifoldEdges).toHaveLength(0);
    });

    it('detects non-manifold edges in broken geometry', () => {
      // Create a geometry with a dangling triangle
      const geometry = new THREE.BufferGeometry();
      const vertices = new Float32Array([
        // Base quad (two triangles)
        0, 0, 0,
        1, 0, 0,
        1, 1, 0,
        0, 0, 0,
        1, 1, 0,
        0, 1, 0,
        // Dangling triangle (not connected properly)
        0.5, 0.5, 0,
        0.5, 0.5, 1,
        1, 0.5, 0.5,
      ]);
      geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));

      const result = validator.checkManifold(geometry);

      // The dangling triangle creates non-manifold edges
      expect(result.isManifold).toBe(false);
      expect(result.nonManifoldEdges.length).toBeGreaterThan(0);
    });
  });

  describe('checkWatertight', () => {
    it('sphere is watertight', () => {
      const geometry = new THREE.SphereGeometry(10, 32, 32);
      const result = validator.checkWatertight(geometry);

      expect(result.isWatertight).toBe(true);
      expect(result.openEdges).toHaveLength(0);
      expect(result.holeCount).toBe(0);
    });

    it('box is watertight', () => {
      const geometry = new THREE.BoxGeometry(10, 10, 10);
      const result = validator.checkWatertight(geometry);

      expect(result.isWatertight).toBe(true);
      expect(result.openEdges).toHaveLength(0);
    });

    it('plane is not watertight (open edges)', () => {
      const geometry = new THREE.PlaneGeometry(10, 10);
      const result = validator.checkWatertight(geometry);

      expect(result.isWatertight).toBe(false);
      expect(result.openEdges.length).toBeGreaterThan(0);
    });

    it('ring is not watertight (has hole)', () => {
      const geometry = new THREE.RingGeometry(5, 10, 32);
      const result = validator.checkWatertight(geometry);

      expect(result.isWatertight).toBe(false);
    });
  });
});

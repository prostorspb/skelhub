/**
 * Collision Detection Tests
 *
 * Tests for mesh collision detection and clearance measurement.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';
import { CollisionDetector } from '../utils';

describe('CollisionDetector', () => {
  let detector: CollisionDetector;

  beforeEach(() => {
    detector = new CollisionDetector();
  });

  describe('detectCollision', () => {
    it('detects collision between overlapping spheres', () => {
      const geometry1 = new THREE.SphereGeometry(10, 32, 32);
      const geometry2 = new THREE.SphereGeometry(10, 32, 32);

      const mesh1 = new THREE.Mesh(geometry1);
      const mesh2 = new THREE.Mesh(geometry2);

      // Overlapping by 5 units
      mesh1.position.set(0, 0, 0);
      mesh2.position.set(15, 0, 0);

      const result = detector.detectCollision(mesh1, mesh2);

      expect(result.hasCollision).toBe(true);
      expect(result.minDistance).toBe(0);
    });

    it('detects no collision between separated spheres', () => {
      const geometry1 = new THREE.SphereGeometry(10, 32, 32);
      const geometry2 = new THREE.SphereGeometry(10, 32, 32);

      const mesh1 = new THREE.Mesh(geometry1);
      const mesh2 = new THREE.Mesh(geometry2);

      // Separated by 5 units
      mesh1.position.set(0, 0, 0);
      mesh2.position.set(25, 0, 0);

      const result = detector.detectCollision(mesh1, mesh2);

      expect(result.hasCollision).toBe(false);
      expect(result.minDistance).toBeGreaterThan(0);
    });

    it('detects collision between box and sphere', () => {
      const boxGeometry = new THREE.BoxGeometry(20, 20, 20);
      const sphereGeometry = new THREE.SphereGeometry(10, 32, 32);

      const boxMesh = new THREE.Mesh(boxGeometry);
      const sphereMesh = new THREE.Mesh(sphereGeometry);

      // Sphere overlapping with box
      boxMesh.position.set(0, 0, 0);
      sphereMesh.position.set(12, 0, 0);

      const result = detector.detectCollision(boxMesh, sphereMesh);

      expect(result.hasCollision).toBe(true);
    });
  });

  describe('intersects', () => {
    it('returns true for intersecting meshes', () => {
      const geometry1 = new THREE.SphereGeometry(10, 16, 16);
      const geometry2 = new THREE.SphereGeometry(10, 16, 16);

      const mesh1 = new THREE.Mesh(geometry1);
      const mesh2 = new THREE.Mesh(geometry2);

      mesh1.position.set(0, 0, 0);
      mesh2.position.set(5, 0, 0);

      expect(detector.intersects(mesh1, mesh2)).toBe(true);
    });

    it('returns false for non-intersecting meshes', () => {
      const geometry1 = new THREE.SphereGeometry(10, 16, 16);
      const geometry2 = new THREE.SphereGeometry(10, 16, 16);

      const mesh1 = new THREE.Mesh(geometry1);
      const mesh2 = new THREE.Mesh(geometry2);

      mesh1.position.set(0, 0, 0);
      mesh2.position.set(50, 0, 0);

      expect(detector.intersects(mesh1, mesh2)).toBe(false);
    });
  });

  describe('measureClearance', () => {
    it('measures positive clearance when meshes are separated', () => {
      // Two separate boxes with gap between them
      const innerGeometry = new THREE.BoxGeometry(10, 10, 10);
      const outerGeometry = new THREE.BoxGeometry(10, 10, 10);

      const innerMesh = new THREE.Mesh(innerGeometry);
      const outerMesh = new THREE.Mesh(outerGeometry);

      // Position outer mesh 15 units away (5 unit gap)
      outerMesh.position.set(15, 0, 0);

      const result = detector.measureClearance(innerMesh, outerMesh, 50);

      // Should measure some positive clearance
      expect(result.min).toBeGreaterThan(0);
    });

    it('measures gap between parallel boxes', () => {
      // Two boxes with a gap
      const box1Geometry = new THREE.BoxGeometry(10, 10, 10);
      const box2Geometry = new THREE.BoxGeometry(10, 10, 10);

      const box1Mesh = new THREE.Mesh(box1Geometry);
      const box2Mesh = new THREE.Mesh(box2Geometry);

      // 3 unit gap between boxes
      box2Mesh.position.set(13, 0, 0);

      const gap = detector.measureGap(box1Mesh, box2Mesh, 100);

      // Gap should be approximately 3 units
      expect(gap).toBeGreaterThan(2);
      expect(gap).toBeLessThan(5);
    });
  });

  describe('Ball Joint Rotation Tests', () => {
    it('separated spheres have no collision at rotation', () => {
      // Two separate spheres
      const sphere1Geometry = new THREE.SphereGeometry(5, 16, 16);
      const sphere2Geometry = new THREE.SphereGeometry(5, 16, 16);

      const sphere1Mesh = new THREE.Mesh(sphere1Geometry);
      const sphere2Mesh = new THREE.Mesh(sphere2Geometry);

      // Position them far apart
      sphere2Mesh.position.set(20, 0, 0);

      // Rotation should not cause collision
      const isCollisionFree = detector.testBallJointRotation(
        sphere1Mesh,
        sphere2Mesh,
        new THREE.Vector3(0, 1, 0),
        Math.PI / 4
      );

      expect(isCollisionFree).toBe(true);
    });

    it('overlapping spheres collide at any rotation', () => {
      // Two overlapping spheres
      const sphere1Geometry = new THREE.SphereGeometry(5, 16, 16);
      const sphere2Geometry = new THREE.SphereGeometry(5, 16, 16);

      const sphere1Mesh = new THREE.Mesh(sphere1Geometry);
      const sphere2Mesh = new THREE.Mesh(sphere2Geometry);

      // Position them overlapping
      sphere2Mesh.position.set(3, 0, 0);

      // Should detect collision
      const isCollisionFree = detector.testBallJointRotation(
        sphere1Mesh,
        sphere2Mesh,
        new THREE.Vector3(0, 1, 0),
        0
      );

      expect(isCollisionFree).toBe(false);
    });

    it('findMaxRotationAngle finds rotation limit', () => {
      // Simple test with two boxes
      const boxGeometry = new THREE.BoxGeometry(5, 10, 5);

      const pivotMesh = new THREE.Mesh(boxGeometry);
      const stopMesh = new THREE.Mesh(boxGeometry);

      pivotMesh.position.set(0, 0, 0);
      stopMesh.position.set(10, 0, 0);

      const maxAngle = detector.findMaxRotationAngle(
        pivotMesh,
        stopMesh,
        new THREE.Vector3(0, 1, 0),
        1,
        5
      );

      // Should find some angle before collision
      expect(maxAngle).toBeGreaterThan(0);
    });
  });
});

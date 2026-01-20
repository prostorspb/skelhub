/**
 * CollisionDetector
 *
 * Utility for detecting collisions and measuring clearances between meshes.
 * Uses BVH acceleration for efficient spatial queries.
 */

import * as THREE from 'three';
import { MeshBVH, MeshBVHHelper } from 'three-mesh-bvh';
import type { CollisionResult, ClearanceResult } from './types';

// Extend BufferGeometry type to include boundsTree
declare module 'three' {
  interface BufferGeometry {
    boundsTree?: MeshBVH;
  }
}

export class CollisionDetector {
  private readonly epsilon: number;

  constructor(epsilon = 0.0001) {
    this.epsilon = epsilon;
  }

  // ============================================
  // Collision Detection
  // ============================================

  /**
   * Detect collision between two meshes
   */
  detectCollision(meshA: THREE.Mesh, meshB: THREE.Mesh): CollisionResult {
    // Ensure BVH is built
    this.ensureBVH(meshA.geometry);
    this.ensureBVH(meshB.geometry);

    // Update world matrices
    meshA.updateMatrixWorld();
    meshB.updateMatrixWorld();

    // Transform B into A's local space
    const matrixBtoA = new THREE.Matrix4()
      .copy(meshA.matrixWorld)
      .invert()
      .multiply(meshB.matrixWorld);

    // Check intersection using BVH
    const bvhA = meshA.geometry.boundsTree!;
    const hasCollision = bvhA.intersectsGeometry(meshB.geometry, matrixBtoA);

    if (hasCollision) {
      const collisionPoints = this.findCollisionPoints(meshA, meshB);
      const penetrationDepth = this.estimatePenetrationDepth(meshA, meshB);

      return {
        hasCollision: true,
        minDistance: 0,
        collisionPoints,
        penetrationDepth,
      };
    }

    // Find minimum distance
    const minDistance = this.findMinDistance(meshA, meshB);

    return {
      hasCollision: false,
      minDistance,
    };
  }

  /**
   * Check if meshes intersect (faster than full collision detection)
   */
  intersects(meshA: THREE.Mesh, meshB: THREE.Mesh): boolean {
    this.ensureBVH(meshA.geometry);
    this.ensureBVH(meshB.geometry);

    meshA.updateMatrixWorld();
    meshB.updateMatrixWorld();

    const matrixBtoA = new THREE.Matrix4()
      .copy(meshA.matrixWorld)
      .invert()
      .multiply(meshB.matrixWorld);

    return meshA.geometry.boundsTree!.intersectsGeometry(meshB.geometry, matrixBtoA);
  }

  // ============================================
  // Clearance Measurement
  // ============================================

  /**
   * Measure clearance between inner and outer mesh (e.g., ball in socket)
   */
  measureClearance(innerMesh: THREE.Mesh, outerMesh: THREE.Mesh, sampleCount = 500): ClearanceResult {
    this.ensureBVH(outerMesh.geometry);

    innerMesh.updateMatrixWorld();
    outerMesh.updateMatrixWorld();

    const samples = this.sampleSurfacePoints(innerMesh.geometry, sampleCount);
    const raycaster = new THREE.Raycaster();
    const distances: number[] = [];

    // Transform samples to world space
    for (const sample of samples) {
      const worldPoint = sample.point.clone().applyMatrix4(innerMesh.matrixWorld);
      const worldNormal = sample.normal.clone().transformDirection(innerMesh.matrixWorld);

      // Cast ray outward from inner surface
      raycaster.set(worldPoint, worldNormal);
      const intersects = raycaster.intersectObject(outerMesh);

      if (intersects.length > 0) {
        distances.push(intersects[0].distance);
      }
    }

    if (distances.length === 0) {
      return {
        min: 0,
        max: 0,
        average: 0,
        distribution: new Map(),
      };
    }

    // Calculate distribution
    const distribution = new Map<number, number>();
    const bucketSize = 0.1; // 0.1mm buckets

    for (const d of distances) {
      const bucket = Math.floor(d / bucketSize) * bucketSize;
      distribution.set(bucket, (distribution.get(bucket) || 0) + 1);
    }

    return {
      min: Math.min(...distances),
      max: Math.max(...distances),
      average: distances.reduce((a, b) => a + b, 0) / distances.length,
      distribution,
    };
  }

  /**
   * Measure minimum gap between two meshes
   */
  measureGap(meshA: THREE.Mesh, meshB: THREE.Mesh, sampleCount = 500): number {
    this.ensureBVH(meshB.geometry);

    meshA.updateMatrixWorld();
    meshB.updateMatrixWorld();

    const samples = this.sampleSurfacePoints(meshA.geometry, sampleCount);
    const raycaster = new THREE.Raycaster();
    let minGap = Infinity;

    for (const sample of samples) {
      const worldPoint = sample.point.clone().applyMatrix4(meshA.matrixWorld);

      // Cast rays in multiple directions
      const directions = [
        sample.normal.clone().transformDirection(meshA.matrixWorld),
        sample.normal.clone().negate().transformDirection(meshA.matrixWorld),
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(-1, 0, 0),
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(0, -1, 0),
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(0, 0, -1),
      ];

      for (const dir of directions) {
        raycaster.set(worldPoint, dir);
        const intersects = raycaster.intersectObject(meshB);

        if (intersects.length > 0) {
          minGap = Math.min(minGap, intersects[0].distance);
        }
      }
    }

    return minGap === Infinity ? -1 : minGap;
  }

  // ============================================
  // Motion Analysis
  // ============================================

  /**
   * Test if rotation is collision-free for ball joint
   */
  testBallJointRotation(
    ballMesh: THREE.Mesh,
    socketMesh: THREE.Mesh,
    axis: THREE.Vector3,
    angle: number
  ): boolean {
    // Clone ball mesh for testing
    const testBall = ballMesh.clone();
    testBall.geometry = ballMesh.geometry.clone();

    // Apply rotation
    const quaternion = new THREE.Quaternion().setFromAxisAngle(axis.normalize(), angle);
    testBall.quaternion.copy(quaternion);
    testBall.updateMatrixWorld();

    return !this.intersects(testBall, socketMesh);
  }

  /**
   * Find maximum rotation angle before collision
   */
  findMaxRotationAngle(
    ballMesh: THREE.Mesh,
    socketMesh: THREE.Mesh,
    axis: THREE.Vector3,
    direction: 1 | -1 = 1,
    stepDegrees = 1
  ): number {
    const stepRadians = THREE.MathUtils.degToRad(stepDegrees);
    let angle = 0;
    const maxAngle = Math.PI; // 180 degrees

    while (Math.abs(angle) < maxAngle) {
      if (!this.testBallJointRotation(ballMesh, socketMesh, axis, angle)) {
        return THREE.MathUtils.radToDeg(angle - stepRadians * direction);
      }
      angle += stepRadians * direction;
    }

    return THREE.MathUtils.radToDeg(angle);
  }

  /**
   * Test hinge rotation
   */
  testHingeRotation(
    maleMesh: THREE.Mesh,
    femaleMesh: THREE.Mesh,
    hingeAxis: THREE.Vector3,
    hingePoint: THREE.Vector3,
    angle: number
  ): boolean {
    // Clone male mesh for testing
    const testMale = maleMesh.clone();
    testMale.geometry = maleMesh.geometry.clone();

    // Apply rotation around hinge axis at hinge point
    const quaternion = new THREE.Quaternion().setFromAxisAngle(hingeAxis.normalize(), angle);

    // Translate to hinge point, rotate, translate back
    testMale.position.sub(hingePoint);
    testMale.position.applyQuaternion(quaternion);
    testMale.position.add(hingePoint);
    testMale.quaternion.premultiply(quaternion);
    testMale.updateMatrixWorld();

    return !this.intersects(testMale, femaleMesh);
  }

  // ============================================
  // Private Helpers
  // ============================================

  private ensureBVH(geometry: THREE.BufferGeometry): void {
    if (!geometry.boundsTree) {
      geometry.boundsTree = new MeshBVH(geometry);
    }
  }

  private findCollisionPoints(meshA: THREE.Mesh, meshB: THREE.Mesh): THREE.Vector3[] {
    const points: THREE.Vector3[] = [];
    const raycaster = new THREE.Raycaster();
    const samples = this.sampleSurfacePoints(meshA.geometry, 100);

    meshA.updateMatrixWorld();

    for (const sample of samples) {
      const worldPoint = sample.point.clone().applyMatrix4(meshA.matrixWorld);
      const worldNormal = sample.normal.clone().transformDirection(meshA.matrixWorld);

      // Cast ray inward
      raycaster.set(worldPoint, worldNormal.negate());
      const intersects = raycaster.intersectObject(meshB);

      if (intersects.length > 0 && intersects[0].distance < 1) {
        points.push(worldPoint);
      }
    }

    return points;
  }

  private estimatePenetrationDepth(meshA: THREE.Mesh, meshB: THREE.Mesh): number {
    const raycaster = new THREE.Raycaster();
    const samples = this.sampleSurfacePoints(meshA.geometry, 100);
    let maxPenetration = 0;

    meshA.updateMatrixWorld();

    for (const sample of samples) {
      const worldPoint = sample.point.clone().applyMatrix4(meshA.matrixWorld);
      const worldNormal = sample.normal.clone().transformDirection(meshA.matrixWorld);

      // Check if point is inside meshB
      raycaster.set(worldPoint, worldNormal);
      const intersectsOut = raycaster.intersectObject(meshB);

      raycaster.set(worldPoint, worldNormal.clone().negate());
      const intersectsIn = raycaster.intersectObject(meshB);

      // If both directions hit, point is inside
      if (intersectsOut.length > 0 && intersectsIn.length > 0) {
        const penetration = Math.min(intersectsOut[0].distance, intersectsIn[0].distance);
        maxPenetration = Math.max(maxPenetration, penetration);
      }
    }

    return maxPenetration;
  }

  private findMinDistance(meshA: THREE.Mesh, meshB: THREE.Mesh): number {
    const samples = this.sampleSurfacePoints(meshA.geometry, 200);
    const raycaster = new THREE.Raycaster();
    let minDist = Infinity;

    meshA.updateMatrixWorld();

    for (const sample of samples) {
      const worldPoint = sample.point.clone().applyMatrix4(meshA.matrixWorld);

      // Find closest point on meshB
      const directions = this.getSphericalDirections(16);

      for (const dir of directions) {
        raycaster.set(worldPoint, dir);
        const intersects = raycaster.intersectObject(meshB);

        if (intersects.length > 0) {
          minDist = Math.min(minDist, intersects[0].distance);
        }
      }
    }

    return minDist === Infinity ? -1 : minDist;
  }

  private getSphericalDirections(count: number): THREE.Vector3[] {
    const directions: THREE.Vector3[] = [];
    const phi = Math.PI * (3 - Math.sqrt(5)); // Golden angle

    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2;
      const radius = Math.sqrt(1 - y * y);
      const theta = phi * i;

      directions.push(new THREE.Vector3(Math.cos(theta) * radius, y, Math.sin(theta) * radius));
    }

    return directions;
  }

  private sampleSurfacePoints(
    geometry: THREE.BufferGeometry,
    count: number
  ): Array<{ point: THREE.Vector3; normal: THREE.Vector3 }> {
    const position = geometry.getAttribute('position');
    const index = geometry.getIndex();
    const samples: Array<{ point: THREE.Vector3; normal: THREE.Vector3 }> = [];

    const indices = index
      ? Array.from(index.array)
      : Array.from({ length: position.count }, (_, i) => i);
    const triangleCount = indices.length / 3;

    for (let s = 0; s < count; s++) {
      // Random triangle
      const triIndex = Math.floor(Math.random() * triangleCount) * 3;

      const v0 = new THREE.Vector3().fromBufferAttribute(position, indices[triIndex]);
      const v1 = new THREE.Vector3().fromBufferAttribute(position, indices[triIndex + 1]);
      const v2 = new THREE.Vector3().fromBufferAttribute(position, indices[triIndex + 2]);

      // Face normal
      const edge1 = v1.clone().sub(v0);
      const edge2 = v2.clone().sub(v0);
      const normal = new THREE.Vector3().crossVectors(edge1, edge2).normalize();

      // Random point in triangle
      let r1 = Math.random();
      let r2 = Math.random();
      if (r1 + r2 > 1) {
        r1 = 1 - r1;
        r2 = 1 - r2;
      }

      const point = v0
        .clone()
        .multiplyScalar(1 - r1 - r2)
        .add(v1.clone().multiplyScalar(r1))
        .add(v2.clone().multiplyScalar(r2));

      samples.push({ point, normal });
    }

    return samples;
  }
}

export default CollisionDetector;

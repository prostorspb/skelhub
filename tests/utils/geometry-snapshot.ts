/**
 * GeometrySnapshot
 *
 * Utilities for creating and comparing geometry snapshots.
 * Used for regression testing of CSG operations.
 */

import * as THREE from 'three';
import type { GeometrySnapshot, SnapshotComparison } from './types';
import { MeshValidator } from './mesh-validator';

// ============================================
// Snapshot Creation
// ============================================

/**
 * Create a snapshot of geometry for comparison
 */
export function createSnapshot(geometry: THREE.BufferGeometry): GeometrySnapshot {
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();
  const validator = new MeshValidator();

  if (!position) {
    throw new Error('Geometry has no position attribute');
  }

  // Compute bounding box
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const size = new THREE.Vector3();
  box.getSize(size);

  // Calculate volume
  const { volume, surfaceArea } = validator.calculateVolume(geometry);

  // Create vertex hash
  const vertexHash = hashVertices(position);

  // Create index hash
  const indexHash = index ? hashIndices(index) : null;

  return {
    vertexCount: position.count,
    triangleCount: index ? index.count / 3 : position.count / 3,
    boundingBox: {
      min: [round(box.min.x), round(box.min.y), round(box.min.z)],
      max: [round(box.max.x), round(box.max.y), round(box.max.z)],
      size: [round(size.x), round(size.y), round(size.z)],
    },
    volume: round(volume),
    surfaceArea: round(surfaceArea),
    vertexHash,
    indexHash,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Compare two snapshots
 */
export function compareSnapshots(
  current: GeometrySnapshot,
  expected: GeometrySnapshot,
  options: { tolerance?: number; strictHash?: boolean } = {}
): SnapshotComparison {
  const { tolerance = 0.01, strictHash = false } = options;
  const differences: string[] = [];

  // Vertex count
  if (current.vertexCount !== expected.vertexCount) {
    differences.push(`vertexCount: expected ${expected.vertexCount}, got ${current.vertexCount}`);
  }

  // Triangle count
  if (current.triangleCount !== expected.triangleCount) {
    differences.push(`triangleCount: expected ${expected.triangleCount}, got ${current.triangleCount}`);
  }

  // Bounding box
  const boxDiff = compareBoundingBox(current.boundingBox, expected.boundingBox, tolerance);
  if (boxDiff.length > 0) {
    differences.push(...boxDiff.map((d) => `boundingBox.${d}`));
  }

  // Volume
  if (Math.abs(current.volume - expected.volume) > tolerance * expected.volume) {
    differences.push(`volume: expected ${expected.volume}, got ${current.volume} (diff: ${Math.abs(current.volume - expected.volume).toFixed(4)})`);
  }

  // Surface area
  if (Math.abs(current.surfaceArea - expected.surfaceArea) > tolerance * expected.surfaceArea) {
    differences.push(`surfaceArea: expected ${expected.surfaceArea}, got ${current.surfaceArea}`);
  }

  // Hash comparison (optional strict mode)
  if (strictHash) {
    if (current.vertexHash !== expected.vertexHash) {
      differences.push('vertexHash: vertices have changed');
    }
    if (current.indexHash !== expected.indexHash) {
      differences.push('indexHash: indices have changed');
    }
  }

  return {
    matches: differences.length === 0,
    differences,
    tolerance,
  };
}

// ============================================
// Snapshot Assertions
// ============================================

/**
 * Assert geometry matches expected snapshot
 */
export function assertSnapshotMatch(
  geometry: THREE.BufferGeometry,
  expected: GeometrySnapshot,
  options?: { tolerance?: number; strictHash?: boolean }
): void {
  const current = createSnapshot(geometry);
  const comparison = compareSnapshots(current, expected, options);

  if (!comparison.matches) {
    throw new Error(`Geometry snapshot mismatch:\n${comparison.differences.join('\n')}`);
  }
}

/**
 * Assert geometry is within bounds
 */
export function assertGeometryBounds(
  geometry: THREE.BufferGeometry,
  expected: {
    minVertices?: number;
    maxVertices?: number;
    minVolume?: number;
    maxVolume?: number;
    minSize?: [number, number, number];
    maxSize?: [number, number, number];
  }
): void {
  const snapshot = createSnapshot(geometry);
  const errors: string[] = [];

  if (expected.minVertices !== undefined && snapshot.vertexCount < expected.minVertices) {
    errors.push(`vertexCount ${snapshot.vertexCount} < minVertices ${expected.minVertices}`);
  }
  if (expected.maxVertices !== undefined && snapshot.vertexCount > expected.maxVertices) {
    errors.push(`vertexCount ${snapshot.vertexCount} > maxVertices ${expected.maxVertices}`);
  }

  if (expected.minVolume !== undefined && snapshot.volume < expected.minVolume) {
    errors.push(`volume ${snapshot.volume} < minVolume ${expected.minVolume}`);
  }
  if (expected.maxVolume !== undefined && snapshot.volume > expected.maxVolume) {
    errors.push(`volume ${snapshot.volume} > maxVolume ${expected.maxVolume}`);
  }

  if (expected.minSize !== undefined) {
    const [minX, minY, minZ] = expected.minSize;
    const [sizeX, sizeY, sizeZ] = snapshot.boundingBox.size;
    if (sizeX < minX || sizeY < minY || sizeZ < minZ) {
      errors.push(`size [${sizeX}, ${sizeY}, ${sizeZ}] < minSize [${minX}, ${minY}, ${minZ}]`);
    }
  }

  if (expected.maxSize !== undefined) {
    const [maxX, maxY, maxZ] = expected.maxSize;
    const [sizeX, sizeY, sizeZ] = snapshot.boundingBox.size;
    if (sizeX > maxX || sizeY > maxY || sizeZ > maxZ) {
      errors.push(`size [${sizeX}, ${sizeY}, ${sizeZ}] > maxSize [${maxX}, ${maxY}, ${maxZ}]`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`Geometry bounds check failed:\n${errors.join('\n')}`);
  }
}

// ============================================
// Dimension Measurement
// ============================================

/**
 * Measure diameter of cylindrical geometry
 */
export function measureDiameter(
  geometry: THREE.BufferGeometry,
  axis: 'x' | 'y' | 'z' = 'y'
): number {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;

  switch (axis) {
    case 'x':
      return Math.max(box.max.y - box.min.y, box.max.z - box.min.z);
    case 'y':
      return Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
    case 'z':
      return Math.max(box.max.x - box.min.x, box.max.y - box.min.y);
  }
}

/**
 * Measure length along axis
 */
export function measureLength(
  geometry: THREE.BufferGeometry,
  axis: 'x' | 'y' | 'z'
): number {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;

  return box.max[axis] - box.min[axis];
}

/**
 * Measure inner diameter (hole) using ray casting
 */
export function measureInnerDiameter(
  geometry: THREE.BufferGeometry,
  axis: THREE.Vector3 = new THREE.Vector3(0, 1, 0),
  samples = 8
): number | null {
  const mesh = new THREE.Mesh(geometry);
  const raycaster = new THREE.Raycaster();
  const center = new THREE.Vector3();

  geometry.computeBoundingBox();
  geometry.boundingBox!.getCenter(center);

  const diameters: number[] = [];

  for (let i = 0; i < samples; i++) {
    const angle = (i / samples) * Math.PI * 2;

    // Create perpendicular direction
    const perpX = new THREE.Vector3(1, 0, 0);
    const perpZ = new THREE.Vector3(0, 0, 1);
    const dir = perpX.clone().multiplyScalar(Math.cos(angle)).add(perpZ.clone().multiplyScalar(Math.sin(angle)));

    // Rotate to align with axis
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
    dir.applyQuaternion(quat);

    // Cast ray from center outward
    raycaster.set(center, dir);
    const hits = raycaster.intersectObject(mesh);

    if (hits.length >= 2) {
      // First hit is inner surface, measure distance
      diameters.push(hits[0].distance * 2);
    }
  }

  if (diameters.length === 0) return null;

  // Return average
  return diameters.reduce((a, b) => a + b, 0) / diameters.length;
}

// ============================================
// Private Helpers
// ============================================

function round(n: number, precision = 3): number {
  const factor = Math.pow(10, precision);
  return Math.round(n * factor) / factor;
}

function hashVertices(position: THREE.BufferAttribute): string {
  // Sample first 300 values (100 vertices)
  const sample = Array.from(position.array.slice(0, 300));
  const rounded = sample.map((v) => Math.round(v * 100));
  return simpleHash(rounded.join(','));
}

function hashIndices(index: THREE.BufferAttribute): string {
  const sample = Array.from(index.array.slice(0, 300));
  return simpleHash(sample.join(','));
}

function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32-bit
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
}

function compareBoundingBox(
  current: GeometrySnapshot['boundingBox'],
  expected: GeometrySnapshot['boundingBox'],
  tolerance: number
): string[] {
  const diffs: string[] = [];

  for (let i = 0; i < 3; i++) {
    if (Math.abs(current.min[i] - expected.min[i]) > tolerance) {
      diffs.push(`min[${i}]: expected ${expected.min[i]}, got ${current.min[i]}`);
    }
    if (Math.abs(current.max[i] - expected.max[i]) > tolerance) {
      diffs.push(`max[${i}]: expected ${expected.max[i]}, got ${current.max[i]}`);
    }
    if (Math.abs(current.size[i] - expected.size[i]) > tolerance) {
      diffs.push(`size[${i}]: expected ${expected.size[i]}, got ${current.size[i]}`);
    }
  }

  return diffs;
}

export default {
  createSnapshot,
  compareSnapshots,
  assertSnapshotMatch,
  assertGeometryBounds,
  measureDiameter,
  measureLength,
  measureInnerDiameter,
};

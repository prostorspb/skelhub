/**
 * Geometry Snapshot Serializer
 *
 * Custom serializer for vitest snapshots of THREE.BufferGeometry.
 */

import type * as THREE from 'three';

export const test = (val: unknown): val is THREE.BufferGeometry => {
  return (
    val !== null &&
    typeof val === 'object' &&
    'isBufferGeometry' in val &&
    (val as { isBufferGeometry: boolean }).isBufferGeometry === true
  );
};

export const serialize = (
  geometry: THREE.BufferGeometry,
  _config: unknown,
  indentation: string,
  _depth: number,
  _refs: unknown,
  _printer: unknown
): string => {
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();

  if (!position) {
    return `BufferGeometry { empty: true }`;
  }

  // Calculate bounding box
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const size = box.getSize({ x: 0, y: 0, z: 0 } as THREE.Vector3);

  // Calculate simple hash of vertices (first 100 vertices)
  const vertexSample = Array.from(position.array.slice(0, 300))
    .map((v) => Math.round(v * 100) / 100)
    .join(',');
  const vertexHash = simpleHash(vertexSample);

  // Calculate volume (approximate)
  const volume = approximateVolume(geometry);

  const lines = [
    `BufferGeometry {`,
    `${indentation}  vertexCount: ${position.count},`,
    `${indentation}  triangleCount: ${index ? index.count / 3 : position.count / 3},`,
    `${indentation}  boundingBox: {`,
    `${indentation}    min: [${round3(box.min.x)}, ${round3(box.min.y)}, ${round3(box.min.z)}],`,
    `${indentation}    max: [${round3(box.max.x)}, ${round3(box.max.y)}, ${round3(box.max.z)}],`,
    `${indentation}    size: [${round3(size.x)}, ${round3(size.y)}, ${round3(size.z)}]`,
    `${indentation}  },`,
    `${indentation}  volume: ${round3(volume)},`,
    `${indentation}  vertexHash: "${vertexHash}"`,
    `${indentation}}`,
  ];

  return lines.join('\n');
};

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
}

function approximateVolume(geometry: THREE.BufferGeometry): number {
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();

  if (!position) return 0;

  let volume = 0;
  const indices = index ? index.array : null;
  const vertexCount = index ? index.count : position.count;

  for (let i = 0; i < vertexCount; i += 3) {
    const i0 = indices ? indices[i] : i;
    const i1 = indices ? indices[i + 1] : i + 1;
    const i2 = indices ? indices[i + 2] : i + 2;

    const ax = position.getX(i0);
    const ay = position.getY(i0);
    const az = position.getZ(i0);

    const bx = position.getX(i1);
    const by = position.getY(i1);
    const bz = position.getZ(i1);

    const cx = position.getX(i2);
    const cy = position.getY(i2);
    const cz = position.getZ(i2);

    // Signed volume of tetrahedron with origin
    volume +=
      (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  }

  return Math.abs(volume);
}

export default { test, serialize };

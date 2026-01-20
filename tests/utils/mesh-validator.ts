/**
 * MeshValidator
 *
 * Utility for validating mesh quality:
 * - Manifold check (each edge has exactly 2 faces)
 * - Watertight check (no open edges)
 * - Self-intersection detection
 * - Wall thickness analysis
 * - Volume calculation
 */

import * as THREE from 'three';
import type {
  ManifoldResult,
  WatertightResult,
  SelfIntersectionResult,
  WallThicknessResult,
  VolumeResult,
} from './types';

export class MeshValidator {
  private readonly epsilon: number;

  constructor(epsilon = 0.0001) {
    this.epsilon = epsilon;
  }

  // ============================================
  // Manifold Check
  // ============================================

  /**
   * Check if mesh is manifold (each edge shared by exactly 2 triangles)
   * Uses position-based edge keys to handle welded vertices correctly.
   */
  checkManifold(geometry: THREE.BufferGeometry): ManifoldResult {
    const position = geometry.getAttribute('position');
    const index = geometry.getIndex();

    if (!position) {
      return { isManifold: false, nonManifoldEdges: [], error: 'No position attribute' };
    }

    const edgeMap = new Map<string, number>();
    const nonManifoldEdges: Array<[number, number]> = [];

    const indices = index ? Array.from(index.array) : this.generateIndices(position.count);

    // Use position-based edge keys to handle welded vertices
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i];
      const b = indices[i + 1];
      const c = indices[i + 2];

      this.countEdgeByPosition(edgeMap, position, a, b);
      this.countEdgeByPosition(edgeMap, position, b, c);
      this.countEdgeByPosition(edgeMap, position, c, a);
    }

    for (const [edgeKey, count] of edgeMap) {
      if (count !== 2) {
        // Parse the position-based key to get representative indices
        const [posA, posB] = edgeKey.split('|');
        nonManifoldEdges.push([parseInt(posA.split(',')[0]) || 0, parseInt(posB.split(',')[0]) || 0]);
      }
    }

    return {
      isManifold: nonManifoldEdges.length === 0,
      nonManifoldEdges,
    };
  }

  /**
   * Create a position-based edge key
   */
  private countEdgeByPosition(
    map: Map<string, number>,
    position: THREE.BufferAttribute,
    a: number,
    b: number
  ): void {
    // Get positions and round to avoid floating point issues
    const precision = 1000;
    const ax = Math.round(position.getX(a) * precision);
    const ay = Math.round(position.getY(a) * precision);
    const az = Math.round(position.getZ(a) * precision);
    const bx = Math.round(position.getX(b) * precision);
    const by = Math.round(position.getY(b) * precision);
    const bz = Math.round(position.getZ(b) * precision);

    const posA = `${ax},${ay},${az}`;
    const posB = `${bx},${by},${bz}`;

    // Sort to make edge direction-independent
    const key = posA < posB ? `${posA}|${posB}` : `${posB}|${posA}`;
    map.set(key, (map.get(key) || 0) + 1);
  }

  // ============================================
  // Watertight Check
  // ============================================

  /**
   * Check if mesh is watertight (no holes/open edges)
   * Uses position-based edge keys to handle welded vertices correctly.
   */
  checkWatertight(geometry: THREE.BufferGeometry): WatertightResult {
    const position = geometry.getAttribute('position');
    const index = geometry.getIndex();

    if (!position) {
      return { isWatertight: false, openEdges: [], holeCount: 0 };
    }

    const edgeMap = new Map<string, number>();
    const indices = index ? Array.from(index.array) : this.generateIndices(position.count);

    // Use position-based edge counting
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i];
      const b = indices[i + 1];
      const c = indices[i + 2];

      this.countEdgeByPosition(edgeMap, position, a, b);
      this.countEdgeByPosition(edgeMap, position, b, c);
      this.countEdgeByPosition(edgeMap, position, c, a);
    }

    const openEdges: Array<[number, number]> = [];
    for (const [edgeKey, count] of edgeMap) {
      if (count === 1) {
        // This is an open edge (boundary)
        openEdges.push([0, 0]); // Placeholder indices
      }
    }

    // Count holes by finding connected open edge loops
    const holeCount = openEdges.length > 0 ? this.countHolesFromEdgeMap(edgeMap) : 0;

    return {
      isWatertight: openEdges.length === 0,
      openEdges,
      holeCount,
    };
  }

  private countHolesFromEdgeMap(edgeMap: Map<string, number>): number {
    // Find edges with count 1 and group them
    const openEdgeKeys = Array.from(edgeMap.entries())
      .filter(([_, count]) => count === 1)
      .map(([key, _]) => key);

    if (openEdgeKeys.length === 0) return 0;

    // Simple heuristic: count connected components of open edges
    const graph = new Map<string, Set<string>>();

    for (const key of openEdgeKeys) {
      const [posA, posB] = key.split('|');
      if (!graph.has(posA)) graph.set(posA, new Set());
      if (!graph.has(posB)) graph.set(posB, new Set());
      graph.get(posA)!.add(posB);
      graph.get(posB)!.add(posA);
    }

    const visited = new Set<string>();
    let holeCount = 0;

    for (const node of graph.keys()) {
      if (!visited.has(node)) {
        this.dfsString(node, graph, visited);
        holeCount++;
      }
    }

    return holeCount;
  }

  private dfsString(node: string, graph: Map<string, Set<string>>, visited: Set<string>): void {
    visited.add(node);
    const neighbors = graph.get(node) || new Set();
    for (const neighbor of neighbors) {
      if (!visited.has(neighbor)) {
        this.dfsString(neighbor, graph, visited);
      }
    }
  }

  // ============================================
  // Self-Intersection Check
  // ============================================

  /**
   * Check for self-intersecting triangles
   * Uses simple O(n²) check - for large meshes, consider BVH optimization
   */
  checkSelfIntersection(geometry: THREE.BufferGeometry): SelfIntersectionResult {
    const triangles = this.extractTriangles(geometry);
    const intersections: Array<{ i: number; j: number }> = [];

    for (let i = 0; i < triangles.length; i++) {
      for (let j = i + 2; j < triangles.length; j++) {
        // Skip adjacent triangles
        if (this.areAdjacentTriangles(triangles[i], triangles[j])) {
          continue;
        }

        if (this.trianglesIntersect(triangles[i], triangles[j])) {
          intersections.push({ i, j });
        }
      }
    }

    return {
      hasSelfIntersection: intersections.length > 0,
      intersectionCount: intersections.length,
      intersectingTriangles: intersections,
    };
  }

  // ============================================
  // Wall Thickness Analysis
  // ============================================

  /**
   * Analyze minimum wall thickness using ray casting
   */
  analyzeWallThickness(
    geometry: THREE.BufferGeometry,
    sampleCount = 1000,
    minThreshold = 0.8
  ): WallThicknessResult {
    const mesh = new THREE.Mesh(geometry);
    const raycaster = new THREE.Raycaster();
    const thicknesses: number[] = [];
    const thinAreas: WallThicknessResult['thinAreas'] = [];

    // Sample points on surface
    const samples = this.sampleSurfacePoints(geometry, sampleCount);

    for (const sample of samples) {
      // Cast ray inward from surface
      const inwardNormal = sample.normal.clone().negate();
      raycaster.set(sample.point.clone().add(inwardNormal.clone().multiplyScalar(0.01)), inwardNormal);

      const intersects = raycaster.intersectObject(mesh);

      if (intersects.length > 0) {
        const thickness = intersects[0].distance;
        thicknesses.push(thickness);

        if (thickness < minThreshold) {
          thinAreas.push({
            position: sample.point,
            thickness,
          });
        }
      }
    }

    if (thicknesses.length === 0) {
      return {
        minThickness: 0,
        maxThickness: 0,
        averageThickness: 0,
        thinAreas: [],
      };
    }

    return {
      minThickness: Math.min(...thicknesses),
      maxThickness: Math.max(...thicknesses),
      averageThickness: thicknesses.reduce((a, b) => a + b, 0) / thicknesses.length,
      thinAreas,
    };
  }

  // ============================================
  // Volume Calculation
  // ============================================

  /**
   * Calculate volume of closed mesh using signed tetrahedron method
   */
  calculateVolume(geometry: THREE.BufferGeometry): VolumeResult {
    const position = geometry.getAttribute('position');
    const index = geometry.getIndex();

    if (!position) {
      return { volume: 0, surfaceArea: 0, isValid: false };
    }

    const indices = index ? Array.from(index.array) : this.generateIndices(position.count);

    let volume = 0;
    let surfaceArea = 0;

    const v0 = new THREE.Vector3();
    const v1 = new THREE.Vector3();
    const v2 = new THREE.Vector3();
    const cross = new THREE.Vector3();

    for (let i = 0; i < indices.length; i += 3) {
      v0.fromBufferAttribute(position, indices[i]);
      v1.fromBufferAttribute(position, indices[i + 1]);
      v2.fromBufferAttribute(position, indices[i + 2]);

      // Signed volume of tetrahedron with origin
      volume += v0.dot(cross.crossVectors(v1, v2)) / 6;

      // Triangle area
      const edge1 = v1.clone().sub(v0);
      const edge2 = v2.clone().sub(v0);
      surfaceArea += cross.crossVectors(edge1, edge2).length() / 2;
    }

    return {
      volume: Math.abs(volume),
      surfaceArea,
      isValid: true,
    };
  }

  // ============================================
  // Bounding Box
  // ============================================

  /**
   * Get bounding box dimensions
   */
  getBoundingBox(geometry: THREE.BufferGeometry): {
    min: THREE.Vector3;
    max: THREE.Vector3;
    size: THREE.Vector3;
    center: THREE.Vector3;
  } {
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    return {
      min: box.min.clone(),
      max: box.max.clone(),
      size,
      center,
    };
  }

  // ============================================
  // Private Helpers
  // ============================================

  private countEdge(map: Map<string, number>, a: number, b: number): void {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    map.set(key, (map.get(key) || 0) + 1);
  }

  private generateIndices(vertexCount: number): number[] {
    return Array.from({ length: vertexCount }, (_, i) => i);
  }

  private countHoles(openEdges: Array<[number, number]>): number {
    if (openEdges.length === 0) return 0;

    // Simple connected component counting
    const graph = new Map<number, Set<number>>();

    for (const [a, b] of openEdges) {
      if (!graph.has(a)) graph.set(a, new Set());
      if (!graph.has(b)) graph.set(b, new Set());
      graph.get(a)!.add(b);
      graph.get(b)!.add(a);
    }

    const visited = new Set<number>();
    let holeCount = 0;

    for (const node of graph.keys()) {
      if (!visited.has(node)) {
        this.dfs(node, graph, visited);
        holeCount++;
      }
    }

    return holeCount;
  }

  private dfs(node: number, graph: Map<number, Set<number>>, visited: Set<number>): void {
    visited.add(node);
    const neighbors = graph.get(node) || new Set();
    for (const neighbor of neighbors) {
      if (!visited.has(neighbor)) {
        this.dfs(neighbor, graph, visited);
      }
    }
  }

  private extractTriangles(
    geometry: THREE.BufferGeometry
  ): Array<{ vertices: [THREE.Vector3, THREE.Vector3, THREE.Vector3]; indices: [number, number, number] }> {
    const position = geometry.getAttribute('position');
    const index = geometry.getIndex();
    const triangles: Array<{
      vertices: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      indices: [number, number, number];
    }> = [];

    const indices = index ? Array.from(index.array) : this.generateIndices(position.count);

    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i];
      const b = indices[i + 1];
      const c = indices[i + 2];

      triangles.push({
        vertices: [
          new THREE.Vector3().fromBufferAttribute(position, a),
          new THREE.Vector3().fromBufferAttribute(position, b),
          new THREE.Vector3().fromBufferAttribute(position, c),
        ],
        indices: [a, b, c],
      });
    }

    return triangles;
  }

  private areAdjacentTriangles(
    t1: { indices: [number, number, number] },
    t2: { indices: [number, number, number] }
  ): boolean {
    const set1 = new Set(t1.indices);
    let shared = 0;
    for (const idx of t2.indices) {
      if (set1.has(idx)) shared++;
    }
    return shared >= 2; // Share an edge
  }

  private trianglesIntersect(
    t1: { vertices: [THREE.Vector3, THREE.Vector3, THREE.Vector3] },
    t2: { vertices: [THREE.Vector3, THREE.Vector3, THREE.Vector3] }
  ): boolean {
    // Möller–Trumbore intersection algorithm (simplified)
    const tri1 = new THREE.Triangle(...t1.vertices);
    const tri2 = new THREE.Triangle(...t2.vertices);

    // Check if any edge of t1 intersects t2
    const edges1 = [
      [t1.vertices[0], t1.vertices[1]],
      [t1.vertices[1], t1.vertices[2]],
      [t1.vertices[2], t1.vertices[0]],
    ];

    const plane2 = new THREE.Plane();
    tri2.getPlane(plane2);

    for (const [start, end] of edges1) {
      const dir = end.clone().sub(start);
      const line = new THREE.Line3(start, end);
      const intersection = new THREE.Vector3();

      if (plane2.intersectLine(line, intersection)) {
        if (tri2.containsPoint(intersection)) {
          return true;
        }
      }
    }

    // Check if any edge of t2 intersects t1
    const edges2 = [
      [t2.vertices[0], t2.vertices[1]],
      [t2.vertices[1], t2.vertices[2]],
      [t2.vertices[2], t2.vertices[0]],
    ];

    const plane1 = new THREE.Plane();
    tri1.getPlane(plane1);

    for (const [start, end] of edges2) {
      const line = new THREE.Line3(start, end);
      const intersection = new THREE.Vector3();

      if (plane1.intersectLine(line, intersection)) {
        if (tri1.containsPoint(intersection)) {
          return true;
        }
      }
    }

    return false;
  }

  private sampleSurfacePoints(
    geometry: THREE.BufferGeometry,
    count: number
  ): Array<{ point: THREE.Vector3; normal: THREE.Vector3 }> {
    const position = geometry.getAttribute('position');
    const index = geometry.getIndex();
    const samples: Array<{ point: THREE.Vector3; normal: THREE.Vector3 }> = [];

    const indices = index ? Array.from(index.array) : this.generateIndices(position.count);
    const triangleCount = indices.length / 3;
    const samplesPerTriangle = Math.ceil(count / triangleCount);

    for (let i = 0; i < indices.length && samples.length < count; i += 3) {
      const v0 = new THREE.Vector3().fromBufferAttribute(position, indices[i]);
      const v1 = new THREE.Vector3().fromBufferAttribute(position, indices[i + 1]);
      const v2 = new THREE.Vector3().fromBufferAttribute(position, indices[i + 2]);

      // Calculate face normal
      const edge1 = v1.clone().sub(v0);
      const edge2 = v2.clone().sub(v0);
      const normal = new THREE.Vector3().crossVectors(edge1, edge2).normalize();

      for (let j = 0; j < samplesPerTriangle && samples.length < count; j++) {
        // Random point in triangle using barycentric coordinates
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

        samples.push({ point, normal: normal.clone() });
      }
    }

    return samples;
  }
}

export default MeshValidator;

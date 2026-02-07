/**
 * Hinge CSG Service
 *
 * Generates geometry for hinge connectors (1 DOF - rotation around axis).
 *
 * Hinge types:
 * - Pin: Fork (male) + barrel (female) + pin
 * - Barrel: Alternating segments on shared axis
 * - Living: Single piece with thin flexible section (TPU)
 */

import * as THREE from 'three';
import { Brush, Evaluator, ADDITION, SUBTRACTION } from 'three-bvh-csg';
import type { HingeConnectorGeometry, Vector3 } from '../types';

// Singleton evaluator for CSG operations
const evaluator = new Evaluator();

// ============================================
// Types
// ============================================

export interface HingeGeometryResult {
  malePart: THREE.BufferGeometry;
  femalePart: THREE.BufferGeometry;
  pin?: THREE.BufferGeometry;
  /** For barrel hinges: array of alternating segments */
  segments?: THREE.BufferGeometry[];
  /** Material hint for living hinges */
  materialHint?: string;
}

export interface PinHingeConfig {
  pinDiameter: number;
  pinLength: number;
  pinClearance: number;
  forkWidth: number;
  forkDepth: number;
  forkWallThickness: number;
  baseHeight: number;
  rodDiameter?: number;
  rodInsertionDepth?: number;
}

export interface BarrelHingeConfig {
  pinDiameter: number;
  pinClearance: number;
  barrelDiameter: number;
  segmentLength: number;
  segmentCount: number;
  segmentGap: number;
  rodDiameter?: number;
  rodInsertionDepth?: number;
}

export interface LivingHingeConfig {
  width: number;
  length: number;
  baseThickness: number;
  hingeThickness: number;
  hingeLength: number;
  numSlits?: number;
  slitWidth?: number;
}

// ============================================
// Pin Hinge Generation
// ============================================

/**
 * Build a pin hinge (fork + barrel + pin).
 *
 * Structure:
 *   ┌───┐                 ┌───┐
 *   │   ├──[  ]──[  ]─────┤   │
 *   └───┘    ↑      ↑     └───┘
 *        fork plates  barrel
 */
export function buildPinHinge(config: PinHingeConfig): HingeGeometryResult {
  const {
    pinDiameter,
    pinLength,
    pinClearance,
    forkWidth,
    forkDepth,
    forkWallThickness,
    baseHeight,
    rodDiameter = 6,
    rodInsertionDepth = 15,
  } = config;

  // Fork (male part) - two plates with holes
  const malePart = buildForkGeometry({
    pinDiameter,
    pinClearance,
    forkWidth,
    forkDepth,
    wallThickness: forkWallThickness,
    baseHeight,
    rodDiameter,
    rodInsertionDepth,
  });

  // Barrel (female part) - cylinder with hole
  const femalePart = buildBarrelGeometry({
    pinDiameter,
    pinClearance,
    barrelLength: forkWidth * 0.7, // Shorter than fork gap
    wallThickness: forkWallThickness,
    baseHeight,
    rodDiameter,
    rodInsertionDepth,
  });

  // Pin - simple cylinder
  const pin = buildPinGeometry(pinDiameter, pinLength + 4);

  return { malePart, femalePart, pin };
}

function buildForkGeometry(config: {
  pinDiameter: number;
  pinClearance: number;
  forkWidth: number;
  forkDepth: number;
  wallThickness: number;
  baseHeight: number;
  rodDiameter: number;
  rodInsertionDepth: number;
}): THREE.BufferGeometry {
  const {
    pinDiameter,
    pinClearance,
    forkWidth,
    forkDepth,
    wallThickness,
    baseHeight,
    rodDiameter,
    rodInsertionDepth,
  } = config;

  const plateThickness = wallThickness;
  const plateHeight = forkDepth;
  const plateWidth = pinDiameter + wallThickness * 4;
  const gapWidth = forkWidth - plateThickness * 2;

  // Create base block
  const baseGeometry = new THREE.BoxGeometry(plateWidth, baseHeight, plateWidth);
  const baseMesh = new THREE.Mesh(baseGeometry, new THREE.MeshBasicMaterial());
  baseMesh.position.y = -baseHeight / 2 - plateHeight / 2;

  // Create fork plates (two parallel plates)
  const plate1Geometry = new THREE.BoxGeometry(plateWidth, plateHeight, plateThickness);
  const plate1Mesh = new THREE.Mesh(plate1Geometry, new THREE.MeshBasicMaterial());
  plate1Mesh.position.z = -(gapWidth / 2 + plateThickness / 2);

  const plate2Geometry = new THREE.BoxGeometry(plateWidth, plateHeight, plateThickness);
  const plate2Mesh = new THREE.Mesh(plate2Geometry, new THREE.MeshBasicMaterial());
  plate2Mesh.position.z = gapWidth / 2 + plateThickness / 2;

  // Create pin holes in plates
  const holeRadius = pinDiameter / 2 + pinClearance;
  const holeGeometry = new THREE.CylinderGeometry(holeRadius, holeRadius, plateThickness * 2, 32);

  const hole1Mesh = new THREE.Mesh(holeGeometry, new THREE.MeshBasicMaterial());
  hole1Mesh.rotation.x = Math.PI / 2;
  hole1Mesh.position.y = plateHeight / 2 - pinDiameter / 2 - wallThickness;
  hole1Mesh.position.z = plate1Mesh.position.z;

  const hole2Mesh = new THREE.Mesh(holeGeometry, new THREE.MeshBasicMaterial());
  hole2Mesh.rotation.x = Math.PI / 2;
  hole2Mesh.position.y = plateHeight / 2 - pinDiameter / 2 - wallThickness;
  hole2Mesh.position.z = plate2Mesh.position.z;

  // Create rod port (for connecting to frame)
  const rodHoleGeometry = new THREE.CylinderGeometry(
    rodDiameter / 2 + 0.2,
    rodDiameter / 2 + 0.2,
    rodInsertionDepth * 2,
    16
  );
  const rodHoleMesh = new THREE.Mesh(rodHoleGeometry, new THREE.MeshBasicMaterial());
  rodHoleMesh.position.y = -baseHeight - plateHeight / 2;

  // CSG operations using three-bvh-csg
  const baseBrush = new Brush(baseGeometry);
  baseBrush.position.copy(baseMesh.position);
  baseBrush.updateMatrixWorld();

  const plate1Brush = new Brush(plate1Geometry);
  plate1Brush.position.copy(plate1Mesh.position);
  plate1Brush.updateMatrixWorld();

  const plate2Brush = new Brush(plate2Geometry);
  plate2Brush.position.copy(plate2Mesh.position);
  plate2Brush.updateMatrixWorld();

  const hole1Brush = new Brush(holeGeometry);
  hole1Brush.rotation.copy(hole1Mesh.rotation);
  hole1Brush.position.copy(hole1Mesh.position);
  hole1Brush.updateMatrixWorld();

  const hole2Brush = new Brush(holeGeometry.clone());
  hole2Brush.rotation.copy(hole2Mesh.rotation);
  hole2Brush.position.copy(hole2Mesh.position);
  hole2Brush.updateMatrixWorld();

  const rodHoleBrush = new Brush(rodHoleGeometry);
  rodHoleBrush.position.copy(rodHoleMesh.position);
  rodHoleBrush.updateMatrixWorld();

  // Union: base + plates
  let result = evaluator.evaluate(baseBrush, plate1Brush, ADDITION);
  result = evaluator.evaluate(result, plate2Brush, ADDITION);
  // Subtract: holes
  result = evaluator.evaluate(result, hole1Brush, SUBTRACTION);
  result = evaluator.evaluate(result, hole2Brush, SUBTRACTION);
  result = evaluator.evaluate(result, rodHoleBrush, SUBTRACTION);

  const geometry = result.geometry.clone();
  geometry.computeVertexNormals();
  return geometry;
}

function buildBarrelGeometry(config: {
  pinDiameter: number;
  pinClearance: number;
  barrelLength: number;
  wallThickness: number;
  baseHeight: number;
  rodDiameter: number;
  rodInsertionDepth: number;
}): THREE.BufferGeometry {
  const {
    pinDiameter,
    pinClearance,
    barrelLength,
    wallThickness,
    baseHeight,
    rodDiameter,
    rodInsertionDepth,
  } = config;

  const outerRadius = pinDiameter / 2 + wallThickness;
  const innerRadius = pinDiameter / 2 + pinClearance;

  // Outer cylinder
  const outerGeometry = new THREE.CylinderGeometry(outerRadius, outerRadius, barrelLength, 32);
  const outerMesh = new THREE.Mesh(outerGeometry, new THREE.MeshBasicMaterial());
  outerMesh.rotation.x = Math.PI / 2;

  // Inner hole
  const innerGeometry = new THREE.CylinderGeometry(innerRadius, innerRadius, barrelLength + 2, 32);
  const innerMesh = new THREE.Mesh(innerGeometry, new THREE.MeshBasicMaterial());
  innerMesh.rotation.x = Math.PI / 2;

  // Base for rod attachment
  const baseWidth = outerRadius * 2 + wallThickness * 2;
  const baseGeometry = new THREE.BoxGeometry(baseWidth, baseHeight, baseWidth);
  const baseMesh = new THREE.Mesh(baseGeometry, new THREE.MeshBasicMaterial());
  baseMesh.position.y = -outerRadius - baseHeight / 2;

  // Rod port
  const rodHoleGeometry = new THREE.CylinderGeometry(
    rodDiameter / 2 + 0.2,
    rodDiameter / 2 + 0.2,
    rodInsertionDepth * 2,
    16
  );
  const rodHoleMesh = new THREE.Mesh(rodHoleGeometry, new THREE.MeshBasicMaterial());
  rodHoleMesh.position.y = -outerRadius - baseHeight;

  // CSG operations using three-bvh-csg
  const outerBrush = new Brush(outerGeometry);
  outerBrush.rotation.copy(outerMesh.rotation);
  outerBrush.updateMatrixWorld();

  const innerBrush = new Brush(innerGeometry);
  innerBrush.rotation.copy(innerMesh.rotation);
  innerBrush.updateMatrixWorld();

  const baseBrush = new Brush(baseGeometry);
  baseBrush.position.copy(baseMesh.position);
  baseBrush.updateMatrixWorld();

  const rodHoleBrush = new Brush(rodHoleGeometry);
  rodHoleBrush.position.copy(rodHoleMesh.position);
  rodHoleBrush.updateMatrixWorld();

  // Subtract inner from outer, then add base, then subtract rod hole
  let result = evaluator.evaluate(outerBrush, innerBrush, SUBTRACTION);
  result = evaluator.evaluate(result, baseBrush, ADDITION);
  result = evaluator.evaluate(result, rodHoleBrush, SUBTRACTION);

  const geometry = result.geometry.clone();
  geometry.computeVertexNormals();
  return geometry;
}

function buildPinGeometry(diameter: number, length: number): THREE.BufferGeometry {
  // Simple cylinder with chamfered ends
  const geometry = new THREE.CylinderGeometry(diameter / 2, diameter / 2, length, 32);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

// ============================================
// Barrel Hinge Generation
// ============================================

/**
 * Build a barrel hinge (alternating segments on shared axis).
 *
 * Structure:
 *   ┌─┐ ┌─┐ ┌─┐
 *   │A│ │B│ │A│  ← Alternating segments
 *   └─┘ └─┘ └─┘
 *     ╲   │   ╱
 *      ═══●═══   ← Shared axis/pin
 */
export function buildBarrelHinge(config: BarrelHingeConfig): HingeGeometryResult {
  const {
    pinDiameter,
    pinClearance,
    barrelDiameter,
    segmentLength,
    segmentCount,
    segmentGap,
    rodDiameter: _rodDiameter = 6,
    rodInsertionDepth: _rodInsertionDepth = 15,
  } = config;

  // Currently unused - barrel hinge segments don't have rod ports
  void _rodDiameter;
  void _rodInsertionDepth;

  const segments: THREE.BufferGeometry[] = [];
  const maleSegments: THREE.BufferGeometry[] = [];
  const femaleSegments: THREE.BufferGeometry[] = [];

  const totalLength = segmentCount * segmentLength + (segmentCount - 1) * segmentGap;
  let currentZ = -totalLength / 2 + segmentLength / 2;

  for (let i = 0; i < segmentCount; i++) {
    const segment = buildBarrelSegment({
      pinDiameter,
      pinClearance,
      barrelDiameter,
      segmentLength,
      isEndSegment: i === 0 || i === segmentCount - 1,
    });

    // Translate to position
    segment.translate(0, 0, currentZ);

    if (i % 2 === 0) {
      maleSegments.push(segment);
    } else {
      femaleSegments.push(segment);
    }
    segments.push(segment);

    currentZ += segmentLength + segmentGap;
  }

  // Merge male segments
  const malePart = mergeGeometries(maleSegments);

  // Merge female segments
  const femalePart = mergeGeometries(femaleSegments);

  // Create axis pin
  const pin = buildPinGeometry(pinDiameter - pinClearance * 2, totalLength + 4);

  return { malePart, femalePart, pin, segments };
}

function buildBarrelSegment(config: {
  pinDiameter: number;
  pinClearance: number;
  barrelDiameter: number;
  segmentLength: number;
  isEndSegment: boolean;
}): THREE.BufferGeometry {
  const { pinDiameter, pinClearance, barrelDiameter, segmentLength } = config;

  const outerRadius = barrelDiameter / 2;
  const innerRadius = pinDiameter / 2 + pinClearance;

  // Outer cylinder
  const outerGeometry = new THREE.CylinderGeometry(outerRadius, outerRadius, segmentLength, 32);
  const outerMesh = new THREE.Mesh(outerGeometry, new THREE.MeshBasicMaterial());
  outerMesh.rotation.x = Math.PI / 2;

  // Inner hole
  const innerGeometry = new THREE.CylinderGeometry(innerRadius, innerRadius, segmentLength + 0.1, 32);
  const innerMesh = new THREE.Mesh(innerGeometry, new THREE.MeshBasicMaterial());
  innerMesh.rotation.x = Math.PI / 2;

  // CSG operations using three-bvh-csg
  const outerBrush = new Brush(outerGeometry);
  outerBrush.rotation.copy(outerMesh.rotation);
  outerBrush.updateMatrixWorld();

  const innerBrush = new Brush(innerGeometry);
  innerBrush.rotation.copy(innerMesh.rotation);
  innerBrush.updateMatrixWorld();

  const result = evaluator.evaluate(outerBrush, innerBrush, SUBTRACTION);
  const geometry = result.geometry.clone();
  geometry.computeVertexNormals();
  return geometry;
}

// ============================================
// Living Hinge Generation
// ============================================

/**
 * Build a living hinge (single printable piece with thin flexible section).
 *
 * Structure:
 *   ┌────────────────────┐
 *   │▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│
 *   │░░░░░░░░░░░░░░░░░░░░│ ← Thin section (flexible)
 *   │▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│
 *   └────────────────────┘
 *
 * Best printed in TPU or flexible filament.
 */
export function buildLivingHinge(config: LivingHingeConfig): HingeGeometryResult {
  const {
    width,
    length,
    baseThickness,
    hingeThickness,
    hingeLength,
    numSlits = 0,
    slitWidth = 0.5,
  } = config;

  // Base block 1 (before hinge)
  const base1Length = (length - hingeLength) / 2;
  const base1 = new THREE.BoxGeometry(width, baseThickness, base1Length);
  const base1Mesh = new THREE.Mesh(base1, new THREE.MeshBasicMaterial());
  base1Mesh.position.z = -(hingeLength / 2 + base1Length / 2);

  // Base block 2 (after hinge)
  const base2 = new THREE.BoxGeometry(width, baseThickness, base1Length);
  const base2Mesh = new THREE.Mesh(base2, new THREE.MeshBasicMaterial());
  base2Mesh.position.z = hingeLength / 2 + base1Length / 2;

  // Thin hinge section
  const hingeGeometry = new THREE.BoxGeometry(width, hingeThickness, hingeLength);
  const hingeMesh = new THREE.Mesh(hingeGeometry, new THREE.MeshBasicMaterial());
  // Center the hinge section vertically at the bottom of the thick sections
  hingeMesh.position.y = (hingeThickness - baseThickness) / 2;

  // CSG operations using three-bvh-csg
  const base1Brush = new Brush(base1);
  base1Brush.position.copy(base1Mesh.position);
  base1Brush.updateMatrixWorld();

  const base2Brush = new Brush(base2);
  base2Brush.position.copy(base2Mesh.position);
  base2Brush.updateMatrixWorld();

  const hingeBrush = new Brush(hingeGeometry);
  hingeBrush.position.copy(hingeMesh.position);
  hingeBrush.updateMatrixWorld();

  // Union all parts
  let result = evaluator.evaluate(base1Brush, base2Brush, ADDITION);
  result = evaluator.evaluate(result, hingeBrush, ADDITION);

  // Add slits if specified (improves flexibility)
  if (numSlits > 0) {
    const slitSpacing = width / (numSlits + 1);
    const slitGeometry = new THREE.BoxGeometry(slitWidth, hingeThickness + 0.1, hingeLength + 0.1);

    for (let i = 1; i <= numSlits; i++) {
      const slitBrush = new Brush(slitGeometry);
      slitBrush.position.x = -width / 2 + slitSpacing * i;
      slitBrush.position.y = (hingeThickness - baseThickness) / 2;
      slitBrush.updateMatrixWorld();
      result = evaluator.evaluate(result, slitBrush, SUBTRACTION);
    }
  }

  const geometry = result.geometry.clone();
  geometry.computeVertexNormals();

  // For living hinge, male and female are the same piece
  return {
    malePart: geometry,
    femalePart: geometry.clone(),
    materialHint: 'TPU',
  };
}

// ============================================
// Utility Functions
// ============================================

function mergeGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (geometries.length === 0) {
    return new THREE.BufferGeometry();
  }
  if (geometries.length === 1) {
    return geometries[0].clone();
  }

  // Merge using three-bvh-csg union
  let result = new Brush(geometries[0]);
  result.updateMatrixWorld();

  for (let i = 1; i < geometries.length; i++) {
    const brush = new Brush(geometries[i]);
    brush.updateMatrixWorld();
    result = evaluator.evaluate(result, brush, ADDITION);
  }

  const geometry = result.geometry.clone();
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Build complete hinge geometry from HingeConnectorGeometry.
 */
export function buildHingeFromConfig(config: HingeConnectorGeometry): HingeGeometryResult {
  switch (config.hingeType) {
    case 'pin':
      return buildPinHinge({
        pinDiameter: config.pinDiameter,
        pinLength: config.pinLength || 20,
        pinClearance: config.pinClearance,
        forkWidth: config.pinLength || 20,
        forkDepth: config.pinDiameter * 2,
        forkWallThickness: config.malePart.wallThickness,
        baseHeight: config.pinDiameter,
      });

    case 'barrel':
      return buildBarrelHinge({
        pinDiameter: config.pinDiameter,
        pinClearance: config.pinClearance,
        barrelDiameter: config.barrelDiameter || config.pinDiameter * 2,
        segmentLength: 8,
        segmentCount: config.barrelSegments || 3,
        segmentGap: 0.5,
      });

    case 'living':
      return buildLivingHinge({
        width: config.livingWidth || 20,
        length: 40,
        baseThickness: 3,
        hingeThickness: config.livingThickness || 0.4,
        hingeLength: 5,
        numSlits: 3,
        slitWidth: 0.5,
      });

    default:
      throw new Error(`Unknown hinge type: ${config.hingeType}`);
  }
}

/**
 * Orient hinge geometry along specified axis.
 */
export function orientHingeToAxis(
  geometry: THREE.BufferGeometry,
  axis: Vector3
): THREE.BufferGeometry {
  const result = geometry.clone();

  // Calculate rotation to align with axis
  const defaultAxis = new THREE.Vector3(0, 0, 1);
  const targetAxis = new THREE.Vector3(...axis).normalize();

  const quaternion = new THREE.Quaternion();
  quaternion.setFromUnitVectors(defaultAxis, targetAxis);

  result.applyQuaternion(quaternion);
  return result;
}

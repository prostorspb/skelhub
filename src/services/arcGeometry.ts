/**
 * Arc Geometry Service
 *
 * Generates geometry for arc/fillet edges and arc pieces for export.
 * An arc piece is a single printable part: arc tube + connector on each end.
 */

import * as THREE from 'three';
import type { Node, ArcEdge, Vector3 } from '../types';

// ============================================
// Types
// ============================================

export interface ArcCurveResult {
  curve: THREE.CatmullRomCurve3 | THREE.QuadraticBezierCurve3;
  points: THREE.Vector3[];
  length: number;
  startTangent: THREE.Vector3;
  endTangent: THREE.Vector3;
}

export interface ArcTubeGeometryOptions {
  segments?: number;
  radialSegments?: number;
  closed?: boolean;
}

// ============================================
// Constants
// ============================================

const DEFAULT_CURVE_SEGMENTS = 32;
const DEFAULT_RADIAL_SEGMENTS = 16;

// ============================================
// Curve Building
// ============================================

/**
 * Build a curve from an ArcEdge definition.
 */
export function buildArcCurve(
  arc: ArcEdge,
  fromNode: Node,
  toNode: Node,
  segments: number = DEFAULT_CURVE_SEGMENTS
): ArcCurveResult {
  const from = new THREE.Vector3(...fromNode.position);
  const to = new THREE.Vector3(...toNode.position);

  // Control point for curve shape
  const control = arc.controlPoint
    ? new THREE.Vector3(...arc.controlPoint)
    : from.clone().add(to).multiplyScalar(0.5);

  let curve: THREE.CatmullRomCurve3 | THREE.QuadraticBezierCurve3;

  if (arc.curveType === 'bezier') {
    // Quadratic bezier through control point
    curve = new THREE.QuadraticBezierCurve3(from, control, to);
  } else {
    // For fillet, calculate proper arc through tangent points
    const mid = from.clone().add(to).multiplyScalar(0.5);
    const controlDirection = control.clone().sub(mid).normalize();
    const arcPeak = mid.clone().add(controlDirection.multiplyScalar(arc.radius));

    curve = new THREE.CatmullRomCurve3(
      [from, arcPeak, to],
      false,
      'catmullrom',
      0.5
    );
  }

  // Generate points
  const points = curve.getPoints(segments);

  // Calculate length
  const length = curve.getLength();

  // Calculate tangent vectors at start and end
  const startTangent = curve.getTangent(0);
  const endTangent = curve.getTangent(1);

  return {
    curve,
    points,
    length,
    startTangent,
    endTangent,
  };
}

/**
 * Build a curve from three explicit points.
 */
export function buildArcCurveFromPoints(
  fromPoint: Vector3,
  controlPoint: Vector3,
  toPoint: Vector3,
  curveType: 'fillet' | 'bezier' = 'bezier',
  segments: number = DEFAULT_CURVE_SEGMENTS
): ArcCurveResult {
  const from = new THREE.Vector3(...fromPoint);
  const control = new THREE.Vector3(...controlPoint);
  const to = new THREE.Vector3(...toPoint);

  let curve: THREE.CatmullRomCurve3 | THREE.QuadraticBezierCurve3;

  if (curveType === 'bezier') {
    curve = new THREE.QuadraticBezierCurve3(from, control, to);
  } else {
    curve = new THREE.CatmullRomCurve3(
      [from, control, to],
      false,
      'catmullrom',
      0.5
    );
  }

  const points = curve.getPoints(segments);
  const length = curve.getLength();
  const startTangent = curve.getTangent(0);
  const endTangent = curve.getTangent(1);

  return {
    curve,
    points,
    length,
    startTangent,
    endTangent,
  };
}

// ============================================
// Tube Geometry
// ============================================

/**
 * Build tube geometry along an arc curve.
 */
export function buildArcTubeGeometry(
  curveResult: ArcCurveResult,
  diameter: number,
  options: ArcTubeGeometryOptions = {}
): THREE.TubeGeometry {
  const {
    segments = DEFAULT_CURVE_SEGMENTS,
    radialSegments = DEFAULT_RADIAL_SEGMENTS,
    closed = false,
  } = options;

  const radius = diameter / 2;

  return new THREE.TubeGeometry(
    curveResult.curve,
    segments,
    radius,
    radialSegments,
    closed
  );
}

/**
 * Build tube geometry directly from arc edge.
 */
export function buildArcTubeFromEdge(
  arc: ArcEdge,
  fromNode: Node,
  toNode: Node,
  options: ArcTubeGeometryOptions = {}
): THREE.TubeGeometry {
  const curveResult = buildArcCurve(arc, fromNode, toNode);
  return buildArcTubeGeometry(curveResult, arc.printDiameter, options);
}

// ============================================
// Tangent Calculations
// ============================================

/**
 * Get tangent vector at the start of the arc (for connector orientation).
 * Returns normalized vector pointing INTO the arc from the start.
 */
export function getTangentAtStart(
  arc: ArcEdge,
  fromNode: Node,
  toNode: Node
): Vector3 {
  const curveResult = buildArcCurve(arc, fromNode, toNode);
  // Tangent at t=0 points along the curve direction
  const tangent = curveResult.startTangent;
  return [tangent.x, tangent.y, tangent.z];
}

/**
 * Get tangent vector at the end of the arc (for connector orientation).
 * Returns normalized vector pointing OUT of the arc from the end.
 */
export function getTangentAtEnd(
  arc: ArcEdge,
  fromNode: Node,
  toNode: Node
): Vector3 {
  const curveResult = buildArcCurve(arc, fromNode, toNode);
  // Tangent at t=1 points along the curve direction
  const tangent = curveResult.endTangent;
  return [tangent.x, tangent.y, tangent.z];
}

/**
 * Get direction vector for port at arc endpoint.
 * This is the OPPOSITE of the tangent (pointing away from arc, into the rod).
 */
export function getPortDirectionAtArcEnd(
  arc: ArcEdge,
  fromNode: Node,
  toNode: Node,
  atStart: boolean
): Vector3 {
  const curveResult = buildArcCurve(arc, fromNode, toNode);
  const tangent = atStart ? curveResult.startTangent : curveResult.endTangent;

  // Port points AWAY from the arc (opposite of tangent at start, same as tangent at end)
  if (atStart) {
    return [-tangent.x, -tangent.y, -tangent.z];
  } else {
    return [tangent.x, tangent.y, tangent.z];
  }
}

// ============================================
// Arc Piece Info
// ============================================

export interface ArcPieceInfo {
  arcId: string;
  index: number;
  radius: number;
  angle: number; // in degrees
  arcLength: number;
  printDiameter: number;
  fromNodeId: string;
  toNodeId: string;
  fromConnectorIndex: number;
  toConnectorIndex: number;
}

/**
 * Calculate arc angle in degrees.
 */
export function calculateArcAngle(
  arc: ArcEdge,
  fromNode: Node,
  toNode: Node
): number {
  // Calculate angle from chord and arc length
  const from = new THREE.Vector3(...fromNode.position);
  const to = new THREE.Vector3(...toNode.position);
  const chordLength = from.distanceTo(to);

  // For a circular arc: angle = 2 * arcsin(chord / (2 * radius))
  // This is approximate for CatmullRom curves
  const ratio = chordLength / (2 * arc.radius);
  const clampedRatio = Math.max(-1, Math.min(1, ratio));
  const angleRad = 2 * Math.asin(clampedRatio);

  return (angleRad * 180) / Math.PI;
}

/**
 * Get info about an arc piece for display/export.
 */
export function getArcPieceInfo(
  arc: ArcEdge,
  fromNode: Node,
  toNode: Node,
  index: number,
  connectorIndexMap: Record<string, number>
): ArcPieceInfo {
  const curveResult = buildArcCurve(arc, fromNode, toNode);
  const angle = calculateArcAngle(arc, fromNode, toNode);

  return {
    arcId: arc.id,
    index,
    radius: arc.radius,
    angle,
    arcLength: curveResult.length,
    printDiameter: arc.printDiameter,
    fromNodeId: arc.fromNode,
    toNodeId: arc.toNode,
    fromConnectorIndex: connectorIndexMap[arc.fromNode] || 0,
    toConnectorIndex: connectorIndexMap[arc.toNode] || 0,
  };
}

// ============================================
// Export Helpers
// ============================================

/**
 * Check if geometry is valid for export (no NaN, etc).
 */
export function isValidGeometry(geometry: THREE.BufferGeometry): boolean {
  const position = geometry.getAttribute('position');
  if (!position) return false;

  const array = position.array as Float32Array;
  for (let i = 0; i < array.length; i++) {
    if (isNaN(array[i]) || !isFinite(array[i])) {
      return false;
    }
  }

  return true;
}

/**
 * Center geometry at origin (for printing).
 */
export function centerGeometry(geometry: THREE.BufferGeometry): void {
  geometry.computeBoundingBox();
  if (!geometry.boundingBox) return;

  const center = new THREE.Vector3();
  geometry.boundingBox.getCenter(center);

  geometry.translate(-center.x, -center.y, -center.z);
}

/**
 * Rotate geometry to lay flat on build plate (Z up).
 */
export function orientForPrinting(geometry: THREE.BufferGeometry): void {
  geometry.computeBoundingBox();
  if (!geometry.boundingBox) return;

  // Rotate so the minimum Z is at 0
  const minZ = geometry.boundingBox.min.z;
  geometry.translate(0, 0, -minZ);
}

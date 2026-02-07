/**
 * Ball Joint CSG Service
 *
 * Generates geometry for ball joint connectors (3 DOF - rotation in any direction).
 *
 * Ball joint types:
 * - Enclosed: Socket covers 70-85% of ball (strong hold, limited angle)
 * - Open: Socket covers 50-65% of ball (easy assembly, wide angle)
 * - Snap: Socket with slits for snap-fit assembly
 */

import * as THREE from 'three';
import { Brush, Evaluator, ADDITION, SUBTRACTION } from 'three-bvh-csg';
import type { BallJointGeometry, Vector3 } from '../types';

// Singleton evaluator for CSG operations
const evaluator = new Evaluator();

// ============================================
// Types
// ============================================

export interface BallJointGeometryResult {
  ballPart: THREE.BufferGeometry;
  socketPart: THREE.BufferGeometry;
}

export interface BallPartConfig {
  ballDiameter: number;
  stemLength: number;
  stemDiameter: number;
  neckLength?: number;
  neckDiameter?: number;
  rodDiameter?: number;
  rodInsertionDepth?: number;
}

export interface SocketPartConfig {
  ballDiameter: number;
  ballClearance: number;
  coverage: number; // 0.5-0.85
  wallThickness: number;
  slitCount?: number;
  slitWidth?: number;
  slitLength?: number;
  rodDiameter?: number;
  rodInsertionDepth?: number;
}

// ============================================
// Ball Part Generation
// ============================================

/**
 * Build the ball part (sphere on a stem).
 *
 * Structure:
 *         ●────────┼── Rod port
 *        / \       │
 *       (   )      │  Ball
 *        \ /       │
 *         │        │  Neck
 *         │        │  Stem
 *         ■────────┴── Base
 */
export function buildBallPart(config: BallPartConfig): THREE.BufferGeometry {
  const {
    ballDiameter,
    stemLength,
    stemDiameter,
    neckLength = ballDiameter * 0.3,
    neckDiameter = stemDiameter * 0.8,
    rodDiameter = 6,
    rodInsertionDepth = 15,
  } = config;

  const ballRadius = ballDiameter / 2;
  const stemRadius = stemDiameter / 2;
  const neckRadius = neckDiameter / 2;

  // Ball sphere
  const ballGeometry = new THREE.SphereGeometry(ballRadius, 32, 32);
  const ballMesh = new THREE.Mesh(ballGeometry, new THREE.MeshBasicMaterial());
  ballMesh.position.y = neckLength + stemLength + ballRadius;

  // Neck (tapered cylinder connecting stem to ball)
  const neckGeometry = new THREE.CylinderGeometry(
    neckRadius, // top (connects to ball)
    stemRadius, // bottom (connects to stem)
    neckLength,
    16
  );
  const neckMesh = new THREE.Mesh(neckGeometry, new THREE.MeshBasicMaterial());
  neckMesh.position.y = stemLength + neckLength / 2;

  // Stem
  const stemGeometry = new THREE.CylinderGeometry(stemRadius, stemRadius, stemLength, 16);
  const stemMesh = new THREE.Mesh(stemGeometry, new THREE.MeshBasicMaterial());
  stemMesh.position.y = stemLength / 2;

  // Base for rod attachment
  const baseSize = stemDiameter * 2;
  const baseHeight = baseSize / 2;
  const baseGeometry = new THREE.BoxGeometry(baseSize, baseHeight, baseSize);
  const baseMesh = new THREE.Mesh(baseGeometry, new THREE.MeshBasicMaterial());
  baseMesh.position.y = -baseHeight / 2;

  // Rod port (hole for frame rod)
  const rodHoleGeometry = new THREE.CylinderGeometry(
    rodDiameter / 2 + 0.2,
    rodDiameter / 2 + 0.2,
    rodInsertionDepth * 2,
    16
  );
  const rodHoleMesh = new THREE.Mesh(rodHoleGeometry, new THREE.MeshBasicMaterial());
  rodHoleMesh.position.y = -baseHeight;

  // CSG operations using three-bvh-csg
  const ballBrush = new Brush(ballGeometry);
  ballBrush.position.copy(ballMesh.position);
  ballBrush.updateMatrixWorld();

  const neckBrush = new Brush(neckGeometry);
  neckBrush.position.copy(neckMesh.position);
  neckBrush.updateMatrixWorld();

  const stemBrush = new Brush(stemGeometry);
  stemBrush.position.copy(stemMesh.position);
  stemBrush.updateMatrixWorld();

  const baseBrush = new Brush(baseGeometry);
  baseBrush.position.copy(baseMesh.position);
  baseBrush.updateMatrixWorld();

  const rodHoleBrush = new Brush(rodHoleGeometry);
  rodHoleBrush.position.copy(rodHoleMesh.position);
  rodHoleBrush.updateMatrixWorld();

  // Union all solid parts
  let result = evaluator.evaluate(ballBrush, neckBrush, ADDITION);
  result = evaluator.evaluate(result, stemBrush, ADDITION);
  result = evaluator.evaluate(result, baseBrush, ADDITION);
  // Subtract rod hole
  result = evaluator.evaluate(result, rodHoleBrush, SUBTRACTION);

  const geometry = result.geometry.clone();
  geometry.computeVertexNormals();
  return geometry;
}

// ============================================
// Socket Part Generation
// ============================================

/**
 * Build the socket part (hollow sphere shell).
 *
 * Structure:
 *    ┌─────────────┐
 *    │  ╭───────╮  │
 *    │ (         ) │  Outer shell
 *    │  ╰───────╯  │
 *    └──────●──────┘
 *           ↑
 *      Opening for ball
 */
export function buildSocketPart(config: SocketPartConfig): THREE.BufferGeometry {
  const {
    ballDiameter,
    ballClearance,
    coverage,
    wallThickness,
    rodDiameter = 6,
    rodInsertionDepth = 15,
  } = config;

  const innerRadius = ballDiameter / 2 + ballClearance;
  const outerRadius = innerRadius + wallThickness;

  // Create outer sphere (partial based on coverage)
  // Coverage 0.5 = hemisphere, 0.85 = nearly complete sphere
  const phiLength = Math.PI * coverage;
  const outerGeometry = new THREE.SphereGeometry(
    outerRadius,
    32,
    32,
    0,
    Math.PI * 2,
    0,
    phiLength
  );
  // Create inner sphere (to hollow out)
  const innerGeometry = new THREE.SphereGeometry(innerRadius, 32, 32);

  // Base block for rod attachment
  const baseSize = outerRadius * 2.5;
  const baseHeight = outerRadius;
  const baseGeometry = new THREE.BoxGeometry(baseSize, baseHeight, baseSize);
  const basePosY = -outerRadius - baseHeight / 2;

  // Rod port
  const rodHoleGeometry = new THREE.CylinderGeometry(
    rodDiameter / 2 + 0.2,
    rodDiameter / 2 + 0.2,
    rodInsertionDepth * 2,
    16
  );
  const rodHolePosY = -outerRadius - baseHeight;

  // CSG operations using three-bvh-csg
  const outerBrush = new Brush(outerGeometry);
  outerBrush.updateMatrixWorld();

  const innerBrush = new Brush(innerGeometry);
  innerBrush.updateMatrixWorld();

  const baseBrush = new Brush(baseGeometry);
  baseBrush.position.y = basePosY;
  baseBrush.updateMatrixWorld();

  const rodHoleBrush = new Brush(rodHoleGeometry);
  rodHoleBrush.position.y = rodHolePosY;
  rodHoleBrush.updateMatrixWorld();

  // Hollow out the sphere, add base, subtract rod hole
  let result = evaluator.evaluate(outerBrush, innerBrush, SUBTRACTION);
  result = evaluator.evaluate(result, baseBrush, ADDITION);
  result = evaluator.evaluate(result, rodHoleBrush, SUBTRACTION);

  const geometry = result.geometry.clone();
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Build a snap-fit socket with flexible slits.
 *
 * Structure:
 *   ┌───────────────┐
 *   │   ╱───────╲   │ ← Slits for flexibility
 *   │  (    ●    )  │
 *   │   ╲───────╱   │
 *   └───────────────┘
 */
export function buildSnapSocket(config: SocketPartConfig): THREE.BufferGeometry {
  const {
    ballDiameter,
    ballClearance,
    coverage,
    wallThickness,
    slitCount = 4,
    slitWidth = 1.5,
    slitLength,
    rodDiameter: _rodDiameter = 6,
    rodInsertionDepth: _rodInsertionDepth = 15,
  } = config;

  // These are passed through to buildSocketPart via socketConfig
  void _rodDiameter;
  void _rodInsertionDepth;

  // Start with regular socket
  const innerRadius = ballDiameter / 2 + ballClearance;
  const outerRadius = innerRadius + wallThickness;
  const effectiveSlitLength = slitLength || outerRadius * coverage * 0.8;

  // Create base socket
  const socketConfig = { ...config };
  const baseSocket = buildSocketPart(socketConfig);
  let resultBrush = new Brush(baseSocket);
  resultBrush.updateMatrixWorld();

  // Add slits radially around the socket using three-bvh-csg
  const slitGeometry = new THREE.BoxGeometry(slitWidth, effectiveSlitLength, wallThickness + 2);

  for (let i = 0; i < slitCount; i++) {
    const angle = (i / slitCount) * Math.PI * 2;
    const slitBrush = new Brush(slitGeometry.clone());

    // Position at the rim of the socket
    const rimRadius = (innerRadius + outerRadius) / 2;
    slitBrush.position.x = Math.cos(angle) * rimRadius;
    slitBrush.position.z = Math.sin(angle) * rimRadius;
    slitBrush.position.y = outerRadius * (1 - coverage) + effectiveSlitLength / 2;
    slitBrush.rotation.y = angle;
    slitBrush.updateMatrixWorld();

    resultBrush = evaluator.evaluate(resultBrush, slitBrush, SUBTRACTION);
  }

  const geometry = resultBrush.geometry.clone();
  geometry.computeVertexNormals();
  return geometry;
}

// ============================================
// Complete Ball Joint Generation
// ============================================

/**
 * Build complete ball joint from BallJointGeometry.
 */
export function buildBallJoint(config: BallJointGeometry): BallJointGeometryResult {
  const {
    ballDiameter,
    ballClearance,
    socketCoverage,
    socketWallThickness,
    ballPart: ballPartConfig,
    socketPart: _socketPartConfig, // Metadata only, not used in geometry
    ballType,
    socketSlitWidth,
  } = config;

  // Build ball part
  const ballPart = buildBallPart({
    ballDiameter,
    stemLength: ballPartConfig.stemLength,
    stemDiameter: ballPartConfig.stemDiameter,
  });

  // Build socket part based on type
  let socketPart: THREE.BufferGeometry;

  const socketConfig: SocketPartConfig = {
    ballDiameter,
    ballClearance,
    coverage: socketCoverage,
    wallThickness: socketWallThickness,
    slitWidth: socketSlitWidth,
  };

  switch (ballType) {
    case 'enclosed':
      socketPart = buildSocketPart({
        ...socketConfig,
        coverage: Math.max(0.7, socketCoverage), // Ensure minimum coverage
      });
      break;

    case 'open':
      socketPart = buildSocketPart({
        ...socketConfig,
        coverage: Math.min(0.65, socketCoverage), // Limit coverage for open type
      });
      break;

    case 'snap':
      socketPart = buildSnapSocket({
        ...socketConfig,
        slitCount: 4,
        slitWidth: socketSlitWidth || 1.5,
      });
      break;

    default:
      socketPart = buildSocketPart(socketConfig);
  }

  return { ballPart, socketPart };
}

// ============================================
// Utility Functions
// ============================================

/**
 * Calculate the maximum cone angle for given socket coverage.
 */
export function calculateMaxConeAngle(coverage: number): number {
  // For a sphere with coverage c, the opening angle is:
  // opening = 2 * acos(2c - 1)
  const openingAngle = 2 * Math.acos(2 * coverage - 1);
  // Cone angle is half the opening angle
  return (openingAngle / 2) * (180 / Math.PI);
}

/**
 * Calculate socket coverage for desired cone angle.
 * Inverse of calculateMaxConeAngle.
 */
export function calculateCoverageForAngle(coneAngleDeg: number): number {
  const coneAngleRad = (coneAngleDeg / 180) * Math.PI;
  // From calculateMaxConeAngle: coneAngle = acos(2c - 1)
  // So: cos(coneAngle) = 2c - 1
  // Therefore: c = (cos(coneAngle) + 1) / 2
  return (Math.cos(coneAngleRad) + 1) / 2;
}

/**
 * Orient ball joint geometry to point in specified direction.
 */
export function orientBallJoint(
  geometry: THREE.BufferGeometry,
  direction: Vector3
): THREE.BufferGeometry {
  const result = geometry.clone();

  // Default orientation is +Y
  const defaultDir = new THREE.Vector3(0, 1, 0);
  const targetDir = new THREE.Vector3(...direction).normalize();

  const quaternion = new THREE.Quaternion();
  quaternion.setFromUnitVectors(defaultDir, targetDir);

  result.applyQuaternion(quaternion);
  return result;
}

/**
 * Check if ball can be inserted into socket (for assembly validation).
 */
export function canAssemble(config: BallJointGeometry): boolean {
  const { ballDiameter, ballClearance, socketCoverage, ballType } = config;

  // For snap-fit, slits allow the socket to flex
  if (ballType === 'snap') return true;

  // For enclosed sockets, ball must fit through opening
  // Opening diameter = ballDiameter * sin(acos(2*coverage - 1))
  const openingFactor = Math.sin(Math.acos(2 * socketCoverage - 1));
  const openingDiameter = (ballDiameter + ballClearance * 2) * openingFactor;

  // Ball can be inserted if opening is larger than ball
  return openingDiameter >= ballDiameter;
}

/**
 * Get print recommendations for ball joint.
 */
export function getBallJointPrintRecommendations(config: BallJointGeometry): string[] {
  const recommendations: string[] = [];

  // Ball part recommendations
  recommendations.push('Print ball part with smooth surface (0.1mm layer height recommended)');
  recommendations.push('Orient ball part with stem down for best surface quality');

  // Socket recommendations based on type
  switch (config.ballType) {
    case 'enclosed':
      recommendations.push('Socket may require support material inside cavity');
      recommendations.push('Consider printing socket in two halves and gluing');
      break;

    case 'open':
      recommendations.push('Socket can be printed without supports');
      recommendations.push('Orient with opening facing up');
      break;

    case 'snap':
      recommendations.push('Print socket with opening facing up');
      recommendations.push('May need to flex slits after printing to break any bridging');
      recommendations.push('Consider TPU for more flexible snap-fit');
      break;
  }

  // Clearance recommendations
  if (config.ballClearance < 0.3) {
    recommendations.push('Warning: Tight clearance may require post-processing');
  }

  return recommendations;
}

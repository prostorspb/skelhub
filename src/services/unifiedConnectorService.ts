/**
 * Unified Connector Service
 *
 * Facade for generating geometry for all connector types:
 * - rigid: Standard connectors (sphere/cube/polygon/hull)
 * - arc: Curved connectors (fillet/bezier)
 * - hinge: Rotational joints (pin/barrel/living)
 * - ball: Ball joints (enclosed/open/snap)
 */

import * as THREE from 'three';
import { buildConnectorMesh } from './connectorCSG';
import { buildArcTubeFromEdge } from './arcGeometry';
import type {
  Connector,
  RigidConnectorGeometry,
  ArcConnectorGeometry,
  HingeConnectorGeometry,
  BallJointGeometry,
  Node,
  Edge,
  RodProfile,
  ArcEdge,
  Vector3,
} from '../types';

// ============================================
// Types
// ============================================

export interface GenerationContext {
  nodes: Record<string, Node>;
  edges: Record<string, Edge>;
  profiles: Record<string, RodProfile>;
  globalTolerance: number;
  globalWallThickness?: number;
  globalInsertionDepth?: number;
  globalGripLength?: number;
}

export interface GeneratedConnector {
  /** Main geometry (for rigid, arc, living hinge) */
  geometry?: THREE.BufferGeometry;
  /** Multiple parts for joints (male, female, pin, ball, socket) */
  parts?: GeneratedPart[];
  /** Warnings during generation */
  warnings: string[];
}

export interface GeneratedPart {
  name: string;
  role: 'male' | 'female' | 'pin' | 'ball' | 'socket' | 'single';
  geometry: THREE.BufferGeometry;
  /** Material hint for printing (e.g., 'TPU' for living hinges) */
  materialHint?: string;
}

// ============================================
// Main Facade
// ============================================

/**
 * Generate geometry for any connector type.
 */
export function generateConnectorGeometry(
  connector: Connector,
  context: GenerationContext
): GeneratedConnector {
  if (!connector.geometry) {
    return { warnings: ['Connector has no geometry defined'] };
  }

  switch (connector.geometry.kind) {
    case 'rigid':
      return generateRigidConnector(connector, connector.geometry, context);
    case 'arc':
      return generateArcConnector(connector, connector.geometry, context);
    case 'hinge':
      return generateHingeConnector(connector, connector.geometry, context);
    case 'ball':
      return generateBallJointConnector(connector, connector.geometry, context);
    default:
      return { warnings: [`Unknown connector geometry kind`] };
  }
}

// ============================================
// Rigid Connector Generation
// ============================================

function generateRigidConnector(
  connector: Connector,
  geometry: RigidConnectorGeometry,
  context: GenerationContext
): GeneratedConnector {
  const warnings: string[] = [];

  // Get primary node (first in list)
  const primaryNodeId = connector.nodeIds[0];
  const node = context.nodes[primaryNodeId];
  if (!node) {
    return { warnings: ['Primary node not found'] };
  }

  // Find connected edges (exclude internal edges for super-connectors)
  const internalEdgeSet = new Set(geometry.internalEdges || []);
  const connectedEdges = Object.values(context.edges).filter(
    (e) =>
      (e.fromNode === primaryNodeId || e.toNode === primaryNodeId ||
       connector.nodeIds.includes(e.fromNode) || connector.nodeIds.includes(e.toNode)) &&
      !internalEdgeSet.has(e.id)
  );

  // Build mesh using existing CSG service
  const bufferGeometry = buildConnectorMesh({
    node,
    connectedEdges,
    nodes: context.nodes,
    profiles: context.profiles,
    coreConfig: geometry.core,
    globalTolerance: context.globalTolerance,
    globalWallThickness: context.globalWallThickness,
    globalInsertionDepth: context.globalInsertionDepth,
    globalGripLength: context.globalGripLength,
  });

  return {
    geometry: bufferGeometry,
    parts: [{ name: 'connector', role: 'single', geometry: bufferGeometry }],
    warnings,
  };
}

// ============================================
// Arc Connector Generation
// ============================================

function generateArcConnector(
  connector: Connector,
  geometry: ArcConnectorGeometry,
  context: GenerationContext
): GeneratedConnector {
  const warnings: string[] = [];

  // Get from/to nodes
  const [fromNodeId, toNodeId] = connector.nodeIds;
  const fromNode = context.nodes[fromNodeId];
  const toNode = context.nodes[toNodeId];

  if (!fromNode || !toNode) {
    return { warnings: ['Arc connector nodes not found'] };
  }

  // Build arc edge structure for compatibility with existing geometry service
  const arcEdge: ArcEdge = {
    id: connector.id,
    type: 'arc',
    fromNode: fromNodeId,
    toNode: toNodeId,
    originalNodeId: geometry.originalNodeId || '',
    radius: geometry.radius,
    controlPoint: geometry.controlPoints?.[0],
    curveType: geometry.curveType,
    printDiameter: geometry.tubeProfile.outerDiameter,
    adjacentEdgeIds: geometry.adjacentEdgeIds || ['', ''],
  };

  // Build tube geometry
  const tubeGeometry = buildArcTubeFromEdge(arcEdge, fromNode, toNode);

  // Add end caps if integrated
  if (geometry.startCap.type === 'integrated' || geometry.endCap.type === 'integrated') {
    // Caps are already part of tube in current implementation
    // Future: add proper cap geometry here
  }

  return {
    geometry: tubeGeometry,
    parts: [{ name: 'arc', role: 'single', geometry: tubeGeometry }],
    warnings,
  };
}

// ============================================
// Hinge Connector Generation
// ============================================

function generateHingeConnector(
  connector: Connector,
  geometry: HingeConnectorGeometry,
  context: GenerationContext
): GeneratedConnector {
  switch (geometry.hingeType) {
    case 'pin':
      return buildPinHinge(connector, geometry, context);
    case 'barrel':
      return buildBarrelHinge(connector, geometry, context);
    case 'living':
      return buildLivingHinge(connector, geometry, context);
    default:
      return { warnings: [`Unknown hinge type: ${geometry.hingeType}`] };
  }
}

function buildPinHinge(
  _connector: Connector,
  geometry: HingeConnectorGeometry,
  _context: GenerationContext
): GeneratedConnector {
  const parts: GeneratedPart[] = [];

  const { pinDiameter, pinClearance, pinLength, axis, malePart, femalePart } = geometry;
  const effectivePinLength = pinLength || 20;

  // Male part (fork with holes)
  const maleGeometry = buildHingeFork({
    pinDiameter,
    pinClearance,
    forkWidth: effectivePinLength,
    wallThickness: malePart.wallThickness,
    axis,
  });
  parts.push({ name: 'hinge_male', role: 'male', geometry: maleGeometry });

  // Female part (barrel with hole)
  const femaleGeometry = buildHingeBarrel({
    pinDiameter,
    pinClearance,
    barrelLength: effectivePinLength * 0.8,
    wallThickness: femalePart.wallThickness,
  });
  parts.push({ name: 'hinge_female', role: 'female', geometry: femaleGeometry });

  // Pin (optional)
  const pinGeometry = new THREE.CylinderGeometry(
    pinDiameter / 2,
    pinDiameter / 2,
    effectivePinLength + 2,
    16
  );
  parts.push({ name: 'hinge_pin', role: 'pin', geometry: pinGeometry });

  return { parts, warnings: [] };
}

function buildBarrelHinge(
  _connector: Connector,
  geometry: HingeConnectorGeometry,
  _context: GenerationContext
): GeneratedConnector {
  const parts: GeneratedPart[] = [];

  const { barrelDiameter = 8, barrelSegments = 3, pinDiameter, pinClearance } = geometry;
  const segmentLength = 8;

  // Alternating barrel segments
  for (let i = 0; i < barrelSegments; i++) {
    const isOdd = i % 2 === 1;
    const segmentGeometry = buildHingeBarrel({
      pinDiameter,
      pinClearance,
      barrelLength: segmentLength,
      wallThickness: (barrelDiameter - pinDiameter) / 2,
    });

    // Translate to position
    segmentGeometry.translate(0, i * (segmentLength + 0.5), 0);

    parts.push({
      name: `barrel_segment_${i}`,
      role: isOdd ? 'female' : 'male',
      geometry: segmentGeometry,
    });
  }

  // Axis pin
  const totalLength = barrelSegments * (segmentLength + 0.5);
  const axisGeometry = new THREE.CylinderGeometry(
    pinDiameter / 2 - pinClearance,
    pinDiameter / 2 - pinClearance,
    totalLength + 4,
    16
  );
  parts.push({ name: 'hinge_axis', role: 'pin', geometry: axisGeometry });

  return { parts, warnings: [] };
}

function buildLivingHinge(
  _connector: Connector,
  geometry: HingeConnectorGeometry,
  _context: GenerationContext
): GeneratedConnector {

  const { livingThickness = 0.4, livingWidth = 10 } = geometry;
  const hingeLength = 20;

  // Living hinge is a single piece with thin flexible section
  const shape = new THREE.Shape();
  const halfWidth = livingWidth / 2;

  // Create profile: thick-thin-thick
  shape.moveTo(-halfWidth, 0);
  shape.lineTo(-halfWidth, hingeLength * 0.4);
  shape.lineTo(-halfWidth * 0.8, hingeLength * 0.4);
  shape.lineTo(-halfWidth * 0.8, hingeLength * 0.6);
  shape.lineTo(-halfWidth, hingeLength * 0.6);
  shape.lineTo(-halfWidth, hingeLength);
  shape.lineTo(halfWidth, hingeLength);
  shape.lineTo(halfWidth, hingeLength * 0.6);
  shape.lineTo(halfWidth * 0.8, hingeLength * 0.6);
  shape.lineTo(halfWidth * 0.8, hingeLength * 0.4);
  shape.lineTo(halfWidth, hingeLength * 0.4);
  shape.lineTo(halfWidth, 0);
  shape.closePath();

  const extrudeSettings = {
    depth: livingThickness,
    bevelEnabled: false,
  };

  const livingGeometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);

  return {
    geometry: livingGeometry,
    parts: [{ name: 'living_hinge', role: 'single', geometry: livingGeometry, materialHint: 'TPU' }],
    warnings: [],
  };
}

// ============================================
// Ball Joint Generation
// ============================================

function generateBallJointConnector(
  _connector: Connector,
  geometry: BallJointGeometry,
  _context: GenerationContext
): GeneratedConnector {
  const parts: GeneratedPart[] = [];

  const { ballDiameter, ballClearance, socketCoverage, socketWallThickness, ballPart } = geometry;

  // Ball part (sphere on stem)
  const ballGeometry = buildBallPart({
    ballDiameter,
    stemLength: ballPart.stemLength,
    stemDiameter: ballPart.stemDiameter,
  });
  parts.push({ name: 'ball', role: 'ball', geometry: ballGeometry });

  // Socket part
  const socketGeometry = buildSocketPart({
    ballDiameter,
    ballClearance,
    coverage: socketCoverage,
    wallThickness: socketWallThickness,
    slitWidth: geometry.socketSlitWidth,
    ballType: geometry.ballType,
  });
  parts.push({ name: 'socket', role: 'socket', geometry: socketGeometry });

  return { parts, warnings: [] };
}

function buildBallPart(config: {
  ballDiameter: number;
  stemLength: number;
  stemDiameter: number;
}): THREE.BufferGeometry {
  const { ballDiameter } = config;

  // Create ball (simplified - full implementation would include stem via CSG)
  const ballGeometry = new THREE.SphereGeometry(ballDiameter / 2, 32, 32);
  ballGeometry.translate(0, ballDiameter / 2, 0);

  return ballGeometry;
}

function buildSocketPart(config: {
  ballDiameter: number;
  ballClearance: number;
  coverage: number;
  wallThickness: number;
  slitWidth?: number;
  ballType: 'enclosed' | 'open' | 'snap';
}): THREE.BufferGeometry {
  const { ballDiameter, ballClearance, coverage, wallThickness } = config;

  const innerRadius = ballDiameter / 2 + ballClearance;
  const outerRadius = innerRadius + wallThickness;

  // Create partial sphere (simplified - full implementation needs CSG for hollowing)
  const socketGeometry = new THREE.SphereGeometry(
    outerRadius,
    32,
    32,
    0,
    Math.PI * 2,
    0,
    Math.PI * coverage
  );

  return socketGeometry;
}

// ============================================
// Hinge Primitive Helpers
// ============================================

function buildHingeFork(config: {
  pinDiameter: number;
  pinClearance: number;
  forkWidth: number;
  wallThickness: number;
  axis: Vector3;
}): THREE.BufferGeometry {
  const { pinDiameter, pinClearance: _pinClearance, forkWidth, wallThickness } = config;
  void _pinClearance; // Will be used when CSG holes are implemented

  // Fork is a box with holes for the pin
  const forkDepth = pinDiameter + wallThickness * 2;
  const forkHeight = pinDiameter + wallThickness * 2;

  const boxGeometry = new THREE.BoxGeometry(forkWidth, forkHeight, forkDepth);

  // Holes would be subtracted via CSG
  // For now return the box
  return boxGeometry;
}

function buildHingeBarrel(config: {
  pinDiameter: number;
  pinClearance: number;
  barrelLength: number;
  wallThickness: number;
}): THREE.BufferGeometry {
  const { pinDiameter, pinClearance, barrelLength, wallThickness } = config;

  const outerRadius = pinDiameter / 2 + wallThickness;
  const _innerRadius = pinDiameter / 2 + pinClearance;
  void _innerRadius; // Will be used when CSG hole is implemented

  // Create outer cylinder
  const outerCylinder = new THREE.CylinderGeometry(
    outerRadius,
    outerRadius,
    barrelLength,
    16
  );

  // Inner hole would be subtracted via CSG
  // For now return outer cylinder
  return outerCylinder;
}

// ============================================
// Export Helpers
// ============================================

/**
 * Convert old ArcEdge to new Connector format.
 */
export function arcEdgeToConnector(
  arcEdge: ArcEdge,
  _connectorConfig: { tolerance: number; wallThickness: number }
): Connector {
  // connectorConfig reserved for future cap/port integration
  return {
    id: arcEdge.id,
    type: 'arc',
    nodeIds: [arcEdge.fromNode, arcEdge.toNode],
    ports: [],
    geometry: {
      kind: 'arc',
      curveType: arcEdge.curveType,
      radius: arcEdge.radius,
      controlPoints: arcEdge.controlPoint ? [arcEdge.controlPoint] : undefined,
      tubeProfile: {
        shape: 'round',
        outerDiameter: arcEdge.printDiameter,
      },
      startCap: { type: 'integrated', insertionDepth: 10, chamfer: 1 },
      endCap: { type: 'integrated', insertionDepth: 10, chamfer: 1 },
      originalNodeId: arcEdge.originalNodeId,
      adjacentEdgeIds: arcEdge.adjacentEdgeIds,
    },
    style: 'simple',
  };
}

/**
 * Convert new Arc Connector back to ArcEdge (for backward compatibility).
 */
export function connectorToArcEdge(connector: Connector): ArcEdge | null {
  if (connector.type !== 'arc' || !connector.geometry || connector.geometry.kind !== 'arc') {
    return null;
  }

  const geometry = connector.geometry as ArcConnectorGeometry;

  return {
    id: connector.id,
    type: 'arc',
    fromNode: connector.nodeIds[0],
    toNode: connector.nodeIds[1],
    originalNodeId: geometry.originalNodeId || '',
    radius: geometry.radius,
    controlPoint: geometry.controlPoints?.[0],
    curveType: geometry.curveType,
    printDiameter: geometry.tubeProfile.outerDiameter,
    adjacentEdgeIds: geometry.adjacentEdgeIds || ['', ''],
  };
}

/**
 * Check if connector produces multiple parts (for export).
 */
export function isMultiPartConnector(connector: Connector): boolean {
  return connector.type === 'hinge' || connector.type === 'ball';
}

/**
 * Get export filenames for connector parts.
 */
export function getConnectorExportFilenames(connector: Connector, index: number): string[] {
  const prefix = `connector_${index}`;

  switch (connector.type) {
    case 'rigid':
      return [`${prefix}.stl`];
    case 'arc':
      return [`arc_${index}.stl`];
    case 'hinge':
      return [
        `hinge_${index}_male.stl`,
        `hinge_${index}_female.stl`,
        `hinge_${index}_pin.stl`,
      ];
    case 'ball':
      return [
        `ball_${index}_ball.stl`,
        `ball_${index}_socket.stl`,
      ];
    default:
      return [`${prefix}.stl`];
  }
}

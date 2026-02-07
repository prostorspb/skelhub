/**
 * Connector CSG Service
 *
 * WORKAROUND: REQ-012 (Connector STL Generation)
 * TODO: Remove when Engine supports connector generation
 *
 * Generates connector geometry using Three.js CSG operations.
 * This is a client-side workaround while SKELCAD Engine connector
 * generation is not available.
 *
 * Structure:
 *   ConnectorMesh = Core UNION Ports SUBTRACT Holes
 */

import * as THREE from 'three';
import { Brush, Evaluator, ADDITION, SUBTRACTION } from 'three-bvh-csg';
import {
  generateConnectorGeometry,
  getPortQuaternion,
  type ConnectorGeometryParams,
  type PortGeometry,
} from './connectorGeometry';

// ============================================
// Types
// ============================================

export interface BuildConnectorParams extends ConnectorGeometryParams {
  // Additional CSG-specific params can be added here
  segments?: number; // Number of segments for cylinders/spheres
}

// ============================================
// Constants
// ============================================

const DEFAULT_SEGMENTS = 32;
const BOOLEAN_EPSILON = 0.001;

// ============================================
// Geometry Collector (Memory Management)
// ============================================

/**
 * Tracks intermediate geometries for proper disposal after CSG operations.
 * Prevents memory leaks from undisposed BufferGeometry instances.
 */
class GeometryCollector {
  private geometries: THREE.BufferGeometry[] = [];

  /** Track a geometry for later disposal */
  track<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geometries.push(geometry);
    return geometry;
  }

  /** Dispose all tracked geometries */
  dispose(): void {
    for (const geometry of this.geometries) {
      geometry.dispose();
    }
    this.geometries = [];
  }

  /** Get count of tracked geometries (for debugging) */
  get count(): number {
    return this.geometries.length;
  }
}

// ============================================
// Main Function
// ============================================

/**
 * Build a complete connector mesh using CSG operations.
 *
 * Algorithm:
 * 1. Create core (sphere/cube)
 * 2. For each port:
 *    a. Create chamfer (cone from core to port)
 *    b. Create shoulder if peg (ring for tube wall)
 *    c. Create port body (cylinder)
 *    d. UNION with core
 * 3. For each sleeve port:
 *    a. Create hole (cylinder)
 *    b. SUBTRACT from result
 * 4. Return BufferGeometry
 *
 * Memory Management:
 * - All intermediate geometries are tracked via GeometryCollector
 * - Disposed after final geometry is cloned
 */
export function buildConnectorMesh(params: BuildConnectorParams): THREE.BufferGeometry {
  const segments = params.segments ?? DEFAULT_SEGMENTS;
  const collector = new GeometryCollector();

  try {
    // 1. Get geometry parameters
    const geometry = generateConnectorGeometry(params);
    const coreRadius = geometry.coreSize / 2;

    // 2. Create CSG evaluator
    const evaluator = new Evaluator();
    evaluator.useGroups = false;

    // 3. Create core brush
    let result = createCoreBrush(geometry.coreType, geometry.coreSize, segments, geometry.coreSides, collector);

    // 4. Add ports (UNION)
    for (const port of geometry.ports) {
      const portBrush = createPortBrush(port, coreRadius, geometry.coreType, segments, collector);
      if (portBrush) {
        const prevResult = result;
        result = evaluator.evaluate(result, portBrush, ADDITION);
        // Track intermediate CSG result geometry (if different from input)
        if (result.geometry !== prevResult.geometry) {
          collector.track(prevResult.geometry);
        }
      }
    }

    // 5. Subtract holes for sleeve ports (SUBTRACTION)
    for (const port of geometry.ports) {
      if (port.portType === 'sleeve' && port.innerDiameter > 0) {
        const holeBrush = createHoleBrush(port, coreRadius, geometry.coreType, segments, collector);
        if (holeBrush) {
          const prevResult = result;
          result = evaluator.evaluate(result, holeBrush, SUBTRACTION);
          // Track intermediate CSG result geometry (if different from input)
          if (result.geometry !== prevResult.geometry) {
            collector.track(prevResult.geometry);
          }
        }
      }
    }

    // 6. Extract and return geometry
    const resultGeometry = result.geometry.clone();
    resultGeometry.computeVertexNormals();

    // Track final result geometry before cloning (will be disposed)
    collector.track(result.geometry);

    return resultGeometry;
  } finally {
    // Dispose all intermediate geometries
    collector.dispose();
  }
}

// ============================================
// Core Creation
// ============================================

function createCoreBrush(
  coreType: 'sphere' | 'cube' | 'polygon',
  coreSize: number,
  segments: number,
  coreSides: number | undefined,
  collector: GeometryCollector
): Brush {
  let geometry: THREE.BufferGeometry;
  const radius = coreSize / 2;

  switch (coreType) {
    case 'cube':
      geometry = collector.track(new THREE.BoxGeometry(coreSize, coreSize, coreSize));
      break;

    case 'polygon':
      geometry = collector.track(new THREE.CylinderGeometry(radius, radius, coreSize * 0.8, coreSides ?? 6));
      break;

    case 'sphere':
    default:
      geometry = collector.track(new THREE.SphereGeometry(radius, segments, segments / 2));
      break;
  }

  return new Brush(geometry);
}

// ============================================
// Port Creation
// ============================================

/**
 * Create a brush for a single port (chamfer + shoulder + body).
 */
function createPortBrush(
  port: PortGeometry,
  coreRadius: number,
  coreType: 'sphere' | 'cube' | 'polygon',
  segments: number,
  collector: GeometryCollector
): Brush | null {
  const evaluator = new Evaluator();
  evaluator.useGroups = false;

  // Get orientation
  const quaternion = getPortQuaternion(port.direction);
  const direction = new THREE.Vector3(port.direction[0], port.direction[1], port.direction[2]);

  // Calculate positions
  const chamferBaseRadius = port.chamferBaseSize / 2;
  const chamferTopRadius = port.chamferTopSize / 2;
  const outerRadius = port.outerDiameter / 2;
  const portSegments = port.profileShape === 'square' ? 4 : segments;

  // Chamfer base offset (where chamfer starts on core surface)
  let chamferBaseOffset: number;
  if (coreType === 'sphere') {
    const r = chamferBaseRadius;
    const R = coreRadius;
    if (r < R) {
      chamferBaseOffset = Math.sqrt(R * R - r * r);
    } else {
      chamferBaseOffset = R * 0.7;
    }
  } else {
    chamferBaseOffset = coreRadius;
  }

  // Position calculations
  const chamferCenter = chamferBaseOffset + port.chamferHeight / 2;
  const portBodyStart = chamferBaseOffset + port.chamferHeight;

  // For peg with shoulder, body starts after shoulder
  const shoulderHeight = port.shoulderHeight > 0 ? port.shoulderHeight : 0;
  const portBodyCenter = portBodyStart + shoulderHeight + port.length / 2;

  // 1. Create chamfer (cone)
  const chamferGeometry = collector.track(new THREE.CylinderGeometry(
    chamferTopRadius,  // top (narrow, towards port)
    chamferBaseRadius, // bottom (wide, at core)
    port.chamferHeight,
    portSegments
  ));

  const chamferBrush = new Brush(chamferGeometry);
  chamferBrush.position.copy(direction.clone().multiplyScalar(chamferCenter));
  chamferBrush.quaternion.copy(quaternion);
  if (port.profileShape === 'square') {
    chamferBrush.rotation.y += Math.PI / 4;
  }
  chamferBrush.updateMatrixWorld(true);

  let result = chamferBrush;

  // 2. Create shoulder (for peg type - tube wall stop)
  if (port.shoulderHeight > 0 && port.shoulderDiameter > 0) {
    const shoulderRadius = port.shoulderDiameter / 2;
    const shoulderCenter = portBodyStart + shoulderHeight / 2;

    const shoulderGeometry = collector.track(new THREE.CylinderGeometry(
      shoulderRadius,
      shoulderRadius,
      shoulderHeight,
      portSegments
    ));

    const shoulderBrush = new Brush(shoulderGeometry);
    shoulderBrush.position.copy(direction.clone().multiplyScalar(shoulderCenter));
    shoulderBrush.quaternion.copy(quaternion);
    if (port.profileShape === 'square') {
      shoulderBrush.rotation.y += Math.PI / 4;
    }
    shoulderBrush.updateMatrixWorld(true);

    const prevResult = result;
    result = evaluator.evaluate(result, shoulderBrush, ADDITION);
    // Track intermediate CSG result geometry
    if (result.geometry !== prevResult.geometry) {
      collector.track(prevResult.geometry);
    }
  }

  // 3. Create port body (cylinder)
  const bodyGeometry = collector.track(new THREE.CylinderGeometry(
    outerRadius,
    outerRadius,
    port.length,
    portSegments
  ));

  const bodyBrush = new Brush(bodyGeometry);
  bodyBrush.position.copy(direction.clone().multiplyScalar(portBodyCenter));
  bodyBrush.quaternion.copy(quaternion);
  if (port.profileShape === 'square') {
    bodyBrush.rotation.y += Math.PI / 4;
  }
  bodyBrush.updateMatrixWorld(true);

  const prevResult = result;
  result = evaluator.evaluate(result, bodyBrush, ADDITION);
  // Track intermediate CSG result geometry
  if (result.geometry !== prevResult.geometry) {
    collector.track(prevResult.geometry);
  }

  return result;
}

// ============================================
// Hole Creation (for Sleeve ports)
// ============================================

/**
 * Create a hole brush for sleeve ports.
 * The hole goes through the entire connector to allow rod insertion.
 */
function createHoleBrush(
  port: PortGeometry,
  coreRadius: number,
  coreType: 'sphere' | 'cube' | 'polygon',
  segments: number,
  collector: GeometryCollector
): Brush | null {
  if (port.innerDiameter <= 0) return null;

  const innerRadius = port.innerDiameter / 2;
  const portSegments = port.profileShape === 'square' ? 4 : segments;

  // Get orientation
  const quaternion = getPortQuaternion(port.direction);
  const direction = new THREE.Vector3(port.direction[0], port.direction[1], port.direction[2]);

  // Calculate hole length (from core center through entire port)
  const chamferBaseRadius = port.chamferBaseSize / 2;
  let chamferBaseOffset: number;
  if (coreType === 'sphere') {
    const r = chamferBaseRadius;
    const R = coreRadius;
    if (r < R) {
      chamferBaseOffset = Math.sqrt(R * R - r * r);
    } else {
      chamferBaseOffset = R * 0.7;
    }
  } else {
    chamferBaseOffset = coreRadius;
  }

  const portEnd = chamferBaseOffset + port.chamferHeight + port.length;
  const holeLength = portEnd + coreRadius + BOOLEAN_EPSILON * 2;
  const holeCenter = holeLength / 2 - coreRadius;

  // Create hole geometry
  const holeGeometry = collector.track(new THREE.CylinderGeometry(
    innerRadius,
    innerRadius,
    holeLength,
    portSegments
  ));

  const holeBrush = new Brush(holeGeometry);
  holeBrush.position.copy(direction.clone().multiplyScalar(holeCenter));
  holeBrush.quaternion.copy(quaternion);
  if (port.profileShape === 'square') {
    holeBrush.rotation.y += Math.PI / 4;
  }
  holeBrush.updateMatrixWorld(true);

  return holeBrush;
}

// ============================================
// Utility Functions
// ============================================

/**
 * Build connector mesh for a specific node.
 * Convenience function that gathers all required data.
 */
export function buildConnectorMeshForNode(
  nodeId: string,
  nodes: Record<string, { id: string; position: [number, number, number] }>,
  edges: Record<string, { id: string; fromNode: string; toNode: string; profileId: string }>,
  profiles: Record<string, { id: string; name: string; outer_diameter: number; wall_thickness?: number; form?: string; shape?: string; sides?: number }>,
  config: {
    coreConfig: { type: 'sphere' | 'cube' | 'polygon' | 'hull' | 'bionic'; size: number; sides?: number };
    tolerance: number;
    wallThickness?: number;
    insertionDepth?: number;
    gripLength?: number;
  }
): THREE.BufferGeometry | null {
  const node = nodes[nodeId];
  if (!node) return null;

  // Find connected edges
  const connectedEdges = Object.values(edges).filter(
    (e) => e.fromNode === nodeId || e.toNode === nodeId
  );

  if (connectedEdges.length === 0) return null;

  // Build connector
  return buildConnectorMesh({
    node: node as any,
    connectedEdges: connectedEdges as any,
    nodes: nodes as any,
    profiles: profiles as any,
    coreConfig: config.coreConfig,
    globalTolerance: config.tolerance,
    globalWallThickness: config.wallThickness,
    globalInsertionDepth: config.insertionDepth,
    globalGripLength: config.gripLength,
  });
}

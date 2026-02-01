/**
 * Factory Helpers
 *
 * Convenience functions for creating complex types.
 */

import type { Vector3 } from './geometry';
import type { Node, Edge, ArcCurveType } from './entities';
import type {
  CoreConfig,
  ClusterMode,
  RigidConnectorGeometry,
  ArcConnectorGeometry,
  HingeConnectorGeometry,
  BallJointGeometry,
  HingePartConfig,
  BallPartConfig,
  SocketPartConfig,
  Connector,
  Port,
  TransitionConfig,
} from './connectors';

// ============================================
// Geometry Factories
// ============================================

/**
 * Create rigid connector geometry.
 */
export function createRigidConnectorGeometry(
  core: CoreConfig,
  options?: {
    clusterMode?: ClusterMode;
    internalEdges?: string[];
  }
): RigidConnectorGeometry {
  return {
    kind: 'rigid',
    core,
    clusterMode: options?.clusterMode,
    internalEdges: options?.internalEdges,
  };
}

/**
 * Create arc connector geometry.
 */
export function createArcConnectorGeometry(
  curveType: ArcCurveType,
  radius: number,
  printDiameter: number,
  options?: {
    controlPoints?: Vector3[];
    originalNodeId?: string;
    adjacentEdgeIds?: [string, string];
    insertionDepth?: number;
    chamfer?: number;
  }
): ArcConnectorGeometry {
  const insertionDepth = options?.insertionDepth ?? 10;
  const chamfer = options?.chamfer ?? 1;

  return {
    kind: 'arc',
    curveType,
    radius,
    controlPoints: options?.controlPoints,
    tubeProfile: {
      shape: 'round',
      outerDiameter: printDiameter,
    },
    startCap: { type: 'integrated', insertionDepth, chamfer },
    endCap: { type: 'integrated', insertionDepth, chamfer },
    originalNodeId: options?.originalNodeId,
    adjacentEdgeIds: options?.adjacentEdgeIds,
  };
}

/**
 * Create hinge connector geometry.
 */
export function createHingeConnectorGeometry(
  hingeType: 'pin' | 'barrel' | 'living',
  axis: Vector3,
  malePart: HingePartConfig,
  femalePart: HingePartConfig,
  options?: {
    pinDiameter?: number;
    pinLength?: number;
    pinClearance?: number;
    barrelDiameter?: number;
    barrelSegments?: number;
    livingThickness?: number;
    livingWidth?: number;
    minAngle?: number;
    maxAngle?: number;
  }
): HingeConnectorGeometry {
  return {
    kind: 'hinge',
    hingeType,
    axis,
    pinDiameter: options?.pinDiameter ?? 4,
    pinLength: options?.pinLength,
    pinClearance: options?.pinClearance ?? 0.3,
    barrelDiameter: options?.barrelDiameter,
    barrelSegments: options?.barrelSegments,
    livingThickness: options?.livingThickness,
    livingWidth: options?.livingWidth,
    minAngle: options?.minAngle ?? -90,
    maxAngle: options?.maxAngle ?? 90,
    malePart,
    femalePart,
  };
}

/**
 * Create ball joint geometry.
 */
export function createBallJointGeometry(
  ballType: 'enclosed' | 'open' | 'snap',
  ballPart: BallPartConfig,
  socketPart: SocketPartConfig,
  options?: {
    ballDiameter?: number;
    ballClearance?: number;
    socketCoverage?: number;
    socketWallThickness?: number;
    socketSlitWidth?: number;
    coneAngle?: number;
  }
): BallJointGeometry {
  return {
    kind: 'ball',
    ballType,
    ballDiameter: options?.ballDiameter ?? 12,
    ballClearance: options?.ballClearance ?? 0.4,
    socketCoverage: options?.socketCoverage ?? 0.65,
    socketWallThickness: options?.socketWallThickness ?? 2,
    socketSlitWidth: options?.socketSlitWidth,
    coneAngle: options?.coneAngle ?? 45,
    ballPart,
    socketPart,
  };
}

// ============================================
// Entity Factories
// ============================================

let nodeCounter = 0;
let edgeCounter = 0;
let connectorCounter = 0;

/**
 * Reset ID counters (for testing).
 */
export function resetCounters(): void {
  nodeCounter = 0;
  edgeCounter = 0;
  connectorCounter = 0;
}

/**
 * Create a node.
 */
export function createNode(
  position: Vector3,
  options?: {
    id?: string;
    connectorId?: string;
    layer?: 'skeleton' | 'bridge' | 'shell';
  }
): Node {
  return {
    id: options?.id ?? `n${++nodeCounter}`,
    position,
    connectorId: options?.connectorId,
    layer: options?.layer,
  };
}

/**
 * Create an edge.
 */
export function createEdge(
  fromNode: string,
  toNode: string,
  profileId: string,
  options?: {
    id?: string;
    type?: 'straight' | 'arc';
    layer?: 'skeleton' | 'bridge' | 'shell';
  }
): Edge {
  return {
    id: options?.id ?? `e${++edgeCounter}`,
    fromNode,
    toNode,
    profileId,
    type: options?.type,
    layer: options?.layer,
  };
}

/**
 * Create a rigid connector.
 */
export function createRigidConnector(
  nodeIds: string[],
  ports: Port[],
  core: CoreConfig,
  options?: {
    id?: string;
    style?: 'simple' | 'primitive' | 'bionic';
    clusterMode?: ClusterMode;
    internalEdges?: string[];
  }
): Connector {
  return {
    id: options?.id ?? `c${++connectorCounter}`,
    type: 'rigid',
    nodeIds,
    ports,
    geometry: createRigidConnectorGeometry(core, {
      clusterMode: options?.clusterMode,
      internalEdges: options?.internalEdges,
    }),
    style: options?.style ?? 'simple',
  };
}

/**
 * Create a port.
 */
export function createPort(
  direction: Vector3,
  rodProfileId: string,
  connectedEdgeId: string,
  options?: {
    id?: string;
    insertionDepth?: number;
    gripLength?: number;
    neckLength?: number;
    clearance?: number;
    chamferEntry?: number;
    portType?: 'external_sleeve' | 'internal_peg';
    transition?: TransitionConfig;
  }
): Port {
  const insertionDepth = options?.insertionDepth ?? 10;

  return {
    id: options?.id ?? `p${Math.random().toString(36).slice(2, 8)}`,
    direction,
    portType: {
      kind: 'rod',
      type: options?.portType ?? 'external_sleeve',
      rodProfileId,
      connectedEdgeId,
      insertionDepth,
      gripLength: options?.gripLength ?? insertionDepth,
      neckLength: options?.neckLength ?? 5,
      clearance: options?.clearance ?? 0.2,
      chamferEntry: options?.chamferEntry ?? 1,
    },
    transition: options?.transition ?? { type: 'chamfer', radius: 1 },
    connectedEdgeId,
  };
}

// ============================================
// Part Factories
// ============================================

/**
 * Create hinge part config.
 */
export function createHingePart(
  nodeId: string,
  options?: {
    portIntegration?: 'sleeve' | 'peg' | 'direct';
    wallThickness?: number;
  }
): HingePartConfig {
  return {
    nodeId,
    portIntegration: options?.portIntegration ?? 'sleeve',
    wallThickness: options?.wallThickness ?? 2,
  };
}

/**
 * Create ball part config.
 */
export function createBallPart(
  nodeId: string,
  options?: {
    stemLength?: number;
    stemDiameter?: number;
    portType?: 'sleeve' | 'peg';
  }
): BallPartConfig {
  return {
    nodeId,
    stemLength: options?.stemLength ?? 10,
    stemDiameter: options?.stemDiameter ?? 6,
    portType: options?.portType ?? 'sleeve',
  };
}

/**
 * Create socket part config.
 */
export function createSocketPart(
  nodeId: string,
  options?: {
    mountType?: 'flush' | 'offset';
    offsetDistance?: number;
    portType?: 'sleeve' | 'peg';
  }
): SocketPartConfig {
  return {
    nodeId,
    mountType: options?.mountType ?? 'flush',
    offsetDistance: options?.offsetDistance,
    portType: options?.portType ?? 'sleeve',
  };
}

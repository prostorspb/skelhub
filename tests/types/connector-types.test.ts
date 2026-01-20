/**
 * Connector Type Tests
 *
 * Tests for unified connector types and discriminated unions.
 */

import { describe, it, expect } from 'vitest';
import type {
  Connector,
  ConnectorGeometry,
  RigidConnectorGeometry,
  ArcConnectorGeometry,
  HingeConnectorGeometry,
  BallJointGeometry,
} from '../../src/types';
import {
  isRigidConnector,
  isArcConnector,
  isHingeConnector,
  isBallJointConnector,
  isSuperConnector,
  createRigidConnectorGeometry,
  createArcConnectorGeometry,
  createHingeConnectorGeometry,
  createBallJointGeometry,
} from '../../src/types';

describe('Connector Type Guards', () => {
  const rigidConnector: Connector = {
    id: 'c1',
    type: 'rigid',
    nodeIds: ['n1'],
    ports: [],
    geometry: {
      kind: 'rigid',
      core: { type: 'sphere', size: 15 },
    },
    style: 'simple',
  };

  const arcConnector: Connector = {
    id: 'c2',
    type: 'arc',
    nodeIds: ['n1', 'n2'],
    ports: [],
    geometry: {
      kind: 'arc',
      curveType: 'fillet',
      radius: 20,
      tubeProfile: { shape: 'round', outerDiameter: 8 },
      startCap: { type: 'integrated', insertionDepth: 10, chamfer: 1 },
      endCap: { type: 'integrated', insertionDepth: 10, chamfer: 1 },
    },
    style: 'simple',
  };

  const hingeConnector: Connector = {
    id: 'c3',
    type: 'hinge',
    nodeIds: ['n1', 'n2'],
    ports: [],
    geometry: {
      kind: 'hinge',
      hingeType: 'pin',
      axis: [0, 0, 1],
      pinDiameter: 4,
      pinClearance: 0.3,
      minAngle: -90,
      maxAngle: 90,
      malePart: { nodeId: 'n1', portIntegration: 'sleeve', wallThickness: 2 },
      femalePart: { nodeId: 'n2', portIntegration: 'sleeve', wallThickness: 2 },
    },
    style: 'simple',
  };

  const ballConnector: Connector = {
    id: 'c4',
    type: 'ball',
    nodeIds: ['n1', 'n2'],
    ports: [],
    geometry: {
      kind: 'ball',
      ballType: 'snap',
      ballDiameter: 12,
      ballClearance: 0.4,
      socketCoverage: 0.65,
      socketWallThickness: 2,
      coneAngle: 45,
      ballPart: { nodeId: 'n1', stemLength: 10, stemDiameter: 6, portType: 'sleeve' },
      socketPart: { nodeId: 'n2', mountType: 'flush', portType: 'sleeve' },
    },
    style: 'simple',
  };

  describe('isRigidConnector', () => {
    it('returns true for rigid connector', () => {
      expect(isRigidConnector(rigidConnector)).toBe(true);
    });

    it('returns false for non-rigid connectors', () => {
      expect(isRigidConnector(arcConnector)).toBe(false);
      expect(isRigidConnector(hingeConnector)).toBe(false);
      expect(isRigidConnector(ballConnector)).toBe(false);
    });
  });

  describe('isArcConnector', () => {
    it('returns true for arc connector', () => {
      expect(isArcConnector(arcConnector)).toBe(true);
    });

    it('returns false for non-arc connectors', () => {
      expect(isArcConnector(rigidConnector)).toBe(false);
      expect(isArcConnector(hingeConnector)).toBe(false);
      expect(isArcConnector(ballConnector)).toBe(false);
    });
  });

  describe('isHingeConnector', () => {
    it('returns true for hinge connector', () => {
      expect(isHingeConnector(hingeConnector)).toBe(true);
    });

    it('returns false for non-hinge connectors', () => {
      expect(isHingeConnector(rigidConnector)).toBe(false);
      expect(isHingeConnector(arcConnector)).toBe(false);
      expect(isHingeConnector(ballConnector)).toBe(false);
    });
  });

  describe('isBallJointConnector', () => {
    it('returns true for ball joint connector', () => {
      expect(isBallJointConnector(ballConnector)).toBe(true);
    });

    it('returns false for non-ball joint connectors', () => {
      expect(isBallJointConnector(rigidConnector)).toBe(false);
      expect(isBallJointConnector(arcConnector)).toBe(false);
      expect(isBallJointConnector(hingeConnector)).toBe(false);
    });
  });

  describe('isSuperConnector', () => {
    it('returns false for single-node rigid connector', () => {
      expect(isSuperConnector(rigidConnector)).toBe(false);
    });

    it('returns true for multi-node rigid connector', () => {
      const superConnector: Connector = {
        ...rigidConnector,
        nodeIds: ['n1', 'n2', 'n3'],
        geometry: {
          kind: 'rigid',
          core: { type: 'hull', size: 30 },
          clusterMode: 'auto',
          internalEdges: ['e1', 'e2'],
        },
      };
      expect(isSuperConnector(superConnector)).toBe(true);
    });

    it('returns false for non-rigid connectors even with multiple nodes', () => {
      expect(isSuperConnector(arcConnector)).toBe(false);
      expect(isSuperConnector(hingeConnector)).toBe(false);
      expect(isSuperConnector(ballConnector)).toBe(false);
    });
  });
});

describe('Connector Geometry Factories', () => {
  describe('createRigidConnectorGeometry', () => {
    it('creates rigid geometry with sphere core', () => {
      const geometry = createRigidConnectorGeometry({
        type: 'sphere',
        size: 15,
      });

      expect(geometry.kind).toBe('rigid');
      expect(geometry.core.type).toBe('sphere');
      expect(geometry.core.size).toBe(15);
    });

    it('creates super-connector geometry with hull core', () => {
      const geometry = createRigidConnectorGeometry(
        { type: 'hull', size: 30 },
        { clusterMode: 'auto', internalEdges: ['e1', 'e2'] }
      );

      expect(geometry.kind).toBe('rigid');
      expect(geometry.core.type).toBe('hull');
      expect(geometry.clusterMode).toBe('auto');
      expect(geometry.internalEdges).toEqual(['e1', 'e2']);
    });
  });

  describe('createArcConnectorGeometry', () => {
    it('creates arc geometry with fillet curve', () => {
      const geometry = createArcConnectorGeometry('fillet', 20, 8);

      expect(geometry.kind).toBe('arc');
      expect(geometry.curveType).toBe('fillet');
      expect(geometry.radius).toBe(20);
      expect(geometry.tubeProfile.outerDiameter).toBe(8);
      expect(geometry.startCap.type).toBe('integrated');
      expect(geometry.endCap.type).toBe('integrated');
    });

    it('creates arc geometry with custom options', () => {
      const geometry = createArcConnectorGeometry('bezier', 30, 10, {
        controlPoints: [[0, 10, 0]],
        originalNodeId: 'n1',
        adjacentEdgeIds: ['e1', 'e2'],
        insertionDepth: 15,
        chamfer: 2,
      });

      expect(geometry.curveType).toBe('bezier');
      expect(geometry.controlPoints).toEqual([[0, 10, 0]]);
      expect(geometry.originalNodeId).toBe('n1');
      expect(geometry.adjacentEdgeIds).toEqual(['e1', 'e2']);
      expect(geometry.startCap.insertionDepth).toBe(15);
      expect(geometry.startCap.chamfer).toBe(2);
    });
  });

  describe('createHingeConnectorGeometry', () => {
    it('creates pin hinge geometry', () => {
      const geometry = createHingeConnectorGeometry(
        'pin',
        [0, 0, 1],
        { nodeId: 'n1', portIntegration: 'sleeve', wallThickness: 2 },
        { nodeId: 'n2', portIntegration: 'sleeve', wallThickness: 2 }
      );

      expect(geometry.kind).toBe('hinge');
      expect(geometry.hingeType).toBe('pin');
      expect(geometry.axis).toEqual([0, 0, 1]);
      expect(geometry.malePart.nodeId).toBe('n1');
      expect(geometry.femalePart.nodeId).toBe('n2');
    });

    it('creates hinge with custom parameters', () => {
      const geometry = createHingeConnectorGeometry(
        'barrel',
        [1, 0, 0],
        { nodeId: 'n1', portIntegration: 'peg', wallThickness: 3 },
        { nodeId: 'n2', portIntegration: 'peg', wallThickness: 3 },
        { pinDiameter: 6, pinClearance: 0.4, minAngle: -180, maxAngle: 180 }
      );

      expect(geometry.hingeType).toBe('barrel');
      expect(geometry.pinDiameter).toBe(6);
      expect(geometry.pinClearance).toBe(0.4);
      expect(geometry.minAngle).toBe(-180);
      expect(geometry.maxAngle).toBe(180);
    });
  });

  describe('createBallJointGeometry', () => {
    it('creates snap ball joint geometry', () => {
      const geometry = createBallJointGeometry(
        'snap',
        { nodeId: 'n1', stemLength: 10, stemDiameter: 6, portType: 'sleeve' },
        { nodeId: 'n2', mountType: 'flush', portType: 'sleeve' }
      );

      expect(geometry.kind).toBe('ball');
      expect(geometry.ballType).toBe('snap');
      expect(geometry.ballPart.nodeId).toBe('n1');
      expect(geometry.socketPart.nodeId).toBe('n2');
    });

    it('creates enclosed ball joint with custom parameters', () => {
      const geometry = createBallJointGeometry(
        'enclosed',
        { nodeId: 'n1', stemLength: 15, stemDiameter: 8, portType: 'peg' },
        { nodeId: 'n2', mountType: 'offset', offsetDistance: 5, portType: 'peg' },
        {
          ballDiameter: 16,
          ballClearance: 0.5,
          socketCoverage: 0.8,
          socketWallThickness: 3,
          coneAngle: 30,
        }
      );

      expect(geometry.ballType).toBe('enclosed');
      expect(geometry.ballDiameter).toBe(16);
      expect(geometry.ballClearance).toBe(0.5);
      expect(geometry.socketCoverage).toBe(0.8);
      expect(geometry.socketWallThickness).toBe(3);
      expect(geometry.coneAngle).toBe(30);
    });
  });
});

describe('Discriminated Union Exhaustiveness', () => {
  function processConnectorGeometry(geometry: ConnectorGeometry): string {
    switch (geometry.kind) {
      case 'rigid':
        return `rigid:${geometry.core.type}`;
      case 'arc':
        return `arc:${geometry.curveType}`;
      case 'hinge':
        return `hinge:${geometry.hingeType}`;
      case 'ball':
        return `ball:${geometry.ballType}`;
      default:
        // TypeScript will error if a case is missing
        const _exhaustive: never = geometry;
        return _exhaustive;
    }
  }

  it('handles all geometry kinds', () => {
    const rigid: RigidConnectorGeometry = {
      kind: 'rigid',
      core: { type: 'sphere', size: 15 },
    };
    expect(processConnectorGeometry(rigid)).toBe('rigid:sphere');

    const arc: ArcConnectorGeometry = {
      kind: 'arc',
      curveType: 'fillet',
      radius: 20,
      tubeProfile: { shape: 'round', outerDiameter: 8 },
      startCap: { type: 'integrated', insertionDepth: 10, chamfer: 1 },
      endCap: { type: 'integrated', insertionDepth: 10, chamfer: 1 },
    };
    expect(processConnectorGeometry(arc)).toBe('arc:fillet');

    const hinge: HingeConnectorGeometry = {
      kind: 'hinge',
      hingeType: 'barrel',
      axis: [0, 0, 1],
      pinDiameter: 4,
      pinClearance: 0.3,
      minAngle: 0,
      maxAngle: 180,
      malePart: { nodeId: 'n1', portIntegration: 'sleeve', wallThickness: 2 },
      femalePart: { nodeId: 'n2', portIntegration: 'sleeve', wallThickness: 2 },
    };
    expect(processConnectorGeometry(hinge)).toBe('hinge:barrel');

    const ball: BallJointGeometry = {
      kind: 'ball',
      ballType: 'open',
      ballDiameter: 12,
      ballClearance: 0.4,
      socketCoverage: 0.55,
      socketWallThickness: 2,
      coneAngle: 60,
      ballPart: { nodeId: 'n1', stemLength: 10, stemDiameter: 6, portType: 'sleeve' },
      socketPart: { nodeId: 'n2', mountType: 'flush', portType: 'sleeve' },
    };
    expect(processConnectorGeometry(ball)).toBe('ball:open');
  });
});

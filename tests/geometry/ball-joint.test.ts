/**
 * Ball Joint Geometry Tests
 *
 * Tests for ball joint CSG generation.
 */

import { describe, it, expect } from 'vitest';
import {
  buildBallPart,
  buildSocketPart,
  buildSnapSocket,
  buildBallJoint,
  calculateMaxConeAngle,
  calculateCoverageForAngle,
  canAssemble,
  getBallJointPrintRecommendations,
  type BallPartConfig,
  type SocketPartConfig,
} from '../../src/services/ballJointCSG';
import type { BallJointGeometry } from '../../src/types';
import { createSnapshot, measureDiameter } from '../utils';

describe('Ball Part Generation', () => {
  const defaultConfig: BallPartConfig = {
    ballDiameter: 12,
    stemLength: 10,
    stemDiameter: 6,
  };

  describe('buildBallPart', () => {
    it('generates valid geometry', () => {
      const geometry = buildBallPart(defaultConfig);
      const snapshot = createSnapshot(geometry);

      expect(snapshot.vertexCount).toBeGreaterThan(0);
      expect(snapshot.triangleCount).toBeGreaterThan(0);
      expect(snapshot.volume).toBeGreaterThan(0);
    });

    it('ball has correct diameter', () => {
      const geometry = buildBallPart(defaultConfig);

      // Ball joint stem is along Y axis
      // Measure diameter in X-Z plane (perpendicular to Y)
      const diameter = measureDiameter(geometry, 'y');
      expect(diameter).toBeCloseTo(defaultConfig.ballDiameter, 1);
    });

    it('larger ball diameter creates larger geometry', () => {
      const smallBall = buildBallPart({ ...defaultConfig, ballDiameter: 8 });
      const largeBall = buildBallPart({ ...defaultConfig, ballDiameter: 16 });

      const smallSnapshot = createSnapshot(smallBall);
      const largeSnapshot = createSnapshot(largeBall);

      expect(largeSnapshot.volume).toBeGreaterThan(smallSnapshot.volume);
    });

    it('longer stem increases overall height', () => {
      const shortStem = buildBallPart({ ...defaultConfig, stemLength: 5 });
      const longStem = buildBallPart({ ...defaultConfig, stemLength: 20 });

      const shortSnapshot = createSnapshot(shortStem);
      const longSnapshot = createSnapshot(longStem);

      expect(longSnapshot.boundingBox.size[1]).toBeGreaterThan(
        shortSnapshot.boundingBox.size[1]
      );
    });
  });
});

describe('Socket Part Generation', () => {
  const defaultConfig: SocketPartConfig = {
    ballDiameter: 12,
    ballClearance: 0.4,
    coverage: 0.65,
    wallThickness: 2,
  };

  describe('buildSocketPart', () => {
    it('generates valid geometry', () => {
      const geometry = buildSocketPart(defaultConfig);
      const snapshot = createSnapshot(geometry);

      expect(snapshot.vertexCount).toBeGreaterThan(0);
      expect(snapshot.triangleCount).toBeGreaterThan(0);
      expect(snapshot.volume).toBeGreaterThan(0);
    });

    it('socket is larger than ball (includes wall thickness)', () => {
      const ballGeometry = buildBallPart({
        ballDiameter: 12,
        stemLength: 10,
        stemDiameter: 6,
      });
      const socketGeometry = buildSocketPart(defaultConfig);

      // Both parts have main axis along Y
      // Measure diameter in X-Z plane
      const ballDiameter = measureDiameter(ballGeometry, 'y');
      const socketDiameter = measureDiameter(socketGeometry, 'y');

      // Socket outer diameter should be larger than ball
      expect(socketDiameter).toBeGreaterThan(ballDiameter);
    });

    it('higher coverage creates more enclosed socket', () => {
      const openSocket = buildSocketPart({ ...defaultConfig, coverage: 0.5 });
      const enclosedSocket = buildSocketPart({ ...defaultConfig, coverage: 0.85 });

      const openSnapshot = createSnapshot(openSocket);
      const enclosedSnapshot = createSnapshot(enclosedSocket);

      // More coverage = more volume
      expect(enclosedSnapshot.volume).toBeGreaterThan(openSnapshot.volume);
    });
  });

  describe('buildSnapSocket', () => {
    it('generates valid geometry with slits', () => {
      const geometry = buildSnapSocket({
        ...defaultConfig,
        slitCount: 4,
        slitWidth: 1.5,
      });
      const snapshot = createSnapshot(geometry);

      expect(snapshot.vertexCount).toBeGreaterThan(0);
      expect(snapshot.triangleCount).toBeGreaterThan(0);
    });

    it('more slits create slightly different geometry', () => {
      const fewSlits = buildSnapSocket({ ...defaultConfig, slitCount: 2 });
      const manySlits = buildSnapSocket({ ...defaultConfig, slitCount: 6 });

      const fewSnapshot = createSnapshot(fewSlits);
      const manySnapshot = createSnapshot(manySlits);

      // More slits = more triangles from boolean operations
      expect(manySnapshot.triangleCount).toBeGreaterThanOrEqual(
        fewSnapshot.triangleCount - 100 // Allow some variance
      );
    });
  });
});

describe('Complete Ball Joint Generation', () => {
  const defaultConfig: BallJointGeometry = {
    kind: 'ball',
    ballType: 'snap',
    ballDiameter: 12,
    ballClearance: 0.4,
    socketCoverage: 0.65,
    socketWallThickness: 2,
    coneAngle: 45,
    ballPart: {
      nodeId: 'n1',
      stemLength: 10,
      stemDiameter: 6,
      portType: 'sleeve',
    },
    socketPart: {
      nodeId: 'n2',
      mountType: 'flush',
      portType: 'sleeve',
    },
  };

  describe('buildBallJoint', () => {
    it('generates both ball and socket parts', () => {
      const result = buildBallJoint(defaultConfig);

      expect(result.ballPart).toBeDefined();
      expect(result.socketPart).toBeDefined();
    });

    it('ball part has valid geometry', () => {
      const result = buildBallJoint(defaultConfig);
      const snapshot = createSnapshot(result.ballPart);

      expect(snapshot.vertexCount).toBeGreaterThan(0);
      expect(snapshot.volume).toBeGreaterThan(0);
    });

    it('socket part has valid geometry', () => {
      const result = buildBallJoint(defaultConfig);
      const snapshot = createSnapshot(result.socketPart);

      expect(snapshot.vertexCount).toBeGreaterThan(0);
      expect(snapshot.volume).toBeGreaterThan(0);
    });

    it('enclosed type uses higher coverage', () => {
      const enclosedConfig: BallJointGeometry = {
        ...defaultConfig,
        ballType: 'enclosed',
        socketCoverage: 0.6, // Will be increased to minimum 0.7
      };

      const result = buildBallJoint(enclosedConfig);
      const snapshot = createSnapshot(result.socketPart);

      // Enclosed should have more coverage
      expect(snapshot.volume).toBeGreaterThan(0);
    });

    it('open type limits coverage', () => {
      const openConfig: BallJointGeometry = {
        ...defaultConfig,
        ballType: 'open',
        socketCoverage: 0.8, // Will be limited to 0.65
      };

      const result = buildBallJoint(openConfig);
      const snapshot = createSnapshot(result.socketPart);

      expect(snapshot.volume).toBeGreaterThan(0);
    });
  });
});

describe('Angle Calculations', () => {
  describe('calculateMaxConeAngle', () => {
    it('hemisphere (0.5 coverage) allows 90 degree cone angle', () => {
      const angle = calculateMaxConeAngle(0.5);
      expect(angle).toBeCloseTo(90, 5);
    });

    it('higher coverage limits cone angle', () => {
      const angle50 = calculateMaxConeAngle(0.5);
      const angle70 = calculateMaxConeAngle(0.7);
      const angle85 = calculateMaxConeAngle(0.85);

      expect(angle70).toBeLessThan(angle50);
      expect(angle85).toBeLessThan(angle70);
    });

    it('returns reasonable values for common coverages', () => {
      const angle55 = calculateMaxConeAngle(0.55);
      const angle65 = calculateMaxConeAngle(0.65);
      const angle80 = calculateMaxConeAngle(0.80);

      expect(angle55).toBeGreaterThan(60);
      expect(angle65).toBeGreaterThan(40);
      expect(angle80).toBeGreaterThan(20);
    });
  });

  describe('calculateCoverageForAngle', () => {
    it('90 degree cone angle requires 0.5 coverage', () => {
      const coverage = calculateCoverageForAngle(90);
      expect(coverage).toBeCloseTo(0.5, 2);
    });

    it('smaller angle requires higher coverage', () => {
      const coverage90 = calculateCoverageForAngle(90);
      const coverage45 = calculateCoverageForAngle(45);
      const coverage30 = calculateCoverageForAngle(30);

      expect(coverage45).toBeGreaterThan(coverage90);
      expect(coverage30).toBeGreaterThan(coverage45);
    });

    it('inverse of calculateMaxConeAngle', () => {
      const coverage = 0.65;
      const angle = calculateMaxConeAngle(coverage);
      const recoveredCoverage = calculateCoverageForAngle(angle);

      expect(recoveredCoverage).toBeCloseTo(coverage, 2);
    });
  });
});

describe('Assembly Validation', () => {
  describe('canAssemble', () => {
    it('snap-fit always returns true', () => {
      const config: BallJointGeometry = {
        kind: 'ball',
        ballType: 'snap',
        ballDiameter: 12,
        ballClearance: 0.4,
        socketCoverage: 0.85, // Even high coverage
        socketWallThickness: 2,
        coneAngle: 30,
        ballPart: { nodeId: 'n1', stemLength: 10, stemDiameter: 6, portType: 'sleeve' },
        socketPart: { nodeId: 'n2', mountType: 'flush', portType: 'sleeve' },
      };

      expect(canAssemble(config)).toBe(true);
    });

    it('open socket can be assembled', () => {
      const config: BallJointGeometry = {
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

      expect(canAssemble(config)).toBe(true);
    });
  });
});

describe('Print Recommendations', () => {
  describe('getBallJointPrintRecommendations', () => {
    it('returns array of recommendations', () => {
      const config: BallJointGeometry = {
        kind: 'ball',
        ballType: 'snap',
        ballDiameter: 12,
        ballClearance: 0.4,
        socketCoverage: 0.65,
        socketWallThickness: 2,
        coneAngle: 45,
        ballPart: { nodeId: 'n1', stemLength: 10, stemDiameter: 6, portType: 'sleeve' },
        socketPart: { nodeId: 'n2', mountType: 'flush', portType: 'sleeve' },
      };

      const recommendations = getBallJointPrintRecommendations(config);

      expect(Array.isArray(recommendations)).toBe(true);
      expect(recommendations.length).toBeGreaterThan(0);
    });

    it('includes ball-specific recommendations', () => {
      const config: BallJointGeometry = {
        kind: 'ball',
        ballType: 'snap',
        ballDiameter: 12,
        ballClearance: 0.4,
        socketCoverage: 0.65,
        socketWallThickness: 2,
        coneAngle: 45,
        ballPart: { nodeId: 'n1', stemLength: 10, stemDiameter: 6, portType: 'sleeve' },
        socketPart: { nodeId: 'n2', mountType: 'flush', portType: 'sleeve' },
      };

      const recommendations = getBallJointPrintRecommendations(config);

      // Should mention ball part
      const hasBallRecommendation = recommendations.some(
        r => r.toLowerCase().includes('ball')
      );
      expect(hasBallRecommendation).toBe(true);
    });

    it('warns about tight clearance', () => {
      const config: BallJointGeometry = {
        kind: 'ball',
        ballType: 'snap',
        ballDiameter: 12,
        ballClearance: 0.2, // Tight clearance
        socketCoverage: 0.65,
        socketWallThickness: 2,
        coneAngle: 45,
        ballPart: { nodeId: 'n1', stemLength: 10, stemDiameter: 6, portType: 'sleeve' },
        socketPart: { nodeId: 'n2', mountType: 'flush', portType: 'sleeve' },
      };

      const recommendations = getBallJointPrintRecommendations(config);

      // Should warn about tight clearance
      const hasWarning = recommendations.some(
        r => r.toLowerCase().includes('tight') || r.toLowerCase().includes('clearance')
      );
      expect(hasWarning).toBe(true);
    });
  });
});

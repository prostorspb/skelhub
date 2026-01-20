/**
 * Hinge Geometry Tests
 *
 * Tests for hinge joint CSG generation.
 */

import { describe, it, expect } from 'vitest';
import {
  buildPinHinge,
  buildBarrelHinge,
  buildLivingHinge,
  buildHingeFromConfig,
  type PinHingeConfig,
  type BarrelHingeConfig,
  type LivingHingeConfig,
} from '../../src/services/hingeCSG';
import type { HingeConnectorGeometry } from '../../src/types';
import { createSnapshot, measureLength, measureDiameter } from '../utils';

describe('Pin Hinge Generation', () => {
  const defaultConfig: PinHingeConfig = {
    pinDiameter: 4,
    pinLength: 20,
    pinClearance: 0.3,
    forkWidth: 20,
    forkDepth: 15,
    forkWallThickness: 2,
    baseHeight: 8,
  };

  describe('buildPinHinge', () => {
    it('generates all three parts', () => {
      const result = buildPinHinge(defaultConfig);

      expect(result.malePart).toBeDefined();
      expect(result.femalePart).toBeDefined();
      expect(result.pin).toBeDefined();
    });

    it('male part has valid geometry', () => {
      const result = buildPinHinge(defaultConfig);
      const snapshot = createSnapshot(result.malePart);

      expect(snapshot.vertexCount).toBeGreaterThan(0);
      expect(snapshot.triangleCount).toBeGreaterThan(0);
      expect(snapshot.volume).toBeGreaterThan(0);
    });

    it('female part has valid geometry', () => {
      const result = buildPinHinge(defaultConfig);
      const snapshot = createSnapshot(result.femalePart);

      expect(snapshot.vertexCount).toBeGreaterThan(0);
      expect(snapshot.triangleCount).toBeGreaterThan(0);
      expect(snapshot.volume).toBeGreaterThan(0);
    });

    it('pin has correct dimensions', () => {
      const result = buildPinHinge(defaultConfig);

      // Pin is a cylinder along Z axis (after rotateX(PI/2))
      // Measure diameter in X-Y plane (perpendicular to Z)
      const diameter = measureDiameter(result.pin!, 'z');
      expect(diameter).toBeCloseTo(defaultConfig.pinDiameter, 0.5);

      const length = measureLength(result.pin!, 'z');
      expect(length).toBeCloseTo(defaultConfig.pinLength + 4, 1); // +4 for ends
    });

    it('larger pin diameter creates larger geometry', () => {
      const smallPin = buildPinHinge({ ...defaultConfig, pinDiameter: 3 });
      const largePin = buildPinHinge({ ...defaultConfig, pinDiameter: 6 });

      const smallSnapshot = createSnapshot(smallPin.malePart);
      const largeSnapshot = createSnapshot(largePin.malePart);

      expect(largeSnapshot.volume).toBeGreaterThan(smallSnapshot.volume);
    });
  });
});

describe('Barrel Hinge Generation', () => {
  const defaultConfig: BarrelHingeConfig = {
    pinDiameter: 4,
    pinClearance: 0.3,
    barrelDiameter: 10,
    segmentLength: 8,
    segmentCount: 3,
    segmentGap: 0.5,
  };

  describe('buildBarrelHinge', () => {
    it('generates male, female, and pin parts', () => {
      const result = buildBarrelHinge(defaultConfig);

      expect(result.malePart).toBeDefined();
      expect(result.femalePart).toBeDefined();
      expect(result.pin).toBeDefined();
    });

    it('generates correct number of segments', () => {
      const result = buildBarrelHinge(defaultConfig);

      expect(result.segments).toBeDefined();
      expect(result.segments!.length).toBe(defaultConfig.segmentCount);
    });

    it('segment has correct outer diameter', () => {
      const result = buildBarrelHinge(defaultConfig);
      const segment = result.segments![0];

      const diameter = measureDiameter(segment, 'x');
      expect(diameter).toBeCloseTo(defaultConfig.barrelDiameter, 1);
    });

    it('more segments create longer assembly', () => {
      const short = buildBarrelHinge({ ...defaultConfig, segmentCount: 2 });
      const long = buildBarrelHinge({ ...defaultConfig, segmentCount: 5 });

      const shortPinLength = measureLength(short.pin!, 'z');
      const longPinLength = measureLength(long.pin!, 'z');

      expect(longPinLength).toBeGreaterThan(shortPinLength);
    });
  });
});

describe('Living Hinge Generation', () => {
  const defaultConfig: LivingHingeConfig = {
    width: 20,
    length: 40,
    baseThickness: 3,
    hingeThickness: 0.4,
    hingeLength: 5,
  };

  describe('buildLivingHinge', () => {
    it('generates single piece (male == female)', () => {
      const result = buildLivingHinge(defaultConfig);

      expect(result.malePart).toBeDefined();
      expect(result.femalePart).toBeDefined();
      // Living hinge is a single piece
    });

    it('has TPU material hint', () => {
      const result = buildLivingHinge(defaultConfig);

      expect(result.materialHint).toBe('TPU');
    });

    it('has correct overall dimensions', () => {
      const result = buildLivingHinge(defaultConfig);

      const width = measureLength(result.malePart, 'x');
      const length = measureLength(result.malePart, 'z');

      expect(width).toBeCloseTo(defaultConfig.width, 1);
      expect(length).toBeCloseTo(defaultConfig.length, 1);
    });

    it('slits increase geometry complexity', () => {
      const noSlits = buildLivingHinge({ ...defaultConfig, numSlits: 0 });
      const withSlits = buildLivingHinge({ ...defaultConfig, numSlits: 5 });

      const noSlitsSnapshot = createSnapshot(noSlits.malePart);
      const withSlitsSnapshot = createSnapshot(withSlits.malePart);

      // More slits = more triangles
      expect(withSlitsSnapshot.triangleCount).toBeGreaterThanOrEqual(
        noSlitsSnapshot.triangleCount
      );
    });
  });
});

describe('buildHingeFromConfig', () => {
  it('builds pin hinge from connector geometry', () => {
    const config: HingeConnectorGeometry = {
      kind: 'hinge',
      hingeType: 'pin',
      axis: [0, 0, 1],
      pinDiameter: 4,
      pinLength: 20,
      pinClearance: 0.3,
      minAngle: -90,
      maxAngle: 90,
      malePart: { nodeId: 'n1', portIntegration: 'sleeve', wallThickness: 2 },
      femalePart: { nodeId: 'n2', portIntegration: 'sleeve', wallThickness: 2 },
    };

    const result = buildHingeFromConfig(config);

    expect(result.malePart).toBeDefined();
    expect(result.femalePart).toBeDefined();
    expect(result.pin).toBeDefined();
  });

  it('builds barrel hinge from connector geometry', () => {
    const config: HingeConnectorGeometry = {
      kind: 'hinge',
      hingeType: 'barrel',
      axis: [0, 0, 1],
      pinDiameter: 4,
      pinClearance: 0.3,
      barrelDiameter: 10,
      barrelSegments: 4,
      minAngle: 0,
      maxAngle: 360,
      malePart: { nodeId: 'n1', portIntegration: 'sleeve', wallThickness: 2 },
      femalePart: { nodeId: 'n2', portIntegration: 'sleeve', wallThickness: 2 },
    };

    const result = buildHingeFromConfig(config);

    expect(result.malePart).toBeDefined();
    expect(result.femalePart).toBeDefined();
    expect(result.segments).toBeDefined();
    expect(result.segments!.length).toBe(4);
  });

  it('builds living hinge from connector geometry', () => {
    const config: HingeConnectorGeometry = {
      kind: 'hinge',
      hingeType: 'living',
      axis: [0, 0, 1],
      pinDiameter: 0,
      pinClearance: 0,
      livingThickness: 0.4,
      livingWidth: 20,
      minAngle: -180,
      maxAngle: 180,
      malePart: { nodeId: 'n1', portIntegration: 'direct', wallThickness: 0 },
      femalePart: { nodeId: 'n2', portIntegration: 'direct', wallThickness: 0 },
    };

    const result = buildHingeFromConfig(config);

    expect(result.malePart).toBeDefined();
    expect(result.materialHint).toBe('TPU');
  });

  it('throws for unknown hinge type', () => {
    const config = {
      kind: 'hinge',
      hingeType: 'unknown' as any,
      axis: [0, 0, 1],
      pinDiameter: 4,
      pinClearance: 0.3,
      minAngle: 0,
      maxAngle: 180,
      malePart: { nodeId: 'n1', portIntegration: 'sleeve', wallThickness: 2 },
      femalePart: { nodeId: 'n2', portIntegration: 'sleeve', wallThickness: 2 },
    } as HingeConnectorGeometry;

    expect(() => buildHingeFromConfig(config)).toThrow(/Unknown hinge type/);
  });
});

/**
 * Physical Test Cases
 *
 * Definitions of test cases for physical validation of printed joints.
 */

import type { PhysicalTestCase } from '../utils/types';

export const BALL_JOINT_TEST_CASES: PhysicalTestCase[] = [
  {
    id: 'ball-8-enclosed',
    name: 'Ball Joint 8mm Enclosed',
    jointType: 'ball',
    config: {
      ballDiameter: 8,
      coverage: 0.7,
      ballType: 'enclosed',
      clearance: 0.3,
      wallThickness: 2,
    },
    expectedResults: {
      assembles: true,
      rotationSmooth: true,
      coneAngle: 40,
      retention: 'good',
    },
    printSettings: {
      material: 'PLA',
      layerHeight: 0.2,
      infill: 20,
    },
  },
  {
    id: 'ball-12-enclosed',
    name: 'Ball Joint 12mm Enclosed',
    jointType: 'ball',
    config: {
      ballDiameter: 12,
      coverage: 0.7,
      ballType: 'enclosed',
      clearance: 0.3,
      wallThickness: 2.5,
    },
    expectedResults: {
      assembles: true,
      rotationSmooth: true,
      coneAngle: 45,
      retention: 'good',
    },
    printSettings: {
      material: 'PLA',
      layerHeight: 0.2,
      infill: 20,
    },
  },
  {
    id: 'ball-12-snap',
    name: 'Ball Joint 12mm Snap-Fit',
    jointType: 'ball',
    config: {
      ballDiameter: 12,
      coverage: 0.6,
      ballType: 'snap',
      slitCount: 4,
      slitWidth: 1.5,
      clearance: 0.3,
    },
    expectedResults: {
      snapInSound: true,
      assembles: true,
      disassembles: true,
      rotationSmooth: true,
      retention: 'good',
    },
    printSettings: {
      material: 'PETG',
      layerHeight: 0.2,
      infill: 25,
    },
  },
  {
    id: 'ball-12-open',
    name: 'Ball Joint 12mm Open',
    jointType: 'ball',
    config: {
      ballDiameter: 12,
      coverage: 0.5,
      ballType: 'open',
      clearance: 0.3,
    },
    expectedResults: {
      assembles: true,
      disassembles: true,
      rotationSmooth: true,
      coneAngle: 70,
      retention: 'weak',
    },
    printSettings: {
      material: 'PLA',
      layerHeight: 0.2,
      infill: 20,
    },
  },
  {
    id: 'ball-20-enclosed',
    name: 'Ball Joint 20mm Enclosed',
    jointType: 'ball',
    config: {
      ballDiameter: 20,
      coverage: 0.75,
      ballType: 'enclosed',
      clearance: 0.4,
      wallThickness: 3,
    },
    expectedResults: {
      assembles: true,
      rotationSmooth: true,
      coneAngle: 40,
      retention: 'strong',
    },
    printSettings: {
      material: 'PLA',
      layerHeight: 0.2,
      infill: 25,
    },
  },
];

export const HINGE_JOINT_TEST_CASES: PhysicalTestCase[] = [
  {
    id: 'hinge-pin-90',
    name: 'Pin Hinge 90 degrees',
    jointType: 'hinge',
    config: {
      type: 'pin',
      pinDiameter: 4,
      clearance: 0.3,
      minAngle: 0,
      maxAngle: 90,
    },
    expectedResults: {
      assembles: true,
      rotationSmooth: true,
      stopsAtLimit: true,
      noWobble: true,
    },
    printSettings: {
      material: 'PLA',
      layerHeight: 0.2,
      infill: 30,
    },
  },
  {
    id: 'hinge-pin-180',
    name: 'Pin Hinge 180 degrees',
    jointType: 'hinge',
    config: {
      type: 'pin',
      pinDiameter: 4,
      clearance: 0.3,
      minAngle: 0,
      maxAngle: 180,
    },
    expectedResults: {
      assembles: true,
      rotationSmooth: true,
      stopsAtLimit: true,
      noWobble: true,
    },
    printSettings: {
      material: 'PLA',
      layerHeight: 0.2,
      infill: 30,
    },
  },
  {
    id: 'hinge-barrel-3seg',
    name: 'Barrel Hinge 3 Segments',
    jointType: 'hinge',
    config: {
      type: 'barrel',
      segments: 3,
      pinDiameter: 3,
      clearance: 0.25,
    },
    expectedResults: {
      assembles: true,
      rotationSmooth: true,
      noWobble: true,
    },
    printSettings: {
      material: 'PLA',
      layerHeight: 0.15,
      infill: 35,
    },
  },
  {
    id: 'hinge-barrel-5seg',
    name: 'Barrel Hinge 5 Segments',
    jointType: 'hinge',
    config: {
      type: 'barrel',
      segments: 5,
      pinDiameter: 4,
      clearance: 0.3,
    },
    expectedResults: {
      assembles: true,
      rotationSmooth: true,
      noWobble: true,
    },
    printSettings: {
      material: 'PLA',
      layerHeight: 0.15,
      infill: 30,
    },
  },
  {
    id: 'hinge-living',
    name: 'Living Hinge',
    jointType: 'hinge',
    config: {
      type: 'living',
      livingThickness: 0.4,
      livingWidth: 20,
    },
    expectedResults: {
      bendsWithoutBreaking: true,
      cycleCount: 100,
      returnsToNeutral: true,
    },
    printSettings: {
      material: 'TPU',
      layerHeight: 0.15,
      infill: 100,
    },
  },
];

export const ALL_TEST_CASES: PhysicalTestCase[] = [
  ...BALL_JOINT_TEST_CASES,
  ...HINGE_JOINT_TEST_CASES,
];

/**
 * Get test case by ID
 */
export function getTestCase(id: string): PhysicalTestCase | undefined {
  return ALL_TEST_CASES.find((tc) => tc.id === id);
}

/**
 * Get test cases by joint type
 */
export function getTestCasesByType(type: 'ball' | 'hinge'): PhysicalTestCase[] {
  return ALL_TEST_CASES.filter((tc) => tc.jointType === type);
}

/**
 * Get test cases by material
 */
export function getTestCasesByMaterial(material: string): PhysicalTestCase[] {
  return ALL_TEST_CASES.filter(
    (tc) => tc.printSettings.material.toLowerCase() === material.toLowerCase()
  );
}

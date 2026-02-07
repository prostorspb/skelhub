/**
 * Joint Export Service
 *
 * Handles export of multi-part joint connectors (hinge, ball).
 * Joints export multiple STL files:
 * - hinge: male.stl, female.stl, pin.stl
 * - ball: ball.stl, socket.stl
 */

import * as THREE from 'three';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { buildHingeFromConfig } from './hingeCSG';
import { buildBallJoint, getBallJointPrintRecommendations } from './ballJointCSG';
import type {
  Connector,
  HingeConnectorGeometry,
  BallJointGeometry,
} from '../types';

// ============================================
// Types
// ============================================

export interface JointExportResult {
  connectorId: string;
  type: 'hinge' | 'ball';
  parts: JointPartExport[];
  recommendations: string[];
}

export interface JointPartExport {
  name: string;
  role: 'male' | 'female' | 'pin' | 'ball' | 'socket';
  blob: Blob;
  filename: string;
  materialHint?: string;
}

export interface JointBOMEntry {
  jointId: string;
  jointType: 'hinge' | 'ball';
  parts: JointPartBOM[];
  hardware?: HardwareItem[];
}

export interface JointPartBOM {
  name: string;
  stlFile: string;
  volumeCm3: number;
  estimatedPrintTimeMin: number;
  materialHint?: string;
}

export interface HardwareItem {
  item: string;
  specification?: string;
  quantity: number;
}

export type JointExportMode = 'separate' | 'assembled' | 'print_in_place';

// ============================================
// Hinge Export
// ============================================

/**
 * Export hinge connector parts to STL blobs.
 */
export function exportHingeConnector(
  connector: Connector,
  index: number
): JointExportResult {
  if (connector.type !== 'hinge' || !connector.geometry || connector.geometry.kind !== 'hinge') {
    throw new Error('Connector is not a hinge type');
  }

  const geometry = connector.geometry as HingeConnectorGeometry;
  const hingeResult = buildHingeFromConfig(geometry);
  const parts: JointPartExport[] = [];
  const recommendations: string[] = [];

  const exporter = new STLExporter();
  const prefix = `hinge_${index}`;

  // Export male part
  if (hingeResult.malePart) {
    const maleMesh = new THREE.Mesh(hingeResult.malePart, new THREE.MeshBasicMaterial());
    const maleStl = exporter.parse(maleMesh, { binary: true });
    parts.push({
      name: 'Male',
      role: 'male',
      blob: new Blob([maleStl], { type: 'application/sla' }),
      filename: `${prefix}_male.stl`,
    });
  }

  // Export female part
  if (hingeResult.femalePart) {
    const femaleMesh = new THREE.Mesh(hingeResult.femalePart, new THREE.MeshBasicMaterial());
    const femaleStl = exporter.parse(femaleMesh, { binary: true });
    parts.push({
      name: 'Female',
      role: 'female',
      blob: new Blob([femaleStl], { type: 'application/sla' }),
      filename: `${prefix}_female.stl`,
    });
  }

  // Export pin (if not living hinge)
  if (hingeResult.pin && geometry.hingeType !== 'living') {
    const pinMesh = new THREE.Mesh(hingeResult.pin, new THREE.MeshBasicMaterial());
    const pinStl = exporter.parse(pinMesh, { binary: true });
    parts.push({
      name: 'Pin',
      role: 'pin',
      blob: new Blob([pinStl], { type: 'application/sla' }),
      filename: `${prefix}_pin.stl`,
    });
  }

  // Add recommendations based on hinge type
  switch (geometry.hingeType) {
    case 'pin':
      recommendations.push('Print male and female parts with opening facing up');
      recommendations.push('Pin can be printed horizontally');
      recommendations.push('Use metal pin for heavy-duty applications');
      break;
    case 'barrel':
      recommendations.push('Print all segments with axis holes facing same direction');
      recommendations.push('Consider metal axis rod for better durability');
      break;
    case 'living':
      recommendations.push('Print in TPU or flexible filament');
      recommendations.push('Orient thin hinge section perpendicular to print direction');
      recommendations.push('Limited cycle life - avoid repeated bending');
      break;
  }

  return {
    connectorId: connector.id,
    type: 'hinge',
    parts,
    recommendations,
  };
}

// ============================================
// Ball Joint Export
// ============================================

/**
 * Export ball joint connector parts to STL blobs.
 */
export function exportBallJointConnector(
  connector: Connector,
  index: number
): JointExportResult {
  if (connector.type !== 'ball' || !connector.geometry || connector.geometry.kind !== 'ball') {
    throw new Error('Connector is not a ball joint type');
  }

  const geometry = connector.geometry as BallJointGeometry;
  const ballResult = buildBallJoint(geometry);
  const parts: JointPartExport[] = [];
  const recommendations = getBallJointPrintRecommendations(geometry);

  const exporter = new STLExporter();
  const prefix = `ball_${index}`;

  // Export ball part
  if (ballResult.ballPart) {
    const ballMesh = new THREE.Mesh(ballResult.ballPart, new THREE.MeshBasicMaterial());
    const ballStl = exporter.parse(ballMesh, { binary: true });
    parts.push({
      name: 'Ball',
      role: 'ball',
      blob: new Blob([ballStl], { type: 'application/sla' }),
      filename: `${prefix}_ball.stl`,
    });
  }

  // Export socket part
  if (ballResult.socketPart) {
    const socketMesh = new THREE.Mesh(ballResult.socketPart, new THREE.MeshBasicMaterial());
    const socketStl = exporter.parse(socketMesh, { binary: true });
    parts.push({
      name: 'Socket',
      role: 'socket',
      blob: new Blob([socketStl], { type: 'application/sla' }),
      filename: `${prefix}_socket.stl`,
    });
  }

  return {
    connectorId: connector.id,
    type: 'ball',
    parts,
    recommendations,
  };
}

// ============================================
// Unified Joint Export
// ============================================

/**
 * Export any joint type connector.
 */
export function exportJointConnector(
  connector: Connector,
  index: number
): JointExportResult | null {
  switch (connector.type) {
    case 'hinge':
      return exportHingeConnector(connector, index);
    case 'ball':
      return exportBallJointConnector(connector, index);
    default:
      return null; // Not a joint connector
  }
}

/**
 * Export all joint connectors from a project.
 */
export async function exportAllJoints(
  connectors: Record<string, Connector>,
  onProgress?: (current: number, total: number, message: string) => void
): Promise<Blob> {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();

  // Filter to only joint connectors
  const jointConnectors = Object.values(connectors).filter(
    c => c.type === 'hinge' || c.type === 'ball'
  );

  if (jointConnectors.length === 0) {
    throw new Error('No joint connectors to export');
  }

  const total = jointConnectors.length;
  const hingeFolder = zip.folder('hinges');
  const ballFolder = zip.folder('ball_joints');
  const allRecommendations: string[] = [];

  for (let i = 0; i < jointConnectors.length; i++) {
    const connector = jointConnectors[i];

    onProgress?.(i + 1, total, `Exporting ${connector.type} joint ${i + 1}/${total}...`);

    const result = exportJointConnector(connector, i + 1);
    if (!result) continue;

    // Add parts to appropriate folder
    const folder = connector.type === 'hinge' ? hingeFolder : ballFolder;
    for (const part of result.parts) {
      folder?.file(part.filename, part.blob);
    }

    // Collect recommendations
    allRecommendations.push(`\n${connector.type.toUpperCase()} ${i + 1}:`);
    result.recommendations.forEach(r => allRecommendations.push(`  - ${r}`));
  }

  // Add README with assembly instructions
  const readme = generateJointExportReadme(jointConnectors, allRecommendations);
  zip.file('README.txt', readme);

  onProgress?.(total, total, 'Creating ZIP archive...');

  return zip.generateAsync({ type: 'blob' });
}

// ============================================
// BOM Integration
// ============================================

/**
 * Generate BOM entries for joint connectors.
 */
export function generateJointBOM(
  connectors: Record<string, Connector>
): JointBOMEntry[] {
  const entries: JointBOMEntry[] = [];

  let index = 0;
  for (const connector of Object.values(connectors)) {
    if (connector.type !== 'hinge' && connector.type !== 'ball') continue;

    index++;
    const entry = generateJointBOMEntry(connector, index);
    if (entry) {
      entries.push(entry);
    }
  }

  return entries;
}

function generateJointBOMEntry(connector: Connector, index: number): JointBOMEntry | null {
  if (connector.type === 'hinge') {
    const geometry = connector.geometry as HingeConnectorGeometry;
    const prefix = `hinge_${index}`;

    const parts: JointPartBOM[] = [
      {
        name: 'Male',
        stlFile: `${prefix}_male.stl`,
        volumeCm3: estimateVolume(geometry, 'male'),
        estimatedPrintTimeMin: estimatePrintTime(geometry, 'male'),
      },
      {
        name: 'Female',
        stlFile: `${prefix}_female.stl`,
        volumeCm3: estimateVolume(geometry, 'female'),
        estimatedPrintTimeMin: estimatePrintTime(geometry, 'female'),
      },
    ];

    // Add pin for non-living hinges
    if (geometry.hingeType !== 'living') {
      parts.push({
        name: 'Pin',
        stlFile: `${prefix}_pin.stl`,
        volumeCm3: estimatePinVolume(geometry),
        estimatedPrintTimeMin: 5,
      });
    }

    // Living hinge material hint
    if (geometry.hingeType === 'living') {
      parts[0].materialHint = 'TPU';
      parts[1].materialHint = 'TPU';
    }

    // Hardware for pin hinges
    const hardware: HardwareItem[] = [];
    if (geometry.hingeType === 'pin' || geometry.hingeType === 'barrel') {
      hardware.push({
        item: 'Metal Pin (optional)',
        specification: `${geometry.pinDiameter}mm × ${(geometry.pinLength || 20) + 4}mm`,
        quantity: 1,
      });
    }

    return {
      jointId: connector.id,
      jointType: 'hinge',
      parts,
      hardware: hardware.length > 0 ? hardware : undefined,
    };
  }

  if (connector.type === 'ball') {
    const geometry = connector.geometry as BallJointGeometry;
    const prefix = `ball_${index}`;

    const parts: JointPartBOM[] = [
      {
        name: 'Ball',
        stlFile: `${prefix}_ball.stl`,
        volumeCm3: estimateBallVolume(geometry),
        estimatedPrintTimeMin: estimateBallPrintTime(geometry),
      },
      {
        name: 'Socket',
        stlFile: `${prefix}_socket.stl`,
        volumeCm3: estimateSocketVolume(geometry),
        estimatedPrintTimeMin: estimateSocketPrintTime(geometry),
      },
    ];

    return {
      jointId: connector.id,
      jointType: 'ball',
      parts,
    };
  }

  return null;
}

// ============================================
// Estimation Helpers
// ============================================

function estimateVolume(geometry: HingeConnectorGeometry, part: 'male' | 'female'): number {
  // Rough volume estimate based on pin dimensions
  const d = geometry.pinDiameter;
  const l = geometry.pinLength || 20;
  const baseVolume = d * d * l / 1000; // Convert to cm³

  return part === 'male' ? baseVolume * 1.5 : baseVolume * 0.8;
}

function estimatePinVolume(geometry: HingeConnectorGeometry): number {
  const d = geometry.pinDiameter;
  const l = (geometry.pinLength || 20) + 4;
  return Math.PI * (d / 2) ** 2 * l / 1000; // cm³
}

function estimatePrintTime(geometry: HingeConnectorGeometry, part: 'male' | 'female'): number {
  const volume = estimateVolume(geometry, part);
  // Rough estimate: 5 minutes per cm³
  return Math.ceil(volume * 5);
}

function estimateBallVolume(geometry: BallJointGeometry): number {
  const d = geometry.ballDiameter;
  return (4 / 3) * Math.PI * (d / 2) ** 3 / 1000; // cm³
}

function estimateSocketVolume(geometry: BallJointGeometry): number {
  const d = geometry.ballDiameter + geometry.socketWallThickness * 2;
  const innerD = geometry.ballDiameter + geometry.ballClearance * 2;
  const coverage = geometry.socketCoverage;

  // Shell volume estimate
  const outerVol = (4 / 3) * Math.PI * (d / 2) ** 3 * coverage;
  const innerVol = (4 / 3) * Math.PI * (innerD / 2) ** 3 * coverage;
  return (outerVol - innerVol) / 1000; // cm³
}

function estimateBallPrintTime(geometry: BallJointGeometry): number {
  const volume = estimateBallVolume(geometry);
  return Math.ceil(volume * 6); // Spheres take longer due to layer changes
}

function estimateSocketPrintTime(geometry: BallJointGeometry): number {
  const volume = estimateSocketVolume(geometry);
  return Math.ceil(volume * 8); // Sockets may need supports
}

// ============================================
// Utility Functions
// ============================================

function generateJointExportReadme(
  connectors: Connector[],
  recommendations: string[]
): string {
  const lines: string[] = [
    'NodePrint Joint Export',
    '=' .repeat(40),
    `Generated: ${new Date().toISOString()}`,
    '',
    'SUMMARY',
    '-'.repeat(30),
  ];

  const hingeCount = connectors.filter(c => c.type === 'hinge').length;
  const ballCount = connectors.filter(c => c.type === 'ball').length;

  lines.push(`Hinge joints: ${hingeCount}`);
  lines.push(`Ball joints: ${ballCount}`);
  lines.push(`Total parts: ${hingeCount * 3 + ballCount * 2}`);
  lines.push('');
  lines.push('FOLDER STRUCTURE');
  lines.push('-'.repeat(30));
  lines.push('hinges/');
  lines.push('  hinge_1_male.stl');
  lines.push('  hinge_1_female.stl');
  lines.push('  hinge_1_pin.stl');
  lines.push('ball_joints/');
  lines.push('  ball_1_ball.stl');
  lines.push('  ball_1_socket.stl');
  lines.push('');
  lines.push('ASSEMBLY INSTRUCTIONS');
  lines.push('-'.repeat(30));
  lines.push('');
  lines.push('Hinge Assembly:');
  lines.push('1. Print male and female parts');
  lines.push('2. Insert pin through aligned holes');
  lines.push('3. Check rotation is smooth, sand if needed');
  lines.push('');
  lines.push('Ball Joint Assembly:');
  lines.push('1. Print ball and socket parts');
  lines.push('2. For snap-fit: Press ball into socket until it clicks');
  lines.push('3. For enclosed: Heat socket briefly to expand, insert ball');
  lines.push('');
  lines.push('PRINT RECOMMENDATIONS');
  lines.push('-'.repeat(30));
  lines.push(...recommendations);
  lines.push('');
  lines.push('PRINT SETTINGS');
  lines.push('-'.repeat(30));
  lines.push('- Layer height: 0.15-0.2mm');
  lines.push('- Infill: 30-50%');
  lines.push('- Walls: 3-4 perimeters');
  lines.push('- Ball parts: Consider 100% infill for strength');
  lines.push('- Socket parts: May need supports for enclosed type');
  lines.push('');
  lines.push('Generated with NodePrint (Unified Connector Architecture)');

  return lines.join('\n');
}

/**
 * Check if a connector is a joint type.
 */
export function isJointConnector(connector: Connector): boolean {
  return connector.type === 'hinge' || connector.type === 'ball';
}

/**
 * Get the number of parts for a connector.
 */
export function getConnectorPartCount(connector: Connector): number {
  switch (connector.type) {
    case 'rigid':
    case 'arc':
      return 1;
    case 'hinge': {
      const hingeGeom = connector.geometry as HingeConnectorGeometry;
      return hingeGeom.hingeType === 'living' ? 1 : 3;
    }
    case 'ball':
      return 2;
    default:
      return 1;
  }
}

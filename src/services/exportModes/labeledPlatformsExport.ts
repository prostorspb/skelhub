/**
 * Labeled Platforms Export Mode
 *
 * Exports each connector on a labeled platform with a cut-through number.
 * Connectors are oriented "node up" for optimal printing.
 *
 * Algorithm:
 * 1. For each connector:
 *    - Generate connector geometry
 *    - Compute upright orientation
 *    - Create platform with cut-through number (CSG subtract)
 *    - Combine connector + platform
 * 2. Arrange all units on a grid
 * 3. Export as single STL or separate files
 */

import * as THREE from 'three';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FontLoader, Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { Brush, Evaluator, SUBTRACTION } from 'three-bvh-csg';
import { buildConnectorMesh } from '../connectorCSG';
import type { Node, Edge, RodProfile, CoreConfig } from '../../types';

// ============================================
// Types
// ============================================

export interface LabeledPlatformsOptions {
  platformPadding: number;   // Padding around connector (default: 3mm)
  platformHeight: number;    // Platform thickness (default: 0.6mm)
  gridSpacing: number;       // Space between platforms (default: 5mm)
  gridColumns: number;       // Columns in grid (0 = auto)
  exportMode: 'single' | 'separate';
  fontSize: number;          // Font size for numbers (0 = auto)
  allNodes?: Record<string, Node>;  // All nodes for direction lookups (if different from nodes to export)
}

export interface LabeledPlatformsConfig {
  coreConfig: CoreConfig;
  tolerance: number;
  wallThickness?: number;
  insertionDepth?: number;
  gripLength?: number;
}

interface ConnectorUnit {
  index: number;
  nodeId: string;
  valence: number;
  geometry: THREE.BufferGeometry;
  boundingBox: THREE.Box3;
  width: number;
  depth: number;
}

const DEFAULT_OPTIONS: LabeledPlatformsOptions = {
  platformPadding: 3,
  platformHeight: 0.6,
  gridSpacing: 5,
  gridColumns: 0,  // auto
  exportMode: 'single',
  fontSize: 0,  // auto
};

// Font cache
let cachedFont: Font | null = null;

// ============================================
// Font Loading
// ============================================

/**
 * Load font for 3D text.
 */
async function loadFont(): Promise<Font> {
  if (cachedFont) return cachedFont;

  const loader = new FontLoader();
  cachedFont = await loader.loadAsync('/fonts/helvetiker_bold.typeface.json');
  return cachedFont;
}

// ============================================
// Main Export Function
// ============================================

/**
 * Export connectors on labeled platforms.
 */
export async function exportLabeledPlatforms(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>,
  config: LabeledPlatformsConfig,
  options: Partial<LabeledPlatformsOptions> = {}
): Promise<Blob | Map<string, Blob>> {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  // Load font for numbers
  const font = await loadFont();

  // Use allNodes for lookups if provided, otherwise use nodes
  // This allows exporting a subset of nodes while still being able to
  // calculate directions to nodes that aren't being exported (e.g., arc nodes)
  const lookupNodes = opts.allNodes || nodes;

  // 1. Generate all connector units
  const units: ConnectorUnit[] = [];
  let index = 1;

  for (const node of Object.values(nodes)) {
    // Find connected edges
    const connectedEdges = Object.values(edges).filter(
      (e) => e.fromNode === node.id || e.toNode === node.id
    );

    if (connectedEdges.length === 0) continue;

    // Build connector geometry (use lookupNodes for direction calculations)
    const connectorGeom = buildConnectorMesh({
      node,
      connectedEdges,
      nodes: lookupNodes,
      profiles,
      coreConfig: config.coreConfig,
      globalTolerance: config.tolerance,
      globalWallThickness: config.wallThickness,
      globalInsertionDepth: config.insertionDepth,
      globalGripLength: config.gripLength,
    });

    // Compute upright orientation (use lookupNodes for direction calculations)
    const rotation = computeUprightOrientation(node, connectedEdges, lookupNodes);

    // Apply rotation
    const rotatedGeom = connectorGeom.clone();
    rotatedGeom.applyQuaternion(rotation);

    // Get bounding box
    rotatedGeom.computeBoundingBox();
    const bbox = rotatedGeom.boundingBox!;
    const width = bbox.max.x - bbox.min.x;
    const depth = bbox.max.z - bbox.min.z;

    // Move connector so bottom is at platform height
    const bottomOffset = -bbox.min.y + opts.platformHeight;
    rotatedGeom.translate(0, bottomOffset, 0);

    // Create platform with number
    const platformWidth = width + opts.platformPadding * 2;
    const platformDepth = depth + opts.platformPadding * 2;
    const fontSize = opts.fontSize > 0 ? opts.fontSize : Math.min(platformWidth, platformDepth) * 0.5;

    const platformGeom = createPlatformWithNumber(
      index,
      platformWidth,
      platformDepth,
      opts.platformHeight,
      fontSize,
      font
    );

    // Merge connector and platform
    // Convert both to non-indexed for compatibility (CSG produces non-indexed geometry)
    const connectorNonIndexed = rotatedGeom.index ? rotatedGeom.toNonIndexed() : rotatedGeom;
    const platformNonIndexed = platformGeom.index ? platformGeom.toNonIndexed() : platformGeom;

    const merged = mergeGeometries([connectorNonIndexed, platformNonIndexed], false);
    if (!merged) {
      console.warn(`Failed to merge connector ${index}`);
      continue;
    }

    // Update bounding box for grid placement
    merged.computeBoundingBox();

    units.push({
      index,
      nodeId: node.id,
      valence: connectedEdges.length,
      geometry: merged,
      boundingBox: merged.boundingBox!,
      width: platformWidth,
      depth: platformDepth,
    });

    index++;
  }

  if (units.length === 0) {
    throw new Error('No connectors to export');
  }

  // 2. Arrange on grid
  const arranged = arrangeOnGrid(units, opts);

  // 3. Export
  if (opts.exportMode === 'single') {
    const geometries = arranged.map((u) => u.geometry);
    const merged = mergeGeometries(geometries, false);

    if (!merged) {
      throw new Error('Failed to merge all geometries');
    }

    const material = new THREE.MeshStandardMaterial();
    const mesh = new THREE.Mesh(merged, material);

    const exporter = new STLExporter();
    const stlBinary = exporter.parse(mesh, { binary: true });

    return new Blob([stlBinary], { type: 'application/sla' });
  } else {
    // Separate files
    const result = new Map<string, Blob>();
    const exporter = new STLExporter();

    for (const unit of arranged) {
      const material = new THREE.MeshStandardMaterial();
      const mesh = new THREE.Mesh(unit.geometry, material);

      const stlBinary = exporter.parse(mesh, { binary: true });
      const filename = `connector_${unit.index.toString().padStart(2, '0')}_${unit.valence}way.stl`;

      result.set(filename, new Blob([stlBinary], { type: 'application/sla' }));
    }

    return result;
  }
}

// ============================================
// Platform with Number
// ============================================

/**
 * Create rounded rectangle shape for platform.
 */
function createRoundedRectShape(width: number, depth: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const hd = depth / 2;
  const r = Math.min(radius, hw, hd);

  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  return shape;
}

/**
 * Create platform geometry with cut-through number.
 */
function createPlatformWithNumber(
  number: number,
  width: number,
  depth: number,
  height: number,
  fontSize: number,
  font: Font
): THREE.BufferGeometry {
  const evaluator = new Evaluator();
  evaluator.useGroups = false;

  // Create rounded platform using ExtrudeGeometry
  const cornerRadius = Math.min(2, width * 0.1, depth * 0.1); // 2mm or 10% of smallest dimension
  const shape = createRoundedRectShape(width, depth, cornerRadius);

  const platformGeom = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
  });

  // Rotate to make extrusion go up (Y axis) and position bottom at y=0
  platformGeom.rotateX(-Math.PI / 2);
  platformGeom.translate(0, 0, 0); // Bottom at y=0 after rotation

  const platformBrush = new Brush(platformGeom);

  // Determine if we need to rotate text to align with long side
  const alignWithZ = depth > width; // If depth (Z) is longer, rotate text 90°

  // Create text geometry - extruded along Z axis initially
  const textGeom = new TextGeometry(String(number), {
    font,
    size: fontSize,
    depth: height + 1,  // Much deeper to ensure cut-through
    curveSegments: 4,
    bevelEnabled: false,
  });

  // Compute bounding box to center the text
  textGeom.computeBoundingBox();
  const textBbox = textGeom.boundingBox!;
  const textWidth = textBbox.max.x - textBbox.min.x;
  const textHeight = textBbox.max.y - textBbox.min.y; // Character height

  // Center text at origin
  textGeom.translate(
    -textWidth / 2 - textBbox.min.x,
    -textHeight / 2 - textBbox.min.y,
    -0.5  // Start 0.5mm below platform bottom
  );

  // Rotate text to lie flat on platform (characters facing up, readable from +Y)
  // rotateX(-PI/2) makes: Y -> -Z, Z -> Y
  textGeom.rotateX(-Math.PI / 2);

  // If platform is longer along Z, rotate text 90° around Y to align with long side
  if (alignWithZ) {
    textGeom.rotateY(Math.PI / 2);
  }

  const textBrush = new Brush(textGeom);

  // CSG subtract - cut the number through the platform
  const result = evaluator.evaluate(platformBrush, textBrush, SUBTRACTION);

  return result.geometry;
}

// ============================================
// Upright Orientation
// ============================================

/**
 * Compute orientation to place connector "node up".
 *
 * The "node" is the center where all ports converge.
 * We want this point to be at the top for optimal printing.
 */
function computeUprightOrientation(
  node: Node,
  connectedEdges: Edge[],
  nodes: Record<string, Node>
): THREE.Quaternion {
  if (connectedEdges.length === 0) {
    return new THREE.Quaternion();
  }

  // Find average direction from node to connected nodes
  const avgDirection = new THREE.Vector3(0, 0, 0);

  for (const edge of connectedEdges) {
    const otherId = edge.fromNode === node.id ? edge.toNode : edge.fromNode;
    const otherNode = nodes[otherId];

    if (otherNode) {
      const dir = new THREE.Vector3(
        otherNode.position[0] - node.position[0],
        otherNode.position[1] - node.position[1],
        otherNode.position[2] - node.position[2]
      ).normalize();

      avgDirection.add(dir);
    }
  }

  avgDirection.normalize();

  // Invert to get "towards node" direction
  const nodeUpDirection = avgDirection.negate();

  // If direction is nearly zero, use default up
  if (nodeUpDirection.length() < 0.001) {
    return new THREE.Quaternion();
  }

  // Create rotation from current Y-up to nodeUpDirection
  const up = new THREE.Vector3(0, 1, 0);
  const quaternion = new THREE.Quaternion();
  quaternion.setFromUnitVectors(nodeUpDirection, up);

  return quaternion;
}

// ============================================
// Grid Arrangement
// ============================================

/**
 * Arrange connector units on a grid.
 */
function arrangeOnGrid(
  units: ConnectorUnit[],
  options: LabeledPlatformsOptions
): ConnectorUnit[] {
  if (units.length === 0) return [];

  // Determine grid columns
  const columns = options.gridColumns > 0
    ? options.gridColumns
    : Math.ceil(Math.sqrt(units.length));

  // Find max dimensions for uniform grid cells
  let maxWidth = 0;
  let maxDepth = 0;

  for (const unit of units) {
    maxWidth = Math.max(maxWidth, unit.width);
    maxDepth = Math.max(maxDepth, unit.depth);
  }

  const cellWidth = maxWidth + options.gridSpacing;
  const cellDepth = maxDepth + options.gridSpacing;

  // Position each unit
  const arranged: ConnectorUnit[] = [];

  for (let i = 0; i < units.length; i++) {
    const unit = units[i];
    const col = i % columns;
    const row = Math.floor(i / columns);

    const x = col * cellWidth;
    const z = row * cellDepth;

    // Clone and translate geometry
    const translatedGeom = unit.geometry.clone();
    translatedGeom.translate(x, 0, z);

    arranged.push({
      ...unit,
      geometry: translatedGeom,
    });
  }

  return arranged;
}

// ============================================
// Export Info
// ============================================

/**
 * Get info about labeled platforms export.
 */
export function getLabeledPlatformsInfo(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  options: Partial<LabeledPlatformsOptions> = {}
): {
  connectorCount: number;
  gridSize: { columns: number; rows: number };
  estimatedSize: { width: number; depth: number };
} {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  // Count connectors
  let connectorCount = 0;
  for (const node of Object.values(nodes)) {
    const hasEdges = Object.values(edges).some(
      (e) => e.fromNode === node.id || e.toNode === node.id
    );
    if (hasEdges) connectorCount++;
  }

  // Grid dimensions
  const columns = opts.gridColumns > 0
    ? opts.gridColumns
    : Math.ceil(Math.sqrt(connectorCount));
  const rows = Math.ceil(connectorCount / columns);

  // Estimate size (assuming average platform size)
  const avgPlatformSize = 30 + opts.platformPadding * 2;  // Rough estimate
  const cellSize = avgPlatformSize + opts.gridSpacing;

  return {
    connectorCount,
    gridSize: { columns, rows },
    estimatedSize: {
      width: columns * cellSize,
      depth: rows * cellSize,
    },
  };
}

/**
 * Arc Export Service
 *
 * WORKAROUND: REQ-016 (Arc STL Export)
 * TODO: Remove when Engine supports arc piece generation
 *
 * Exports arc pieces (curved tube + connectors) to STL format.
 * An arc piece is a single printable part combining:
 * - Arc tube (curved pipe following the fillet/curve)
 * - Connector at the start (tangent point)
 * - Connector at the end (tangent point)
 */

import * as THREE from 'three';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { Brush, Evaluator, ADDITION } from 'three-bvh-csg';
import { buildArcCurve, centerGeometry, orientForPrinting } from './arcGeometry';
import { buildConnectorMesh } from './connectorCSG';
import type { Node, Edge, ArcEdge, RodProfile, CoreConfig } from '../types';

// ============================================
// Types
// ============================================

export interface ArcExportConfig {
  coreConfig: CoreConfig;
  tolerance: number;
  wallThickness?: number;
  insertionDepth?: number;
}

export interface ArcPieceExportInfo {
  arcId: string;
  index: number;
  blob: Blob;
  filename: string;
  radius: number;
  angle: number;
}

// ============================================
// Arc Piece Building
// ============================================

/**
 * Build complete arc piece mesh (arc tube + connectors at ends).
 * Uses CSG boolean union to create a single welded mesh.
 */
export function buildArcPieceMesh(
  arc: ArcEdge,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>,
  config: ArcExportConfig
): THREE.BufferGeometry | null {
  const fromNode = nodes[arc.fromNode];
  const toNode = nodes[arc.toNode];

  if (!fromNode || !toNode) {
    console.warn(`[ArcExport] Missing nodes for arc ${arc.id}`);
    return null;
  }

  // CSG evaluator
  const evaluator = new Evaluator();
  evaluator.useGroups = false;

  // Build arc curve
  const curveResult = buildArcCurve(arc, fromNode, toNode);

  // Calculate how far to extend the tube into the connectors
  // Must be less than core radius to avoid poking through the other side
  const coreRadius = config.coreConfig.size / 2;
  const penetrationDepth = coreRadius * 0.6; // Extend partway into the core (60%)

  // Extend the curve beyond the node positions
  const startDir = curveResult.startTangent.clone().negate(); // Direction into the arc from start
  const endDir = curveResult.endTangent.clone(); // Direction out of arc at end

  const extendedStartPoint = new THREE.Vector3(...fromNode.position)
    .add(startDir.clone().multiplyScalar(penetrationDepth));
  const extendedEndPoint = new THREE.Vector3(...toNode.position)
    .add(endDir.clone().multiplyScalar(penetrationDepth));

  // Create extended curve through: extendedStart -> fromNode -> controlPoint -> toNode -> extendedEnd
  const controlPoint = arc.controlPoint
    ? new THREE.Vector3(...arc.controlPoint)
    : new THREE.Vector3(...fromNode.position)
        .add(new THREE.Vector3(...toNode.position))
        .multiplyScalar(0.5);

  const extendedCurve = new THREE.CatmullRomCurve3(
    [
      extendedStartPoint,
      new THREE.Vector3(...fromNode.position),
      controlPoint,
      new THREE.Vector3(...toNode.position),
      extendedEndPoint,
    ],
    false,
    'catmullrom',
    0.5
  );

  // Build extended arc tube geometry
  const tubeGeometry = new THREE.TubeGeometry(
    extendedCurve,
    48,
    arc.printDiameter / 2,
    16,
    false
  );

  // Convert to non-indexed for CSG
  const tubeNonIndexed = tubeGeometry.index ? tubeGeometry.toNonIndexed() : tubeGeometry;
  tubeNonIndexed.computeVertexNormals();

  // Start with tube as base result
  let result = new Brush(tubeNonIndexed);

  // Find edges connected to the tangent points
  const fromEdges = Object.values(edges).filter(
    (e) => e.fromNode === arc.fromNode || e.toNode === arc.fromNode
  );
  const toEdges = Object.values(edges).filter(
    (e) => e.fromNode === arc.toNode || e.toNode === arc.toNode
  );

  // Build and union connector at fromNode
  if (fromEdges.length > 0) {
    const connectorGeom = buildConnectorMesh({
      node: fromNode,
      connectedEdges: fromEdges,
      nodes,
      profiles,
      coreConfig: config.coreConfig,
      globalTolerance: config.tolerance,
      globalWallThickness: config.wallThickness,
      globalInsertionDepth: config.insertionDepth,
    });

    if (connectorGeom) {
      // Translate connector to node position
      const translated = connectorGeom.clone();
      translated.translate(...fromNode.position);

      const brush = new Brush(translated);
      result = evaluator.evaluate(result, brush, ADDITION);
    }
  }

  // Build and union connector at toNode
  if (toEdges.length > 0) {
    const connectorGeom = buildConnectorMesh({
      node: toNode,
      connectedEdges: toEdges,
      nodes,
      profiles,
      coreConfig: config.coreConfig,
      globalTolerance: config.tolerance,
      globalWallThickness: config.wallThickness,
      globalInsertionDepth: config.insertionDepth,
    });

    if (connectorGeom) {
      // Translate connector to node position
      const translated = connectorGeom.clone();
      translated.translate(...toNode.position);

      const brush = new Brush(translated);
      result = evaluator.evaluate(result, brush, ADDITION);
    }
  }

  // Extract final geometry
  const finalGeometry = result.geometry.clone();
  finalGeometry.computeVertexNormals();

  // Center and orient for printing
  centerGeometry(finalGeometry);
  orientForPrinting(finalGeometry);

  return finalGeometry;
}

// ============================================
// STL Export
// ============================================

/**
 * Export a single arc piece to STL.
 */
export function exportArcPieceSTL(
  arc: ArcEdge,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>,
  config: ArcExportConfig
): Blob | null {
  const geometry = buildArcPieceMesh(arc, nodes, edges, profiles, config);

  if (!geometry) {
    return null;
  }

  // Create mesh for export
  const material = new THREE.MeshStandardMaterial();
  const mesh = new THREE.Mesh(geometry, material);

  // Export to STL
  const exporter = new STLExporter();
  const stlBinary = exporter.parse(mesh, { binary: true });

  return new Blob([stlBinary], { type: 'application/sla' });
}

/**
 * Export arc piece with index information.
 */
export function exportArcPieceByIndex(
  arc: ArcEdge,
  index: number,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>,
  config: ArcExportConfig
): ArcPieceExportInfo | null {
  const fromNode = nodes[arc.fromNode];
  const toNode = nodes[arc.toNode];

  if (!fromNode || !toNode) {
    return null;
  }

  const blob = exportArcPieceSTL(arc, nodes, edges, profiles, config);

  if (!blob) {
    return null;
  }

  // Calculate angle for filename
  const from = new THREE.Vector3(...fromNode.position);
  const to = new THREE.Vector3(...toNode.position);
  const chordLength = from.distanceTo(to);
  const ratio = Math.min(1, chordLength / (2 * arc.radius));
  const angleRad = 2 * Math.asin(ratio);
  const angleDeg = Math.round((angleRad * 180) / Math.PI);

  const filename = `arc_${String(index).padStart(2, '0')}_R${Math.round(arc.radius)}_${angleDeg}deg.stl`;

  return {
    arcId: arc.id,
    index,
    blob,
    filename,
    radius: arc.radius,
    angle: angleDeg,
  };
}

// ============================================
// Arc Group Building (multiple arcs from same corner)
// ============================================

/**
 * Build mesh for a group of arcs that share the same originalNodeId.
 * This creates a single printable piece with all arcs merged together.
 */
export function buildArcGroupMesh(
  arcs: ArcEdge[],
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>,
  config: ArcExportConfig
): THREE.BufferGeometry | null {
  if (arcs.length === 0) return null;

  // For single arc, use the original function
  if (arcs.length === 1) {
    return buildArcPieceMesh(arcs[0], nodes, edges, profiles, config);
  }

  const evaluator = new Evaluator();
  evaluator.useGroups = false;

  // Collect all tangent node IDs from all arcs in this group
  const tangentNodeIds = new Set<string>();
  for (const arc of arcs) {
    tangentNodeIds.add(arc.fromNode);
    tangentNodeIds.add(arc.toNode);
  }

  // Build arc tubes and union them
  let result: Brush | null = null;

  for (const arc of arcs) {
    const fromNode = nodes[arc.fromNode];
    const toNode = nodes[arc.toNode];
    if (!fromNode || !toNode) continue;

    // Build arc curve
    const curveResult = buildArcCurve(arc, fromNode, toNode);

    // Calculate penetration depth
    const coreRadius = config.coreConfig.size / 2;
    const penetrationDepth = coreRadius * 0.6;

    // Extend the curve beyond the node positions
    const startDir = curveResult.startTangent.clone().negate();
    const endDir = curveResult.endTangent.clone();

    const extendedStartPoint = new THREE.Vector3(...fromNode.position)
      .add(startDir.clone().multiplyScalar(penetrationDepth));
    const extendedEndPoint = new THREE.Vector3(...toNode.position)
      .add(endDir.clone().multiplyScalar(penetrationDepth));

    const controlPoint = arc.controlPoint
      ? new THREE.Vector3(...arc.controlPoint)
      : new THREE.Vector3(...fromNode.position)
          .add(new THREE.Vector3(...toNode.position))
          .multiplyScalar(0.5);

    const extendedCurve = new THREE.CatmullRomCurve3(
      [
        extendedStartPoint,
        new THREE.Vector3(...fromNode.position),
        controlPoint,
        new THREE.Vector3(...toNode.position),
        extendedEndPoint,
      ],
      false,
      'catmullrom',
      0.5
    );

    // Build tube geometry
    const tubeGeometry = new THREE.TubeGeometry(
      extendedCurve,
      48,
      arc.printDiameter / 2,
      16,
      false
    );

    const tubeNonIndexed = tubeGeometry.index ? tubeGeometry.toNonIndexed() : tubeGeometry;
    tubeNonIndexed.computeVertexNormals();

    const tubeBrush = new Brush(tubeNonIndexed);

    if (result === null) {
      result = tubeBrush;
    } else {
      result = evaluator.evaluate(result, tubeBrush, ADDITION);
    }
  }

  if (!result) return null;

  // Build and union connectors at each tangent node
  for (const tangentNodeId of tangentNodeIds) {
    const tangentNode = nodes[tangentNodeId];
    if (!tangentNode) continue;

    // Find edges connected to this tangent node (excluding arc connections)
    const connectedEdges = Object.values(edges).filter(
      (e) => e.fromNode === tangentNodeId || e.toNode === tangentNodeId
    );

    if (connectedEdges.length > 0) {
      const connectorGeom = buildConnectorMesh({
        node: tangentNode,
        connectedEdges,
        nodes,
        profiles,
        coreConfig: config.coreConfig,
        globalTolerance: config.tolerance,
        globalWallThickness: config.wallThickness,
        globalInsertionDepth: config.insertionDepth,
      });

      if (connectorGeom) {
        const translated = connectorGeom.clone();
        translated.translate(...tangentNode.position);

        const brush = new Brush(translated);
        result = evaluator.evaluate(result, brush, ADDITION);
      }
    }
  }

  // Extract final geometry
  const finalGeometry = result.geometry.clone();
  finalGeometry.computeVertexNormals();

  // Center and orient for printing
  centerGeometry(finalGeometry);
  orientForPrinting(finalGeometry);

  return finalGeometry;
}

// ============================================
// Batch Export
// ============================================

/**
 * Export all arc pieces to a Map of blobs.
 * Groups arcs by originalNodeId to create single pieces for multi-arc corners.
 */
export async function exportAllArcPieces(
  arcEdges: Record<string, ArcEdge>,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>,
  config: ArcExportConfig,
  onProgress?: (current: number, total: number) => void
): Promise<Map<string, Blob>> {
  const result = new Map<string, Blob>();

  // Group arcs by originalNodeId
  const arcGroups = new Map<string, ArcEdge[]>();
  for (const arc of Object.values(arcEdges)) {
    const groupKey = arc.originalNodeId || arc.id; // fallback to arc.id if no originalNodeId
    if (!arcGroups.has(groupKey)) {
      arcGroups.set(groupKey, []);
    }
    arcGroups.get(groupKey)!.push(arc);
  }

  const groups = Array.from(arcGroups.values());
  const total = groups.length;

  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];

    onProgress?.(i + 1, total);

    // Build merged mesh for this group
    const geometry = buildArcGroupMesh(group, nodes, edges, profiles, config);

    if (geometry) {
      const material = new THREE.MeshStandardMaterial();
      const mesh = new THREE.Mesh(geometry, material);

      const exporter = new STLExporter();
      const stlBinary = exporter.parse(mesh, { binary: true });

      // Filename includes arc count and first arc's radius
      const arcCount = group.length;
      const radius = Math.round(group[0].radius);
      const filename = `arc_group_${String(i + 1).padStart(2, '0')}_${arcCount}arcs_R${radius}.stl`;

      result.set(filename, new Blob([stlBinary], { type: 'application/sla' }));
    }
  }

  return result;
}

/**
 * Get list of arc group info for display.
 * Groups arcs by originalNodeId.
 */
export function getArcPieceInfoList(
  arcEdges: Record<string, ArcEdge>,
  nodes: Record<string, Node>
): Array<{
  arcId: string;
  index: number;
  radius: number;
  angle: number;
  printDiameter: number;
  arcCount: number;
}> {
  const result: Array<{
    arcId: string;
    index: number;
    radius: number;
    angle: number;
    printDiameter: number;
    arcCount: number;
  }> = [];

  // Group arcs by originalNodeId
  const arcGroups = new Map<string, ArcEdge[]>();
  for (const arc of Object.values(arcEdges)) {
    const groupKey = arc.originalNodeId || arc.id;
    if (!arcGroups.has(groupKey)) {
      arcGroups.set(groupKey, []);
    }
    arcGroups.get(groupKey)!.push(arc);
  }

  const groups = Array.from(arcGroups.values());

  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];
    const firstArc = group[0];

    // Calculate total angle (sum of all arc angles in group)
    let totalAngle = 0;
    for (const arc of group) {
      const fromNode = nodes[arc.fromNode];
      const toNode = nodes[arc.toNode];
      if (!fromNode || !toNode) continue;

      const from = new THREE.Vector3(...fromNode.position);
      const to = new THREE.Vector3(...toNode.position);
      const chordLength = from.distanceTo(to);
      const ratio = Math.min(1, chordLength / (2 * arc.radius));
      const angleRad = 2 * Math.asin(ratio);
      totalAngle += (angleRad * 180) / Math.PI;
    }

    result.push({
      arcId: firstArc.id,
      index: i + 1,
      radius: firstArc.radius,
      angle: Math.round(totalAngle),
      printDiameter: firstArc.printDiameter,
      arcCount: group.length,
    });
  }

  return result;
}

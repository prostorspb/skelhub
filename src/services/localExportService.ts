/**
 * Local Export Service
 *
 * WORKAROUND: REQ-012 (Connector STL Generation)
 * TODO: Remove when Engine supports connector generation
 *
 * Exports connector geometry to STL format using Three.js.
 * This is a client-side workaround while SKELCAD Engine
 * export is not available.
 */

import * as THREE from 'three';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { buildConnectorMesh } from './connectorCSG';
import type { Node, Edge, RodProfile, CoreConfig } from '../types';

// ============================================
// Types
// ============================================

export interface LocalExportConfig {
  coreConfig: CoreConfig;
  tolerance: number;
  wallThickness?: number;
  insertionDepth?: number;
  gripLength?: number;
}

export interface ConnectorExportInfo {
  nodeId: string;
  valence: number;
  portTypes: string[];
  blob: Blob;
  filename: string;
}

export interface LocalExportProgress {
  current: number;
  total: number;
  message: string;
}

// ============================================
// Single Connector Export
// ============================================

/**
 * Export a single connector to STL.
 */
export function exportConnectorSTLLocal(
  node: Node,
  connectedEdges: Edge[],
  nodes: Record<string, Node>,
  profiles: Record<string, RodProfile>,
  config: LocalExportConfig
): Blob {
  // Build connector geometry
  const geometry = buildConnectorMesh({
    node,
    connectedEdges,
    nodes,
    profiles,
    coreConfig: config.coreConfig,
    globalTolerance: config.tolerance,
    globalWallThickness: config.wallThickness,
    globalInsertionDepth: config.insertionDepth,
    globalGripLength: config.gripLength,
  });

  // Create mesh for export
  const material = new THREE.MeshStandardMaterial();
  const mesh = new THREE.Mesh(geometry, material);

  // Export to STL
  const exporter = new STLExporter();
  const stlBinary = exporter.parse(mesh, { binary: true });

  return new Blob([stlBinary], { type: 'application/sla' });
}

/**
 * Export a connector by node ID.
 */
export function exportConnectorByNodeId(
  nodeId: string,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>,
  config: LocalExportConfig
): ConnectorExportInfo | null {
  const node = nodes[nodeId];
  if (!node) return null;

  // Find connected edges
  const connectedEdges = Object.values(edges).filter(
    (e) => e.fromNode === nodeId || e.toNode === nodeId
  );

  if (connectedEdges.length === 0) return null;

  // Get port types for info
  const portTypes: string[] = [];
  for (const edge of connectedEdges) {
    const profile = profiles[edge.profileId];
    if (profile) {
      const isTube = profile.form === 'tube' && profile.wall_thickness && profile.wall_thickness > 0;
      portTypes.push(isTube ? 'peg' : 'sleeve');
    }
  }

  // Export
  const blob = exportConnectorSTLLocal(node, connectedEdges, nodes, profiles, config);
  const filename = `connector_${connectedEdges.length}way_${nodeId.slice(0, 6)}.stl`;

  return {
    nodeId,
    valence: connectedEdges.length,
    portTypes,
    blob,
    filename,
  };
}

// ============================================
// Batch Export
// ============================================

/**
 * Export all connectors to a ZIP file.
 */
export async function exportAllConnectorsLocal(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>,
  config: LocalExportConfig,
  onProgress?: (progress: LocalExportProgress) => void
): Promise<Blob> {
  // Dynamic import JSZip
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();

  // Find all nodes with connected edges (actual connectors)
  const connectorNodes = Object.values(nodes).filter((node) => {
    const connectedEdges = Object.values(edges).filter(
      (e) => e.fromNode === node.id || e.toNode === node.id
    );
    return connectedEdges.length > 0;
  });

  const total = connectorNodes.length;

  // Group connectors by valence for organized export
  const byValence: Record<number, ConnectorExportInfo[]> = {};

  for (let i = 0; i < connectorNodes.length; i++) {
    const node = connectorNodes[i];

    onProgress?.({
      current: i + 1,
      total,
      message: `Generating connector ${i + 1}/${total}...`,
    });

    const exportInfo = exportConnectorByNodeId(node.id, nodes, edges, profiles, config);

    if (exportInfo) {
      if (!byValence[exportInfo.valence]) {
        byValence[exportInfo.valence] = [];
      }
      byValence[exportInfo.valence].push(exportInfo);
    }
  }

  // Add files to ZIP, organized by valence
  for (const [valence, connectors] of Object.entries(byValence)) {
    const folder = zip.folder(`${valence}-way`);
    connectors.forEach((info, idx) => {
      const filename = `connector_${(idx + 1).toString().padStart(2, '0')}_${info.nodeId.slice(0, 6)}.stl`;
      folder?.file(filename, info.blob);
    });
  }

  // Add summary README
  const summaryLines: string[] = [
    'NodePrint Connector Export',
    '=' .repeat(40),
    `Generated: ${new Date().toISOString()}`,
    '',
    'SUMMARY',
    '-'.repeat(30),
  ];

  for (const [valence, connectors] of Object.entries(byValence).sort(([a], [b]) => Number(a) - Number(b))) {
    summaryLines.push(`${valence}-way connectors: ${connectors.length}`);
  }

  summaryLines.push('');
  summaryLines.push(`Total connectors: ${total}`);
  summaryLines.push('');
  summaryLines.push('PRINT SETTINGS (FDM)');
  summaryLines.push('-'.repeat(30));
  summaryLines.push('- Layer height: 0.2mm');
  summaryLines.push('- Infill: 20-30%');
  summaryLines.push('- Walls: 3 perimeters');
  summaryLines.push('- Material: PLA or PETG');
  summaryLines.push('- Supports: Usually not needed');
  summaryLines.push('');
  summaryLines.push('Generated with NodePrint (local CSG export)');

  zip.file('README.txt', summaryLines.join('\n'));

  // Generate ZIP
  onProgress?.({
    current: total,
    total,
    message: 'Creating ZIP archive...',
  });

  return zip.generateAsync({ type: 'blob' });
}

/**
 * Export selected connectors to a ZIP file.
 */
export async function exportSelectedConnectorsLocal(
  nodeIds: string[],
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>,
  config: LocalExportConfig,
  onProgress?: (progress: LocalExportProgress) => void
): Promise<Blob> {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();

  const total = nodeIds.length;

  for (let i = 0; i < nodeIds.length; i++) {
    const nodeId = nodeIds[i];

    onProgress?.({
      current: i + 1,
      total,
      message: `Generating connector ${i + 1}/${total}...`,
    });

    const exportInfo = exportConnectorByNodeId(nodeId, nodes, edges, profiles, config);

    if (exportInfo) {
      zip.file(exportInfo.filename, exportInfo.blob);
    }
  }

  return zip.generateAsync({ type: 'blob' });
}

// ============================================
// Download Helpers
// ============================================

/**
 * Download a blob as a file.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Download a single connector STL.
 */
export function downloadConnectorSTL(
  nodeId: string,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>,
  config: LocalExportConfig
): void {
  const exportInfo = exportConnectorByNodeId(nodeId, nodes, edges, profiles, config);

  if (exportInfo) {
    downloadBlob(exportInfo.blob, exportInfo.filename);
  }
}

/**
 * Download all connectors as ZIP.
 */
export async function downloadAllConnectorsZIP(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>,
  config: LocalExportConfig,
  onProgress?: (progress: LocalExportProgress) => void
): Promise<void> {
  const blob = await exportAllConnectorsLocal(nodes, edges, profiles, config, onProgress);
  const filename = `nodeprint_connectors_${Date.now()}.zip`;
  downloadBlob(blob, filename);
}

// ============================================
// Export Progress Tracking
// ============================================

export interface ExportProgress {
  stage: 'preparing' | 'generating' | 'packaging' | 'complete';
  current: number;
  total: number;
  message: string;
}

export type ProgressCallback = (progress: ExportProgress) => void;

export type ExportQuality = 'draft' | 'standard' | 'high' | 'ultra';

/**
 * Export with progress tracking (local version).
 *
 * This replaces the Engine-based exportWithProgress for offline operation.
 */
export async function exportWithProgressLocal(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>,
  config: LocalExportConfig,
  onProgress: ProgressCallback,
  options?: {
    quality?: ExportQuality;
    includeBOM?: boolean;
    bomData?: string;
    includeInstructions?: boolean;
    instructions?: string;
  }
): Promise<Blob> {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();

  // Find all nodes with connected edges (actual connectors)
  const connectorNodes = Object.values(nodes).filter((node) => {
    const connectedEdges = Object.values(edges).filter(
      (e) => e.fromNode === node.id || e.toNode === node.id
    );
    return connectedEdges.length > 0;
  });

  const total = connectorNodes.length;

  onProgress({
    stage: 'preparing',
    current: 0,
    total,
    message: 'Preparing export...',
  });

  // Create folder for organization
  const connectorsFolder = zip.folder('connectors');

  // Group connectors by valence for organized export
  const byValence: Record<number, ConnectorExportInfo[]> = {};

  // Export connectors one by one for progress tracking
  for (let i = 0; i < connectorNodes.length; i++) {
    const node = connectorNodes[i];

    onProgress({
      stage: 'generating',
      current: i + 1,
      total,
      message: `Generating connector ${i + 1}/${total}...`,
    });

    const exportInfo = exportConnectorByNodeId(node.id, nodes, edges, profiles, config);

    if (exportInfo) {
      if (!byValence[exportInfo.valence]) {
        byValence[exportInfo.valence] = [];
      }
      byValence[exportInfo.valence].push(exportInfo);
    }
  }

  onProgress({
    stage: 'packaging',
    current: total,
    total,
    message: 'Creating ZIP archive...',
  });

  // Add files to ZIP, organized by valence
  for (const [valence, connectors] of Object.entries(byValence)) {
    const folder = connectorsFolder?.folder(`${valence}-way`);
    connectors.forEach((info, idx) => {
      const filename = `connector_${(idx + 1).toString().padStart(2, '0')}_${info.nodeId.slice(0, 6)}.stl`;
      folder?.file(filename, info.blob);
    });
  }

  // Add BOM if requested
  if (options?.includeBOM && options.bomData) {
    zip.file('cut_list.csv', options.bomData);
  }

  // Add assembly instructions if requested
  if (options?.includeInstructions && options.instructions) {
    zip.file('assembly_instructions.txt', options.instructions);
  }

  // Add README
  const qualityLabel = options?.quality || 'standard';
  zip.file(
    'README.txt',
    `NodePrint Export
================
Generated: ${new Date().toISOString()}

Contents:
- Connectors: ${total} STL files (in /connectors folder, organized by valence)
- Quality: ${qualityLabel}
${options?.includeBOM ? '- cut_list.csv: Rod cut list with lengths\n' : ''}${options?.includeInstructions ? '- assembly_instructions.txt: Step-by-step assembly guide\n' : ''}
Print Settings (FDM):
- Layer height: 0.2mm
- Infill: 20-30%
- Walls: 3 perimeters
- Material: PLA or PETG
- Supports: Usually not needed

Generated with NodePrint (local CSG export)
`
  );

  const result = await zip.generateAsync({ type: 'blob' });

  onProgress({
    stage: 'complete',
    current: total,
    total,
    message: 'Export complete!',
  });

  return result;
}

// ============================================
// Preview/Info Functions
// ============================================

/**
 * Get connector statistics without generating geometry.
 */
export function getConnectorStats(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>
): { total: number; byValence: Record<number, number> } {
  const byValence: Record<number, number> = {};
  let total = 0;

  for (const node of Object.values(nodes)) {
    const connectedEdges = Object.values(edges).filter(
      (e) => e.fromNode === node.id || e.toNode === node.id
    );

    if (connectedEdges.length > 0) {
      const valence = connectedEdges.length;
      byValence[valence] = (byValence[valence] || 0) + 1;
      total++;
    }
  }

  return { total, byValence };
}

/**
 * Get list of connectors with their info.
 */
export function getConnectorList(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>
): Array<{
  nodeId: string;
  valence: number;
  portTypes: string[];
  position: [number, number, number];
}> {
  const result: Array<{
    nodeId: string;
    valence: number;
    portTypes: string[];
    position: [number, number, number];
  }> = [];

  for (const node of Object.values(nodes)) {
    const connectedEdges = Object.values(edges).filter(
      (e) => e.fromNode === node.id || e.toNode === node.id
    );

    if (connectedEdges.length > 0) {
      const portTypes: string[] = [];
      for (const edge of connectedEdges) {
        const profile = profiles[edge.profileId];
        if (profile) {
          const isTube = profile.form === 'tube' && profile.wall_thickness && profile.wall_thickness > 0;
          portTypes.push(isTube ? 'peg' : 'sleeve');
        }
      }

      result.push({
        nodeId: node.id,
        valence: connectedEdges.length,
        portTypes,
        position: node.position,
      });
    }
  }

  // Sort by valence
  result.sort((a, b) => a.valence - b.valence);

  return result;
}

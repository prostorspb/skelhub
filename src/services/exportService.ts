/**
 * Export Service
 *
 * Handles STL export using SKELCAD Engine API.
 * Replaces OpenSCAD pipeline (nodeprint1/exportService.ts).
 *
 * OLD (nodeprint1):
 *   generateOpenSCAD() → SCAD file → User opens in OpenSCAD → Manual STL export
 *
 * NEW (Engine):
 *   exportSTL() → Engine API → Binary STL → Direct download
 */

import { getSkelcadClient, SkelcadError } from './skelcadClient';
import type { STLExportOptions } from '../types';

// ============================================
// STL Export
// ============================================

export type ExportQuality = 'draft' | 'standard' | 'high' | 'ultra';

const QUALITY_SETTINGS: Record<ExportQuality, STLExportOptions> = {
  draft: { linearDeflection: 0.5, angularDeflection: 1.0 },
  standard: { linearDeflection: 0.1, angularDeflection: 0.5 },
  high: { linearDeflection: 0.05, angularDeflection: 0.25 },
  ultra: { linearDeflection: 0.01, angularDeflection: 0.1 },
};

/**
 * Export a single connector to STL.
 *
 * This is the primary export function for 3D printing.
 */
export async function exportConnectorSTL(
  snapshotId: string,
  connectorId: string,
  options?: {
    quality?: ExportQuality;
    filename?: string;
  }
): Promise<{ blob: Blob; filename: string }> {
  const client = getSkelcadClient();
  const quality = options?.quality || 'standard';

  const stlBuffer = await client.exportConnectorSTL(
    snapshotId,
    connectorId,
    quality === 'draft' ? 'low' : quality === 'ultra' ? 'high' : 'medium'
  );

  const blob = new Blob([stlBuffer], { type: 'application/sla' });
  const filename = options?.filename || `connector_${connectorId.slice(0, 8)}.stl`;

  return { blob, filename };
}

/**
 * Export multiple connectors to individual STL files.
 *
 * Returns a map of connector ID to STL blob.
 */
export async function exportConnectorsSTL(
  snapshotId: string,
  connectorIds: string[],
  quality: ExportQuality = 'standard'
): Promise<Map<string, Blob>> {
  const client = getSkelcadClient();
  const qualitySettings = QUALITY_SETTINGS[quality];

  const response = await client.exportSTL({
    snapshotId,
    entityIds: connectorIds,
    format: 'binary',
    options: {
      ...qualitySettings,
      mergeAll: false,
    },
  });

  if (!response.bundle) {
    throw new SkelcadError('No STL bundle returned', 'NO_GEOMETRY');
  }

  const result = new Map<string, Blob>();
  for (const [id, buffer] of Object.entries(response.bundle.stlByEntity)) {
    result.set(id, new Blob([buffer], { type: 'application/sla' }));
  }

  return result;
}

/**
 * Export all connectors merged into a single STL file.
 *
 * Useful for previewing the entire assembly in a slicer.
 */
export async function exportMergedSTL(
  snapshotId: string,
  connectorIds: string[],
  quality: ExportQuality = 'standard'
): Promise<Blob> {
  const client = getSkelcadClient();
  const qualitySettings = QUALITY_SETTINGS[quality];

  const response = await client.exportSTL({
    snapshotId,
    entityIds: connectorIds,
    format: 'binary',
    options: {
      ...qualitySettings,
      mergeAll: true,
    },
  });

  if (!response.mergedStl) {
    throw new SkelcadError('No merged STL returned', 'NO_GEOMETRY');
  }

  return new Blob([response.mergedStl], { type: 'application/sla' });
}

/**
 * Export a panel to STL.
 */
export async function exportPanelSTL(
  snapshotId: string,
  panelId: string,
  quality: ExportQuality = 'standard'
): Promise<Blob> {
  const client = getSkelcadClient();
  const qualitySettings = QUALITY_SETTINGS[quality];

  const response = await client.exportSTL({
    snapshotId,
    entityIds: [panelId],
    format: 'binary',
    options: {
      ...qualitySettings,
      mergeAll: false,
    },
  });

  if (!response.bundle?.stlByEntity[panelId]) {
    throw new SkelcadError(`No STL for panel ${panelId}`, 'NO_GEOMETRY');
  }

  return new Blob([response.bundle.stlByEntity[panelId]], {
    type: 'application/sla',
  });
}

// ============================================
// ZIP Bundle Export
// ============================================

/**
 * Export all connectors as a ZIP bundle.
 *
 * Replaces generateZipBundle() from nodeprint1.
 */
export async function exportZipBundle(
  snapshotId: string,
  connectorIds: string[],
  options?: {
    quality?: ExportQuality;
    filename?: string;
    includeBOM?: boolean;
    bomData?: string;
  }
): Promise<Blob> {
  // Dynamic import JSZip to reduce initial bundle size
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();

  // Export all connectors
  const stlMap = await exportConnectorsSTL(
    snapshotId,
    connectorIds,
    options?.quality || 'standard'
  );

  // Add STL files to ZIP
  let index = 1;
  for (const [id, blob] of stlMap) {
    const filename = `connector_${index.toString().padStart(2, '0')}_${id.slice(0, 6)}.stl`;
    zip.file(filename, blob);
    index++;
  }

  // Add BOM if requested
  if (options?.includeBOM && options.bomData) {
    zip.file('cut_list.csv', options.bomData);
  }

  // Add README
  zip.file(
    'README.txt',
    `NodePrint Export
================
Generated: ${new Date().toISOString()}

Connectors: ${connectorIds.length}
Quality: ${options?.quality || 'standard'}

Files:
${Array.from(stlMap.keys())
  .map((id, i) => `- connector_${(i + 1).toString().padStart(2, '0')}_${id.slice(0, 6)}.stl`)
  .join('\n')}
${options?.includeBOM ? '- cut_list.csv' : ''}

Print Settings (FDM):
- Layer height: 0.2mm
- Infill: 20-30%
- No supports needed (optimized geometry)

Generated with NodePrint + SKELCAD Engine
`
  );

  return zip.generateAsync({ type: 'blob' });
}

// ============================================
// File Download Helpers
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
 * Download a connector STL file.
 */
export async function downloadConnectorSTL(
  snapshotId: string,
  connectorId: string,
  options?: {
    quality?: ExportQuality;
    filename?: string;
  }
): Promise<void> {
  const { blob, filename } = await exportConnectorSTL(
    snapshotId,
    connectorId,
    options
  );
  downloadBlob(blob, filename);
}

/**
 * Download all connectors as ZIP.
 */
export async function downloadZipBundle(
  snapshotId: string,
  connectorIds: string[],
  options?: {
    quality?: ExportQuality;
    filename?: string;
    includeBOM?: boolean;
    bomData?: string;
  }
): Promise<void> {
  const blob = await exportZipBundle(snapshotId, connectorIds, options);
  const filename =
    options?.filename || `nodeprint_${new Date().getTime()}.zip`;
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

/**
 * Export with progress tracking.
 *
 * Useful for UI feedback during batch exports.
 */
export async function exportWithProgress(
  snapshotId: string,
  connectorIds: string[],
  onProgress: ProgressCallback,
  options?: {
    quality?: ExportQuality;
    includeBOM?: boolean;
    bomData?: string;
    includePanels?: boolean;
    panelIds?: string[];
    includeInstructions?: boolean;
    instructions?: string;
  }
): Promise<Blob> {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();

  const panelCount = options?.includePanels && options?.panelIds ? options.panelIds.length : 0;
  const total = connectorIds.length + panelCount;

  onProgress({
    stage: 'preparing',
    current: 0,
    total,
    message: 'Preparing export...',
  });

  // Create folders for organization
  const connectorsFolder = zip.folder('connectors');
  const panelsFolder = panelCount > 0 ? zip.folder('panels') : null;

  // Export connectors one by one for progress tracking
  for (let i = 0; i < connectorIds.length; i++) {
    const id = connectorIds[i];

    onProgress({
      stage: 'generating',
      current: i + 1,
      total,
      message: `Generating connector ${i + 1}/${connectorIds.length}...`,
    });

    const { blob } = await exportConnectorSTL(snapshotId, id, {
      quality: options?.quality,
    });

    const filename = `connector_${(i + 1).toString().padStart(2, '0')}_${id.slice(0, 6)}.stl`;
    connectorsFolder?.file(filename, blob);
  }

  // Export panels if requested
  if (options?.includePanels && options.panelIds && panelsFolder) {
    for (let i = 0; i < options.panelIds.length; i++) {
      const panelId = options.panelIds[i];

      onProgress({
        stage: 'generating',
        current: connectorIds.length + i + 1,
        total,
        message: `Generating panel ${i + 1}/${options.panelIds.length}...`,
      });

      try {
        const blob = await exportPanelSTL(snapshotId, panelId, options?.quality);
        const filename = `panel_${(i + 1).toString().padStart(2, '0')}_${panelId.slice(0, 6)}.stl`;
        panelsFolder.file(filename, blob);
      } catch (error) {
        console.warn(`Failed to export panel ${panelId}:`, error);
        // Continue with other panels
      }
    }
  }

  onProgress({
    stage: 'packaging',
    current: total,
    total,
    message: 'Creating ZIP archive...',
  });

  // Add BOM if requested
  if (options?.includeBOM && options.bomData) {
    zip.file('cut_list.csv', options.bomData);
  }

  // Add assembly instructions if requested
  if (options?.includeInstructions && options.instructions) {
    zip.file('assembly_instructions.txt', options.instructions);
  }

  // Add README
  zip.file(
    'README.txt',
    `NodePrint Export
================
Generated: ${new Date().toISOString()}

Contents:
- Connectors: ${connectorIds.length} STL files (in /connectors folder)
${panelCount > 0 ? `- Panels: ${panelCount} STL files (in /panels folder)\n` : ''}- Quality: ${options?.quality || 'standard'}
${options?.includeBOM ? '- cut_list.csv: Rod cut list with lengths\n' : ''}${options?.includeInstructions ? '- assembly_instructions.txt: Step-by-step assembly guide\n' : ''}
Print Settings (FDM):
- Layer height: 0.2mm
- Infill: 20-30%
- Walls: 3 perimeters
- Material: PLA or PETG
- Supports: Usually not needed

Generated with NodePrint + SKELCAD Engine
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

/**
 * Export Modes
 *
 * Two modes for exporting connectors:
 * - Mini-Frame: Scaled-down frame as assembly instruction
 * - Labeled Platforms: Connectors on numbered platforms
 *
 * Plus PDF assembly guide generator.
 */

export {
  exportMiniFrame,
  getMiniFrameInfo,
  type MiniFrameOptions,
  type MiniFrameExportConfig,
} from './miniFrameExport';

export {
  exportLabeledPlatforms,
  getLabeledPlatformsInfo,
  type LabeledPlatformsOptions,
  type LabeledPlatformsConfig,
} from './labeledPlatformsExport';

export {
  generateAssemblyPDF,
  type ExportMode,
  type ConnectorStats,
  type PDFGeneratorOptions,
} from './pdfGenerator';

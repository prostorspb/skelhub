/**
 * Services Barrel Export
 *
 * All services use SKELCAD Engine API instead of local workarounds.
 */

// API Client
export {
  SkelcadClient,
  SkelcadError,
  getSkelcadClient,
  configureSkelcadClient,
} from './skelcadClient';

// Connector Generation (replaces OpenSCAD generation)
export {
  generateConnector,
  generateAllConnectors,
  generateCustomConnector,
  computePortDirections,
  determineConnectionType,
  detectClusters,
  isInternalEdge,
  generatePreviewGeometry,
  type ConnectorParams,
  type PreviewGeometry,
} from './connectorService';

// Printability Validation (REQ-005)
export { validatePrintability } from './printabilityService';

// STL Export (replaces OpenSCAD → STL pipeline)
export {
  exportConnectorSTL,
  exportConnectorsSTL,
  exportMergedSTL,
  exportPanelSTL,
  exportZipBundle,
  downloadBlob,
  downloadConnectorSTL,
  downloadZipBundle,
  exportWithProgress,
  type ExportQuality,
  type ExportProgress,
  type ProgressCallback,
} from './exportService';

// BOM Generation (replaces local calculation)
export {
  generateBOM,
  formatBOMAsCSV,
  formatBOMAsText,
  formatOptimizationReport,
  validateBOM,
  downloadBOMAsCSV,
  downloadBOMAsText,
  type BOMWarning,
} from './bomService';

// Profile Management (replaces INITIAL_MATERIALS)
export {
  getProfiles,
  getProfile,
  getProfilesByType,
  searchProfiles,
  getRecommendedProfile,
  getCompatibleProfiles,
  formatProfileName,
  getProfileColor,
  getProfileShapeIcon,
  isTubeProfile,
  getInnerDiameter,
  getCrossSectionArea,
  invalidateCache as invalidateProfileCache,
} from './profileService';

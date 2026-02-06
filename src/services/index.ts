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

// Connector Geometry (client-side preview)
export {
  generateConnectorGeometry,
  createCoreGeometry,
  createPortGeometry,
  createPortHoleGeometry,
  getPortQuaternion,
  getPortPosition,
  getPortDefaultsFromProfile,
  CHAMFER_BASE_RATIO,
  type ConnectorGeometryParams,
  type PortGeometry,
  type ConnectorGeometry as ConnectorGeometryResult, // Renamed to avoid conflict with types/index.ts
  type ResolvedPortDefaults,
} from './connectorGeometry';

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
  isImperialProfile,
  isTubeProfile,
  getInnerDiameter,
  getCrossSectionArea,
  invalidateCache as invalidateProfileCache,
} from './profileService';

// Profile Utilities (grouping, search, auto-diameter)
export {
  groupProfilesByCategory,
  getCategoryName,
  searchProfiles as searchProfilesLocal,
  filterByDiameter,
  getPopularProfiles,
  getFavoriteProfiles,
  calculateAutoSizedDiameter,
  findClosestProfile,
  formatProfileName as formatProfileNameLocal,
  getProfileDescription,
  isCustomProfile,
} from './profileUtils';

// Connector CSG (WORKAROUND: REQ-012)
// Local CSG generation while Engine connector generation is not available
export {
  buildConnectorMesh,
  buildConnectorMeshForNode,
  type BuildConnectorParams,
} from './connectorCSG';

// Local STL Export (WORKAROUND: REQ-012)
// Local export while Engine export is not available
export {
  exportConnectorSTLLocal,
  exportConnectorByNodeId,
  exportAllConnectorsLocal,
  exportSelectedConnectorsLocal,
  exportWithProgressLocal,
  downloadBlob as downloadBlobLocal,
  downloadConnectorSTL as downloadConnectorSTLLocal,
  downloadAllConnectorsZIP,
  getConnectorStats,
  getConnectorList,
  type LocalExportConfig,
  type ConnectorExportInfo,
  type LocalExportProgress,
  type ExportProgress as LocalExportProgressType,
  type ExportQuality as LocalExportQuality,
} from './localExportService';

// Local BOM Service (independent from SKELCAD)
// Local BOM calculation without Engine dependency
export {
  generateBOMLocal,
  formatBOMAsCSV as formatBOMAsCSVLocal,
  formatBOMAsText as formatBOMAsTextLocal,
  formatOptimizationReport as formatOptimizationReportLocal,
  validateBOM as validateBOMLocal,
  downloadBOMAsCSV as downloadBOMAsCSVLocal,
  downloadBOMAsText as downloadBOMAsTextLocal,
  type LocalBOMConfig,
  type BOMWarning as LocalBOMWarning,
} from './localBomService';

// Export Modes (Mini-Frame, Labeled Platforms, PDF)
export {
  exportMiniFrame,
  getMiniFrameInfo,
  exportLabeledPlatforms,
  getLabeledPlatformsInfo,
  generateAssemblyPDF,
  type MiniFrameOptions,
  type MiniFrameExportConfig,
  type LabeledPlatformsOptions,
  type LabeledPlatformsConfig,
  type ExportMode,
  type ConnectorStats as ExportConnectorStats,
  type PDFGeneratorOptions,
} from './exportModes';

// Studio Service (data helpers for Studio mode)
export {
  getConnectorInfoList,
  getRodInfoList,
  getStudioStats,
  findConnectorByIndex,
  findRodsForConnector,
  findConnectorsForRod,
  type ConnectorInfo,
  type RodInfo,
  type StudioStats,
} from './studioService';

// Thingi10K Semantic Search (frame generation from 3D model library)
export {
  initThingi10k,
  initThingi10kLight,
  isInitialized as isThingi10kInitialized,
  searchModels as searchThingi10kModels,
  loadModel as loadThingi10kModel,
  getModelPath as getThingi10kModelPath,
  getModelMetadata as getThingi10kModelMetadata,
  type SearchResult as Thingi10kSearchResult,
  type ModelMetadata as Thingi10kModelMetadata,
} from './thingi10kService';

// Primitive Frame Library (built-in basic shapes)
export {
  PRIMITIVE_LIBRARY,
  searchPrimitives,
  getPrimitive,
  generatePrimitive,
  type PrimitiveFrame,
} from './primitiveLibrary';

// Frame Catalog (unified search: primitives → community → user)
export {
  searchCatalog,
  generateFromEntry,
  saveToUserCatalog,
  deleteFromUserCatalog,
  getUserCatalog,
  getCommunityCatalog,
  getPrimitiveCatalog,
  getFullCatalog,
  COMMUNITY_CATALOG,
  CATEGORY_NAMES,
  type CatalogEntry,
  type CatalogCategory,
  type SearchResult as CatalogSearchResult,
} from './frameCatalog';

// Arc Geometry (fillet/curve calculations)
export {
  buildArcCurve,
  buildArcCurveFromPoints,
  buildArcTubeGeometry,
  buildArcTubeFromEdge,
  getTangentAtStart,
  getTangentAtEnd,
  getPortDirectionAtArcEnd,
  calculateArcAngle,
  getArcPieceInfo,
  centerGeometry,
  orientForPrinting,
  isValidGeometry,
  type ArcCurveResult,
  type ArcTubeGeometryOptions,
  type ArcPieceInfo,
} from './arcGeometry';

// Arc Export (WORKAROUND: REQ-016)
// Local arc piece export while Engine support is not available
export {
  buildArcPieceMesh,
  exportArcPieceSTL,
  exportArcPieceByIndex,
  exportAllArcPieces,
  getArcPieceInfoList,
  type ArcExportConfig,
  type ArcPieceExportInfo,
} from './arcExportService';

// Project Storage (multi-project management)
export {
  // Projects list
  getProjectsList,
  saveProjectsList,
  getProjectMetadata,
  updateProjectMetadata,
  removeProjectFromList,
  // Project data
  getProjectCurrent,
  saveProjectCurrent,
  getProjectBackup,
  saveProjectBackup,
  deleteProjectBackup,
  // CRUD
  createProject,
  deleteProject,
  duplicateProject,
  // Active project
  getActiveProjectId,
  setActiveProjectId,
  // Share map
  getShareMap,
  addShareMapping,
  removeShareMapping,
  getProjectIdByShareId,
  // Thumbnails
  updateProjectThumbnail,
  // Migration
  hasLegacyProject,
  migrateLegacyProject,
  // Utilities
  getStorageUsage,
  exportAllProjects,
  // Cloud storage
  isCloudStorageAvailable,
  saveProjectToCloudStorage,
  loadProjectFromCloudStorage,
  deleteProjectFromCloudStorage,
  getAllProjects,
  syncProject,
  syncAllProjects,
  getProjectCloudStatus,
} from './projectStorage';

// Cloud Storage Service
export {
  isCloudStorageAvailable as checkCloudAvailable,
  getCurrentUserId,
  saveProjectToCloud,
  loadProjectFromCloud,
  deleteProjectFromCloud,
  listCloudProjects,
  loadProjectByShareId,
  syncProjectToCloud,
  syncAllProjectsToCloud,
  pullProjectFromCloud,
  getProjectSyncStatus,
  subscribeToProjectUpdates,
  migrateLocalProjectsToCloud,
  type CloudProject,
  type SyncResult,
  type CloudOperationResult,
} from './cloudStorageService';

// Thumbnail Generation
export {
  captureCanvasThumbnail,
  captureViewportThumbnail,
  generatePlaceholderThumbnail,
  captureThumbnailForProject,
} from './thumbnailService';

// Snap Service (comprehensive snap system)
export {
  findNodeSnap,
  findMidpointSnap,
  findEdgeSnap,
  findGridSnap,
  findAxisSnap,
  findPolarSnap,
  findStockLengthSnap,
  findBestSnap,
  findAllSnaps,
  applySnap,
  getSnapTypeName,
  getSnapTypeIcon,
  getSnapTypeColor,
  DEFAULT_SNAP_CONFIG,
  type SnapConfig,
  type SnapContext,
} from './snapService';

// Pattern Service (arrays, mirror, grid patterns)
export {
  // Linear Array
  createLinearArrayNodes,
  createLinearArray,
  // Radial Array
  createRadialArrayNodes,
  createRadialArray,
  // Mirror
  createMirrorNodes,
  createMirror,
  // Grid Pattern
  createGridPatternNodes,
  createGridPattern,
  // Utilities
  calculateCentroid,
  calculateBoundingBox,
  // Default configs
  DEFAULT_LINEAR_ARRAY_CONFIG,
  DEFAULT_RADIAL_ARRAY_CONFIG,
  DEFAULT_MIRROR_CONFIG,
  DEFAULT_GRID_PATTERN_CONFIG,
  // Types
  type PatternResult,
  type LinearArrayConfig,
  type RadialArrayConfig,
  type MirrorConfig,
  type GridPatternConfig,
} from './patternService';

// Constraint Service (geometry helpers and validation)
export {
  // Geometry helpers
  distance,
  edgeDirection,
  dot,
  cross,
  vectorLength,
  normalize,
  angleBetweenVectors,
  // Basic constraint validation
  checkAlongX,
  checkAlongY,
  checkAlongZ,
  checkParallel,
  checkPerpendicular,
  checkEqualLength,
  checkCoincident,
  checkMidpoint,
  checkCollinear,
  // Advanced constraint validation (Phase 3)
  checkOnPlane,
  checkCoplanar,
  checkSymmetricNodes,
  checkSymmetricEdges,
  checkHorizontal,
  checkVertical,
  checkOnEdge,
  // Plane helpers
  getPlaneNormal,
  mirrorPoint,
  // Constraint satisfied check
  isConstraintSatisfied,
  // Auto-constraint inference
  inferEdgeConstraints,
  // Constraint solver (basic)
  solveConstraints,
  // Constraint application
  applyAlongX,
  applyAlongY,
  applyAlongZ,
  applyLength,
} from './constraintService';

// Constraint Solver (Phase 5 - advanced)
export {
  // DOF calculation
  calculateDOF,
  calculateNodeDOF,
  CONSTRAINT_DOF_REMOVED,
  // Conflict detection
  checkConstraintConflict,
  findConflicts,
  // Redundancy detection
  isConstraintRedundant,
  findRedundant,
  // Iterative solver
  runIterativeSolver,
  // Suggested fixes
  generateSuggestedFixes,
  // Main solver
  solveConstraintSystem,
} from './constraintSolver';

// Constraint Orchestrator (unified API for constraint operations)
export {
  ConstraintOrchestrator,
  analyzeConstraintSystem,
  validateConstraint,
  solveConstraintSystemUnified,
  getSuggestedFixes,
  orchestratorGetEdgeLength,
  orchestratorGetAngle,
  type ConstraintSystemState,
  type ConstraintAnalysis,
  type ConstraintApplicationResult,
  type InferConstraintConfig,
} from './constraintOrchestrator';

// Stock Length Service (Phase 6)
export {
  // Catalogs
  DEFAULT_STOCK_CATALOGS,
  getStockCatalog,
  getStockLengthsForProfile,
  // Finding stock lengths
  findNearestStockLength,
  findMinAdjustmentStock,
  getStockSuggestions,
  // Cutting optimization
  optimizeCutting,
  optimizeCuttingMultiStock,
  // Edge utilities
  adjustEdgeToStockLength,
  getEdgeLength,
  isStockLength,
  getNonStockEdges,
  // Formatting
  formatStockLength,
  formatWaste,
  formatCuttingPlan,
  formatStockCuttingResult,
  // Types
  type StockLength,
  type StockCatalog,
  type CuttingPlan,
  type StockCuttingResult,
  type StockSuggestion,
} from './stockLengthService';

// Skeleton Generation Service (Dual Skeleton Architecture)
export {
  generateSpineRibsSkeleton,
  clearSkeletonElements,
  getSkeletonStats,
  type SkeletonGenerationResult,
  type SkeletonStats,
} from './skeletonService';

// Reinforce Edge Service (Edge Multiplication)
export {
  generateReinforcedEdges,
  calculateDefaultDiameter,
  getEdgeLength as getReinforceEdgeLength,
  isNodeConnected,
  getConnectedEdges,
  type ReinforceEdgeParams,
  type ReinforcementResult,
} from './reinforceEdgeService';

// Unified Connector Service (All connector types: rigid, arc, hinge, ball)
export {
  generateConnectorGeometry as generateUnifiedConnectorGeometry,
  arcEdgeToConnector,
  connectorToArcEdge,
  isMultiPartConnector,
  getConnectorExportFilenames,
  type GenerationContext,
  type GeneratedConnector,
  type GeneratedPart,
} from './unifiedConnectorService';

// Hinge Joint CSG (Pin, Barrel, Living hinges)
export {
  buildPinHinge,
  buildBarrelHinge,
  buildLivingHinge,
  buildHingeFromConfig,
  orientHingeToAxis,
  type HingeGeometryResult,
  type PinHingeConfig,
  type BarrelHingeConfig,
  type LivingHingeConfig,
} from './hingeCSG';

// Ball Joint CSG (Enclosed, Open, Snap sockets)
export {
  buildBallPart,
  buildSocketPart,
  buildSnapSocket,
  buildBallJoint,
  calculateMaxConeAngle,
  calculateCoverageForAngle,
  orientBallJoint,
  canAssemble,
  getBallJointPrintRecommendations,
  type BallJointGeometryResult,
  type BallPartConfig as BallPartCSGConfig, // Renamed to avoid conflict with types/index.ts
  type SocketPartConfig as SocketPartCSGConfig, // Renamed to avoid conflict with types/index.ts
} from './ballJointCSG';

// Joint Export Service (Multi-part hinge and ball joint export)
export {
  exportHingeConnector,
  exportBallJointConnector,
  exportJointConnector,
  exportAllJoints,
  generateJointBOM,
  isJointConnector,
  getConnectorPartCount,
  type JointExportResult,
  type JointPartExport,
  type JointBOMEntry,
  type JointPartBOM,
  type HardwareItem,
  type JointExportMode,
} from './jointExportService';

// Admin Service (user management, roles)
export {
  getCurrentUserRole,
  isAdmin,
  isModeratorOrAbove,
  hasAdminAccess,
  canModifyUser,
  getAssignableRoles,
  getUsers,
  getUserById,
  updateUserRole,
  blockUser,
  unblockUser,
  getAdminStats,
  type UserRole,
  type AdminUser,
  type UserListParams,
  type UserListResult,
  type ActionResult,
  type AdminStats,
} from './adminService';

// Audit Service (audit logging)
export {
  logAuditAction,
  getAuditLogs,
  getUserAuditHistory,
  getActionDescription,
  getActionSeverity,
  formatAuditLogMessage,
  getActionIcon,
  type AuditAction,
  type AuditLogEntry,
  type AuditLogParams,
  type AuditLogListParams,
  type AuditLogListResult,
} from './auditService';

// Materials Service (catalog, profiles, products)
export {
  // Utils
  getLocalizedText,
  // Materials
  getMaterials,
  getMaterialById,
  // Profiles
  getProfiles as getMaterialProfiles,
  getProfileById as getMaterialProfileById,
  getProfileByCode,
  getProfileGroups,
  getProfilesByGroup,
  // Connector presets
  getConnectorPreset as getProfileConnectorPreset,
  getConnectorPresetsForProfile,
  // End types
  getEndTypes,
  getEndTypesForProfile,
  // Domains
  getDomains,
  getProfilesForDomain,
  getProfileTemplates,
  // Products
  getProducts,
  getProductsForProfile,
  // User data
  getUserFavoriteProfiles,
  addFavoriteProfile,
  removeFavoriteProfile,
  getUserRecentProfiles,
  updateRecentProfile,
  getUserCustomProfiles,
  createCustomProfile,
  deleteCustomProfile,
  // Geo
  getCountries,
  getMarketplaceForCountry,
  detectGeoContext,
  // BOM
  calculateBOM as calculateMaterialsBOM,
  getMaterialProfiles as getMaterialProfileCombinations,
} from './materialsService';

// Materials Cache Service (IndexedDB)
export {
  getCachedMaterials,
  cacheMaterials,
  getCachedMaterial,
  getCachedProfiles,
  cacheProfiles,
  getCachedProfile,
  getCachedProfileByCode,
  getCachedProfilesByShape,
  getCachedProfilesByDomain,
  getCachedProfileGroups,
  cacheProfileGroups,
  getCachedEndTypes,
  cacheEndTypes,
  getCachedEndType,
  getCachedDomains,
  cacheDomains,
  getCachedConnectorPresets,
  cacheConnectorPresets,
  getCachedConnectorPresetForProfile,
  searchCachedProfiles,
  syncAllFromServer,
  getCacheStatus,
  clearCache as clearMaterialsCache,
  type SyncResult as MaterialsSyncResult,
  type CacheStatus,
} from './materialsCacheService';

// Materials Agent Service (AI product discovery)
export {
  materialsAgent,
  createSession as createAgentSession,
  getSession as getAgentSession,
  getSessionLogs as getAgentSessionLogs,
  executeTask as executeAgentTask,
  getTools as getAgentTools,
} from './materialsAgentService';

// Profile Connector Service (profile to connector integration)
export {
  getConnectorPortConfig,
  profileToLegacyFormat,
  getPrintRecommendation,
  calculateAdjustedDimensions,
  canProfilesConnect,
  type ConnectorPortConfig,
} from './profileConnectorService';

// NPrint Container Service (modular project format)
export {
  createNPrintZip,
  loadNPrintZip,
  projectDataToNPrint,
  nprintToProjectData,
  validateNPrintContainer,
  validateNodePrintExtension,
  detectFileType,
  isValidNPrintFile,
  extractSkeleton,
  addExtension,
  createSkeletonOnlyNPrint,
} from './nprintContainerService';

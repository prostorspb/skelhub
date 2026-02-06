/**
 * Stores Barrel Export
 */

export {
  useProjectStore,
  selectNodes,
  selectEdges,
  selectConnectors,
  selectPanels,
  selectConstraints,
  selectProfiles,
  selectIsLoading,
  selectError,
  selectCurrentProjectId,
  selectProjectName,
  useConnectorGeneration,
  useBOM,
  useUndo,
  useRedo,
  useHistory,
  useProjectFileIO,
} from './projectStore';

export {
  useUIStore,
  selectActiveModule,
  selectActiveTool,
  selectSelection,
  selectLanguage,
  type AppModule,
  type ToolType,
  type DrawPlane,
  type CameraView,
  type Selection,
  type FocusTarget,
} from './uiStore';

export {
  useAuthStore,
  selectUser,
  selectIsAuthenticated,
  selectIsAuthLoading,
  selectAuthError,
  selectFavoriteProfileIds,
  selectProjects as selectAuthProjects,
  useAuth,
  useFavorites,
  useProjects as useAuthProjects,
} from './authStore';

export {
  useProjectsStore,
  selectProjects as selectAllProjects,
  selectActiveProjectId,
  selectHasBackup,
  selectBackupAt,
  selectIsLoading as selectProjectsLoading,
  selectError as selectProjectsError,
  useActiveProject,
  useBackupStatus,
} from './projectsStore';

export {
  useConstraintStore,
  selectAutoConstraintConfig,
  selectSnapEnabled,
  selectGridSnapEnabled,
  selectGridSize,
  selectShowConstraints,
  selectShowDimensions,
  selectDimensionToolActive,
  selectActiveDimensionType,
  selectSolverResult,
  selectCurrentSnap,
  selectStockLengthConfig,
  useConstraintSettings,
  useSnapSettings,
  useDimensionTool,
  useConstraintSolver,
  useStockLengthSnap,
} from './constraintStore';

export {
  useAdminStore,
  selectCurrentRole,
  selectHasAdminAccess,
  selectHasModeratorAccess,
  selectAccessChecked,
  selectUsers,
  selectSelectedUser,
  selectAuditLogs,
  selectActiveTab,
  selectStats,
  useAdminAccess,
  useAdminUsers,
  useAdminAudit,
  type AdminTab,
} from './adminStore';

export {
  useMaterialsStore,
  useFilteredProfiles,
  useFavoriteProfiles,
  useRecentProfiles,
  useSelectedProfile,
  useProfilesByDomain,
  useCatalogReady,
} from './materialsStore';

// ============================================
// Service Configuration (Dependency Injection)
// ============================================

import { configureAuthContext } from '../services/skelcadClient';
import { useAuthStore } from './authStore';

/**
 * Configure services with store dependencies.
 * This bridges the gap between services and stores without
 * services importing stores directly (ADR-0001).
 */
configureAuthContext(() => ({
  userId: useAuthStore.getState().user?.id ?? null,
}));

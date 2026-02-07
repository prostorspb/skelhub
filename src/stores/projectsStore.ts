/**
 * Projects Store
 *
 * Manages the list of projects and project switching.
 * Works with projectStore for the currently active project.
 */

import { create } from 'zustand';
import {
  getProjectsList,
  getProjectMetadata,
  getProjectCurrent,
  getProjectBackup,
  saveProjectCurrent,
  saveProjectBackup,
  createProject as createProjectInStorage,
  deleteProject as deleteProjectInStorage,
  duplicateProject as duplicateProjectInStorage,
  getActiveProjectId,
  setActiveProjectId,
  updateProjectMetadata,
  updateProjectThumbnail,
  hasLegacyProject,
  migrateLegacyProject,
  getProjectIdByShareId,
} from '../services/projectStorage';
import type { ProjectMetadata, ProjectData } from '../types/project';

// ============================================
// State Types
// ============================================

interface ProjectsState {
  /** List of all projects */
  projects: ProjectMetadata[];

  /** Currently active project ID */
  activeProjectId: string | null;

  /** Whether we have a backup for the active project */
  hasBackup: boolean;

  /** When the backup was created */
  backupAt: number | null;

  /** Loading state */
  isLoading: boolean;

  /** Error message */
  error: string | null;
}

interface ProjectsActions {
  /** Initialize: load projects list from storage */
  initialize: () => void;

  /** Create a new project */
  createProject: (name?: string) => string;

  /** Open a project */
  openProject: (projectId: string) => ProjectData | null;

  /** Delete a project */
  deleteProject: (projectId: string) => void;

  /** Duplicate a project */
  duplicateProject: (projectId: string, newName?: string) => string | null;

  /** Rename a project */
  renameProject: (projectId: string, newName: string) => void;

  /** Create a backup of the current project */
  createBackup: (data: ProjectData) => void;

  /** Revert to backup */
  revertToBackup: () => ProjectData | null;

  /** Get project by share ID */
  getProjectByShareId: (shareId: string) => { metadata: ProjectMetadata; data: ProjectData } | null;

  /** Update thumbnail for a project */
  setThumbnail: (projectId: string, thumbnailDataUrl: string) => void;

  /** Refresh projects list from storage */
  refresh: () => void;

  /** Get share URL for active project */
  getShareUrl: () => string | null;

  /** Clear error */
  clearError: () => void;
}

type ProjectsStore = ProjectsState & ProjectsActions;

// ============================================
// Initial State
// ============================================

const initialState: ProjectsState = {
  projects: [],
  activeProjectId: null,
  hasBackup: false,
  backupAt: null,
  isLoading: false,
  error: null,
};

// ============================================
// Store
// ============================================

export const useProjectsStore = create<ProjectsStore>((set, get) => ({
  ...initialState,

  initialize: () => {
    set({ isLoading: true, error: null });

    try {
      // Check for legacy project migration
      if (hasLegacyProject()) {
        const migratedId = migrateLegacyProject();
        if (migratedId) {
          console.log('Migrated legacy project:', migratedId);
          setActiveProjectId(migratedId);
        }
      }

      // Load projects list
      const projects = getProjectsList();

      // Get active project
      const activeProjectId = getActiveProjectId();

      // Check backup status for active project
      let hasBackup = false;
      let backupAt: number | null = null;

      if (activeProjectId) {
        const metadata = getProjectMetadata(activeProjectId);
        if (metadata) {
          hasBackup = metadata.backupAt !== null;
          backupAt = metadata.backupAt;
        }
      }

      set({
        projects,
        activeProjectId,
        hasBackup,
        backupAt,
        isLoading: false,
      });
    } catch (error) {
      console.error('Failed to initialize projects store:', error);
      set({
        isLoading: false,
        error: 'Failed to load projects',
      });
    }
  },

  createProject: (name = 'Untitled') => {
    try {
      const { id } = createProjectInStorage(name);

      // Refresh list and set as active
      const projects = getProjectsList();
      setActiveProjectId(id);

      set({
        projects,
        activeProjectId: id,
        hasBackup: false,
        backupAt: null,
        error: null,
      });

      return id;
    } catch (error) {
      console.error('Failed to create project:', error);
      set({ error: 'Failed to create project' });
      return '';
    }
  },

  openProject: (projectId: string) => {
    try {
      const data = getProjectCurrent(projectId);
      if (!data) {
        set({ error: 'Project data not found' });
        return null;
      }

      const metadata = getProjectMetadata(projectId);
      setActiveProjectId(projectId);

      set({
        activeProjectId: projectId,
        hasBackup: metadata?.backupAt !== null,
        backupAt: metadata?.backupAt ?? null,
        error: null,
      });

      return data;
    } catch (error) {
      console.error('Failed to open project:', error);
      set({ error: 'Failed to open project' });
      return null;
    }
  },

  deleteProject: (projectId: string) => {
    try {
      const { activeProjectId } = get();

      deleteProjectInStorage(projectId);

      // Refresh list
      const projects = getProjectsList();

      // If we deleted the active project, clear it
      if (activeProjectId === projectId) {
        setActiveProjectId(null);
        set({
          projects,
          activeProjectId: null,
          hasBackup: false,
          backupAt: null,
          error: null,
        });
      } else {
        set({ projects, error: null });
      }
    } catch (error) {
      console.error('Failed to delete project:', error);
      set({ error: 'Failed to delete project' });
    }
  },

  duplicateProject: (projectId: string, newName?: string) => {
    try {
      const newId = duplicateProjectInStorage(projectId, newName);
      if (!newId) {
        set({ error: 'Failed to duplicate project' });
        return null;
      }

      // Refresh list
      const projects = getProjectsList();
      set({ projects, error: null });

      return newId;
    } catch (error) {
      console.error('Failed to duplicate project:', error);
      set({ error: 'Failed to duplicate project' });
      return null;
    }
  },

  renameProject: (projectId: string, newName: string) => {
    try {
      updateProjectMetadata(projectId, { name: newName });

      // Refresh list
      const projects = getProjectsList();
      set({ projects, error: null });
    } catch (error) {
      console.error('Failed to rename project:', error);
      set({ error: 'Failed to rename project' });
    }
  },

  createBackup: (data: ProjectData) => {
    const { activeProjectId } = get();
    if (!activeProjectId) {
      set({ error: 'No active project' });
      return;
    }

    try {
      // Save current state as backup
      saveProjectBackup(activeProjectId, data);

      // Also update current state
      saveProjectCurrent(activeProjectId, data);

      const metadata = getProjectMetadata(activeProjectId);
      const projects = getProjectsList();

      set({
        projects,
        hasBackup: true,
        backupAt: metadata?.backupAt ?? Date.now(),
        error: null,
      });
    } catch (error) {
      console.error('Failed to create backup:', error);
      set({ error: 'Failed to save backup' });
    }
  },

  revertToBackup: () => {
    const { activeProjectId, hasBackup } = get();
    if (!activeProjectId || !hasBackup) {
      set({ error: 'No backup available' });
      return null;
    }

    try {
      const backupData = getProjectBackup(activeProjectId);
      if (!backupData) {
        set({ error: 'Backup data not found' });
        return null;
      }

      // Restore backup as current
      saveProjectCurrent(activeProjectId, backupData);

      set({ error: null });
      return backupData;
    } catch (error) {
      console.error('Failed to revert to backup:', error);
      set({ error: 'Failed to revert' });
      return null;
    }
  },

  getProjectByShareId: (shareId: string) => {
    try {
      const projectId = getProjectIdByShareId(shareId);
      if (!projectId) {
        return null;
      }

      const metadata = getProjectMetadata(projectId);
      const data = getProjectCurrent(projectId);

      if (!metadata || !data) {
        return null;
      }

      return { metadata, data };
    } catch (error) {
      console.error('Failed to get project by share ID:', error);
      return null;
    }
  },

  setThumbnail: (projectId: string, thumbnailDataUrl: string) => {
    try {
      updateProjectThumbnail(projectId, thumbnailDataUrl);

      // Refresh list
      const projects = getProjectsList();
      set({ projects });
    } catch (error) {
      console.error('Failed to set thumbnail:', error);
    }
  },

  refresh: () => {
    const projects = getProjectsList();
    const { activeProjectId } = get();

    let hasBackup = false;
    let backupAt: number | null = null;

    if (activeProjectId) {
      const metadata = getProjectMetadata(activeProjectId);
      if (metadata) {
        hasBackup = metadata.backupAt !== null;
        backupAt = metadata.backupAt;
      }
    }

    set({ projects, hasBackup, backupAt });
  },

  getShareUrl: () => {
    const { activeProjectId } = get();
    if (!activeProjectId) return null;

    const metadata = getProjectMetadata(activeProjectId);
    if (!metadata) return null;

    return `${window.location.origin}/preview/${metadata.shareId}`;
  },

  clearError: () => {
    set({ error: null });
  },
}));

// ============================================
// Selectors
// ============================================

export const selectProjects = (state: ProjectsStore) => state.projects;
export const selectActiveProjectId = (state: ProjectsStore) => state.activeProjectId;
export const selectHasBackup = (state: ProjectsStore) => state.hasBackup;
export const selectBackupAt = (state: ProjectsStore) => state.backupAt;
export const selectIsLoading = (state: ProjectsStore) => state.isLoading;
export const selectError = (state: ProjectsStore) => state.error;

// ============================================
// Hooks
// ============================================

export function useActiveProject() {
  const activeProjectId = useProjectsStore((s) => s.activeProjectId);
  const projects = useProjectsStore((s) => s.projects);

  return projects.find((p) => p.id === activeProjectId) ?? null;
}

export function useBackupStatus() {
  const hasBackup = useProjectsStore((s) => s.hasBackup);
  const backupAt = useProjectsStore((s) => s.backupAt);

  return { hasBackup, backupAt };
}

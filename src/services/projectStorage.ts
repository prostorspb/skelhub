/**
 * Project Storage Service
 *
 * Unified storage API for multi-project management.
 * Supports both localStorage (offline) and Supabase cloud storage.
 * Handles two-state model: current (working) and backup (checkpoint).
 */

import { nanoid } from 'nanoid';
import type {
  ProjectMetadata,
  ProjectData,
  ShareMap,
  ConnectorConfig,
} from '../types/project';
import {
  STORAGE_KEYS,
  PROJECT_VERSION,
} from '../types/project';
import {
  isCloudStorageAvailable,
  saveProjectToCloud,
  loadProjectFromCloud,
  deleteProjectFromCloud,
  listCloudProjects,
  getCurrentUserId,
  getProjectSyncStatus,
} from './cloudStorageService';

// ============================================
// Default Values
// ============================================

const DEFAULT_CONNECTOR_CONFIG: ConnectorConfig = {
  coreConfig: {
    type: 'sphere',
    size: 0,
  },
  tolerance: 0.2,
  wallThickness: 0,
  insertionDepth: 0,
  gripLength: 0,
  neckLength: 0,
  chamferEntry: 0,
  chamferTransition: 2.0,
  transitionType: 'chamfer',
  clusterThreshold: 25,
  enableClustering: true,
};

// ============================================
// Projects List Operations
// ============================================

/**
 * Get all projects metadata
 */
export function getProjectsList(): ProjectMetadata[] {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.PROJECTS_LIST);
    if (!data) return [];
    return JSON.parse(data) as ProjectMetadata[];
  } catch (error) {
    console.error('Failed to load projects list:', error);
    return [];
  }
}

/**
 * Save projects list to localStorage
 */
export function saveProjectsList(projects: ProjectMetadata[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.PROJECTS_LIST, JSON.stringify(projects));
  } catch (error) {
    console.error('Failed to save projects list:', error);
    throw new Error('Failed to save projects list');
  }
}

/**
 * Get project metadata by ID
 */
export function getProjectMetadata(projectId: string): ProjectMetadata | null {
  const projects = getProjectsList();
  return projects.find((p) => p.id === projectId) ?? null;
}

/**
 * Update project metadata
 */
export function updateProjectMetadata(
  projectId: string,
  updates: Partial<ProjectMetadata>
): void {
  const projects = getProjectsList();
  const index = projects.findIndex((p) => p.id === projectId);
  if (index === -1) {
    throw new Error(`Project ${projectId} not found`);
  }
  projects[index] = { ...projects[index], ...updates };
  saveProjectsList(projects);
}

/**
 * Delete project from list (does not delete data)
 */
export function removeProjectFromList(projectId: string): void {
  const projects = getProjectsList();
  const filtered = projects.filter((p) => p.id !== projectId);
  saveProjectsList(filtered);
}

// ============================================
// Project Data Operations
// ============================================

/**
 * Get current (working) state of a project
 */
export function getProjectCurrent(projectId: string): ProjectData | null {
  try {
    const key = STORAGE_KEYS.projectCurrent(projectId);
    const data = localStorage.getItem(key);
    if (!data) return null;
    return JSON.parse(data) as ProjectData;
  } catch (error) {
    console.error(`Failed to load project ${projectId} current state:`, error);
    return null;
  }
}

/**
 * Save current (working) state of a project
 */
export function saveProjectCurrent(projectId: string, data: ProjectData): void {
  try {
    const key = STORAGE_KEYS.projectCurrent(projectId);
    localStorage.setItem(key, JSON.stringify(data));

    // Update metadata
    updateProjectMetadata(projectId, {
      modifiedAt: Date.now(),
      nodeCount: Object.keys(data.nodes).length,
      edgeCount: Object.keys(data.edges).length,
      name: data.name,
    });
  } catch (error) {
    console.error(`Failed to save project ${projectId} current state:`, error);
    throw new Error('Failed to save project');
  }
}

/**
 * Get backup (checkpoint) state of a project
 */
export function getProjectBackup(projectId: string): ProjectData | null {
  try {
    const key = STORAGE_KEYS.projectBackup(projectId);
    const data = localStorage.getItem(key);
    if (!data) return null;
    return JSON.parse(data) as ProjectData;
  } catch (error) {
    console.error(`Failed to load project ${projectId} backup:`, error);
    return null;
  }
}

/**
 * Save backup (checkpoint) state of a project
 */
export function saveProjectBackup(projectId: string, data: ProjectData): void {
  try {
    const key = STORAGE_KEYS.projectBackup(projectId);
    localStorage.setItem(key, JSON.stringify(data));

    // Update backupAt in metadata
    updateProjectMetadata(projectId, {
      backupAt: Date.now(),
    });
  } catch (error) {
    console.error(`Failed to save project ${projectId} backup:`, error);
    throw new Error('Failed to save backup');
  }
}

/**
 * Delete backup state
 */
export function deleteProjectBackup(projectId: string): void {
  try {
    const key = STORAGE_KEYS.projectBackup(projectId);
    localStorage.removeItem(key);
    updateProjectMetadata(projectId, { backupAt: null });
  } catch (error) {
    console.error(`Failed to delete project ${projectId} backup:`, error);
  }
}

// ============================================
// Project CRUD Operations
// ============================================

/**
 * Create a new project
 */
export function createProject(name: string = 'Untitled'): { id: string; shareId: string } {
  const id = crypto.randomUUID();
  const shareId = nanoid(8);

  // Create metadata
  const metadata: ProjectMetadata = {
    id,
    shareId,
    name,
    createdAt: Date.now(),
    modifiedAt: Date.now(),
    backupAt: null,
    nodeCount: 0,
    edgeCount: 0,
    storageType: 'local',
  };

  // Create initial data
  const data: ProjectData = {
    id,
    name,
    version: PROJECT_VERSION,
    nodes: {},
    edges: {},
    arcEdges: {},
    panels: {},
    constraints: {},
    constructionLines: {},
    referencePoints: {},
    connectorConfig: { ...DEFAULT_CONNECTOR_CONFIG },
    customProfiles: {},
  };

  // Save to storage
  const projects = getProjectsList();
  projects.unshift(metadata); // Add to beginning
  saveProjectsList(projects);
  saveProjectCurrent(id, data);

  // Update share map
  addShareMapping(shareId, id);

  return { id, shareId };
}

/**
 * Delete a project completely
 */
export function deleteProject(projectId: string): void {
  // Get metadata for share ID
  const metadata = getProjectMetadata(projectId);

  // Remove from list
  removeProjectFromList(projectId);

  // Remove data
  try {
    localStorage.removeItem(STORAGE_KEYS.projectCurrent(projectId));
    localStorage.removeItem(STORAGE_KEYS.projectBackup(projectId));
  } catch (error) {
    console.error(`Failed to delete project ${projectId} data:`, error);
  }

  // Remove share mapping
  if (metadata?.shareId) {
    removeShareMapping(metadata.shareId);
  }
}

/**
 * Duplicate a project
 */
export function duplicateProject(projectId: string, newName?: string): string | null {
  const sourceData = getProjectCurrent(projectId);
  const sourceMeta = getProjectMetadata(projectId);

  if (!sourceData || !sourceMeta) {
    return null;
  }

  const { id: newId } = createProject(
    newName ?? `${sourceMeta.name} (Copy)`
  );

  // Copy data with new ID
  const newData: ProjectData = {
    ...sourceData,
    id: newId,
    name: newName ?? `${sourceMeta.name} (Copy)`,
  };

  saveProjectCurrent(newId, newData);

  return newId;
}

// ============================================
// Active Project Operations
// ============================================

/**
 * Get active project ID
 */
export function getActiveProjectId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_PROJECT);
  } catch {
    return null;
  }
}

/**
 * Set active project ID
 */
export function setActiveProjectId(projectId: string | null): void {
  try {
    if (projectId) {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_PROJECT, projectId);
    } else {
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_PROJECT);
    }
  } catch (error) {
    console.error('Failed to set active project:', error);
  }
}

// ============================================
// Share Map Operations
// ============================================

/**
 * Get share ID to project ID mapping
 */
export function getShareMap(): ShareMap {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.SHARE_MAP);
    if (!data) return {};
    return JSON.parse(data) as ShareMap;
  } catch {
    return {};
  }
}

/**
 * Save share map
 */
function saveShareMap(map: ShareMap): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SHARE_MAP, JSON.stringify(map));
  } catch (error) {
    console.error('Failed to save share map:', error);
  }
}

/**
 * Add share ID mapping
 */
export function addShareMapping(shareId: string, projectId: string): void {
  const map = getShareMap();
  map[shareId] = projectId;
  saveShareMap(map);
}

/**
 * Remove share ID mapping
 */
export function removeShareMapping(shareId: string): void {
  const map = getShareMap();
  delete map[shareId];
  saveShareMap(map);
}

/**
 * Get project ID by share ID
 */
export function getProjectIdByShareId(shareId: string): string | null {
  const map = getShareMap();
  return map[shareId] ?? null;
}

// ============================================
// Thumbnail Operations
// ============================================

/**
 * Update project thumbnail
 */
export function updateProjectThumbnail(projectId: string, thumbnailDataUrl: string): void {
  updateProjectMetadata(projectId, { thumbnailDataUrl });
}

// ============================================
// Migration from Legacy Format
// ============================================

/**
 * Check if legacy project exists
 */
export function hasLegacyProject(): boolean {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.LEGACY_PROJECT);
    return data !== null;
  } catch {
    return false;
  }
}

/**
 * Migrate legacy project to new format
 */
export function migrateLegacyProject(): string | null {
  try {
    const legacyData = localStorage.getItem(STORAGE_KEYS.LEGACY_PROJECT);
    if (!legacyData) return null;

    const legacy = JSON.parse(legacyData);

    // Create new project with legacy data
    const { id } = createProject(legacy.name ?? 'Migrated Project');

    // Build project data from legacy format
    const projectData: ProjectData = {
      id,
      name: legacy.name ?? 'Migrated Project',
      version: PROJECT_VERSION,
      nodes: legacy.nodes ?? {},
      edges: legacy.edges ?? {},
      arcEdges: legacy.arcEdges ?? {},
      panels: legacy.panels ?? {},
      constraints: legacy.constraints ?? {},
      constructionLines: legacy.constructionLines ?? {},
      referencePoints: legacy.referencePoints ?? {},
      connectorConfig: legacy.connectorConfig ?? { ...DEFAULT_CONNECTOR_CONFIG },
      customProfiles: legacy.customProfiles ?? {},
    };

    saveProjectCurrent(id, projectData);

    // Remove legacy key
    localStorage.removeItem(STORAGE_KEYS.LEGACY_PROJECT);

    console.log('Migrated legacy project to new format:', id);
    return id;
  } catch (error) {
    console.error('Failed to migrate legacy project:', error);
    return null;
  }
}

// ============================================
// Storage Utilities
// ============================================

/**
 * Get approximate storage usage in bytes
 */
export function getStorageUsage(): { used: number; projects: Record<string, number> } {
  const usage: Record<string, number> = {};
  let total = 0;

  const projects = getProjectsList();
  for (const project of projects) {
    const currentKey = STORAGE_KEYS.projectCurrent(project.id);
    const backupKey = STORAGE_KEYS.projectBackup(project.id);

    const currentData = localStorage.getItem(currentKey);
    const backupData = localStorage.getItem(backupKey);

    const size = (currentData?.length ?? 0) + (backupData?.length ?? 0);
    usage[project.id] = size;
    total += size;
  }

  // Add list and map
  const listData = localStorage.getItem(STORAGE_KEYS.PROJECTS_LIST);
  const mapData = localStorage.getItem(STORAGE_KEYS.SHARE_MAP);
  total += (listData?.length ?? 0) + (mapData?.length ?? 0);

  return { used: total, projects: usage };
}

/**
 * Export all projects as JSON (for backup)
 */
export function exportAllProjects(): string {
  const projects = getProjectsList();
  const fullData = projects.map((meta) => ({
    metadata: meta,
    current: getProjectCurrent(meta.id),
    backup: getProjectBackup(meta.id),
  }));

  return JSON.stringify({
    version: PROJECT_VERSION,
    exportedAt: new Date().toISOString(),
    projects: fullData,
  }, null, 2);
}

// ============================================
// Cloud Storage Operations
// ============================================

/**
 * Check if cloud storage is available
 */
export { isCloudStorageAvailable };

/**
 * Save project to cloud (manual sync)
 */
export async function saveProjectToCloudStorage(projectId: string): Promise<{ success: boolean; error?: string }> {
  const data = getProjectCurrent(projectId);
  const metadata = getProjectMetadata(projectId);

  if (!data || !metadata) {
    return { success: false, error: 'Project not found locally' };
  }

  const result = await saveProjectToCloud(data, metadata);

  if (result.success) {
    // Update local metadata to mark as cloud-synced
    updateProjectMetadata(projectId, { storageType: 'cloud' });
  }

  return result;
}

/**
 * Load project from cloud to local
 */
export async function loadProjectFromCloudStorage(projectId: string): Promise<{ success: boolean; error?: string }> {
  const cloudProject = await loadProjectFromCloud(projectId);

  if (!cloudProject) {
    return { success: false, error: 'Project not found in cloud' };
  }

  // Check if project already exists locally
  const existingMetadata = getProjectMetadata(projectId);

  if (existingMetadata) {
    // Update existing project
    saveProjectCurrent(projectId, cloudProject.data);
    updateProjectMetadata(projectId, {
      ...cloudProject.metadata,
      storageType: 'cloud',
    });
  } else {
    // Add new project from cloud
    const projects = getProjectsList();
    projects.unshift({
      ...cloudProject.metadata,
      storageType: 'cloud',
    });
    saveProjectsList(projects);
    saveProjectCurrent(projectId, cloudProject.data);

    // Update share map
    addShareMapping(cloudProject.metadata.shareId, projectId);
  }

  return { success: true };
}

/**
 * Delete project from cloud
 */
export async function deleteProjectFromCloudStorage(projectId: string): Promise<{ success: boolean; error?: string }> {
  return deleteProjectFromCloud(projectId);
}

/**
 * Get combined list of local and cloud projects
 */
export async function getAllProjects(): Promise<ProjectMetadata[]> {
  const localProjects = getProjectsList();

  if (!isCloudStorageAvailable()) {
    return localProjects;
  }

  const userId = await getCurrentUserId();
  if (!userId) {
    return localProjects;
  }

  const cloudProjects = await listCloudProjects();

  // Merge lists, preferring cloud metadata for duplicates
  const projectMap = new Map<string, ProjectMetadata>();

  // Add local projects first
  for (const project of localProjects) {
    projectMap.set(project.id, project);
  }

  // Add/update with cloud projects
  for (const project of cloudProjects) {
    const existing = projectMap.get(project.id);
    if (existing) {
      // Merge: keep cloud metadata but mark if local has newer changes
      projectMap.set(project.id, {
        ...project,
        backupAt: existing.backupAt, // Keep local backup info
        storageType: 'cloud',
      });
    } else {
      projectMap.set(project.id, project);
    }
  }

  // Sort by modification time
  return Array.from(projectMap.values()).sort(
    (a, b) => b.modifiedAt - a.modifiedAt
  );
}

/**
 * Sync a project (upload if local newer, download if cloud newer)
 */
export async function syncProject(projectId: string): Promise<{ success: boolean; action: 'uploaded' | 'downloaded' | 'none'; error?: string }> {
  const localData = getProjectCurrent(projectId);
  const localMetadata = getProjectMetadata(projectId);

  if (!localData || !localMetadata) {
    // Try to download from cloud
    const result = await loadProjectFromCloudStorage(projectId);
    return {
      success: result.success,
      action: result.success ? 'downloaded' : 'none',
      error: result.error,
    };
  }

  const status = await getProjectSyncStatus(projectId, localMetadata.modifiedAt);

  switch (status) {
    case 'synced':
      return { success: true, action: 'none' };

    case 'local_newer':
    case 'not_in_cloud': {
      const result = await saveProjectToCloudStorage(projectId);
      return {
        success: result.success,
        action: result.success ? 'uploaded' : 'none',
        error: result.error,
      };
    }

    case 'cloud_newer': {
      const result = await loadProjectFromCloudStorage(projectId);
      return {
        success: result.success,
        action: result.success ? 'downloaded' : 'none',
        error: result.error,
      };
    }

    default:
      return { success: false, action: 'none', error: 'Unknown sync status' };
  }
}

/**
 * Sync all local projects to cloud
 */
export async function syncAllProjects(): Promise<{ success: boolean; synced: number; errors: string[] }> {
  const localProjects = getProjectsList();
  let synced = 0;
  const errors: string[] = [];

  for (const project of localProjects) {
    const result = await syncProject(project.id);
    if (result.success && result.action !== 'none') {
      synced++;
    } else if (!result.success && result.error) {
      errors.push(`${project.name}: ${result.error}`);
    }
  }

  return { success: errors.length === 0, synced, errors };
}

/**
 * Get sync status for a project
 */
export async function getProjectCloudStatus(projectId: string): Promise<'synced' | 'local_newer' | 'cloud_newer' | 'local_only' | 'cloud_only'> {
  const localMetadata = getProjectMetadata(projectId);

  if (!localMetadata) {
    return 'cloud_only';
  }

  if (!isCloudStorageAvailable()) {
    return 'local_only';
  }

  const status = await getProjectSyncStatus(projectId, localMetadata.modifiedAt);

  if (status === 'not_in_cloud') {
    return 'local_only';
  }

  return status;
}

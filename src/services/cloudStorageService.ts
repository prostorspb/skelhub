/**
 * Cloud Storage Service
 *
 * Handles project storage and synchronization with Supabase.
 * Provides bidirectional sync between localStorage and cloud.
 */

import { getSupabase } from './supabaseClient';
import type { ProjectMetadata, ProjectData } from '../types/project';

// ============================================
// Types
// ============================================

export interface CloudProject {
  id: string;
  user_id: string;
  share_id: string;
  name: string;
  data: ProjectData;
  thumbnail_url: string | null;
  node_count: number;
  edge_count: number;
  created_at: string;
  updated_at: string;
}

export interface SyncResult {
  success: boolean;
  error?: string;
  syncedProjects?: string[];
}

export interface CloudOperationResult {
  success: boolean;
  error?: string;
  projectId?: string;
}

// ============================================
// Cloud Storage Operations
// ============================================

/**
 * Check if cloud storage is available (user logged in + Supabase configured)
 */
export function isCloudStorageAvailable(): boolean {
  const supabase = getSupabase();
  return supabase !== null;
}

/**
 * Get current user ID
 */
export async function getCurrentUserId(): Promise<string | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data: { user } } = await supabase.auth.getUser();
  return user?.id ?? null;
}

/**
 * Save project to cloud
 */
export async function saveProjectToCloud(
  projectData: ProjectData,
  metadata: Partial<ProjectMetadata>
): Promise<CloudOperationResult> {
  const supabase = getSupabase();
  if (!supabase) {
    return { success: false, error: 'Cloud storage not available' };
  }

  const userId = await getCurrentUserId();
  if (!userId) {
    return { success: false, error: 'Not authenticated' };
  }

  try {
    const { data, error } = await supabase
      .from('projects')
      .upsert({
        id: projectData.id,
        user_id: userId,
        share_id: metadata.shareId ?? projectData.id.slice(0, 8),
        name: projectData.name,
        data: projectData,
        thumbnail_url: metadata.thumbnailDataUrl ?? null,
        node_count: Object.keys(projectData.nodes).length,
        edge_count: Object.keys(projectData.edges).length,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'id',
      })
      .select('id')
      .single();

    if (error) {
      console.error('[CloudStorage] Save error:', error);
      return { success: false, error: error.message };
    }

    return { success: true, projectId: data.id };
  } catch (err) {
    console.error('[CloudStorage] Save exception:', err);
    return { success: false, error: 'Failed to save to cloud' };
  }
}

/**
 * Load project from cloud
 */
export async function loadProjectFromCloud(
  projectId: string
): Promise<{ data: ProjectData; metadata: ProjectMetadata } | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .single();

    if (error || !data) {
      console.error('[CloudStorage] Load error:', error);
      return null;
    }

    const cloudProject = data as CloudProject;

    return {
      data: cloudProject.data,
      metadata: {
        id: cloudProject.id,
        shareId: cloudProject.share_id,
        name: cloudProject.name,
        createdAt: new Date(cloudProject.created_at).getTime(),
        modifiedAt: new Date(cloudProject.updated_at).getTime(),
        backupAt: null,
        nodeCount: cloudProject.node_count,
        edgeCount: cloudProject.edge_count,
        thumbnailDataUrl: cloudProject.thumbnail_url ?? undefined,
        storageType: 'cloud',
      },
    };
  } catch (err) {
    console.error('[CloudStorage] Load exception:', err);
    return null;
  }
}

/**
 * Delete project from cloud
 */
export async function deleteProjectFromCloud(
  projectId: string
): Promise<CloudOperationResult> {
  const supabase = getSupabase();
  if (!supabase) {
    return { success: false, error: 'Cloud storage not available' };
  }

  const userId = await getCurrentUserId();
  if (!userId) {
    return { success: false, error: 'Not authenticated' };
  }

  try {
    const { error } = await supabase
      .from('projects')
      .delete()
      .eq('id', projectId)
      .eq('user_id', userId);

    if (error) {
      console.error('[CloudStorage] Delete error:', error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err) {
    console.error('[CloudStorage] Delete exception:', err);
    return { success: false, error: 'Failed to delete from cloud' };
  }
}

/**
 * List all cloud projects for current user
 */
export async function listCloudProjects(): Promise<ProjectMetadata[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  const userId = await getCurrentUserId();
  if (!userId) return [];

  try {
    const { data, error } = await supabase
      .from('projects')
      .select('id, share_id, name, node_count, edge_count, thumbnail_url, created_at, updated_at')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });

    if (error) {
      console.error('[CloudStorage] List error:', error);
      return [];
    }

    return data.map((row) => ({
      id: row.id,
      shareId: row.share_id,
      name: row.name,
      createdAt: new Date(row.created_at).getTime(),
      modifiedAt: new Date(row.updated_at).getTime(),
      backupAt: null,
      nodeCount: row.node_count,
      edgeCount: row.edge_count,
      thumbnailDataUrl: row.thumbnail_url ?? undefined,
      storageType: 'cloud' as const,
    }));
  } catch (err) {
    console.error('[CloudStorage] List exception:', err);
    return [];
  }
}

/**
 * Load project by share ID (public access)
 */
export async function loadProjectByShareId(
  shareId: string
): Promise<{ data: ProjectData; metadata: ProjectMetadata } | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('share_id', shareId)
      .single();

    if (error || !data) {
      console.error('[CloudStorage] Load by share ID error:', error);
      return null;
    }

    const cloudProject = data as CloudProject;

    return {
      data: cloudProject.data,
      metadata: {
        id: cloudProject.id,
        shareId: cloudProject.share_id,
        name: cloudProject.name,
        createdAt: new Date(cloudProject.created_at).getTime(),
        modifiedAt: new Date(cloudProject.updated_at).getTime(),
        backupAt: null,
        nodeCount: cloudProject.node_count,
        edgeCount: cloudProject.edge_count,
        thumbnailDataUrl: cloudProject.thumbnail_url ?? undefined,
        storageType: 'cloud',
      },
    };
  } catch (err) {
    console.error('[CloudStorage] Load by share ID exception:', err);
    return null;
  }
}

// ============================================
// Sync Operations
// ============================================

/**
 * Sync local project to cloud
 */
export async function syncProjectToCloud(
  projectId: string,
  localData: ProjectData,
  localMetadata: ProjectMetadata
): Promise<SyncResult> {
  const result = await saveProjectToCloud(localData, localMetadata);

  if (result.success) {
    return { success: true, syncedProjects: [projectId] };
  }

  return { success: false, error: result.error };
}

/**
 * Sync all local projects to cloud
 */
export async function syncAllProjectsToCloud(
  projects: Array<{ data: ProjectData; metadata: ProjectMetadata }>
): Promise<SyncResult> {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { success: false, error: 'Not authenticated' };
  }

  const syncedProjects: string[] = [];
  const errors: string[] = [];

  for (const project of projects) {
    const result = await saveProjectToCloud(project.data, project.metadata);
    if (result.success) {
      syncedProjects.push(project.data.id);
    } else {
      errors.push(`${project.data.name}: ${result.error}`);
    }
  }

  if (errors.length > 0) {
    return {
      success: false,
      error: errors.join('; '),
      syncedProjects,
    };
  }

  return { success: true, syncedProjects };
}

/**
 * Pull project from cloud to local (download)
 */
export async function pullProjectFromCloud(
  projectId: string
): Promise<{ data: ProjectData; metadata: ProjectMetadata } | null> {
  return loadProjectFromCloud(projectId);
}

/**
 * Get sync status for a project
 */
export async function getProjectSyncStatus(
  projectId: string,
  localModifiedAt: number
): Promise<'synced' | 'local_newer' | 'cloud_newer' | 'not_in_cloud'> {
  const supabase = getSupabase();
  if (!supabase) return 'not_in_cloud';

  try {
    const { data, error } = await supabase
      .from('projects')
      .select('updated_at')
      .eq('id', projectId)
      .single();

    if (error || !data) {
      return 'not_in_cloud';
    }

    const cloudModifiedAt = new Date(data.updated_at).getTime();

    // Allow 1 second tolerance for sync
    const tolerance = 1000;

    if (Math.abs(cloudModifiedAt - localModifiedAt) < tolerance) {
      return 'synced';
    }

    return localModifiedAt > cloudModifiedAt ? 'local_newer' : 'cloud_newer';
  } catch {
    return 'not_in_cloud';
  }
}

// ============================================
// Realtime Subscriptions (optional)
// ============================================

/**
 * Subscribe to project updates (for collaborative editing in future)
 */
export function subscribeToProjectUpdates(
  projectId: string,
  onUpdate: (data: ProjectData) => void
): (() => void) | null {
  const supabase = getSupabase();
  if (!supabase) return null;

  const channel = supabase
    .channel(`project:${projectId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'projects',
        filter: `id=eq.${projectId}`,
      },
      (payload) => {
        const cloudProject = payload.new as CloudProject;
        onUpdate(cloudProject.data);
      }
    )
    .subscribe();

  // Return unsubscribe function
  return () => {
    supabase.removeChannel(channel);
  };
}

// ============================================
// Migration Helpers
// ============================================

/**
 * Migrate local projects to cloud for new user
 */
export async function migrateLocalProjectsToCloud(
  localProjects: Array<{ data: ProjectData; metadata: ProjectMetadata }>
): Promise<SyncResult> {
  const userId = await getCurrentUserId();
  if (!userId) {
    return { success: false, error: 'Not authenticated' };
  }

  // Get existing cloud projects to avoid duplicates
  const cloudProjects = await listCloudProjects();
  const cloudProjectIds = new Set(cloudProjects.map((p) => p.id));

  // Filter out projects that already exist in cloud
  const projectsToMigrate = localProjects.filter(
    (p) => !cloudProjectIds.has(p.data.id)
  );

  if (projectsToMigrate.length === 0) {
    return { success: true, syncedProjects: [] };
  }

  return syncAllProjectsToCloud(projectsToMigrate);
}

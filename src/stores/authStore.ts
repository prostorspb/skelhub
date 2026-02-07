/**
 * Auth Store
 *
 * Manages authentication state: user, session, favorites.
 * Integrates with Supabase for persistence.
 */

import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';
import type { User } from '../types/auth';
import { mapSupabaseUser, generateAvatarUrl } from '../types/auth';
import {
  getSupabase,
  isSupabaseConfigured,
  signInWithEmail as supabaseSignInEmail,
  signUpWithEmail as supabaseSignUpEmail,
  signInWithGoogle as supabaseSignInGoogle,
  signOut as supabaseSignOut,
  getFavoriteProfileIds,
  addFavoriteProfile,
  removeFavoriteProfile,
  restoreSessionFromUrl,
  generateSessionTransferUrl,
} from '../services/supabaseClient';
// Cloud storage imports (used in project sync)
import {
  getAllProjects,
  syncAllProjects,
  syncProject,
  saveProjectToCloudStorage,
  loadProjectFromCloudStorage,
  deleteProjectFromCloudStorage,
  getProjectCloudStatus,
} from '../services/projectStorage';
import type { ProjectMetadata } from '../types/project';

// ============================================
// Types
// ============================================

interface AuthState {
  // User state
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isInitialized: boolean;
  error: string | null;

  // Favorites (synced with Supabase)
  favoriteProfileIds: string[];
  favoritesLoading: boolean;

  // Projects (from cloud storage)
  projects: ProjectMetadata[];
  projectsLoading: boolean;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  syncError: string | null;

  // Modals
  authModalOpen: boolean;
  authModalTab: 'login' | 'register';
  accountModalOpen: boolean;
}

interface AuthActions {
  // Initialization
  initialize: () => Promise<void>;

  // Auth actions
  signInWithEmail: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signUpWithEmail: (email: string, password: string) => Promise<{ success: boolean; needsEmailConfirmation: boolean; error?: string }>;
  signInWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  signOut: () => Promise<void>;
  clearError: () => void;

  // Session transfer (for LAN access)
  getSessionTransferUrl: (targetOrigin: string) => Promise<string | null>;

  // Favorites
  loadFavorites: () => Promise<void>;
  toggleFavorite: (profileId: string) => Promise<void>;
  isFavorite: (profileId: string) => boolean;

  // Projects
  loadProjects: () => Promise<void>;
  syncProjects: () => Promise<{ success: boolean; synced: number; errors: string[] }>;
  syncSingleProject: (projectId: string) => Promise<{ success: boolean; error?: string }>;
  uploadProject: (projectId: string) => Promise<{ success: boolean; error?: string }>;
  downloadProject: (projectId: string) => Promise<{ success: boolean; error?: string }>;
  deleteCloudProject: (projectId: string) => Promise<{ success: boolean; error?: string }>;
  getProjectStatus: (projectId: string) => Promise<'synced' | 'local_newer' | 'cloud_newer' | 'local_only' | 'cloud_only'>;

  // Modals
  openAuthModal: (tab?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  setAuthModalTab: (tab: 'login' | 'register') => void;
  openAccountModal: () => void;
  closeAccountModal: () => void;
}

type AuthStore = AuthState & AuthActions;

// ============================================
// Initial State
// ============================================

const initialState: AuthState = {
  user: null,
  session: null,
  isLoading: false,
  isInitialized: false,
  error: null,

  favoriteProfileIds: [],
  favoritesLoading: false,

  projects: [],
  projectsLoading: false,
  syncStatus: 'idle',
  syncError: null,

  authModalOpen: false,
  authModalTab: 'login',
  accountModalOpen: false,
};

// ============================================
// Store
// ============================================

export const useAuthStore = create<AuthStore>()((set, get) => ({
  ...initialState,

  // ============================================
  // Initialization
  // ============================================

  initialize: async () => {
    const supabase = getSupabase();

    // If Supabase is not configured, mark as initialized and return
    if (!supabase) {
      set({ isInitialized: true });
      return;
    }

    set({ isLoading: true });

    try {
      // First, try to restore session from URL (for LAN access transfer)
      await restoreSessionFromUrl();

      // Get current session
      const { data: { session } } = await supabase.auth.getSession();

      if (session?.user) {
        const user = mapSupabaseUser(session.user);
        // If no avatar, generate one
        if (!user.avatarUrl) {
          user.avatarUrl = generateAvatarUrl(user.email);
        }
        set({ user, session });

        // Load favorites in background
        get().loadFavorites();
      }

      // Listen for auth changes
      supabase.auth.onAuthStateChange(async (event, session) => {
        if (event === 'SIGNED_IN' && session?.user) {
          const user = mapSupabaseUser(session.user);
          if (!user.avatarUrl) {
            user.avatarUrl = generateAvatarUrl(user.email);
          }
          set({ user, session, authModalOpen: false });
          get().loadFavorites();
        } else if (event === 'SIGNED_OUT') {
          set({
            user: null,
            session: null,
            favoriteProfileIds: [],
            projects: [],
          });
        }
      });
    } catch (error) {
      console.error('[AuthStore] Initialization error:', error);
    } finally {
      set({ isLoading: false, isInitialized: true });
    }
  },

  // ============================================
  // Auth Actions
  // ============================================

  signInWithEmail: async (email, password) => {
    if (!isSupabaseConfigured()) {
      return { success: false, error: 'Auth not configured' };
    }

    set({ isLoading: true, error: null });

    const result = await supabaseSignInEmail(email, password);

    if (!result.success) {
      set({ isLoading: false, error: result.error || 'Sign in failed' });
    } else {
      set({ isLoading: false });
    }

    return result;
  },

  signUpWithEmail: async (email, password) => {
    if (!isSupabaseConfigured()) {
      return { success: false, needsEmailConfirmation: false, error: 'Auth not configured' };
    }

    set({ isLoading: true, error: null });

    const result = await supabaseSignUpEmail(email, password);

    if (!result.success) {
      set({ isLoading: false, error: result.error || 'Sign up failed' });
    } else {
      set({ isLoading: false });
    }

    return result;
  },

  signInWithGoogle: async () => {
    if (!isSupabaseConfigured()) {
      return { success: false, error: 'Auth not configured' };
    }

    set({ isLoading: true, error: null });

    const result = await supabaseSignInGoogle();

    if (!result.success) {
      set({ isLoading: false, error: result.error || 'Google sign in failed' });
    }
    // Note: Loading will be cleared when OAuth callback completes

    return result;
  },

  signOut: async () => {
    if (!isSupabaseConfigured()) return;

    set({ isLoading: true });

    await supabaseSignOut();

    set({
      isLoading: false,
      user: null,
      session: null,
      favoriteProfileIds: [],
      projects: [],
      accountModalOpen: false,
    });
  },

  clearError: () => {
    set({ error: null });
  },

  // ============================================
  // Session Transfer
  // ============================================

  getSessionTransferUrl: async (targetOrigin: string) => {
    return generateSessionTransferUrl(targetOrigin);
  },

  // ============================================
  // Favorites
  // ============================================

  loadFavorites: async () => {
    const { user } = get();
    if (!user) return;

    set({ favoritesLoading: true });

    const ids = await getFavoriteProfileIds(user.id);
    set({ favoriteProfileIds: ids, favoritesLoading: false });
  },

  toggleFavorite: async (profileId) => {
    const { user, favoriteProfileIds } = get();

    // If not logged in, toggle locally (will not persist)
    if (!user) {
      const ids = favoriteProfileIds.includes(profileId)
        ? favoriteProfileIds.filter((id) => id !== profileId)
        : [...favoriteProfileIds, profileId];
      set({ favoriteProfileIds: ids });
      return;
    }

    // Optimistic update
    const isFav = favoriteProfileIds.includes(profileId);
    const newIds = isFav
      ? favoriteProfileIds.filter((id) => id !== profileId)
      : [...favoriteProfileIds, profileId];
    set({ favoriteProfileIds: newIds });

    // Sync with Supabase
    const success = isFav
      ? await removeFavoriteProfile(user.id, profileId)
      : await addFavoriteProfile(user.id, profileId);

    // Rollback on failure
    if (!success) {
      set({ favoriteProfileIds });
    }
  },

  isFavorite: (profileId) => {
    return get().favoriteProfileIds.includes(profileId);
  },

  // ============================================
  // Projects
  // ============================================

  loadProjects: async () => {
    set({ projectsLoading: true });

    try {
      // Get combined list of local and cloud projects
      const projects = await getAllProjects();
      set({ projects, projectsLoading: false });
    } catch (error) {
      console.error('[AuthStore] Failed to load projects:', error);
      set({ projectsLoading: false });
    }
  },

  syncProjects: async () => {
    const { user } = get();
    if (!user) {
      return { success: false, synced: 0, errors: ['Not authenticated'] };
    }

    set({ syncStatus: 'syncing', syncError: null });

    try {
      const result = await syncAllProjects();

      if (result.success) {
        set({ syncStatus: 'synced' });
        // Reload projects after sync
        await get().loadProjects();
      } else {
        set({ syncStatus: 'error', syncError: result.errors.join('; ') });
      }

      return result;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Sync failed';
      set({ syncStatus: 'error', syncError: errorMsg });
      return { success: false, synced: 0, errors: [errorMsg] };
    }
  },

  syncSingleProject: async (projectId) => {
    const { user } = get();
    if (!user) {
      return { success: false, error: 'Not authenticated' };
    }

    try {
      const result = await syncProject(projectId);
      if (result.success) {
        await get().loadProjects();
      }
      return { success: result.success, error: result.error };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Sync failed' };
    }
  },

  uploadProject: async (projectId) => {
    const { user } = get();
    if (!user) {
      return { success: false, error: 'Not authenticated' };
    }

    try {
      const result = await saveProjectToCloudStorage(projectId);
      if (result.success) {
        await get().loadProjects();
      }
      return result;
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Upload failed' };
    }
  },

  downloadProject: async (projectId) => {
    try {
      const result = await loadProjectFromCloudStorage(projectId);
      if (result.success) {
        await get().loadProjects();
      }
      return result;
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Download failed' };
    }
  },

  deleteCloudProject: async (projectId) => {
    const { user } = get();
    if (!user) {
      return { success: false, error: 'Not authenticated' };
    }

    try {
      const result = await deleteProjectFromCloudStorage(projectId);
      if (result.success) {
        await get().loadProjects();
      }
      return result;
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Delete failed' };
    }
  },

  getProjectStatus: async (projectId) => {
    return getProjectCloudStatus(projectId);
  },

  // ============================================
  // Modals
  // ============================================

  openAuthModal: (tab = 'login') => {
    set({ authModalOpen: true, authModalTab: tab, error: null });
  },

  closeAuthModal: () => {
    set({ authModalOpen: false, error: null });
  },

  setAuthModalTab: (tab) => {
    set({ authModalTab: tab, error: null });
  },

  openAccountModal: () => {
    set({ accountModalOpen: true });
    get().loadProjects();
  },

  closeAccountModal: () => {
    set({ accountModalOpen: false });
  },
}));

// ============================================
// Selectors
// ============================================

export const selectUser = (state: AuthStore) => state.user;
export const selectIsAuthenticated = (state: AuthStore) => state.user !== null;
export const selectIsAuthLoading = (state: AuthStore) => state.isLoading;
export const selectAuthError = (state: AuthStore) => state.error;
export const selectFavoriteProfileIds = (state: AuthStore) => state.favoriteProfileIds;
export const selectProjects = (state: AuthStore) => state.projects;

// ============================================
// Hooks
// ============================================

/**
 * Hook for authentication status.
 */
export function useAuth() {
  const user = useAuthStore((s) => s.user);
  const isLoading = useAuthStore((s) => s.isLoading);
  const isInitialized = useAuthStore((s) => s.isInitialized);
  const error = useAuthStore((s) => s.error);
  const signInWithEmail = useAuthStore((s) => s.signInWithEmail);
  const signUpWithEmail = useAuthStore((s) => s.signUpWithEmail);
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const signOut = useAuthStore((s) => s.signOut);
  const clearError = useAuthStore((s) => s.clearError);

  return {
    user,
    isLoading,
    isInitialized,
    isAuthenticated: user !== null,
    error,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    signOut,
    clearError,
  };
}

/**
 * Hook for favorite profiles.
 */
export function useFavorites() {
  const favoriteProfileIds = useAuthStore((s) => s.favoriteProfileIds);
  const toggleFavorite = useAuthStore((s) => s.toggleFavorite);
  const isFavorite = useAuthStore((s) => s.isFavorite);
  const isLoading = useAuthStore((s) => s.favoritesLoading);

  return {
    favoriteProfileIds,
    toggleFavorite,
    isFavorite,
    isLoading,
  };
}

/**
 * Hook for user projects with cloud sync.
 */
export function useProjects() {
  const projects = useAuthStore((s) => s.projects);
  const isLoading = useAuthStore((s) => s.projectsLoading);
  const syncStatus = useAuthStore((s) => s.syncStatus);
  const syncError = useAuthStore((s) => s.syncError);
  const loadProjects = useAuthStore((s) => s.loadProjects);
  const syncProjects = useAuthStore((s) => s.syncProjects);
  const syncSingleProject = useAuthStore((s) => s.syncSingleProject);
  const uploadProject = useAuthStore((s) => s.uploadProject);
  const downloadProject = useAuthStore((s) => s.downloadProject);
  const deleteCloudProject = useAuthStore((s) => s.deleteCloudProject);
  const getProjectStatus = useAuthStore((s) => s.getProjectStatus);

  return {
    projects,
    isLoading,
    syncStatus,
    syncError,
    loadProjects,
    syncProjects,
    syncSingleProject,
    uploadProject,
    downloadProject,
    deleteCloudProject,
    getProjectStatus,
  };
}

/**
 * Supabase Client
 *
 * Provides typed access to Supabase Auth and Database.
 * Configuration via environment variables.
 *
 * Supports accessing from both localhost and LAN IP addresses
 * via session transfer URL or re-login.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

// ============================================
// Configuration
// ============================================

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Check for required environment variables
const isConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

if (!isConfigured && import.meta.env.DEV) {
  console.warn(
    '[Supabase] Missing environment variables. Auth features will be disabled.\n' +
    'Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local'
  );
}

// ============================================
// Client Instance
// ============================================

let supabaseInstance: SupabaseClient | null = null;

/**
 * Get the Supabase client instance.
 * Returns null if Supabase is not configured.
 */
export function getSupabase(): SupabaseClient | null {
  if (!isConfigured) {
    return null;
  }

  if (!supabaseInstance) {
    supabaseInstance = createClient(
      SUPABASE_URL as string,
      SUPABASE_ANON_KEY as string,
      {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
        },
      }
    );
  }

  return supabaseInstance;
}

/**
 * Check if Supabase is configured and available.
 */
export function isSupabaseConfigured(): boolean {
  return isConfigured;
}

// ============================================
// Auth Helpers
// ============================================

export interface SignInResult {
  success: boolean;
  error?: string;
}

export interface SignUpResult {
  success: boolean;
  needsEmailConfirmation: boolean;
  error?: string;
}

/**
 * Sign in with email and password.
 */
export async function signInWithEmail(
  email: string,
  password: string
): Promise<SignInResult> {
  const supabase = getSupabase();
  if (!supabase) {
    return { success: false, error: 'Auth not configured' };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Sign up with email and password.
 */
export async function signUpWithEmail(
  email: string,
  password: string
): Promise<SignUpResult> {
  const supabase = getSupabase();
  if (!supabase) {
    return { success: false, needsEmailConfirmation: false, error: 'Auth not configured' };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  });

  if (error) {
    return { success: false, needsEmailConfirmation: false, error: error.message };
  }

  // Check if email confirmation is required
  const needsEmailConfirmation = !data.session;

  return { success: true, needsEmailConfirmation };
}

/**
 * Sign in with Google OAuth.
 */
export async function signInWithGoogle(): Promise<SignInResult> {
  const supabase = getSupabase();
  if (!supabase) {
    return { success: false, error: 'Auth not configured' };
  }

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  });

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Sign out the current user.
 */
export async function signOut(): Promise<SignInResult> {
  const supabase = getSupabase();
  if (!supabase) {
    return { success: false, error: 'Auth not configured' };
  }

  const { error } = await supabase.auth.signOut();

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

// ============================================
// Session Transfer (for LAN access)
// ============================================

/**
 * Generate a URL to transfer session to another origin (e.g., from localhost to LAN IP).
 * The URL contains the session tokens as hash parameters.
 *
 * @param targetOrigin - The target origin (e.g., "http://192.168.1.111:5173")
 * @param path - Optional path (default: current path)
 * @returns Transfer URL or null if no session
 */
export async function generateSessionTransferUrl(
  targetOrigin: string,
  path?: string
): Promise<string | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return null;

  const targetPath = path || window.location.pathname;
  const params = new URLSearchParams({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    type: 'session_transfer',
  });

  return `${targetOrigin}${targetPath}#${params.toString()}`;
}

/**
 * Restore session from URL hash parameters.
 * Call this on app initialization to handle session transfers.
 *
 * @returns true if session was restored
 */
export async function restoreSessionFromUrl(): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;

  const hash = window.location.hash.substring(1);
  if (!hash) return false;

  const params = new URLSearchParams(hash);
  const type = params.get('type');
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');

  // Only process session transfer URLs
  if (type !== 'session_transfer' || !accessToken || !refreshToken) {
    return false;
  }

  console.log('[Supabase] Restoring session from URL...');

  const { error } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });

  if (error) {
    console.error('[Supabase] Failed to restore session:', error);
    return false;
  }

  // Clean up URL (remove hash)
  const cleanUrl = window.location.pathname + window.location.search;
  window.history.replaceState(null, '', cleanUrl);

  console.log('[Supabase] Session restored successfully');
  return true;
}

/**
 * Get LAN IP transfer URLs for current session.
 * Returns URLs for common local network addresses.
 */
export async function getLanTransferUrls(): Promise<{ ip: string; url: string }[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return [];

  const currentHost = window.location.hostname;
  const port = window.location.port ? `:${window.location.port}` : '';
  const protocol = window.location.protocol;
  const path = window.location.pathname;

  const urls: { ip: string; url: string }[] = [];

  // If on localhost, suggest common LAN IPs
  if (currentHost === 'localhost' || currentHost === '127.0.0.1') {
    // Common home network ranges
    const commonIps = [
      '192.168.1.111',
      '192.168.0.111',
      '192.168.1.100',
      '192.168.0.100',
    ];

    for (const ip of commonIps) {
      const url = await generateSessionTransferUrl(`${protocol}//${ip}${port}`, path);
      if (url) {
        urls.push({ ip, url });
      }
    }
  } else {
    // If on LAN IP, suggest localhost
    const url = await generateSessionTransferUrl(`${protocol}//localhost${port}`, path);
    if (url) {
      urls.push({ ip: 'localhost', url });
    }
  }

  return urls;
}

// ============================================
// Profile Helpers
// ============================================

/**
 * Get user profile from database.
 */
export async function getUserProfile(userId: string) {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    console.error('[Supabase] Failed to get profile:', error);
    return null;
  }

  return data;
}

/**
 * Create or update user profile.
 */
export async function upsertUserProfile(
  userId: string,
  profile: { displayName?: string; avatarUrl?: string }
) {
  const supabase = getSupabase();
  if (!supabase) return false;

  const { error } = await supabase
    .from('user_profiles')
    .upsert({
      id: userId,
      display_name: profile.displayName,
      avatar_url: profile.avatarUrl,
      updated_at: new Date().toISOString(),
    });

  if (error) {
    console.error('[Supabase] Failed to upsert profile:', error);
    return false;
  }

  return true;
}

// ============================================
// Favorites Helpers
// ============================================

/**
 * Get user's favorite profile IDs.
 */
export async function getFavoriteProfileIds(userId: string): Promise<string[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('favorite_profiles')
    .select('profile_id')
    .eq('user_id', userId);

  if (error) {
    console.error('[Supabase] Failed to get favorites:', error);
    return [];
  }

  return data.map((row) => row.profile_id);
}

/**
 * Add a profile to favorites.
 */
export async function addFavoriteProfile(
  userId: string,
  profileId: string
): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;

  const { error } = await supabase
    .from('favorite_profiles')
    .insert({ user_id: userId, profile_id: profileId });

  if (error) {
    console.error('[Supabase] Failed to add favorite:', error);
    return false;
  }

  return true;
}

/**
 * Remove a profile from favorites.
 */
export async function removeFavoriteProfile(
  userId: string,
  profileId: string
): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;

  const { error } = await supabase
    .from('favorite_profiles')
    .delete()
    .eq('user_id', userId)
    .eq('profile_id', profileId);

  if (error) {
    console.error('[Supabase] Failed to remove favorite:', error);
    return false;
  }

  return true;
}

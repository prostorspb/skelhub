/**
 * Materials Service - User Data API
 *
 * Functions for user favorites, recent profiles, and custom profiles.
 */

import { getSupabaseClient, isSupabaseConfigured } from './client';
import { toCamelCaseArray } from './mappers';
import type { UserCustomProfile } from '../../types/materials';

// ============================================
// Favorites
// ============================================

/** Get user's favorite profile IDs */
export async function getUserFavoriteProfiles(): Promise<string[]> {
  if (!isSupabaseConfigured()) return [];

  const { data: { user } } = await getSupabaseClient().auth.getUser();
  if (!user) return [];

  const { data, error } = await getSupabaseClient()
    .from('user_favorite_profiles')
    .select('profile_id')
    .eq('user_id', user.id);

  if (error) {
    console.error('Failed to load favorites:', error);
    return [];
  }

  return (data || []).map((row) => row.profile_id);
}

/** Add profile to favorites */
export async function addFavoriteProfile(profileId: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;

  const { data: { user } } = await getSupabaseClient().auth.getUser();
  if (!user) return false;

  const { error } = await getSupabaseClient()
    .from('user_favorite_profiles')
    .insert({ user_id: user.id, profile_id: profileId });

  if (error && error.code !== '23505') { // Ignore duplicate
    console.error('Failed to add favorite:', error);
    return false;
  }

  return true;
}

/** Remove profile from favorites */
export async function removeFavoriteProfile(profileId: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;

  const { data: { user } } = await getSupabaseClient().auth.getUser();
  if (!user) return false;

  const { error } = await getSupabaseClient()
    .from('user_favorite_profiles')
    .delete()
    .eq('user_id', user.id)
    .eq('profile_id', profileId);

  if (error) {
    console.error('Failed to remove favorite:', error);
    return false;
  }

  return true;
}

// ============================================
// Recent Profiles
// ============================================

/** Get user's recent profiles */
export async function getUserRecentProfiles(limit = 10): Promise<string[]> {
  if (!isSupabaseConfigured()) return [];

  const { data: { user } } = await getSupabaseClient().auth.getUser();
  if (!user) return [];

  const { data, error } = await getSupabaseClient()
    .from('user_recent_profiles')
    .select('profile_id')
    .eq('user_id', user.id)
    .order('used_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Failed to load recent profiles:', error);
    return [];
  }

  return (data || []).map((row) => row.profile_id);
}

/** Update recent profile usage */
export async function updateRecentProfile(profileId: string): Promise<void> {
  if (!isSupabaseConfigured()) return;

  const { data: { user } } = await getSupabaseClient().auth.getUser();
  if (!user) return;

  // Use the stored function
  await getSupabaseClient().rpc('update_recent_profile', {
    p_user_id: user.id,
    p_profile_id: profileId,
  });
}

// ============================================
// Custom Profiles
// ============================================

/** Get user's custom profiles */
export async function getUserCustomProfiles(): Promise<UserCustomProfile[]> {
  if (!isSupabaseConfigured()) return [];

  const { data: { user } } = await getSupabaseClient().auth.getUser();
  if (!user) return [];

  const { data, error } = await getSupabaseClient()
    .from('user_custom_profiles')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed to load custom profiles:', error);
    return [];
  }

  return toCamelCaseArray<UserCustomProfile>(data || []);
}

/** Create custom profile */
export async function createCustomProfile(
  profile: Omit<UserCustomProfile, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;

  const { data: { user } } = await getSupabaseClient().auth.getUser();
  if (!user) return null;

  const { data, error } = await getSupabaseClient()
    .from('user_custom_profiles')
    .insert({
      user_id: user.id,
      code: profile.code,
      name_i18n: profile.nameI18n,
      shape: profile.shape,
      form: profile.form,
      outer_diameter: profile.outerDiameter,
      inner_diameter: profile.innerDiameter,
      wall_thickness: profile.wallThickness,
      width: profile.width,
      height: profile.height,
      sides: profile.sides,
      custom_path: profile.customPath,
      is_public: profile.isPublic,
    })
    .select('id')
    .single();

  if (error) {
    console.error('Failed to create custom profile:', error);
    return null;
  }

  return data.id;
}

/** Delete custom profile */
export async function deleteCustomProfile(id: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;

  const { data: { user } } = await getSupabaseClient().auth.getUser();
  if (!user) return false;

  const { error } = await getSupabaseClient()
    .from('user_custom_profiles')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    console.error('Failed to delete custom profile:', error);
    return false;
  }

  return true;
}

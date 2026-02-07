/**
 * Materials Service - Profiles API
 *
 * Functions for fetching profiles and materials from Supabase.
 */

import { getSupabaseClient, isSupabaseConfigured } from './client';
import { toCamelCase, toCamelCaseArray } from './mappers';
import type {
  Material,
  Profile,
  ProfileGroup,
  ProfileSearchParams,
} from '../../types/materials';

// ============================================
// Materials
// ============================================

/** Get all active materials */
export async function getMaterials(): Promise<Material[]> {
  if (!isSupabaseConfigured()) {
    console.warn('Supabase not configured, returning empty materials');
    return [];
  }

  const { data, error } = await getSupabaseClient()
    .from('materials')
    .select('*')
    .eq('is_active', true)
    .order('category')
    .order('name_i18n->en');

  if (error) {
    console.error('Failed to load materials:', error);
    return [];
  }

  return toCamelCaseArray<Material>(data || []);
}

/** Get material by ID */
export async function getMaterialById(id: string): Promise<Material | null> {
  if (!isSupabaseConfigured()) return null;

  const { data, error } = await getSupabaseClient()
    .from('materials')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Failed to load material:', error);
    return null;
  }

  return toCamelCase<Material>(data);
}

// ============================================
// Profiles
// ============================================

/** Get all active profiles */
export async function getProfiles(params?: ProfileSearchParams): Promise<Profile[]> {
  if (!isSupabaseConfigured()) {
    console.warn('Supabase not configured, returning empty profiles');
    return [];
  }

  let query = getSupabaseClient()
    .from('profiles')
    .select('*')
    .eq('is_active', true);

  // Apply filters
  if (params?.shape) {
    query = query.eq('shape', params.shape);
  }
  if (params?.form) {
    query = query.eq('form', params.form);
  }
  if (params?.domain) {
    query = query.eq('domain', params.domain);
  }
  if (params?.tags && params.tags.length > 0) {
    query = query.contains('tags', params.tags);
  }
  if (params?.minDiameter !== undefined) {
    query = query.gte('outer_diameter', params.minDiameter);
  }
  if (params?.maxDiameter !== undefined) {
    query = query.lte('outer_diameter', params.maxDiameter);
  }
  if (params?.query) {
    // Search in name (both languages)
    const q = params.query.toLowerCase();
    query = query.or(`name_i18n->en.ilike.%${q}%,name_i18n->ru.ilike.%${q}%,code.ilike.%${q}%`);
  }

  // Pagination
  if (params?.limit) {
    query = query.limit(params.limit);
  }
  if (params?.offset) {
    query = query.range(params.offset, params.offset + (params.limit || 50) - 1);
  }

  // Order
  query = query.order('sort_order').order('outer_diameter');

  const { data, error } = await query;

  if (error) {
    console.error('Failed to load profiles:', error);
    return [];
  }

  return toCamelCaseArray<Profile>(data || []);
}

/** Get profile by ID */
export async function getProfileById(id: string): Promise<Profile | null> {
  if (!isSupabaseConfigured()) return null;

  const { data, error } = await getSupabaseClient()
    .from('profiles')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Failed to load profile:', error);
    return null;
  }

  return toCamelCase<Profile>(data);
}

/** Get profile by code */
export async function getProfileByCode(code: string): Promise<Profile | null> {
  if (!isSupabaseConfigured()) return null;

  const { data, error } = await getSupabaseClient()
    .from('profiles')
    .select('*')
    .eq('code', code)
    .single();

  if (error) {
    console.error('Failed to load profile:', error);
    return null;
  }

  return toCamelCase<Profile>(data);
}

/** Get profile groups */
export async function getProfileGroups(): Promise<ProfileGroup[]> {
  if (!isSupabaseConfigured()) return [];

  const { data, error } = await getSupabaseClient()
    .from('profile_groups')
    .select('*')
    .eq('is_active', true)
    .order('sort_order');

  if (error) {
    console.error('Failed to load profile groups:', error);
    return [];
  }

  return toCamelCaseArray<ProfileGroup>(data || []);
}

/** Get profiles in a group */
export async function getProfilesByGroup(groupId: string): Promise<Profile[]> {
  if (!isSupabaseConfigured()) return [];

  const { data, error } = await getSupabaseClient()
    .from('profile_group_members')
    .select('profile_id, profiles(*)')
    .eq('group_id', groupId)
    .order('sort_order');

  if (error) {
    console.error('Failed to load group profiles:', error);
    return [];
  }

  return (data || [])
    .map((row: Record<string, unknown>) => row.profiles)
    .filter(Boolean)
    .map((p: unknown) => toCamelCase<Profile>(p as Record<string, unknown>));
}

/**
 * Materials Service - End Types API
 *
 * Functions for end types from Supabase.
 */

import { getSupabaseClient, isSupabaseConfigured } from './client';
import { toCamelCase, toCamelCaseArray } from './mappers';
import type {
  EndType,
  ProfileEndType,
} from '../../types/materials';

// ============================================
// End Types
// ============================================

/** Get all active end types */
export async function getEndTypes(): Promise<EndType[]> {
  if (!isSupabaseConfigured()) return [];

  const { data, error } = await getSupabaseClient()
    .from('end_types')
    .select('*')
    .eq('is_active', true)
    .order('category')
    .order('sort_order');

  if (error) {
    console.error('Failed to load end types:', error);
    return [];
  }

  return toCamelCaseArray<EndType>(data || []);
}

/** Get end types compatible with a profile */
export async function getEndTypesForProfile(profileId: string): Promise<ProfileEndType[]> {
  if (!isSupabaseConfigured()) return [];

  const { data, error } = await getSupabaseClient()
    .from('profile_end_types')
    .select('*, end_types(*)')
    .eq('profile_id', profileId);

  if (error) {
    console.error('Failed to load profile end types:', error);
    return [];
  }

  return (data || []).map((row) => ({
    ...toCamelCase<ProfileEndType>(row),
    endType: row.end_types ? toCamelCase<EndType>(row.end_types) : undefined,
  }));
}

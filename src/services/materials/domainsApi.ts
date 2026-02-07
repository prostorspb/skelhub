/**
 * Materials Service - Domains API
 *
 * Functions for domains and profile templates from Supabase.
 */

import { getSupabaseClient, isSupabaseConfigured } from './client';
import { toCamelCase, toCamelCaseArray } from './mappers';
import type {
  Domain,
  Profile,
  ProfileTemplate,
} from '../../types/materials';

// ============================================
// Domains
// ============================================

/** Get all active domains */
export async function getDomains(): Promise<Domain[]> {
  if (!isSupabaseConfigured()) return [];

  const { data, error } = await getSupabaseClient()
    .from('domains')
    .select('*')
    .eq('is_active', true)
    .order('sort_order');

  if (error) {
    console.error('Failed to load domains:', error);
    return [];
  }

  return toCamelCaseArray<Domain>(data || []);
}

/** Get recommended profiles for a domain */
export async function getProfilesForDomain(domainCode: string): Promise<Profile[]> {
  if (!isSupabaseConfigured()) return [];

  const { data, error } = await getSupabaseClient()
    .from('domain_profiles')
    .select('profiles(*), domains!inner(code)')
    .eq('domains.code', domainCode)
    .eq('is_recommended', true)
    .order('sort_order');

  if (error) {
    console.error('Failed to load domain profiles:', error);
    return [];
  }

  return (data || [])
    .map((row: Record<string, unknown>) => row.profiles)
    .filter(Boolean)
    .map((p: unknown) => toCamelCase<Profile>(p as Record<string, unknown>));
}

/** Get profile templates */
export async function getProfileTemplates(domainId?: string): Promise<ProfileTemplate[]> {
  if (!isSupabaseConfigured()) return [];

  let query = getSupabaseClient()
    .from('profile_templates')
    .select('*')
    .eq('is_active', true);

  if (domainId) {
    query = query.eq('domain_id', domainId);
  }

  const { data, error } = await query.order('sort_order');

  if (error) {
    console.error('Failed to load profile templates:', error);
    return [];
  }

  return toCamelCaseArray<ProfileTemplate>(data || []);
}

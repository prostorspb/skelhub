/**
 * Materials Service - Connector Presets API
 *
 * Functions for connector presets from Supabase.
 */

import { getSupabaseClient, isSupabaseConfigured } from './client';
import { toCamelCase, toCamelCaseArray } from './mappers';
import type {
  ProfileConnectorPreset,
  ConnectorType,
} from '../../types/materials';

// ============================================
// Connector Presets
// ============================================

/** Get connector presets for a profile */
export async function getConnectorPresets(
  profileId: string,
  connectorType?: ConnectorType
): Promise<ProfileConnectorPreset[]> {
  if (!isSupabaseConfigured()) return [];

  let query = getSupabaseClient()
    .from('profile_connector_presets')
    .select('*')
    .eq('profile_id', profileId);

  if (connectorType) {
    query = query.eq('connector_type', connectorType);
  }

  const { data, error } = await query.order('is_default', { ascending: false });

  if (error) {
    console.error('Failed to load connector presets:', error);
    return [];
  }

  return toCamelCaseArray<ProfileConnectorPreset>(data || []);
}

/** Get default connector preset for profile and type */
export async function getDefaultConnectorPreset(
  profileId: string,
  connectorType: ConnectorType
): Promise<ProfileConnectorPreset | null> {
  if (!isSupabaseConfigured()) return null;

  const { data, error } = await getSupabaseClient()
    .from('profile_connector_presets')
    .select('*')
    .eq('profile_id', profileId)
    .eq('connector_type', connectorType)
    .eq('is_default', true)
    .maybeSingle();

  if (error) {
    console.error('Failed to load default connector preset:', error);
    return null;
  }

  return data ? toCamelCase<ProfileConnectorPreset>(data) : null;
}

/** Create connector preset */
export async function createConnectorPreset(
  preset: Omit<ProfileConnectorPreset, 'id' | 'createdAt' | 'updatedAt'>
): Promise<{ success: boolean; id?: string; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  const dbPreset = {
    profile_id: preset.profileId,
    connector_type: preset.connectorType,
    insertion_depth: preset.insertionDepth,
    grip_length: preset.gripLength,
    neck_length: preset.neckLength,
    chamfer_entry: preset.chamferEntry,
    chamfer_transition: preset.chamferTransition,
    tolerance: preset.tolerance,
    interference_fit: preset.interferenceFit,
    transition_type: preset.transitionType,
    hinge_pin_diameter: preset.hingePinDiameter,
    ball_diameter: preset.ballDiameter,
    is_default: preset.isDefault,
    notes: preset.notes,
  };

  const { data, error } = await getSupabaseClient()
    .from('profile_connector_presets')
    .insert(dbPreset)
    .select('id')
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, id: data.id };
}

/** Update connector preset */
export async function updateConnectorPreset(
  id: string,
  updates: Partial<Omit<ProfileConnectorPreset, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  const dbUpdates: Record<string, unknown> = {};
  if (updates.profileId !== undefined) dbUpdates.profile_id = updates.profileId;
  if (updates.connectorType !== undefined) dbUpdates.connector_type = updates.connectorType;
  if (updates.insertionDepth !== undefined) dbUpdates.insertion_depth = updates.insertionDepth;
  if (updates.gripLength !== undefined) dbUpdates.grip_length = updates.gripLength;
  if (updates.neckLength !== undefined) dbUpdates.neck_length = updates.neckLength;
  if (updates.chamferEntry !== undefined) dbUpdates.chamfer_entry = updates.chamferEntry;
  if (updates.chamferTransition !== undefined) dbUpdates.chamfer_transition = updates.chamferTransition;
  if (updates.tolerance !== undefined) dbUpdates.tolerance = updates.tolerance;
  if (updates.interferenceFit !== undefined) dbUpdates.interference_fit = updates.interferenceFit;
  if (updates.transitionType !== undefined) dbUpdates.transition_type = updates.transitionType;
  if (updates.hingePinDiameter !== undefined) dbUpdates.hinge_pin_diameter = updates.hingePinDiameter;
  if (updates.ballDiameter !== undefined) dbUpdates.ball_diameter = updates.ballDiameter;
  if (updates.isDefault !== undefined) dbUpdates.is_default = updates.isDefault;
  if (updates.notes !== undefined) dbUpdates.notes = updates.notes;

  const { error } = await getSupabaseClient()
    .from('profile_connector_presets')
    .update(dbUpdates)
    .eq('id', id);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/** Delete connector preset */
export async function deleteConnectorPreset(
  id: string
): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  const { error } = await getSupabaseClient()
    .from('profile_connector_presets')
    .delete()
    .eq('id', id);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

// ============================================
// Legacy Aliases
// ============================================

/**
 * Get single connector preset (first default match or first match)
 * @deprecated Use getConnectorPresets or getDefaultConnectorPreset instead
 */
export async function getConnectorPreset(
  profileId: string,
  connectorType?: ConnectorType
): Promise<ProfileConnectorPreset | null> {
  const presets = await getConnectorPresets(profileId, connectorType);
  // Return default preset if available, otherwise first one
  return presets.find((p) => p.isDefault) || presets[0] || null;
}

/**
 * Get all connector presets for a profile
 * @deprecated Use getConnectorPresets(profileId) instead
 */
export async function getConnectorPresetsForProfile(
  profileId: string
): Promise<ProfileConnectorPreset[]> {
  return getConnectorPresets(profileId);
}

/** Get all connector presets (no profile filter) */
export async function getAllConnectorPresets(): Promise<ProfileConnectorPreset[]> {
  if (!isSupabaseConfigured()) return [];

  const { data, error } = await getSupabaseClient()
    .from('profile_connector_presets')
    .select('*')
    .order('profile_id')
    .order('connector_type');

  if (error) {
    console.error('Failed to load all connector presets:', error);
    return [];
  }

  return toCamelCaseArray<ProfileConnectorPreset>(data || []);
}

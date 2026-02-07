/**
 * Materials Service - BOM API
 *
 * Functions for Bill of Materials calculations.
 */

import { getSupabaseClient, isSupabaseConfigured } from './client';
import { toCamelCase } from './mappers';
import { getProfileById } from './profilesApi';
import { getEndTypes } from './endTypesApi';
import type {
  Material,
  Profile,
  MaterialProfile,
  BOMResult,
  BOMRodItem,
  BOMConnectorItem,
  BOMEndTypeItem,
} from '../../types/materials';

// ============================================
// BOM Calculations
// ============================================

/** Calculate BOM for given nodes and edges */
export async function calculateBOM(
  nodes: Array<{ id: string; position: [number, number, number] }>,
  edges: Array<{ id: string; fromNode: string; toNode: string; profileId: string }>,
  endTypeId?: string
): Promise<BOMResult> {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  // Group rods by profile
  const rodsByProfile = new Map<string, BOMRodItem>();

  for (const edge of edges) {
    const fromNode = nodeMap.get(edge.fromNode);
    const toNode = nodeMap.get(edge.toNode);

    if (!fromNode || !toNode) continue;

    // Calculate length
    const dx = toNode.position[0] - fromNode.position[0];
    const dy = toNode.position[1] - fromNode.position[1];
    const dz = toNode.position[2] - fromNode.position[2];
    const length = Math.sqrt(dx * dx + dy * dy + dz * dz);

    if (!rodsByProfile.has(edge.profileId)) {
      rodsByProfile.set(edge.profileId, {
        profileId: edge.profileId,
        lengths: [],
        totalLength: 0,
        quantity: 0,
      });
    }

    const item = rodsByProfile.get(edge.profileId)!;
    item.lengths.push(Math.round(length * 10) / 10);
    item.totalLength += length;
    item.quantity += 1;
  }

  // Load profile data
  const rods: BOMRodItem[] = [];
  for (const [profileId, item] of rodsByProfile) {
    const profile = await getProfileById(profileId);
    rods.push({
      ...item,
      profile: profile || undefined,
      totalLength: Math.round(item.totalLength * 10) / 10,
    });
  }

  // Connectors (one per node with connections)
  const connectors: BOMConnectorItem[] = [];
  const nodeConnections = new Map<string, number>();

  for (const edge of edges) {
    nodeConnections.set(edge.fromNode, (nodeConnections.get(edge.fromNode) || 0) + 1);
    nodeConnections.set(edge.toNode, (nodeConnections.get(edge.toNode) || 0) + 1);
  }

  for (const [nodeId, portCount] of nodeConnections) {
    if (portCount >= 2) {
      connectors.push({ nodeId, portCount });
    }
  }

  // End types (open rod ends)
  const endTypes: BOMEndTypeItem[] = [];

  if (endTypeId) {
    // Count nodes with only one connection (open ends)
    let openEndCount = 0;
    for (const [, count] of nodeConnections) {
      if (count === 1) {
        openEndCount += 1;
      }
    }

    if (openEndCount > 0) {
      const allEndTypes = await getEndTypes();
      const endType = allEndTypes.find((et) => et.id === endTypeId);
      endTypes.push({
        endTypeId,
        endType,
        quantity: openEndCount,
      });
    }
  }

  return {
    rods,
    connectors,
    endTypes,
    totals: {
      rodCount: edges.length,
      totalRodLength: rods.reduce((sum, r) => sum + r.totalLength, 0),
      connectorCount: connectors.length,
      endTypeCount: endTypes.reduce((sum, et) => sum + et.quantity, 0),
    },
  };
}

// ============================================
// Material Profiles
// ============================================

/** Get material-profile combinations */
export async function getMaterialProfiles(
  materialId?: string,
  profileId?: string
): Promise<MaterialProfile[]> {
  if (!isSupabaseConfigured()) return [];

  let query = getSupabaseClient()
    .from('material_profiles')
    .select(`
      *,
      materials(*),
      profiles(*)
    `);

  if (materialId) {
    query = query.eq('material_id', materialId);
  }
  if (profileId) {
    query = query.eq('profile_id', profileId);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Failed to load material profiles:', error);
    return [];
  }

  return (data || []).map((row) => {
    const mp = toCamelCase<MaterialProfile>(row);
    if (row.materials) {
      mp.material = toCamelCase<Material>(row.materials);
    }
    if (row.profiles) {
      mp.profile = toCamelCase<Profile>(row.profiles);
    }
    return mp;
  });
}

/** Find or create MaterialProfile by profileId + materialId */
export async function findOrCreateMaterialProfile(
  profileId: string,
  materialId: string
): Promise<{ success: boolean; id?: string; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  const client = getSupabaseClient();

  // Try to find existing
  const { data: existing, error: findError } = await client
    .from('material_profiles')
    .select('id')
    .eq('profile_id', profileId)
    .eq('material_id', materialId)
    .maybeSingle();

  if (findError) {
    console.error('Failed to find material_profile:', findError);
    return { success: false, error: findError.message };
  }

  if (existing) {
    return { success: true, id: existing.id };
  }

  // Create new
  const { data: created, error: createError } = await client
    .from('material_profiles')
    .insert({
      profile_id: profileId,
      material_id: materialId,
      is_standard: false,
    })
    .select('id')
    .single();

  if (createError) {
    console.error('Failed to create material_profile:', createError);
    return { success: false, error: createError.message };
  }

  return { success: true, id: created.id };
}

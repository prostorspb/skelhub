/**
 * Profile Service
 *
 * Handles rod profile management using SKELCAD Engine KB API.
 * Replaces hardcoded INITIAL_MATERIALS (nodeprint1/constants.ts).
 *
 * OLD (nodeprint1):
 *   Hardcoded profile definitions in constants.ts
 *   No persistence, no server-side validation
 *
 * NEW (Engine):
 *   Profiles stored in SKELCAD Knowledge Base
 *   Predefined profiles + user custom profiles
 *   Server-side validation of constraints
 */

import { getSkelcadClient, SkelcadError } from './skelcadClient';
import type { RodProfile } from '../types';
import { IMPERIAL_PROFILES } from '../data/imperialProfiles';

// ============================================
// Profile Cache
// ============================================

let profileCache: Map<string, RodProfile> | null = null;
let cacheTimestamp = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

function isCacheValid(): boolean {
  return profileCache !== null && Date.now() - cacheTimestamp < CACHE_TTL;
}

export function invalidateCache(): void {
  profileCache = null;
}

// ============================================
// Profile Loading
// ============================================

/**
 * Get all available rod profiles from Engine KB.
 *
 * Results are cached for performance.
 */
export async function getProfiles(): Promise<RodProfile[]> {
  if (isCacheValid() && profileCache) {
    return Array.from(profileCache.values());
  }

  const client = getSkelcadClient();

  try {
    const profiles = await client.listProfiles();

    // Update cache
    profileCache = new Map();
    for (const profile of profiles) {
      profileCache.set(profile.id, profile);
    }
    cacheTimestamp = Date.now();

    return profiles;
  } catch (error) {
    // Fallback to default profiles if Engine unavailable or endpoint not implemented
    if (error instanceof SkelcadError) {
      if (error.code === 'CONNECTION_ERROR' || error.code === 'HTTP_ERROR') {
        console.warn('Engine KB unavailable, using default profiles');
        const defaults = getDefaultProfiles();
        // Cache the defaults
        profileCache = new Map();
        for (const profile of defaults) {
          profileCache.set(profile.id, profile);
        }
        cacheTimestamp = Date.now();
        return defaults;
      }
    }
    throw error;
  }
}

/**
 * Get a single profile by ID.
 */
export async function getProfile(profileId: string): Promise<RodProfile | null> {
  // Check cache first
  if (isCacheValid() && profileCache) {
    return profileCache.get(profileId) || null;
  }

  const client = getSkelcadClient();

  try {
    const profile = await client.getProfile(profileId);
    return profile;
  } catch (error) {
    if (error instanceof SkelcadError && error.code === 'NOT_FOUND') {
      return null;
    }
    throw error;
  }
}

/**
 * Get profiles grouped by material type.
 */
export async function getProfilesByType(): Promise<Map<string, RodProfile[]>> {
  const profiles = await getProfiles();
  const grouped = new Map<string, RodProfile[]>();

  for (const profile of profiles) {
    const type = profile.material_type || 'other';
    const existing = grouped.get(type) || [];
    existing.push(profile);
    grouped.set(type, existing);
  }

  return grouped;
}

/**
 * Search profiles by name.
 */
export async function searchProfiles(query: string): Promise<RodProfile[]> {
  const profiles = await getProfiles();
  const lowerQuery = query.toLowerCase();

  return profiles.filter(
    (p) =>
      p.name.toLowerCase().includes(lowerQuery) ||
      (p.name_ru && p.name_ru.toLowerCase().includes(lowerQuery))
  );
}

// ============================================
// Profile Selection Helpers
// ============================================

/**
 * Get recommended profile for a given use case.
 */
export async function getRecommendedProfile(
  useCase: 'structural' | 'decorative' | 'prototype'
): Promise<RodProfile | null> {
  const profiles = await getProfiles();

  // Recommendations based on use case
  const recommendations: Record<string, string[]> = {
    structural: ['dowel_10', 'pvc_half', 'alu_square_20'],
    decorative: ['pencil_hex_7', 'straw_6', 'skewer_4'],
    prototype: ['straw_6', 'skewer_4', 'carbon_6'],
  };

  const preferredIds = recommendations[useCase] || [];

  for (const id of preferredIds) {
    const profile = profiles.find((p) => p.id === id);
    if (profile) return profile;
  }

  // Fallback to first available
  return profiles[0] || null;
}

/**
 * Get profiles suitable for a given connector size.
 *
 * Returns profiles where rod diameter is appropriate for the connector.
 */
export async function getCompatibleProfiles(
  connectorSize: number
): Promise<RodProfile[]> {
  const profiles = await getProfiles();

  // Rod diameter should be 1/4 to 1/2 of connector base size
  const minDiameter = connectorSize * 0.1;
  const maxDiameter = connectorSize * 0.6;

  return profiles.filter(
    (p) => p.outer_diameter >= minDiameter && p.outer_diameter <= maxDiameter
  );
}

// ============================================
// Profile Display Helpers
// ============================================

/**
 * Get profile display name with dimensions.
 */
export function formatProfileName(
  profile: RodProfile,
  language: 'en' | 'ru' = 'en'
): string {
  const name = language === 'ru' && profile.name_ru ? profile.name_ru : profile.name;
  return `${name} (⌀${profile.outer_diameter}mm)`;
}

/**
 * Get profile color for UI.
 */
export function getProfileColor(profile: RodProfile): string {
  return profile.color || getDefaultColorForMaterial(profile.material_type);
}

function getDefaultColorForMaterial(type?: string): string {
  const colors: Record<string, string> = {
    wood: '#D2691E',
    plastic: '#4169E1',
    metal: '#C0C0C0',
    carbon: '#2F2F2F',
  };
  return colors[type || 'other'] || '#808080';
}

/**
 * Get profile shape icon name.
 */
export function getProfileShapeIcon(profile: RodProfile): string {
  switch (profile.shape) {
    case 'round':
      return 'circle';
    case 'square':
      return 'square';
    case 'polygon':
      return profile.sides === 6 ? 'hexagon' : 'polygon';
    default:
      return 'circle';
  }
}

// ============================================
// Default Profiles (Fallback)
// ============================================

/**
 * Default profiles to use when Engine is unavailable.
 *
 * These match the profiles in SKELCAD KB (REQ-004).
 * Includes both metric and imperial profiles.
 */
function getDefaultProfiles(): RodProfile[] {
  const metricProfiles: RodProfile[] = [
    {
      id: 'straw_6',
      name: 'Cocktail Straw',
      name_ru: 'Трубочка для коктейля',
      shape: 'round',
      form: 'tube',
      outer_diameter: 6,
      wall_thickness: 0.3,
      material_type: 'plastic',
      color: '#4169E1',
      max_stock_length: 200,
      typical_stock_lengths: [200],
      default_insertion_depth: 10,
      default_connection_type: 'peg',
    },
    {
      id: 'pencil_hex_7',
      name: 'Hex Pencil',
      name_ru: 'Карандаш шестигранный',
      shape: 'polygon',
      form: 'solid',
      outer_diameter: 7,
      sides: 6,
      material_type: 'wood',
      color: '#FFD700',
      max_stock_length: 180,
      typical_stock_lengths: [180],
      default_insertion_depth: 10,
      default_connection_type: 'sleeve',
    },
    {
      id: 'skewer_4',
      name: 'Wooden Skewer',
      name_ru: 'Деревянная шпажка',
      shape: 'round',
      form: 'solid',
      outer_diameter: 4,
      material_type: 'wood',
      color: '#D2691E',
      max_stock_length: 300,
      typical_stock_lengths: [200, 250, 300],
      default_insertion_depth: 8,
      default_connection_type: 'sleeve',
    },
    {
      id: 'dowel_10',
      name: 'Wooden Dowel',
      name_ru: 'Деревянный штифт',
      shape: 'round',
      form: 'solid',
      outer_diameter: 10,
      material_type: 'wood',
      color: '#8B4513',
      max_stock_length: 1000,
      typical_stock_lengths: [300, 500, 1000],
      default_insertion_depth: 15,
      default_connection_type: 'sleeve',
    },
    {
      id: 'carbon_6',
      name: 'Carbon Rod',
      name_ru: 'Карбоновый стержень',
      shape: 'round',
      form: 'solid',
      outer_diameter: 6,
      material_type: 'carbon',
      color: '#2F2F2F',
      max_stock_length: 1000,
      typical_stock_lengths: [500, 1000],
      default_insertion_depth: 12,
      default_connection_type: 'sleeve',
    },
    {
      id: 'pvc_half',
      name: 'PVC Pipe 1/2"',
      name_ru: 'ПВХ труба 1/2"',
      shape: 'round',
      form: 'tube',
      outer_diameter: 21.3,
      wall_thickness: 2.8,
      material_type: 'plastic',
      color: '#808080',
      max_stock_length: 3000,
      typical_stock_lengths: [1000, 2000, 3000],
      default_insertion_depth: 30,
      default_connection_type: 'peg',
    },
    {
      id: 'alu_square_20',
      name: 'Aluminum Square Tube',
      name_ru: 'Алюминиевая труба квадратная',
      shape: 'square',
      form: 'tube',
      outer_diameter: 20,
      wall_thickness: 1.5,
      material_type: 'metal',
      color: '#C0C0C0',
      max_stock_length: 3000,
      typical_stock_lengths: [1000, 2000, 3000],
      default_insertion_depth: 25,
      default_connection_type: 'peg',
    },
  ];

  // Combine metric and imperial profiles
  return [...metricProfiles, ...IMPERIAL_PROFILES];
}

// ============================================
// Utility Functions
// ============================================

/**
 * Check if profile is an imperial (US) profile.
 * Imperial profiles have IDs starting with 'imperial_'.
 */
export function isImperialProfile(profile: RodProfile): boolean {
  return profile.id.startsWith('imperial_');
}

/**
 * Check if profile is a tube (has inner diameter).
 */
export function isTubeProfile(profile: RodProfile): boolean {
  return profile.form === 'tube' && profile.wall_thickness !== undefined;
}

/**
 * Get inner diameter for tube profiles.
 */
export function getInnerDiameter(profile: RodProfile): number | null {
  if (!isTubeProfile(profile)) return null;
  return profile.outer_diameter - 2 * (profile.wall_thickness || 0);
}

/**
 * Calculate cross-sectional area.
 */
export function getCrossSectionArea(profile: RodProfile): number {
  const r = profile.outer_diameter / 2;

  if (isTubeProfile(profile)) {
    const ri = getInnerDiameter(profile)! / 2;
    return Math.PI * (r * r - ri * ri);
  }

  if (profile.shape === 'square') {
    return profile.outer_diameter * profile.outer_diameter;
  }

  if (profile.shape === 'polygon' && profile.sides) {
    // Regular polygon area
    const n = profile.sides;
    const s = profile.outer_diameter / (2 * Math.sin(Math.PI / n));
    return (n * s * s * Math.sin((2 * Math.PI) / n)) / 2;
  }

  // Round solid
  return Math.PI * r * r;
}

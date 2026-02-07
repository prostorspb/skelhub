/**
 * Profile Connector Service
 *
 * Integrates the materials catalog with connector generation.
 * Maps profile geometries to connector port parameters.
 */

import type { ProfileConnectorPreset, ConnectorType } from '../types/materials';
import { getConnectorPreset, getProfileById } from './materialsService';
import { getCachedConnectorPresetForProfile, getCachedProfile } from './materialsCacheService';

// ============================================
// Types
// ============================================

export interface ConnectorPortConfig {
  // Profile geometry
  profileId: string;
  outerRadius: number;
  innerRadius: number;
  shape: string;

  // Port parameters
  insertionDepth: number;
  gripLength: number;
  neckLength: number;
  tolerance: number;

  // Chamfers
  chamferEntry: number;
  chamferTransition: number;
  transitionType: 'chamfer' | 'fillet' | 'none';

  // For specific connector types
  hingePinDiameter?: number;
  ballDiameter?: number;
}

// ============================================
// Default Presets (Fallback)
// ============================================

const DEFAULT_PRESETS: Record<string, Partial<ProfileConnectorPreset>> = {
  // Small profiles (< 5mm)
  small: {
    insertionDepth: 8,
    gripLength: 6,
    neckLength: 4,
    tolerance: 0.2,
    chamferEntry: 0.5,
    chamferTransition: 0.3,
    transitionType: 'chamfer',
  },
  // Medium profiles (5-12mm)
  medium: {
    insertionDepth: 10,
    gripLength: 8,
    neckLength: 5,
    tolerance: 0.2,
    chamferEntry: 1,
    chamferTransition: 0.5,
    transitionType: 'chamfer',
  },
  // Large profiles (> 12mm)
  large: {
    insertionDepth: 12,
    gripLength: 10,
    neckLength: 6,
    tolerance: 0.25,
    chamferEntry: 1.5,
    chamferTransition: 0.75,
    transitionType: 'chamfer',
  },
};

function getDefaultPreset(outerDiameter: number): Partial<ProfileConnectorPreset> {
  if (outerDiameter < 5) return DEFAULT_PRESETS.small;
  if (outerDiameter <= 12) return DEFAULT_PRESETS.medium;
  return DEFAULT_PRESETS.large;
}

// ============================================
// Main Functions
// ============================================

/**
 * Get connector port configuration for a profile.
 * Tries cache first, then server, then falls back to defaults.
 */
export async function getConnectorPortConfig(
  profileId: string,
  connectorType: ConnectorType = 'rigid'
): Promise<ConnectorPortConfig | null> {
  // Try to get profile
  let profile = await getCachedProfile(profileId);
  if (!profile) {
    profile = await getProfileById(profileId);
  }

  if (!profile) {
    console.warn(`Profile not found: ${profileId}`);
    return null;
  }

  // Try to get preset from cache
  let preset = await getCachedConnectorPresetForProfile(profileId);

  // If not in cache, try server
  if (!preset) {
    preset = await getConnectorPreset(profileId, connectorType);
  }

  // Calculate radii
  const outerDiameter = profile.outerDiameter || profile.width || 10;
  const outerRadius = outerDiameter / 2;

  let innerRadius = 0;
  if (profile.form === 'tube') {
    if (profile.innerDiameter) {
      innerRadius = profile.innerDiameter / 2;
    } else if (profile.wallThickness) {
      innerRadius = outerRadius - profile.wallThickness;
    }
  }

  // Use preset or defaults
  const defaults = getDefaultPreset(outerDiameter);

  return {
    profileId: profile.id,
    outerRadius,
    innerRadius,
    shape: profile.shape,

    insertionDepth: preset?.insertionDepth ?? defaults.insertionDepth ?? 10,
    gripLength: preset?.gripLength ?? defaults.gripLength ?? 8,
    neckLength: preset?.neckLength ?? defaults.neckLength ?? 5,
    tolerance: preset?.tolerance ?? defaults.tolerance ?? 0.2,

    chamferEntry: preset?.chamferEntry ?? defaults.chamferEntry ?? 1,
    chamferTransition: preset?.chamferTransition ?? defaults.chamferTransition ?? 0.5,
    transitionType: preset?.transitionType ?? defaults.transitionType ?? 'chamfer',

    hingePinDiameter: preset?.hingePinDiameter,
    ballDiameter: preset?.ballDiameter,
  };
}

/**
 * Convert Profile + Preset to legacy RodProfile format.
 * For backwards compatibility with existing connector code.
 */
export async function profileToLegacyFormat(
  profileId: string
): Promise<{
  id: string;
  name: string;
  shape: 'round' | 'square' | 'polygon';
  form: 'tube' | 'solid';
  outer_diameter: number;
  wall_thickness?: number;
  sides?: number;
  material?: string;
} | null> {
  let profile = await getCachedProfile(profileId);
  if (!profile) {
    profile = await getProfileById(profileId);
  }

  if (!profile) return null;

  // Map shape to legacy format
  let shape: 'round' | 'square' | 'polygon' = 'round';
  if (profile.shape === 'square' || profile.shape === 'rectangular') {
    shape = 'square';
  } else if (profile.shape === 'polygon') {
    shape = 'polygon';
  }

  return {
    id: profile.id,
    name: profile.nameI18n.en || profile.nameI18n.ru || profile.code,
    shape,
    form: profile.form,
    outer_diameter: profile.outerDiameter || profile.width || 10,
    wall_thickness: profile.wallThickness,
    sides: profile.sides,
    material: undefined, // Material is separate entity now
  };
}

/**
 * Get print settings recommendation for a profile's connectors.
 */
export async function getPrintRecommendation(
  profileId: string
): Promise<{
  layerHeight: number;
  infillPercent: number;
  wallCount: number;
  supportRequired: boolean;
  orientation: string;
  materials: string[];
} | null> {
  // TODO: Fetch from profile_print_settings table
  // For now, return sensible defaults based on profile size

  let profile = await getCachedProfile(profileId);
  if (!profile) {
    profile = await getProfileById(profileId);
  }

  if (!profile) return null;

  const outerDiameter = profile.outerDiameter || profile.width || 10;

  // Defaults based on size
  if (outerDiameter < 5) {
    return {
      layerHeight: 0.1,
      infillPercent: 100,
      wallCount: 2,
      supportRequired: false,
      orientation: 'standing',
      materials: ['PLA', 'PETG'],
    };
  } else if (outerDiameter <= 12) {
    return {
      layerHeight: 0.15,
      infillPercent: 30,
      wallCount: 3,
      supportRequired: false,
      orientation: 'standing',
      materials: ['PLA', 'PETG', 'ABS'],
    };
  } else {
    return {
      layerHeight: 0.2,
      infillPercent: 20,
      wallCount: 4,
      supportRequired: false,
      orientation: 'lying',
      materials: ['PETG', 'ABS', 'ASA'],
    };
  }
}

/**
 * Calculate adjusted port dimensions accounting for tolerance.
 */
export function calculateAdjustedDimensions(
  config: ConnectorPortConfig,
  fit: 'loose' | 'normal' | 'tight' = 'normal'
): {
  portOuterRadius: number;
  portInnerRadius: number;
  actualTolerance: number;
} {
  const toleranceMultiplier = {
    loose: 1.5,
    normal: 1.0,
    tight: 0.5,
  };

  const actualTolerance = config.tolerance * toleranceMultiplier[fit];

  return {
    // Port hole is larger than rod by tolerance
    portOuterRadius: config.outerRadius + actualTolerance,
    // Inner support is smaller than tube ID
    portInnerRadius: config.innerRadius > 0
      ? config.innerRadius - actualTolerance
      : 0,
    actualTolerance,
  };
}

/**
 * Validate that two profiles can connect.
 */
export async function canProfilesConnect(
  profileAId: string,
  profileBId: string
): Promise<{
  compatible: boolean;
  requiresAdapter: boolean;
  note?: string;
}> {
  // For now, simple size-based compatibility check
  // TODO: Check profile_compatibility table

  const configA = await getConnectorPortConfig(profileAId);
  const configB = await getConnectorPortConfig(profileBId);

  if (!configA || !configB) {
    return { compatible: false, requiresAdapter: false, note: 'Profile not found' };
  }

  // Same profile is always compatible
  if (profileAId === profileBId) {
    return { compatible: true, requiresAdapter: false };
  }

  // Same size is compatible
  const sizeDiff = Math.abs(configA.outerRadius - configB.outerRadius);
  if (sizeDiff < 0.5) {
    return { compatible: true, requiresAdapter: false };
  }

  // Different sizes may need adapter
  return {
    compatible: true,
    requiresAdapter: true,
    note: `Size difference: ${sizeDiff.toFixed(1)}mm`,
  };
}

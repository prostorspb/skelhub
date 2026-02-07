/**
 * Profile Utilities
 *
 * Helper functions for profile management:
 * - Grouping by category
 * - Search and filtering
 * - Auto-diameter calculation
 * - Popular profiles selection
 */

import type {
  RodProfile,
  CustomProfile,
  ProfileCategory,
  Node,
} from '../types';
import { POPULAR_PROFILE_IDS } from '../types';

// ============================================
// Category Grouping
// ============================================

/**
 * Group profiles by material category.
 * Custom profiles go into 'custom' category.
 */
export function groupProfilesByCategory(
  profiles: Record<string, RodProfile>,
  customProfiles: Record<string, CustomProfile>
): Map<ProfileCategory, RodProfile[]> {
  const grouped = new Map<ProfileCategory, RodProfile[]>();

  // Initialize all categories
  const categories: ProfileCategory[] = ['wood', 'plastic', 'metal', 'carbon', 'custom', 'other'];
  for (const cat of categories) {
    grouped.set(cat, []);
  }

  // Group engine profiles by material_type
  for (const profile of Object.values(profiles)) {
    const category = (profile.material_type as ProfileCategory) || 'other';
    const list = grouped.get(category) || [];
    list.push(profile);
    grouped.set(category, list);
  }

  // Add custom profiles to 'custom' category
  const customList = grouped.get('custom') || [];
  for (const profile of Object.values(customProfiles)) {
    customList.push(profile);
  }
  grouped.set('custom', customList);

  // Remove empty categories
  for (const [cat, list] of grouped.entries()) {
    if (list.length === 0) {
      grouped.delete(cat);
    }
  }

  return grouped;
}

/**
 * Get category display name.
 */
export function getCategoryName(category: ProfileCategory, language: string): string {
  const names: Record<ProfileCategory, Record<string, string>> = {
    wood: { en: 'Wood', ru: 'Дерево' },
    plastic: { en: 'Plastic', ru: 'Пластик' },
    metal: { en: 'Metal', ru: 'Металл' },
    carbon: { en: 'Carbon', ru: 'Карбон' },
    custom: { en: 'Custom', ru: 'Свои' },
    other: { en: 'Other', ru: 'Прочее' },
  };
  return names[category]?.[language] || names[category]?.en || category;
}

// ============================================
// Search and Filtering
// ============================================

/**
 * Search profiles by name or characteristics.
 * Supports searching by:
 * - Name (en/ru)
 * - Diameter (e.g., "6mm", "10")
 * - Shape (round, square, hex)
 * - Form (tube, solid)
 */
export function searchProfiles(
  profiles: RodProfile[],
  query: string,
  language: string = 'en'
): RodProfile[] {
  const lowerQuery = query.toLowerCase().trim();

  if (!lowerQuery) return profiles;

  // Check for diameter search (e.g., "6mm", "10")
  const diameterMatch = lowerQuery.match(/^(\d+(?:\.\d+)?)\s*(?:mm)?$/);
  if (diameterMatch) {
    const targetDiameter = parseFloat(diameterMatch[1]);
    return profiles.filter(
      (p) => Math.abs(p.outer_diameter - targetDiameter) < 0.5
    );
  }

  // Search by name and characteristics
  return profiles.filter((p) => {
    const name = language === 'ru' && p.name_ru ? p.name_ru : p.name;
    const nameMatch = name.toLowerCase().includes(lowerQuery);

    // Also check English name if searching in Russian
    const nameEnMatch = p.name.toLowerCase().includes(lowerQuery);

    // Check shape
    const shapeMatch = p.shape.toLowerCase().includes(lowerQuery);

    // Check form
    const formMatch = p.form.toLowerCase().includes(lowerQuery);

    // Check material type
    const materialMatch = p.material_type?.toLowerCase().includes(lowerQuery);

    return nameMatch || nameEnMatch || shapeMatch || formMatch || materialMatch;
  });
}

/**
 * Filter profiles by diameter range.
 */
export function filterByDiameter(
  profiles: RodProfile[],
  minDiameter: number,
  maxDiameter: number
): RodProfile[] {
  return profiles.filter(
    (p) => p.outer_diameter >= minDiameter && p.outer_diameter <= maxDiameter
  );
}

// ============================================
// Popular Profiles
// ============================================

/**
 * Get popular profiles from the profile list.
 * Returns profiles matching POPULAR_PROFILE_IDS in order.
 */
export function getPopularProfiles(
  profiles: Record<string, RodProfile>
): RodProfile[] {
  const popular: RodProfile[] = [];

  for (const id of POPULAR_PROFILE_IDS) {
    const profile = profiles[id];
    if (profile) {
      popular.push(profile);
    }
  }

  return popular;
}

/**
 * Get favorite profiles from the profile list.
 */
export function getFavoriteProfiles(
  profiles: Record<string, RodProfile>,
  customProfiles: Record<string, CustomProfile>,
  favoriteIds: string[]
): RodProfile[] {
  const favorites: RodProfile[] = [];

  for (const id of favoriteIds) {
    const profile = profiles[id] || customProfiles[id];
    if (profile) {
      favorites.push(profile);
    }
  }

  return favorites;
}

// ============================================
// Auto-Diameter Calculation
// ============================================

/**
 * Calculate suggested rod diameter based on model dimensions.
 *
 * Formula: diameter = avgDimension / 60
 * Clamped to 1mm min, 25mm max
 */
export function calculateAutoSizedDiameter(
  nodes: Record<string, Node>
): number {
  const nodeArray = Object.values(nodes);

  if (nodeArray.length < 2) return 6; // Default 6mm

  // Calculate bounding box
  const positions = nodeArray.map((n) => n.position);
  const minX = Math.min(...positions.map((p) => p[0]));
  const maxX = Math.max(...positions.map((p) => p[0]));
  const minY = Math.min(...positions.map((p) => p[1]));
  const maxY = Math.max(...positions.map((p) => p[1]));
  const minZ = Math.min(...positions.map((p) => p[2]));
  const maxZ = Math.max(...positions.map((p) => p[2]));

  // Average dimension
  const avgDimension = ((maxX - minX) + (maxY - minY) + (maxZ - minZ)) / 3;

  // Formula: diameter = avgDimension / 60
  // Clamped to 1mm min, 25mm max
  const suggested = avgDimension / 60;

  return Math.max(1, Math.min(suggested, 25));
}

/**
 * Find the closest profile to a target diameter.
 */
export function findClosestProfile(
  profiles: RodProfile[],
  targetDiameter: number
): RodProfile | null {
  if (profiles.length === 0) return null;

  let closest = profiles[0];
  let minDiff = Math.abs(closest.outer_diameter - targetDiameter);

  for (const profile of profiles) {
    const diff = Math.abs(profile.outer_diameter - targetDiameter);
    if (diff < minDiff) {
      minDiff = diff;
      closest = profile;
    }
  }

  return closest;
}

// ============================================
// Profile Display Helpers
// ============================================

/**
 * Get profile display name with diameter.
 */
export function formatProfileName(
  profile: RodProfile,
  language: 'en' | 'ru' = 'en'
): string {
  const name = language === 'ru' && profile.name_ru ? profile.name_ru : profile.name;
  return `${name} (⌀${profile.outer_diameter}mm)`;
}

/**
 * Get short profile description.
 */
export function getProfileDescription(
  profile: RodProfile,
  language: 'en' | 'ru' = 'en'
): string {
  const parts: string[] = [];

  parts.push(`⌀${profile.outer_diameter}mm`);

  // Localize form type
  const formLabels = {
    tube: language === 'ru' ? 'труба' : 'tube',
    solid: language === 'ru' ? 'сплошной' : 'solid',
  };
  parts.push(formLabels[profile.form] || profile.form);

  if (profile.wall_thickness) {
    const wallLabel = language === 'ru' ? 'стенка' : 'wall';
    parts.push(`${wallLabel} ${profile.wall_thickness}mm`);
  }

  return parts.join(' · ');
}

/**
 * Check if profile is a custom profile.
 */
export function isCustomProfile(profile: RodProfile): profile is CustomProfile {
  return 'isCustom' in profile && (profile as CustomProfile).isCustom === true;
}

/**
 * Profile Adapter Hook
 *
 * Bridges the new materials catalog (materialsStore) with the legacy
 * RodProfile format used by BuilderContextPanel and other components.
 *
 * Provides:
 * - Legacy RodProfile conversion
 * - Favorite/recent profiles from new system
 * - Search and filtering
 * - Category grouping compatible with profileUtils
 */

import { useMemo, useCallback, useEffect } from 'react';
import { useMaterialsStore, useFilteredProfiles, useFavoriteProfiles, useRecentProfiles } from '../stores/materialsStore';
import { useUIStore } from '../stores/uiStore';
import type { Profile } from '../types/materials';
import type { RodProfile, ProfileCategory } from '../types';
import type { UnitSystem } from '../utils/units';
import { isImperialProfile as checkImperial } from '../utils/units';

// ============================================
// Conversion Functions
// ============================================

/**
 * Convert new Profile to legacy RodProfile format.
 */
export function profileToLegacy(profile: Profile): RodProfile {
  // Map shape to legacy format
  let shape: 'round' | 'square' | 'polygon' = 'round';
  if (profile.shape === 'square' || profile.shape === 'rectangular') {
    shape = 'square';
  } else if (profile.shape === 'polygon' || profile.shape === 'c_channel' || profile.shape === 'l_angle' || profile.shape === 'i_beam' || profile.shape === 't_beam') {
    shape = 'polygon';
  }

  // Map domain to legacy material_type
  const domainToMaterial: Record<string, ProfileCategory> = {
    models: 'wood',
    furniture: 'wood',
    architecture: 'metal',
    robotics: 'carbon',
    art: 'plastic',
  };

  // Infer material_type from tags or domain
  let materialType: ProfileCategory = domainToMaterial[profile.domain || ''] || 'other';
  if (profile.tags) {
    if (profile.tags.includes('carbon')) materialType = 'carbon';
    else if (profile.tags.includes('aluminum') || profile.tags.includes('steel') || profile.tags.includes('copper')) materialType = 'metal';
    else if (profile.tags.includes('pla') || profile.tags.includes('petg') || profile.tags.includes('abs')) materialType = 'plastic';
    else if (profile.tags.includes('bamboo') || profile.tags.includes('birch') || profile.tags.includes('pine') || profile.tags.includes('dowel') || profile.tags.includes('skewer')) materialType = 'wood';
  }

  return {
    id: profile.id,
    name: profile.nameI18n.en || profile.code,
    name_ru: profile.nameI18n.ru || undefined,
    shape,
    form: profile.form,
    outer_diameter: profile.outerDiameter || profile.width || 10,
    wall_thickness: profile.wallThickness,
    sides: profile.sides,
    material_type: materialType,
  };
}

/**
 * Convert array of Profiles to Record<string, RodProfile>.
 */
export function profilesToLegacyRecord(profiles: Profile[]): Record<string, RodProfile> {
  const record: Record<string, RodProfile> = {};
  for (const profile of profiles) {
    record[profile.id] = profileToLegacy(profile);
  }
  return record;
}

// ============================================
// Main Hook
// ============================================

interface ProfileAdapterResult {
  // Legacy format profiles
  profiles: Record<string, RodProfile>;
  customProfiles: Record<string, RodProfile>;
  allProfiles: Record<string, RodProfile>;  // Filtered by unit system
  allProfilesUnfiltered: Record<string, RodProfile>;  // All profiles (for ID lookups)

  // Profile arrays
  popularProfiles: RodProfile[];
  favoriteProfiles: RodProfile[];
  recentProfiles: RodProfile[];

  // Grouped by category
  groupedProfiles: Map<ProfileCategory, RodProfile[]>;

  // Loading state
  isLoading: boolean;
  error: string | null;

  // Favorite IDs (for compatibility)
  favoriteProfileIds: string[];

  // Actions
  toggleFavorite: (profileId: string) => void;
  setActiveProfileId: (profileId: string) => void;
  searchProfiles: (query: string) => void;

  // New catalog access (for advanced UI)
  newProfiles: Profile[];
  selectedDomain: string | null;
  setSelectedDomain: (domain: string | null) => void;
}

/**
 * Filter profiles by unit system.
 * - metric: show profiles NOT starting with 'imperial_'
 * - imperial: show profiles starting with 'imperial_'
 */
function filterByUnitSystem<T extends { id: string }>(items: T[], unitSystem: UnitSystem): T[] {
  return items.filter((item) => {
    const isImperial = checkImperial(item.id);
    return unitSystem === 'imperial' ? isImperial : !isImperial;
  });
}

/**
 * Hook that adapts the new materials catalog to legacy RodProfile format.
 * Use this in components that still expect the old format.
 */
export function useProfileAdapter(): ProfileAdapterResult {
  // UI Store for unit system
  const unitSystem = useUIStore((s) => s.unitSystem);

  // Store state
  const profiles = useMaterialsStore((s) => s.profiles);
  const customProfilesList = useMaterialsStore((s) => s.customProfiles);
  const favoriteProfileIds = useMaterialsStore((s) => s.favoriteProfileIds);
  const catalogLoading = useMaterialsStore((s) => s.catalogLoading);
  const catalogError = useMaterialsStore((s) => s.catalogError);
  const catalogLoaded = useMaterialsStore((s) => s.catalogLoaded);
  const filters = useMaterialsStore((s) => s.filters);

  // Store actions
  const loadCatalog = useMaterialsStore((s) => s.loadCatalog);
  const toggleFavoriteAction = useMaterialsStore((s) => s.toggleFavorite);
  const selectProfile = useMaterialsStore((s) => s.selectProfile);
  const addRecent = useMaterialsStore((s) => s.addRecent);
  const searchProfilesAction = useMaterialsStore((s) => s.searchProfiles);
  const setFilters = useMaterialsStore((s) => s.setFilters);

  // Selector hooks
  const filteredProfiles = useFilteredProfiles();
  const favoriteProfilesNew = useFavoriteProfiles();
  const recentProfilesNew = useRecentProfiles();

  // Load catalog on mount if not loaded
  useEffect(() => {
    if (!catalogLoaded && !catalogLoading) {
      loadCatalog();
    }
  }, [catalogLoaded, catalogLoading, loadCatalog]);

  // Convert profiles to legacy format (excluding custom)
  const legacyProfiles = useMemo(() => {
    return profilesToLegacyRecord(profiles);
  }, [profiles]);

  // Convert custom profiles to legacy format
  const legacyCustomProfiles = useMemo(() => {
    // Custom profiles come from customProfiles array in store
    const customAsProfiles: Profile[] = customProfilesList.map((cp) => ({
      id: cp.id,
      code: `custom_${cp.id}`,
      nameI18n: cp.nameI18n,
      shape: cp.shape,
      form: cp.form,
      unitSystem: 'metric' as const,
      outerDiameter: cp.outerDiameter,
      wallThickness: cp.wallThickness,
      innerDiameter: cp.innerDiameter,
      width: cp.width,
      height: cp.height,
      sides: cp.sides,
      domain: undefined,
      tags: [],
      version: 1,
      isStandard: false,
      isActive: true,
      sortOrder: 0,
      createdAt: cp.createdAt,
      updatedAt: cp.updatedAt,
    }));
    return profilesToLegacyRecord(customAsProfiles);
  }, [customProfilesList]);

  // All profiles (unfiltered, for lookups by ID)
  const allProfilesUnfiltered = useMemo(() => {
    return { ...legacyProfiles, ...legacyCustomProfiles };
  }, [legacyProfiles, legacyCustomProfiles]);

  // Filter profiles by unit system for display
  const allProfiles = useMemo(() => {
    const allList = Object.values(allProfilesUnfiltered);
    const filtered = filterByUnitSystem(allList, unitSystem);
    const record: Record<string, RodProfile> = {};
    for (const profile of filtered) {
      record[profile.id] = profile;
    }
    return record;
  }, [allProfilesUnfiltered, unitSystem]);

  // Popular profiles (first 6 by popularity or size)
  const popularProfiles = useMemo(() => {
    // Different popular codes for metric vs imperial
    const popularCodes = unitSystem === 'imperial'
      ? ['imperial_dowel_1_4', 'imperial_dowel_3_8', 'imperial_dowel_1_2', 'imperial_pvc_1_2', 'imperial_alu_1_4', 'imperial_carbon_1_4']
      : ['round_solid_4', 'round_solid_6', 'round_tube_6x1', 'round_solid_8', 'round_tube_10x1', 'square_solid_5'];

    const result: RodProfile[] = [];

    // Try to get profiles from codes
    for (const code of popularCodes) {
      // First check in allProfiles (filtered by unit system)
      const profileFromAll = Object.values(allProfiles).find(p => p.id === code);
      if (profileFromAll) {
        result.push(profileFromAll);
        continue;
      }

      // Then check in new catalog profiles
      const profile = profiles.find(p => p.code === code || p.id === code);
      if (profile) {
        const legacy = profileToLegacy(profile);
        // Only add if it matches unit system
        const isImperial = checkImperial(legacy.id);
        if ((unitSystem === 'imperial' && isImperial) || (unitSystem === 'metric' && !isImperial)) {
          result.push(legacy);
        }
      }
    }

    // If we don't have enough, add more from filtered profile list
    if (result.length < 6) {
      const filtered = Object.values(allProfiles);
      for (const profile of filtered.slice(0, 6 - result.length)) {
        if (!result.find(p => p.id === profile.id)) {
          result.push(profile);
        }
      }
    }

    return result;
  }, [profiles, allProfiles, unitSystem]);

  // Favorites in legacy format (filtered by unit system)
  const favoriteProfiles = useMemo(() => {
    const all = favoriteProfilesNew.map(profileToLegacy);
    return filterByUnitSystem(all, unitSystem);
  }, [favoriteProfilesNew, unitSystem]);

  // Recent in legacy format (filtered by unit system)
  const recentProfiles = useMemo(() => {
    const all = recentProfilesNew.map(profileToLegacy);
    return filterByUnitSystem(all, unitSystem);
  }, [recentProfilesNew, unitSystem]);

  // Group by category
  const groupedProfiles = useMemo(() => {
    const grouped = new Map<ProfileCategory, RodProfile[]>();
    const categories: ProfileCategory[] = ['wood', 'plastic', 'metal', 'carbon', 'custom', 'other'];

    for (const cat of categories) {
      grouped.set(cat, []);
    }

    for (const profile of Object.values(allProfiles)) {
      const category = profile.material_type || 'other';
      const list = grouped.get(category) || [];
      list.push(profile);
      grouped.set(category, list);
    }

    // Remove empty categories
    for (const [cat, list] of grouped.entries()) {
      if (list.length === 0) {
        grouped.delete(cat);
      }
    }

    return grouped;
  }, [allProfiles]);

  // Actions with stable references
  const toggleFavorite = useCallback((profileId: string) => {
    toggleFavoriteAction(profileId);
  }, [toggleFavoriteAction]);

  const setActiveProfileId = useCallback((profileId: string) => {
    selectProfile(profileId);
    addRecent(profileId);
  }, [selectProfile, addRecent]);

  const searchProfiles = useCallback((query: string) => {
    searchProfilesAction(query);
  }, [searchProfilesAction]);

  const setSelectedDomain = useCallback((domain: string | null) => {
    setFilters({ domain: domain || undefined });
  }, [setFilters]);

  return {
    profiles: legacyProfiles,
    customProfiles: legacyCustomProfiles,
    allProfiles,
    allProfilesUnfiltered,
    popularProfiles,
    favoriteProfiles,
    recentProfiles,
    groupedProfiles,
    isLoading: catalogLoading,
    error: catalogError,
    favoriteProfileIds,
    toggleFavorite,
    setActiveProfileId,
    searchProfiles,
    newProfiles: filteredProfiles,
    selectedDomain: filters.domain || null,
    setSelectedDomain,
  };
}

// ============================================
// Utility Hooks
// ============================================

/**
 * Hook to get a single profile by ID in legacy format.
 */
export function useLegacyProfile(profileId: string | null): RodProfile | null {
  const profiles = useMaterialsStore((s) => s.profiles);

  return useMemo(() => {
    if (!profileId) return null;
    const profile = profiles.find(p => p.id === profileId || p.code === profileId);
    return profile ? profileToLegacy(profile) : null;
  }, [profiles, profileId]);
}

/**
 * Hook to check if a profile is favorited.
 */
export function useIsProfileFavorite(profileId: string): boolean {
  const favoriteIds = useMaterialsStore((s) => s.favoriteProfileIds);
  return favoriteIds.includes(profileId);
}

/**
 * Hook to get favorite profile IDs.
 */
export function useFavoriteProfileIds(): string[] {
  return useMaterialsStore((s) => s.favoriteProfileIds);
}

/**
 * Materials Store
 *
 * Zustand store for materials catalog state management.
 * Combines server data with IndexedDB cache for offline support.
 *
 * @ai-index
 * @generated 2026-01-20
 *
 * | Section                    | Line | End  |
 * |---------------------------|------|------|
 * | imports                   |   18 |   60 |
 * | state                     |   62 |  120 |
 * | selectors                 |  122 |  180 |
 * | actions/catalog           |  182 |  280 |
 * | actions/profiles          |  282 |  380 |
 * | actions/favorites         |  382 |  440 |
 * | actions/custom            |  442 |  520 |
 * | actions/products          |  522 |  580 |
 * | actions/agent             |  582 |  650 |
 * | actions/geo               |  652 |  700 |
 * | actions/utils             |  702 |  750 |
 * | hooks                     |  752 |  800 |
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  Material,
  Profile,
  Product,
  UserCustomProfile,
  ProfileSearchParams,
  ProductSearchParams,
  AgentTaskParams,
  BOMResult,
  ProfileConnectorPreset,
  I18nText,
  MaterialsState,
  ConnectorType,
} from '../types/materials';
import * as materialsService from '../services/materialsService';
import * as cacheService from '../services/materialsCacheService';

// ============================================
// SECTION: state
// ============================================

interface MaterialsStoreState extends MaterialsState {
  // Catalog
  loadCatalog: () => Promise<void>;
  refreshCatalog: () => Promise<void>;

  // Profiles
  selectProfile: (id: string | null) => void;
  searchProfiles: (query: string) => Promise<void>;
  setFilters: (filters: Partial<ProfileSearchParams>) => void;

  // Materials
  selectMaterial: (id: string | null) => void;

  // Favorites
  addFavorite: (profileId: string) => Promise<void>;
  removeFavorite: (profileId: string) => Promise<void>;
  toggleFavorite: (profileId: string) => Promise<void>;

  // Recent
  addRecent: (profileId: string) => Promise<void>;

  // Custom profiles
  createCustomProfile: (
    profile: Omit<UserCustomProfile, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ) => Promise<string | null>;
  updateCustomProfile: (id: string, updates: Partial<UserCustomProfile>) => Promise<void>;
  deleteCustomProfile: (id: string) => Promise<void>;

  // Products
  loadProducts: (params: ProductSearchParams) => Promise<void>;
  getProductsForProfile: (profileId: string) => Promise<Product[]>;

  // Agent
  startAgentTask: (params: AgentTaskParams) => Promise<string | null>;
  cancelAgentTask: (sessionId: string) => Promise<void>;

  // BOM
  calculateBOM: (
    nodes: Array<{ id: string; position: [number, number, number] }>,
    edges: Array<{ id: string; fromNode: string; toNode: string; profileId: string }>
  ) => Promise<BOMResult>;

  // Connector presets
  getConnectorPreset: (
    profileId: string,
    connectorType?: ConnectorType
  ) => Promise<ProfileConnectorPreset | null>;

  // Geo
  detectGeo: () => Promise<void>;
  setGeo: (countryCode: string) => Promise<void>;

  // Utils
  getLocalizedName: (item: { nameI18n: I18nText }) => string;
  getProfileById: (id: string) => Profile | undefined;
  getMaterialById: (id: string) => Material | undefined;
}

const initialState: MaterialsState = {
  // Catalog data
  materials: [],
  profiles: [],
  profileGroups: [],
  endTypes: [],
  domains: [],
  materialProfiles: [],
  connectorPresets: [],

  // Selected items
  selectedProfileId: null,
  selectedMaterialId: null,

  // User data
  favoriteProfileIds: [],
  recentProfileIds: [],
  customProfiles: [],

  // Geo
  geoContext: null,

  // Products
  products: [],
  productsLoading: false,

  // Agent
  agentSessions: [],
  activeSessionId: null,

  // Loading states
  catalogLoading: false,
  catalogLoaded: false,
  catalogError: null,

  // Search
  searchQuery: '',
  searchResults: [],
  searchLoading: false,

  // Filters
  filters: {},
};

// ============================================
// SECTION: selectors
// ============================================

// Helper to get language
function getLanguage(): string {
  try {
    const uiState = localStorage.getItem('nodeprint-ui');
    if (uiState) {
      const parsed = JSON.parse(uiState);
      if (parsed.state?.language) {
        return parsed.state.language;
      }
    }
  } catch {
    // ignore
  }
  return navigator.language.split('-')[0] || 'en';
}

// ============================================
// Store
// ============================================

export const useMaterialsStore = create<MaterialsStoreState>()(
  persist(
    (set, get) => ({
      ...initialState,

      // ============================================
      // SECTION: actions/catalog
      // ============================================

      loadCatalog: async () => {
        const state = get();
        if (state.catalogLoading || state.catalogLoaded) return;

        set({ catalogLoading: true, catalogError: null });

        try {
          // Try cache first
          const [
            cachedMaterials,
            cachedProfiles,
            cachedEndTypes,
            cachedDomains,
            cachedGroups,
          ] = await Promise.all([
            cacheService.getCachedMaterials(),
            cacheService.getCachedProfiles(),
            cacheService.getCachedEndTypes(),
            cacheService.getCachedDomains(),
            cacheService.getCachedProfileGroups(),
          ]);

          // If cache is valid, use it
          if (cachedProfiles && cachedProfiles.length > 0) {
            set({
              materials: cachedMaterials || [],
              profiles: cachedProfiles,
              endTypes: cachedEndTypes || [],
              domains: cachedDomains || [],
              profileGroups: cachedGroups || [],
              catalogLoading: false,
              catalogLoaded: true,
            });

            // Refresh from server in background
            get().refreshCatalog();
            return;
          }

          // Load from server
          const [materials, profiles, endTypes, domains, groups, connectorPresets] = await Promise.all([
            materialsService.getMaterials(),
            materialsService.getProfiles(),
            materialsService.getEndTypes(),
            materialsService.getDomains(),
            materialsService.getProfileGroups(),
            materialsService.getAllConnectorPresets(),
          ]);

          // Update cache
          await Promise.all([
            cacheService.cacheMaterials(materials),
            cacheService.cacheProfiles(profiles),
            cacheService.cacheEndTypes(endTypes),
            cacheService.cacheDomains(domains),
            cacheService.cacheProfileGroups(groups),
          ]);

          set({
            materials,
            profiles,
            endTypes,
            domains,
            profileGroups: groups,
            connectorPresets,
            catalogLoading: false,
            catalogLoaded: true,
          });

          // Load user data if authenticated
          const [favorites, recents, customProfiles] = await Promise.all([
            materialsService.getUserFavoriteProfiles(),
            materialsService.getUserRecentProfiles(),
            materialsService.getUserCustomProfiles(),
          ]);

          set({
            favoriteProfileIds: favorites,
            recentProfileIds: recents,
            customProfiles,
          });
        } catch (error) {
          console.error('Failed to load materials catalog:', error);
          set({
            catalogLoading: false,
            catalogError: error instanceof Error ? error.message : 'Failed to load catalog',
          });
        }
      },

      refreshCatalog: async () => {
        try {
          const [materials, profiles, endTypes, domains, groups, connectorPresets] = await Promise.all([
            materialsService.getMaterials(),
            materialsService.getProfiles(),
            materialsService.getEndTypes(),
            materialsService.getDomains(),
            materialsService.getProfileGroups(),
            materialsService.getAllConnectorPresets(),
          ]);

          // Update cache
          await Promise.all([
            cacheService.cacheMaterials(materials),
            cacheService.cacheProfiles(profiles),
            cacheService.cacheEndTypes(endTypes),
            cacheService.cacheDomains(domains),
            cacheService.cacheProfileGroups(groups),
          ]);

          set({
            materials,
            profiles,
            endTypes,
            domains,
            profileGroups: groups,
            connectorPresets,
          });
        } catch (error) {
          console.error('Failed to refresh catalog:', error);
        }
      },

      // ============================================
      // SECTION: actions/profiles
      // ============================================

      selectProfile: (id) => {
        set({ selectedProfileId: id });
        if (id) {
          get().addRecent(id);
        }
      },

      searchProfiles: async (query) => {
        set({ searchQuery: query, searchLoading: true });

        if (!query.trim()) {
          set({ searchResults: [], searchLoading: false });
          return;
        }

        try {
          // Try cache first for instant results
          const cachedResults = await cacheService.searchCachedProfiles(query);
          if (cachedResults.length > 0) {
            set({ searchResults: cachedResults, searchLoading: false });
            return;
          }

          // Fallback to server search
          const results = await materialsService.getProfiles({ query, limit: 50 });
          set({ searchResults: results, searchLoading: false });
        } catch (error) {
          console.error('Search failed:', error);
          set({ searchResults: [], searchLoading: false });
        }
      },

      setFilters: (filters) => {
        set((state) => ({
          filters: { ...state.filters, ...filters },
        }));
      },

      selectMaterial: (id) => {
        set({ selectedMaterialId: id });
      },

      // ============================================
      // SECTION: actions/favorites
      // ============================================

      addFavorite: async (profileId) => {
        const success = await materialsService.addFavoriteProfile(profileId);
        if (success) {
          set((state) => ({
            favoriteProfileIds: [...state.favoriteProfileIds, profileId],
          }));
        }
      },

      removeFavorite: async (profileId) => {
        const success = await materialsService.removeFavoriteProfile(profileId);
        if (success) {
          set((state) => ({
            favoriteProfileIds: state.favoriteProfileIds.filter((id) => id !== profileId),
          }));
        }
      },

      toggleFavorite: async (profileId) => {
        const { favoriteProfileIds } = get();
        if (favoriteProfileIds.includes(profileId)) {
          await get().removeFavorite(profileId);
        } else {
          await get().addFavorite(profileId);
        }
      },

      addRecent: async (profileId) => {
        // Update local state immediately
        set((state) => {
          const filtered = state.recentProfileIds.filter((id) => id !== profileId);
          return {
            recentProfileIds: [profileId, ...filtered].slice(0, 20),
          };
        });

        // Sync to server (fire and forget)
        materialsService.updateRecentProfile(profileId).catch(() => {});
      },

      // ============================================
      // SECTION: actions/custom
      // ============================================

      createCustomProfile: async (profile) => {
        const id = await materialsService.createCustomProfile(profile);
        if (id) {
          const newProfile: UserCustomProfile = {
            ...profile,
            id,
            userId: '', // Will be filled by server
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          set((state) => ({
            customProfiles: [newProfile, ...state.customProfiles],
          }));
        }
        return id;
      },

      updateCustomProfile: async (id, updates) => {
        // For now, we need to delete and recreate
        // TODO: Add update endpoint
        set((state) => ({
          customProfiles: state.customProfiles.map((p) =>
            p.id === id ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p
          ),
        }));
      },

      deleteCustomProfile: async (id) => {
        const success = await materialsService.deleteCustomProfile(id);
        if (success) {
          set((state) => ({
            customProfiles: state.customProfiles.filter((p) => p.id !== id),
          }));
        }
      },

      // ============================================
      // SECTION: actions/products
      // ============================================

      loadProducts: async (params) => {
        set({ productsLoading: true });

        try {
          const products = await materialsService.getProducts(params);
          set({ products, productsLoading: false });
        } catch (error) {
          console.error('Failed to load products:', error);
          set({ products: [], productsLoading: false });
        }
      },

      getProductsForProfile: async (profileId) => {
        const { geoContext } = get();
        return materialsService.getProductsForProfile(profileId, geoContext?.countryCode);
      },

      // ============================================
      // SECTION: actions/agent
      // ============================================

      startAgentTask: async (_params) => {
        // TODO: Implement agent task API
        console.warn('Agent tasks not yet implemented');
        return null;
      },

      cancelAgentTask: async (_sessionId) => {
        // TODO: Implement agent task cancellation
        console.warn('Agent task cancellation not yet implemented');
      },

      // ============================================
      // SECTION: actions/geo
      // ============================================

      detectGeo: async () => {
        const geoContext = await materialsService.detectGeoContext();
        if (geoContext) {
          set({ geoContext });
        }
      },

      setGeo: async (countryCode) => {
        const marketplace = await materialsService.getMarketplaceForCountry(countryCode);
        set({
          geoContext: {
            countryCode,
            currencyCode: 'USD', // TODO: Get from country
            language: getLanguage(),
            marketplace: marketplace || undefined,
          },
        });
      },

      // ============================================
      // SECTION: actions/utils
      // ============================================

      calculateBOM: async (nodes, edges) => {
        return materialsService.calculateBOM(nodes, edges);
      },

      getConnectorPreset: async (profileId, connectorType) => {
        // Try cache first
        const cached = await cacheService.getCachedConnectorPresetForProfile(profileId);
        if (cached) return cached;

        // Fallback to server
        return materialsService.getConnectorPreset(profileId, connectorType);
      },

      getLocalizedName: (item) => {
        return materialsService.getLocalizedText(item.nameI18n, getLanguage());
      },

      getProfileById: (id) => {
        const { profiles, customProfiles } = get();

        // Check standard profiles
        const profile = profiles.find((p) => p.id === id);
        if (profile) return profile;

        // Check custom profiles (convert to Profile format)
        const custom = customProfiles.find((p) => p.id === id);
        if (custom) {
          return {
            id: custom.id,
            code: custom.code,
            nameI18n: custom.nameI18n,
            shape: custom.shape,
            form: custom.form,
            outerDiameter: custom.outerDiameter,
            innerDiameter: custom.innerDiameter,
            wallThickness: custom.wallThickness,
            width: custom.width,
            height: custom.height,
            sides: custom.sides,
            customPath: custom.customPath,
            unitSystem: 'metric',
            tags: [],
            version: 1,
            isStandard: false,
            isActive: true,
            sortOrder: 0,
            createdAt: custom.createdAt,
            updatedAt: custom.updatedAt,
          } as Profile;
        }

        return undefined;
      },

      getMaterialById: (id) => {
        return get().materials.find((m) => m.id === id);
      },
    }),
    {
      name: 'nodeprint-materials',
      partialize: (state) => ({
        // Only persist user preferences
        favoriteProfileIds: state.favoriteProfileIds,
        recentProfileIds: state.recentProfileIds,
        geoContext: state.geoContext,
        filters: state.filters,
      }),
    }
  )
);

// ============================================
// SECTION: hooks
// ============================================

/** Hook to get filtered profiles based on current filters */
export function useFilteredProfiles(): Profile[] {
  const profiles = useMaterialsStore((s) => s.profiles);
  const filters = useMaterialsStore((s) => s.filters);
  const searchResults = useMaterialsStore((s) => s.searchResults);
  const searchQuery = useMaterialsStore((s) => s.searchQuery);

  // If searching, return search results
  if (searchQuery) {
    return searchResults;
  }

  // Apply filters
  return profiles.filter((profile) => {
    if (filters.shape && profile.shape !== filters.shape) return false;
    if (filters.form && profile.form !== filters.form) return false;
    if (filters.domain && profile.domain !== filters.domain) return false;
    if (filters.minDiameter && (profile.outerDiameter || 0) < filters.minDiameter) return false;
    if (filters.maxDiameter && (profile.outerDiameter || 0) > filters.maxDiameter) return false;
    if (filters.tags?.length && !filters.tags.some((t) => profile.tags?.includes(t))) return false;
    return true;
  });
}

/** Hook to get favorite profiles */
export function useFavoriteProfiles(): Profile[] {
  const profiles = useMaterialsStore((s) => s.profiles);
  const favoriteIds = useMaterialsStore((s) => s.favoriteProfileIds);

  return profiles.filter((p) => favoriteIds.includes(p.id));
}

/** Hook to get recent profiles */
export function useRecentProfiles(): Profile[] {
  const profiles = useMaterialsStore((s) => s.profiles);
  const recentIds = useMaterialsStore((s) => s.recentProfileIds);

  // Maintain order
  return recentIds
    .map((id) => profiles.find((p) => p.id === id))
    .filter((p): p is Profile => !!p);
}

/** Hook to get selected profile */
export function useSelectedProfile(): Profile | undefined {
  const selectedId = useMaterialsStore((s) => s.selectedProfileId);
  const getProfileById = useMaterialsStore((s) => s.getProfileById);

  return selectedId ? getProfileById(selectedId) : undefined;
}

/** Hook to get profiles by domain */
export function useProfilesByDomain(domainCode: string): Profile[] {
  const profiles = useMaterialsStore((s) => s.profiles);
  return profiles.filter((p) => p.domain === domainCode);
}

/** Hook to check if catalog is ready */
export function useCatalogReady(): boolean {
  const loaded = useMaterialsStore((s) => s.catalogLoaded);
  const loading = useMaterialsStore((s) => s.catalogLoading);
  return loaded && !loading;
}

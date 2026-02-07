/**
 * Materials Cache Service
 *
 * IndexedDB-based caching layer for materials catalog.
 * Provides offline support and faster subsequent loads.
 */

import { openDB, DBSchema, IDBPDatabase } from 'idb';
import type {
  Material,
  Profile,
  ProfileGroup,
  EndType,
  Domain,
  ProfileConnectorPreset,
} from '../types/materials';

// ============================================
// Database Schema
// ============================================

interface MaterialsCacheDB extends DBSchema {
  materials: {
    key: string;
    value: Material;
    indexes: { 'by-category': string };
  };
  profiles: {
    key: string;
    value: Profile;
    indexes: {
      'by-shape': string;
      'by-form': string;
      'by-domain': string;
      'by-code': string;
    };
  };
  profileGroups: {
    key: string;
    value: ProfileGroup;
  };
  endTypes: {
    key: string;
    value: EndType;
    indexes: { 'by-category': string };
  };
  domains: {
    key: string;
    value: Domain;
    indexes: { 'by-code': string };
  };
  connectorPresets: {
    key: string;
    value: ProfileConnectorPreset;
    indexes: { 'by-profile': string };
  };
  meta: {
    key: string;
    value: {
      key: string;
      value: unknown;
      updatedAt: string;
    };
  };
}

const DB_NAME = 'nodeprint-materials-cache';
const DB_VERSION = 1;

// Cache TTL in milliseconds (5 minutes)
const CACHE_TTL = 5 * 60 * 1000;

// ============================================
// Database Initialization
// ============================================

let dbPromise: Promise<IDBPDatabase<MaterialsCacheDB>> | null = null;

async function getDB(): Promise<IDBPDatabase<MaterialsCacheDB>> {
  if (!dbPromise) {
    dbPromise = openDB<MaterialsCacheDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // Materials store
        if (!db.objectStoreNames.contains('materials')) {
          const store = db.createObjectStore('materials', { keyPath: 'id' });
          store.createIndex('by-category', 'category');
        }

        // Profiles store
        if (!db.objectStoreNames.contains('profiles')) {
          const store = db.createObjectStore('profiles', { keyPath: 'id' });
          store.createIndex('by-shape', 'shape');
          store.createIndex('by-form', 'form');
          store.createIndex('by-domain', 'domain');
          store.createIndex('by-code', 'code');
        }

        // Profile groups store
        if (!db.objectStoreNames.contains('profileGroups')) {
          db.createObjectStore('profileGroups', { keyPath: 'id' });
        }

        // End types store
        if (!db.objectStoreNames.contains('endTypes')) {
          const store = db.createObjectStore('endTypes', { keyPath: 'id' });
          store.createIndex('by-category', 'category');
        }

        // Domains store
        if (!db.objectStoreNames.contains('domains')) {
          const store = db.createObjectStore('domains', { keyPath: 'id' });
          store.createIndex('by-code', 'code');
        }

        // Connector presets store
        if (!db.objectStoreNames.contains('connectorPresets')) {
          const store = db.createObjectStore('connectorPresets', { keyPath: 'id' });
          store.createIndex('by-profile', 'profileId');
        }

        // Meta store for cache metadata
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

// ============================================
// Cache Metadata
// ============================================

async function getMeta(key: string): Promise<unknown | null> {
  const db = await getDB();
  const meta = await db.get('meta', key);
  if (!meta) return null;

  // Check if expired
  const updatedAt = new Date(meta.updatedAt).getTime();
  if (Date.now() - updatedAt > CACHE_TTL) {
    return null; // Expired
  }

  return meta.value;
}

async function setMeta(key: string, value: unknown): Promise<void> {
  const db = await getDB();
  await db.put('meta', {
    key,
    value,
    updatedAt: new Date().toISOString(),
  });
}

// ============================================
// Materials Cache
// ============================================

export async function getCachedMaterials(): Promise<Material[] | null> {
  const lastSync = await getMeta('materials-sync');
  if (!lastSync) return null;

  const db = await getDB();
  return db.getAll('materials');
}

export async function cacheMaterials(materials: Material[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('materials', 'readwrite');

  // Clear existing
  await tx.store.clear();

  // Add all
  for (const material of materials) {
    await tx.store.put(material);
  }

  await tx.done;
  await setMeta('materials-sync', Date.now());
}

export async function getCachedMaterial(id: string): Promise<Material | null> {
  const db = await getDB();
  const material = await db.get('materials', id);
  return material || null;
}

// ============================================
// Profiles Cache
// ============================================

export async function getCachedProfiles(): Promise<Profile[] | null> {
  const lastSync = await getMeta('profiles-sync');
  if (!lastSync) return null;

  const db = await getDB();
  return db.getAll('profiles');
}

export async function cacheProfiles(profiles: Profile[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('profiles', 'readwrite');

  // Clear existing
  await tx.store.clear();

  // Add all
  for (const profile of profiles) {
    await tx.store.put(profile);
  }

  await tx.done;
  await setMeta('profiles-sync', Date.now());
}

export async function getCachedProfile(id: string): Promise<Profile | null> {
  const db = await getDB();
  const profile = await db.get('profiles', id);
  return profile || null;
}

export async function getCachedProfileByCode(code: string): Promise<Profile | null> {
  const db = await getDB();
  const profiles = await db.getAllFromIndex('profiles', 'by-code', code);
  return profiles[0] || null;
}

export async function getCachedProfilesByShape(shape: string): Promise<Profile[]> {
  const db = await getDB();
  return db.getAllFromIndex('profiles', 'by-shape', shape);
}

export async function getCachedProfilesByDomain(domain: string): Promise<Profile[]> {
  const db = await getDB();
  return db.getAllFromIndex('profiles', 'by-domain', domain);
}

// ============================================
// Profile Groups Cache
// ============================================

export async function getCachedProfileGroups(): Promise<ProfileGroup[] | null> {
  const lastSync = await getMeta('profileGroups-sync');
  if (!lastSync) return null;

  const db = await getDB();
  return db.getAll('profileGroups');
}

export async function cacheProfileGroups(groups: ProfileGroup[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('profileGroups', 'readwrite');
  await tx.store.clear();
  for (const group of groups) {
    await tx.store.put(group);
  }
  await tx.done;
  await setMeta('profileGroups-sync', Date.now());
}

// ============================================
// End Types Cache
// ============================================

export async function getCachedEndTypes(): Promise<EndType[] | null> {
  const lastSync = await getMeta('endTypes-sync');
  if (!lastSync) return null;

  const db = await getDB();
  return db.getAll('endTypes');
}

export async function cacheEndTypes(endTypes: EndType[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('endTypes', 'readwrite');
  await tx.store.clear();
  for (const endType of endTypes) {
    await tx.store.put(endType);
  }
  await tx.done;
  await setMeta('endTypes-sync', Date.now());
}

export async function getCachedEndType(id: string): Promise<EndType | null> {
  const db = await getDB();
  const endType = await db.get('endTypes', id);
  return endType || null;
}

// ============================================
// Domains Cache
// ============================================

export async function getCachedDomains(): Promise<Domain[] | null> {
  const lastSync = await getMeta('domains-sync');
  if (!lastSync) return null;

  const db = await getDB();
  return db.getAll('domains');
}

export async function cacheDomains(domains: Domain[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('domains', 'readwrite');
  await tx.store.clear();
  for (const domain of domains) {
    await tx.store.put(domain);
  }
  await tx.done;
  await setMeta('domains-sync', Date.now());
}

// ============================================
// Connector Presets Cache
// ============================================

export async function getCachedConnectorPresets(): Promise<ProfileConnectorPreset[] | null> {
  const lastSync = await getMeta('connectorPresets-sync');
  if (!lastSync) return null;

  const db = await getDB();
  return db.getAll('connectorPresets');
}

export async function cacheConnectorPresets(presets: ProfileConnectorPreset[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('connectorPresets', 'readwrite');
  await tx.store.clear();
  for (const preset of presets) {
    await tx.store.put(preset);
  }
  await tx.done;
  await setMeta('connectorPresets-sync', Date.now());
}

export async function getCachedConnectorPresetForProfile(
  profileId: string
): Promise<ProfileConnectorPreset | null> {
  const db = await getDB();
  const presets = await db.getAllFromIndex('connectorPresets', 'by-profile', profileId);
  // Return default or first
  return presets.find((p) => p.isDefault) || presets[0] || null;
}

// ============================================
// Search (Client-side)
// ============================================

export async function searchCachedProfiles(query: string): Promise<Profile[]> {
  const profiles = await getCachedProfiles();
  if (!profiles) return [];

  const q = query.toLowerCase();

  return profiles.filter((profile) => {
    // Search in code
    if (profile.code.toLowerCase().includes(q)) return true;

    // Search in names
    const nameEn = profile.nameI18n?.en?.toLowerCase() || '';
    const nameRu = profile.nameI18n?.ru?.toLowerCase() || '';
    if (nameEn.includes(q) || nameRu.includes(q)) return true;

    // Search in tags
    if (profile.tags?.some((tag) => tag.toLowerCase().includes(q))) return true;

    return false;
  });
}

// ============================================
// Full Sync
// ============================================

export interface SyncResult {
  success: boolean;
  materialsCount: number;
  profilesCount: number;
  endTypesCount: number;
  domainsCount: number;
  error?: string;
}

export async function syncAllFromServer(
  getMaterials: () => Promise<Material[]>,
  getProfiles: () => Promise<Profile[]>,
  getEndTypes: () => Promise<EndType[]>,
  getDomains: () => Promise<Domain[]>,
  getProfileGroups: () => Promise<ProfileGroup[]>
): Promise<SyncResult> {
  try {
    // Fetch all data in parallel
    const [materials, profiles, endTypes, domains, groups] = await Promise.all([
      getMaterials(),
      getProfiles(),
      getEndTypes(),
      getDomains(),
      getProfileGroups(),
    ]);

    // Cache all
    await Promise.all([
      cacheMaterials(materials),
      cacheProfiles(profiles),
      cacheEndTypes(endTypes),
      cacheDomains(domains),
      cacheProfileGroups(groups),
    ]);

    return {
      success: true,
      materialsCount: materials.length,
      profilesCount: profiles.length,
      endTypesCount: endTypes.length,
      domainsCount: domains.length,
    };
  } catch (error) {
    console.error('Failed to sync materials cache:', error);
    return {
      success: false,
      materialsCount: 0,
      profilesCount: 0,
      endTypesCount: 0,
      domainsCount: 0,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

// ============================================
// Cache Status
// ============================================

export interface CacheStatus {
  hasMaterials: boolean;
  hasProfiles: boolean;
  hasEndTypes: boolean;
  hasDomains: boolean;
  lastSync: Date | null;
}

export async function getCacheStatus(): Promise<CacheStatus> {
  const [materials, profiles, endTypes, domains, lastSyncMeta] = await Promise.all([
    getMeta('materials-sync'),
    getMeta('profiles-sync'),
    getMeta('endTypes-sync'),
    getMeta('domains-sync'),
    getMeta('profiles-sync'), // Use profiles as main sync indicator
  ]);

  return {
    hasMaterials: !!materials,
    hasProfiles: !!profiles,
    hasEndTypes: !!endTypes,
    hasDomains: !!domains,
    lastSync: lastSyncMeta ? new Date(lastSyncMeta as number) : null,
  };
}

// ============================================
// Clear Cache
// ============================================

export async function clearCache(): Promise<void> {
  const db = await getDB();
  const stores = [
    'materials',
    'profiles',
    'profileGroups',
    'endTypes',
    'domains',
    'connectorPresets',
    'meta',
  ] as const;

  for (const store of stores) {
    const tx = db.transaction(store as 'profiles', 'readwrite');
    await tx.store.clear();
    await tx.done;
  }
}

// ============================================
// Export for testing
// ============================================

export const _internal = {
  getDB,
  getMeta,
  setMeta,
  DB_NAME,
  CACHE_TTL,
};

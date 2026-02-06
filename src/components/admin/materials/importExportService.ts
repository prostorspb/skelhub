/**
 * Import/Export Service for Materials Admin
 *
 * Handles importing and exporting of catalog data:
 * - Profiles
 * - Materials
 * - Domains
 * - Connector Presets
 */

import { useMaterialsStore } from '../../../stores/materialsStore';
import {
  createProfile,
  createMaterial,
  createDomain,
  createConnectorPreset,
} from '../../../services/materialsService';
import type {
  Profile,
  Material,
  Domain,
  ProfileConnectorPreset,
} from '../../../types/materials';

// ============================================
// Types
// ============================================

export interface ImportResult {
  successCount: number;
  failCount: number;
  errors: string[];
}

export type EntityType = 'profiles' | 'materials' | 'domains' | 'presets';

// ============================================
// Generic Utilities
// ============================================

/**
 * Download data as JSON file
 */
export function downloadAsJson<T>(data: T[], filename: string): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Generate filename with date
 */
export function generateFilename(entityType: EntityType): string {
  const date = new Date().toISOString().slice(0, 10);
  return `${entityType}-${date}.json`;
}

/**
 * Read and parse JSON file
 */
export async function readJsonFile<T>(file: File): Promise<T[]> {
  const text = await file.text();
  const data = JSON.parse(text);
  if (!Array.isArray(data)) {
    throw new Error('Invalid file format: expected array');
  }
  return data as T[];
}

/**
 * Open file picker and read JSON file
 */
export function openFilePicker<T>(): Promise<T[] | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      try {
        const data = await readJsonFile<T>(file);
        resolve(data);
      } catch (err) {
        console.error('Failed to read file:', err);
        resolve(null);
      }
    };
    input.click();
  });
}

// ============================================
// Export Functions (Pure - accept data as parameter)
// ============================================

/**
 * Export data array to JSON file
 */
export function exportData<T>(data: T[], entityType: EntityType): number {
  downloadAsJson(data, generateFilename(entityType));
  return data.length;
}

/**
 * Export profiles to JSON file
 * @param profiles - If not provided, fetches from store
 */
export function exportProfiles(profiles?: Profile[]): number {
  const data = profiles ?? useMaterialsStore.getState().profiles;
  return exportData(data, 'profiles');
}

/**
 * Export materials to JSON file
 * @param materials - If not provided, fetches from store
 */
export function exportMaterials(materials?: Material[]): number {
  const data = materials ?? useMaterialsStore.getState().materials;
  return exportData(data, 'materials');
}

/**
 * Export domains to JSON file
 * @param domains - If not provided, fetches from store
 */
export function exportDomains(domains?: Domain[]): number {
  const data = domains ?? useMaterialsStore.getState().domains;
  return exportData(data, 'domains');
}

/**
 * Export connector presets to JSON file
 * @param presets - If not provided, fetches from store
 */
export function exportPresets(presets?: ProfileConnectorPreset[]): number {
  const data = presets ?? useMaterialsStore.getState().connectorPresets;
  return exportData(data, 'presets');
}

// ============================================
// Import Functions
// ============================================

/**
 * Import profiles from data array
 */
export async function importProfiles(data: Profile[]): Promise<ImportResult> {
  const result: ImportResult = { successCount: 0, failCount: 0, errors: [] };

  for (const profile of data) {
    const res = await createProfile({
      code: profile.code,
      nameI18n: profile.nameI18n,
      shape: profile.shape,
      form: profile.form,
      outerDiameter: profile.outerDiameter,
      innerDiameter: profile.innerDiameter,
      wallThickness: profile.wallThickness,
      width: profile.width,
      height: profile.height,
      sides: profile.sides,
      domain: profile.domain,
      isActive: profile.isActive ?? true,
      sortOrder: profile.sortOrder ?? 0,
      tags: profile.tags ?? [],
      unitSystem: profile.unitSystem ?? 'metric',
      isStandard: profile.isStandard ?? false,
    });

    if (res.success) {
      result.successCount++;
    } else {
      result.failCount++;
      result.errors.push(`${profile.code}: ${res.error || 'Unknown error'}`);
    }
  }

  return result;
}

/**
 * Import materials from data array
 */
export async function importMaterials(data: Material[]): Promise<ImportResult> {
  const result: ImportResult = { successCount: 0, failCount: 0, errors: [] };

  for (const material of data) {
    const res = await createMaterial({
      code: material.code,
      nameI18n: material.nameI18n,
      category: material.category,
      subcategory: material.subcategory,
      descriptionI18n: material.descriptionI18n,
      defaultColor: material.defaultColor,
      textureUrl: material.textureUrl,
      density: material.density,
      tensileStrength: material.tensileStrength,
      elasticModulus: material.elasticModulus,
      thermalExpansion: material.thermalExpansion,
      isPrintable: material.isPrintable ?? false,
      isActive: material.isActive ?? true,
    });

    if (res.success) {
      result.successCount++;
    } else {
      result.failCount++;
      result.errors.push(`${material.code}: ${res.error || 'Unknown error'}`);
    }
  }

  return result;
}

/**
 * Import domains from data array
 */
export async function importDomains(data: Domain[]): Promise<ImportResult> {
  const result: ImportResult = { successCount: 0, failCount: 0, errors: [] };

  for (const domain of data) {
    const res = await createDomain({
      code: domain.code,
      nameI18n: domain.nameI18n,
      descriptionI18n: domain.descriptionI18n,
      icon: domain.icon,
      defaultProfileId: domain.defaultProfileId,
      isActive: domain.isActive ?? true,
      sortOrder: domain.sortOrder ?? 0,
    });

    if (res.success) {
      result.successCount++;
    } else {
      result.failCount++;
      result.errors.push(`${domain.code}: ${res.error || 'Unknown error'}`);
    }
  }

  return result;
}

/**
 * Import connector presets from data array
 */
export async function importPresets(data: ProfileConnectorPreset[]): Promise<ImportResult> {
  const result: ImportResult = { successCount: 0, failCount: 0, errors: [] };

  for (const preset of data) {
    const res = await createConnectorPreset({
      profileId: preset.profileId,
      connectorType: preset.connectorType,
      insertionDepth: preset.insertionDepth,
      gripLength: preset.gripLength,
      neckLength: preset.neckLength,
      chamferEntry: preset.chamferEntry,
      chamferTransition: preset.chamferTransition,
      tolerance: preset.tolerance,
      interferenceFit: preset.interferenceFit,
      transitionType: preset.transitionType,
      isDefault: preset.isDefault,
      notes: preset.notes,
    });

    if (res.success) {
      result.successCount++;
    } else {
      result.failCount++;
      result.errors.push(`${preset.connectorType} for profile ${preset.profileId}: ${res.error || 'Unknown error'}`);
    }
  }

  return result;
}

// ============================================
// Batch Export/Import
// ============================================

export interface CatalogExport {
  version: string;
  exportedAt: string;
  profiles: Profile[];
  materials: Material[];
  domains: Domain[];
  presets: ProfileConnectorPreset[];
}

/**
 * Export entire catalog to single JSON file
 * @param catalogData - If not provided, fetches from store
 */
export function exportCatalog(catalogData?: {
  profiles?: Profile[];
  materials?: Material[];
  domains?: Domain[];
  presets?: ProfileConnectorPreset[];
}): void {
  const store = catalogData ? null : useMaterialsStore.getState();
  const data: CatalogExport = {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    profiles: catalogData?.profiles ?? store?.profiles ?? [],
    materials: catalogData?.materials ?? store?.materials ?? [],
    domains: catalogData?.domains ?? store?.domains ?? [],
    presets: catalogData?.presets ?? store?.connectorPresets ?? [],
  };

  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `catalog-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Import entire catalog from export file
 */
export async function importCatalog(data: CatalogExport): Promise<{
  profiles: ImportResult;
  materials: ImportResult;
  domains: ImportResult;
  presets: ImportResult;
}> {
  // Import in order to maintain referential integrity
  const profiles = await importProfiles(data.profiles || []);
  const materials = await importMaterials(data.materials || []);
  const domains = await importDomains(data.domains || []);
  const presets = await importPresets(data.presets || []);

  return { profiles, materials, domains, presets };
}

// ============================================
// Validation Helpers
// ============================================

/**
 * Validate profile data before import
 */
export function validateProfileData(data: unknown[]): { valid: Profile[]; invalid: number } {
  const valid: Profile[] = [];
  let invalid = 0;

  for (const item of data) {
    if (
      typeof item === 'object' &&
      item !== null &&
      'code' in item &&
      'shape' in item &&
      'form' in item
    ) {
      valid.push(item as Profile);
    } else {
      invalid++;
    }
  }

  return { valid, invalid };
}

/**
 * Validate material data before import
 */
export function validateMaterialData(data: unknown[]): { valid: Material[]; invalid: number } {
  const valid: Material[] = [];
  let invalid = 0;

  for (const item of data) {
    if (
      typeof item === 'object' &&
      item !== null &&
      'code' in item &&
      'category' in item
    ) {
      valid.push(item as Material);
    } else {
      invalid++;
    }
  }

  return { valid, invalid };
}

/**
 * Validate domain data before import
 */
export function validateDomainData(data: unknown[]): { valid: Domain[]; invalid: number } {
  const valid: Domain[] = [];
  let invalid = 0;

  for (const item of data) {
    if (
      typeof item === 'object' &&
      item !== null &&
      'code' in item
    ) {
      valid.push(item as Domain);
    } else {
      invalid++;
    }
  }

  return { valid, invalid };
}

/**
 * Validate preset data before import
 */
export function validatePresetData(data: unknown[]): { valid: ProfileConnectorPreset[]; invalid: number } {
  const valid: ProfileConnectorPreset[] = [];
  let invalid = 0;

  for (const item of data) {
    if (
      typeof item === 'object' &&
      item !== null &&
      'profileId' in item &&
      'connectorType' in item
    ) {
      valid.push(item as ProfileConnectorPreset);
    } else {
      invalid++;
    }
  }

  return { valid, invalid };
}

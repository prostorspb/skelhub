/**
 * Materials Service - Admin API
 *
 * Admin CRUD operations for profiles, materials, end types, domains, and products.
 */

import { getSupabaseClient, isSupabaseConfigured } from './client';
import type {
  Profile,
  Material,
  EndType,
  Domain,
  Product,
} from '../../types/materials';

// ============================================
// Profile Admin
// ============================================

/** Admin: Create profile */
export async function createProfile(
  profile: Omit<Profile, 'id' | 'createdAt' | 'updatedAt' | 'version'>
): Promise<{ success: boolean; id?: string; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  const dbProfile = {
    code: profile.code,
    name_i18n: profile.nameI18n,
    description_i18n: profile.descriptionI18n,
    shape: profile.shape,
    form: profile.form,
    unit_system: profile.unitSystem || 'metric',
    outer_diameter: profile.outerDiameter,
    inner_diameter: profile.innerDiameter,
    wall_thickness: profile.wallThickness,
    width: profile.width,
    height: profile.height,
    sides: profile.sides,
    domain: profile.domain,
    tags: profile.tags || [],
    is_standard: profile.isStandard ?? false,
    is_active: profile.isActive ?? true,
    sort_order: profile.sortOrder ?? 0,
  };

  const { data, error } = await getSupabaseClient()
    .from('profiles')
    .insert(dbProfile)
    .select('id')
    .single();

  if (error) {
    console.error('Failed to create profile:', error);
    return { success: false, error: error.message };
  }

  return { success: true, id: data.id };
}

/** Admin: Update profile */
export async function updateProfile(
  id: string,
  updates: Partial<Omit<Profile, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  // Convert camelCase to snake_case for DB
  const dbUpdates: Record<string, unknown> = {};
  if (updates.code !== undefined) dbUpdates.code = updates.code;
  if (updates.nameI18n !== undefined) dbUpdates.name_i18n = updates.nameI18n;
  if (updates.descriptionI18n !== undefined) dbUpdates.description_i18n = updates.descriptionI18n;
  if (updates.shape !== undefined) dbUpdates.shape = updates.shape;
  if (updates.form !== undefined) dbUpdates.form = updates.form;
  if (updates.unitSystem !== undefined) dbUpdates.unit_system = updates.unitSystem;
  if (updates.outerDiameter !== undefined) dbUpdates.outer_diameter = updates.outerDiameter;
  if (updates.innerDiameter !== undefined) dbUpdates.inner_diameter = updates.innerDiameter;
  if (updates.wallThickness !== undefined) dbUpdates.wall_thickness = updates.wallThickness;
  if (updates.width !== undefined) dbUpdates.width = updates.width;
  if (updates.height !== undefined) dbUpdates.height = updates.height;
  if (updates.sides !== undefined) dbUpdates.sides = updates.sides;
  if (updates.domain !== undefined) dbUpdates.domain = updates.domain;
  if (updates.tags !== undefined) dbUpdates.tags = updates.tags;
  if (updates.isStandard !== undefined) dbUpdates.is_standard = updates.isStandard;
  if (updates.isActive !== undefined) dbUpdates.is_active = updates.isActive;
  if (updates.sortOrder !== undefined) dbUpdates.sort_order = updates.sortOrder;

  const { error } = await getSupabaseClient()
    .from('profiles')
    .update(dbUpdates)
    .eq('id', id);

  if (error) {
    console.error('Failed to update profile:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

/** Admin: Delete profile */
export async function deleteProfile(id: string): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  const { error } = await getSupabaseClient()
    .from('profiles')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Failed to delete profile:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

// ============================================
// Material Admin
// ============================================

/** Admin: Create material */
export async function createMaterial(
  material: Omit<Material, 'id' | 'createdAt' | 'updatedAt'>
): Promise<{ success: boolean; id?: string; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  const dbMaterial = {
    code: material.code,
    name_i18n: material.nameI18n,
    description_i18n: material.descriptionI18n,
    category: material.category,
    subcategory: material.subcategory,
    // Physical properties
    density: material.density,
    tensile_strength: material.tensileStrength,
    elastic_modulus: material.elasticModulus,
    thermal_expansion: material.thermalExpansion,
    // Visual properties
    default_color: material.defaultColor,
    texture_url: material.textureUrl,
    // Flags
    is_printable: material.isPrintable ?? false,
    is_active: material.isActive ?? true,
  };

  const { data, error } = await getSupabaseClient()
    .from('materials')
    .insert(dbMaterial)
    .select('id')
    .single();

  if (error) {
    console.error('Failed to create material:', error);
    return { success: false, error: error.message };
  }

  return { success: true, id: data.id };
}

/** Admin: Update material */
export async function updateMaterial(
  id: string,
  updates: Partial<Omit<Material, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  const dbUpdates: Record<string, unknown> = {};
  if (updates.code !== undefined) dbUpdates.code = updates.code;
  if (updates.nameI18n !== undefined) dbUpdates.name_i18n = updates.nameI18n;
  if (updates.descriptionI18n !== undefined) dbUpdates.description_i18n = updates.descriptionI18n;
  if (updates.category !== undefined) dbUpdates.category = updates.category;
  if (updates.subcategory !== undefined) dbUpdates.subcategory = updates.subcategory;
  // Physical properties
  if (updates.density !== undefined) dbUpdates.density = updates.density;
  if (updates.tensileStrength !== undefined) dbUpdates.tensile_strength = updates.tensileStrength;
  if (updates.elasticModulus !== undefined) dbUpdates.elastic_modulus = updates.elasticModulus;
  if (updates.thermalExpansion !== undefined) dbUpdates.thermal_expansion = updates.thermalExpansion;
  // Visual properties
  if (updates.defaultColor !== undefined) dbUpdates.default_color = updates.defaultColor;
  if (updates.textureUrl !== undefined) dbUpdates.texture_url = updates.textureUrl;
  // Flags
  if (updates.isPrintable !== undefined) dbUpdates.is_printable = updates.isPrintable;
  if (updates.isActive !== undefined) dbUpdates.is_active = updates.isActive;

  const { error } = await getSupabaseClient()
    .from('materials')
    .update(dbUpdates)
    .eq('id', id);

  if (error) {
    console.error('Failed to update material:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

/** Admin: Delete material */
export async function deleteMaterial(id: string): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  const { error } = await getSupabaseClient()
    .from('materials')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Failed to delete material:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

// ============================================
// End Type Admin
// ============================================

/** Admin: Create end type */
export async function createEndType(
  endType: Omit<EndType, 'id' | 'createdAt' | 'updatedAt'>
): Promise<{ success: boolean; id?: string; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  const dbEndType = {
    code: endType.code,
    name_i18n: endType.nameI18n,
    description_i18n: endType.descriptionI18n,
    category: endType.category,
    length: endType.length,
    insertion_depth: endType.insertionDepth,
    thumbnail_url: endType.thumbnailUrl,
    model_url: endType.modelUrl,
    is_printable: endType.isPrintable,
    is_active: endType.isActive,
    sort_order: endType.sortOrder || 0,
  };

  const { data, error } = await getSupabaseClient()
    .from('end_types')
    .insert(dbEndType)
    .select('id')
    .single();

  if (error) {
    console.error('Failed to create end type:', error);
    return { success: false, error: error.message };
  }

  return { success: true, id: data.id };
}

/** Admin: Update end type */
export async function updateEndType(
  id: string,
  updates: Partial<Omit<EndType, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  const dbUpdates: Record<string, unknown> = {};
  if (updates.code !== undefined) dbUpdates.code = updates.code;
  if (updates.nameI18n !== undefined) dbUpdates.name_i18n = updates.nameI18n;
  if (updates.descriptionI18n !== undefined) dbUpdates.description_i18n = updates.descriptionI18n;
  if (updates.category !== undefined) dbUpdates.category = updates.category;
  if (updates.length !== undefined) dbUpdates.length = updates.length;
  if (updates.insertionDepth !== undefined) dbUpdates.insertion_depth = updates.insertionDepth;
  if (updates.thumbnailUrl !== undefined) dbUpdates.thumbnail_url = updates.thumbnailUrl;
  if (updates.modelUrl !== undefined) dbUpdates.model_url = updates.modelUrl;
  if (updates.isPrintable !== undefined) dbUpdates.is_printable = updates.isPrintable;
  if (updates.isActive !== undefined) dbUpdates.is_active = updates.isActive;
  if (updates.sortOrder !== undefined) dbUpdates.sort_order = updates.sortOrder;

  const { error } = await getSupabaseClient()
    .from('end_types')
    .update(dbUpdates)
    .eq('id', id);

  if (error) {
    console.error('Failed to update end type:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

/** Admin: Delete end type */
export async function deleteEndType(id: string): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  const { error } = await getSupabaseClient()
    .from('end_types')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Failed to delete end type:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

// ============================================
// Domain Admin
// ============================================

/** Admin: Create domain */
export async function createDomain(
  domain: Omit<Domain, 'id' | 'createdAt'>
): Promise<{ success: boolean; id?: string; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  const dbDomain = {
    code: domain.code,
    name_i18n: domain.nameI18n,
    description_i18n: domain.descriptionI18n,
    icon: domain.icon,
    default_profile_id: domain.defaultProfileId,
    is_active: domain.isActive,
    sort_order: domain.sortOrder || 0,
  };

  const { data, error } = await getSupabaseClient()
    .from('domains')
    .insert(dbDomain)
    .select('id')
    .single();

  if (error) {
    console.error('Failed to create domain:', error);
    return { success: false, error: error.message };
  }

  return { success: true, id: data.id };
}

/** Admin: Update domain */
export async function updateDomain(
  id: string,
  updates: Partial<Omit<Domain, 'id' | 'createdAt'>>
): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  const dbUpdates: Record<string, unknown> = {};
  if (updates.code !== undefined) dbUpdates.code = updates.code;
  if (updates.nameI18n !== undefined) dbUpdates.name_i18n = updates.nameI18n;
  if (updates.descriptionI18n !== undefined) dbUpdates.description_i18n = updates.descriptionI18n;
  if (updates.icon !== undefined) dbUpdates.icon = updates.icon;
  if (updates.defaultProfileId !== undefined) dbUpdates.default_profile_id = updates.defaultProfileId;
  if (updates.isActive !== undefined) dbUpdates.is_active = updates.isActive;
  if (updates.sortOrder !== undefined) dbUpdates.sort_order = updates.sortOrder;

  const { error } = await getSupabaseClient()
    .from('domains')
    .update(dbUpdates)
    .eq('id', id);

  if (error) {
    console.error('Failed to update domain:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

/** Admin: Delete domain */
export async function deleteDomain(id: string): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  const { error } = await getSupabaseClient()
    .from('domains')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Failed to delete domain:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

// ============================================
// Product Admin
// ============================================

/** Admin: Create product */
export async function createProduct(
  product: Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'marketplace' | 'materialProfile' | 'currentPrice'>
): Promise<{ success: boolean; id?: string; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  const dbProduct = {
    material_profile_id: product.materialProfileId || null,
    marketplace_id: product.marketplaceId,
    external_id: product.externalId,
    name: product.name,
    description: product.description,
    url: product.url,
    image_urls: product.imageUrls || [],
    thumbnail_url: product.thumbnailUrl,
    length_mm: product.lengthMm,
    pack_quantity: product.packQuantity || 1,
    status: product.status || 'active',
  };

  const { data, error } = await getSupabaseClient()
    .from('products')
    .insert(dbProduct)
    .select('id')
    .single();

  if (error) {
    console.error('Failed to create product:', error);
    return { success: false, error: error.message };
  }

  return { success: true, id: data.id };
}

/** Admin: Update product */
export async function updateProduct(
  id: string,
  updates: Partial<Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'marketplace' | 'materialProfile' | 'currentPrice'>>
): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  const dbUpdates: Record<string, unknown> = {};

  if (updates.materialProfileId !== undefined) dbUpdates.material_profile_id = updates.materialProfileId;
  if (updates.marketplaceId !== undefined) dbUpdates.marketplace_id = updates.marketplaceId;
  if (updates.externalId !== undefined) dbUpdates.external_id = updates.externalId;
  if (updates.name !== undefined) dbUpdates.name = updates.name;
  if (updates.description !== undefined) dbUpdates.description = updates.description;
  if (updates.url !== undefined) dbUpdates.url = updates.url;
  if (updates.imageUrls !== undefined) dbUpdates.image_urls = updates.imageUrls;
  if (updates.thumbnailUrl !== undefined) dbUpdates.thumbnail_url = updates.thumbnailUrl;
  if (updates.lengthMm !== undefined) dbUpdates.length_mm = updates.lengthMm;
  if (updates.packQuantity !== undefined) dbUpdates.pack_quantity = updates.packQuantity;
  if (updates.status !== undefined) dbUpdates.status = updates.status;

  const { error } = await getSupabaseClient()
    .from('products')
    .update(dbUpdates)
    .eq('id', id);

  if (error) {
    console.error('Failed to update product:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

/** Admin: Delete product */
export async function deleteProduct(id: string): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  // First delete related prices
  await getSupabaseClient()
    .from('prices')
    .delete()
    .eq('product_id', id);

  const { error } = await getSupabaseClient()
    .from('products')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Failed to delete product:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

/** Admin: Add price for product */
export async function addProductPrice(
  productId: string,
  price: number,
  currencyCode: string
): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase not configured' };
  }

  const { error } = await getSupabaseClient()
    .from('prices')
    .insert({
      product_id: productId,
      price,
      currency_code: currencyCode,
      recorded_at: new Date().toISOString(),
    });

  if (error) {
    console.error('Failed to add price:', error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

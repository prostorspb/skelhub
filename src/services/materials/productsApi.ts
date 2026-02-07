/**
 * Materials Service - Products API
 *
 * Functions for products, marketplaces, and prices from Supabase.
 */

import { getSupabaseClient, isSupabaseConfigured } from './client';
import { toCamelCase, toCamelCaseArray } from './mappers';
import type {
  Product,
  Price,
  Marketplace,
  MaterialProfile,
  ProductSearchParams,
} from '../../types/materials';

// ============================================
// Products
// ============================================

/** Get products */
export async function getProducts(params?: ProductSearchParams): Promise<Product[]> {
  if (!isSupabaseConfigured()) return [];

  let query = getSupabaseClient()
    .from('products')
    .select(`
      *,
      marketplaces(*),
      material_profiles(*, materials(*), profiles(*))
    `)
    .eq('status', 'active');

  if (params?.materialProfileId) {
    query = query.eq('material_profile_id', params.materialProfileId);
  }
  if (params?.marketplaceId) {
    query = query.eq('marketplace_id', params.marketplaceId);
  }
  if (params?.query) {
    query = query.ilike('name', `%${params.query}%`);
  }
  if (params?.limit) {
    query = query.limit(params.limit);
  }
  if (params?.offset) {
    query = query.range(params.offset, params.offset + (params.limit || 50) - 1);
  }

  const { data, error } = await query.order('name');

  if (error) {
    console.error('Failed to load products:', error);
    return [];
  }

  // Transform and add current price
  const products = (data || []).map((row) => {
    const product = toCamelCase<Product>(row);
    if (row.marketplaces) {
      product.marketplace = toCamelCase<Marketplace>(row.marketplaces);
    }
    if (row.material_profiles) {
      product.materialProfile = toCamelCase<MaterialProfile>(row.material_profiles);
    }
    return product;
  });

  // Fetch current prices
  if (products.length > 0) {
    const productIds = products.map((p) => p.id);
    const { data: pricesData } = await getSupabaseClient()
      .from('prices')
      .select('*')
      .in('product_id', productIds)
      .order('recorded_at', { ascending: false });

    if (pricesData) {
      const priceMap = new Map<string, Price>();
      for (const price of pricesData) {
        if (!priceMap.has(price.product_id)) {
          priceMap.set(price.product_id, toCamelCase<Price>(price));
        }
      }
      for (const product of products) {
        product.currentPrice = priceMap.get(product.id);
      }
    }
  }

  return products;
}

/** Get products for a specific profile */
export async function getProductsForProfile(
  profileId: string,
  countryCode?: string
): Promise<Product[]> {
  if (!isSupabaseConfigured()) return [];

  // First get material_profiles for this profile
  const { data: mpData, error: mpError } = await getSupabaseClient()
    .from('material_profiles')
    .select('id')
    .eq('profile_id', profileId);

  if (mpError || !mpData?.length) {
    return [];
  }

  const mpIds = mpData.map((mp) => mp.id);

  // Get products
  let query = getSupabaseClient()
    .from('products')
    .select(`
      *,
      marketplaces(*)
    `)
    .in('material_profile_id', mpIds)
    .eq('status', 'active');

  // Filter by country's marketplaces if provided
  if (countryCode) {
    const { data: cmData } = await getSupabaseClient()
      .from('country_marketplaces')
      .select('marketplace_id')
      .eq('country_code', countryCode);

    if (cmData?.length) {
      const marketplaceIds = cmData.map((cm) => cm.marketplace_id);
      query = query.in('marketplace_id', marketplaceIds);
    }
  }

  const { data, error } = await query.order('name');

  if (error) {
    console.error('Failed to load products for profile:', error);
    return [];
  }

  return (data || []).map((row) => {
    const product = toCamelCase<Product>(row);
    if (row.marketplaces) {
      product.marketplace = toCamelCase<Marketplace>(row.marketplaces);
    }
    return product;
  });
}

// ============================================
// Marketplaces
// ============================================

/** Get all marketplaces */
export async function getMarketplaces(): Promise<Marketplace[]> {
  if (!isSupabaseConfigured()) return [];

  const { data, error } = await getSupabaseClient()
    .from('marketplaces')
    .select('*')
    .eq('is_active', true)
    .order('name');

  if (error) {
    console.error('Failed to load marketplaces:', error);
    return [];
  }

  return toCamelCaseArray<Marketplace>(data || []);
}

/** Parse product from URL using AI */
export async function parseProductFromUrl(url: string): Promise<{
  success: boolean;
  product?: Partial<Product>;
  price?: { amount: number; currency: string };
  error?: string;
}> {
  // This would normally call an AI service to parse the URL
  // For now, we'll extract basic info from common marketplace URLs

  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname.toLowerCase();

    // Detect marketplace
    let marketplaceCode = 'unknown';
    if (hostname.includes('ozon')) marketplaceCode = 'ozon';
    else if (hostname.includes('wildberries')) marketplaceCode = 'wildberries';
    else if (hostname.includes('amazon')) marketplaceCode = 'amazon';
    else if (hostname.includes('aliexpress')) marketplaceCode = 'aliexpress';
    else if (hostname.includes('market.yandex')) marketplaceCode = 'yandex_market';

    // Extract external ID from URL patterns
    let externalId = '';
    const pathParts = urlObj.pathname.split('/').filter(Boolean);

    if (marketplaceCode === 'ozon') {
      // /product/name-123456789/
      const match = urlObj.pathname.match(/product\/.*-(\d+)/);
      if (match) externalId = match[1];
    } else if (marketplaceCode === 'wildberries') {
      // /catalog/123456789/detail.aspx
      const match = urlObj.pathname.match(/catalog\/(\d+)/);
      if (match) externalId = match[1];
    } else if (marketplaceCode === 'amazon') {
      // /dp/B0123ABCDE or /gp/product/B0123ABCDE
      const match = urlObj.pathname.match(/(?:dp|product)\/([A-Z0-9]{10})/);
      if (match) externalId = match[1];
    } else if (marketplaceCode === 'aliexpress') {
      // /item/123456789.html
      const match = urlObj.pathname.match(/item\/(\d+)/);
      if (match) externalId = match[1];
    }

    // Default product info (to be filled by user or AI)
    const product: Partial<Product> = {
      url,
      externalId: externalId || pathParts[pathParts.length - 1] || '',
      name: '', // To be filled
      description: '',
      imageUrls: [],
      packQuantity: 1,
      status: 'active' as const,
    };

    return {
      success: true,
      product,
      price: undefined, // Would be extracted by AI
    };

  } catch {
    return {
      success: false,
      error: 'Invalid URL format',
    };
  }
}

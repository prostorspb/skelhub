/**
 * Materials Service - Geo API
 *
 * Functions for countries, geo detection, and marketplace routing.
 */

import { getSupabaseClient, isSupabaseConfigured, getCurrentLanguage } from './client';
import { toCamelCase, toCamelCaseArray } from './mappers';
import type {
  Country,
  Marketplace,
  GeoContext,
} from '../../types/materials';

// ============================================
// Countries
// ============================================

/** Get countries */
export async function getCountries(): Promise<Country[]> {
  if (!isSupabaseConfigured()) return [];

  const { data, error } = await getSupabaseClient()
    .from('countries')
    .select('*')
    .eq('is_active', true)
    .order('name_i18n->en');

  if (error) {
    console.error('Failed to load countries:', error);
    return [];
  }

  return toCamelCaseArray<Country>(data || []);
}

// ============================================
// Marketplace Routing
// ============================================

/** Get marketplace for country */
export async function getMarketplaceForCountry(countryCode: string): Promise<Marketplace | null> {
  if (!isSupabaseConfigured()) return null;

  const { data, error } = await getSupabaseClient().rpc('get_user_marketplace', {
    p_country_code: countryCode,
  });

  if (error) {
    console.error('Failed to get marketplace:', error);
    return null;
  }

  return data ? toCamelCase<Marketplace>(data) : null;
}

// ============================================
// Geo Detection
// ============================================

/** Detect user's geo context */
export async function detectGeoContext(): Promise<GeoContext | null> {
  // Try to get from browser/IP
  try {
    const response = await fetch('https://ipapi.co/json/', { mode: 'cors' });
    if (response.ok) {
      const data = await response.json();
      const countryCode = data.country_code || 'US';
      const marketplace = await getMarketplaceForCountry(countryCode);

      return {
        countryCode,
        currencyCode: data.currency || 'USD',
        language: getCurrentLanguage(),
        marketplace: marketplace || undefined,
      };
    }
  } catch {
    // Fallback to defaults
  }

  return {
    countryCode: 'US',
    currencyCode: 'USD',
    language: getCurrentLanguage(),
  };
}

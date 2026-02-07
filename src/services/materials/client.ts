/**
 * Materials Service - Client & Helpers
 *
 * Shared utilities for materials API modules.
 */

import { getSupabase, isSupabaseConfigured } from '../supabaseClient';
import type { I18nText } from '../../types/materials';

// Re-export for convenience
export { isSupabaseConfigured };

/**
 * Get Supabase client with non-null assertion.
 * Only call this after checking isSupabaseConfigured()
 */
export function getSupabaseClient() {
  const client = getSupabase();
  if (!client) throw new Error('Supabase not configured');
  return client;
}

/** Get current user's language from UI store or browser */
export function getCurrentLanguage(): string {
  // Try to get from localStorage (uiStore persists there)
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

/** Get localized text from i18n object */
export function getLocalizedText(i18n: I18nText | undefined | null, lang?: string): string {
  if (!i18n) return '';
  const l = lang || getCurrentLanguage();
  return i18n[l] || i18n.en || i18n.ru || Object.values(i18n)[0] || '';
}

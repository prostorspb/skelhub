/**
 * useTranslation hook
 *
 * Access translations based on current UI language.
 * Falls back to English for unsupported languages.
 */

import { useUIStore } from '../stores/uiStore';
import { translations } from '../locales';

export function useTranslation() {
  const language = useUIStore((s) => s.language);
  // Fallback to English for languages without full translations
  return translations[language as 'ru' | 'en'] || translations.en;
}

/**
 * Internationalization Constants
 *
 * Supported languages for the application.
 * EN is always required as the fallback language.
 */

export const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English', flag: '🇬🇧', required: true },
  { code: 'ru', name: 'Русский', flag: '🇷🇺', required: false },
  { code: 'de', name: 'Deutsch', flag: '🇩🇪', required: false },
  { code: 'fr', name: 'Français', flag: '🇫🇷', required: false },
  { code: 'es', name: 'Español', flag: '🇪🇸', required: false },
  { code: 'zh', name: '中文', flag: '🇨🇳', required: false },
  { code: 'ja', name: '日本語', flag: '🇯🇵', required: false },
] as const;

/** Language code type derived from SUPPORTED_LANGUAGES */
export type LanguageCode = typeof SUPPORTED_LANGUAGES[number]['code'];

/** Get all language codes */
export const LANGUAGE_CODES = SUPPORTED_LANGUAGES.map(l => l.code);

/** Get required languages (for validation) */
export const REQUIRED_LANGUAGES = SUPPORTED_LANGUAGES
  .filter(l => l.required)
  .map(l => l.code);

/** Get language info by code */
export function getLanguageInfo(code: string) {
  return SUPPORTED_LANGUAGES.find(l => l.code === code);
}

/** Check if language is supported */
export function isLanguageSupported(code: string): code is LanguageCode {
  return LANGUAGE_CODES.includes(code as LanguageCode);
}

/**
 * I18nTextInput Component
 *
 * A unified input for entering localized text in multiple languages.
 * Shows tabs for each supported language.
 *
 * Usage:
 * <I18nTextInput
 *   value={formData.nameI18n}
 *   onChange={(i18n) => setFormData({ ...formData, nameI18n: i18n })}
 *   label="Name"
 *   required={['en']}
 * />
 */

import { useState } from 'react';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '../../constants/i18n';
import type { I18nText } from '../../types/materials';

interface I18nTextInputProps {
  /** Current i18n value */
  value: I18nText;
  /** Callback when any language changes */
  onChange: (value: I18nText) => void;
  /** Label for the input group */
  label: string;
  /** Which languages are required (default: ['en']) */
  required?: LanguageCode[];
  /** Use textarea instead of input */
  multiline?: boolean;
  /** Placeholder text */
  placeholder?: string;
  /** Additional className for container */
  className?: string;
  /** Disable all inputs */
  disabled?: boolean;
}

export function I18nTextInput({
  value,
  onChange,
  label,
  required = ['en'],
  multiline = false,
  placeholder,
  className = '',
  disabled = false,
}: I18nTextInputProps) {
  const [activeTab, setActiveTab] = useState<LanguageCode>('en');

  const handleChange = (lang: LanguageCode, text: string) => {
    onChange({
      ...value,
      [lang]: text || undefined,
    });
  };

  const isRequired = (lang: LanguageCode) => required.includes(lang);
  const hasValue = (lang: LanguageCode) => Boolean(value[lang]);

  return (
    <div className={className}>
      {/* Label */}
      <label className="block text-sm font-medium text-slate-700 mb-1">
        {label}
        {required.length > 0 && <span className="text-red-500 ml-1">*</span>}
      </label>

      {/* Language tabs */}
      <div className="flex flex-wrap gap-1 mb-2">
        {SUPPORTED_LANGUAGES.map(({ code, flag, name }) => (
          <button
            key={code}
            type="button"
            onClick={() => setActiveTab(code)}
            className={`
              px-2 py-1 text-xs rounded-md flex items-center gap-1 transition-colors
              ${activeTab === code
                ? 'bg-blue-100 text-blue-700 ring-1 ring-blue-300'
                : hasValue(code)
                  ? 'bg-green-50 text-green-700 hover:bg-green-100'
                  : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
              }
              ${isRequired(code) && !hasValue(code) ? 'ring-1 ring-red-300' : ''}
            `}
            title={`${name}${isRequired(code) ? ' (required)' : ''}`}
          >
            <span>{flag}</span>
            <span className="uppercase">{code}</span>
            {hasValue(code) && <span className="text-green-500">✓</span>}
          </button>
        ))}
      </div>

      {/* Input for active language */}
      <div className="relative">
        {multiline ? (
          <textarea
            value={value[activeTab] || ''}
            onChange={(e) => handleChange(activeTab, e.target.value)}
            placeholder={placeholder || `Enter ${label.toLowerCase()} in ${SUPPORTED_LANGUAGES.find(l => l.code === activeTab)?.name}`}
            disabled={disabled}
            rows={3}
            className={`
              w-full px-3 py-2 border rounded-md text-sm
              ${isRequired(activeTab) && !hasValue(activeTab)
                ? 'border-red-300 focus:ring-red-500'
                : 'border-slate-300 focus:ring-blue-500'
              }
              focus:outline-none focus:ring-2 focus:border-transparent
              disabled:bg-slate-100 disabled:text-slate-500
            `}
          />
        ) : (
          <input
            type="text"
            value={value[activeTab] || ''}
            onChange={(e) => handleChange(activeTab, e.target.value)}
            placeholder={placeholder || `Enter ${label.toLowerCase()} in ${SUPPORTED_LANGUAGES.find(l => l.code === activeTab)?.name}`}
            disabled={disabled}
            className={`
              w-full px-3 py-2 border rounded-md text-sm
              ${isRequired(activeTab) && !hasValue(activeTab)
                ? 'border-red-300 focus:ring-red-500'
                : 'border-slate-300 focus:ring-blue-500'
              }
              focus:outline-none focus:ring-2 focus:border-transparent
              disabled:bg-slate-100 disabled:text-slate-500
            `}
          />
        )}

        {/* Language indicator */}
        <div className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
          {SUPPORTED_LANGUAGES.find(l => l.code === activeTab)?.flag}
        </div>
      </div>

      {/* Helper text */}
      <div className="flex justify-between mt-1 text-xs text-slate-500">
        <span>
          {isRequired(activeTab) ? 'Required' : 'Optional'}
        </span>
        <span>
          {SUPPORTED_LANGUAGES.filter(l => hasValue(l.code)).length}/{SUPPORTED_LANGUAGES.length} languages
        </span>
      </div>
    </div>
  );
}

export default I18nTextInput;

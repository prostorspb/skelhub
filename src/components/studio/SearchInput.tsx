/**
 * SearchInput
 *
 * Large input field to search for a connector by number.
 * Supports max 3 digits with large font size.
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { Search } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';

interface SearchInputProps {
  maxConnector: number;
  onSearch: (connectorIndex: number) => void;
}

export function SearchInput({ maxConnector, onSearch }: SearchInputProps) {
  const language = useUIStore((s) => s.language);
  const [value, setValue] = useState('');
  const [error, setError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Handle input change - max 3 digits
  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value.replace(/\D/g, '').slice(0, 3); // Only digits, max 3
    setValue(newValue);
    setError(false);
  }, []);

  // Handle search submit
  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(value, 10);

    if (isNaN(num) || num < 1 || num > maxConnector) {
      setError(true);
      return;
    }

    onSearch(num);
  }, [value, maxConnector, onSearch]);

  // Keyboard shortcut: focus on / key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== inputRef.current) {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <form onSubmit={handleSubmit} className="relative">
      <div
        className={`
          flex items-center gap-4 bg-white/95 backdrop-blur-xl rounded-2xl shadow-xl
          border-2 px-6 py-4 transition-colors
          ${error ? 'border-red-400 bg-red-50' : 'border-slate-200'}
        `}
      >
        <Search size={28} className={error ? 'text-red-400' : 'text-slate-400'} />
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          value={value}
          onChange={handleChange}
          placeholder="###"
          maxLength={3}
          className={`
            bg-transparent outline-none text-4xl font-black w-24 text-center
            ${error ? 'text-red-600 placeholder-red-300' : 'text-slate-700 placeholder-slate-300'}
          `}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        />
        <button
          type="submit"
          className={`
            px-5 py-2 rounded-xl text-sm font-black uppercase transition-colors
            ${error
              ? 'bg-red-500 text-white'
              : 'bg-blue-600 text-white hover:bg-blue-700'
            }
          `}
        >
          {language === 'ru' ? 'Найти' : 'Find'}
        </button>
      </div>

      {/* Hint */}
      <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-xs text-slate-400 whitespace-nowrap">
        {language === 'ru' ? 'Нажмите / для поиска' : 'Press / to search'}
      </div>
    </form>
  );
}

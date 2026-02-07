/**
 * Profile Search
 *
 * Search input for finding profiles.
 */

import { useState, useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { useMaterialsStore } from '../../stores/materialsStore';
import { useUIStore } from '../../stores/uiStore';

export function ProfileSearch() {
  const t = useUIStore((s) => s.t);
  const T = t();

  const searchQuery = useMaterialsStore((s) => s.searchQuery);
  const searchProfiles = useMaterialsStore((s) => s.searchProfiles);
  const searchLoading = useMaterialsStore((s) => s.searchLoading);

  const [localQuery, setLocalQuery] = useState(searchQuery);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  // Sync local query with store
  useEffect(() => {
    setLocalQuery(searchQuery);
  }, [searchQuery]);

  // Debounced search
  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      searchProfiles(localQuery);
    }, 300);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [localQuery, searchProfiles]);

  const handleClear = () => {
    setLocalQuery('');
    searchProfiles('');
  };

  return (
    <div className="relative">
      <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
        <Search size={18} className="text-slate-400" />
      </div>

      <input
        type="text"
        value={localQuery}
        onChange={(e) => setLocalQuery(e.target.value)}
        placeholder={T.materials?.searchPlaceholder || 'Search profiles...'}
        className="w-full pl-10 pr-10 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
      />

      {/* Loading indicator or clear button */}
      <div className="absolute inset-y-0 right-0 flex items-center pr-3">
        {searchLoading ? (
          <div className="w-4 h-4 border-2 border-slate-300 border-t-blue-500 rounded-full animate-spin" />
        ) : localQuery ? (
          <button
            onClick={handleClear}
            className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X size={16} />
          </button>
        ) : null}
      </div>
    </div>
  );
}

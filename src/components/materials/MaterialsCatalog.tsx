/**
 * Materials Catalog
 *
 * Main component for browsing the materials catalog.
 * Provides profile selection with filtering, search, and details.
 */

import { useEffect, useState } from 'react';
import { Package, Star, Clock, Plus, Loader2 } from 'lucide-react';
import { useMaterialsStore, useFilteredProfiles, useFavoriteProfiles, useRecentProfiles } from '../../stores/materialsStore';
import { useUIStore } from '../../stores/uiStore';
import { ProfileGrid } from './ProfileGrid';
import { ProfileDetails } from './ProfileDetails';
import { ProfileFilters } from './ProfileFilters';
import { ProfileSearch } from './ProfileSearch';
import { DomainTabs } from './DomainTabs';

type TabType = 'all' | 'favorites' | 'recent' | 'custom';

export function MaterialsCatalog() {
  const t = useUIStore((s) => s.t);
  const T = t();

  const loadCatalog = useMaterialsStore((s) => s.loadCatalog);
  const catalogLoading = useMaterialsStore((s) => s.catalogLoading);
  const catalogLoaded = useMaterialsStore((s) => s.catalogLoaded);
  const catalogError = useMaterialsStore((s) => s.catalogError);
  const customProfiles = useMaterialsStore((s) => s.customProfiles);
  const selectedProfileId = useMaterialsStore((s) => s.selectedProfileId);

  const filteredProfiles = useFilteredProfiles();
  const favoriteProfiles = useFavoriteProfiles();
  const recentProfiles = useRecentProfiles();

  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [showFilters, setShowFilters] = useState(false);

  // Load catalog on mount
  useEffect(() => {
    if (!catalogLoaded && !catalogLoading) {
      loadCatalog();
    }
  }, [catalogLoaded, catalogLoading, loadCatalog]);

  // Get profiles based on active tab
  const getDisplayProfiles = () => {
    switch (activeTab) {
      case 'favorites':
        return favoriteProfiles;
      case 'recent':
        return recentProfiles;
      case 'custom':
        // Convert custom profiles to Profile format for display
        return customProfiles.map((cp) => ({
          id: cp.id,
          code: cp.code,
          nameI18n: cp.nameI18n,
          shape: cp.shape,
          form: cp.form,
          outerDiameter: cp.outerDiameter,
          innerDiameter: cp.innerDiameter,
          wallThickness: cp.wallThickness,
          width: cp.width,
          height: cp.height,
          sides: cp.sides,
          customPath: cp.customPath,
          unitSystem: 'metric' as const,
          tags: [],
          version: 1,
          isStandard: false,
          isActive: true,
          sortOrder: 0,
          createdAt: cp.createdAt,
          updatedAt: cp.updatedAt,
        }));
      default:
        return filteredProfiles;
    }
  };

  const displayProfiles = getDisplayProfiles();

  if (catalogLoading && !catalogLoaded) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
          <p className="text-sm text-slate-500">
            {T.materials?.loading || 'Loading catalog...'}
          </p>
        </div>
      </div>
    );
  }

  if (catalogError) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-red-500 mb-2">{catalogError}</p>
          <button
            onClick={() => loadCatalog()}
            className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
          >
            {T.common?.retry || 'Retry'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex-shrink-0 p-4 border-b border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-800">
            {T.materials?.catalog || 'Materials Catalog'}
          </h2>
        </div>

        {/* Search */}
        <ProfileSearch />

        {/* Tabs */}
        <div className="flex gap-1 mt-4">
          <TabButton
            active={activeTab === 'all'}
            onClick={() => setActiveTab('all')}
            icon={<Package size={16} />}
            label={T.materials?.allProfiles || 'All'}
            count={filteredProfiles.length}
          />
          <TabButton
            active={activeTab === 'favorites'}
            onClick={() => setActiveTab('favorites')}
            icon={<Star size={16} />}
            label={T.materials?.favorites || 'Favorites'}
            count={favoriteProfiles.length}
          />
          <TabButton
            active={activeTab === 'recent'}
            onClick={() => setActiveTab('recent')}
            icon={<Clock size={16} />}
            label={T.materials?.recent || 'Recent'}
            count={recentProfiles.length}
          />
          <TabButton
            active={activeTab === 'custom'}
            onClick={() => setActiveTab('custom')}
            icon={<Plus size={16} />}
            label={T.materials?.custom || 'Custom'}
            count={customProfiles.length}
          />
        </div>
      </div>

      {/* Domain tabs (only on All tab) */}
      {activeTab === 'all' && (
        <div className="flex-shrink-0 px-4 py-2 border-b border-slate-100">
          <DomainTabs />
        </div>
      )}

      {/* Filters toggle */}
      {activeTab === 'all' && (
        <div className="flex-shrink-0 px-4 py-2 border-b border-slate-100">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="text-sm text-slate-500 hover:text-slate-700"
          >
            {showFilters
              ? (T.materials?.hideFilters || 'Hide filters')
              : (T.materials?.showFilters || 'Show filters')}
          </button>
          {showFilters && (
            <div className="mt-3">
              <ProfileFilters />
            </div>
          )}
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 overflow-hidden flex">
        {/* Profile grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {displayProfiles.length > 0 ? (
            <ProfileGrid profiles={displayProfiles} />
          ) : (
            <div className="flex items-center justify-center h-full text-slate-400">
              <p>
                {activeTab === 'favorites'
                  ? (T.materials?.noFavorites || 'No favorites yet')
                  : activeTab === 'recent'
                    ? (T.materials?.noRecent || 'No recent profiles')
                    : activeTab === 'custom'
                      ? (T.materials?.noCustom || 'No custom profiles')
                      : (T.materials?.noResults || 'No profiles found')}
              </p>
            </div>
          )}
        </div>

        {/* Details panel */}
        {selectedProfileId && (
          <div className="w-80 flex-shrink-0 border-l border-slate-200 overflow-y-auto">
            <ProfileDetails />
          </div>
        )}
      </div>
    </div>
  );
}

// Tab button component
interface TabButtonProps {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  count?: number;
}

function TabButton({ active, onClick, icon, label, count }: TabButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`
        flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors
        ${active
          ? 'bg-blue-100 text-blue-700'
          : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
        }
      `}
    >
      {icon}
      <span>{label}</span>
      {count !== undefined && count > 0 && (
        <span className={`
          ml-1 px-1.5 py-0.5 text-xs rounded-full
          ${active ? 'bg-blue-200 text-blue-800' : 'bg-slate-200 text-slate-600'}
        `}>
          {count}
        </span>
      )}
    </button>
  );
}

/**
 * Rods Panel
 *
 * Profile catalog with:
 * - Search (now using materials catalog)
 * - Popular profiles
 * - Favorites
 * - Categories (wood, plastic, metal, carbon, custom)
 * - Custom profile creation
 * - Cut list (BOM)
 */

import { useState, useMemo, useEffect } from 'react';
import {
  Loader2,
  Download,
  Search,
  Plus,
  Star,
  Wand2,
  X,
} from 'lucide-react';
import { useProjectStore } from '../../stores/projectStore';
import { useUIStore } from '../../stores/uiStore';
import { useProfileAdapter } from '../../hooks';
import { generateBOMLocal, downloadBOMAsCSV } from '../../services/localBomService';
import {
  searchProfiles as searchProfilesUtil,
  findClosestProfile,
} from '../../services/profileUtils';
import { ProfileCard } from './ProfileCard';
import { CategorySection } from './CategorySection';
import { CustomProfileForm } from './CustomProfileForm';
import { formatLength, formatDiameter } from '../../utils/units';
import type { BOMResponse, ProfileCategory } from '../../types';

export function RodsPanel() {
  const t = useUIStore((s) => s.t);
  const T = t();
  const language = useUIStore((s) => s.language);
  const unitSystem = useUIStore((s) => s.unitSystem);

  // Project Store
  const edges = useProjectStore((s) => s.edges);
  const nodes = useProjectStore((s) => s.nodes);
  const updateEdge = useProjectStore((s) => s.updateEdge);
  const deleteCustomProfile = useProjectStore((s) => s.deleteCustomProfile);
  const calculateSuggestedDiameter = useProjectStore((s) => s.calculateSuggestedDiameter);

  // UI Store
  const selection = useUIStore((s) => s.selection);
  const activeProfileId = useUIStore((s) => s.activeProfileId);
  const isCustomProfileFormOpen = useUIStore((s) => s.isCustomProfileFormOpen);
  const openCustomProfileForm = useUIStore((s) => s.openCustomProfileForm);
  const closeCustomProfileForm = useUIStore((s) => s.closeCustomProfileForm);

  // Materials Adapter (new catalog)
  const {
    allProfiles,
    popularProfiles,
    favoriteProfiles: favorites,
    groupedProfiles,
    favoriteProfileIds,
    toggleFavorite,
    setActiveProfileId,
  } = useProfileAdapter();

  const [searchQuery, setSearchQuery] = useState('');
  const [bom, setBOM] = useState<BOMResponse | null>(null);
  const [isLoadingBOM, setIsLoadingBOM] = useState(false);

  const hasEdges = Object.keys(edges).length > 0;

  const profileList = useMemo(() => Object.values(allProfiles), [allProfiles]);

  // Set first profile as active if none selected
  useEffect(() => {
    if (!activeProfileId && profileList.length > 0) {
      setActiveProfileId(profileList[0].id);
    }
  }, [activeProfileId, profileList, setActiveProfileId]);

  // Get selected edge
  const selectedEdge = selection?.type === 'edge' ? edges[selection.id] : null;
  const selectedEdgeProfile = selectedEdge ? allProfiles[selectedEdge.profileId] : null;

  // Filter profiles by search
  const filteredProfiles = useMemo(() => {
    if (!searchQuery.trim()) return null;
    return searchProfilesUtil(profileList, searchQuery, language);
  }, [profileList, searchQuery, language]);

  // Calculate edge length
  const getEdgeLength = (edgeId: string): number => {
    const edge = edges[edgeId];
    if (!edge) return 0;
    const fromNode = nodes[edge.fromNode];
    const toNode = nodes[edge.toNode];
    if (!fromNode || !toNode) return 0;
    const dx = toNode.position[0] - fromNode.position[0];
    const dy = toNode.position[1] - fromNode.position[1];
    const dz = toNode.position[2] - fromNode.position[2];
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  };

  // Handle profile selection
  const handleProfileSelect = (profileId: string) => {
    setActiveProfileId(profileId);

    // If an edge is selected, update its profile
    if (selectedEdge) {
      updateEdge(selectedEdge.id, { profileId });
    }
  };

  // Handle auto-size
  const handleAutoSize = () => {
    const suggestedDiameter = calculateSuggestedDiameter();
    const closest = findClosestProfile(profileList, suggestedDiameter);
    if (closest) {
      handleProfileSelect(closest.id);
    }
  };

  // Generate BOM locally from project data
  const handleGenerateBOM = () => {
    if (!hasEdges) return;

    setIsLoadingBOM(true);
    try {
      const result = generateBOMLocal(nodes, edges, allProfiles);
      setBOM(result);
    } catch (error) {
      console.error('Failed to generate BOM:', error);
    } finally {
      setIsLoadingBOM(false);
    }
  };

  // Download CSV
  const handleDownloadCSV = () => {
    if (!bom) return;
    downloadBOMAsCSV(bom, `cut_list_${Date.now()}.csv`, unitSystem);
  };

  // Category order
  const categoryOrder: ProfileCategory[] = ['wood', 'plastic', 'metal', 'carbon', 'custom', 'other'];

  const isRu = language === 'ru';

  return (
    <div className="space-y-4">
      {/* Selected Edge Info */}
      {selectedEdge && (
        <div className="p-3 bg-slate-800/50 rounded-lg border border-primary-500/30">
          <div className="text-xs font-bold uppercase text-primary-400 mb-2">
            {isRu ? 'Выбранное ребро' : 'Selected Edge'}
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">{isRu ? 'Профиль:' : 'Profile:'}</span>
              <span className="text-slate-200">{selectedEdgeProfile?.name || 'Unknown'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">{isRu ? 'Длина:' : 'Length:'}</span>
              <span className="text-slate-200">{formatLength(getEdgeLength(selectedEdge.id), unitSystem)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">{isRu ? 'Диаметр:' : 'Diameter:'}</span>
              <span className="text-slate-200">{formatDiameter(selectedEdgeProfile?.outer_diameter || 0, unitSystem)}</span>
            </div>
          </div>
          <div className="text-[10px] text-slate-500 mt-2">
            {isRu ? 'Кликните на профиль ниже чтобы изменить' : 'Click a profile below to change'}
          </div>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={isRu ? 'Поиск профилей...' : 'Search profiles...'}
          className="w-full pl-8 pr-8 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-primary-500"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Auto-Size Button */}
      {Object.keys(nodes).length >= 2 && (
        <button
          onClick={handleAutoSize}
          className="w-full flex items-center justify-center gap-2 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-xs text-slate-300 transition-colors"
        >
          <Wand2 size={14} />
          {isRu ? 'Авто-подбор диаметра' : 'Auto-size diameter'}
        </button>
      )}

      {/* Search Results */}
      {filteredProfiles && (
        <div>
          <div className="text-xs font-bold uppercase text-slate-500 mb-2">
            {isRu ? 'Результаты поиска' : 'Search Results'} ({filteredProfiles.length})
          </div>
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {filteredProfiles.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">
                {isRu ? 'Ничего не найдено' : 'No results found'}
              </div>
            ) : (
              filteredProfiles.map((profile) => (
                <ProfileCard
                  key={profile.id}
                  profile={profile}
                  isActive={activeProfileId === profile.id}
                  isSelectedEdgeProfile={selectedEdge?.profileId === profile.id}
                  isFavorite={favoriteProfileIds.includes(profile.id)}
                  onClick={() => handleProfileSelect(profile.id)}
                  onToggleFavorite={() => toggleFavorite(profile.id)}
                />
              ))
            )}
          </div>
        </div>
      )}

      {/* Profile Catalog (when not searching) */}
      {!filteredProfiles && (
        <>
          {/* Popular Section */}
          {popularProfiles.length > 0 && (
            <div>
              <div className="text-xs font-bold uppercase text-slate-500 mb-2 flex items-center gap-1">
                <Star size={12} className="text-yellow-500" />
                {isRu ? 'Популярные' : 'Popular'}
              </div>
              <div className="space-y-1">
                {popularProfiles.map((profile) => (
                  <ProfileCard
                    key={profile.id}
                    profile={profile}
                    isActive={activeProfileId === profile.id}
                    isSelectedEdgeProfile={selectedEdge?.profileId === profile.id}
                    isFavorite={favoriteProfileIds.includes(profile.id)}
                    onClick={() => handleProfileSelect(profile.id)}
                    onToggleFavorite={() => toggleFavorite(profile.id)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Favorites Section */}
          {favorites.length > 0 && (
            <div>
              <div className="text-xs font-bold uppercase text-slate-500 mb-2 flex items-center gap-1">
                <Star size={12} className="text-yellow-400" fill="currentColor" />
                {isRu ? 'Избранное' : 'Favorites'}
              </div>
              <div className="space-y-1">
                {favorites.map((profile) => (
                  <ProfileCard
                    key={profile.id}
                    profile={profile}
                    isActive={activeProfileId === profile.id}
                    isSelectedEdgeProfile={selectedEdge?.profileId === profile.id}
                    isFavorite={true}
                    onClick={() => handleProfileSelect(profile.id)}
                    onToggleFavorite={() => toggleFavorite(profile.id)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Categories */}
          <div>
            <div className="text-xs font-bold uppercase text-slate-500 mb-2">
              {isRu ? 'Каталог' : 'Catalog'}
            </div>
            <div className="max-h-64 overflow-y-auto">
              {categoryOrder.map((category) => {
                const categoryProfiles = groupedProfiles.get(category);
                if (!categoryProfiles || categoryProfiles.length === 0) return null;

                return (
                  <CategorySection
                    key={category}
                    category={category}
                    profiles={categoryProfiles}
                    activeProfileId={activeProfileId}
                    selectedEdgeProfileId={selectedEdge?.profileId}
                    favoriteIds={favoriteProfileIds}
                    defaultExpanded={category === 'custom'}
                    onProfileSelect={handleProfileSelect}
                    onToggleFavorite={toggleFavorite}
                    onDeleteProfile={category === 'custom' ? deleteCustomProfile : undefined}
                  />
                );
              })}
            </div>
          </div>

          {/* Add Custom Profile Button */}
          {!isCustomProfileFormOpen && (
            <button
              onClick={openCustomProfileForm}
              className="w-full flex items-center justify-center gap-2 py-2 bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/30 rounded-lg text-xs text-purple-300 transition-colors"
            >
              <Plus size={14} />
              {isRu ? 'Добавить свой профиль' : 'Add Custom Profile'}
            </button>
          )}

          {/* Custom Profile Form */}
          {isCustomProfileFormOpen && (
            <CustomProfileForm
              onClose={closeCustomProfileForm}
              onCreated={(id) => handleProfileSelect(id)}
            />
          )}
        </>
      )}

      {/* Cut List */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="text-xs font-bold uppercase text-slate-500">
            {T.rods.cutList}
          </div>
          <button
            onClick={handleGenerateBOM}
            disabled={!hasEdges || isLoadingBOM}
            className="text-[10px] font-bold text-primary-400 hover:text-primary-300 disabled:opacity-50"
          >
            {isLoadingBOM ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              isRu ? 'ОБНОВИТЬ' : 'REFRESH'
            )}
          </button>
        </div>

        {!bom ? (
          <div className="text-xs text-slate-500 py-4 text-center">
            {hasEdges
              ? (isRu ? 'Нажмите ОБНОВИТЬ для списка деталей' : 'Click REFRESH to generate cut list')
              : (isRu ? 'Добавьте рёбра для списка деталей' : 'Add edges to generate cut list')}
          </div>
        ) : (
          <>
            {/* BOM Table */}
            <div className="bg-slate-800 rounded-lg overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-700 text-slate-400">
                    <th className="text-left px-3 py-2 font-bold uppercase">
                      {T.rods.profile}
                    </th>
                    <th className="text-right px-3 py-2 font-bold uppercase">
                      {T.rods.length}
                    </th>
                    <th className="text-right px-3 py-2 font-bold uppercase">
                      {T.rods.quantity}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {bom.rodCuts.map((cut, index) => (
                    <tr key={index} className="border-t border-slate-700">
                      <td className="px-3 py-2 text-slate-300">
                        {cut.profileName}
                      </td>
                      <td className="px-3 py-2 text-right text-slate-300">
                        {formatLength(cut.cutLength, unitSystem)}
                      </td>
                      <td className="px-3 py-2 text-right text-slate-300">
                        {cut.quantity}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-600 bg-slate-700/50">
                    <td className="px-3 py-2 font-bold text-slate-300">
                      {T.rods.total}
                    </td>
                    <td colSpan={2} className="px-3 py-2 text-right font-bold text-slate-300">
                      {bom.summary.totalCuts} {isRu ? 'резов' : 'cuts'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Download CSV */}
            <button
              onClick={handleDownloadCSV}
              className="btn btn-secondary w-full mt-2 flex items-center justify-center gap-2"
            >
              <Download size={14} />
              {T.rods.downloadCSV}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

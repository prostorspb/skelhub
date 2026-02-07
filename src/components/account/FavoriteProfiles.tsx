/**
 * Favorite Profiles
 *
 * Grid of user's favorite rod profiles.
 */

import { Star, Loader2 } from 'lucide-react';
import { useFavorites } from '../../stores/authStore';
import { useProjectStore } from '../../stores/projectStore';
import { useUIStore } from '../../stores/uiStore';

export function FavoriteProfiles() {
  const { favoriteProfileIds, toggleFavorite, isLoading } = useFavorites();
  const profiles = useProjectStore((s) => s.profiles);
  const setActiveProfileId = useUIStore((s) => s.setActiveProfileId);

  const t = useUIStore((s) => s.t);
  const T = t();
  const language = useUIStore((s) => s.language);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 size={24} className="animate-spin text-slate-400" />
      </div>
    );
  }

  // Get favorite profiles
  const favoriteProfiles = favoriteProfileIds
    .map((id) => profiles[id])
    .filter(Boolean);

  if (favoriteProfiles.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Star size={48} className="text-slate-300 mb-4" />
        <p className="text-slate-500 mb-2">
          {T.account?.noFavorites || 'No favorite profiles'}
        </p>
        <p className="text-sm text-slate-400">
          {T.account?.addFavorites || 'Click the star icon on a rod profile to add it here'}
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {favoriteProfiles.map((profile) => {
        const name = language === 'ru' && profile.name_ru
          ? profile.name_ru
          : profile.name;

        return (
          <div
            key={profile.id}
            className="group relative p-4 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 transition-all cursor-pointer"
            onClick={() => setActiveProfileId(profile.id)}
          >
            {/* Color indicator */}
            <div
              className="w-8 h-8 rounded-full mb-3 border-2 border-white shadow-sm"
              style={{ backgroundColor: profile.color }}
            />

            {/* Info */}
            <h4 className="font-medium text-slate-900 text-sm leading-tight">
              {name}
            </h4>
            <p className="text-xs text-slate-400 mt-1">
              {profile.outer_diameter}mm • {profile.shape}
            </p>

            {/* Remove from favorites */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleFavorite(profile.id);
              }}
              className="absolute top-2 right-2 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-amber-100 transition-all"
              title={T.account?.removeFavorite || 'Remove from favorites'}
            >
              <Star size={16} className="text-amber-500 fill-amber-500" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

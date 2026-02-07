/**
 * Profile Card
 *
 * Card component for displaying a single profile in the grid.
 */

import { Star, Circle, Square, Hexagon } from 'lucide-react';
import { useMaterialsStore } from '../../stores/materialsStore';
import type { Profile } from '../../types/materials';

interface ProfileCardProps {
  profile: Profile;
}

export function ProfileCard({ profile }: ProfileCardProps) {
  const selectProfile = useMaterialsStore((s) => s.selectProfile);
  const selectedProfileId = useMaterialsStore((s) => s.selectedProfileId);
  const favoriteProfileIds = useMaterialsStore((s) => s.favoriteProfileIds);
  const toggleFavorite = useMaterialsStore((s) => s.toggleFavorite);
  const getLocalizedName = useMaterialsStore((s) => s.getLocalizedName);

  const isSelected = selectedProfileId === profile.id;
  const isFavorite = favoriteProfileIds.includes(profile.id);

  const name = getLocalizedName(profile);

  // Get shape icon
  const ShapeIcon = () => {
    switch (profile.shape) {
      case 'round':
        return <Circle size={24} className="text-slate-400" />;
      case 'square':
      case 'rectangular':
        return <Square size={24} className="text-slate-400" />;
      case 'polygon':
        return <Hexagon size={24} className="text-slate-400" />;
      default:
        return <Circle size={24} className="text-slate-400" />;
    }
  };

  // Format dimensions
  const getDimensions = () => {
    if (profile.outerDiameter) {
      if (profile.form === 'tube' && profile.wallThickness) {
        return `${profile.outerDiameter}×${profile.wallThickness}mm`;
      }
      return `${profile.outerDiameter}mm`;
    }
    if (profile.width && profile.height) {
      return `${profile.width}×${profile.height}mm`;
    }
    return '';
  };

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFavorite(profile.id);
  };

  return (
    <div
      onClick={() => selectProfile(profile.id)}
      className={`
        relative p-3 rounded-xl border cursor-pointer transition-all
        ${isSelected
          ? 'border-blue-500 bg-blue-50 shadow-md'
          : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm'
        }
      `}
    >
      {/* Favorite button */}
      <button
        onClick={handleFavoriteClick}
        className={`
          absolute top-2 right-2 p-1 rounded-full transition-colors
          ${isFavorite
            ? 'text-yellow-500 hover:text-yellow-600'
            : 'text-slate-300 hover:text-slate-400'
          }
        `}
      >
        <Star size={16} fill={isFavorite ? 'currentColor' : 'none'} />
      </button>

      {/* Shape icon */}
      <div className="flex justify-center mb-2">
        <div className={`
          w-12 h-12 rounded-full flex items-center justify-center
          ${profile.form === 'tube' ? 'bg-blue-50' : 'bg-slate-50'}
        `}>
          <ShapeIcon />
        </div>
      </div>

      {/* Name */}
      <h3 className="text-sm font-medium text-slate-800 text-center truncate mb-1">
        {name}
      </h3>

      {/* Dimensions */}
      <p className="text-xs text-slate-500 text-center">
        {getDimensions()}
      </p>

      {/* Form badge */}
      <div className="flex justify-center mt-2">
        <span className={`
          px-2 py-0.5 text-xs rounded-full
          ${profile.form === 'tube'
            ? 'bg-blue-100 text-blue-700'
            : 'bg-slate-100 text-slate-600'
          }
        `}>
          {profile.form}
        </span>
      </div>

      {/* Tags */}
      {profile.tags && profile.tags.length > 0 && (
        <div className="flex flex-wrap justify-center gap-1 mt-2">
          {profile.tags.slice(0, 2).map((tag) => (
            <span
              key={tag}
              className="px-1.5 py-0.5 text-xs bg-slate-100 text-slate-500 rounded"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

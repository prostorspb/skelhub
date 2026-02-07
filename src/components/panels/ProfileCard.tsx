/**
 * Profile Card Component
 *
 * Displays a rod profile with:
 * - Shape icon
 * - Name (localized)
 * - Diameter badge
 * - Favorite star toggle
 * - Custom badge
 */

import { Circle, Square, Hexagon, Star, Check, Trash2 } from 'lucide-react';
import type { RodProfile } from '../../types';
import { useUIStore } from '../../stores/uiStore';
import { isCustomProfile } from '../../services/profileUtils';
import { formatDiameter, formatWallThickness } from '../../utils/units';

interface ProfileCardProps {
  profile: RodProfile;
  isActive?: boolean;
  isSelectedEdgeProfile?: boolean;
  isFavorite?: boolean;
  showDelete?: boolean;
  onClick?: () => void;
  onToggleFavorite?: () => void;
  onDelete?: () => void;
}

export function ProfileCard({
  profile,
  isActive = false,
  isSelectedEdgeProfile = false,
  isFavorite = false,
  showDelete = false,
  onClick,
  onToggleFavorite,
  onDelete,
}: ProfileCardProps) {
  const language = useUIStore((s) => s.language);
  const unitSystem = useUIStore((s) => s.unitSystem);
  const isCustom = isCustomProfile(profile);

  // Get localized name
  const displayName = language === 'ru' && profile.name_ru
    ? profile.name_ru
    : profile.name;

  // Profile shape icon
  const ShapeIcon = () => {
    const size = 16;
    const color = profile.color || '#888';

    switch (profile.shape) {
      case 'round':
        return <Circle size={size} style={{ color }} />;
      case 'square':
        return <Square size={size} style={{ color }} />;
      case 'polygon':
        return <Hexagon size={size} style={{ color }} />;
      default:
        return <Circle size={size} style={{ color }} />;
    }
  };

  return (
    <div
      onClick={onClick}
      className={`
        flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-all
        ${isActive
          ? 'bg-primary-600/20 border border-primary-500/50'
          : 'bg-slate-800 hover:bg-slate-700 border border-transparent'
        }
      `}
    >
      {/* Shape Icon */}
      <div className="relative">
        <ShapeIcon />
        {profile.form === 'tube' && (
          <div
            className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-slate-700"
            style={{ backgroundColor: profile.color || '#888', opacity: 0.6 }}
          />
        )}
      </div>

      {/* Profile Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-200 truncate">
            {displayName}
          </span>
          {isCustom && (
            <span className="text-[9px] px-1.5 py-0.5 bg-purple-600/30 text-purple-300 rounded">
              CUSTOM
            </span>
          )}
        </div>
        <div className="text-[10px] text-slate-500">
          ⌀{formatDiameter(profile.outer_diameter, unitSystem)} · {profile.form === 'tube' ? (language === 'ru' ? 'труба' : 'tube') : (language === 'ru' ? 'сплошной' : 'solid')}
          {profile.wall_thickness && ` · ${language === 'ru' ? 'стенка' : 'wall'} ${formatWallThickness(profile.wall_thickness, unitSystem)}`}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1">
        {/* Currently selected on edge indicator */}
        {isSelectedEdgeProfile && (
          <Check size={14} className="text-green-500" />
        )}

        {/* Favorite toggle */}
        {onToggleFavorite && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite();
            }}
            className={`
              p-1 rounded hover:bg-slate-600 transition-colors
              ${isFavorite ? 'text-yellow-400' : 'text-slate-500 hover:text-yellow-400'}
            `}
            title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            <Star size={14} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
        )}

        {/* Delete button (for custom profiles) */}
        {showDelete && onDelete && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="p-1 rounded hover:bg-red-600/20 text-slate-500 hover:text-red-400 transition-colors"
            title="Delete custom profile"
          >
            <Trash2 size={14} />
          </button>
        )}

        {/* Connection type */}
        <div className="text-[10px] text-slate-500 ml-1">
          {profile.default_connection_type}
        </div>
      </div>
    </div>
  );
}

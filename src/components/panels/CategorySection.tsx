/**
 * Category Section Component
 *
 * Collapsible section for profile category.
 */

import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { RodProfile, ProfileCategory } from '../../types';
import { ProfileCard } from './ProfileCard';
import { getCategoryName } from '../../services/profileUtils';
import { useUIStore } from '../../stores/uiStore';

interface CategorySectionProps {
  category: ProfileCategory;
  profiles: RodProfile[];
  activeProfileId?: string | null;
  selectedEdgeProfileId?: string | null;
  favoriteIds: string[];
  defaultExpanded?: boolean;
  onProfileSelect: (profileId: string) => void;
  onToggleFavorite: (profileId: string) => void;
  onDeleteProfile?: (profileId: string) => void;
}

export function CategorySection({
  category,
  profiles,
  activeProfileId,
  selectedEdgeProfileId,
  favoriteIds,
  defaultExpanded = false,
  onProfileSelect,
  onToggleFavorite,
  onDeleteProfile,
}: CategorySectionProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const language = useUIStore((s) => s.language);

  const categoryName = getCategoryName(category, language);
  const isCustomCategory = category === 'custom';

  return (
    <div className="border-t border-slate-700/50 first:border-t-0">
      {/* Category Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center gap-2 py-2 px-1 text-left hover:bg-slate-800/50 transition-colors"
      >
        {isExpanded ? (
          <ChevronDown size={14} className="text-slate-500" />
        ) : (
          <ChevronRight size={14} className="text-slate-500" />
        )}
        <span className="text-xs font-bold uppercase text-slate-500">
          {categoryName}
        </span>
        <span className="text-[10px] text-slate-600">
          ({profiles.length})
        </span>
      </button>

      {/* Profile List */}
      {isExpanded && (
        <div className="space-y-1 pb-2">
          {profiles.map((profile) => (
            <ProfileCard
              key={profile.id}
              profile={profile}
              isActive={activeProfileId === profile.id}
              isSelectedEdgeProfile={selectedEdgeProfileId === profile.id}
              isFavorite={favoriteIds.includes(profile.id)}
              showDelete={isCustomCategory}
              onClick={() => onProfileSelect(profile.id)}
              onToggleFavorite={() => onToggleFavorite(profile.id)}
              onDelete={
                isCustomCategory && onDeleteProfile
                  ? () => onDeleteProfile(profile.id)
                  : undefined
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

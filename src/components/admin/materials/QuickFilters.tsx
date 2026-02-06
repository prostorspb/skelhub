/**
 * Quick Filters Component
 *
 * Filter chips for profiles and materials.
 */

import { Filter } from 'lucide-react';
import type { ProfileShape, ProfileForm } from '../../../types/materials';

export interface QuickFiltersState {
  profileShape: ProfileShape | null;
  profileForm: ProfileForm | null;
  profileActive: boolean | null;
  materialCategory: string | null;
}

export interface QuickFiltersProps {
  filters: QuickFiltersState;
  onFiltersChange: (filters: QuickFiltersState) => void;
}

export function QuickFilters({ filters, onFiltersChange }: QuickFiltersProps) {
  const shapes: ProfileShape[] = ['round', 'square', 'rectangular', 'polygon', 'c_channel', 'l_angle', 'i_beam', 't_beam'];
  const forms: ProfileForm[] = ['solid', 'tube'];
  const categories = ['wood', 'metal', 'plastic', 'composite'];

  const ChipButton = ({
    active,
    onClick,
    children,
    color = 'blue',
  }: {
    active: boolean;
    onClick: () => void;
    children: React.ReactNode;
    color?: 'blue' | 'green' | 'purple' | 'orange';
  }) => {
    const colors = {
      blue: active ? 'bg-blue-100 text-blue-700 border-blue-300' : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300',
      green: active ? 'bg-green-100 text-green-700 border-green-300' : 'bg-white text-slate-600 border-slate-200 hover:border-green-300',
      purple: active ? 'bg-purple-100 text-purple-700 border-purple-300' : 'bg-white text-slate-600 border-slate-200 hover:border-purple-300',
      orange: active ? 'bg-orange-100 text-orange-700 border-orange-300' : 'bg-white text-slate-600 border-slate-200 hover:border-orange-300',
    };

    return (
      <button
        onClick={onClick}
        className={`px-2.5 py-1 text-xs font-medium border rounded-full transition-colors ${colors[color]}`}
      >
        {children}
      </button>
    );
  };

  const hasActiveFilters = filters.profileShape !== null || filters.profileForm !== null || filters.profileActive !== null || filters.materialCategory !== null;

  return (
    <div className="bg-white rounded-lg border border-slate-200 p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Filter size={16} className="text-slate-400" />
          <span className="text-sm font-medium text-slate-700">Quick Filters</span>
        </div>
        {hasActiveFilters && (
          <button
            onClick={() => onFiltersChange({
              profileShape: null,
              profileForm: null,
              profileActive: null,
              materialCategory: null,
            })}
            className="text-xs text-slate-500 hover:text-slate-700"
          >
            Clear all
          </button>
        )}
      </div>

      <div className="space-y-2">
        {/* Profile Shapes */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-slate-500 w-16">Shape:</span>
          {shapes.slice(0, 4).map((shape) => (
            <ChipButton
              key={shape}
              active={filters.profileShape === shape}
              onClick={() => onFiltersChange({
                ...filters,
                profileShape: filters.profileShape === shape ? null : shape,
              })}
              color="blue"
            >
              {shape}
            </ChipButton>
          ))}
          {filters.profileShape && shapes.indexOf(filters.profileShape) >= 4 && (
            <ChipButton active color="blue" onClick={() => onFiltersChange({ ...filters, profileShape: null })}>
              {filters.profileShape}
            </ChipButton>
          )}
        </div>

        {/* Profile Forms */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-slate-500 w-16">Form:</span>
          {forms.map((form) => (
            <ChipButton
              key={form}
              active={filters.profileForm === form}
              onClick={() => onFiltersChange({
                ...filters,
                profileForm: filters.profileForm === form ? null : form,
              })}
              color="green"
            >
              {form}
            </ChipButton>
          ))}
        </div>

        {/* Active Status */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-slate-500 w-16">Status:</span>
          <ChipButton
            active={filters.profileActive === true}
            onClick={() => onFiltersChange({
              ...filters,
              profileActive: filters.profileActive === true ? null : true,
            })}
            color="green"
          >
            Active
          </ChipButton>
          <ChipButton
            active={filters.profileActive === false}
            onClick={() => onFiltersChange({
              ...filters,
              profileActive: filters.profileActive === false ? null : false,
            })}
            color="orange"
          >
            Inactive
          </ChipButton>
        </div>

        {/* Material Categories */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-slate-500 w-16">Material:</span>
          {categories.map((cat) => (
            <ChipButton
              key={cat}
              active={filters.materialCategory === cat}
              onClick={() => onFiltersChange({
                ...filters,
                materialCategory: filters.materialCategory === cat ? null : cat,
              })}
              color="purple"
            >
              {cat}
            </ChipButton>
          ))}
        </div>
      </div>
    </div>
  );
}

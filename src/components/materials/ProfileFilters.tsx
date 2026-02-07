/**
 * Profile Filters
 *
 * Filtering options for the profile catalog.
 */

import { useMaterialsStore } from '../../stores/materialsStore';
import { useUIStore } from '../../stores/uiStore';
import type { ProfileShape, ProfileForm } from '../../types/materials';

export function ProfileFilters() {
  const t = useUIStore((s) => s.t);
  const T = t();

  const filters = useMaterialsStore((s) => s.filters);
  const setFilters = useMaterialsStore((s) => s.setFilters);

  const shapes: { value: ProfileShape | ''; label: string }[] = [
    { value: '', label: T.materials?.allShapes || 'All Shapes' },
    { value: 'round', label: T.materials?.round || 'Round' },
    { value: 'square', label: T.materials?.square || 'Square' },
    { value: 'rectangular', label: T.materials?.rectangular || 'Rectangular' },
    { value: 'polygon', label: T.materials?.polygon || 'Polygon' },
    { value: 'custom', label: T.materials?.customShape || 'Custom' },
  ];

  const forms: { value: ProfileForm | ''; label: string }[] = [
    { value: '', label: T.materials?.allForms || 'All Forms' },
    { value: 'solid', label: T.materials?.solid || 'Solid' },
    { value: 'tube', label: T.materials?.tube || 'Tube' },
  ];

  const diameterRanges = [
    { min: undefined, max: undefined, label: T.materials?.anySize || 'Any size' },
    { min: 0, max: 5, label: '0-5 mm' },
    { min: 5, max: 10, label: '5-10 mm' },
    { min: 10, max: 20, label: '10-20 mm' },
    { min: 20, max: undefined, label: '20+ mm' },
  ];

  const handleShapeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value as ProfileShape | '';
    setFilters({ shape: value || undefined });
  };

  const handleFormChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value as ProfileForm | '';
    setFilters({ form: value || undefined });
  };

  const handleSizeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const index = parseInt(e.target.value, 10);
    const range = diameterRanges[index];
    setFilters({
      minDiameter: range.min,
      maxDiameter: range.max,
    });
  };

  const clearFilters = () => {
    setFilters({
      shape: undefined,
      form: undefined,
      minDiameter: undefined,
      maxDiameter: undefined,
      domain: undefined,
      tags: undefined,
    });
  };

  const hasActiveFilters =
    filters.shape ||
    filters.form ||
    filters.minDiameter !== undefined ||
    filters.maxDiameter !== undefined;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {/* Shape filter */}
        <div className="flex-1 min-w-[120px]">
          <label className="block text-xs text-slate-500 mb-1">
            {T.materials?.shape || 'Shape'}
          </label>
          <select
            value={filters.shape || ''}
            onChange={handleShapeChange}
            className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {shapes.map((shape) => (
              <option key={shape.value} value={shape.value}>
                {shape.label}
              </option>
            ))}
          </select>
        </div>

        {/* Form filter */}
        <div className="flex-1 min-w-[120px]">
          <label className="block text-xs text-slate-500 mb-1">
            {T.materials?.form || 'Form'}
          </label>
          <select
            value={filters.form || ''}
            onChange={handleFormChange}
            className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {forms.map((form) => (
              <option key={form.value} value={form.value}>
                {form.label}
              </option>
            ))}
          </select>
        </div>

        {/* Size filter */}
        <div className="flex-1 min-w-[120px]">
          <label className="block text-xs text-slate-500 mb-1">
            {T.materials?.size || 'Size'}
          </label>
          <select
            value={diameterRanges.findIndex(
              (r) =>
                r.min === filters.minDiameter && r.max === filters.maxDiameter
            )}
            onChange={handleSizeChange}
            className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {diameterRanges.map((range, index) => (
              <option key={index} value={index}>
                {range.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Clear filters */}
      {hasActiveFilters && (
        <button
          onClick={clearFilters}
          className="text-xs text-blue-500 hover:text-blue-600"
        >
          {T.materials?.clearFilters || 'Clear filters'}
        </button>
      )}
    </div>
  );
}

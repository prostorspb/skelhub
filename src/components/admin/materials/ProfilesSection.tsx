/**
 * Profiles Section Component
 *
 * Displays and manages the profiles table with sorting, filtering, and bulk operations.
 */

import { useState } from 'react';
import {
  Layers,
  Circle,
  Square,
  Plus,
  Pencil,
  Trash2,
  Search,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  CheckCircle,
  Loader2,
  ArrowUpDown,
  Download,
  Upload,
  CheckSquare,
  Copy,
} from 'lucide-react';
import { useMaterialsStore } from '../../../stores/materialsStore';
import { useUIStore } from '../../../stores/uiStore';
import { Section } from './Section';
import type { Profile, ProfileShape, ProfileForm } from '../../../types/materials';

export interface ProfilesSectionProps {
  onEdit: (profile: Profile) => void;
  onDelete: (profile: Profile) => void;
  onDuplicate: (profile: Profile) => void;
  onAdd: () => void;
  onBulkDelete: (ids: string[]) => void;
  onExport: () => void;
  onImport: (data: Profile[]) => void;
  quickFilters?: {
    profileShape: ProfileShape | null;
    profileForm: ProfileForm | null;
    profileActive: boolean | null;
  };
}

type ProfileSortField = 'code' | 'name' | 'shape' | 'form' | 'diameter' | 'domain';
type SortDirection = 'asc' | 'desc';

export function ProfilesSection({ onEdit, onDelete, onDuplicate, onAdd, onBulkDelete, onExport, onImport, quickFilters }: ProfilesSectionProps) {
  const profiles = useMaterialsStore((s) => s.profiles);
  const catalogLoading = useMaterialsStore((s) => s.catalogLoading);
  const language = useUIStore((s) => s.language);

  const [filter, setFilter] = useState<{
    shape: ProfileShape | 'all';
    form: ProfileForm | 'all';
    search: string;
  }>({
    shape: 'all',
    form: 'all',
    search: '',
  });

  const [sort, setSort] = useState<{ field: ProfileSortField; direction: SortDirection }>({
    field: 'code',
    direction: 'asc',
  });

  const [showAll, setShowAll] = useState(false);
  const PAGE_SIZE = 10;

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    const visibleIds = (showAll ? sortedProfiles : sortedProfiles.slice(0, PAGE_SIZE)).map((p) => p.id);
    const allSelected = visibleIds.every((id) => selectedIds.has(id));
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visibleIds));
    }
  };

  const handleBulkDelete = () => {
    if (selectedIds.size > 0) {
      onBulkDelete(Array.from(selectedIds));
      setSelectedIds(new Set());
    }
  };

  const handleImportClick = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (Array.isArray(data)) {
          onImport(data);
        }
      } catch (err) {
        console.error('Failed to import:', err);
      }
    };
    input.click();
  };

  const handleSort = (field: ProfileSortField) => {
    setSort((prev) => ({
      field,
      direction: prev.field === field && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const SortHeader = ({ field, children }: { field: ProfileSortField; children: React.ReactNode }) => (
    <th
      className="pb-2 font-medium cursor-pointer hover:text-blue-600 select-none"
      onClick={() => handleSort(field)}
    >
      <span className="inline-flex items-center gap-1">
        {children}
        {sort.field === field ? (
          sort.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />
        ) : (
          <ArrowUpDown size={14} className="opacity-30" />
        )}
      </span>
    </th>
  );

  const filteredProfiles = profiles.filter((p) => {
    if (filter.shape !== 'all' && p.shape !== filter.shape) return false;
    if (filter.form !== 'all' && p.form !== filter.form) return false;
    if (filter.search) {
      const q = filter.search.toLowerCase();
      const name = (p.nameI18n[language] || p.nameI18n.en || p.code).toLowerCase();
      if (!name.includes(q) && !p.code.toLowerCase().includes(q)) return false;
    }
    if (quickFilters?.profileShape && p.shape !== quickFilters.profileShape) return false;
    if (quickFilters?.profileForm && p.form !== quickFilters.profileForm) return false;
    if (quickFilters?.profileActive !== null && quickFilters?.profileActive !== undefined && p.isActive !== quickFilters.profileActive) return false;
    return true;
  });

  const sortedProfiles = [...filteredProfiles].sort((a, b) => {
    const dir = sort.direction === 'asc' ? 1 : -1;
    switch (sort.field) {
      case 'code':
        return dir * a.code.localeCompare(b.code);
      case 'name': {
        const nameA = a.nameI18n[language] || a.nameI18n.en || a.code;
        const nameB = b.nameI18n[language] || b.nameI18n.en || b.code;
        return dir * nameA.localeCompare(nameB);
      }
      case 'shape':
        return dir * a.shape.localeCompare(b.shape);
      case 'form':
        return dir * a.form.localeCompare(b.form);
      case 'diameter':
        return dir * ((a.outerDiameter || a.width || 0) - (b.outerDiameter || b.width || 0));
      case 'domain':
        return dir * (a.domain || '').localeCompare(b.domain || '');
      default:
        return 0;
    }
  });

  const shapes: ProfileShape[] = ['round', 'square', 'rectangular', 'polygon', 'c_channel', 'l_angle', 'i_beam', 't_beam', 'custom'];
  const forms: ProfileForm[] = ['solid', 'tube'];

  const getShapeIcon = (shape: ProfileShape) => {
    switch (shape) {
      case 'round':
        return <Circle size={14} />;
      case 'square':
      case 'rectangular':
        return <Square size={14} />;
      default:
        return <Layers size={14} />;
    }
  };

  const visibleProfiles = showAll ? sortedProfiles : sortedProfiles.slice(0, PAGE_SIZE);
  const allVisibleSelected = visibleProfiles.length > 0 && visibleProfiles.every((p) => selectedIds.has(p.id));
  const someVisibleSelected = visibleProfiles.some((p) => selectedIds.has(p.id));

  return (
    <Section
      title="Profiles"
      icon={<Layers size={20} />}
      count={profiles.length}
      actions={
        <div className="flex items-center gap-1">
          <button
            onClick={onExport}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            title="Export to JSON"
          >
            <Download size={16} />
          </button>
          <button
            onClick={handleImportClick}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            title="Import from JSON"
          >
            <Upload size={16} />
          </button>
          <button
            onClick={onAdd}
            className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100"
            title="Add Profile"
          >
            <Plus size={16} />
          </button>
        </div>
      }
    >
      {selectedIds.size > 0 && (
        <div className="flex items-center gap-3 mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
          <CheckSquare size={18} className="text-blue-600" />
          <span className="text-sm font-medium text-blue-800">{selectedIds.size} selected</span>
          <div className="flex-1" />
          <button
            onClick={handleBulkDelete}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500 text-white rounded-lg text-sm font-medium hover:bg-red-600"
          >
            <Trash2 size={14} />
            Delete Selected
          </button>
          <button
            onClick={() => setSelectedIds(new Set())}
            className="px-3 py-1.5 text-slate-600 hover:text-slate-800 text-sm"
          >
            Clear
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="relative flex-1 min-w-[180px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search profiles..."
            value={filter.search}
            onChange={(e) => setFilter((f) => ({ ...f, search: e.target.value }))}
            className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <select
          value={filter.shape}
          onChange={(e) => setFilter((f) => ({ ...f, shape: e.target.value as ProfileShape | 'all' }))}
          className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">All shapes</option>
          {shapes.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        <select
          value={filter.form}
          onChange={(e) => setFilter((f) => ({ ...f, form: e.target.value as ProfileForm | 'all' }))}
          className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">All forms</option>
          {forms.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
      </div>

      {catalogLoading ? (
        <div className="flex items-center justify-center py-8 text-slate-400">
          <Loader2 size={24} className="animate-spin" />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="pb-2 w-8">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someVisibleSelected && !allVisibleSelected;
                    }}
                    onChange={toggleSelectAll}
                    className="rounded border-slate-300"
                  />
                </th>
                <SortHeader field="code">Code</SortHeader>
                <SortHeader field="name">Name</SortHeader>
                <SortHeader field="shape">Shape</SortHeader>
                <SortHeader field="form">Form</SortHeader>
                <SortHeader field="diameter">Diameter</SortHeader>
                <SortHeader field="domain">Domain</SortHeader>
                <th className="pb-2 font-medium">Status</th>
                <th className="pb-2 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleProfiles.map((profile) => (
                <tr
                  key={profile.id}
                  className={`border-b border-slate-100 hover:bg-slate-50 ${
                    selectedIds.has(profile.id) ? 'bg-blue-50' : ''
                  }`}
                >
                  <td className="py-2">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(profile.id)}
                      onChange={() => toggleSelect(profile.id)}
                      className="rounded border-slate-300"
                    />
                  </td>
                  <td className="py-2 font-mono text-xs text-slate-600">{profile.code}</td>
                  <td className="py-2">{profile.nameI18n[language] || profile.nameI18n.en || profile.code}</td>
                  <td className="py-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-xs">
                      {getShapeIcon(profile.shape)}
                      {profile.shape}
                    </span>
                  </td>
                  <td className="py-2">
                    <span className={`px-2 py-0.5 rounded text-xs ${
                      profile.form === 'tube' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {profile.form}
                    </span>
                  </td>
                  <td className="py-2 font-mono text-xs">{profile.outerDiameter || profile.width}mm</td>
                  <td className="py-2 text-slate-500 text-xs">{profile.domain || '-'}</td>
                  <td className="py-2">
                    {profile.isActive ? (
                      <span className="inline-flex items-center gap-1 text-green-600">
                        <CheckCircle size={14} />
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <AlertCircle size={14} />
                      </span>
                    )}
                  </td>
                  <td className="py-2 text-right">
                    <button onClick={() => onEdit(profile)} className="p-1 text-slate-400 hover:text-blue-600" title="Edit">
                      <Pencil size={14} />
                    </button>
                    <button onClick={() => onDuplicate(profile)} className="p-1 text-slate-400 hover:text-green-600" title="Duplicate">
                      <Copy size={14} />
                    </button>
                    <button onClick={() => onDelete(profile)} className="p-1 text-slate-400 hover:text-red-600" title="Delete">
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {sortedProfiles.length > PAGE_SIZE && (
            <div className="flex items-center justify-center gap-2 mt-3">
              <span className="text-sm text-slate-400">
                Showing {showAll ? sortedProfiles.length : Math.min(PAGE_SIZE, sortedProfiles.length)} of {sortedProfiles.length}
              </span>
              <button
                onClick={() => setShowAll(!showAll)}
                className="text-sm text-blue-600 hover:text-blue-700 font-medium"
              >
                {showAll ? 'Show less' : 'Show all'}
              </button>
            </div>
          )}
        </div>
      )}
    </Section>
  );
}

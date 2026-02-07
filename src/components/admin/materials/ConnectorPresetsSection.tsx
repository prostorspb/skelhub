/**
 * Connector Presets Section Component
 *
 * Displays and manages connector presets with sorting, filtering, and bulk operations.
 */

import { useState } from 'react';
import {
  Settings2,
  Plus,
  Pencil,
  Trash2,
  Download,
  Upload,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
} from 'lucide-react';
import { useMaterialsStore } from '../../../stores/materialsStore';
import { Section } from './Section';
import type { ProfileConnectorPreset, ConnectorType } from '../../../types/materials';

export interface ConnectorPresetsSectionProps {
  onAdd: () => void;
  onEdit: (preset: ProfileConnectorPreset) => void;
  onDelete: (preset: ProfileConnectorPreset) => void;
  onBulkDelete: (ids: string[]) => void;
  onExport: () => void;
  onImport: (data: ProfileConnectorPreset[]) => void;
}

type PresetSortField = 'profile' | 'type' | 'insertion' | 'grip' | 'tolerance';
type SortDirection = 'asc' | 'desc';

export function ConnectorPresetsSection({ onAdd, onEdit, onDelete, onBulkDelete, onExport, onImport }: ConnectorPresetsSectionProps) {
  const connectorPresets = useMaterialsStore((s) => s.connectorPresets);
  const profiles = useMaterialsStore((s) => s.profiles);
  const [showAll, setShowAll] = useState(false);
  const PAGE_SIZE = 10;

  const [filter, setFilter] = useState<{
    profileId: string;
    connectorType: string;
    defaultOnly: boolean;
  }>({
    profileId: 'all',
    connectorType: 'all',
    defaultOnly: false,
  });

  const [sort, setSort] = useState<{ field: PresetSortField; direction: SortDirection }>({
    field: 'profile',
    direction: 'asc',
  });

  // Multi-select state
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

  const handleSort = (field: PresetSortField) => {
    setSort((prev) => ({
      field,
      direction: prev.field === field && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  const PresetSortHeader = ({ field, children }: { field: PresetSortField; children: React.ReactNode }) => (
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

  const connectorTypes: ConnectorType[] = ['rigid', 'hinge', 'ball', 'arc'];

  // Helper to get profile name by ID
  const getProfileName = (profileId: string) => {
    const profile = profiles.find((p) => p.id === profileId);
    return profile?.nameI18n?.en || profile?.code || profileId;
  };

  const filteredPresets = connectorPresets.filter((p) => {
    if (filter.profileId !== 'all' && p.profileId !== filter.profileId) return false;
    if (filter.connectorType !== 'all' && p.connectorType !== filter.connectorType) return false;
    if (filter.defaultOnly && !p.isDefault) return false;
    return true;
  });

  const sortedPresets = [...filteredPresets].sort((a, b) => {
    const dir = sort.direction === 'asc' ? 1 : -1;
    switch (sort.field) {
      case 'profile':
        return dir * getProfileName(a.profileId).localeCompare(getProfileName(b.profileId));
      case 'type':
        return dir * a.connectorType.localeCompare(b.connectorType);
      case 'insertion':
        return dir * (a.insertionDepth - b.insertionDepth);
      case 'grip':
        return dir * (a.gripLength - b.gripLength);
      case 'tolerance':
        return dir * (a.tolerance - b.tolerance);
      default:
        return 0;
    }
  });

  const hasPresets = connectorPresets.length > 0;
  const displayedPresets = showAll ? sortedPresets : sortedPresets.slice(0, PAGE_SIZE);

  // Get unique profiles that have presets
  const profilesWithPresets = [...new Set(connectorPresets.map((p) => p.profileId))];

  const allVisibleSelected = displayedPresets.length > 0 && displayedPresets.every((p) => selectedIds.has(p.id));
  const someVisibleSelected = displayedPresets.some((p) => selectedIds.has(p.id));

  const toggleSelectAll = () => {
    const visibleIds = displayedPresets.map((p) => p.id);
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visibleIds));
    }
  };

  return (
    <Section
      title="Connector Presets"
      icon={<Settings2 size={20} />}
      count={connectorPresets.length}
      defaultExpanded={false}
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
            title="Add Connector Preset"
          >
            <Plus size={16} />
          </button>
        </div>
      }
    >
      {/* Bulk Actions Bar */}
      {selectedIds.size > 0 && (
        <div className="flex items-center gap-3 mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
          <CheckSquare size={18} className="text-blue-600" />
          <span className="text-sm font-medium text-blue-800">
            {selectedIds.size} selected
          </span>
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

      {/* Filters */}
      {hasPresets && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <select
            value={filter.profileId}
            onChange={(e) => setFilter((f) => ({ ...f, profileId: e.target.value }))}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All profiles</option>
            {profilesWithPresets.map((pid) => (
              <option key={pid} value={pid}>{getProfileName(pid)}</option>
            ))}
          </select>
          <select
            value={filter.connectorType}
            onChange={(e) => setFilter((f) => ({ ...f, connectorType: e.target.value }))}
            className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All types</option>
            {connectorTypes.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <label className="flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg text-sm cursor-pointer hover:bg-slate-50">
            <input
              type="checkbox"
              checked={filter.defaultOnly}
              onChange={(e) => setFilter((f) => ({ ...f, defaultOnly: e.target.checked }))}
              className="rounded"
            />
            <span>Default only</span>
          </label>
        </div>
      )}

      {!hasPresets ? (
        <div className="text-center py-8 text-slate-500">
          <Settings2 size={32} className="mx-auto mb-2 opacity-50" />
          <p className="text-sm">No connector presets found in database.</p>
          <p className="text-xs mt-1">Click + to create a preset for a profile.</p>
        </div>
      ) : sortedPresets.length === 0 ? (
        <p className="text-center text-sm text-slate-400 py-4">No presets match the filter</p>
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
                <PresetSortHeader field="profile">Profile</PresetSortHeader>
                <PresetSortHeader field="type">Type</PresetSortHeader>
                <PresetSortHeader field="insertion">Insertion</PresetSortHeader>
                <PresetSortHeader field="grip">Grip</PresetSortHeader>
                <th className="pb-2 font-medium">Neck</th>
                <PresetSortHeader field="tolerance">Tolerance</PresetSortHeader>
                <th className="pb-2 font-medium">Default</th>
                <th className="pb-2 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {displayedPresets.map((preset) => (
                <tr
                  key={preset.id}
                  className={`border-b border-slate-100 hover:bg-slate-50 ${
                    selectedIds.has(preset.id) ? 'bg-blue-50' : ''
                  }`}
                >
                  <td className="py-2">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(preset.id)}
                      onChange={() => toggleSelect(preset.id)}
                      className="rounded border-slate-300"
                    />
                  </td>
                  <td className="py-2 font-medium">{getProfileName(preset.profileId)}</td>
                  <td className="py-2">
                    <span className={`px-2 py-0.5 rounded text-xs ${
                      preset.connectorType === 'rigid' ? 'bg-blue-100 text-blue-700' :
                      preset.connectorType === 'hinge' ? 'bg-orange-100 text-orange-700' :
                      preset.connectorType === 'ball' ? 'bg-purple-100 text-purple-700' :
                      'bg-slate-100 text-slate-700'
                    }`}>
                      {preset.connectorType}
                    </span>
                  </td>
                  <td className="py-2 font-mono text-xs">{preset.insertionDepth}mm</td>
                  <td className="py-2 font-mono text-xs">{preset.gripLength}mm</td>
                  <td className="py-2 font-mono text-xs">{preset.neckLength}mm</td>
                  <td className="py-2 font-mono text-xs">{preset.tolerance}mm</td>
                  <td className="py-2">
                    {preset.isDefault && (
                      <span className="w-2 h-2 inline-block rounded-full bg-green-500" title="Default preset" />
                    )}
                  </td>
                  <td className="py-2">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onEdit(preset)}
                        className="p-1 text-slate-400 hover:text-blue-600"
                        title="Edit"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() => onDelete(preset)}
                        className="p-1 text-slate-400 hover:text-red-600"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {sortedPresets.length > PAGE_SIZE && (
            <div className="flex items-center justify-center gap-2 mt-3">
              <span className="text-sm text-slate-400">
                Showing {displayedPresets.length} of {sortedPresets.length}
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
      <p className="text-xs text-slate-500 mt-4">
        Connector presets define port geometry for each profile. Default presets are used when no specific type is requested.
      </p>
    </Section>
  );
}

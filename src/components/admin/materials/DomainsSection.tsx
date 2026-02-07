/**
 * Domains Section Component
 *
 * Displays and manages the domains grid with search and bulk operations.
 */

import { useState } from 'react';
import {
  Globe,
  Plus,
  Pencil,
  Trash2,
  Search,
  Download,
  Upload,
  CheckSquare,
  Copy,
} from 'lucide-react';
import { useMaterialsStore } from '../../../stores/materialsStore';
import { useUIStore } from '../../../stores/uiStore';
import { Section } from './Section';
import type { Domain } from '../../../types/materials';

export interface DomainsSectionProps {
  onAdd: () => void;
  onEdit: (domain: Domain) => void;
  onDelete: (domain: Domain) => void;
  onDuplicate: (domain: Domain) => void;
  onBulkDelete: (ids: string[]) => void;
  onExport: () => void;
  onImport: (data: Domain[]) => void;
}

export function DomainsSection({ onAdd, onEdit, onDelete, onDuplicate, onBulkDelete, onExport, onImport }: DomainsSectionProps) {
  const domains = useMaterialsStore((s) => s.domains);
  const language = useUIStore((s) => s.language);
  const [search, setSearch] = useState('');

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

  const filteredDomains = domains.filter((d) => {
    if (!search) return true;
    const q = search.toLowerCase();
    const name = (d.nameI18n[language] || d.nameI18n.en || d.code).toLowerCase();
    return name.includes(q) || d.code.toLowerCase().includes(q);
  });

  const getDomainIcon = (code: string, icon?: string) => {
    if (icon) return icon;
    switch (code) {
      case 'models': return '🎨';
      case 'furniture': return '🪑';
      case 'architecture': return '🏛️';
      case 'robotics': return '🤖';
      case 'art': return '🎭';
      default: return '📦';
    }
  };

  const allSelected = filteredDomains.length > 0 && filteredDomains.every((d) => selectedIds.has(d.id));
  const someSelected = filteredDomains.some((d) => selectedIds.has(d.id));

  const toggleSelectAll = () => {
    const visibleIds = filteredDomains.map((d) => d.id);
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visibleIds));
    }
  };

  return (
    <Section
      title="Domains"
      icon={<Globe size={20} />}
      count={domains.length}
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
            title="Add Domain"
          >
            <Plus size={16} />
          </button>
        </div>
      }
      defaultExpanded={false}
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

      {/* Filter */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="relative flex-1 min-w-[180px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search domains..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Select All */}
      {filteredDomains.length > 0 && (
        <div className="flex items-center gap-2 mb-3">
          <input
            type="checkbox"
            checked={allSelected}
            ref={(el) => {
              if (el) el.indeterminate = someSelected && !allSelected;
            }}
            onChange={toggleSelectAll}
            className="rounded border-slate-300"
          />
          <span className="text-sm text-slate-500">Select all</span>
        </div>
      )}

      {filteredDomains.length === 0 ? (
        <p className="text-center text-sm text-slate-400 py-4">
          {domains.length === 0 ? 'No domains' : 'No domains match the search'}
        </p>
      ) : (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {filteredDomains.map((domain) => (
          <div
            key={domain.id}
            className={`group relative flex flex-col items-center gap-2 p-4 border rounded-lg hover:border-blue-300 ${
              selectedIds.has(domain.id) ? 'border-blue-400 bg-blue-50' : 'border-slate-200'
            }`}
          >
            {/* Checkbox */}
            <div className="absolute top-2 left-2">
              <input
                type="checkbox"
                checked={selectedIds.has(domain.id)}
                onChange={() => toggleSelect(domain.id)}
                className="rounded border-slate-300"
              />
            </div>
            <span className="text-2xl">{getDomainIcon(domain.code, domain.icon)}</span>
            <span className="text-sm font-medium text-slate-700 text-center">
              {domain.nameI18n[language] || domain.nameI18n.en || domain.code}
            </span>
            <span className={`px-2 py-0.5 rounded text-xs ${
              domain.isActive ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
            }`}>
              {domain.isActive ? 'active' : 'inactive'}
            </span>
            {/* Edit/Duplicate/Delete buttons */}
            <div className="absolute top-2 right-2 hidden group-hover:flex items-center gap-1">
              <button
                onClick={() => onEdit(domain)}
                className="p-1 text-slate-400 hover:text-blue-600 bg-white rounded shadow-sm"
                title="Edit"
              >
                <Pencil size={12} />
              </button>
              <button
                onClick={() => onDuplicate(domain)}
                className="p-1 text-slate-400 hover:text-green-600 bg-white rounded shadow-sm"
                title="Duplicate"
              >
                <Copy size={12} />
              </button>
              <button
                onClick={() => onDelete(domain)}
                className="p-1 text-slate-400 hover:text-red-600 bg-white rounded shadow-sm"
                title="Delete"
              >
                <Trash2 size={12} />
              </button>
            </div>
          </div>
        ))}
      </div>
      )}
    </Section>
  );
}

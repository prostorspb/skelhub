/**
 * Materials Section Component
 *
 * Displays and manages the materials table with sorting, filtering, and bulk operations.
 */

import { useState } from 'react';
import {
  Box,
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
import type { Material } from '../../../types/materials';

export interface MaterialsSectionProps {
  onEdit: (material: Material) => void;
  onDelete: (material: Material) => void;
  onDuplicate: (material: Material) => void;
  onAdd: () => void;
  onBulkDelete: (ids: string[]) => void;
  onExport: () => void;
  onImport: (data: Material[]) => void;
  quickFilters?: {
    materialCategory: string | null;
  };
}

type MaterialSortField = 'name' | 'code' | 'category';
type SortDirection = 'asc' | 'desc';

export function MaterialsSection({ onEdit, onDelete, onDuplicate, onAdd, onBulkDelete, onExport, onImport, quickFilters }: MaterialsSectionProps) {
  const materials = useMaterialsStore((s) => s.materials);
  const language = useUIStore((s) => s.language);
  const [showAll, setShowAll] = useState(false);
  const PAGE_SIZE = 10;

  const [filter, setFilter] = useState<{
    search: string;
    category: string;
    printable: 'all' | 'yes' | 'no';
  }>({
    search: '',
    category: 'all',
    printable: 'all',
  });

  const [sort, setSort] = useState<{ field: MaterialSortField; direction: SortDirection }>({
    field: 'name',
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

  const categories = ['wood', 'metal', 'plastic', 'composite', 'other'];

  const filteredMaterials = materials.filter((m) => {
    // Local section filters
    if (filter.category !== 'all' && m.category !== filter.category) return false;
    if (filter.printable === 'yes' && !m.isPrintable) return false;
    if (filter.printable === 'no' && m.isPrintable) return false;
    if (filter.search) {
      const q = filter.search.toLowerCase();
      const name = (m.nameI18n[language] || m.nameI18n.en || m.code).toLowerCase();
      if (!name.includes(q) && !m.code.toLowerCase().includes(q)) return false;
    }
    // Quick filters from parent
    if (quickFilters?.materialCategory && m.category !== quickFilters.materialCategory) return false;
    return true;
  });

  const sortedMaterials = [...filteredMaterials].sort((a, b) => {
    const dir = sort.direction === 'asc' ? 1 : -1;
    switch (sort.field) {
      case 'name': {
        const nameA = a.nameI18n[language] || a.nameI18n.en || a.code;
        const nameB = b.nameI18n[language] || b.nameI18n.en || b.code;
        return dir * nameA.localeCompare(nameB);
      }
      case 'code':
        return dir * a.code.localeCompare(b.code);
      case 'category':
        return dir * a.category.localeCompare(b.category);
      default:
        return 0;
    }
  });

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'wood':
        return 'bg-amber-100 text-amber-700';
      case 'metal':
        return 'bg-slate-200 text-slate-700';
      case 'plastic':
        return 'bg-blue-100 text-blue-700';
      case 'composite':
        return 'bg-purple-100 text-purple-700';
      default:
        return 'bg-slate-100 text-slate-600';
    }
  };

  const displayedMaterials = showAll ? sortedMaterials : sortedMaterials.slice(0, PAGE_SIZE);
  const allVisibleSelected = displayedMaterials.length > 0 && displayedMaterials.every((m) => selectedIds.has(m.id));
  const someVisibleSelected = displayedMaterials.some((m) => selectedIds.has(m.id));

  const toggleSelectAll = () => {
    const visibleIds = displayedMaterials.map((m) => m.id);
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visibleIds));
    }
  };

  return (
    <Section
      title="Materials"
      icon={<Box size={20} />}
      count={materials.length}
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
            title="Add Material"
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
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="relative flex-1 min-w-[180px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search materials..."
            value={filter.search}
            onChange={(e) => setFilter((f) => ({ ...f, search: e.target.value }))}
            className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={filter.category}
          onChange={(e) => setFilter((f) => ({ ...f, category: e.target.value }))}
          className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={filter.printable}
          onChange={(e) => setFilter((f) => ({ ...f, printable: e.target.value as 'all' | 'yes' | 'no' }))}
          className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">All</option>
          <option value="yes">Printable</option>
          <option value="no">Not printable</option>
        </select>
        <select
          value={`${sort.field}-${sort.direction}`}
          onChange={(e) => {
            const [field, direction] = e.target.value.split('-') as [MaterialSortField, SortDirection];
            setSort({ field, direction });
          }}
          className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="name-asc">Name A-Z</option>
          <option value="name-desc">Name Z-A</option>
          <option value="code-asc">Code A-Z</option>
          <option value="code-desc">Code Z-A</option>
          <option value="category-asc">Category A-Z</option>
          <option value="category-desc">Category Z-A</option>
        </select>
      </div>

      {/* Select All */}
      <div className="flex items-center gap-2 mb-3">
        <input
          type="checkbox"
          checked={allVisibleSelected}
          ref={(el) => {
            if (el) el.indeterminate = someVisibleSelected && !allVisibleSelected;
          }}
          onChange={toggleSelectAll}
          className="rounded border-slate-300"
        />
        <span className="text-sm text-slate-500">Select all visible</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {displayedMaterials.map((material) => (
          <div
            key={material.id}
            className={`flex items-center gap-3 p-3 border rounded-lg hover:border-blue-300 group ${
              selectedIds.has(material.id) ? 'border-blue-400 bg-blue-50' : 'border-slate-200'
            }`}
          >
            <input
              type="checkbox"
              checked={selectedIds.has(material.id)}
              onChange={() => toggleSelect(material.id)}
              className="rounded border-slate-300 flex-shrink-0"
            />
            <div
              className="w-8 h-8 rounded-lg flex-shrink-0"
              style={{ backgroundColor: material.defaultColor }}
            />
            <div className="flex-1 min-w-0">
              <p className="font-medium text-slate-800 truncate">
                {material.nameI18n[language] || material.nameI18n.en || material.code}
              </p>
              <div className="flex items-center gap-2 mt-1">
                <span className={`px-1.5 py-0.5 rounded text-xs ${getCategoryColor(material.category)}`}>
                  {material.category}
                </span>
                {material.isPrintable && (
                  <span className="px-1.5 py-0.5 rounded text-xs bg-green-100 text-green-700">
                    printable
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={() => onEdit(material)}
                className="p-1 text-slate-400 hover:text-blue-600"
                title="Edit"
              >
                <Pencil size={14} />
              </button>
              <button
                onClick={() => onDuplicate(material)}
                className="p-1 text-slate-400 hover:text-green-600"
                title="Duplicate"
              >
                <Copy size={14} />
              </button>
              <button
                onClick={() => onDelete(material)}
                className="p-1 text-slate-400 hover:text-red-600"
                title="Delete"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
      {filteredMaterials.length > PAGE_SIZE && (
        <div className="flex items-center justify-center gap-2 mt-3">
          <span className="text-sm text-slate-400">
            Showing {displayedMaterials.length} of {filteredMaterials.length}
          </span>
          <button
            onClick={() => setShowAll(!showAll)}
            className="text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            {showAll ? 'Show less' : 'Show all'}
          </button>
        </div>
      )}
      {filteredMaterials.length === 0 && materials.length > 0 && (
        <p className="text-center text-sm text-slate-400 py-4">No materials match the filter</p>
      )}
    </Section>
  );
}

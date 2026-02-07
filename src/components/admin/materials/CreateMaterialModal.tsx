/**
 * Create Material Modal
 *
 * Modal for creating new materials with validation.
 */

import { useState, useEffect } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { Modal } from './Modal';
import { I18nTextInput } from '../../ui/I18nTextInput';
import type { Material, I18nText } from '../../../types/materials';

export interface CreateMaterialModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (data: Partial<Material>) => void;
  loading?: boolean;
}

export function CreateMaterialModal({ isOpen, onClose, onCreate, loading }: CreateMaterialModalProps) {
  const [formData, setFormData] = useState({
    code: '',
    nameI18n: { en: '' } as I18nText,
    descriptionI18n: { en: '' } as I18nText,
    category: 'other' as Material['category'],
    subcategory: '',
    density: 0,
    tensileStrength: 0,
    elasticModulus: 0,
    thermalExpansion: 0,
    defaultColor: '#808080',
    textureUrl: '',
    isPrintable: false,
    isActive: true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.code.trim()) {
      newErrors.code = 'Code is required';
    } else if (!/^[a-z0-9_]+$/.test(formData.code)) {
      newErrors.code = 'Code must be lowercase letters, numbers, and underscores';
    }
    if (!formData.nameI18n.en?.trim()) {
      newErrors.nameI18n = 'English name is required';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleBlur = (field: string) => {
    setTouched((t) => ({ ...t, [field]: true }));
    validate();
  };

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setFormData({
        code: '',
        nameI18n: { en: '' },
        descriptionI18n: { en: '' },
        category: 'other',
        subcategory: '',
        density: 0,
        tensileStrength: 0,
        elasticModulus: 0,
        thermalExpansion: 0,
        defaultColor: '#808080',
        textureUrl: '',
        isPrintable: false,
        isActive: true,
      });
      setErrors({});
      setTouched({});
    }
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ code: true, nameI18n: true });
    if (!validate()) return;
    onCreate({
      code: formData.code,
      nameI18n: formData.nameI18n,
      descriptionI18n: formData.descriptionI18n.en ? formData.descriptionI18n : undefined,
      category: formData.category,
      subcategory: formData.subcategory || undefined,
      density: formData.density || undefined,
      tensileStrength: formData.tensileStrength || undefined,
      elasticModulus: formData.elasticModulus || undefined,
      thermalExpansion: formData.thermalExpansion || undefined,
      defaultColor: formData.defaultColor,
      textureUrl: formData.textureUrl || undefined,
      isPrintable: formData.isPrintable,
      isActive: formData.isActive,
    });
  };

  const categories: Material['category'][] = ['wood', 'metal', 'plastic', 'composite', 'other'];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Material">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Code & Category */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Code *</label>
            <input
              type="text"
              value={formData.code}
              onChange={(e) => setFormData((f) => ({ ...f, code: e.target.value }))}
              onBlur={() => handleBlur('code')}
              className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                touched.code && errors.code ? 'border-red-400 bg-red-50' : 'border-slate-200'
              }`}
              placeholder="wood_oak"
            />
            {touched.code && errors.code && (
              <p className="text-xs text-red-500 mt-1">{errors.code}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
            <select
              value={formData.category}
              onChange={(e) => setFormData((f) => ({ ...f, category: e.target.value as Material['category'] }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Name */}
        <I18nTextInput
          value={formData.nameI18n}
          onChange={(nameI18n) => {
            setFormData((f) => ({ ...f, nameI18n }));
            if (touched.nameI18n) validate();
          }}
          label="Name"
          required={['en']}
        />
        {touched.nameI18n && errors.nameI18n && (
          <p className="text-xs text-red-500 -mt-2">{errors.nameI18n}</p>
        )}

        {/* Subcategory & Density */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Subcategory</label>
            <input
              type="text"
              value={formData.subcategory}
              onChange={(e) => setFormData((f) => ({ ...f, subcategory: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="hardwood"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Density (g/cm³)</label>
            <input
              type="number"
              step="0.001"
              value={formData.density || ''}
              onChange={(e) => setFormData((f) => ({ ...f, density: parseFloat(e.target.value) || 0 }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="0.75"
            />
          </div>
        </div>

        {/* Color */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Default Color</label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={formData.defaultColor}
              onChange={(e) => setFormData((f) => ({ ...f, defaultColor: e.target.value }))}
              className="w-10 h-10 rounded border border-slate-200 cursor-pointer"
            />
            <input
              type="text"
              value={formData.defaultColor}
              onChange={(e) => setFormData((f) => ({ ...f, defaultColor: e.target.value }))}
              className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Flags */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="createMatIsPrintable"
              checked={formData.isPrintable}
              onChange={(e) => setFormData((f) => ({ ...f, isPrintable: e.target.checked }))}
              className="rounded border-slate-300"
            />
            <label htmlFor="createMatIsPrintable" className="text-sm text-slate-700">Printable</label>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="createMatIsActive"
              checked={formData.isActive}
              onChange={(e) => setFormData((f) => ({ ...f, isActive: e.target.checked }))}
              className="rounded border-slate-300"
            />
            <label htmlFor="createMatIsActive" className="text-sm text-slate-700">Active</label>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading || !formData.code}
            className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-2"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            <Plus size={16} />
            Create
          </button>
        </div>
      </form>
    </Modal>
  );
}

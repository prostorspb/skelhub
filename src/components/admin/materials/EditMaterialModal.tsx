/**
 * Edit Material Modal
 *
 * Modal for editing existing materials.
 */

import { useState, useEffect } from 'react';
import { Loader2, Save } from 'lucide-react';
import { Modal } from './Modal';
import { I18nTextInput } from '../../ui/I18nTextInput';
import type { Material, I18nText } from '../../../types/materials';

export interface EditMaterialModalProps {
  isOpen: boolean;
  onClose: () => void;
  material: Material | null;
  onSave: (updates: Partial<Material>) => void;
  loading?: boolean;
}

export function EditMaterialModal({ isOpen, onClose, material, onSave, loading }: EditMaterialModalProps) {
  const [formData, setFormData] = useState({
    code: '',
    nameI18n: { en: '' } as I18nText,
    descriptionI18n: { en: '' } as I18nText,
    category: 'wood' as Material['category'],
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

  useEffect(() => {
    if (material) {
      setFormData({
        code: material.code,
        nameI18n: material.nameI18n,
        descriptionI18n: material.descriptionI18n || { en: '' },
        category: material.category,
        subcategory: material.subcategory || '',
        density: material.density || 0,
        tensileStrength: material.tensileStrength || 0,
        elasticModulus: material.elasticModulus || 0,
        thermalExpansion: material.thermalExpansion || 0,
        defaultColor: material.defaultColor,
        textureUrl: material.textureUrl || '',
        isPrintable: material.isPrintable,
        isActive: material.isActive,
      });
    }
  }, [material]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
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
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Material">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Code & Category */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Code</label>
            <input
              type="text"
              value={formData.code}
              onChange={(e) => setFormData((f) => ({ ...f, code: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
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
          onChange={(nameI18n) => setFormData((f) => ({ ...f, nameI18n }))}
          label="Name"
          required={['en']}
        />

        {/* Description */}
        <I18nTextInput
          value={formData.descriptionI18n}
          onChange={(descriptionI18n) => setFormData((f) => ({ ...f, descriptionI18n }))}
          label="Description"
          multiline
        />

        {/* Subcategory & Density */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Subcategory</label>
            <input
              type="text"
              value={formData.subcategory}
              onChange={(e) => setFormData((f) => ({ ...f, subcategory: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="hardwood, filament..."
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
              placeholder="7.85"
            />
          </div>
        </div>

        {/* Physical Properties */}
        <div className="border-t border-slate-200 pt-4">
          <h4 className="text-sm font-medium text-slate-600 mb-3">Physical Properties</h4>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Tensile Strength (MPa)</label>
              <input
                type="number"
                step="0.01"
                value={formData.tensileStrength || ''}
                onChange={(e) => setFormData((f) => ({ ...f, tensileStrength: parseFloat(e.target.value) || 0 }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="250"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Elastic Modulus (GPa)</label>
              <input
                type="number"
                step="0.01"
                value={formData.elasticModulus || ''}
                onChange={(e) => setFormData((f) => ({ ...f, elasticModulus: parseFloat(e.target.value) || 0 }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="200"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Thermal Exp. (10⁻⁶/K)</label>
              <input
                type="number"
                step="0.000001"
                value={formData.thermalExpansion || ''}
                onChange={(e) => setFormData((f) => ({ ...f, thermalExpansion: parseFloat(e.target.value) || 0 }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="12"
              />
            </div>
          </div>
        </div>

        {/* Visual Properties */}
        <div className="border-t border-slate-200 pt-4">
          <h4 className="text-sm font-medium text-slate-600 mb-3">Visual Properties</h4>
          <div className="grid grid-cols-2 gap-4">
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
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Texture URL</label>
              <input
                type="text"
                value={formData.textureUrl}
                onChange={(e) => setFormData((f) => ({ ...f, textureUrl: e.target.value }))}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="https://..."
              />
            </div>
          </div>
        </div>

        {/* Flags */}
        <div className="flex items-center gap-4 pt-2">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isPrintable"
              checked={formData.isPrintable}
              onChange={(e) => setFormData((f) => ({ ...f, isPrintable: e.target.checked }))}
              className="rounded border-slate-300"
            />
            <label htmlFor="isPrintable" className="text-sm text-slate-700">Printable</label>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="matIsActive"
              checked={formData.isActive}
              onChange={(e) => setFormData((f) => ({ ...f, isActive: e.target.checked }))}
              className="rounded border-slate-300"
            />
            <label htmlFor="matIsActive" className="text-sm text-slate-700">Active</label>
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
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            <Save size={16} />
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
}

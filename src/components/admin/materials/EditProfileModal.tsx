/**
 * Edit Profile Modal
 *
 * Modal for editing existing profiles.
 */

import { useState, useEffect } from 'react';
import { Loader2, Save } from 'lucide-react';
import { Modal } from './Modal';
import { I18nTextInput } from '../../ui/I18nTextInput';
import type { Profile, ProfileShape, ProfileForm, I18nText } from '../../../types/materials';

export interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: Profile | null;
  onSave: (updates: Partial<Profile>) => void;
  loading?: boolean;
}

export function EditProfileModal({ isOpen, onClose, profile, onSave, loading }: EditProfileModalProps) {
  const [formData, setFormData] = useState({
    code: '',
    nameI18n: { en: '' } as I18nText,
    shape: 'round' as ProfileShape,
    form: 'solid' as ProfileForm,
    outerDiameter: 0,
    wallThickness: 0,
    domain: '',
    isActive: true,
  });

  useEffect(() => {
    if (profile) {
      setFormData({
        code: profile.code,
        nameI18n: profile.nameI18n,
        shape: profile.shape,
        form: profile.form,
        outerDiameter: profile.outerDiameter || profile.width || 0,
        wallThickness: profile.wallThickness || 0,
        domain: profile.domain || '',
        isActive: profile.isActive,
      });
    }
  }, [profile]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      code: formData.code,
      nameI18n: formData.nameI18n,
      shape: formData.shape,
      form: formData.form,
      outerDiameter: formData.outerDiameter,
      wallThickness: formData.wallThickness || undefined,
      domain: formData.domain || undefined,
      isActive: formData.isActive,
    });
  };

  const shapes: ProfileShape[] = ['round', 'square', 'rectangular', 'polygon', 'c_channel', 'l_angle', 'i_beam', 't_beam', 'custom'];
  const forms: ProfileForm[] = ['solid', 'tube'];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Profile">
      <form onSubmit={handleSubmit} className="space-y-4">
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
            <label className="block text-sm font-medium text-slate-700 mb-1">Domain</label>
            <input
              type="text"
              value={formData.domain}
              onChange={(e) => setFormData((f) => ({ ...f, domain: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="models, furniture..."
            />
          </div>
        </div>

        <I18nTextInput
          value={formData.nameI18n}
          onChange={(nameI18n) => setFormData((f) => ({ ...f, nameI18n }))}
          label="Name"
          required={['en']}
        />

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Shape</label>
            <select
              value={formData.shape}
              onChange={(e) => setFormData((f) => ({ ...f, shape: e.target.value as ProfileShape }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {shapes.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Form</label>
            <select
              value={formData.form}
              onChange={(e) => setFormData((f) => ({ ...f, form: e.target.value as ProfileForm }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {forms.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Outer Diameter (mm)</label>
            <input
              type="number"
              step="0.1"
              value={formData.outerDiameter}
              onChange={(e) => setFormData((f) => ({ ...f, outerDiameter: parseFloat(e.target.value) || 0 }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Wall Thickness (mm)</label>
            <input
              type="number"
              step="0.1"
              value={formData.wallThickness}
              onChange={(e) => setFormData((f) => ({ ...f, wallThickness: parseFloat(e.target.value) || 0 }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={formData.form !== 'tube'}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="isActive"
            checked={formData.isActive}
            onChange={(e) => setFormData((f) => ({ ...f, isActive: e.target.checked }))}
            className="rounded border-slate-300"
          />
          <label htmlFor="isActive" className="text-sm text-slate-700">Active</label>
        </div>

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

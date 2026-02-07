/**
 * Create Profile Modal
 *
 * Modal for creating new profiles with validation.
 */

import { useState, useEffect } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { Modal } from './Modal';
import { I18nTextInput } from '../../ui/I18nTextInput';
import type { Profile, ProfileShape, ProfileForm, I18nText } from '../../../types/materials';

export interface CreateProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (data: Partial<Profile>) => void;
  loading?: boolean;
}

export function CreateProfileModal({ isOpen, onClose, onCreate, loading }: CreateProfileModalProps) {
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
    if (formData.outerDiameter < 0) {
      newErrors.outerDiameter = 'Must be positive';
    }
    if (formData.form === 'tube' && formData.wallThickness <= 0) {
      newErrors.wallThickness = 'Required for tube profiles';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ code: true, nameI18n: true, outerDiameter: true, wallThickness: true });
    if (!validate()) return;
    onCreate({
      code: formData.code,
      nameI18n: formData.nameI18n,
      shape: formData.shape,
      form: formData.form,
      outerDiameter: formData.outerDiameter || undefined,
      wallThickness: formData.wallThickness || undefined,
      domain: formData.domain || undefined,
      isActive: formData.isActive,
    });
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
        shape: 'round',
        form: 'solid',
        outerDiameter: 0,
        wallThickness: 0,
        domain: '',
        isActive: true,
      });
      setErrors({});
      setTouched({});
    }
  }, [isOpen]);

  const shapes: ProfileShape[] = ['round', 'square', 'rectangular', 'polygon', 'c_channel', 'l_angle', 'i_beam', 't_beam', 'custom'];
  const forms: ProfileForm[] = ['solid', 'tube'];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Profile">
      <form onSubmit={handleSubmit} className="space-y-4">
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
              placeholder="round_solid_10"
            />
            {touched.code && errors.code && (
              <p className="text-xs text-red-500 mt-1">{errors.code}</p>
            )}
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
              value={formData.outerDiameter || ''}
              onChange={(e) => setFormData((f) => ({ ...f, outerDiameter: parseFloat(e.target.value) || 0 }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="10"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Wall Thickness (mm) {formData.form === 'tube' && '*'}
            </label>
            <input
              type="number"
              step="0.1"
              value={formData.wallThickness || ''}
              onChange={(e) => setFormData((f) => ({ ...f, wallThickness: parseFloat(e.target.value) || 0 }))}
              onBlur={() => handleBlur('wallThickness')}
              className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                touched.wallThickness && errors.wallThickness ? 'border-red-400 bg-red-50' : 'border-slate-200'
              } ${formData.form !== 'tube' ? 'bg-slate-50' : ''}`}
              disabled={formData.form !== 'tube'}
              placeholder="1"
            />
            {touched.wallThickness && errors.wallThickness && (
              <p className="text-xs text-red-500 mt-1">{errors.wallThickness}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="createProfileIsActive"
            checked={formData.isActive}
            onChange={(e) => setFormData((f) => ({ ...f, isActive: e.target.checked }))}
            className="rounded border-slate-300"
          />
          <label htmlFor="createProfileIsActive" className="text-sm text-slate-700">Active</label>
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

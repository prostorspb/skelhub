/**
 * Create Domain Modal
 *
 * Modal for creating new domains with validation.
 */

import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Modal } from './Modal';
import { I18nTextInput } from '../../ui/I18nTextInput';
import type { Domain, I18nText } from '../../../types/materials';

export interface CreateDomainModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (data: Omit<Domain, 'id' | 'createdAt'>) => void;
  loading?: boolean;
}

export function CreateDomainModal({ isOpen, onClose, onCreate, loading }: CreateDomainModalProps) {
  const [formData, setFormData] = useState({
    code: '',
    nameI18n: { en: '' } as I18nText,
    icon: '',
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

  useEffect(() => {
    if (isOpen) {
      setFormData({ code: '', nameI18n: { en: '' }, icon: '', isActive: true });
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
      icon: formData.icon || undefined,
      isActive: formData.isActive,
      sortOrder: 0,
    });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Domain">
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
              placeholder="furniture"
            />
            {touched.code && errors.code && (
              <p className="text-xs text-red-500 mt-1">{errors.code}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Icon (emoji)</label>
            <input
              type="text"
              value={formData.icon}
              onChange={(e) => setFormData((f) => ({ ...f, icon: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="chair emoji"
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

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={formData.isActive}
            onChange={(e) => setFormData((f) => ({ ...f, isActive: e.target.checked }))}
            className="rounded"
          />
          <span className="text-sm text-slate-700">Active</span>
        </label>

        <div className="flex justify-end gap-3 pt-4 border-t">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            Create
          </button>
        </div>
      </form>
    </Modal>
  );
}

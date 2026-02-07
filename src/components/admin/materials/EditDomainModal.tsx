/**
 * Edit Domain Modal
 *
 * Modal for editing existing domains.
 */

import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Modal } from './Modal';
import { I18nTextInput } from '../../ui/I18nTextInput';
import type { Domain, I18nText } from '../../../types/materials';

export interface EditDomainModalProps {
  isOpen: boolean;
  onClose: () => void;
  domain: Domain | null;
  onSave: (updates: Partial<Domain>) => void;
  loading?: boolean;
}

export function EditDomainModal({ isOpen, onClose, domain, onSave, loading }: EditDomainModalProps) {
  const [formData, setFormData] = useState({
    code: '',
    nameI18n: { en: '' } as I18nText,
    icon: '',
    isActive: true,
  });

  useEffect(() => {
    if (domain) {
      setFormData({
        code: domain.code,
        nameI18n: domain.nameI18n,
        icon: domain.icon || '',
        isActive: domain.isActive,
      });
    }
  }, [domain]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      code: formData.code,
      nameI18n: formData.nameI18n,
      icon: formData.icon || undefined,
      isActive: formData.isActive,
    });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Domain">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Code</label>
            <input
              type="text"
              value={formData.code}
              onChange={(e) => setFormData((f) => ({ ...f, code: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Icon (emoji)</label>
            <input
              type="text"
              value={formData.icon}
              onChange={(e) => setFormData((f) => ({ ...f, icon: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
        </div>

        <I18nTextInput
          value={formData.nameI18n}
          onChange={(nameI18n) => setFormData((f) => ({ ...f, nameI18n }))}
          label="Name"
          required={['en']}
        />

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
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
}

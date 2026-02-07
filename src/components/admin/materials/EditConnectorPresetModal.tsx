/**
 * Edit Connector Preset Modal
 *
 * Modal for editing existing connector presets.
 */

import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { Modal } from './Modal';
import type { Profile, ProfileConnectorPreset, ConnectorType } from '../../../types/materials';

export interface EditConnectorPresetModalProps {
  isOpen: boolean;
  onClose: () => void;
  preset: ProfileConnectorPreset | null;
  onSave: (updates: Partial<ProfileConnectorPreset>) => void;
  profiles: Profile[];
  loading?: boolean;
}

export function EditConnectorPresetModal({ isOpen, onClose, preset, onSave, profiles, loading }: EditConnectorPresetModalProps) {
  const [formData, setFormData] = useState({
    profileId: '',
    connectorType: 'rigid' as ConnectorType,
    insertionDepth: 10,
    gripLength: 8,
    neckLength: 5,
    chamferEntry: 1,
    chamferTransition: 0.5,
    tolerance: 0.2,
    interferenceFit: 0,
    transitionType: 'chamfer' as 'chamfer' | 'fillet' | 'none',
    isDefault: true,
    notes: '',
  });

  useEffect(() => {
    if (preset) {
      setFormData({
        profileId: preset.profileId,
        connectorType: preset.connectorType,
        insertionDepth: preset.insertionDepth,
        gripLength: preset.gripLength,
        neckLength: preset.neckLength,
        chamferEntry: preset.chamferEntry,
        chamferTransition: preset.chamferTransition,
        tolerance: preset.tolerance,
        interferenceFit: preset.interferenceFit,
        transitionType: preset.transitionType,
        isDefault: preset.isDefault,
        notes: preset.notes || '',
      });
    }
  }, [preset]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      profileId: formData.profileId,
      connectorType: formData.connectorType,
      insertionDepth: formData.insertionDepth,
      gripLength: formData.gripLength,
      neckLength: formData.neckLength,
      chamferEntry: formData.chamferEntry,
      chamferTransition: formData.chamferTransition,
      tolerance: formData.tolerance,
      interferenceFit: formData.interferenceFit,
      transitionType: formData.transitionType,
      isDefault: formData.isDefault,
      notes: formData.notes || undefined,
    });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Connector Preset">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Profile</label>
            <select
              value={formData.profileId}
              onChange={(e) => setFormData((f) => ({ ...f, profileId: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameI18n?.en || p.code}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Connector Type</label>
            <select
              value={formData.connectorType}
              onChange={(e) => setFormData((f) => ({ ...f, connectorType: e.target.value as ConnectorType }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            >
              <option value="rigid">Rigid</option>
              <option value="hinge">Hinge</option>
              <option value="ball">Ball Joint</option>
              <option value="arc">Arc</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Insertion Depth (mm)</label>
            <input
              type="number"
              step="0.1"
              value={formData.insertionDepth}
              onChange={(e) => setFormData((f) => ({ ...f, insertionDepth: parseFloat(e.target.value) || 0 }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Grip Length (mm)</label>
            <input
              type="number"
              step="0.1"
              value={formData.gripLength}
              onChange={(e) => setFormData((f) => ({ ...f, gripLength: parseFloat(e.target.value) || 0 }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Neck Length (mm)</label>
            <input
              type="number"
              step="0.1"
              value={formData.neckLength}
              onChange={(e) => setFormData((f) => ({ ...f, neckLength: parseFloat(e.target.value) || 0 }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Tolerance (mm)</label>
            <input
              type="number"
              step="0.01"
              value={formData.tolerance}
              onChange={(e) => setFormData((f) => ({ ...f, tolerance: parseFloat(e.target.value) || 0 }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Chamfer Entry (mm)</label>
            <input
              type="number"
              step="0.1"
              value={formData.chamferEntry}
              onChange={(e) => setFormData((f) => ({ ...f, chamferEntry: parseFloat(e.target.value) || 0 }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Transition Type</label>
            <select
              value={formData.transitionType}
              onChange={(e) => setFormData((f) => ({ ...f, transitionType: e.target.value as 'chamfer' | 'fillet' | 'none' }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            >
              <option value="chamfer">Chamfer</option>
              <option value="fillet">Fillet</option>
              <option value="none">None</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={formData.isDefault}
            onChange={(e) => setFormData((f) => ({ ...f, isDefault: e.target.checked }))}
            className="rounded"
          />
          <span className="text-sm text-slate-700">Default preset for this profile</span>
        </label>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
          <input
            type="text"
            value={formData.notes}
            onChange={(e) => setFormData((f) => ({ ...f, notes: e.target.value }))}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            placeholder="Optional notes..."
          />
        </div>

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

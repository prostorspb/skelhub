/**
 * Create Product Modal
 *
 * Modal for creating new products with profile/material linking.
 */

import { useState, useEffect } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { Modal } from './Modal';
import type { Product, Profile, Material, Marketplace, ProductStatus, EndShape, EndSides } from '../../../types/materials';

export interface CreateProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (data: Partial<Product>, price?: { amount: number; currency: string }, profileId?: string, materialId?: string) => void;
  marketplaces: Marketplace[];
  profiles: Profile[];
  materials: Material[];
  loading?: boolean;
  initialData?: {
    url?: string;
    externalId?: string;
    marketplaceCode?: string;
    name?: string;
    price?: number;
    currency?: string;
  };
}

export function CreateProductModal({ isOpen, onClose, onCreate, marketplaces, profiles, materials, loading, initialData }: CreateProductModalProps) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    url: '',
    externalId: '',
    marketplaceId: '',
    profileId: '',
    materialId: '',
    thumbnailUrl: '',
    lengthMm: 0,
    packQuantity: 1,
    status: 'active' as ProductStatus,
    price: 0,
    currency: 'USD',
    // End type fields
    endShape: 'flat' as EndShape,
    endSides: 'none' as EndSides,
    taperLengthMm: 0,
  });

  useEffect(() => {
    if (isOpen) {
      // Find marketplace ID by code if initialData has marketplaceCode
      let marketplaceId = marketplaces[0]?.id || '';
      if (initialData?.marketplaceCode) {
        const found = marketplaces.find(m => m.code === initialData.marketplaceCode);
        if (found) marketplaceId = found.id;
      }

      setFormData({
        name: initialData?.name || '',
        description: '',
        url: initialData?.url || '',
        externalId: initialData?.externalId || '',
        marketplaceId,
        profileId: '',
        materialId: '',
        thumbnailUrl: '',
        lengthMm: 0,
        packQuantity: 1,
        status: 'active',
        price: initialData?.price || 0,
        currency: initialData?.currency || 'USD',
        endShape: 'flat',
        endSides: 'none',
        taperLengthMm: 0,
      });
    }
  }, [isOpen, marketplaces, initialData]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate(
      {
        name: formData.name,
        description: formData.description || undefined,
        url: formData.url,
        externalId: formData.externalId,
        marketplaceId: formData.marketplaceId,
        thumbnailUrl: formData.thumbnailUrl || undefined,
        imageUrls: formData.thumbnailUrl ? [formData.thumbnailUrl] : [],
        lengthMm: formData.lengthMm || undefined,
        packQuantity: formData.packQuantity,
        status: formData.status,
        // End type fields
        endShape: formData.endSides !== 'none' ? formData.endShape : undefined,
        endSides: formData.endSides !== 'none' ? formData.endSides : undefined,
        taperLengthMm: formData.endSides !== 'none' && formData.endShape !== 'flat' ? formData.taperLengthMm || undefined : undefined,
      },
      formData.price > 0 ? { amount: formData.price, currency: formData.currency } : undefined,
      formData.profileId || undefined,
      formData.materialId || undefined
    );
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Product">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Name & URL */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Name *</label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData((f) => ({ ...f, name: e.target.value }))}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Bamboo Rods 6mm x 30cm"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">URL *</label>
          <input
            type="url"
            value={formData.url}
            onChange={(e) => setFormData((f) => ({ ...f, url: e.target.value }))}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="https://ozon.ru/product/..."
            required
          />
        </div>

        {/* Marketplace & External ID */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Marketplace *</label>
            <select
              value={formData.marketplaceId}
              onChange={(e) => setFormData((f) => ({ ...f, marketplaceId: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            >
              <option value="">Select...</option>
              {marketplaces.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">External ID</label>
            <input
              type="text"
              value={formData.externalId}
              onChange={(e) => setFormData((f) => ({ ...f, externalId: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="123456789"
            />
          </div>
        </div>

        {/* Profile & Material - link to MaterialProfile */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Profile
              <span className="text-slate-400 font-normal ml-1">(rod shape)</span>
            </label>
            <select
              value={formData.profileId}
              onChange={(e) => setFormData((f) => ({ ...f, profileId: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">— not selected —</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameI18n.ru || p.nameI18n.en || p.code} ({p.outerDiameter}mm)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Material
              <span className="text-slate-400 font-normal ml-1">(material type)</span>
            </label>
            <select
              value={formData.materialId}
              onChange={(e) => setFormData((f) => ({ ...f, materialId: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">— not selected —</option>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nameI18n.ru || m.nameI18n.en || m.code}
                </option>
              ))}
            </select>
          </div>
        </div>
        {formData.profileId && formData.materialId && (
          <p className="text-xs text-green-600 -mt-2">
            Product will be linked to profile and material
          </p>
        )}

        {/* Price */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Price</label>
            <input
              type="number"
              step="0.01"
              value={formData.price || ''}
              onChange={(e) => setFormData((f) => ({ ...f, price: parseFloat(e.target.value) || 0 }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="9.99"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Currency</label>
            <select
              value={formData.currency}
              onChange={(e) => setFormData((f) => ({ ...f, currency: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="USD">USD ($)</option>
              <option value="RUB">RUB</option>
              <option value="EUR">EUR</option>
            </select>
          </div>
        </div>

        {/* Specs */}
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Length (mm)</label>
            <input
              type="number"
              value={formData.lengthMm || ''}
              onChange={(e) => setFormData((f) => ({ ...f, lengthMm: parseInt(e.target.value) || 0 }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="300"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Pack Qty</label>
            <input
              type="number"
              value={formData.packQuantity}
              onChange={(e) => setFormData((f) => ({ ...f, packQuantity: parseInt(e.target.value) || 1 }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              min="1"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
            <select
              value={formData.status}
              onChange={(e) => setFormData((f) => ({ ...f, status: e.target.value as ProductStatus }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="active">Active</option>
              <option value="out_of_stock">Out of Stock</option>
              <option value="discontinued">Discontinued</option>
            </select>
          </div>
        </div>

        {/* End Type */}
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              End Sides
              <span className="text-slate-400 font-normal ml-1">(ends)</span>
            </label>
            <select
              value={formData.endSides}
              onChange={(e) => setFormData((f) => ({ ...f, endSides: e.target.value as EndSides }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="none">No processing</option>
              <option value="one">One side</option>
              <option value="both">Both sides</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              End Shape
              <span className="text-slate-400 font-normal ml-1">(shape)</span>
            </label>
            <select
              value={formData.endShape}
              onChange={(e) => setFormData((f) => ({ ...f, endShape: e.target.value as EndShape }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={formData.endSides === 'none'}
            >
              <option value="flat">Flat</option>
              <option value="rounded">Rounded</option>
              <option value="pointed">Pointed</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Taper (mm)
              <span className="text-slate-400 font-normal ml-1">(length)</span>
            </label>
            <input
              type="number"
              step="0.1"
              value={formData.taperLengthMm || ''}
              onChange={(e) => setFormData((f) => ({ ...f, taperLengthMm: parseFloat(e.target.value) || 0 }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="10"
              disabled={formData.endSides === 'none' || formData.endShape === 'flat'}
            />
          </div>
        </div>

        {/* Image URL */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Image URL</label>
          <input
            type="url"
            value={formData.thumbnailUrl}
            onChange={(e) => setFormData((f) => ({ ...f, thumbnailUrl: e.target.value }))}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="https://..."
          />
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
          <textarea
            value={formData.description}
            onChange={(e) => setFormData((f) => ({ ...f, description: e.target.value }))}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            rows={2}
            placeholder="Optional description..."
          />
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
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

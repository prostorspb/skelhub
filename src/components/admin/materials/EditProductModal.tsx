/**
 * Edit Product Modal
 *
 * Modal for editing existing products.
 */

import { useState, useEffect } from 'react';
import { Loader2, Save } from 'lucide-react';
import { Modal } from './Modal';
import type { Product, Marketplace, ProductStatus, EndShape, EndSides } from '../../../types/materials';

export interface EditProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  onSave: (id: string, data: Partial<Product>) => void;
  marketplaces: Marketplace[];
  loading?: boolean;
}

export function EditProductModal({ isOpen, onClose, product, onSave, marketplaces, loading }: EditProductModalProps) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    url: '',
    externalId: '',
    marketplaceId: '',
    thumbnailUrl: '',
    lengthMm: 0,
    packQuantity: 1,
    status: 'active' as ProductStatus,
    // End type fields
    endShape: 'flat' as EndShape,
    endSides: 'none' as EndSides,
    taperLengthMm: 0,
  });

  useEffect(() => {
    if (product) {
      setFormData({
        name: product.name,
        description: product.description || '',
        url: product.url,
        externalId: product.externalId,
        marketplaceId: product.marketplaceId,
        thumbnailUrl: product.thumbnailUrl || '',
        lengthMm: product.lengthMm || 0,
        packQuantity: product.packQuantity,
        status: product.status,
        endShape: product.endShape || 'flat',
        endSides: product.endSides || 'none',
        taperLengthMm: product.taperLengthMm || 0,
      });
    }
  }, [product]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (product) {
      onSave(product.id, {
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
      });
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Product">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Name *</label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData((f) => ({ ...f, name: e.target.value }))}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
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
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Marketplace</label>
            <select
              value={formData.marketplaceId}
              onChange={(e) => setFormData((f) => ({ ...f, marketplaceId: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {marketplaces.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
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

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Length (mm)</label>
            <input
              type="number"
              value={formData.lengthMm || ''}
              onChange={(e) => setFormData((f) => ({ ...f, lengthMm: parseInt(e.target.value) || 0 }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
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
        </div>

        {/* End Type */}
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">End Sides</label>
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
            <label className="block text-sm font-medium text-slate-700 mb-1">End Shape</label>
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
            <label className="block text-sm font-medium text-slate-700 mb-1">Taper (mm)</label>
            <input
              type="number"
              step="0.1"
              value={formData.taperLengthMm || ''}
              onChange={(e) => setFormData((f) => ({ ...f, taperLengthMm: parseFloat(e.target.value) || 0 }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={formData.endSides === 'none' || formData.endShape === 'flat'}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Image URL</label>
          <input
            type="url"
            value={formData.thumbnailUrl}
            onChange={(e) => setFormData((f) => ({ ...f, thumbnailUrl: e.target.value }))}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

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
            <Save size={16} />
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
}

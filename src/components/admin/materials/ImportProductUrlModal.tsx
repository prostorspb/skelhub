/**
 * Import Product URL Modal
 *
 * Modal for importing products from marketplace URLs.
 */

import { useState, useEffect } from 'react';
import { Loader2, Globe } from 'lucide-react';
import { Modal } from './Modal';
import type { Product } from '../../../types/materials';

export interface ImportProductUrlModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (url: string) => void;
  loading?: boolean;
  parsedData?: { product?: Partial<Product>; marketplace?: string };
}

export function ImportProductUrlModal({ isOpen, onClose, onImport, loading, parsedData }: ImportProductUrlModalProps) {
  const [url, setUrl] = useState('');

  useEffect(() => {
    if (isOpen) {
      setUrl('');
    }
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (url.trim()) {
      onImport(url.trim());
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Import Product from URL">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Product URL</label>
          <input
            id="product-url-input"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="https://ozon.ru/product/... or https://amazon.com/dp/..."
            required
            autoFocus
          />
          <p className="text-xs text-slate-500 mt-1">
            Supported: Ozon, Wildberries, Amazon, AliExpress, Yandex Market
          </p>
        </div>

        {parsedData?.product && (
          <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-sm font-medium text-green-800">Detected:</p>
            <p className="text-sm text-green-700">
              Marketplace: {parsedData.marketplace || 'Unknown'}
            </p>
            {parsedData.product.externalId && (
              <p className="text-sm text-green-700">
                Product ID: {parsedData.product.externalId}
              </p>
            )}
          </div>
        )}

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
            disabled={loading || !url.trim()}
            className="px-4 py-2 text-sm bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 flex items-center gap-2"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            <Globe size={16} />
            Parse URL
          </button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * Bulk Delete Confirm Modal
 *
 * Confirmation dialog for bulk item deletion.
 */

import { AlertCircle, Loader2 } from 'lucide-react';
import { Modal } from './Modal';

export interface BulkDeleteConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  count: number;
  itemType: string;
  loading?: boolean;
}

export function BulkDeleteConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  count,
  itemType,
  loading,
}: BulkDeleteConfirmModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Delete ${count} ${itemType}s`}>
      <div className="space-y-4">
        <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="text-red-500 flex-shrink-0 mt-0.5" size={20} />
          <div>
            <p className="font-medium text-red-800">This action cannot be undone</p>
            <p className="text-sm text-red-600 mt-1">
              Are you sure you want to delete <strong>{count} {itemType}s</strong>?
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <button
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 flex items-center gap-2"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            Delete {count} items
          </button>
        </div>
      </div>
    </Modal>
  );
}

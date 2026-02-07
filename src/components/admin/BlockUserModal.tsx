/**
 * Block User Modal
 *
 * Modal for blocking a user with a reason.
 */

import { useState } from 'react';
import { X, Ban, AlertTriangle, Loader2 } from 'lucide-react';
import { useAdminStore, useAdminUsers } from '../../stores/adminStore';
import { useUIStore } from '../../stores/uiStore';

export function BlockUserModal() {
  const blockModalOpen = useAdminStore((s) => s.blockModalOpen);
  const blockModalUserId = useAdminStore((s) => s.blockModalUserId);
  const closeBlockModal = useAdminStore((s) => s.closeBlockModal);
  const { selectedUser, blockUserAction } = useAdminUsers();

  const t = useUIStore((s) => s.t);
  const T = t();

  const [reason, setReason] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!blockModalOpen || !blockModalUserId) {
    return null;
  }

  const handleBlock = async () => {
    if (!reason.trim()) {
      setError(T.admin?.reasonRequired || 'Please provide a reason for blocking');
      return;
    }

    setIsLoading(true);
    setError(null);

    const result = await blockUserAction(blockModalUserId, reason.trim());

    if (!result.success) {
      setError(result.error || 'Failed to block user');
      setIsLoading(false);
    } else {
      // Modal will be closed by the action
      setReason('');
    }
  };

  const handleClose = () => {
    setReason('');
    setError(null);
    closeBlockModal();
  };

  const userName = selectedUser?.displayName || selectedUser?.email?.split('@')[0] || 'User';

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 z-50"
        onClick={handleClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          className="bg-white rounded-2xl shadow-xl w-full max-w-md"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                <Ban className="text-red-600" size={20} />
              </div>
              <div>
                <h2 className="font-semibold text-slate-800">
                  {T.admin?.blockUser || 'Block User'}
                </h2>
                <p className="text-sm text-slate-500">{userName}</p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors"
            >
              <X size={20} />
            </button>
          </div>

          {/* Content */}
          <div className="px-6 py-4 space-y-4">
            {/* Warning */}
            <div className="p-3 bg-amber-50 rounded-lg flex items-start gap-3">
              <AlertTriangle className="text-amber-500 flex-shrink-0 mt-0.5" size={18} />
              <div className="text-sm text-amber-700">
                <p className="font-medium mb-1">
                  {T.admin?.blockWarningTitle || 'This action will:'}
                </p>
                <ul className="list-disc list-inside space-y-1 text-amber-600">
                  <li>{T.admin?.blockWarning1 || 'Prevent the user from signing in'}</li>
                  <li>{T.admin?.blockWarning2 || 'Revoke access to their account'}</li>
                  <li>{T.admin?.blockWarning3 || 'Be logged in the audit trail'}</li>
                </ul>
              </div>
            </div>

            {/* Reason input */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                {T.admin?.blockReason || 'Reason for blocking'} *
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={T.admin?.blockReasonPlaceholder || 'Enter the reason for blocking this user...'}
                rows={3}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-red-500 focus:ring-1 focus:ring-red-500 outline-none text-sm resize-none"
              />
            </div>

            {/* Error */}
            {error && (
              <p className="text-sm text-red-600">{error}</p>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              onClick={handleClose}
              disabled={isLoading}
              className="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100 font-medium transition-colors"
            >
              {T.admin?.cancel || 'Cancel'}
            </button>
            <button
              onClick={handleBlock}
              disabled={isLoading || !reason.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  {T.admin?.blocking || 'Blocking...'}
                </>
              ) : (
                <>
                  <Ban size={18} />
                  {T.admin?.confirmBlock || 'Block User'}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

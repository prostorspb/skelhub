/**
 * User Details
 *
 * Side panel showing selected user details and actions.
 */

import { User, Mail, Calendar, Ban, CheckCircle, AlertTriangle } from 'lucide-react';
import { useAdminUsers, useAdminStore } from '../../stores/adminStore';
import { useUIStore } from '../../stores/uiStore';
import { RoleSelector } from './RoleSelector';
import { generateAvatarUrl } from '../../types/auth';

export function UserDetails() {
  const {
    selectedUser,
    selectedUserLoading,
    unblockUserAction,
    canModifySelectedUser,
  } = useAdminUsers();
  const openBlockModal = useAdminStore((s) => s.openBlockModal);

  const t = useUIStore((s) => s.t);
  const T = t();

  if (!selectedUser) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 text-center">
        <User className="w-12 h-12 text-slate-300 mx-auto mb-4" />
        <p className="text-slate-500">
          {T.admin?.selectUser || 'Select a user to view details'}
        </p>
      </div>
    );
  }

  if (selectedUserLoading) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        <div className="animate-pulse space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-16 h-16 rounded-full bg-slate-200" />
            <div className="flex-1">
              <div className="h-5 bg-slate-200 rounded w-32 mb-2" />
              <div className="h-4 bg-slate-200 rounded w-48" />
            </div>
          </div>
          <div className="h-4 bg-slate-200 rounded w-full" />
          <div className="h-4 bg-slate-200 rounded w-3/4" />
        </div>
      </div>
    );
  }

  const avatarUrl = selectedUser.avatarUrl || generateAvatarUrl(selectedUser.email);
  const displayName = selectedUser.displayName || selectedUser.email.split('@')[0];
  const canModify = canModifySelectedUser();

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleUnblock = async () => {
    if (!selectedUser) return;
    await unblockUserAction(selectedUser.id);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
      {/* Header */}
      <div className="p-4 border-b border-slate-100">
        <div className="flex items-start gap-4">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName}
              className="w-16 h-16 rounded-full"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-slate-200 flex items-center justify-center">
              <User size={24} className="text-slate-500" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-slate-800 truncate">{displayName}</h3>
            <p className="text-sm text-slate-500 truncate">{selectedUser.email}</p>
            <div className="mt-2">
              <RoleSelector user={selectedUser} disabled={!canModify} />
            </div>
          </div>
        </div>
      </div>

      {/* Details */}
      <div className="p-4 space-y-3">
        <DetailRow
          icon={<Mail size={16} />}
          label={T.admin?.email || 'Email'}
          value={selectedUser.email}
        />
        <DetailRow
          icon={<Calendar size={16} />}
          label={T.admin?.joined || 'Joined'}
          value={formatDate(selectedUser.createdAt)}
        />
        <DetailRow
          icon={<Calendar size={16} />}
          label={T.admin?.lastUpdated || 'Updated'}
          value={formatDate(selectedUser.updatedAt)}
        />

        {/* Status */}
        <div className="pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2 text-sm">
            {selectedUser.isBlocked ? (
              <>
                <Ban className="text-red-500" size={16} />
                <span className="text-red-600 font-medium">
                  {T.admin?.blocked || 'Blocked'}
                </span>
              </>
            ) : (
              <>
                <CheckCircle className="text-green-500" size={16} />
                <span className="text-green-600 font-medium">
                  {T.admin?.active || 'Active'}
                </span>
              </>
            )}
          </div>

          {/* Block info */}
          {selectedUser.isBlocked && selectedUser.blockedReason && (
            <div className="mt-2 p-3 bg-red-50 rounded-lg text-sm">
              <div className="flex items-start gap-2">
                <AlertTriangle className="text-red-500 mt-0.5 flex-shrink-0" size={16} />
                <div>
                  <p className="text-red-700 font-medium mb-1">
                    {T.admin?.blockReason || 'Reason'}:
                  </p>
                  <p className="text-red-600">{selectedUser.blockedReason}</p>
                  {selectedUser.blockedAt && (
                    <p className="text-red-500 text-xs mt-1">
                      {formatDate(selectedUser.blockedAt)}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      {canModify && (
        <div className="p-4 border-t border-slate-100 space-y-2">
          {selectedUser.isBlocked ? (
            <button
              onClick={handleUnblock}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-green-50 hover:bg-green-100 text-green-700 font-medium transition-colors"
            >
              <CheckCircle size={18} />
              {T.admin?.unblock || 'Unblock User'}
            </button>
          ) : (
            <button
              onClick={() => openBlockModal(selectedUser.id)}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-medium transition-colors"
            >
              <Ban size={18} />
              {T.admin?.block || 'Block User'}
            </button>
          )}
        </div>
      )}

      {/* Can't modify notice */}
      {!canModify && (
        <div className="p-4 border-t border-slate-100">
          <p className="text-xs text-slate-400 text-center">
            {T.admin?.cannotModify || 'You cannot modify this user'}
          </p>
        </div>
      )}
    </div>
  );
}

// Detail row component
interface DetailRowProps {
  icon: React.ReactNode;
  label: string;
  value: string;
}

function DetailRow({ icon, label, value }: DetailRowProps) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-slate-400">{icon}</span>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-slate-400">{label}</p>
        <p className="text-sm text-slate-700 truncate">{value}</p>
      </div>
    </div>
  );
}

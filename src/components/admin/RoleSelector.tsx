/**
 * Role Selector
 *
 * Dropdown for changing a user's role.
 */

import { useState } from 'react';
import { ChevronDown, Shield, Check, Loader2 } from 'lucide-react';
import { useAdminUsers } from '../../stores/adminStore';
import type { UserRole, AdminUser } from '../../services/adminService';

interface RoleSelectorProps {
  user: AdminUser;
  disabled?: boolean;
}

export function RoleSelector({ user, disabled }: RoleSelectorProps) {
  const { changeUserRole, getAssignableRolesForCurrent } = useAdminUsers();

  const [isOpen, setIsOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const assignableRoles = getAssignableRolesForCurrent();
  const canChangeRole = !disabled && assignableRoles.length > 0 && assignableRoles.includes(user.role);

  const roleLabels: Record<UserRole, string> = {
    admin: 'Admin',
    moderator: 'Moderator',
    partner: 'Partner',
    user: 'User',
  };

  const roleColors: Record<UserRole, string> = {
    admin: 'text-red-600',
    moderator: 'text-blue-600',
    partner: 'text-purple-600',
    user: 'text-slate-600',
  };

  const roleBgColors: Record<UserRole, string> = {
    admin: 'bg-red-50',
    moderator: 'bg-blue-50',
    partner: 'bg-purple-50',
    user: 'bg-slate-50',
  };

  const handleRoleChange = async (newRole: UserRole) => {
    if (newRole === user.role) {
      setIsOpen(false);
      return;
    }

    setIsUpdating(true);
    setError(null);

    const result = await changeUserRole(user.id, newRole);

    if (!result.success) {
      setError(result.error || 'Failed to change role');
    }

    setIsUpdating(false);
    setIsOpen(false);
  };

  return (
    <div className="relative">
      <button
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled || isUpdating}
        className={`
          inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors
          ${roleBgColors[user.role]} ${roleColors[user.role]}
          ${!disabled && !isUpdating ? 'hover:opacity-80 cursor-pointer' : 'cursor-default'}
        `}
      >
        <Shield size={14} />
        <span>{roleLabels[user.role]}</span>
        {canChangeRole && !isUpdating && (
          <ChevronDown size={14} className={isOpen ? 'rotate-180' : ''} />
        )}
        {isUpdating && <Loader2 size={14} className="animate-spin" />}
      </button>

      {/* Dropdown */}
      {isOpen && canChangeRole && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />

          {/* Menu */}
          <div className="absolute left-0 top-full mt-1 w-40 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-50">
            {assignableRoles.map((role) => (
              <button
                key={role}
                onClick={() => handleRoleChange(role)}
                className={`
                  w-full flex items-center justify-between px-3 py-2 text-sm transition-colors
                  ${role === user.role ? 'bg-slate-50' : 'hover:bg-slate-50'}
                  ${roleColors[role]}
                `}
              >
                <div className="flex items-center gap-2">
                  <Shield size={14} />
                  <span>{roleLabels[role]}</span>
                </div>
                {role === user.role && <Check size={14} />}
              </button>
            ))}
          </div>
        </>
      )}

      {/* Error message */}
      {error && (
        <p className="text-xs text-red-600 mt-1">{error}</p>
      )}
    </div>
  );
}

/**
 * Users Table
 *
 * Displays a paginated, filterable table of users.
 */

import { Search, ChevronLeft, ChevronRight, User, Ban, Shield } from 'lucide-react';
import { useAdminUsers } from '../../stores/adminStore';
import { useUIStore } from '../../stores/uiStore';
import type { UserRole, AdminUser } from '../../services/adminService';
import { generateAvatarUrl } from '../../types/auth';

export function UsersTable() {
  const {
    users,
    usersTotal,
    usersPage,
    usersTotalPages,
    usersLoading,
    userFilters,
    selectedUser,
    setUserFilters,
    setUsersPage,
    selectUser,
  } = useAdminUsers();

  const t = useUIStore((s) => s.t);
  const T = t();

  const getRoleBadge = (role: UserRole) => {
    const colors: Record<UserRole, string> = {
      admin: 'bg-red-100 text-red-700',
      moderator: 'bg-blue-100 text-blue-700',
      partner: 'bg-purple-100 text-purple-700',
      user: 'bg-slate-100 text-slate-700',
    };

    return (
      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${colors[role]}`}>
        {role}
      </span>
    );
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div>
      {/* Filters */}
      <div className="p-4 border-b border-slate-100 flex flex-wrap gap-3">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder={T.admin?.searchUsers || 'Search users...'}
            value={userFilters.search || ''}
            onChange={(e) => setUserFilters({ search: e.target.value })}
            className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none text-sm"
          />
        </div>

        {/* Role filter */}
        <select
          value={userFilters.role || 'all'}
          onChange={(e) => setUserFilters({ role: e.target.value as UserRole | 'all' })}
          className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
        >
          <option value="all">{T.admin?.allRoles || 'All Roles'}</option>
          <option value="admin">Admin</option>
          <option value="moderator">Moderator</option>
          <option value="partner">Partner</option>
          <option value="user">User</option>
        </select>

        {/* Status filter */}
        <select
          value={userFilters.blocked || 'all'}
          onChange={(e) => setUserFilters({ blocked: e.target.value as 'all' | 'blocked' | 'active' })}
          className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
        >
          <option value="all">{T.admin?.allStatus || 'All Status'}</option>
          <option value="active">{T.admin?.active || 'Active'}</option>
          <option value="blocked">{T.admin?.blocked || 'Blocked'}</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-100">
              <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                {T.admin?.user || 'User'}
              </th>
              <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                {T.admin?.role || 'Role'}
              </th>
              <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                {T.admin?.status || 'Status'}
              </th>
              <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                {T.admin?.joined || 'Joined'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {usersLoading && users.length === 0 ? (
              // Loading skeleton
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  <td colSpan={4} className="px-4 py-4">
                    <div className="animate-pulse flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-slate-200" />
                      <div className="flex-1">
                        <div className="h-4 bg-slate-200 rounded w-32 mb-2" />
                        <div className="h-3 bg-slate-200 rounded w-48" />
                      </div>
                    </div>
                  </td>
                </tr>
              ))
            ) : users.length === 0 ? (
              // No results
              <tr>
                <td colSpan={4} className="px-4 py-12 text-center text-slate-500">
                  {T.admin?.noUsers || 'No users found'}
                </td>
              </tr>
            ) : (
              // User rows
              users.map((user) => (
                <UserRow
                  key={user.id}
                  user={user}
                  isSelected={selectedUser?.id === user.id}
                  onSelect={() => selectUser(user.id)}
                  getRoleBadge={getRoleBadge}
                  formatDate={formatDate}
                  T={T}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
        <div className="text-sm text-slate-500">
          {T.admin?.showing || 'Showing'} {users.length} {T.admin?.of || 'of'} {usersTotal}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setUsersPage(usersPage - 1)}
            disabled={usersPage <= 1}
            className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="text-sm text-slate-600">
            {usersPage} / {usersTotalPages || 1}
          </span>
          <button
            onClick={() => setUsersPage(usersPage + 1)}
            disabled={usersPage >= usersTotalPages}
            className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}

// User row component
interface UserRowProps {
  user: AdminUser;
  isSelected: boolean;
  onSelect: () => void;
  getRoleBadge: (role: UserRole) => React.ReactNode;
  formatDate: (date: string) => string;
  T: Record<string, unknown>;
}

function UserRow({ user, isSelected, onSelect, getRoleBadge, formatDate, T }: UserRowProps) {
  const avatarUrl = user.avatarUrl || generateAvatarUrl(user.email);
  const displayName = user.displayName || user.email.split('@')[0];

  return (
    <tr
      onClick={onSelect}
      className={`
        cursor-pointer transition-colors
        ${isSelected ? 'bg-blue-50' : 'hover:bg-slate-50'}
      `}
    >
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName}
              className="w-8 h-8 rounded-full"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center">
              <User size={16} className="text-slate-500" />
            </div>
          )}
          <div>
            <div className="font-medium text-slate-800 text-sm">{displayName}</div>
            <div className="text-xs text-slate-500">{user.email}</div>
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        {getRoleBadge(user.role)}
      </td>
      <td className="px-4 py-3">
        {user.isBlocked ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">
            <Ban size={12} />
            {(T.admin as Record<string, string>)?.blocked || 'Blocked'}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">
            <Shield size={12} />
            {(T.admin as Record<string, string>)?.active || 'Active'}
          </span>
        )}
      </td>
      <td className="px-4 py-3 text-sm text-slate-500">
        {formatDate(user.createdAt)}
      </td>
    </tr>
  );
}

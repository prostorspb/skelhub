/**
 * Users Tab
 *
 * Main users management tab with table and details panel.
 */

import { useEffect } from 'react';
import { Users, RefreshCw, BarChart3 } from 'lucide-react';
import { useAdminStore, useAdminUsers } from '../../stores/adminStore';
import { useUIStore } from '../../stores/uiStore';
import { UsersTable } from './UsersTable';
import { UserDetails } from './UserDetails';

export function UsersTab() {
  const { usersLoading, loadUsers } = useAdminUsers();
  const stats = useAdminStore((s) => s.stats);
  const statsLoading = useAdminStore((s) => s.statsLoading);

  const t = useUIStore((s) => s.t);
  const T = t();

  // Load users when tab mounts
  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label={T.admin?.totalUsers || 'Total Users'}
          value={stats?.totalUsers ?? '-'}
          icon={<Users size={20} />}
          loading={statsLoading}
        />
        <StatCard
          label={T.admin?.activeUsers || 'Active'}
          value={stats?.activeUsers ?? '-'}
          icon={<BarChart3 size={20} />}
          color="green"
          loading={statsLoading}
        />
        <StatCard
          label={T.admin?.blockedUsers || 'Blocked'}
          value={stats?.blockedUsers ?? '-'}
          icon={<Users size={20} />}
          color="red"
          loading={statsLoading}
        />
        <StatCard
          label={T.admin?.admins || 'Admins'}
          value={stats?.byRole.admin ?? '-'}
          icon={<Users size={20} />}
          color="blue"
          loading={statsLoading}
        />
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Users Table */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
              <h2 className="font-semibold text-slate-800">
                {T.admin?.usersList || 'Users'}
              </h2>
              <button
                onClick={() => loadUsers()}
                disabled={usersLoading}
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors disabled:opacity-50"
                title={T.admin?.refresh || 'Refresh'}
              >
                <RefreshCw size={18} className={usersLoading ? 'animate-spin' : ''} />
              </button>
            </div>
            <UsersTable />
          </div>
        </div>

        {/* User Details Panel */}
        <div className="lg:col-span-1">
          <UserDetails />
        </div>
      </div>
    </div>
  );
}

// Stat card component
interface StatCardProps {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  color?: 'default' | 'green' | 'red' | 'blue';
  loading?: boolean;
}

function StatCard({ label, value, icon, color = 'default', loading }: StatCardProps) {
  const colorClasses = {
    default: 'bg-slate-50 text-slate-600',
    green: 'bg-green-50 text-green-600',
    red: 'bg-red-50 text-red-600',
    blue: 'bg-blue-50 text-blue-600',
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4">
      <div className="flex items-center justify-between mb-2">
        <span className={`p-2 rounded-lg ${colorClasses[color]}`}>
          {icon}
        </span>
      </div>
      <div className="text-2xl font-bold text-slate-800">
        {loading ? '...' : value}
      </div>
      <div className="text-sm text-slate-500">{label}</div>
    </div>
  );
}

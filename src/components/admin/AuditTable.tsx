/**
 * Audit Table
 *
 * Displays a paginated, filterable table of audit log entries.
 */

import {
  Ban,
  CheckCircle,
  Shield,
  Trash2,
  UserX,
  LogIn,
  Activity,
  ChevronLeft,
  ChevronRight,
  Filter,
} from 'lucide-react';
import { useAdminAudit } from '../../stores/adminStore';
import { useUIStore } from '../../stores/uiStore';
import type { AuditAction, AuditLogEntry } from '../../services/auditService';
import { formatAuditLogMessage, getActionSeverity } from '../../services/auditService';

export function AuditTable() {
  const {
    auditLogs,
    auditTotal,
    auditPage,
    auditTotalPages,
    auditLoading,
    auditFilters,
    setAuditFilters,
    setAuditPage,
  } = useAdminAudit();

  const t = useUIStore((s) => s.t);
  const T = t();

  const getActionIcon = (action: AuditAction) => {
    const icons: Record<AuditAction, React.ReactNode> = {
      block_user: <Ban size={16} />,
      unblock_user: <CheckCircle size={16} />,
      change_role: <Shield size={16} />,
      delete_project: <Trash2 size={16} />,
      delete_user: <UserX size={16} />,
      admin_login: <LogIn size={16} />,
    };
    return icons[action] || <Activity size={16} />;
  };

  const getSeverityColor = (action: AuditAction) => {
    const severity = getActionSeverity(action);
    const colors = {
      low: 'bg-slate-100 text-slate-600',
      medium: 'bg-blue-100 text-blue-600',
      high: 'bg-amber-100 text-amber-600',
      critical: 'bg-red-100 text-red-600',
    };
    return colors[severity];
  };

  const formatTimestamp = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    // Relative time for recent entries
    if (diffMins < 1) return T.admin?.justNow || 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;

    // Full date for older entries
    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const actionLabels: Record<AuditAction, string> = {
    block_user: T.admin?.actionBlock || 'Block User',
    unblock_user: T.admin?.actionUnblock || 'Unblock User',
    change_role: T.admin?.actionChangeRole || 'Change Role',
    delete_project: T.admin?.actionDeleteProject || 'Delete Project',
    delete_user: T.admin?.actionDeleteUser || 'Delete User',
    admin_login: T.admin?.actionLogin || 'Admin Login',
  };

  return (
    <div>
      {/* Filters */}
      <div className="p-4 border-b border-slate-100 flex flex-wrap gap-3">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Filter size={16} />
          <span>{T.admin?.filterBy || 'Filter by'}:</span>
        </div>

        {/* Action filter */}
        <select
          value={auditFilters.action || 'all'}
          onChange={(e) => setAuditFilters({ action: e.target.value as AuditAction | 'all' })}
          className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
        >
          <option value="all">{T.admin?.allActions || 'All Actions'}</option>
          <option value="block_user">{actionLabels.block_user}</option>
          <option value="unblock_user">{actionLabels.unblock_user}</option>
          <option value="change_role">{actionLabels.change_role}</option>
          <option value="delete_project">{actionLabels.delete_project}</option>
          <option value="delete_user">{actionLabels.delete_user}</option>
          <option value="admin_login">{actionLabels.admin_login}</option>
        </select>

        {/* Sort order */}
        <select
          value={auditFilters.sortOrder || 'desc'}
          onChange={(e) => setAuditFilters({ sortOrder: e.target.value as 'asc' | 'desc' })}
          className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
        >
          <option value="desc">{T.admin?.newest || 'Newest First'}</option>
          <option value="asc">{T.admin?.oldest || 'Oldest First'}</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-100">
              <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                {T.admin?.action || 'Action'}
              </th>
              <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                {T.admin?.details || 'Details'}
              </th>
              <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                {T.admin?.actor || 'Actor'}
              </th>
              <th className="text-left px-4 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                {T.admin?.timestamp || 'Time'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {auditLoading && auditLogs.length === 0 ? (
              // Loading skeleton
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  <td colSpan={4} className="px-4 py-4">
                    <div className="animate-pulse flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-slate-200" />
                      <div className="flex-1">
                        <div className="h-4 bg-slate-200 rounded w-48 mb-2" />
                        <div className="h-3 bg-slate-200 rounded w-32" />
                      </div>
                    </div>
                  </td>
                </tr>
              ))
            ) : auditLogs.length === 0 ? (
              // No results
              <tr>
                <td colSpan={4} className="px-4 py-12 text-center text-slate-500">
                  {T.admin?.noAuditLogs || 'No audit logs found'}
                </td>
              </tr>
            ) : (
              // Log rows
              auditLogs.map((log) => (
                <AuditRow
                  key={log.id}
                  log={log}
                  getActionIcon={getActionIcon}
                  getSeverityColor={getSeverityColor}
                  formatTimestamp={formatTimestamp}
                  actionLabels={actionLabels}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
        <div className="text-sm text-slate-500">
          {T.admin?.showing || 'Showing'} {auditLogs.length} {T.admin?.of || 'of'} {auditTotal}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setAuditPage(auditPage - 1)}
            disabled={auditPage <= 1}
            className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="text-sm text-slate-600">
            {auditPage} / {auditTotalPages || 1}
          </span>
          <button
            onClick={() => setAuditPage(auditPage + 1)}
            disabled={auditPage >= auditTotalPages}
            className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}

// Audit row component
interface AuditRowProps {
  log: AuditLogEntry;
  getActionIcon: (action: AuditAction) => React.ReactNode;
  getSeverityColor: (action: AuditAction) => string;
  formatTimestamp: (date: string) => string;
  actionLabels: Record<AuditAction, string>;
}

function AuditRow({
  log,
  getActionIcon,
  getSeverityColor,
  formatTimestamp,
  actionLabels,
}: AuditRowProps) {
  const message = formatAuditLogMessage(log);

  return (
    <tr className="hover:bg-slate-50">
      <td className="px-4 py-3">
        <span className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg text-sm font-medium ${getSeverityColor(log.action)}`}>
          {getActionIcon(log.action)}
          {actionLabels[log.action]}
        </span>
      </td>
      <td className="px-4 py-3">
        <p className="text-sm text-slate-700">{message}</p>
        {log.oldValue && log.newValue && (
          <p className="text-xs text-slate-400 mt-1">
            {log.oldValue} → {log.newValue}
          </p>
        )}
      </td>
      <td className="px-4 py-3">
        <div>
          <p className="text-sm text-slate-700">{log.actorEmail || log.actorId}</p>
          {log.actorRole && (
            <span className="text-xs text-slate-400">{log.actorRole}</span>
          )}
        </div>
      </td>
      <td className="px-4 py-3 text-sm text-slate-500 whitespace-nowrap">
        {formatTimestamp(log.createdAt)}
      </td>
    </tr>
  );
}

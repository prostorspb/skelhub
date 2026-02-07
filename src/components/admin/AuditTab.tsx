/**
 * Audit Tab
 *
 * Displays audit logs for tracking admin actions.
 */

import { useEffect } from 'react';
import { FileText, RefreshCw } from 'lucide-react';
import { useAdminAudit } from '../../stores/adminStore';
import { useUIStore } from '../../stores/uiStore';
import { AuditTable } from './AuditTable';

export function AuditTab() {
  const { auditLoading, loadAuditLogs } = useAdminAudit();

  const t = useUIStore((s) => s.t);
  const T = t();

  // Load audit logs when tab mounts
  useEffect(() => {
    loadAuditLogs();
  }, [loadAuditLogs]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
            <FileText className="text-blue-600" size={20} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-800">
              {T.admin?.auditLog || 'Audit Log'}
            </h2>
            <p className="text-sm text-slate-500">
              {T.admin?.auditDescription || 'Track all administrative actions'}
            </p>
          </div>
        </div>
        <button
          onClick={() => loadAuditLogs()}
          disabled={auditLoading}
          className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors disabled:opacity-50"
          title={T.admin?.refresh || 'Refresh'}
        >
          <RefreshCw size={18} className={auditLoading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm">
        <AuditTable />
      </div>
    </div>
  );
}

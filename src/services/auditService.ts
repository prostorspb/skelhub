/**
 * Audit Service
 *
 * Provides audit logging functionality for tracking critical admin actions
 * like user blocking, role changes, and content deletion.
 */

import { getSupabase } from './supabaseClient';
import type { UserRole } from './adminService';

// ============================================
// Types
// ============================================

export type AuditAction =
  | 'block_user'
  | 'unblock_user'
  | 'change_role'
  | 'delete_project'
  | 'delete_user'
  | 'admin_login';

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorEmail: string | null;
  actorRole: UserRole | null;
  action: AuditAction;
  targetUserId: string | null;
  targetUserEmail: string | null;
  targetProjectId: string | null;
  details: Record<string, unknown>;
  oldValue: string | null;
  newValue: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface AuditLogParams {
  action: AuditAction;
  targetUserId?: string;
  targetUserEmail?: string;
  targetProjectId?: string;
  details?: Record<string, unknown>;
  oldValue?: string;
  newValue?: string;
}

export interface AuditLogListParams {
  page?: number;
  pageSize?: number;
  action?: AuditAction | 'all';
  actorId?: string;
  targetUserId?: string;
  fromDate?: string;
  toDate?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface AuditLogListResult {
  logs: AuditLogEntry[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// ============================================
// Audit Logging Functions
// ============================================

/**
 * Log an audit action to the database.
 */
export async function logAuditAction(params: AuditLogParams): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) {
    console.warn('[AuditService] Supabase not configured, skipping audit log');
    return false;
  }

  try {
    // Get current user info
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      console.warn('[AuditService] No authenticated user, skipping audit log');
      return false;
    }

    // Get current user's role
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('role, email')
      .eq('id', user.id)
      .single();

    // Prepare audit log entry
    const logEntry = {
      actor_id: user.id,
      actor_email: profile?.email || user.email,
      actor_role: profile?.role || null,
      action: params.action,
      target_user_id: params.targetUserId || null,
      target_user_email: params.targetUserEmail || null,
      target_project_id: params.targetProjectId || null,
      details: params.details || {},
      old_value: params.oldValue || null,
      new_value: params.newValue || null,
      // Note: IP address and user agent would typically be set by the server
      // In a client-only app, we can only get user agent
      user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
    };

    const { error } = await supabase
      .from('audit_logs')
      .insert(logEntry);

    if (error) {
      console.error('[AuditService] Failed to log audit action:', error);
      return false;
    }

    return true;
  } catch (e) {
    console.error('[AuditService] Error logging audit action:', e);
    return false;
  }
}

/**
 * Get a paginated list of audit logs.
 */
export async function getAuditLogs(
  params: AuditLogListParams = {}
): Promise<AuditLogListResult> {
  const supabase = getSupabase();
  if (!supabase) {
    return { logs: [], total: 0, page: 1, pageSize: 50, totalPages: 0 };
  }

  const {
    page = 1,
    pageSize = 50,
    action = 'all',
    actorId,
    targetUserId,
    fromDate,
    toDate,
    sortOrder = 'desc',
  } = params;

  try {
    // Build query
    let query = supabase
      .from('audit_logs')
      .select('*', { count: 'exact' });

    // Apply filters
    if (action !== 'all') {
      query = query.eq('action', action);
    }

    if (actorId) {
      query = query.eq('actor_id', actorId);
    }

    if (targetUserId) {
      query = query.eq('target_user_id', targetUserId);
    }

    if (fromDate) {
      query = query.gte('created_at', fromDate);
    }

    if (toDate) {
      query = query.lte('created_at', toDate);
    }

    // Apply sorting (always by created_at)
    query = query.order('created_at', { ascending: sortOrder === 'asc' });

    // Apply pagination
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    query = query.range(from, to);

    const { data, error, count } = await query;

    if (error) {
      console.error('[AuditService] Failed to get audit logs:', error);
      return { logs: [], total: 0, page, pageSize, totalPages: 0 };
    }

    // Map database rows to AuditLogEntry objects
    const logs: AuditLogEntry[] = (data || []).map((row) => ({
      id: row.id,
      actorId: row.actor_id,
      actorEmail: row.actor_email,
      actorRole: row.actor_role as UserRole | null,
      action: row.action as AuditAction,
      targetUserId: row.target_user_id,
      targetUserEmail: row.target_user_email,
      targetProjectId: row.target_project_id,
      details: row.details || {},
      oldValue: row.old_value,
      newValue: row.new_value,
      ipAddress: row.ip_address,
      userAgent: row.user_agent,
      createdAt: row.created_at,
    }));

    const total = count || 0;
    const totalPages = Math.ceil(total / pageSize);

    return { logs, total, page, pageSize, totalPages };
  } catch (e) {
    console.error('[AuditService] Error getting audit logs:', e);
    return { logs: [], total: 0, page, pageSize, totalPages: 0 };
  }
}

/**
 * Get audit logs for a specific user (as target).
 */
export async function getUserAuditHistory(userId: string): Promise<AuditLogEntry[]> {
  const result = await getAuditLogs({
    targetUserId: userId,
    pageSize: 100,
    sortOrder: 'desc',
  });
  return result.logs;
}

// ============================================
// Helper Functions
// ============================================

/**
 * Get a human-readable description of an audit action.
 */
export function getActionDescription(action: AuditAction): string {
  const descriptions: Record<AuditAction, string> = {
    block_user: 'Blocked user',
    unblock_user: 'Unblocked user',
    change_role: 'Changed user role',
    delete_project: 'Deleted project',
    delete_user: 'Deleted user account',
    admin_login: 'Admin panel login',
  };
  return descriptions[action] || action;
}

/**
 * Get the severity level of an audit action.
 */
export function getActionSeverity(action: AuditAction): 'low' | 'medium' | 'high' | 'critical' {
  const severities: Record<AuditAction, 'low' | 'medium' | 'high' | 'critical'> = {
    admin_login: 'low',
    change_role: 'medium',
    block_user: 'high',
    unblock_user: 'medium',
    delete_project: 'high',
    delete_user: 'critical',
  };
  return severities[action] || 'low';
}

/**
 * Format an audit log entry for display.
 */
export function formatAuditLogMessage(log: AuditLogEntry): string {
  const actor = log.actorEmail || log.actorId;
  const target = log.targetUserEmail || log.targetUserId;

  switch (log.action) {
    case 'block_user':
      return `${actor} blocked user ${target}${log.newValue ? `: "${log.newValue}"` : ''}`;
    case 'unblock_user':
      return `${actor} unblocked user ${target}`;
    case 'change_role':
      return `${actor} changed ${target}'s role from ${log.oldValue} to ${log.newValue}`;
    case 'delete_project':
      return `${actor} deleted project ${log.targetProjectId}`;
    case 'delete_user':
      return `${actor} deleted user account ${target}`;
    case 'admin_login':
      return `${actor} logged into admin panel`;
    default:
      return `${actor} performed ${log.action}`;
  }
}

/**
 * Get icon name for audit action.
 */
export function getActionIcon(action: AuditAction): string {
  const icons: Record<AuditAction, string> = {
    block_user: 'ban',
    unblock_user: 'check-circle',
    change_role: 'shield',
    delete_project: 'trash-2',
    delete_user: 'user-x',
    admin_login: 'log-in',
  };
  return icons[action] || 'activity';
}

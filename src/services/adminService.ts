/**
 * Admin Service
 *
 * Provides user management and role-based access control functionality
 * for the NodePrint admin panel.
 */

import { getSupabase } from './supabaseClient';

// ============================================
// Types
// ============================================

export type UserRole = 'admin' | 'moderator' | 'partner' | 'user';

export interface AdminUser {
  id: string;
  email: string;
  role: UserRole;
  displayName: string | null;
  avatarUrl: string | null;
  isBlocked: boolean;
  blockedAt: string | null;
  blockedBy: string | null;
  blockedReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  role?: UserRole | 'all';
  blocked?: 'all' | 'blocked' | 'active';
  sortBy?: 'email' | 'role' | 'created_at' | 'updated_at';
  sortOrder?: 'asc' | 'desc';
}

export interface UserListResult {
  users: AdminUser[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ActionResult {
  success: boolean;
  error?: string;
}

// Role hierarchy for permission checks (reserved for future use)
// const ROLE_HIERARCHY: Record<UserRole, number> = {
//   admin: 4,
//   moderator: 3,
//   partner: 2,
//   user: 1,
// };

// ============================================
// Role Checking Functions
// ============================================

/**
 * Get the current user's role from the database.
 */
export async function getCurrentUserRole(): Promise<UserRole | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await supabase
      .from('user_profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (error || !data) {
      console.error('[AdminService] Failed to get user role:', error);
      return null;
    }

    return data.role as UserRole;
  } catch (e) {
    console.error('[AdminService] Error getting user role:', e);
    return null;
  }
}

/**
 * Check if the current user is an admin.
 */
export async function isAdmin(): Promise<boolean> {
  const role = await getCurrentUserRole();
  return role === 'admin';
}

/**
 * Check if the current user is a moderator or above.
 */
export async function isModeratorOrAbove(): Promise<boolean> {
  const role = await getCurrentUserRole();
  return role === 'admin' || role === 'moderator';
}

/**
 * Check if the current user has access to the admin panel.
 */
export async function hasAdminAccess(): Promise<boolean> {
  return isModeratorOrAbove();
}

/**
 * Check if the current user can modify a target user based on role hierarchy.
 */
export function canModifyUser(currentRole: UserRole, targetRole: UserRole): boolean {
  // Admins can modify anyone except other admins
  if (currentRole === 'admin') {
    return targetRole !== 'admin';
  }

  // Moderators can only modify users and partners
  if (currentRole === 'moderator') {
    return targetRole === 'user' || targetRole === 'partner';
  }

  // Others cannot modify anyone
  return false;
}

/**
 * Get the roles that a user with the given role can assign.
 */
export function getAssignableRoles(currentRole: UserRole): UserRole[] {
  if (currentRole === 'admin') {
    return ['user', 'partner', 'moderator'];
  }
  if (currentRole === 'moderator') {
    return ['user', 'partner'];
  }
  return [];
}

// ============================================
// User Management Functions
// ============================================

/**
 * Get a paginated list of users for admin management.
 */
export async function getUsers(params: UserListParams = {}): Promise<UserListResult> {
  const supabase = getSupabase();
  if (!supabase) {
    return { users: [], total: 0, page: 1, pageSize: 20, totalPages: 0 };
  }

  const {
    page = 1,
    pageSize = 20,
    search = '',
    role = 'all',
    blocked = 'all',
    sortBy = 'created_at',
    sortOrder = 'desc',
  } = params;

  try {
    // Build query
    let query = supabase
      .from('user_profiles')
      .select('*', { count: 'exact' });

    // Apply search filter
    if (search) {
      query = query.or(`email.ilike.%${search}%,display_name.ilike.%${search}%`);
    }

    // Apply role filter
    if (role !== 'all') {
      query = query.eq('role', role);
    }

    // Apply blocked filter
    if (blocked === 'blocked') {
      query = query.eq('is_blocked', true);
    } else if (blocked === 'active') {
      query = query.eq('is_blocked', false);
    }

    // Apply sorting
    query = query.order(sortBy, { ascending: sortOrder === 'asc' });

    // Apply pagination
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    query = query.range(from, to);

    const { data, error, count } = await query;

    if (error) {
      console.error('[AdminService] Failed to get users:', error);
      return { users: [], total: 0, page, pageSize, totalPages: 0 };
    }

    // Map database rows to AdminUser objects
    const users: AdminUser[] = (data || []).map((row) => ({
      id: row.id,
      email: row.email || '',
      role: row.role as UserRole,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      isBlocked: row.is_blocked,
      blockedAt: row.blocked_at,
      blockedBy: row.blocked_by,
      blockedReason: row.blocked_reason,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    const total = count || 0;
    const totalPages = Math.ceil(total / pageSize);

    return { users, total, page, pageSize, totalPages };
  } catch (e) {
    console.error('[AdminService] Error getting users:', e);
    return { users: [], total: 0, page, pageSize, totalPages: 0 };
  }
}

/**
 * Get a single user by ID.
 */
export async function getUserById(userId: string): Promise<AdminUser | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error || !data) {
      console.error('[AdminService] Failed to get user:', error);
      return null;
    }

    return {
      id: data.id,
      email: data.email || '',
      role: data.role as UserRole,
      displayName: data.display_name,
      avatarUrl: data.avatar_url,
      isBlocked: data.is_blocked,
      blockedAt: data.blocked_at,
      blockedBy: data.blocked_by,
      blockedReason: data.blocked_reason,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  } catch (e) {
    console.error('[AdminService] Error getting user:', e);
    return null;
  }
}

/**
 * Update a user's role.
 */
export async function updateUserRole(
  userId: string,
  newRole: UserRole
): Promise<ActionResult> {
  const supabase = getSupabase();
  if (!supabase) {
    return { success: false, error: 'Supabase not configured' };
  }

  try {
    // Get current user's role for permission check
    const currentRole = await getCurrentUserRole();
    if (!currentRole) {
      return { success: false, error: 'Not authenticated' };
    }

    // Get target user's current role
    const targetUser = await getUserById(userId);
    if (!targetUser) {
      return { success: false, error: 'User not found' };
    }

    // Check permission
    if (!canModifyUser(currentRole, targetUser.role)) {
      return { success: false, error: 'Insufficient permissions' };
    }

    // Check if the new role can be assigned
    const assignableRoles = getAssignableRoles(currentRole);
    if (!assignableRoles.includes(newRole)) {
      return { success: false, error: `Cannot assign role: ${newRole}` };
    }

    // Update role
    const { error } = await supabase
      .from('user_profiles')
      .update({
        role: newRole,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);

    if (error) {
      console.error('[AdminService] Failed to update role:', error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (e) {
    console.error('[AdminService] Error updating role:', e);
    return { success: false, error: e instanceof Error ? e.message : 'Unknown error' };
  }
}

/**
 * Block a user.
 */
export async function blockUser(
  userId: string,
  reason: string
): Promise<ActionResult> {
  const supabase = getSupabase();
  if (!supabase) {
    return { success: false, error: 'Supabase not configured' };
  }

  try {
    // Get current user for permission check
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: 'Not authenticated' };
    }

    const currentRole = await getCurrentUserRole();
    if (!currentRole) {
      return { success: false, error: 'Not authenticated' };
    }

    // Get target user's current role
    const targetUser = await getUserById(userId);
    if (!targetUser) {
      return { success: false, error: 'User not found' };
    }

    // Check permission
    if (!canModifyUser(currentRole, targetUser.role)) {
      return { success: false, error: 'Insufficient permissions' };
    }

    // Block user
    const { error } = await supabase
      .from('user_profiles')
      .update({
        is_blocked: true,
        blocked_at: new Date().toISOString(),
        blocked_by: user.id,
        blocked_reason: reason,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);

    if (error) {
      console.error('[AdminService] Failed to block user:', error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (e) {
    console.error('[AdminService] Error blocking user:', e);
    return { success: false, error: e instanceof Error ? e.message : 'Unknown error' };
  }
}

/**
 * Unblock a user.
 */
export async function unblockUser(userId: string): Promise<ActionResult> {
  const supabase = getSupabase();
  if (!supabase) {
    return { success: false, error: 'Supabase not configured' };
  }

  try {
    // Get current user's role for permission check
    const currentRole = await getCurrentUserRole();
    if (!currentRole) {
      return { success: false, error: 'Not authenticated' };
    }

    // Get target user's current role
    const targetUser = await getUserById(userId);
    if (!targetUser) {
      return { success: false, error: 'User not found' };
    }

    // Check permission
    if (!canModifyUser(currentRole, targetUser.role)) {
      return { success: false, error: 'Insufficient permissions' };
    }

    // Unblock user
    const { error } = await supabase
      .from('user_profiles')
      .update({
        is_blocked: false,
        blocked_at: null,
        blocked_by: null,
        blocked_reason: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);

    if (error) {
      console.error('[AdminService] Failed to unblock user:', error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (e) {
    console.error('[AdminService] Error unblocking user:', e);
    return { success: false, error: e instanceof Error ? e.message : 'Unknown error' };
  }
}

// ============================================
// Statistics Functions
// ============================================

export interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  blockedUsers: number;
  byRole: Record<UserRole, number>;
}

/**
 * Get admin dashboard statistics.
 */
export async function getAdminStats(): Promise<AdminStats> {
  const supabase = getSupabase();
  if (!supabase) {
    return {
      totalUsers: 0,
      activeUsers: 0,
      blockedUsers: 0,
      byRole: { admin: 0, moderator: 0, partner: 0, user: 0 },
    };
  }

  try {
    // Get total count
    const { count: totalUsers } = await supabase
      .from('user_profiles')
      .select('*', { count: 'exact', head: true });

    // Get blocked count
    const { count: blockedUsers } = await supabase
      .from('user_profiles')
      .select('*', { count: 'exact', head: true })
      .eq('is_blocked', true);

    // Get counts by role
    const { data: roleData } = await supabase
      .from('user_profiles')
      .select('role');

    const byRole: Record<UserRole, number> = { admin: 0, moderator: 0, partner: 0, user: 0 };
    if (roleData) {
      for (const row of roleData) {
        const role = row.role as UserRole;
        byRole[role] = (byRole[role] || 0) + 1;
      }
    }

    return {
      totalUsers: totalUsers || 0,
      activeUsers: (totalUsers || 0) - (blockedUsers || 0),
      blockedUsers: blockedUsers || 0,
      byRole,
    };
  } catch (e) {
    console.error('[AdminService] Error getting stats:', e);
    return {
      totalUsers: 0,
      activeUsers: 0,
      blockedUsers: 0,
      byRole: { admin: 0, moderator: 0, partner: 0, user: 0 },
    };
  }
}

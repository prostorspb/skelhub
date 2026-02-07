/**
 * Admin Store
 *
 * Manages admin panel state: user list, audit logs, role management.
 * Integrates with adminService and auditService.
 */

import { create } from 'zustand';
import {
  type UserRole,
  type AdminUser,
  type UserListParams,
  type AdminStats,
  getCurrentUserRole,
  isModeratorOrAbove,
  getUsers,
  getUserById,
  updateUserRole,
  blockUser as blockUserService,
  unblockUser as unblockUserService,
  getAdminStats,
  canModifyUser,
  getAssignableRoles,
} from '../services/adminService';
import {
  type AuditLogEntry,
  type AuditLogListParams,
  getAuditLogs,
  logAuditAction,
} from '../services/auditService';

// ============================================
// Types
// ============================================

export type AdminTab = 'users' | 'audit' | 'settings' | 'materials';

interface AdminState {
  // Access control
  currentRole: UserRole | null;
  hasAdminAccess: boolean;
  hasModeratorAccess: boolean;
  accessChecked: boolean;
  accessLoading: boolean;

  // Users
  users: AdminUser[];
  usersTotal: number;
  usersPage: number;
  usersPageSize: number;
  usersTotalPages: number;
  usersLoading: boolean;
  usersError: string | null;
  userFilters: UserListParams;

  // Selected user
  selectedUser: AdminUser | null;
  selectedUserLoading: boolean;

  // Audit logs
  auditLogs: AuditLogEntry[];
  auditTotal: number;
  auditPage: number;
  auditPageSize: number;
  auditTotalPages: number;
  auditLoading: boolean;
  auditError: string | null;
  auditFilters: AuditLogListParams;

  // Stats
  stats: AdminStats | null;
  statsLoading: boolean;

  // UI
  activeTab: AdminTab;
  blockModalOpen: boolean;
  blockModalUserId: string | null;
}

interface AdminActions {
  // Access control
  checkAccess: () => Promise<boolean>;
  resetAccess: () => void;

  // Users
  loadUsers: (params?: UserListParams) => Promise<void>;
  setUserFilters: (filters: Partial<UserListParams>) => void;
  setUsersPage: (page: number) => void;
  refreshUsers: () => Promise<void>;

  // Selected user
  selectUser: (userId: string | null) => Promise<void>;
  clearSelectedUser: () => void;

  // User actions
  changeUserRole: (userId: string, newRole: UserRole) => Promise<{ success: boolean; error?: string }>;
  blockUserAction: (userId: string, reason: string) => Promise<{ success: boolean; error?: string }>;
  unblockUserAction: (userId: string) => Promise<{ success: boolean; error?: string }>;

  // Audit logs
  loadAuditLogs: (params?: AuditLogListParams) => Promise<void>;
  setAuditFilters: (filters: Partial<AuditLogListParams>) => void;
  setAuditPage: (page: number) => void;
  refreshAuditLogs: () => Promise<void>;

  // Stats
  loadStats: () => Promise<void>;

  // UI
  setActiveTab: (tab: AdminTab) => void;
  openBlockModal: (userId: string) => void;
  closeBlockModal: () => void;

  // Helpers
  canModifySelectedUser: () => boolean;
  getAssignableRolesForCurrent: () => UserRole[];
}

type AdminStore = AdminState & AdminActions;

// ============================================
// Initial State
// ============================================

const initialState: AdminState = {
  // Access control
  currentRole: null,
  hasAdminAccess: false,
  hasModeratorAccess: false,
  accessChecked: false,
  accessLoading: false,

  // Users
  users: [],
  usersTotal: 0,
  usersPage: 1,
  usersPageSize: 20,
  usersTotalPages: 0,
  usersLoading: false,
  usersError: null,
  userFilters: {
    search: '',
    role: 'all',
    blocked: 'all',
    sortBy: 'created_at',
    sortOrder: 'desc',
  },

  // Selected user
  selectedUser: null,
  selectedUserLoading: false,

  // Audit logs
  auditLogs: [],
  auditTotal: 0,
  auditPage: 1,
  auditPageSize: 50,
  auditTotalPages: 0,
  auditLoading: false,
  auditError: null,
  auditFilters: {
    action: 'all',
    sortOrder: 'desc',
  },

  // Stats
  stats: null,
  statsLoading: false,

  // UI
  activeTab: 'users',
  blockModalOpen: false,
  blockModalUserId: null,
};

// ============================================
// Store
// ============================================

export const useAdminStore = create<AdminStore>()((set, get) => ({
  ...initialState,

  // ============================================
  // Access Control
  // ============================================

  checkAccess: async () => {
    set({ accessLoading: true });

    try {
      const role = await getCurrentUserRole();
      const hasAccess = await isModeratorOrAbove();

      set({
        currentRole: role,
        hasAdminAccess: role === 'admin',
        hasModeratorAccess: hasAccess,
        accessChecked: true,
        accessLoading: false,
      });

      // Log admin access
      if (hasAccess) {
        logAuditAction({ action: 'admin_login' });
      }

      return hasAccess;
    } catch (e) {
      console.error('[AdminStore] Error checking access:', e);
      set({
        currentRole: null,
        hasAdminAccess: false,
        hasModeratorAccess: false,
        accessChecked: true,
        accessLoading: false,
      });
      return false;
    }
  },

  resetAccess: () => {
    set({
      currentRole: null,
      hasAdminAccess: false,
      hasModeratorAccess: false,
      accessChecked: false,
    });
  },

  // ============================================
  // Users
  // ============================================

  loadUsers: async (params?: UserListParams) => {
    const { userFilters, usersPage, usersPageSize } = get();

    const finalParams: UserListParams = {
      ...userFilters,
      ...params,
      page: params?.page ?? usersPage,
      pageSize: params?.pageSize ?? usersPageSize,
    };

    set({ usersLoading: true, usersError: null });

    try {
      const result = await getUsers(finalParams);

      set({
        users: result.users,
        usersTotal: result.total,
        usersPage: result.page,
        usersTotalPages: result.totalPages,
        usersLoading: false,
      });
    } catch (e) {
      console.error('[AdminStore] Error loading users:', e);
      set({
        usersError: e instanceof Error ? e.message : 'Failed to load users',
        usersLoading: false,
      });
    }
  },

  setUserFilters: (filters) => {
    set((state) => ({
      userFilters: { ...state.userFilters, ...filters },
      usersPage: 1, // Reset to first page when filters change
    }));
    get().loadUsers();
  },

  setUsersPage: (page) => {
    set({ usersPage: page });
    get().loadUsers({ page });
  },

  refreshUsers: async () => {
    await get().loadUsers();
  },

  // ============================================
  // Selected User
  // ============================================

  selectUser: async (userId) => {
    if (!userId) {
      set({ selectedUser: null });
      return;
    }

    set({ selectedUserLoading: true });

    try {
      const user = await getUserById(userId);
      set({ selectedUser: user, selectedUserLoading: false });
    } catch (e) {
      console.error('[AdminStore] Error selecting user:', e);
      set({ selectedUser: null, selectedUserLoading: false });
    }
  },

  clearSelectedUser: () => {
    set({ selectedUser: null });
  },

  // ============================================
  // User Actions
  // ============================================

  changeUserRole: async (userId, newRole) => {
    const { selectedUser, currentRole } = get();

    if (!selectedUser || !currentRole) {
      return { success: false, error: 'No user selected' };
    }

    const oldRole = selectedUser.role;

    // Call service
    const result = await updateUserRole(userId, newRole);

    if (result.success) {
      // Log audit action
      await logAuditAction({
        action: 'change_role',
        targetUserId: userId,
        targetUserEmail: selectedUser.email,
        oldValue: oldRole,
        newValue: newRole,
      });

      // Refresh data
      await get().selectUser(userId);
      await get().refreshUsers();
    }

    return result;
  },

  blockUserAction: async (userId, reason) => {
    const { selectedUser } = get();

    // Call service
    const result = await blockUserService(userId, reason);

    if (result.success) {
      // Log audit action
      await logAuditAction({
        action: 'block_user',
        targetUserId: userId,
        targetUserEmail: selectedUser?.email,
        newValue: reason,
      });

      // Close modal and refresh data
      set({ blockModalOpen: false, blockModalUserId: null });
      await get().selectUser(userId);
      await get().refreshUsers();
    }

    return result;
  },

  unblockUserAction: async (userId) => {
    const { selectedUser } = get();

    // Call service
    const result = await unblockUserService(userId);

    if (result.success) {
      // Log audit action
      await logAuditAction({
        action: 'unblock_user',
        targetUserId: userId,
        targetUserEmail: selectedUser?.email,
      });

      // Refresh data
      await get().selectUser(userId);
      await get().refreshUsers();
    }

    return result;
  },

  // ============================================
  // Audit Logs
  // ============================================

  loadAuditLogs: async (params?: AuditLogListParams) => {
    const { auditFilters, auditPage, auditPageSize } = get();

    const finalParams: AuditLogListParams = {
      ...auditFilters,
      ...params,
      page: params?.page ?? auditPage,
      pageSize: params?.pageSize ?? auditPageSize,
    };

    set({ auditLoading: true, auditError: null });

    try {
      const result = await getAuditLogs(finalParams);

      set({
        auditLogs: result.logs,
        auditTotal: result.total,
        auditPage: result.page,
        auditTotalPages: result.totalPages,
        auditLoading: false,
      });
    } catch (e) {
      console.error('[AdminStore] Error loading audit logs:', e);
      set({
        auditError: e instanceof Error ? e.message : 'Failed to load audit logs',
        auditLoading: false,
      });
    }
  },

  setAuditFilters: (filters) => {
    set((state) => ({
      auditFilters: { ...state.auditFilters, ...filters },
      auditPage: 1, // Reset to first page when filters change
    }));
    get().loadAuditLogs();
  },

  setAuditPage: (page) => {
    set({ auditPage: page });
    get().loadAuditLogs({ page });
  },

  refreshAuditLogs: async () => {
    await get().loadAuditLogs();
  },

  // ============================================
  // Stats
  // ============================================

  loadStats: async () => {
    set({ statsLoading: true });

    try {
      const stats = await getAdminStats();
      set({ stats, statsLoading: false });
    } catch (e) {
      console.error('[AdminStore] Error loading stats:', e);
      set({ statsLoading: false });
    }
  },

  // ============================================
  // UI
  // ============================================

  setActiveTab: (tab) => {
    set({ activeTab: tab });

    // Load data for the tab
    if (tab === 'users') {
      get().loadUsers();
    } else if (tab === 'audit') {
      get().loadAuditLogs();
    }
  },

  openBlockModal: (userId) => {
    set({ blockModalOpen: true, blockModalUserId: userId });
  },

  closeBlockModal: () => {
    set({ blockModalOpen: false, blockModalUserId: null });
  },

  // ============================================
  // Helpers
  // ============================================

  canModifySelectedUser: () => {
    const { currentRole, selectedUser } = get();
    if (!currentRole || !selectedUser) return false;
    return canModifyUser(currentRole, selectedUser.role);
  },

  getAssignableRolesForCurrent: () => {
    const { currentRole } = get();
    if (!currentRole) return [];
    return getAssignableRoles(currentRole);
  },
}));

// ============================================
// Selectors
// ============================================

export const selectCurrentRole = (state: AdminStore) => state.currentRole;
export const selectHasAdminAccess = (state: AdminStore) => state.hasAdminAccess;
export const selectHasModeratorAccess = (state: AdminStore) => state.hasModeratorAccess;
export const selectAccessChecked = (state: AdminStore) => state.accessChecked;
export const selectUsers = (state: AdminStore) => state.users;
export const selectSelectedUser = (state: AdminStore) => state.selectedUser;
export const selectAuditLogs = (state: AdminStore) => state.auditLogs;
export const selectActiveTab = (state: AdminStore) => state.activeTab;
export const selectStats = (state: AdminStore) => state.stats;

// ============================================
// Hooks
// ============================================

/**
 * Hook for admin access control.
 */
export function useAdminAccess() {
  const currentRole = useAdminStore((s) => s.currentRole);
  const hasAdminAccess = useAdminStore((s) => s.hasAdminAccess);
  const hasModeratorAccess = useAdminStore((s) => s.hasModeratorAccess);
  const accessChecked = useAdminStore((s) => s.accessChecked);
  const accessLoading = useAdminStore((s) => s.accessLoading);
  const checkAccess = useAdminStore((s) => s.checkAccess);

  return {
    currentRole,
    hasAdminAccess,
    hasModeratorAccess,
    accessChecked,
    accessLoading,
    checkAccess,
  };
}

/**
 * Hook for user management.
 */
export function useAdminUsers() {
  const users = useAdminStore((s) => s.users);
  const usersTotal = useAdminStore((s) => s.usersTotal);
  const usersPage = useAdminStore((s) => s.usersPage);
  const usersTotalPages = useAdminStore((s) => s.usersTotalPages);
  const usersLoading = useAdminStore((s) => s.usersLoading);
  const usersError = useAdminStore((s) => s.usersError);
  const userFilters = useAdminStore((s) => s.userFilters);
  const selectedUser = useAdminStore((s) => s.selectedUser);
  const selectedUserLoading = useAdminStore((s) => s.selectedUserLoading);

  const loadUsers = useAdminStore((s) => s.loadUsers);
  const setUserFilters = useAdminStore((s) => s.setUserFilters);
  const setUsersPage = useAdminStore((s) => s.setUsersPage);
  const selectUser = useAdminStore((s) => s.selectUser);
  const clearSelectedUser = useAdminStore((s) => s.clearSelectedUser);
  const changeUserRole = useAdminStore((s) => s.changeUserRole);
  const blockUserAction = useAdminStore((s) => s.blockUserAction);
  const unblockUserAction = useAdminStore((s) => s.unblockUserAction);
  const canModifySelectedUser = useAdminStore((s) => s.canModifySelectedUser);
  const getAssignableRolesForCurrent = useAdminStore((s) => s.getAssignableRolesForCurrent);

  return {
    users,
    usersTotal,
    usersPage,
    usersTotalPages,
    usersLoading,
    usersError,
    userFilters,
    selectedUser,
    selectedUserLoading,
    loadUsers,
    setUserFilters,
    setUsersPage,
    selectUser,
    clearSelectedUser,
    changeUserRole,
    blockUserAction,
    unblockUserAction,
    canModifySelectedUser,
    getAssignableRolesForCurrent,
  };
}

/**
 * Hook for audit logs.
 */
export function useAdminAudit() {
  const auditLogs = useAdminStore((s) => s.auditLogs);
  const auditTotal = useAdminStore((s) => s.auditTotal);
  const auditPage = useAdminStore((s) => s.auditPage);
  const auditTotalPages = useAdminStore((s) => s.auditTotalPages);
  const auditLoading = useAdminStore((s) => s.auditLoading);
  const auditError = useAdminStore((s) => s.auditError);
  const auditFilters = useAdminStore((s) => s.auditFilters);

  const loadAuditLogs = useAdminStore((s) => s.loadAuditLogs);
  const setAuditFilters = useAdminStore((s) => s.setAuditFilters);
  const setAuditPage = useAdminStore((s) => s.setAuditPage);

  return {
    auditLogs,
    auditTotal,
    auditPage,
    auditTotalPages,
    auditLoading,
    auditError,
    auditFilters,
    loadAuditLogs,
    setAuditFilters,
    setAuditPage,
  };
}

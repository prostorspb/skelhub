/**
 * Admin Panel
 *
 * Main container for the admin panel, renders the appropriate tab content.
 */

import { useEffect } from 'react';
import { useAdminStore } from '../../stores/adminStore';
import { AdminGuard } from './AdminGuard';
import { AdminLayout } from './AdminLayout';
import { UsersTab } from './UsersTab';
import { AuditTab } from './AuditTab';
import { SettingsTab } from './SettingsTab';
import { MaterialsTab } from './MaterialsTab';
import { BlockUserModal } from './BlockUserModal';

export function AdminPanel() {
  const activeTab = useAdminStore((s) => s.activeTab);
  const loadUsers = useAdminStore((s) => s.loadUsers);
  const loadStats = useAdminStore((s) => s.loadStats);

  // Load initial data when panel mounts
  useEffect(() => {
    loadUsers();
    loadStats();
  }, [loadUsers, loadStats]);

  const renderTabContent = () => {
    switch (activeTab) {
      case 'users':
        return <UsersTab />;
      case 'audit':
        return <AuditTab />;
      case 'settings':
        return <SettingsTab />;
      case 'materials':
        return <MaterialsTab />;
      default:
        return <UsersTab />;
    }
  };

  return (
    <AdminGuard>
      <AdminLayout>
        {renderTabContent()}
        <BlockUserModal />
      </AdminLayout>
    </AdminGuard>
  );
}

/**
 * Admin Layout
 *
 * Header with navigation tabs and user info for the admin panel.
 */

import { Shield, Users, FileText, Settings, ArrowLeft, User, Layers } from 'lucide-react';
import { useAdminStore, type AdminTab } from '../../stores/adminStore';
import { useAuth } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { generateAvatarUrl } from '../../types/auth';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const activeTab = useAdminStore((s) => s.activeTab);
  const setActiveTab = useAdminStore((s) => s.setActiveTab);
  const currentRole = useAdminStore((s) => s.currentRole);
  const { user } = useAuth();

  const t = useUIStore((s) => s.t);
  const T = t();

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'users',
      label: T.admin?.usersTab || 'Users',
      icon: <Users size={18} />,
    },
    {
      id: 'audit',
      label: T.admin?.auditTab || 'Audit Log',
      icon: <FileText size={18} />,
    },
    {
      id: 'settings',
      label: T.admin?.settingsTab || 'Settings',
      icon: <Settings size={18} />,
    },
    {
      id: 'materials',
      label: T.admin?.materialsTab || 'Materials',
      icon: <Layers size={18} />,
    },
  ];

  const avatarUrl = user?.avatarUrl || generateAvatarUrl(user?.email || '');
  const displayName = user?.displayName || user?.email?.split('@')[0] || 'User';

  const getRoleBadgeColor = (role: string | null) => {
    switch (role) {
      case 'admin':
        return 'bg-red-100 text-red-700';
      case 'moderator':
        return 'bg-blue-100 text-blue-700';
      case 'partner':
        return 'bg-purple-100 text-purple-700';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  };

  return (
    <div className="h-screen flex flex-col bg-slate-50">
      {/* Header */}
      <header className="flex-shrink-0 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Left: Logo and Back */}
            <div className="flex items-center gap-4">
              <button
                onClick={() => window.location.href = '/'}
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors"
                title={T.admin?.backToApp || 'Back to App'}
              >
                <ArrowLeft size={20} />
              </button>

              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
                  <Shield className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h1 className="text-lg font-semibold text-slate-800">
                    {T.admin?.title || 'Admin Panel'}
                  </h1>
                  <p className="text-xs text-slate-400">NodePrint</p>
                </div>
              </div>
            </div>

            {/* Center: Tabs */}
            <nav className="flex items-center gap-1">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`
                    flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors
                    ${activeTab === tab.id
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100'
                    }
                  `}
                >
                  {tab.icon}
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              ))}
            </nav>

            {/* Right: User info */}
            <div className="flex items-center gap-3">
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${getRoleBadgeColor(currentRole)}`}>
                {currentRole || 'user'}
              </span>

              <div className="flex items-center gap-2">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    className="w-8 h-8 rounded-full border border-slate-200"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center">
                    <User size={16} className="text-slate-500" />
                  </div>
                )}
                <span className="text-sm text-slate-700 hidden sm:inline">{displayName}</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main content - scrollable */}
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </div>
      </main>
    </div>
  );
}

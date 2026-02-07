/**
 * Account Modal
 *
 * User account modal with projects and favorites tabs.
 * Glassmorphism style matching the app design.
 */

import { useState } from 'react';
import { X, FolderOpen, Star, LogOut, Settings } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { ProjectsList } from './ProjectsList';
import { FavoriteProfiles } from './FavoriteProfiles';
import { SettingsTab } from './SettingsTab';
import { generateAvatarUrl } from '../../types/auth';

type Tab = 'projects' | 'favorites' | 'settings';

export function AccountModal() {
  const isOpen = useAuthStore((s) => s.accountModalOpen);
  const closeModal = useAuthStore((s) => s.closeAccountModal);
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);

  const t = useUIStore((s) => s.t);
  const T = t();

  const [activeTab, setActiveTab] = useState<Tab>('projects');

  if (!isOpen || !user) return null;

  const avatarUrl = user.avatarUrl || generateAvatarUrl(user.email);
  const displayName = user.displayName || user.email.split('@')[0];

  const handleSignOut = async () => {
    await signOut();
  };

  const tabs: { id: Tab; icon: typeof FolderOpen; label: string }[] = [
    { id: 'projects', icon: FolderOpen, label: T.account?.projects || 'Projects' },
    { id: 'favorites', icon: Star, label: T.account?.favorites || 'Favorites' },
    { id: 'settings', icon: Settings, label: T.account?.settings || 'Settings' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={closeModal}
      />

      {/* Modal */}
      <div className="relative bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl border border-slate-200 w-full max-w-3xl mx-4 overflow-hidden max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-4">
            <img
              src={avatarUrl}
              alt={displayName}
              className="w-12 h-12 rounded-full border-2 border-slate-200"
            />
            <div>
              <h2 className="font-bold text-slate-900">{displayName}</h2>
              <p className="text-sm text-slate-500">{user.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleSignOut}
              className="p-2 rounded-xl hover:bg-red-50 text-slate-400 hover:text-red-500 transition-all"
              title={T.auth?.signOut || 'Sign Out'}
            >
              <LogOut size={20} />
            </button>
            <button
              onClick={closeModal}
              className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 transition-all"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 px-6 pt-4 shrink-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                  activeTab === tab.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                <Icon size={16} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {activeTab === 'projects' && <ProjectsList />}
          {activeTab === 'favorites' && <FavoriteProfiles />}
          {activeTab === 'settings' && <SettingsTab />}
        </div>
      </div>
    </div>
  );
}

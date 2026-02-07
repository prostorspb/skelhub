/**
 * User Menu
 *
 * Dropdown menu for user authentication in TopToolbar.
 */

import { useState, useRef, useEffect } from 'react';
import { User, LogOut, Settings, ChevronDown, Shield } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { generateAvatarUrl } from '../../types/auth';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { getCurrentUserRole } from '../../services/adminService';
import type { UserRole } from '../../services/adminService';

export function UserMenu() {
  const user = useAuthStore((s) => s.user);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);
  const openAccountModal = useAuthStore((s) => s.openAccountModal);
  const signOut = useAuthStore((s) => s.signOut);

  const t = useUIStore((s) => s.t);
  const T = t();

  const [isOpen, setIsOpen] = useState(false);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Check user role for admin access
  useEffect(() => {
    if (user) {
      getCurrentUserRole().then(setUserRole);
    } else {
      setUserRole(null);
    }
  }, [user]);

  const hasAdminAccess = userRole === 'admin' || userRole === 'moderator';

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // If auth is not configured, show disabled button
  if (!isSupabaseConfigured()) {
    return (
      <button
        className="p-2 rounded-xl bg-slate-100 text-slate-300 cursor-not-allowed"
        title={T.auth?.notConfigured || 'Auth not configured'}
        disabled
      >
        <User size={18} />
      </button>
    );
  }

  // If not logged in, show Sign In button
  if (!user) {
    return (
      <button
        onClick={() => openAuthModal('login')}
        className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-slate-100 text-slate-600 transition-all"
      >
        <User size={18} />
        <span className="text-sm font-medium">
          {T.auth?.signIn || 'Sign In'}
        </span>
      </button>
    );
  }

  // Logged in user menu
  const avatarUrl = user.avatarUrl || generateAvatarUrl(user.email);
  const displayName = user.displayName || user.email.split('@')[0];

  return (
    <div ref={menuRef} className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-2 py-1.5 rounded-xl hover:bg-slate-100 transition-all"
      >
        <img
          src={avatarUrl}
          alt={displayName}
          className="w-7 h-7 rounded-full border border-slate-200"
        />
        <span className="text-sm font-medium text-slate-700 max-w-24 truncate">
          {displayName}
        </span>
        <ChevronDown
          size={14}
          className={`text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-48 bg-white/95 backdrop-blur-xl rounded-xl shadow-lg border border-slate-200 py-2 z-50">
          {/* User info */}
          <div className="px-3 py-2 border-b border-slate-100">
            <p className="text-sm font-medium text-slate-900 truncate">
              {displayName}
            </p>
            <p className="text-xs text-slate-400 truncate">{user.email}</p>
          </div>

          {/* Menu items */}
          <div className="py-1">
            <button
              onClick={() => {
                setIsOpen(false);
                openAccountModal();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-50 text-slate-700 text-sm transition-all"
            >
              <Settings size={16} className="text-slate-400" />
              {T.account?.myAccount || 'My Account'}
            </button>

            {/* Admin Panel link - only for admins/moderators */}
            {hasAdminAccess && (
              <button
                onClick={() => {
                  setIsOpen(false);
                  window.location.href = '/admin';
                }}
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-blue-50 text-blue-600 text-sm transition-all"
              >
                <Shield size={16} />
                {T.admin?.title || 'Admin Panel'}
              </button>
            )}

            <button
              onClick={() => {
                setIsOpen(false);
                signOut();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 hover:bg-red-50 text-red-600 text-sm transition-all"
            >
              <LogOut size={16} />
              {T.auth?.signOut || 'Sign Out'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

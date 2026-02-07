/**
 * Admin Guard
 *
 * Checks if the current user has admin/moderator access.
 * Shows loading state while checking, access denied if not authorized.
 */

import { useEffect } from 'react';
import { ShieldAlert, Loader2, ArrowLeft } from 'lucide-react';
import { useAdminAccess } from '../../stores/adminStore';
import { useAuth } from '../../stores/authStore';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';

interface AdminGuardProps {
  children: React.ReactNode;
}

export function AdminGuard({ children }: AdminGuardProps) {
  const { isAuthenticated, isInitialized: authInitialized } = useAuth();
  const { hasModeratorAccess, accessChecked, accessLoading, checkAccess } = useAdminAccess();
  const initialize = useAuthStore((s) => s.initialize);

  const t = useUIStore((s) => s.t);
  const T = t();

  // Initialize auth if not already done (AdminPanel renders outside Layout)
  useEffect(() => {
    if (!authInitialized) {
      initialize();
    }
  }, [authInitialized, initialize]);

  // Check access when authenticated
  useEffect(() => {
    if (authInitialized && isAuthenticated && !accessChecked) {
      checkAccess();
    }
  }, [authInitialized, isAuthenticated, accessChecked, checkAccess]);

  // Loading state - waiting for auth
  if (!authInitialized) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-slate-50 z-50">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-blue-500 mx-auto mb-4" />
          <p className="text-slate-500">{T.admin?.loading || 'Loading...'}</p>
        </div>
      </div>
    );
  }

  // Not logged in
  if (!isAuthenticated) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-slate-50 z-50">
        <div className="text-center max-w-md px-6">
          <ShieldAlert className="w-16 h-16 text-slate-300 mx-auto mb-6" />
          <h1 className="text-2xl font-bold text-slate-800 mb-2">
            {T.admin?.notAuthenticated || 'Not Authenticated'}
          </h1>
          <p className="text-slate-500 mb-6">
            {T.admin?.pleaseLogin || 'Please sign in to access the admin panel.'}
          </p>
          <button
            onClick={() => window.location.href = '/'}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
          >
            <ArrowLeft size={18} />
            {T.admin?.backToApp || 'Back to App'}
          </button>
        </div>
      </div>
    );
  }

  // Loading state - checking access
  if (accessLoading || !accessChecked) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-slate-50 z-50">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-blue-500 mx-auto mb-4" />
          <p className="text-slate-500">{T.admin?.checkingAccess || 'Checking access...'}</p>
        </div>
      </div>
    );
  }

  // Access denied
  if (!hasModeratorAccess) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-slate-50 z-50">
        <div className="text-center max-w-md px-6">
          <ShieldAlert className="w-16 h-16 text-red-300 mx-auto mb-6" />
          <h1 className="text-2xl font-bold text-slate-800 mb-2">
            {T.admin?.accessDenied || 'Access Denied'}
          </h1>
          <p className="text-slate-500 mb-6">
            {T.admin?.noPermission || 'You do not have permission to access the admin panel.'}
          </p>
          <button
            onClick={() => window.location.href = '/'}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
          >
            <ArrowLeft size={18} />
            {T.admin?.backToApp || 'Back to App'}
          </button>
        </div>
      </div>
    );
  }

  // Access granted - render children
  return <>{children}</>;
}

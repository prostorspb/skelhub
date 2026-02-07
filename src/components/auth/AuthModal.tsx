/**
 * Auth Modal
 *
 * Login/Register modal with glassmorphism style.
 * Supports email and Google OAuth.
 */

import { useState } from 'react';
import { X, Mail, Loader2, AlertCircle, CheckCircle } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { isSupabaseConfigured } from '../../services/supabaseClient';
import { GoogleButton } from './GoogleButton';

export function AuthModal() {
  const isOpen = useAuthStore((s) => s.authModalOpen);
  const tab = useAuthStore((s) => s.authModalTab);
  const setTab = useAuthStore((s) => s.setAuthModalTab);
  const closeModal = useAuthStore((s) => s.closeAuthModal);
  const signInWithEmail = useAuthStore((s) => s.signInWithEmail);
  const signUpWithEmail = useAuthStore((s) => s.signUpWithEmail);
  const isLoading = useAuthStore((s) => s.isLoading);
  const error = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);

  const t = useUIStore((s) => s.t);
  const T = t();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [emailSent, setEmailSent] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setEmailSent(false);

    if (tab === 'register') {
      if (password !== confirmPassword) {
        return;
      }
      const result = await signUpWithEmail(email, password);
      if (result.success && result.needsEmailConfirmation) {
        setEmailSent(true);
      }
    } else {
      await signInWithEmail(email, password);
    }
  };

  const switchTab = (newTab: 'login' | 'register') => {
    setTab(newTab);
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setEmailSent(false);
    clearError();
  };

  const isConfigured = isSupabaseConfigured();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={closeModal}
      />

      {/* Modal */}
      <div className="relative bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-100">
          <div className="flex gap-2">
            <button
              onClick={() => switchTab('login')}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                tab === 'login'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              {T.auth?.login || 'Sign In'}
            </button>
            <button
              onClick={() => switchTab('register')}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                tab === 'register'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              {T.auth?.register || 'Sign Up'}
            </button>
          </div>
          <button
            onClick={closeModal}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 transition-all"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {!isConfigured ? (
            <div className="text-center py-8">
              <AlertCircle className="w-12 h-12 text-amber-500 mx-auto mb-4" />
              <p className="text-slate-600 mb-2">
                {T.auth?.notConfigured || 'Authentication not configured'}
              </p>
              <p className="text-sm text-slate-400">
                {T.auth?.configureSupabase || 'Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY'}
              </p>
            </div>
          ) : emailSent ? (
            <div className="text-center py-8">
              <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />
              <p className="text-slate-600 mb-2">
                {T.auth?.checkEmail || 'Check your email'}
              </p>
              <p className="text-sm text-slate-400">
                {T.auth?.confirmationSent || 'We sent a confirmation link to'} {email}
              </p>
              <button
                onClick={() => switchTab('login')}
                className="mt-4 text-blue-600 hover:underline text-sm"
              >
                {T.auth?.backToLogin || 'Back to Sign In'}
              </button>
            </div>
          ) : (
            <>
              {/* Google OAuth */}
              <GoogleButton />

              {/* Divider */}
              <div className="flex items-center gap-4 my-6">
                <div className="flex-1 h-px bg-slate-200" />
                <span className="text-sm text-slate-400">
                  {T.auth?.orContinueWith || 'or'}
                </span>
                <div className="flex-1 h-px bg-slate-200" />
              </div>

              {/* Email Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Email
                  </label>
                  <div className="relative">
                    <Mail
                      size={18}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    {T.auth?.password || 'Password'}
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    minLength={6}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition-all"
                  />
                </div>

                {tab === 'register' && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      {T.auth?.confirmPassword || 'Confirm Password'}
                    </label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      minLength={6}
                      className={`w-full px-4 py-3 rounded-xl border focus:ring-2 focus:ring-blue-500/20 outline-none transition-all ${
                        confirmPassword && password !== confirmPassword
                          ? 'border-red-300 focus:border-red-500'
                          : 'border-slate-200 focus:border-blue-500'
                      }`}
                    />
                    {confirmPassword && password !== confirmPassword && (
                      <p className="text-red-500 text-sm mt-1">
                        {T.auth?.passwordMismatch || 'Passwords do not match'}
                      </p>
                    )}
                  </div>
                )}

                {error && (
                  <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 text-red-600">
                    <AlertCircle size={18} />
                    <span className="text-sm">{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading || (tab === 'register' && password !== confirmPassword)}
                  className="w-full py-3 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : tab === 'login' ? (
                    T.auth?.signIn || 'Sign In'
                  ) : (
                    T.auth?.createAccount || 'Create Account'
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

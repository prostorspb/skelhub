/**
 * Settings Tab
 *
 * Placeholder for admin settings (future functionality).
 */

import { Construction } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';

export function SettingsTab() {
  const t = useUIStore((s) => s.t);
  const T = t();

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-12 text-center">
      <Construction className="w-16 h-16 text-slate-300 mx-auto mb-6" />
      <h2 className="text-xl font-semibold text-slate-800 mb-2">
        {T.admin?.settingsComingSoon || 'Settings Coming Soon'}
      </h2>
      <p className="text-slate-500 max-w-md mx-auto">
        {T.admin?.settingsDescription || 'Admin settings and configuration options will be available in a future update.'}
      </p>
    </div>
  );
}

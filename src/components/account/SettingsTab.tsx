/**
 * Settings Tab
 *
 * User settings including language selection and session transfer for LAN access.
 */

import { useState } from 'react';
import { Globe, Wifi, Copy, Check, ExternalLink } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import { useAuthStore } from '../../stores/authStore';
import { SUPPORTED_LANGUAGES, type LanguageCode } from '../../constants/i18n';

export function SettingsTab() {
  const language = useUIStore((s) => s.language);
  const setLanguage = useUIStore((s) => s.setLanguage);
  const t = useUIStore((s) => s.t);
  const T = t();

  const user = useAuthStore((s) => s.user);
  const getSessionTransferUrl = useAuthStore((s) => s.getSessionTransferUrl);

  const [lanIp, setLanIp] = useState('192.168.1.111');
  const [transferUrl, setTransferUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [generating, setGenerating] = useState(false);

  const handleLanguageChange = (code: LanguageCode) => {
    setLanguage(code as 'en' | 'ru');
    // Save to localStorage for persistence
    localStorage.setItem('nodeprint-language', code);
  };

  const generateTransferUrl = async () => {
    setGenerating(true);
    const port = window.location.port ? `:${window.location.port}` : '';
    const protocol = window.location.protocol;
    const targetOrigin = `${protocol}//${lanIp}${port}`;

    const url = await getSessionTransferUrl(targetOrigin);
    setTransferUrl(url);
    setGenerating(false);
  };

  const copyUrl = async () => {
    if (transferUrl) {
      await navigator.clipboard.writeText(transferUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const isRu = language === 'ru';

  return (
    <div className="space-y-6">
      {/* Language Section */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Globe size={20} className="text-slate-500" />
          <h3 className="font-semibold text-slate-800">
            {T.settings?.language || 'Language'}
          </h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {SUPPORTED_LANGUAGES.map(({ code, name, flag }) => (
            <button
              key={code}
              onClick={() => handleLanguageChange(code)}
              className={`
                flex items-center gap-3 p-3 rounded-xl border-2 transition-all
                ${language === code
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'border-slate-200 hover:border-slate-300 text-slate-600 hover:bg-slate-50'
                }
              `}
            >
              <span className="text-2xl">{flag}</span>
              <div className="text-left">
                <div className="font-medium">{name}</div>
                <div className="text-xs text-slate-400 uppercase">{code}</div>
              </div>
              {language === code && (
                <div className="ml-auto w-2 h-2 rounded-full bg-blue-500" />
              )}
            </button>
          ))}
        </div>

        <p className="text-xs text-slate-400 mt-3">
          {T.settings?.languageHint || 'Interface language. Content translations depend on data availability.'}
        </p>
      </div>

      {/* LAN Access Section - only show if user is logged in */}
      {user && (
        <div className="border-t border-slate-200 pt-6">
          <div className="flex items-center gap-2 mb-4">
            <Wifi size={20} className="text-slate-500" />
            <h3 className="font-semibold text-slate-800">
              {isRu ? 'Доступ по сети' : 'LAN Access'}
            </h3>
          </div>

          <p className="text-sm text-slate-600 mb-4">
            {isRu
              ? 'Перенесите сессию на другое устройство в локальной сети. Введите IP-адрес устройства и сгенерируйте ссылку.'
              : 'Transfer your session to another device on the local network. Enter the device IP address and generate a link.'}
          </p>

          <div className="flex gap-2 mb-3">
            <input
              type="text"
              value={lanIp}
              onChange={(e) => setLanIp(e.target.value)}
              placeholder="192.168.1.111"
              className="flex-1 px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              onClick={generateTransferUrl}
              disabled={generating || !lanIp}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              {generating
                ? (isRu ? 'Генерация...' : 'Generating...')
                : (isRu ? 'Создать ссылку' : 'Generate Link')}
            </button>
          </div>

          {transferUrl && (
            <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-medium text-slate-500">
                  {isRu ? 'Ссылка для переноса:' : 'Transfer link:'}
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={transferUrl}
                  className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded text-sm font-mono text-slate-600"
                />
                <button
                  onClick={copyUrl}
                  className="px-3 py-2 bg-slate-200 hover:bg-slate-300 rounded transition-colors"
                  title={isRu ? 'Копировать' : 'Copy'}
                >
                  {copied ? <Check size={16} className="text-green-600" /> : <Copy size={16} />}
                </button>
                <a
                  href={transferUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 bg-slate-200 hover:bg-slate-300 rounded transition-colors"
                  title={isRu ? 'Открыть' : 'Open'}
                >
                  <ExternalLink size={16} />
                </a>
              </div>
              <p className="text-xs text-amber-600 mt-2">
                {isRu
                  ? '⚠️ Ссылка содержит токен сессии. Не передавайте её третьим лицам!'
                  : '⚠️ This link contains your session token. Do not share it with others!'}
              </p>
            </div>
          )}

          <p className="text-xs text-slate-400 mt-3">
            {isRu
              ? 'Откройте сгенерированную ссылку на другом устройстве в той же сети, чтобы войти без ввода пароля.'
              : 'Open the generated link on another device in the same network to log in without entering a password.'}
          </p>
        </div>
      )}
    </div>
  );
}

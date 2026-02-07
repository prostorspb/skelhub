/**
 * Top Toolbar
 *
 * Minimal top toolbar with logo, mode switcher, and user controls.
 * Tools are now in the QuickToolbar sidebar.
 */

import { useState, useRef } from 'react';
import {
  Box,
  Save,
  Share2,
  Check,
  FileDown,
  FileUp,
  FileArchive,
  FileJson,
  ChevronDown,
} from 'lucide-react';
import { useUIStore, type AppModule } from '../../stores/uiStore';
import { useProjectsStore } from '../../stores/projectsStore';
import { useProjectStore } from '../../stores/projectStore';
import { UserMenu } from '../account';
import { captureViewportThumbnail } from '../../services';

export function TopToolbar() {
  const activeModule = useUIStore((s) => s.activeModule);
  const setActiveModule = useUIStore((s) => s.setActiveModule);
  const goToHome = useUIStore((s) => s.goToHome);
  const language = useUIStore((s) => s.language);
  const setLanguage = useUIStore((s) => s.setLanguage);
  const T = useUIStore((s) => s.t)();

  // Projects store
  const activeProjectId = useProjectsStore((s) => s.activeProjectId);
  const createBackup = useProjectsStore((s) => s.createBackup);
  const getShareUrl = useProjectsStore((s) => s.getShareUrl);
  const setThumbnail = useProjectsStore((s) => s.setThumbnail);

  // Project store
  const toProjectData = useProjectStore((s) => s.toProjectData);
  const downloadNPrintFile = useProjectStore((s) => s.downloadNPrintFile);
  const downloadProjectFile = useProjectStore((s) => s.downloadProjectFile);
  const importFromFile = useProjectStore((s) => s.importFromFile);
  const nodes = useProjectStore((s) => s.nodes);

  // Local state
  const [saveConfirm, setSaveConfirm] = useState(false);
  const [shareConfirm, setShareConfirm] = useState(false);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handle save (create backup + thumbnail)
  const handleSave = () => {
    if (!activeProjectId) return;

    const data = toProjectData(activeProjectId);
    createBackup(data);

    // Capture thumbnail
    const thumbnail = captureViewportThumbnail();
    if (thumbnail) {
      setThumbnail(activeProjectId, thumbnail);
    }

    // Show confirmation
    setSaveConfirm(true);
    setTimeout(() => setSaveConfirm(false), 2000);
  };

  // Handle share (copy URL to clipboard)
  const handleShare = async () => {
    const url = getShareUrl();
    if (!url) return;

    try {
      await navigator.clipboard.writeText(url);
      setShareConfirm(true);
      setTimeout(() => setShareConfirm(false), 2000);
    } catch (error) {
      console.error('Failed to copy share URL:', error);
    }
  };

  // Handle export to NPrint
  const handleExportNPrint = async () => {
    setIsExporting(true);
    setFileMenuOpen(false);
    try {
      await downloadNPrintFile();
    } catch (error) {
      console.error('Failed to export NPrint:', error);
    } finally {
      setIsExporting(false);
    }
  };

  // Handle export to JSON
  const handleExportJSON = () => {
    setFileMenuOpen(false);
    downloadProjectFile();
  };

  // Handle import
  const handleImport = () => {
    setFileMenuOpen(false);
    fileInputRef.current?.click();
  };

  // Handle file selection
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        await importFromFile(file);
      } catch (error) {
        console.error('Failed to import file:', error);
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const hasProject = Object.keys(nodes).length > 0;

  const modules: { id: AppModule; label: string }[] = [
    { id: 'create', label: T.create?.title?.toUpperCase?.() || 'CREATE' },
    { id: 'frame', label: T.modules.frame },
    { id: 'builder', label: T.modules.builder },
    { id: 'assembly', label: T.modules.studio || 'ASSEMBLY' },
    { id: 'preview', label: T.export?.title || 'PREVIEW' },
  ];

  return (
    <div className="absolute top-4 left-4 right-4 z-20 pointer-events-none">
      <div className="flex items-center justify-between">
        {/* Left: Logo (click to go Home) */}
        <div className="pointer-events-auto">
          <button
            onClick={goToHome}
            data-testid="btn-home"
            className="px-4 py-2 rounded-2xl border border-slate-200 flex items-center gap-2 hover:border-blue-200 transition-all"
            style={{
              background: 'linear-gradient(135deg, rgba(255,255,255,0.98) 0%, rgba(248,250,252,0.95) 100%)',
              backdropFilter: 'blur(12px)',
              boxShadow: '0 20px 40px rgba(0,0,0,0.1), inset 0 1px 0 rgba(255,255,255,0.2)',
            }}
            title={T.file.goHome}
          >
            <Box className="w-6 h-6 text-blue-600" />
            <div className="text-left">
              <h1 className="text-lg font-black text-slate-900 tracking-tight uppercase leading-none">
                {T.app.title}
              </h1>
              <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">
                {T.app.engine || 'SKELCAD ENGINE'}
              </span>
            </div>
          </button>
        </div>

        {/* Center: Mode Switcher */}
        <div className="pointer-events-auto">
          <div
            className="p-1.5 rounded-2xl shadow-lg border border-slate-200 flex items-center"
            style={{
              background: 'rgba(255, 255, 255, 0.85)',
              backdropFilter: 'blur(8px)',
            }}
          >
            {modules.map((module) => (
              <button
                key={module.id}
                onClick={() => setActiveModule(module.id)}
                data-testid={`module-${module.id}`}
                className={`px-4 py-2 rounded-xl text-xs font-black uppercase transition-all ${
                  activeModule === module.id
                    ? 'bg-slate-900 text-white shadow-lg'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {module.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Save, Share, Lang + User Menu */}
        <div className="pointer-events-auto flex items-center gap-2">
          {/* Save button - only show when there's an active project */}
          {activeProjectId && (
            <button
              onClick={handleSave}
              className={`h-10 px-3 rounded-xl shadow-lg border flex items-center gap-2 transition-all ${
                saveConfirm
                  ? 'border-green-300 text-green-600'
                  : 'border-slate-200 text-slate-500 hover:text-blue-600'
              }`}
              style={{
                background: saveConfirm ? 'rgba(240, 253, 244, 0.9)' : 'rgba(255, 255, 255, 0.85)',
                backdropFilter: 'blur(8px)',
              }}
              title={T.file.createBackup}
            >
              {saveConfirm ? (
                <>
                  <Check size={16} />
                  <span className="text-xs font-bold">
                    {T.file.saved}
                  </span>
                </>
              ) : (
                <>
                  <Save size={16} />
                  <span className="text-xs font-bold">
                    {T.file.save}
                  </span>
                </>
              )}
            </button>
          )}

          {/* Share button - only show when there's an active project */}
          {activeProjectId && (
            <button
              onClick={handleShare}
              className={`w-10 h-10 rounded-xl shadow-lg border flex items-center justify-center transition-all ${
                shareConfirm
                  ? 'border-green-300 text-green-600'
                  : 'border-slate-200 text-slate-500 hover:text-blue-600'
              }`}
              style={{
                background: shareConfirm ? 'rgba(240, 253, 244, 0.9)' : 'rgba(255, 255, 255, 0.85)',
                backdropFilter: 'blur(8px)',
              }}
              title={shareConfirm ? T.file.linkCopied : T.file.share}
            >
              {shareConfirm ? <Check size={16} /> : <Share2 size={16} />}
            </button>
          )}

          {/* File Menu (Export/Import) */}
          <div className="relative">
            <button
              onClick={() => setFileMenuOpen(!fileMenuOpen)}
              className={`h-10 px-3 rounded-xl shadow-lg border flex items-center gap-1.5 transition-all ${
                fileMenuOpen
                  ? 'border-blue-300 text-blue-600'
                  : 'border-slate-200 text-slate-500 hover:text-blue-600'
              }`}
              style={{
                background: fileMenuOpen ? 'rgba(239, 246, 255, 0.9)' : 'rgba(255, 255, 255, 0.85)',
                backdropFilter: 'blur(8px)',
              }}
              title={T.file.menu}
            >
              <FileDown size={16} />
              <span className="text-xs font-bold">
                {T.file.menu}
              </span>
              <ChevronDown size={14} className={`transition-transform ${fileMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Dropdown Menu */}
            {fileMenuOpen && (
              <>
                {/* Backdrop to close menu */}
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setFileMenuOpen(false)}
                />
                <div
                  className="absolute right-0 top-12 rounded-xl shadow-xl border border-slate-200 py-2 min-w-[200px] z-50"
                  style={{
                    background: 'rgba(248, 250, 252, 0.9)',
                    backdropFilter: 'blur(6px)',
                  }}
                >
                  {/* Import */}
                  <button
                    onClick={handleImport}
                    className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-blue-50 text-left transition-colors"
                  >
                    <FileUp size={16} className="text-slate-400" />
                    <div>
                      <div className="text-sm font-bold text-slate-700">
                        {T.file.open}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        .nprint, .json
                      </div>
                    </div>
                  </button>

                  <div className="border-t border-slate-100 my-1" />

                  {/* Export NPrint */}
                  <button
                    onClick={handleExportNPrint}
                    disabled={!hasProject || isExporting}
                    className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-blue-50 text-left transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <FileArchive size={16} className="text-blue-500" />
                    <div>
                      <div className="text-sm font-bold text-slate-700">
                        {T.file.exportNprint}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {T.file.modularFormat}
                      </div>
                    </div>
                  </button>

                  {/* Export JSON */}
                  <button
                    onClick={handleExportJSON}
                    disabled={!hasProject}
                    className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-blue-50 text-left transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <FileJson size={16} className="text-amber-500" />
                    <div>
                      <div className="text-sm font-bold text-slate-700">
                        {T.file.exportJson}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {T.file.compatibleFormat}
                      </div>
                    </div>
                  </button>
                </div>
              </>
            )}

            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".nprint,.json"
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>

          <button
            onClick={() => setLanguage(language === 'en' ? 'ru' : 'en')}
            className="w-10 h-10 rounded-xl shadow-lg border border-slate-200 flex items-center justify-center text-slate-500 hover:text-blue-600 transition-all font-black text-xs uppercase"
            style={{
              background: 'rgba(255, 255, 255, 0.85)',
              backdropFilter: 'blur(8px)',
            }}
          >
            {language}
          </button>

          <div
            className="rounded-xl shadow-lg border border-slate-200 px-1 py-1"
            style={{
              background: 'rgba(255, 255, 255, 0.85)',
              backdropFilter: 'blur(8px)',
            }}
          >
            <UserMenu />
          </div>
        </div>
      </div>
    </div>
  );
}

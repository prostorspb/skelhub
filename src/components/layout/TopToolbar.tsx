/**
 * Top Toolbar
 *
 * Glassmorphism style toolbar matching nodeprint1.
 * Tools visible only in FRAME mode.
 */

import {
  MousePointer2,
  PenTool,
  Trash2,
  Undo2,
  Redo2,
  Box,
  User,
} from 'lucide-react';
import { useUIStore, useHistory, type AppModule, type ToolType } from '../../stores';

export function TopToolbar() {
  const activeModule = useUIStore((s) => s.activeModule);
  const activeTool = useUIStore((s) => s.activeTool);
  const setActiveModule = useUIStore((s) => s.setActiveModule);
  const setTool = useUIStore((s) => s.setTool);
  const language = useUIStore((s) => s.language);
  const setLanguage = useUIStore((s) => s.setLanguage);
  const t = useUIStore((s) => s.t);
  const T = t();

  const { undo, redo, canUndo, canRedo } = useHistory();

  const modules: { id: AppModule; label: string }[] = [
    { id: 'frame', label: T.modules.frame },
    { id: 'builder', label: T.modules.builder },
    { id: 'studio', label: T.modules.studio },
  ];

  const tools: { id: ToolType; icon: typeof MousePointer2; label: string }[] = [
    { id: 'select', icon: MousePointer2, label: T.toolbar.select },
    { id: 'draw', icon: PenTool, label: T.toolbar.draw },
    { id: 'delete', icon: Trash2, label: T.toolbar.delete },
  ];

  return (
    <div className="absolute top-4 left-4 right-4 z-20 pointer-events-none">
      <div className="flex items-center justify-between">
        {/* Left: Logo */}
        <div className="pointer-events-auto">
          <div className="bg-white/95 backdrop-blur-xl px-4 py-2 rounded-2xl shadow-lg border border-slate-200 flex items-center gap-2">
            <Box className="w-6 h-6 text-blue-600" />
            <div>
              <h1 className="text-lg font-black text-slate-900 tracking-tight uppercase leading-none">
                {T.app.title}
              </h1>
              <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">
                {T.app.engine || 'SKELCAD ENGINE'}
              </span>
            </div>
          </div>
        </div>

        {/* Center: Tools + Mode Switcher */}
        <div className="pointer-events-auto flex items-center gap-2">
          {/* Tools (only visible in frame mode) */}
          {activeModule === 'frame' && (
            <div className="bg-white/95 backdrop-blur-xl p-1.5 rounded-2xl shadow-lg border border-slate-200 flex items-center gap-1">
              {tools.map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.id}
                    onClick={() => setTool(tool.id)}
                    className={`p-2.5 rounded-xl transition-all group relative ${
                      activeTool === tool.id
                        ? 'bg-blue-600 text-white shadow-lg'
                        : 'hover:bg-slate-100 text-slate-500'
                    }`}
                    title={tool.label}
                  >
                    <Icon size={18} />
                  </button>
                );
              })}

              <div className="w-px h-6 bg-slate-200 mx-1" />

              <button
                onClick={() => canUndo && undo()}
                disabled={!canUndo}
                className={`p-2.5 rounded-xl transition-all ${
                  canUndo
                    ? 'hover:bg-slate-100 text-slate-500'
                    : 'text-slate-300 cursor-not-allowed'
                }`}
                title={`${T.toolbar.undo} (Ctrl+Z)`}
              >
                <Undo2 size={18} />
              </button>

              <button
                onClick={() => canRedo && redo()}
                disabled={!canRedo}
                className={`p-2.5 rounded-xl transition-all ${
                  canRedo
                    ? 'hover:bg-slate-100 text-slate-500'
                    : 'text-slate-300 cursor-not-allowed'
                }`}
                title="Redo (Ctrl+Y)"
              >
                <Redo2 size={18} />
              </button>
            </div>
          )}

          {/* Mode Switcher */}
          <div className="bg-white/95 backdrop-blur-xl p-1.5 rounded-2xl shadow-lg border border-slate-200 flex items-center">
            {modules.map((module) => (
              <button
                key={module.id}
                onClick={() => setActiveModule(module.id)}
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

        {/* Right: Lang + Profile */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={() => setLanguage(language === 'en' ? 'ru' : 'en')}
            className="w-10 h-10 bg-white/95 backdrop-blur-xl rounded-xl shadow-lg border border-slate-200 flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-all font-black text-xs uppercase"
          >
            {language}
          </button>

          <button
            className="h-10 bg-white/95 backdrop-blur-xl rounded-xl shadow-lg border border-slate-200 flex items-center gap-2 pl-1 pr-3 hover:bg-slate-50 transition-all"
          >
            <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center overflow-hidden">
              <User size={16} className="text-slate-400" />
            </div>
            <span className="text-[10px] font-black text-slate-700 uppercase hidden sm:block">
              Guest
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

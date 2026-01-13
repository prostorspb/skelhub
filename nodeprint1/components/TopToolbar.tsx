import React from 'react';
import { useStore } from '../store';
import { AppModule, ToolType } from '../types';
import {
  MousePointer2,
  PenTool,
  Trash2,
  Undo2,
  User,
  BookOpen,
  Box
} from 'lucide-react';

interface TopToolbarProps {
  onOpenDocs: () => void;
  onOpenProjects: () => void;
}

const TopToolbar: React.FC<TopToolbarProps> = ({ onOpenDocs, onOpenProjects }) => {
  const {
    activeModule,
    setActiveModule,
    activeTool,
    setTool,
    undo,
    undoStack,
    language,
    setLanguage,
    currentUser,
    t
  } = useStore();

  const T = t();

  const tools: { id: ToolType; icon: React.ElementType; label: string }[] = [
    { id: 'select', icon: MousePointer2, label: T.toolbar.select },
    { id: 'draw', icon: PenTool, label: T.toolbar.draw },
    { id: 'delete', icon: Trash2, label: T.toolbar.delete },
  ];

  const modules: { id: AppModule; label: string }[] = [
    { id: 'frame', label: T.modules.frame },
    { id: 'builder', label: T.modules.builder },
    { id: 'studio', label: T.modules.studio },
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
                {T.app.engine}
              </span>
            </div>
          </div>
        </div>

        {/* Center: Tools + Mode Switcher */}
        <div className="pointer-events-auto flex items-center gap-2">
          {/* Tools (only visible in frame mode) */}
          {activeModule === 'frame' && (
            <div className="bg-white/95 backdrop-blur-xl p-1.5 rounded-2xl shadow-lg border border-slate-200 flex items-center gap-1">
              {tools.map((tool) => (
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
                  <tool.icon size={18} />
                </button>
              ))}

              <div className="w-px h-6 bg-slate-200 mx-1" />

              <button
                onClick={undo}
                disabled={undoStack.length === 0}
                className={`p-2.5 rounded-xl transition-all ${
                  undoStack.length === 0
                    ? 'opacity-30 cursor-not-allowed text-slate-300'
                    : 'hover:bg-slate-100 text-slate-500'
                }`}
                title={T.toolbar.undo}
              >
                <Undo2 size={18} />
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
            onClick={onOpenDocs}
            className="w-10 h-10 bg-white/95 backdrop-blur-xl rounded-xl shadow-lg border border-slate-200 flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-all"
            title={T.app.docs}
          >
            <BookOpen size={18} />
          </button>

          <button
            onClick={() => setLanguage(language === 'en' ? 'ru' : 'en')}
            className="w-10 h-10 bg-white/95 backdrop-blur-xl rounded-xl shadow-lg border border-slate-200 flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-all font-black text-xs uppercase"
          >
            {language}
          </button>

          <button
            onClick={onOpenProjects}
            className="h-10 bg-white/95 backdrop-blur-xl rounded-xl shadow-lg border border-slate-200 flex items-center gap-2 pl-1 pr-3 hover:bg-slate-50 transition-all"
          >
            <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center overflow-hidden">
              {currentUser ? (
                <img src={currentUser.avatar} alt="" className="w-full h-full" />
              ) : (
                <User size={16} className="text-slate-400" />
              )}
            </div>
            <span className="text-[10px] font-black text-slate-700 uppercase hidden sm:block">
              {currentUser ? currentUser.name : 'Guest'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default TopToolbar;

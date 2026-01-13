import React, { useState } from 'react';
import { useStore } from '../store';
import { CameraView } from '../types';
import { X, BookOpen, Edit3, Check, FileUp, FileDown, User, LayoutGrid, Calendar, Box, Trash2, LogOut } from 'lucide-react';
import { downloadFile } from '../services/exportService';
import TopToolbar from './TopToolbar';
import CommandBar from './CommandBar';
import ContextRibbon from './ContextRibbon';
import StudioView from './StudioView';
import StudioBackground from './StudioBackground';

// --- CUSTOM SCROLLBAR STYLES ---
const ScrollbarStyles = () => (
  <style>{`
    .custom-scrollbar {
      scrollbar-width: thin;
      scrollbar-color: #cbd5e1 transparent;
    }
    .custom-scrollbar::-webkit-scrollbar {
      width: 6px;
    }
    .custom-scrollbar::-webkit-scrollbar-track {
      background: transparent;
    }
    .custom-scrollbar::-webkit-scrollbar-thumb {
      background-color: #cbd5e1;
      border-radius: 20px;
    }
    .custom-scrollbar::-webkit-scrollbar-thumb:hover {
      background-color: #94a3b8;
    }
  `}</style>
);

// --- VIEW CONTROLS ---
const ViewControls = () => {
  const requestView = useStore(state => state.requestView);

  const buttons: { label: string, view: CameraView }[] = [
    { label: 'TOP', view: 'top' },
    { label: 'FRONT', view: 'front' },
    { label: 'RIGHT', view: 'right' },
    { label: 'ISO', view: 'iso' },
  ];

  return (
    <div className="absolute right-6 bottom-6 flex flex-col gap-1 bg-white/90 backdrop-blur p-1.5 rounded-xl shadow-lg border border-slate-200 z-10 pointer-events-auto">
      <div className="grid grid-cols-2 gap-1">
        {buttons.map(btn => (
          <button
            key={btn.label}
            onClick={() => requestView(btn.view)}
            className="text-[9px] px-2.5 py-1.5 hover:bg-blue-600 hover:text-white bg-slate-50 rounded-lg border border-slate-100 font-black transition-all active:scale-95"
          >
            {btn.label}
          </button>
        ))}
      </div>
    </div>
  );
};

// --- PROJECTS MODAL ---
const ProjectsModal = ({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) => {
  const { savedProjects, loadProjectLocal, deleteProjectLocal, currentUser, loginMock, logoutMock, t } = useStore();
  const [loginName, setLoginName] = useState('');
  const [activeTab, setActiveTab] = useState<'projects' | 'auth'>('projects');

  if (!isOpen) return null;

  if (!currentUser && activeTab !== 'auth') {
    setActiveTab('auth');
  }

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (loginName.trim()) {
      loginMock(loginName);
      setActiveTab('projects');
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm pointer-events-auto">
      <div className="bg-white rounded-[32px] w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh] shadow-2xl">
        {/* HEADER */}
        <div className="p-6 bg-white border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-xl font-black text-slate-800 uppercase flex items-center gap-3">
            <LayoutGrid className="text-blue-600" />
            {currentUser ? `Projects: ${currentUser.name}` : 'Personal Account'}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
            <X size={20} className="text-slate-400" />
          </button>
        </div>

        <div className="flex-1 overflow-hidden flex">
          {/* SIDEBAR */}
          <div className="w-48 bg-slate-50 border-r border-slate-100 p-4 flex flex-col gap-2">
            {currentUser && (
              <div className="mb-4 flex flex-col items-center text-center">
                <img src={currentUser.avatar} alt="avatar" className="w-16 h-16 rounded-full bg-slate-200 mb-2" />
                <div className="text-sm font-bold text-slate-700">{currentUser.name}</div>
                <div className="text-[10px] font-bold text-slate-400">PRO Plan</div>
              </div>
            )}

            <button
              onClick={() => setActiveTab('projects')}
              disabled={!currentUser}
              className={`p-3 rounded-xl text-left text-xs font-bold uppercase transition-all ${activeTab === 'projects' ? 'bg-blue-600 text-white shadow-lg shadow-blue-200' : 'text-slate-500 hover:bg-slate-100 disabled:opacity-50'}`}
            >
              My Projects
            </button>
            <button
              onClick={() => currentUser ? logoutMock() : setActiveTab('auth')}
              className={`p-3 rounded-xl text-left text-xs font-bold uppercase transition-all flex items-center gap-2 ${activeTab === 'auth' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:bg-slate-100'}`}
            >
              {currentUser ? <><LogOut size={14} /> Log Out</> : 'Log In'}
            </button>
          </div>

          {/* CONTENT */}
          <div className="flex-1 bg-white overflow-y-auto p-6 custom-scrollbar">
            {/* AUTH TAB */}
            {activeTab === 'auth' && !currentUser && (
              <div className="h-full flex flex-col items-center justify-center text-center">
                <div className="bg-blue-50 p-4 rounded-full mb-4">
                  <User size={32} className="text-blue-600" />
                </div>
                <h3 className="text-xl font-black text-slate-800 mb-2">Welcome Back</h3>
                <p className="text-sm text-slate-400 mb-6 max-w-xs">Sign in to sync your projects across devices.</p>

                <form onSubmit={handleLogin} className="w-full max-w-xs space-y-3">
                  <input
                    type="text"
                    placeholder="Enter your name..."
                    value={loginName}
                    onChange={e => setLoginName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold outline-none focus:ring-2 ring-blue-500"
                    autoFocus
                  />
                  <button type="submit" className="w-full bg-blue-600 text-white py-3 rounded-xl font-black uppercase text-xs hover:bg-blue-700 transition-all">
                    Continue as Guest
                  </button>
                </form>
              </div>
            )}

            {/* PROJECTS TAB */}
            {activeTab === 'projects' && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Saved Projects ({savedProjects.length})</h3>
                  {savedProjects.length === 0 ? (
                    <div className="text-center py-8 text-slate-300 text-sm font-medium">No saved projects yet.</div>
                  ) : (
                    savedProjects.map(project => (
                      <div key={project.id} className="group flex items-center justify-between p-4 bg-white border border-slate-100 rounded-2xl hover:border-blue-200 hover:shadow-lg transition-all">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400">
                            <Box size={20} />
                          </div>
                          <div>
                            <div className="font-bold text-slate-800 text-sm">{project.name}</div>
                            <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400">
                              <Calendar size={10} />
                              {new Date(project.lastModified).toLocaleDateString()}
                              <span className="mx-1">•</span>
                              {Object.keys(project.data.nodes).length} nodes
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => { loadProjectLocal(project.id); onClose(); }}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-[10px] font-black uppercase hover:bg-blue-700"
                          >
                            Load
                          </button>
                          <button
                            onClick={() => {
                              if (window.confirm('Delete this project?')) deleteProjectLocal(project.id);
                            }}
                            className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// --- DOCS MODAL ---
const DevDocsModal = ({ isOpen, onClose }: { isOpen: boolean, onClose: () => void }) => {
  const { docs, updateDoc, t } = useStore();
  const T = t().docs_modal;
  const [tab, setTab] = useState<'readme' | 'todo'>('readme');
  const [isEditing, setIsEditing] = useState(false);
  const [tempContent, setTempContent] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setTempContent(docs[tab]);
      setIsEditing(false);
    }
  }, [isOpen, tab, docs]);

  if (!isOpen) return null;

  const handleSave = () => {
    updateDoc(tab, tempContent);
    setIsEditing(false);
  };

  const handleExportMd = () => {
    downloadFile(docs[tab], `${tab}.md`, 'text/markdown');
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm pointer-events-auto">
      <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh] border border-white/20">
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BookOpen className="text-blue-400" />
            <h2 className="text-sm font-black tracking-tight uppercase">{T.title}</h2>
          </div>
          <div className="flex items-center gap-2">
            {!isEditing ? (
              <button
                onClick={() => setIsEditing(true)}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase transition-all"
              >
                <Edit3 size={12} /> {T.edit}
              </button>
            ) : (
              <button
                onClick={handleSave}
                className="flex items-center gap-2 bg-green-600 hover:bg-green-700 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase transition-all"
              >
                <Check size={12} /> {T.done}
              </button>
            )}
            <button onClick={onClose} className="hover:bg-white/10 p-2 rounded-full transition-colors">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="flex border-b border-slate-100 bg-slate-50 overflow-x-auto">
          <button
            onClick={() => { setTab('readme'); setIsEditing(false); }}
            className={`flex-1 min-w-[120px] py-4 font-black text-[10px] uppercase tracking-widest transition-all ${tab === 'readme' ? 'text-blue-600 border-b-2 border-blue-600 bg-white' : 'text-slate-400 hover:bg-slate-100'}`}
          >
            README.md
          </button>
          <button
            onClick={() => { setTab('todo'); setIsEditing(false); }}
            className={`flex-1 min-w-[120px] py-4 font-black text-[10px] uppercase tracking-widest transition-all ${tab === 'todo' ? 'text-blue-600 border-b-2 border-blue-600 bg-white' : 'text-slate-400 hover:bg-slate-100'}`}
          >
            TODO.md
          </button>
        </div>

        <div className="flex-1 overflow-hidden flex flex-col bg-white">
          <div className="flex items-center justify-between px-4 py-2 bg-slate-50 border-b border-slate-100">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
              {tab}.md
            </span>
            <div className="flex gap-3">
              <button
                onClick={handleExportMd}
                className="flex items-center gap-1 text-[8px] font-black text-slate-600 hover:text-blue-600 uppercase"
              >
                <FileDown size={10} /> {T.export}
              </button>
            </div>
          </div>
          {isEditing ? (
            <textarea
              value={tempContent}
              onChange={(e) => setTempContent(e.target.value)}
              className="w-full h-full p-4 font-mono text-xs outline-none resize-none text-slate-700 leading-relaxed bg-slate-50/30"
              placeholder="..."
            />
          ) : (
            <div className="p-4 overflow-y-auto h-full custom-scrollbar">
              <pre className="whitespace-pre-wrap font-sans text-slate-700 leading-relaxed text-xs">
                {docs[tab]}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// --- MAIN LAYOUT ---
const Layout = ({ children }: { children?: React.ReactNode }) => {
  const { activeModule } = useStore();
  const [isProjectsOpen, setIsProjectsOpen] = useState(false);
  const [isDocsOpen, setIsDocsOpen] = useState(false);

  return (
    <div className="w-full h-screen relative bg-slate-100 overflow-hidden font-sans select-none">
      <ScrollbarStyles />

      {/* 3D Model Background (Studio Mode) */}
      {activeModule === 'studio' && <StudioBackground />}

      {/* 3D Scene */}
      <div className="absolute inset-0 z-0">
        {children}
      </div>

      {/* UI Layer */}
      <div className="absolute inset-0 z-10 pointer-events-none">
        {/* Top Toolbar */}
        <TopToolbar
          onOpenDocs={() => setIsDocsOpen(true)}
          onOpenProjects={() => setIsProjectsOpen(true)}
        />

        {/* Context Ribbon (appears when something selected) */}
        <ContextRibbon />

        {/* Studio View (parts breakdown) */}
        {activeModule === 'studio' && <StudioView />}

        {/* View Controls (bottom right) */}
        <ViewControls />

        {/* Command Bar (bottom center) */}
        <CommandBar />

        {/* Modals */}
        <ProjectsModal isOpen={isProjectsOpen} onClose={() => setIsProjectsOpen(false)} />
        <DevDocsModal isOpen={isDocsOpen} onClose={() => setIsDocsOpen(false)} />
      </div>
    </div>
  );
};

export default Layout;

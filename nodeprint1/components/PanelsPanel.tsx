
import React, { useState } from 'react';
import { useStore } from '../store';
import { Panel } from '../types';
import { LayoutTemplate, Trash2, Edit2, Sliders, ChevronDown, Plus, Download, FileCode } from 'lucide-react';
import { downloadFile, generatePanelSCAD } from '../services/exportService';

const Section: React.FC<{ 
    title: string; 
    icon?: any; 
    defaultOpen?: boolean; 
    children: React.ReactNode;
}> = ({ title, icon: Icon, defaultOpen = false, children }) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);

    return (
        <section className="bg-white border border-slate-200 rounded-[24px] overflow-hidden transition-all duration-300">
            <div 
                onClick={() => setIsOpen(!isOpen)}
                className={`p-4 flex items-center justify-between cursor-pointer select-none transition-colors ${isOpen ? 'bg-white' : 'bg-slate-50 hover:bg-slate-100'}`}
            >
                <h3 className={`text-[10px] font-black uppercase tracking-widest flex items-center gap-2 ${isOpen ? 'text-blue-600' : 'text-slate-500'}`}>
                    {Icon && <Icon size={14} className={isOpen ? "text-blue-500" : "text-slate-400"} />} 
                    {title}
                </h3>
                <div className={`p-1 rounded-full transition-all ${isOpen ? 'bg-slate-100 rotate-180' : ''}`}>
                    <ChevronDown size={14} className="text-slate-400" />
                </div>
            </div>
            
            <div className={`transition-all duration-300 ease-in-out overflow-hidden ${isOpen ? 'max-h-[800px] opacity-100' : 'max-h-0 opacity-0'}`}>
                <div className="p-4 pt-0 border-t border-slate-100/50">
                    <div className="pt-4 space-y-4">
                        {children}
                    </div>
                </div>
            </div>
        </section>
    );
};

const PanelsPanel = () => {
    const { panels, selection, updatePanel, deletePanel, addPanel, t, setSelection, nodes } = useStore();
    // Assuming we might add translations for panels later, using placeholders or generic for now
    // const T = t().panels_panel; 

    const selectedPanel = selection?.type === 'panel' ? panels[selection.id] : null;
    const selectedGhost = selection?.type === 'ghost' ? selection : null;

    const handleCreatePanel = () => {
        if (selectedGhost && selectedGhost.data) {
            addPanel(selectedGhost.data); // data contains nodeIds
        }
    };

    const handleExportPanel = () => {
        if (selectedPanel) {
            const scad = generatePanelSCAD(selectedPanel, useStore.getState());
            downloadFile(scad, `panel_${selectedPanel.id.substring(0,6)}.scad`, 'text/plain');
        }
    };

    return (
        <div className="absolute inset-0 overflow-y-auto p-5 custom-scrollbar space-y-4">
            {/* --- EDITOR FOR SELECTED PANEL OR GHOST --- */}
            <Section title="Panel Settings" icon={Edit2} defaultOpen={true}>
                {selectedGhost ? (
                    <div className="space-y-4">
                        <div className="bg-green-50 p-4 rounded-xl border border-green-100 text-center">
                            <h4 className="text-xs font-black text-green-700 uppercase mb-2">Ghost Face Selected</h4>
                            <p className="text-[10px] text-green-600 mb-4">
                                {selectedGhost.data.length} vertices selected. Click below to create a physical panel.
                            </p>
                            <button 
                                onClick={handleCreatePanel}
                                className="w-full flex items-center justify-center gap-2 p-3 bg-green-600 hover:bg-green-700 text-white rounded-xl text-[10px] font-black uppercase transition-all shadow-lg shadow-green-200"
                            >
                                <Plus size={14} /> Create Panel
                            </button>
                        </div>
                    </div>
                ) : selectedPanel ? (
                    <div className="space-y-4">
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 mb-4">
                             <div className="flex justify-between items-center">
                                <span className="text-[10px] font-bold text-slate-500 uppercase">Selected ID</span>
                                <span className="text-[10px] font-mono text-slate-400">{selectedPanel.id.substring(0,8)}...</span>
                             </div>
                             
                             <div className="flex gap-2 mt-3">
                                 <button 
                                    onClick={handleExportPanel}
                                    className="flex-1 flex items-center justify-center gap-2 p-2 bg-blue-600 text-white hover:bg-blue-700 rounded-lg text-[9px] font-black uppercase transition-colors"
                                 >
                                    <FileCode size={12} /> Export SCAD
                                 </button>
                                 <button 
                                    onClick={() => deletePanel(selectedPanel.id)}
                                    className="flex-1 flex items-center justify-center gap-2 p-2 bg-red-50 text-red-500 hover:bg-red-100 rounded-lg text-[9px] font-black uppercase transition-colors"
                                 >
                                    <Trash2 size={12} /> Delete
                                 </button>
                             </div>
                        </div>

                        <div>
                            <div className="flex justify-between mb-1"><span className="text-[9px] font-bold text-slate-600 uppercase">Thickness</span><span className="text-[9px] font-mono text-slate-400">{selectedPanel.thickness}mm</span></div>
                            <input 
                                type="range" min="1" max="20" step="0.5" 
                                value={selectedPanel.thickness} 
                                onChange={(e) => updatePanel(selectedPanel.id, { thickness: Number(e.target.value) })} 
                                className="w-full h-1.5 bg-slate-100 rounded-full appearance-none cursor-pointer accent-blue-500" 
                            />
                        </div>

                        <div>
                            <div className="flex justify-between mb-1"><span className="text-[9px] font-bold text-slate-600 uppercase">Gap (Offset)</span><span className="text-[9px] font-mono text-slate-400">{selectedPanel.offset}mm</span></div>
                            <input
                                type="range" min="0" max="5" step="0.1"
                                value={selectedPanel.offset}
                                onChange={(e) => updatePanel(selectedPanel.id, { offset: Number(e.target.value) })}
                                className="w-full h-1.5 bg-slate-100 rounded-full appearance-none cursor-pointer accent-blue-500"
                            />
                        </div>

                        <div>
                             <span className="text-[9px] font-bold text-slate-600 uppercase block mb-2">Color</span>
                             <div className="grid grid-cols-5 gap-2">
                                {['#ffffff', '#1e293b', '#ef4444', '#3b82f6', '#10b981', '#f59e0b'].map(c => (
                                    <button 
                                        key={c}
                                        onClick={() => updatePanel(selectedPanel.id, { color: c })}
                                        className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 ${selectedPanel.color === c ? 'border-slate-400 scale-110' : 'border-transparent'}`}
                                        style={{ backgroundColor: c }}
                                    />
                                ))}
                             </div>
                        </div>
                        
                         <div>
                            <div className="flex justify-between mb-1"><span className="text-[9px] font-bold text-slate-600 uppercase">Opacity</span><span className="text-[9px] font-mono text-slate-400">{Math.round(selectedPanel.opacity * 100)}%</span></div>
                            <input 
                                type="range" min="0.1" max="1" step="0.1" 
                                value={selectedPanel.opacity} 
                                onChange={(e) => updatePanel(selectedPanel.id, { opacity: Number(e.target.value) })} 
                                className="w-full h-1.5 bg-slate-100 rounded-full appearance-none cursor-pointer accent-blue-500" 
                            />
                        </div>
                    </div>
                ) : (
                    <div className="text-center py-6">
                        <LayoutTemplate size={32} className="mx-auto text-slate-200 mb-2" />
                        <p className="text-[10px] font-bold text-slate-400 uppercase">Select a face to create panel</p>
                    </div>
                )}
            </Section>

            {/* --- LIST OF PANELS --- */}
            <Section title="Panel List" icon={LayoutTemplate}>
                {Object.values(panels).length === 0 ? (
                    <div className="text-center py-4 text-[10px] text-slate-400 font-medium">No panels created. Select a ghost face to start.</div>
                ) : (
                    <div className="space-y-2">
                        {(Object.values(panels) as Panel[]).map(panel => (
                            <div 
                                key={panel.id}
                                onClick={() => setSelection({ type: 'panel', id: panel.id })}
                                className={`p-2 rounded-xl flex items-center justify-between cursor-pointer border transition-colors ${
                                    selection?.id === panel.id 
                                    ? 'bg-blue-50 border-blue-200 shadow-sm' 
                                    : 'bg-white border-slate-100 hover:border-blue-100'
                                }`}
                            >
                                <div className="flex items-center gap-2">
                                    <div className="w-3 h-3 rounded-full border border-black/10" style={{ backgroundColor: panel.color, opacity: panel.opacity }} />
                                    <span className="text-[10px] font-bold text-slate-600">Panel {panel.id.substring(0,4)}</span>
                                </div>
                                <div className="text-[9px] font-mono text-slate-400">{panel.thickness}mm</div>
                            </div>
                        ))}
                    </div>
                )}
            </Section>
        </div>
    );
};

export default PanelsPanel;

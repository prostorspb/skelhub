
import React, { useMemo, useState } from 'react';
import { useStore } from '../store';
import { ConnectorType, Edge, ConnectorPrimitive, Node, Material } from '../types';
import { Box, Circle, Sprout, Ruler, Hexagon, Component, Download, ArrowRightLeft, Printer, MousePointerSquareDashed, Archive, Minimize2, ChevronDown, Sparkles, BrainCircuit, Loader2, Send } from 'lucide-react';
import { downloadFile, generateSingleNodeSCAD, generateZipBundle, generateCondensedSCAD } from '../services/exportService';

interface ConnectorTypeCardProps { 
    type: ConnectorType; label: string; icon: any; isActive: boolean; onClick: () => void;
}

const ConnectorTypeCard: React.FC<ConnectorTypeCardProps> = ({ type, label, icon: Icon, isActive, onClick }) => (
    <button 
        onClick={onClick}
        className={`w-full flex items-center gap-3 p-3 rounded-2xl border-2 transition-all group text-left ${isActive ? 'border-blue-500 bg-blue-50' : 'border-slate-100 bg-white hover:border-blue-200'}`}
    >
        <div className={`p-2.5 rounded-xl ${isActive ? 'bg-blue-500 text-white shadow-lg shadow-blue-200' : 'bg-slate-100 text-slate-500 group-hover:bg-blue-100 group-hover:text-blue-500'}`}><Icon size={18} /></div>
        <div><div className={`text-[10px] font-black uppercase tracking-wider ${isActive ? 'text-blue-900' : 'text-slate-500 group-hover:text-slate-700'}`}>{label}</div></div>
    </button>
);

const Section: React.FC<{ 
    title: string; 
    icon?: any; 
    defaultOpen?: boolean; 
    children: React.ReactNode;
    headerAction?: React.ReactNode;
    className?: string;
}> = ({ title, icon: Icon, defaultOpen = false, children, headerAction, className = "" }) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);

    return (
        <section className={`bg-white border border-slate-200 rounded-[24px] overflow-hidden transition-all duration-300 ${className}`}>
            <div 
                onClick={() => setIsOpen(!isOpen)}
                className={`p-4 flex items-center justify-between cursor-pointer select-none transition-colors ${isOpen ? 'bg-white' : 'bg-slate-50 hover:bg-slate-100'}`}
            >
                <h3 className={`text-[10px] font-black uppercase tracking-widest flex items-center gap-2 ${isOpen ? 'text-blue-600' : 'text-slate-500'}`}>
                    {Icon && <Icon size={14} className={isOpen ? "text-blue-500" : "text-slate-400"} />} 
                    {title}
                </h3>
                <div className="flex items-center gap-2">
                    {headerAction}
                    <div className={`p-1 rounded-full transition-all ${isOpen ? 'bg-slate-100 rotate-180' : ''}`}>
                         <ChevronDown size={14} className="text-slate-400" />
                    </div>
                </div>
            </div>
            
            <div className={`transition-all duration-300 ease-in-out overflow-hidden ${isOpen ? 'max-h-[2000px] opacity-100' : 'max-h-0 opacity-0'}`}>
                <div className="p-4 pt-0 border-t border-slate-100/50">
                    <div className="pt-4 space-y-4">
                        {children}
                    </div>
                </div>
            </div>
        </section>
    );
};

const ConnectorsPanel = () => {
    const { defaultConnectorType, setDefaultConnectorType, tolerance, setTolerance, connectorConfig, updateConnectorConfig, nodes, edges, materials, updateMaterial, t, selection, isGeneratingConnector, generateAIConnector } = useStore();
    const T = t().connectors_panel;
    
    const [aiPrompt, setAiPrompt] = useState('');

    const styles: { id: ConnectorType, label: string, icon: any }[] = [
        { id: 'simple', label: T.style_simple, icon: Component },
        { id: 'primitive', label: T.style_primitive, icon: Box },
        { id: 'bionic', label: T.style_bionic, icon: Sprout },
    ];
    const primitives: { id: ConnectorPrimitive, icon: any }[] = [
        { id: 'sphere', icon: Circle }, { id: 'cube', icon: Box }, { id: 'polygon', icon: Hexagon },
    ];
    
    const activeMaterialList = useMemo(() => {
        const used = new Set((Object.values(edges) as Edge[]).map(e => e.materialId));
        return (Object.values(materials) as Material[]).filter(m => used.has(m.id));
    }, [edges, materials]);

    const handleExportCondensed = () => {
        const allIds = Object.keys(nodes).filter(id => (Object.values(edges) as Edge[]).some(e => e.fromNode === id || e.toNode === id));
        downloadFile(generateCondensedSCAD(useStore.getState(), allIds), 'skel_condensed_3d.scad', 'text/plain');
    };
    
    const handleExportZip = () => {
        const allIds = Object.keys(nodes).filter(id => (Object.values(edges) as Edge[]).some(e => e.fromNode === id || e.toNode === id));
        generateZipBundle(useStore.getState(), allIds);
    };

    const handleExportSelected = () => {
        if (selection?.type === 'node') {
            downloadFile(generateSingleNodeSCAD(useStore.getState(), selection.id), `skel_node_${selection.id.substring(0,4)}.scad`, 'text/plain');
        }
    };

    const isNodeSelected = selection?.type === 'node';

    return (
        <div className="absolute inset-0 overflow-y-auto p-5 custom-scrollbar space-y-4">
            {/* --- AI CONNECTOR GENERATOR --- */}
            <Section title="AI Design Studio" icon={BrainCircuit} defaultOpen={isNodeSelected} className="border-purple-200 bg-purple-50/20">
                {isNodeSelected ? (
                    <div className="space-y-3">
                        <textarea 
                            value={aiPrompt}
                            onChange={(e) => setAiPrompt(e.target.value)}
                            placeholder="Describe custom core shape (e.g. 'Voronoi cage', 'Giger style organic')..."
                            className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs font-medium outline-none focus:ring-2 ring-purple-500/20 min-h-[70px] resize-none"
                        />
                        <div className="grid grid-cols-2 gap-2">
                            <button 
                                onClick={() => generateAIConnector(selection.id, 'strict', aiPrompt)}
                                disabled={isGeneratingConnector || !aiPrompt.trim()}
                                className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-900 text-white font-black text-[9px] uppercase hover:bg-slate-800 disabled:opacity-50 transition-all"
                            >
                                {isGeneratingConnector ? <Loader2 size={12} className="animate-spin"/> : <Box size={12}/>}
                                Strict SCAD
                            </button>
                            <button 
                                onClick={() => generateAIConnector(selection.id, 'organic', aiPrompt)}
                                disabled={isGeneratingConnector || !aiPrompt.trim()}
                                className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-purple-600 text-white font-black text-[9px] uppercase hover:bg-purple-700 shadow-lg shadow-purple-200 disabled:opacity-50 transition-all"
                            >
                                {isGeneratingConnector ? <Loader2 size={12} className="animate-spin"/> : <Sparkles size={12}/>}
                                Organic SCAD
                            </button>
                        </div>
                        {nodes[selection.id].customScad && (
                            <div className="flex items-center gap-2 text-[8px] font-black text-green-600 uppercase bg-green-50 p-2 rounded-lg border border-green-100">
                                <Sparkles size={10} /> Node has custom AI geometry
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="py-4 text-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">Select a node to start AI design</p>
                    </div>
                )}
            </Section>

            {/* --- EXPORT SECTION --- */}
            <Section title={T.production_opts} icon={Printer} defaultOpen={false} className="border-blue-200 bg-blue-50/30">
                <div className="grid grid-cols-2 gap-2">
                    <button onClick={handleExportCondensed} className="bg-slate-900 hover:bg-slate-800 text-white p-3 rounded-xl text-[10px] font-black uppercase flex flex-col items-center justify-center gap-2 group transition-all">
                        <Minimize2 size={16} className="text-blue-400" />
                        <span>Condensed 3D</span>
                    </button>
                    <button onClick={handleExportZip} className="bg-slate-900 hover:bg-slate-800 text-white p-3 rounded-xl text-[10px] font-black uppercase flex flex-col items-center justify-center gap-2 group transition-all">
                        <Archive size={16} className="text-green-400" />
                        <span>ZIP Archive</span>
                    </button>
                    {isNodeSelected && (
                        <button onClick={handleExportSelected} className="col-span-2 bg-blue-600 hover:bg-blue-700 text-white p-3 rounded-xl text-[10px] font-black uppercase flex items-center justify-between group transition-all">
                            <div className="flex items-center gap-3"><MousePointerSquareDashed size={14} /><span>{T.download_node}</span></div>
                            <Download size={14} />
                        </button>
                    )}
                </div>
            </Section>

            {/* --- ANATOMY & TOLERANCE --- */}
            <Section title={T.anatomy} icon={Ruler} defaultOpen={false}>
                 <div className="space-y-4">
                    <div><div className="flex justify-between mb-1"><span className="text-[9px] font-bold text-slate-600 uppercase">{T.center_size}</span><span className="text-[9px] font-mono text-slate-400">{connectorConfig.baseSize}mm</span></div><input type="range" min="5" max="50" step="1" value={connectorConfig.baseSize} onChange={(e) => updateConnectorConfig({ baseSize: Number(e.target.value) })} className="w-full h-1.5 bg-slate-100 rounded-full appearance-none cursor-pointer accent-blue-500" /></div>
                    <div><div className="flex justify-between mb-1"><span className="text-[9px] font-bold text-slate-600 uppercase">{T.neck_ratio}</span><span className="text-[9px] font-mono text-slate-400">{connectorConfig.neckLength}mm</span></div><input type="range" min="0" max="100" step="1" value={connectorConfig.neckLength} onChange={(e) => updateConnectorConfig({ neckLength: Number(e.target.value) })} className="w-full h-1.5 bg-slate-100 rounded-full appearance-none cursor-pointer accent-blue-500" /></div>
                    <div><div className="flex justify-between mb-1"><span className="text-[9px] font-bold text-slate-600 uppercase">{T.grip_thickening}</span><span className="text-[9px] font-mono text-slate-400">{(connectorConfig.thickening * 100).toFixed(0)}%</span></div><input type="range" min="0" max="1" step="0.05" value={connectorConfig.thickening} onChange={(e) => updateConnectorConfig({ thickening: Number(e.target.value) })} className="w-full h-1.5 bg-slate-100 rounded-full appearance-none cursor-pointer accent-blue-500" /></div>
                    <div><div className="flex justify-between mb-1"><span className="text-[9px] font-bold text-slate-600 uppercase">{T.leg_taper}</span><span className="text-[9px] font-mono text-slate-400">{(connectorConfig.taper * 100).toFixed(0)}%</span></div><input type="range" min="0" max="1" step="0.05" value={connectorConfig.taper} onChange={(e) => updateConnectorConfig({ taper: Number(e.target.value) })} className="w-full h-1.5 bg-slate-100 rounded-full appearance-none cursor-pointer accent-blue-500" /></div>
                    <div className="pt-2 border-t border-slate-100"><div className="flex justify-between mb-1"><span className="text-[9px] font-bold text-slate-400 uppercase">{T.tolerance}</span><span className="text-[9px] font-mono text-slate-400">{tolerance}mm</span></div><input type="range" min="0" max="1" step="0.05" value={tolerance} onChange={(e) => setTolerance(parseFloat(e.target.value))} className="w-full h-1.5 bg-slate-100 rounded-full appearance-none cursor-pointer accent-slate-400" /></div>
                 </div>
            </Section>

            {/* --- CONNECTION SETTINGS --- */}
             <Section title={T.connection_settings} icon={ArrowRightLeft} defaultOpen={false}>
                 <p className="text-[9px] text-slate-400 mb-4">{T.material_override_hint}</p>
                 <div className="space-y-3">
                    {activeMaterialList.map(mat => (
                        <div key={mat.id} className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                            <div className="flex items-center gap-2 mb-2"><div className="w-2 h-2 rounded-full" style={{backgroundColor: mat.color}} /><span className="text-[10px] font-black text-slate-700 truncate">{mat.name}</span></div>
                            {mat.form === 'tube' && (
                                <div className="flex gap-1 mb-2 bg-slate-200 p-1 rounded-lg">
                                    <button onClick={() => updateMaterial(mat.id, { connectionType: 'sleeve' })} className={`flex-1 text-[8px] font-black py-1 rounded uppercase ${mat.connectionType === 'sleeve' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'}`}>{T.type_sleeve}</button>
                                    <button onClick={() => updateMaterial(mat.id, { connectionType: 'peg' })} className={`flex-1 text-[8px] font-black py-1 rounded uppercase ${mat.connectionType === 'peg' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'}`}>{T.type_peg}</button>
                                </div>
                            )}
                            <div className="flex items-center gap-2"><span className="text-[8px] font-black text-slate-400 uppercase w-12">{T.depth}</span><input type="number" value={mat.insertionDepth} onChange={e => updateMaterial(mat.id, { insertionDepth: Number(e.target.value) })} className="flex-1 bg-white border border-slate-200 rounded-lg px-2 py-1 text-[10px] font-bold text-center" /><span className="text-[8px] font-black text-slate-400">mm</span></div>
                        </div>
                    ))}
                 </div>
             </Section>

            {/* --- STYLE --- */}
            <Section title={T.style} icon={Component} defaultOpen={false}>
                <div className="space-y-2">{styles.map((style) => (<ConnectorTypeCard key={style.id} type={style.id} label={style.label} icon={style.icon} isActive={defaultConnectorType === style.id} onClick={() => setDefaultConnectorType(style.id)} />))}</div>
                {(defaultConnectorType === 'primitive' || defaultConnectorType === 'simple') && (
                    <div className="mt-4 pt-4 border-t border-slate-100">
                         <h3 className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-3">{T.shape}</h3>
                         <div className="flex gap-2">{primitives.map(p => (<button key={p.id} onClick={() => updateConnectorConfig({ primitiveShape: p.id })} className={`flex-1 py-3 rounded-xl flex items-center justify-center transition-all ${connectorConfig.primitiveShape === p.id ? 'bg-white shadow-md text-blue-600 ring-2 ring-blue-100' : 'text-slate-100 bg-slate-50 hover:bg-white'}`}><p.icon size={20} /></button>))}</div>
                    </div>
                )}
            </Section>
        </div>
    );
};
export default ConnectorsPanel;

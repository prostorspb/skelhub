
import React, { useMemo, useState } from 'react';
import { useStore } from '../store';
import { Material, Edge, ProfileShape, ProfileForm } from '../types';
import { Plus, Edit2, Box, AlertTriangle, Scissors, Circle, Square, Hexagon, Disc, ArrowRightLeft, Library, ChevronDown } from 'lucide-react';
import { MATERIAL_PRESETS } from '../constants';
import * as THREE from 'three';

interface MaterialCardProps {
  material: Material;
  isUsed: boolean;
  count: number;
}

const MaterialCard: React.FC<MaterialCardProps> = ({ material, isUsed, count }) => {
    const { updateMaterial, selection, updateEdge, t } = useStore();
    const T = t().rods_panel;
    const [isEditing, setIsEditing] = useState(false);
    
    const isSelectedEdge = selection?.type === 'edge';
    
    const handleApply = () => {
        if (isSelectedEdge && selection) {
            updateEdge(selection.id, { materialId: material.id });
        }
    };

    const updateGeometry = (updates: Partial<Material>) => {
        // Auto-calculate legacy properties for compatibility
        const newMat = { ...material, ...updates };
        
        // If switching to solid, force sleeve type
        if (updates.form === 'solid') {
            newMat.connectionType = 'sleeve';
        }

        const innerD = newMat.form === 'solid' ? 0 : Math.max(0, newMat.outerDimension - (newMat.wallThickness * 2));
        
        updateMaterial(material.id, {
            ...newMat,
            innerDiameter: innerD,
            outerDiameter: newMat.outerDimension
        });
    };

    if (isEditing) {
        return (
            <div className="bg-white p-4 rounded-2xl border-2 border-blue-100 shadow-xl space-y-4 relative z-10 animate-in fade-in zoom-in-95 duration-200">
                {/* Header Name */}
                <input 
                    className="w-full text-sm font-black text-slate-800 border-b border-slate-200 pb-1 outline-none placeholder:text-slate-300" 
                    value={material.name} 
                    onChange={e => updateMaterial(material.id, { name: e.target.value })}
                    placeholder="Material Name"
                />

                {/* 1. Shape Selector */}
                <div>
                    <div className="text-[9px] font-black text-slate-400 uppercase mb-1.5">Profile Shape</div>
                    <div className="flex gap-1">
                        {[
                            { id: 'round', icon: Circle, label: 'Round' },
                            { id: 'square', icon: Square, label: 'Square' },
                            { id: 'polygon', icon: Hexagon, label: 'Poly' }
                        ].map(s => (
                            <button 
                                key={s.id}
                                onClick={() => updateGeometry({ shape: s.id as ProfileShape })}
                                className={`flex-1 py-1.5 rounded-lg flex flex-col items-center gap-1 transition-all ${
                                    material.shape === s.id 
                                    ? 'bg-blue-600 text-white shadow-md' 
                                    : 'bg-slate-50 text-slate-400 hover:bg-slate-100'
                                }`}
                            >
                                <s.icon size={14} />
                                <span className="text-[8px] font-bold uppercase">{s.label}</span>
                            </button>
                        ))}
                    </div>
                </div>

                {/* 2. Form Selector (Tube vs Solid) */}
                <div>
                     <div className="text-[9px] font-black text-slate-400 uppercase mb-1.5">Construction</div>
                     <div className="flex gap-1 p-1 bg-slate-100 rounded-lg">
                        <button 
                            onClick={() => updateGeometry({ form: 'tube' })}
                            className={`flex-1 flex items-center justify-center gap-1 py-1 rounded-md text-[9px] font-black uppercase transition-all ${
                                material.form === 'tube' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400'
                            }`}
                        >
                            <Disc size={10} /> Tube
                        </button>
                        <button 
                            onClick={() => updateGeometry({ form: 'solid' })}
                            className={`flex-1 flex items-center justify-center gap-1 py-1 rounded-md text-[9px] font-black uppercase transition-all ${
                                material.form === 'solid' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400'
                            }`}
                        >
                            <Circle size={10} className="fill-current" /> Solid
                        </button>
                     </div>
                </div>

                {/* 3. Connection Type (Only for Tubes) */}
                {material.form === 'tube' && (
                     <div className="bg-blue-50/50 p-2 rounded-lg border border-blue-100">
                        <div className="text-[9px] font-black text-blue-400 uppercase mb-1.5 flex items-center gap-1">
                            <ArrowRightLeft size={10} /> Connector Type
                        </div>
                        <div className="flex gap-2">
                             <button 
                                onClick={() => updateMaterial(material.id, { connectionType: 'sleeve' })}
                                className={`flex-1 py-1.5 rounded-md text-[9px] font-bold uppercase transition-all border ${
                                    material.connectionType === 'sleeve' || !material.connectionType
                                    ? 'bg-white border-blue-200 text-blue-700 shadow-sm' 
                                    : 'border-transparent text-slate-400 hover:bg-white/50'
                                }`}
                            >
                                Sleeve (Outer)
                            </button>
                             <button 
                                onClick={() => updateMaterial(material.id, { connectionType: 'peg' })}
                                className={`flex-1 py-1.5 rounded-md text-[9px] font-bold uppercase transition-all border ${
                                    material.connectionType === 'peg' 
                                    ? 'bg-white border-blue-200 text-blue-700 shadow-sm' 
                                    : 'border-transparent text-slate-400 hover:bg-white/50'
                                }`}
                            >
                                Peg (Inner)
                            </button>
                        </div>
                     </div>
                )}

                {/* 4. Dimensions */}
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="text-[8px] font-black text-slate-400 uppercase block mb-1">
                             {material.shape === 'round' ? 'Outer Ø' : 'Width'} (mm)
                        </label>
                        <input type="number" className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold" 
                            value={material.outerDimension} onChange={e => updateGeometry({ outerDimension: Number(e.target.value) })} />
                    </div>
                    
                    {material.form === 'tube' && (
                        <div>
                            <label className="text-[8px] font-black text-slate-400 uppercase block mb-1">Wall (mm)</label>
                            <input type="number" className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold" 
                                value={material.wallThickness} onChange={e => updateGeometry({ wallThickness: Number(e.target.value) })} />
                        </div>
                    )}
                    
                    {material.shape === 'polygon' && (
                         <div>
                            <label className="text-[8px] font-black text-slate-400 uppercase block mb-1">Sides</label>
                            <input type="number" min="3" max="12" className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold" 
                                value={material.sides || 6} onChange={e => updateGeometry({ sides: Number(e.target.value) })} />
                        </div>
                    )}

                    <div>
                        <label className="text-[8px] font-black text-slate-400 uppercase block mb-1">Depth</label>
                        <input type="number" className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold" 
                            value={material.insertionDepth} onChange={e => updateMaterial(material.id, { insertionDepth: Number(e.target.value) })} />
                    </div>
                </div>
                
                {/* 5. Limits */}
                <div className="pt-2 border-t border-slate-100">
                     <label className="text-[8px] font-black text-slate-400 uppercase block mb-1">Max Length (mm)</label>
                     <input type="number" className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold" 
                            value={material.maxLength || 0} onChange={e => updateMaterial(material.id, { maxLength: Number(e.target.value) })} />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                    <button onClick={() => setIsEditing(false)} className="w-full bg-slate-900 text-white p-2 rounded-xl text-[10px] font-black uppercase hover:bg-slate-800 transition-colors">
                        Done
                    </button>
                </div>
            </div>
        )
    }

    return (
        <div 
            onClick={handleApply}
            className={`relative p-3 rounded-2xl border transition-all cursor-pointer group hover:shadow-md ${
                isSelectedEdge ? 'border-blue-200 hover:border-blue-500 hover:bg-blue-50' : 'border-slate-100 bg-white'
            }`}
        >
            <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full shadow-sm" style={{ backgroundColor: material.color }} />
                    <span className="text-xs font-bold text-slate-700 truncate max-w-[120px]">{material.name}</span>
                </div>
                <button 
                    onClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
                    className="text-slate-300 hover:text-slate-600 p-1 hover:bg-slate-100 rounded"
                >
                    <Edit2 size={12} />
                </button>
            </div>
            
            <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2 text-[9px] font-bold text-slate-500">
                    <span className="uppercase bg-slate-100 px-1 rounded">{material.shape}</span>
                    <span className="uppercase bg-slate-100 px-1 rounded">{material.form}</span>
                    {material.form === 'tube' && (
                        <span className={`uppercase px-1 rounded ${material.connectionType === 'peg' ? 'bg-orange-100 text-orange-600' : 'bg-blue-100 text-blue-600'}`}>
                            {material.connectionType || 'sleeve'}
                        </span>
                    )}
                </div>
                <div className="text-[9px] font-mono text-slate-400">
                     Size: {material.outerDimension}mm {material.form === 'tube' && `/ Wall: ${material.wallThickness}mm`}
                </div>
            </div>

            {count > 0 && (
                <div className="absolute top-3 right-3 bg-slate-100 px-1.5 py-0.5 rounded text-[9px] font-black text-slate-500">
                    x{count}
                </div>
            )}

            {isSelectedEdge && (
                <div className="absolute inset-0 flex items-center justify-center bg-blue-600/10 backdrop-blur-[1px] rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                     <span className="bg-white text-blue-600 px-2 py-1 rounded-full text-[9px] font-black shadow-sm uppercase">Apply</span>
                </div>
            )}
        </div>
    );
};

// Collapsible Section (Duplicated slightly for modularity in this context)
const Section: React.FC<{ 
    title: string; 
    icon?: any; 
    defaultOpen?: boolean; 
    children: React.ReactNode;
    headerAction?: React.ReactNode;
}> = ({ title, icon: Icon, defaultOpen = false, children, headerAction }) => {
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
                <div className="flex items-center gap-2">
                    {headerAction}
                    <div className={`p-1 rounded-full transition-all ${isOpen ? 'bg-slate-100 rotate-180' : ''}`}>
                         <ChevronDown size={14} className="text-slate-400" />
                    </div>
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


const RodsPanel = () => {
    const { materials, edges, nodes, addMaterial, splitAllLongEdges, t } = useStore();
    const T = t().rods_panel;
    const [isAddOpen, setIsAddOpen] = useState(false);

    // Calculate BOM logic
    const bomData = useMemo(() => {
        const groups: Record<string, { materialName: string, length: number, count: number, totalLen: number, isTooLong: boolean, limit: number }> = {};
        let grandTotalLen = 0;
        let grandTotalCount = 0;
        let hasLongRods = false;

        (Object.values(edges) as Edge[]).forEach(edge => {
            const mat = materials[edge.materialId];
            if (!mat) return;
            const nA = nodes[edge.fromNode];
            const nB = nodes[edge.toNode];
            if (!nA || !nB) return;

            const dist = new THREE.Vector3(...nA.position).distanceTo(new THREE.Vector3(...nB.position));
            const cutLen = Math.max(0, dist - (mat.insertionDepth * 2)); // Real cut length
            const roundedLen = Math.round(cutLen * 10) / 10;
            
            const isTooLong = mat.maxLength > 0 && dist > mat.maxLength;

            if (isTooLong) hasLongRods = true;
            
            const key = `${mat.id}-${roundedLen}`;
            
            if (!groups[key]) {
                groups[key] = { materialName: mat.name, length: roundedLen, count: 0, totalLen: 0, isTooLong, limit: mat.maxLength };
            }
            groups[key].count++;
            groups[key].totalLen += roundedLen;
            
            grandTotalLen += roundedLen;
            grandTotalCount++;
        });

        return { items: Object.values(groups).sort((a,b) => b.length - a.length), grandTotalLen, grandTotalCount, hasLongRods };
    }, [edges, materials, nodes]);

    // Count usage for badges
    const materialUsage = useMemo(() => {
        const counts: Record<string, number> = {};
        (Object.values(edges) as Edge[]).forEach(e => {
            counts[e.materialId] = (counts[e.materialId] || 0) + 1;
        });
        return counts;
    }, [edges]);

    return (
        <div className="absolute inset-0 overflow-y-auto p-5 custom-scrollbar space-y-4">
            {/* --- MATERIALS SECTION --- */}
            <Section 
                title={T.library} 
                icon={Library} 
                defaultOpen={true}
                headerAction={
                    <div className="relative">
                        <button 
                            onClick={(e) => { e.stopPropagation(); setIsAddOpen(!isAddOpen); }}
                            className="flex items-center gap-1 text-[9px] font-black text-blue-600 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded-lg transition-colors uppercase"
                        >
                            <Plus size={10} /> {T.add_preset}
                        </button>
                        
                        {isAddOpen && (
                            <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-xl shadow-xl border border-slate-100 z-50 overflow-hidden">
                                {MATERIAL_PRESETS.map((preset, i) => (
                                    <button
                                        key={i}
                                        onClick={(e) => { e.stopPropagation(); addMaterial(preset); setIsAddOpen(false); }}
                                        className="w-full text-left px-4 py-2 text-[10px] font-bold text-slate-700 hover:bg-slate-50 border-b border-slate-50 last:border-0 flex items-center gap-2"
                                    >
                                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: preset.color }} />
                                        {preset.name}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                }
            >
                <div className="space-y-2">
                    {(Object.values(materials) as Material[]).map(mat => (
                        <MaterialCard key={mat.id} material={mat} isUsed={!!materialUsage[mat.id]} count={materialUsage[mat.id] || 0} />
                    ))}
                </div>
            </Section>

            {/* --- CUT LIST SECTION --- */}
            <Section 
                title={T.bom_title} 
                icon={Box} 
                defaultOpen={true}
                headerAction={
                    bomData.hasLongRods && (
                         <button 
                            onClick={(e) => { e.stopPropagation(); splitAllLongEdges(); }}
                            className="flex items-center gap-1.5 bg-red-50 hover:bg-red-100 text-red-600 px-2 py-1 rounded-lg text-[9px] font-black uppercase transition-all animate-pulse"
                            title="Auto-split rods that exceed maximum length"
                        >
                            <Scissors size={10} /> Split
                        </button>
                    )
                }
            >
                <div className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden">
                    <div className="max-h-[300px] overflow-y-auto custom-scrollbar">
                        {bomData.items.length === 0 ? (
                            <div className="p-8 flex items-center justify-center text-[10px] font-bold text-slate-400 uppercase">
                                {T.empty_bom}
                            </div>
                        ) : (
                            <table className="w-full text-left border-collapse">
                                <thead className="bg-slate-50 sticky top-0 border-b border-slate-100">
                                    <tr>
                                        <th className="px-3 py-2 text-[8px] font-black text-slate-400 uppercase tracking-wider">{T.col_mat}</th>
                                        <th className="px-3 py-2 text-[8px] font-black text-slate-400 uppercase tracking-wider">{T.col_len}</th>
                                        <th className="px-3 py-2 text-[8px] font-black text-slate-400 uppercase tracking-wider text-right">{T.col_qty}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {bomData.items.map((row, i) => (
                                        <tr key={i} className={`transition-colors group ${row.isTooLong ? 'bg-red-50 hover:bg-red-100' : 'hover:bg-blue-50/50'}`}>
                                            <td className="px-3 py-2 text-[10px] font-bold text-slate-700 truncate max-w-[100px]">
                                                {row.materialName}
                                            </td>
                                            <td className="px-3 py-2 text-[10px] font-mono font-bold text-slate-600 flex items-center gap-1">
                                                {row.length}
                                                {row.isTooLong && (
                                                    <span title={`Exceeds limit of ${row.limit}mm`}>
                                                        <AlertTriangle size={10} className="text-red-500" />
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2 text-right">
                                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black shadow-sm ${
                                                    row.isTooLong 
                                                    ? 'bg-red-200 text-red-800' 
                                                    : 'bg-white border border-slate-200 text-slate-800'
                                                }`}>
                                                    {row.count}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                    
                    <div className="px-3 py-2 bg-slate-100 border-t border-slate-200 flex justify-between items-center text-[9px] font-bold text-slate-600">
                        <span>{T.total_len}: <span className="text-slate-900">{(bomData.grandTotalLen / 1000).toFixed(2)}m</span></span>
                        <span>{T.segments}: <span className="text-slate-900">{bomData.grandTotalCount}</span></span>
                    </div>
                </div>
            </Section>
        </div>
    );
};

export default RodsPanel;

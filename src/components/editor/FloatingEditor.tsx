/**
 * FloatingEditor
 *
 * Context-sensitive editor that appears near selected 3D elements.
 * Uses @react-three/drei Html to position in 3D space.
 */

import { useMemo, useState } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { X, Check, Copy } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import { formatLength, formatDiameter } from '../../utils/units';

export function FloatingEditor() {
  const focusTarget = useUIStore((s) => s.focusTarget);
  const setFocusTarget = useUIStore((s) => s.setFocusTarget);
  const language = useUIStore((s) => s.language);
  const unitSystem = useUIStore((s) => s.unitSystem);

  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const panels = useProjectStore((s) => s.panels);
  const profiles = useProjectStore((s) => s.profiles);
  const updateEdge = useProjectStore((s) => s.updateEdge);
  const updatePanel = useProjectStore((s) => s.updatePanel);

  const [localValues, setLocalValues] = useState<Record<string, number | string>>({});

  // Calculate position based on target type
  const position = useMemo((): [number, number, number] => {
    if (!focusTarget) return [0, 0, 0];

    if (focusTarget.type === 'node') {
      const node = nodes[focusTarget.id];
      if (node) {
        return [node.position[0] + 30, node.position[1] + 30, node.position[2]];
      }
    }
    if (focusTarget.type === 'edge') {
      const edge = edges[focusTarget.id];
      if (edge) {
        const n1 = nodes[edge.fromNode];
        const n2 = nodes[edge.toNode];
        if (n1 && n2) {
          return [
            (n1.position[0] + n2.position[0]) / 2 + 30,
            (n1.position[1] + n2.position[1]) / 2 + 30,
            (n1.position[2] + n2.position[2]) / 2,
          ];
        }
      }
    }
    if (focusTarget.type === 'panel') {
      const panel = panels[focusTarget.id];
      if (panel && panel.nodeIds.length > 0) {
        const firstNode = nodes[panel.nodeIds[0]];
        if (firstNode) {
          return [firstNode.position[0] + 30, firstNode.position[1] + 30, firstNode.position[2]];
        }
      }
    }
    return [0, 0, 0];
  }, [focusTarget, nodes, edges, panels]);

  if (!focusTarget) return null;

  const handleClose = () => {
    setFocusTarget(null);
    setLocalValues({});
  };

  const handleApplyToThis = () => {
    if (focusTarget.type === 'node') {
      // Apply to this node
      // TODO: Node-specific updates
    }
    if (focusTarget.type === 'edge' && Object.keys(localValues).length > 0) {
      updateEdge(focusTarget.id, localValues as { profileId?: string });
    }
    if (focusTarget.type === 'panel' && Object.keys(localValues).length > 0) {
      updatePanel(focusTarget.id, localValues as { thickness?: number; offset?: number });
    }
    handleClose();
  };

  const handleApplyToAll = () => {
    if (focusTarget.type === 'edge' && localValues.profileId) {
      // Apply profile to all edges
      Object.keys(edges).forEach((edgeId) => {
        updateEdge(edgeId, { profileId: localValues.profileId as string });
      });
    }
    if (focusTarget.type === 'panel') {
      // Apply settings to all panels
      Object.keys(panels).forEach((panelId) => {
        updatePanel(panelId, localValues as { thickness?: number; offset?: number });
      });
    }
    handleClose();
  };

  const getTitle = () => {
    if (focusTarget.type === 'node') return language === 'ru' ? 'Коннектор' : 'Connector';
    if (focusTarget.type === 'edge') return language === 'ru' ? 'Стержень' : 'Rod';
    if (focusTarget.type === 'panel') return language === 'ru' ? 'Панель' : 'Panel';
    return '';
  };

  // Node editor content
  const renderNodeEditor = () => {
    const node = nodes[focusTarget.id];
    if (!node) return null;

    // Count connected edges
    const connectedEdges = Object.values(edges).filter(
      (e) => e.fromNode === focusTarget.id || e.toNode === focusTarget.id
    );

    return (
      <div className="space-y-3">
        <div className="bg-slate-50 p-2 rounded-lg">
          <div className="text-[10px] font-bold text-slate-400 uppercase">
            {language === 'ru' ? 'Позиция' : 'Position'}
          </div>
          <div className="text-xs font-mono text-slate-700">
            [{node.position.map((v) => v.toFixed(0)).join(', ')}]
          </div>
        </div>
        <div className="bg-slate-50 p-2 rounded-lg">
          <div className="text-[10px] font-bold text-slate-400 uppercase">
            {language === 'ru' ? 'Соединений' : 'Connections'}
          </div>
          <div className="text-lg font-black text-slate-800">{connectedEdges.length}</div>
        </div>
      </div>
    );
  };

  // Edge editor content
  const renderEdgeEditor = () => {
    const edge = edges[focusTarget.id];
    if (!edge) return null;

    const n1 = nodes[edge.fromNode];
    const n2 = nodes[edge.toNode];
    const length =
      n1 && n2
        ? new THREE.Vector3(...n1.position).distanceTo(new THREE.Vector3(...n2.position))
        : 0;

    const profile = profiles[edge.profileId];
    const profileList = Object.values(profiles);

    return (
      <div className="space-y-3">
        <div className="bg-slate-50 p-2 rounded-lg">
          <div className="text-[10px] font-bold text-slate-400 uppercase">
            {language === 'ru' ? 'Длина' : 'Length'}
          </div>
          <div className="text-lg font-black text-slate-800">{formatLength(length, unitSystem)}</div>
        </div>

        <div>
          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-2">
            {language === 'ru' ? 'Профиль' : 'Profile'}
          </label>
          <div className="grid grid-cols-2 gap-1 max-h-32 overflow-y-auto">
            {profileList.map((p) => (
              <button
                key={p.id}
                onClick={() => setLocalValues((prev) => ({ ...prev, profileId: p.id }))}
                className={`p-2 rounded-lg text-[10px] font-bold transition-all ${
                  (localValues.profileId || edge.profileId) === p.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {profile && (
          <div className="text-[10px] text-slate-500">
            {profile.shape} • {formatDiameter(profile.outer_diameter, unitSystem)}
          </div>
        )}
      </div>
    );
  };

  // Panel editor content
  const renderPanelEditor = () => {
    const panel = panels[focusTarget.id];
    if (!panel) return null;

    const thickness = (localValues.thickness as number) ?? panel.thickness;
    const offset = (localValues.offset as number) ?? panel.offset;

    return (
      <div className="space-y-3">
        <div>
          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
            {language === 'ru' ? 'Толщина' : 'Thickness'}: {thickness}mm
          </label>
          <input
            type="range"
            min="0.5"
            max="10"
            step="0.5"
            value={thickness}
            onChange={(e) =>
              setLocalValues((prev) => ({ ...prev, thickness: Number(e.target.value) }))
            }
            className="w-full h-2 bg-slate-200 rounded-full appearance-none cursor-pointer accent-blue-600"
          />
        </div>

        <div>
          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
            {language === 'ru' ? 'Отступ' : 'Offset'}: {offset}mm
          </label>
          <input
            type="range"
            min="-10"
            max="10"
            step="1"
            value={offset}
            onChange={(e) =>
              setLocalValues((prev) => ({ ...prev, offset: Number(e.target.value) }))
            }
            className="w-full h-2 bg-slate-200 rounded-full appearance-none cursor-pointer accent-blue-600"
          />
        </div>

        <div className="bg-slate-50 p-2 rounded-lg">
          <div className="text-[10px] font-bold text-slate-400 uppercase">
            {language === 'ru' ? 'Вершин' : 'Vertices'}
          </div>
          <div className="text-lg font-black text-slate-800">{panel.nodeIds.length}</div>
        </div>
      </div>
    );
  };

  return (
    <Html position={position} center style={{ pointerEvents: 'auto' }}>
      <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200 w-56 overflow-hidden">
        {/* Header */}
        <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
          <span className="text-[10px] font-black text-slate-600 uppercase">{getTitle()}</span>
          <button
            onClick={handleClose}
            className="p-1 hover:bg-slate-200 rounded-lg transition-colors"
          >
            <X size={14} className="text-slate-400" />
          </button>
        </div>

        {/* Content */}
        <div className="p-3">
          {focusTarget.type === 'node' && renderNodeEditor()}
          {focusTarget.type === 'edge' && renderEdgeEditor()}
          {focusTarget.type === 'panel' && renderPanelEditor()}
        </div>

        {/* Actions */}
        <div className="p-2 border-t border-slate-100 flex gap-2">
          <button
            onClick={handleApplyToThis}
            className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase hover:bg-blue-700 transition-colors"
          >
            <Check size={12} />
            {language === 'ru' ? 'Этот' : 'This'}
          </button>
          <button
            onClick={handleApplyToAll}
            className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-slate-100 text-slate-600 rounded-xl text-[10px] font-black uppercase hover:bg-slate-200 transition-colors"
          >
            <Copy size={12} />
            {language === 'ru' ? 'Все' : 'All'}
          </button>
        </div>
      </div>
    </Html>
  );
}

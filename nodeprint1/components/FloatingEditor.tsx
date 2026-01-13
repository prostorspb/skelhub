import React, { useMemo, useState } from 'react';
import { Html } from '@react-three/drei';
import { useStore } from '../store';
import * as THREE from 'three';
import { X, Check, Copy } from 'lucide-react';

const FloatingEditor: React.FC = () => {
  const {
    focusTarget,
    setFocusTarget,
    nodes,
    edges,
    materials,
    panels,
    updateNode,
    updateEdge,
    updateMaterial,
    updatePanel,
    updateConnectorConfig,
    connectorConfig,
    language
  } = useStore();

  const [localValues, setLocalValues] = useState<Record<string, any>>({});

  if (!focusTarget) return null;

  const getPosition = (): [number, number, number] => {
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
          const midpoint = new THREE.Vector3(
            (n1.position[0] + n2.position[0]) / 2,
            (n1.position[1] + n2.position[1]) / 2,
            (n1.position[2] + n2.position[2]) / 2
          );
          return [midpoint.x + 30, midpoint.y + 30, midpoint.z];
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
  };

  const handleClose = () => {
    setFocusTarget(null);
    setLocalValues({});
  };

  const handleApplyToThis = () => {
    if (focusTarget.type === 'node') {
      // Apply connector config to this node
      updateNode(focusTarget.id, {
        connectorType: 'primitive',
        ...localValues
      });
    }
    if (focusTarget.type === 'edge') {
      const edge = edges[focusTarget.id];
      if (edge && localValues.material) {
        updateMaterial(edge.materialId, localValues.material);
      }
    }
    if (focusTarget.type === 'panel') {
      updatePanel(focusTarget.id, localValues);
    }
    handleClose();
  };

  const handleApplyToAll = () => {
    if (focusTarget.type === 'node') {
      updateConnectorConfig(localValues);
    }
    if (focusTarget.type === 'edge') {
      if (localValues.material) {
        Object.keys(materials).forEach(matId => {
          updateMaterial(matId, localValues.material);
        });
      }
    }
    if (focusTarget.type === 'panel') {
      Object.keys(panels).forEach(panelId => {
        updatePanel(panelId, localValues);
      });
    }
    handleClose();
  };

  const renderNodeEditor = () => {
    return (
      <div className="space-y-3">
        <div>
          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
            {language === 'ru' ? 'Размер центра' : 'Center Size'}
          </label>
          <input
            type="range"
            min="5"
            max="30"
            step="1"
            value={localValues.baseSize ?? connectorConfig.baseSize}
            onChange={(e) => setLocalValues(prev => ({ ...prev, baseSize: Number(e.target.value) }))}
            className="w-full h-2 bg-slate-200 rounded-full appearance-none cursor-pointer accent-blue-600"
          />
          <div className="text-right text-xs font-mono text-blue-600">
            {localValues.baseSize ?? connectorConfig.baseSize}mm
          </div>
        </div>

        <div>
          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
            {language === 'ru' ? 'Длина ножки' : 'Neck Length'}
          </label>
          <input
            type="range"
            min="5"
            max="30"
            step="1"
            value={localValues.neckLength ?? connectorConfig.neckLength}
            onChange={(e) => setLocalValues(prev => ({ ...prev, neckLength: Number(e.target.value) }))}
            className="w-full h-2 bg-slate-200 rounded-full appearance-none cursor-pointer accent-blue-600"
          />
          <div className="text-right text-xs font-mono text-blue-600">
            {localValues.neckLength ?? connectorConfig.neckLength}mm
          </div>
        </div>

        <div>
          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
            {language === 'ru' ? 'Сужение' : 'Taper'}
          </label>
          <input
            type="range"
            min="0"
            max="1"
            step="0.1"
            value={localValues.taper ?? connectorConfig.taper}
            onChange={(e) => setLocalValues(prev => ({ ...prev, taper: Number(e.target.value) }))}
            className="w-full h-2 bg-slate-200 rounded-full appearance-none cursor-pointer accent-blue-600"
          />
          <div className="text-right text-xs font-mono text-blue-600">
            {(localValues.taper ?? connectorConfig.taper).toFixed(1)}
          </div>
        </div>
      </div>
    );
  };

  const renderEdgeEditor = () => {
    const edge = edges[focusTarget.id];
    if (!edge) return null;

    const material = materials[edge.materialId];
    if (!material) return null;

    const n1 = nodes[edge.fromNode];
    const n2 = nodes[edge.toNode];
    const length = n1 && n2
      ? new THREE.Vector3(...n1.position).distanceTo(new THREE.Vector3(...n2.position))
      : 0;

    return (
      <div className="space-y-3">
        <div className="bg-slate-50 p-2 rounded-lg">
          <div className="text-[10px] font-bold text-slate-400 uppercase">
            {language === 'ru' ? 'Длина' : 'Length'}
          </div>
          <div className="text-lg font-black text-slate-800">
            {Math.round(length)}mm
          </div>
        </div>

        <div>
          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
            {language === 'ru' ? 'Диаметр' : 'Diameter'}
          </label>
          <input
            type="range"
            min="3"
            max="20"
            step="0.5"
            value={localValues.material?.outerDimension ?? material.outerDimension}
            onChange={(e) => setLocalValues(prev => ({
              ...prev,
              material: { ...prev.material, outerDimension: Number(e.target.value) }
            }))}
            className="w-full h-2 bg-slate-200 rounded-full appearance-none cursor-pointer accent-blue-600"
          />
          <div className="text-right text-xs font-mono text-blue-600">
            {localValues.material?.outerDimension ?? material.outerDimension}mm
          </div>
        </div>

        <div>
          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
            {language === 'ru' ? 'Глубина посадки' : 'Insertion Depth'}
          </label>
          <input
            type="range"
            min="5"
            max="30"
            step="1"
            value={localValues.material?.insertionDepth ?? material.insertionDepth}
            onChange={(e) => setLocalValues(prev => ({
              ...prev,
              material: { ...prev.material, insertionDepth: Number(e.target.value) }
            }))}
            className="w-full h-2 bg-slate-200 rounded-full appearance-none cursor-pointer accent-blue-600"
          />
          <div className="text-right text-xs font-mono text-blue-600">
            {localValues.material?.insertionDepth ?? material.insertionDepth}mm
          </div>
        </div>
      </div>
    );
  };

  const renderPanelEditor = () => {
    const panel = panels[focusTarget.id];
    if (!panel) return null;

    return (
      <div className="space-y-3">
        <div>
          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
            {language === 'ru' ? 'Толщина' : 'Thickness'}
          </label>
          <input
            type="range"
            min="0.5"
            max="10"
            step="0.5"
            value={localValues.thickness ?? panel.thickness}
            onChange={(e) => setLocalValues(prev => ({ ...prev, thickness: Number(e.target.value) }))}
            className="w-full h-2 bg-slate-200 rounded-full appearance-none cursor-pointer accent-blue-600"
          />
          <div className="text-right text-xs font-mono text-blue-600">
            {localValues.thickness ?? panel.thickness}mm
          </div>
        </div>

        <div>
          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
            {language === 'ru' ? 'Зазор' : 'Gap'}
          </label>
          <input
            type="range"
            min="0"
            max="5"
            step="0.5"
            value={localValues.offset ?? panel.offset}
            onChange={(e) => setLocalValues(prev => ({ ...prev, offset: Number(e.target.value) }))}
            className="w-full h-2 bg-slate-200 rounded-full appearance-none cursor-pointer accent-blue-600"
          />
          <div className="text-right text-xs font-mono text-blue-600">
            {localValues.offset ?? panel.offset}mm
          </div>
        </div>

        <div>
          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">
            {language === 'ru' ? 'Прозрачность' : 'Opacity'}
          </label>
          <input
            type="range"
            min="0.1"
            max="1"
            step="0.1"
            value={localValues.opacity ?? panel.opacity}
            onChange={(e) => setLocalValues(prev => ({ ...prev, opacity: Number(e.target.value) }))}
            className="w-full h-2 bg-slate-200 rounded-full appearance-none cursor-pointer accent-blue-600"
          />
          <div className="text-right text-xs font-mono text-blue-600">
            {((localValues.opacity ?? panel.opacity) * 100).toFixed(0)}%
          </div>
        </div>
      </div>
    );
  };

  const getTitle = () => {
    if (focusTarget.type === 'node') return language === 'ru' ? 'Коннектор' : 'Connector';
    if (focusTarget.type === 'edge') return language === 'ru' ? 'Стержень' : 'Rod';
    if (focusTarget.type === 'panel') return language === 'ru' ? 'Панель' : 'Panel';
    return '';
  };

  const position = getPosition();

  return (
    <Html position={position} center style={{ pointerEvents: 'auto' }}>
      <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200 w-56 overflow-hidden">
        {/* Header */}
        <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
          <span className="text-[10px] font-black text-slate-600 uppercase">
            {getTitle()}
          </span>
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
};

export default FloatingEditor;

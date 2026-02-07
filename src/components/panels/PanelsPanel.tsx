/**
 * Panels Panel
 *
 * UI for creating and managing flat panels between nodes.
 */

import { useState } from 'react';
import { Trash2, Plus, Layers, Square } from 'lucide-react';
import { useProjectStore } from '../../stores/projectStore';
import { useUIStore } from '../../stores/uiStore';
import type { PanelMaterial } from '../../types';

const PANEL_COLORS = [
  { name: 'White', value: '#f8fafc' },
  { name: 'Gray', value: '#64748b' },
  { name: 'Black', value: '#1e293b' },
  { name: 'Wood', value: '#d4a373' },
  { name: 'Blue', value: '#3b82f6' },
  { name: 'Green', value: '#22c55e' },
  { name: 'Red', value: '#ef4444' },
];

const PANEL_TYPES: { type: PanelMaterial['type']; label: string }[] = [
  { type: 'printed', label: '3D Print' },
  { type: 'laser_cut', label: 'Laser Cut' },
  { type: 'sheet', label: 'Sheet' },
];

export function PanelsPanel() {
  const panels = useProjectStore((s) => s.panels);
  const nodes = useProjectStore((s) => s.nodes);
  const addPanel = useProjectStore((s) => s.addPanel);
  const updatePanel = useProjectStore((s) => s.updatePanel);
  const deletePanel = useProjectStore((s) => s.deletePanel);

  const selection = useUIStore((s) => s.selection);
  const setSelection = useUIStore((s) => s.setSelection);
  const setHighlightedNodes = useUIStore((s) => s.setHighlightedNodes);

  // Panel creation state
  const [isCreating, setIsCreating] = useState(false);
  const [selectedNodes, setSelectedNodes] = useState<string[]>([]);

  // Default panel settings
  const [defaultThickness, setDefaultThickness] = useState(3);
  const [defaultOffset] = useState(0);
  const [defaultMaterialType, setDefaultMaterialType] = useState<PanelMaterial['type']>('printed');
  const [defaultColor, setDefaultColor] = useState('#64748b');

  const panelList = Object.values(panels);
  const nodeList = Object.values(nodes);

  // Get selected panel
  const selectedPanel = selection?.type === 'panel' ? panels[selection.id] : null;

  // Start panel creation mode
  const handleStartCreating = () => {
    setIsCreating(true);
    setSelectedNodes([]);
    setHighlightedNodes([]);
  };

  // Cancel creation
  const handleCancelCreating = () => {
    setIsCreating(false);
    setSelectedNodes([]);
    setHighlightedNodes([]);
  };

  // Toggle node selection for panel creation
  const handleToggleNode = (nodeId: string) => {
    setSelectedNodes((prev) => {
      const newSelection = prev.includes(nodeId)
        ? prev.filter((id) => id !== nodeId)
        : [...prev, nodeId];
      setHighlightedNodes(newSelection);
      return newSelection;
    });
  };

  // Create panel from selected nodes
  const handleCreatePanel = () => {
    if (selectedNodes.length < 3) return;

    const panelId = addPanel(selectedNodes);
    if (panelId) {
      updatePanel(panelId, {
        thickness: defaultThickness,
        offset: defaultOffset,
        material: {
          type: defaultMaterialType,
          thickness: defaultThickness,
          color: defaultColor,
        },
      });
      setSelection({ type: 'panel', id: panelId });
    }

    setIsCreating(false);
    setSelectedNodes([]);
    setHighlightedNodes([]);
  };

  // Select panel
  const handleSelectPanel = (panelId: string) => {
    setSelection({ type: 'panel', id: panelId });
    const panel = panels[panelId];
    if (panel) {
      setHighlightedNodes(panel.nodeIds);
    }
  };

  // Delete panel
  const handleDeletePanel = (panelId: string) => {
    deletePanel(panelId);
    if (selection?.id === panelId) {
      setSelection(null);
      setHighlightedNodes([]);
    }
  };

  // Update panel property
  const handleUpdatePanel = (panelId: string, updates: Partial<typeof selectedPanel>) => {
    if (!updates) return;
    updatePanel(panelId, updates);
  };

  return (
    <div className="space-y-4">
      {/* Panel Creation Mode */}
      {isCreating ? (
        <div className="p-3 bg-primary-600/20 rounded-lg border border-primary-500/30">
          <div className="text-xs font-bold uppercase text-primary-400 mb-2">
            Creating Panel
          </div>
          <div className="text-[10px] text-slate-400 mb-3">
            Select 3+ nodes in order to define the panel boundary
          </div>

          {/* Node selection */}
          <div className="space-y-1 max-h-32 overflow-y-auto mb-3">
            {nodeList.map((node) => {
              const isNodeSelected = selectedNodes.includes(node.id);
              const index = selectedNodes.indexOf(node.id);

              return (
                <button
                  key={node.id}
                  onClick={() => handleToggleNode(node.id)}
                  className={`
                    w-full flex items-center gap-2 p-2 rounded text-xs transition-all
                    ${isNodeSelected
                      ? 'bg-primary-600/30 text-primary-300'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                    }
                  `}
                >
                  <span className={`
                    w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold
                    ${isNodeSelected ? 'bg-primary-500 text-white' : 'bg-slate-700'}
                  `}>
                    {isNodeSelected ? index + 1 : ''}
                  </span>
                  <span>Node {node.id.slice(0, 6)}</span>
                  <span className="text-slate-500 ml-auto">
                    [{node.position.map((v) => v.toFixed(0)).join(', ')}]
                  </span>
                </button>
              );
            })}
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <button
              onClick={handleCreatePanel}
              disabled={selectedNodes.length < 3}
              className="btn btn-primary flex-1 text-xs disabled:opacity-50"
            >
              Create ({selectedNodes.length} nodes)
            </button>
            <button
              onClick={handleCancelCreating}
              className="btn btn-secondary text-xs"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        /* Create Button */
        <button
          onClick={handleStartCreating}
          disabled={nodeList.length < 3}
          className="btn btn-secondary w-full flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Plus size={14} />
          Create Panel
        </button>
      )}

      {/* Panel Settings (when panel selected) */}
      {selectedPanel && (
        <div className="p-3 bg-slate-800/50 rounded-lg border border-slate-700">
          <div className="text-xs font-bold uppercase text-slate-500 mb-3">
            Panel Settings
          </div>

          {/* Thickness */}
          <div className="mb-3">
            <label className="text-[10px] text-slate-400 mb-1 block">
              Thickness: {selectedPanel.thickness}mm
            </label>
            <input
              type="range"
              min={1}
              max={10}
              step={0.5}
              value={selectedPanel.thickness}
              onChange={(e) =>
                handleUpdatePanel(selectedPanel.id, {
                  thickness: Number(e.target.value),
                  material: {
                    ...selectedPanel.material,
                    thickness: Number(e.target.value),
                  },
                })
              }
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
            />
          </div>

          {/* Offset */}
          <div className="mb-3">
            <label className="text-[10px] text-slate-400 mb-1 block">
              Offset: {selectedPanel.offset}mm
            </label>
            <input
              type="range"
              min={-20}
              max={20}
              step={1}
              value={selectedPanel.offset}
              onChange={(e) =>
                handleUpdatePanel(selectedPanel.id, { offset: Number(e.target.value) })
              }
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
            />
          </div>

          {/* Material Type */}
          <div className="mb-3">
            <label className="text-[10px] text-slate-400 mb-1 block">Material</label>
            <div className="grid grid-cols-3 gap-1">
              {PANEL_TYPES.map(({ type, label }) => (
                <button
                  key={type}
                  onClick={() =>
                    handleUpdatePanel(selectedPanel.id, {
                      material: { ...selectedPanel.material, type },
                    })
                  }
                  className={`
                    py-1.5 text-[10px] font-bold uppercase rounded transition-all
                    ${selectedPanel.material.type === type
                      ? 'bg-primary-600 text-white'
                      : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
                    }
                  `}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Color */}
          <div className="mb-3">
            <label className="text-[10px] text-slate-400 mb-1 block">Color</label>
            <div className="flex flex-wrap gap-1">
              {PANEL_COLORS.map(({ name, value }) => (
                <button
                  key={value}
                  onClick={() =>
                    handleUpdatePanel(selectedPanel.id, {
                      material: { ...selectedPanel.material, color: value },
                    })
                  }
                  title={name}
                  className={`
                    w-6 h-6 rounded border-2 transition-all
                    ${selectedPanel.material.color === value
                      ? 'border-primary-500 scale-110'
                      : 'border-slate-600 hover:border-slate-500'
                    }
                  `}
                  style={{ backgroundColor: value }}
                />
              ))}
            </div>
          </div>

          {/* Delete */}
          <button
            onClick={() => handleDeletePanel(selectedPanel.id)}
            className="btn btn-secondary w-full text-xs text-red-400 hover:text-red-300"
          >
            <Trash2 size={12} className="mr-1" />
            Delete Panel
          </button>
        </div>
      )}

      {/* Default Settings (for new panels) */}
      {!selectedPanel && !isCreating && (
        <div className="space-y-3">
          <div className="text-xs font-bold uppercase text-slate-500">
            Default Settings
          </div>

          {/* Default Thickness */}
          <div>
            <label className="text-[10px] text-slate-400 mb-1 block">
              Thickness: {defaultThickness}mm
            </label>
            <input
              type="range"
              min={1}
              max={10}
              step={0.5}
              value={defaultThickness}
              onChange={(e) => setDefaultThickness(Number(e.target.value))}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
            />
          </div>

          {/* Default Material Type */}
          <div>
            <label className="text-[10px] text-slate-400 mb-1 block">Material</label>
            <div className="grid grid-cols-3 gap-1">
              {PANEL_TYPES.map(({ type, label }) => (
                <button
                  key={type}
                  onClick={() => setDefaultMaterialType(type)}
                  className={`
                    py-1.5 text-[10px] font-bold uppercase rounded transition-all
                    ${defaultMaterialType === type
                      ? 'bg-primary-600 text-white'
                      : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
                    }
                  `}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Default Color */}
          <div>
            <label className="text-[10px] text-slate-400 mb-1 block">Color</label>
            <div className="flex flex-wrap gap-1">
              {PANEL_COLORS.map(({ name, value }) => (
                <button
                  key={value}
                  onClick={() => setDefaultColor(value)}
                  title={name}
                  className={`
                    w-6 h-6 rounded border-2 transition-all
                    ${defaultColor === value
                      ? 'border-primary-500 scale-110'
                      : 'border-slate-600 hover:border-slate-500'
                    }
                  `}
                  style={{ backgroundColor: value }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Panels List */}
      {panelList.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase text-slate-500 flex items-center gap-2">
            <Layers size={12} />
            Panels: {panelList.length}
          </div>

          <div className="space-y-1 max-h-48 overflow-y-auto">
            {panelList.map((panel) => {
              const isSelected = selection?.type === 'panel' && selection.id === panel.id;

              return (
                <div
                  key={panel.id}
                  onClick={() => handleSelectPanel(panel.id)}
                  className={`
                    flex items-center gap-2 p-2 rounded-lg cursor-pointer transition-all
                    ${isSelected
                      ? 'bg-primary-600/20 border border-primary-500/50'
                      : 'bg-slate-800 hover:bg-slate-700 border border-transparent'
                    }
                  `}
                >
                  <div
                    className="w-4 h-4 rounded"
                    style={{ backgroundColor: panel.material.color }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-slate-300 truncate">
                      Panel {panel.id.slice(0, 6)}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {panel.nodeIds.length} nodes • {panel.thickness}mm • {panel.material.type}
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeletePanel(panel.id);
                    }}
                    className="p-1 text-slate-500 hover:text-red-400 transition-colors"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Empty state */}
      {panelList.length === 0 && !isCreating && (
        <div className="text-xs text-slate-500 py-4 text-center">
          <Square size={24} className="mx-auto mb-2 opacity-50" />
          No panels yet.
          <br />
          Create a panel by selecting 3+ nodes.
        </div>
      )}
    </div>
  );
}

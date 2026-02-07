/**
 * Skeleton Panel
 *
 * Controls for frame reinforcement:
 * - Frame reinforcement (spine-ribs generation)
 * - Edge reinforcement (multiply edges)
 */

import { useState } from 'react';
import { Loader2, Bone, Trash2, Settings2, Layers, GitBranch } from 'lucide-react';
import { useProjectStore } from '../../stores/projectStore';
import { useUIStore } from '../../stores/uiStore';
import type { SkeletonPattern } from '../../types';

// Layer colors for visualization
export const LAYER_COLORS = {
  skeleton: '#ff6b6b',  // Red for spine
  bridge: '#ffd93d',    // Yellow for ribs
  shell: '#6bcbff',     // Blue for shell
} as const;

type PanelMode = 'frame' | 'edge';

export function SkeletonPanel() {
  const t = useUIStore((s) => s.t);
  const T = t();

  // UI Store state
  const activeTool = useUIStore((s) => s.activeTool);
  const setTool = useUIStore((s) => s.setTool);

  // Project Store state
  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const profiles = useProjectStore((s) => s.profiles);
  const customProfiles = useProjectStore((s) => s.customProfiles);
  const skeletonConfig = useProjectStore((s) => s.skeletonConfig);
  const isGenerating = useProjectStore((s) => s.isGeneratingSkeleton);

  // Store actions
  const setFrameType = useProjectStore((s) => s.setFrameType);
  const updateSkeletonConfig = useProjectStore((s) => s.updateSkeletonConfig);
  const generateSkeleton = useProjectStore((s) => s.generateSkeleton);
  const clearSkeleton = useProjectStore((s) => s.clearSkeleton);

  // Local state
  const [panelMode, setPanelMode] = useState<PanelMode>('frame');
  const [showAdvanced, setShowAdvanced] = useState(false);

  // All available profiles
  const allProfiles = { ...profiles, ...customProfiles };
  const profileOptions = Object.values(allProfiles);

  // Calculate statistics
  const shellNodeCount = Object.values(nodes).filter(
    (n) => !n.layer || n.layer === 'shell'
  ).length;
  const skeletonNodeCount = Object.values(nodes).filter(
    (n) => n.layer === 'skeleton'
  ).length;
  const bridgeEdgeCount = Object.values(edges).filter(
    (e) => e.layer === 'bridge'
  ).length;

  const hasShellNodes = shellNodeCount >= 3;
  const hasSkeleton = skeletonNodeCount > 0;

  // Handle frame reinforcement (generate skeleton)
  const handleGenerateFrameReinforcement = () => {
    setFrameType('hybrid');
    generateSkeleton();
  };

  // Handle clear skeleton
  const handleClear = () => {
    clearSkeleton();
  };

  // Handle panel mode change
  const handleModeChange = (mode: PanelMode) => {
    setPanelMode(mode);
    if (mode === 'edge') {
      setTool('reinforce');
    } else if (activeTool === 'reinforce') {
      setTool('select');
    }
  };

  return (
    <div className="flex flex-col gap-4 p-4">
      {/* Header */}
      <div className="flex items-center gap-2 text-lg font-semibold">
        <Layers className="w-5 h-5" />
        <span>{T.skeleton?.title || 'Frame Structure'}</span>
      </div>

      {/* Mode Selector */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => handleModeChange('frame')}
          className={`
            flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all
            ${panelMode === 'frame'
              ? 'border-blue-500 bg-blue-50 text-blue-700'
              : 'border-gray-200 bg-white hover:border-gray-300'
            }
          `}
        >
          <Bone className="w-5 h-5" />
          <span className="text-xs font-medium">
            {T.skeleton?.frameReinforcement || 'Frame Reinforcement'}
          </span>
        </button>
        <button
          onClick={() => handleModeChange('edge')}
          className={`
            flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all
            ${panelMode === 'edge'
              ? 'border-green-500 bg-green-50 text-green-700'
              : 'border-gray-200 bg-white hover:border-gray-300'
            }
          `}
        >
          <GitBranch className="w-5 h-5" />
          <span className="text-xs font-medium">
            {T.skeleton?.edgeReinforcement || 'Edge Reinforcement'}
          </span>
        </button>
      </div>

      {/* Frame Reinforcement Mode */}
      {panelMode === 'frame' && (
        <>
          {/* Statistics */}
          <div className="grid grid-cols-3 gap-2 p-3 bg-gray-50 rounded-xl">
            <div className="text-center">
              <div className="text-lg font-bold" style={{ color: LAYER_COLORS.shell }}>
                {shellNodeCount}
              </div>
              <div className="text-xs text-gray-500">{T.skeleton?.shellNodes || 'Shell'}</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold" style={{ color: LAYER_COLORS.skeleton }}>
                {skeletonNodeCount}
              </div>
              <div className="text-xs text-gray-500">{T.skeleton?.spineNodes || 'Spine'}</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold" style={{ color: LAYER_COLORS.bridge }}>
                {bridgeEdgeCount}
              </div>
              <div className="text-xs text-gray-500">{T.skeleton?.ribs || 'Ribs'}</div>
            </div>
          </div>

          {/* Generate / Clear Buttons */}
          <div className="flex gap-2">
            <button
              onClick={handleGenerateFrameReinforcement}
              disabled={!hasShellNodes || isGenerating}
              className={`
                flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-xl font-medium transition-all
                ${hasShellNodes && !isGenerating
                  ? 'bg-blue-500 text-white hover:bg-blue-600'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                }
              `}
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Bone className="w-4 h-4" />
              )}
              <span>{T.skeleton?.generate || 'Generate'}</span>
            </button>

            {hasSkeleton && (
              <button
                onClick={handleClear}
                className="flex items-center justify-center gap-2 py-2 px-4 rounded-xl font-medium bg-red-50 text-red-600 hover:bg-red-100 transition-all"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Advanced Settings Toggle */}
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700"
          >
            <Settings2 className="w-4 h-4" />
            <span>{T.skeleton?.advancedSettings || 'Advanced Settings'}</span>
          </button>

          {/* Advanced Settings */}
          {showAdvanced && (
            <div className="flex flex-col gap-3 p-3 bg-gray-50 rounded-xl">
              {/* Pattern */}
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-600">
                  {T.skeleton?.pattern || 'Pattern'}
                </label>
                <select
                  value={skeletonConfig.pattern}
                  onChange={(e) => updateSkeletonConfig({ pattern: e.target.value as SkeletonPattern })}
                  className="px-3 py-2 rounded-lg border border-gray-200 text-sm"
                >
                  <option value="spine-ribs">Spine + Ribs</option>
                  <option value="spine">Spine Only</option>
                  <option value="lattice">Lattice (soon)</option>
                </select>
              </div>

              {/* Spine Axis */}
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-600">
                  {T.skeleton?.spineAxis || 'Spine Axis'}
                </label>
                <select
                  value={skeletonConfig.spineAxis}
                  onChange={(e) => updateSkeletonConfig({ spineAxis: e.target.value as 'x' | 'y' | 'z' | 'auto' })}
                  className="px-3 py-2 rounded-lg border border-gray-200 text-sm"
                >
                  <option value="auto">Auto (longest)</option>
                  <option value="x">X Axis</option>
                  <option value="y">Y Axis</option>
                  <option value="z">Z Axis</option>
                </select>
              </div>

              {/* Spine Segments */}
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-600">
                  {T.skeleton?.spineSegments || 'Spine Segments'}: {skeletonConfig.spineSegments}
                </label>
                <input
                  type="range"
                  min={2}
                  max={20}
                  value={skeletonConfig.spineSegments}
                  onChange={(e) => updateSkeletonConfig({ spineSegments: parseInt(e.target.value) })}
                  className="w-full"
                />
              </div>

              {/* Rib Levels */}
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-600">
                  {T.skeleton?.ribLevels || 'Rib Levels'}: {skeletonConfig.ribLevels}
                </label>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={skeletonConfig.ribLevels}
                  onChange={(e) => updateSkeletonConfig({ ribLevels: parseInt(e.target.value) })}
                  className="w-full"
                />
              </div>

              {/* Ribs Per Level */}
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-gray-600">
                  {T.skeleton?.ribsPerLevel || 'Ribs per Level'}: {skeletonConfig.ribsPerLevel}
                </label>
                <input
                  type="range"
                  min={2}
                  max={12}
                  value={skeletonConfig.ribsPerLevel}
                  onChange={(e) => updateSkeletonConfig({ ribsPerLevel: parseInt(e.target.value) })}
                  className="w-full"
                />
              </div>

              {/* Profile Selection */}
              {profileOptions.length > 0 && (
                <>
                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-medium text-gray-600">
                      {T.skeleton?.skeletonProfile || 'Spine Profile'}
                    </label>
                    <select
                      value={skeletonConfig.skeletonProfileId || profileOptions[0]?.id || ''}
                      onChange={(e) => updateSkeletonConfig({ skeletonProfileId: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-gray-200 text-sm"
                    >
                      {profileOptions.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.outer_diameter}mm)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-medium text-gray-600">
                      {T.skeleton?.bridgeProfile || 'Rib Profile'}
                    </label>
                    <select
                      value={skeletonConfig.bridgeProfileId || profileOptions[0]?.id || ''}
                      onChange={(e) => updateSkeletonConfig({ bridgeProfileId: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-gray-200 text-sm"
                    >
                      {profileOptions.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.outer_diameter}mm)
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}

      {/* Edge Reinforcement Mode - empty for now, controls will appear on edges */}
    </div>
  );
}

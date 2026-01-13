/**
 * Rods Panel
 *
 * Material library, profile selection, and cut list using Engine API.
 * Replaces hardcoded materials from nodeprint1.
 */

import { useState, useEffect } from 'react';
import { Loader2, Download, Circle, Square, Hexagon, Check } from 'lucide-react';
import { useProjectStore, useUIStore } from '../../stores';
import { generateBOM, downloadBOMAsCSV } from '../../services';
import type { RodProfile, BOMResponse } from '../../types';

export function RodsPanel() {
  const t = useUIStore((s) => s.t);
  const T = t();

  const profiles = useProjectStore((s) => s.profiles);
  const edges = useProjectStore((s) => s.edges);
  const nodes = useProjectStore((s) => s.nodes);
  const snapshotId = useProjectStore((s) => s.snapshotId);
  const updateEdge = useProjectStore((s) => s.updateEdge);

  const selection = useUIStore((s) => s.selection);
  const activeProfileId = useUIStore((s) => s.activeProfileId);
  const setActiveProfileId = useUIStore((s) => s.setActiveProfileId);

  const [bom, setBOM] = useState<BOMResponse | null>(null);
  const [isLoadingBOM, setIsLoadingBOM] = useState(false);

  const profileList = Object.values(profiles);
  const hasEdges = Object.keys(edges).length > 0;

  // Set first profile as active if none selected
  useEffect(() => {
    if (!activeProfileId && profileList.length > 0) {
      setActiveProfileId(profileList[0].id);
    }
  }, [activeProfileId, profileList, setActiveProfileId]);

  // Get selected edge
  const selectedEdge = selection?.type === 'edge' ? edges[selection.id] : null;
  const selectedEdgeProfile = selectedEdge ? profiles[selectedEdge.profileId] : null;

  // Calculate edge length
  const getEdgeLength = (edgeId: string): number => {
    const edge = edges[edgeId];
    if (!edge) return 0;
    const fromNode = nodes[edge.fromNode];
    const toNode = nodes[edge.toNode];
    if (!fromNode || !toNode) return 0;
    const dx = toNode.position[0] - fromNode.position[0];
    const dy = toNode.position[1] - fromNode.position[1];
    const dz = toNode.position[2] - fromNode.position[2];
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  };

  // Handle profile selection
  const handleProfileSelect = (profileId: string) => {
    setActiveProfileId(profileId);

    // If an edge is selected, update its profile
    if (selectedEdge) {
      updateEdge(selectedEdge.id, { profileId });
    }
  };

  // Load BOM when snapshot changes
  const handleGenerateBOM = async () => {
    if (!snapshotId) return;

    setIsLoadingBOM(true);
    try {
      const result = await generateBOM(snapshotId);
      setBOM(result);
    } catch (error) {
      console.error('Failed to generate BOM:', error);
    } finally {
      setIsLoadingBOM(false);
    }
  };

  // Download CSV
  const handleDownloadCSV = () => {
    if (!bom) return;
    downloadBOMAsCSV(bom, `cut_list_${Date.now()}.csv`);
  };

  // Profile icon
  const ProfileIcon = ({ profile }: { profile: RodProfile }) => {
    const size = 16;
    switch (profile.shape) {
      case 'round':
        return <Circle size={size} style={{ color: profile.color }} />;
      case 'square':
        return <Square size={size} style={{ color: profile.color }} />;
      case 'polygon':
        return <Hexagon size={size} style={{ color: profile.color }} />;
      default:
        return <Circle size={size} style={{ color: profile.color }} />;
    }
  };

  return (
    <div className="space-y-4">
      {/* Selected Edge Info */}
      {selectedEdge && (
        <div className="p-3 bg-slate-800/50 rounded-lg border border-primary-500/30">
          <div className="text-xs font-bold uppercase text-primary-400 mb-2">
            Selected Edge
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Profile:</span>
              <span className="text-slate-200">{selectedEdgeProfile?.name || 'Unknown'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Length:</span>
              <span className="text-slate-200">{getEdgeLength(selectedEdge.id).toFixed(1)} mm</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Diameter:</span>
              <span className="text-slate-200">{selectedEdgeProfile?.outer_diameter || 0} mm</span>
            </div>
          </div>
          <div className="text-[10px] text-slate-500 mt-2">
            Click a profile below to change
          </div>
        </div>
      )}

      {/* Profile Library */}
      <div>
        <div className="text-xs font-bold uppercase text-slate-500 mb-2">
          {T.rods.library}
        </div>

        <div className="space-y-1 max-h-48 overflow-y-auto">
          {profileList.length === 0 ? (
            <div className="text-xs text-slate-500 py-4 text-center">
              Loading profiles...
            </div>
          ) : (
            profileList.map((profile) => {
              const isActive = activeProfileId === profile.id;
              const isSelectedEdgeProfile = selectedEdge?.profileId === profile.id;

              return (
                <div
                  key={profile.id}
                  onClick={() => handleProfileSelect(profile.id)}
                  className={`
                    flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-all
                    ${isActive
                      ? 'bg-primary-600/20 border border-primary-500/50'
                      : 'bg-slate-800 hover:bg-slate-700 border border-transparent'
                    }
                  `}
                >
                  <ProfileIcon profile={profile} />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-slate-200 truncate">
                      {profile.name}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {profile.outer_diameter}mm {profile.form}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isSelectedEdgeProfile && (
                      <Check size={12} className="text-green-500" />
                    )}
                    <div className="text-[10px] text-slate-500">
                      {profile.default_connection_type}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Cut List */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="text-xs font-bold uppercase text-slate-500">
            {T.rods.cutList}
          </div>
          <button
            onClick={handleGenerateBOM}
            disabled={!snapshotId || !hasEdges || isLoadingBOM}
            className="text-[10px] font-bold text-primary-400 hover:text-primary-300 disabled:opacity-50"
          >
            {isLoadingBOM ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              'REFRESH'
            )}
          </button>
        </div>

        {!bom ? (
          <div className="text-xs text-slate-500 py-4 text-center">
            {hasEdges
              ? 'Click REFRESH to generate cut list'
              : 'Add edges to generate cut list'}
          </div>
        ) : (
          <>
            {/* BOM Table */}
            <div className="bg-slate-800 rounded-lg overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-700 text-slate-400">
                    <th className="text-left px-3 py-2 font-bold uppercase">
                      {T.rods.profile}
                    </th>
                    <th className="text-right px-3 py-2 font-bold uppercase">
                      {T.rods.length}
                    </th>
                    <th className="text-right px-3 py-2 font-bold uppercase">
                      {T.rods.quantity}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {bom.rodCuts.map((cut, index) => (
                    <tr key={index} className="border-t border-slate-700">
                      <td className="px-3 py-2 text-slate-300">
                        {cut.profileName}
                      </td>
                      <td className="px-3 py-2 text-right text-slate-300">
                        {cut.cutLength.toFixed(1)}mm
                      </td>
                      <td className="px-3 py-2 text-right text-slate-300">
                        {cut.quantity}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-600 bg-slate-700/50">
                    <td className="px-3 py-2 font-bold text-slate-300">
                      {T.rods.total}
                    </td>
                    <td colSpan={2} className="px-3 py-2 text-right font-bold text-slate-300">
                      {bom.summary.totalCuts} cuts
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Download CSV */}
            <button
              onClick={handleDownloadCSV}
              className="btn btn-secondary w-full mt-2 flex items-center justify-center gap-2"
            >
              <Download size={14} />
              {T.rods.downloadCSV}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

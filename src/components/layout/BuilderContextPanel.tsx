/**
 * BuilderContextPanel
 *
 * Context-aware horizontal panel for Builder mode.
 * Shows settings based on what element is selected:
 * - Edge → Rod profile selection (using new materials catalog)
 * - Node → Connector settings
 * - Panel → Panel settings
 * - Nothing → Hidden
 *
 * Appears below TopToolbar, glassmorphism style.
 */

import { useState, useRef, useEffect } from 'react';
import { Circle, Hexagon, Square, Star, ChevronDown, Loader2 } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import { useProfileAdapter } from '../../hooks';
import { getCategoryName } from '../../services/profileUtils';
import { getPortDefaultsFromProfile } from '../../services';
import { formatDiameter } from '../../utils/units';
import type { RodProfile } from '../../types';

export function BuilderContextPanel() {
  const [showMoreProfiles, setShowMoreProfiles] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // UI Store
  const selection = useUIStore((s) => s.selection);
  const language = useUIStore((s) => s.language);
  const unitSystem = useUIStore((s) => s.unitSystem);
  const t = useUIStore((s) => s.t);
  const T = t();

  // Project Store
  const edges = useProjectStore((s) => s.edges);
  const updateEdge = useProjectStore((s) => s.updateEdge);
  const connectorConfig = useProjectStore((s) => s.connectorConfig);
  const updateConnectorConfig = useProjectStore((s) => s.updateConnectorConfig);

  // Materials Adapter (new catalog)
  const {
    allProfiles,
    popularProfiles,
    groupedProfiles,
    favoriteProfileIds,
    toggleFavorite,
    setActiveProfileId,
    isLoading: catalogLoading,
  } = useProfileAdapter();

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const isOutsideButton = buttonRef.current && !buttonRef.current.contains(target);
      const isOutsideDropdown = dropdownRef.current && !dropdownRef.current.contains(target);
      if (isOutsideButton && isOutsideDropdown) {
        setShowMoreProfiles(false);
      }
    };
    if (showMoreProfiles) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showMoreProfiles]);

  // Get selected element details
  const selectedEdge = selection?.type === 'edge' ? edges[selection.id] : null;
  const selectedEdgeProfile = selectedEdge ? allProfiles[selectedEdge.profileId] : null;

  // Profile shape icon
  const getShapeIcon = (shape: string) => {
    switch (shape) {
      case 'round':
        return Circle;
      case 'polygon':
      case 'hex':
        return Hexagon;
      case 'square':
        return Square;
      default:
        return Circle;
    }
  };

  // Handle profile selection for edge
  const handleProfileSelect = (profile: RodProfile) => {
    setActiveProfileId(profile.id);
    if (selectedEdge) {
      updateEdge(selection!.id, { profileId: profile.id });
    }
  };

  // Render nothing if no selection
  if (!selection) {
    return null;
  }

  // === EDGE SELECTED: Show Rod Profile Selection ===
  if (selection.type === 'edge') {
    return (
      <div className="absolute top-20 left-4 right-4 z-15 pointer-events-none">
        <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-lg border border-slate-200 overflow-hidden pointer-events-auto">
          {/* Header with More button on right */}
          <div className="px-4 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
                {T.rods.title}
              </span>
              {selectedEdgeProfile && (
                <div className="flex items-center gap-2 px-3 py-1 bg-blue-50 rounded-lg">
                  {(() => {
                    const Icon = getShapeIcon(selectedEdgeProfile.shape);
                    return <Icon size={14} className="text-blue-600" />;
                  })()}
                  <span className="text-xs font-bold text-blue-700">
                    {selectedEdgeProfile.name}
                  </span>
                  <span className="text-[10px] text-blue-500">
                    {formatDiameter(selectedEdgeProfile.outer_diameter, unitSystem)}
                  </span>
                </div>
              )}
            </div>

            {/* More button on right side of header */}
            <div className="relative">
              <button
                ref={buttonRef}
                onClick={() => setShowMoreProfiles(!showMoreProfiles)}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg transition-all ${
                  showMoreProfiles
                    ? 'bg-blue-600 text-white'
                    : 'hover:bg-slate-200 text-slate-500'
                }`}
              >
                <span className="text-xs font-bold">
                  {language === 'ru' ? 'Каталог' : 'Catalog'}
                </span>
                <ChevronDown size={14} className={`transition-transform ${showMoreProfiles ? 'rotate-180' : ''}`} />
              </button>
            </div>
          </div>

          {/* Profile Selection */}
          <div className="p-3">
            <div className="flex gap-2 overflow-x-auto pb-2">
              {/* Loading indicator */}
              {catalogLoading && (
                <div className="flex items-center gap-2 px-3 py-2 text-slate-400">
                  <Loader2 size={16} className="animate-spin" />
                  <span className="text-xs">{language === 'ru' ? 'Загрузка...' : 'Loading...'}</span>
                </div>
              )}
              {/* Popular Profiles */}
              {!catalogLoading && popularProfiles.map((profile) => {
                const Icon = getShapeIcon(profile.shape);
                const isActive = selectedEdge?.profileId === profile.id;
                const isFavorite = favoriteProfileIds.includes(profile.id);
                return (
                  <button
                    key={profile.id}
                    onClick={() => handleProfileSelect(profile)}
                    className={`flex-shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl transition-all ${
                      isActive
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <div className="relative">
                      <Icon size={16} />
                      {profile.form === 'tube' && (
                        <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-current rounded-full opacity-50" />
                      )}
                    </div>
                    <div className="text-left">
                      <div className="text-xs font-bold">{profile.name}</div>
                      <div className={`text-[10px] ${isActive ? 'text-blue-200' : 'text-slate-400'}`}>
                        {formatDiameter(profile.outer_diameter, unitSystem)} · {profile.form === 'tube' ? (language === 'ru' ? 'труба' : 'tube') : (language === 'ru' ? 'сплошн.' : 'solid')}
                      </div>
                    </div>
                    <span
                      role="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(profile.id);
                      }}
                      className={`ml-1 cursor-pointer ${isFavorite ? 'text-yellow-400' : isActive ? 'text-blue-200' : 'text-slate-300'}`}
                    >
                      <Star size={12} fill={isFavorite ? 'currentColor' : 'none'} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Dropdown - positioned outside panel, in front */}
        {showMoreProfiles && (
          <div
            ref={dropdownRef}
            className="absolute top-full right-4 mt-2 w-80 bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden pointer-events-auto z-50"
          >
            <div className="px-4 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
                {language === 'ru' ? 'ВСЕ ПРОФИЛИ' : 'ALL PROFILES'}
              </span>
              <button
                onClick={() => setShowMoreProfiles(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <ChevronDown size={14} className="rotate-180" />
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto">
              {Array.from(groupedProfiles.entries()).map(([category, categoryProfiles]) => (
                <div key={category}>
                  <div className="px-4 py-2 bg-slate-50/50 border-b border-slate-100 sticky top-0">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                      {getCategoryName(category, language)}
                    </span>
                  </div>
                  {categoryProfiles.map((profile) => {
                    const Icon = getShapeIcon(profile.shape);
                    const isActive = selectedEdge?.profileId === profile.id;
                    const isFavorite = favoriteProfileIds.includes(profile.id);
                    return (
                      <button
                        key={profile.id}
                        onClick={() => {
                          handleProfileSelect(profile);
                          setShowMoreProfiles(false);
                        }}
                        className={`w-full flex items-center gap-3 px-4 py-2.5 transition-all ${
                          isActive
                            ? 'bg-blue-50 text-blue-700'
                            : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className="relative">
                          <Icon size={16} className={isActive ? 'text-blue-600' : 'text-slate-400'} />
                          {profile.form === 'tube' && (
                            <div className={`absolute -bottom-0.5 -right-0.5 w-1.5 h-1.5 rounded-full ${isActive ? 'bg-blue-400' : 'bg-slate-300'}`} />
                          )}
                        </div>
                        <div className="flex-1 text-left">
                          <div className="text-sm font-semibold">
                            {language === 'ru' && profile.name_ru ? profile.name_ru : profile.name}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {formatDiameter(profile.outer_diameter, unitSystem)} • {profile.form === 'tube' ? (language === 'ru' ? 'труба' : 'tube') : (language === 'ru' ? 'сплошной' : 'solid')} • {profile.material_type || 'unknown'}
                          </div>
                        </div>
                        <span
                          role="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(profile.id);
                          }}
                          className={`cursor-pointer ${isFavorite ? 'text-yellow-400' : 'text-slate-300 hover:text-yellow-400'}`}
                        >
                          <Star size={14} fill={isFavorite ? 'currentColor' : 'none'} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // === NODE SELECTED: Show Connector Settings ===
  if (selection.type === 'node') {
    const isAutoCore = connectorConfig.coreConfig.size === 0;
    const isAutoWall = connectorConfig.wallThickness === 0;
    const isAutoGrip = connectorConfig.gripLength === 0;
    const isAutoInsertion = connectorConfig.insertionDepth === 0;
    const isAutoChamferEntry = connectorConfig.chamferEntry === 0;

    // Compute auto values for display
    const allEdges = useProjectStore.getState().edges;
    const connectedEdgesList = Object.values(allEdges).filter(
      (e) => e.fromNode === selection.id || e.toNode === selection.id
    );

    // Calculate what auto values would be
    let autoCoreSizePreview = 8;
    let autoWallPreview = 1;
    let autoGripPreview = 15;
    let autoInsertionPreview = 15;
    let autoChamferEntryPreview = 1;

    if (connectedEdgesList.length > 0) {
      // Find max diameter and check for square profiles
      // Also compute max port defaults from profiles
      let maxDiameter = 0;
      let hasSquare = false;
      let maxGripLength = 0;
      let maxInsertionDepth = 0;
      let maxChamferEntry = 0;
      let maxWallThickness = 0;

      connectedEdgesList.forEach((edge) => {
        const profile = allProfiles[edge.profileId];
        if (profile) {
          maxDiameter = Math.max(maxDiameter, profile.outer_diameter);
          if (profile.shape === 'square') hasSquare = true;

          // Get port defaults from profile
          const portDefaults = getPortDefaultsFromProfile(profile);
          maxGripLength = Math.max(maxGripLength, portDefaults.gripLength);
          maxInsertionDepth = Math.max(maxInsertionDepth, portDefaults.insertionDepth);
          maxChamferEntry = Math.max(maxChamferEntry, portDefaults.chamferEntry);
          maxWallThickness = Math.max(maxWallThickness, portDefaults.wallThickness);
        }
      });

      // Use max values from profile defaults
      autoWallPreview = maxWallThickness;
      autoGripPreview = maxGripLength;
      autoInsertionPreview = maxInsertionDepth;
      autoChamferEntryPreview = maxChamferEntry;

      // Port outer size = rodSize + clearance*2 + wallThickness*2
      let portOuterSize = maxDiameter + 0.4 + autoWallPreview * 2;

      // For square profiles, effective size is diagonal (side * sqrt(2))
      if (hasSquare) {
        portOuterSize = portOuterSize * Math.SQRT2;
      }

      // Core: 1.5x largest port effective size, increased for many ports
      autoCoreSizePreview = Math.max(portOuterSize * 1.5, 8);
      if (connectedEdgesList.length > 2) {
        const minCircumference = connectedEdgesList.length * portOuterSize * 1.3;
        autoCoreSizePreview = Math.max(autoCoreSizePreview, minCircumference / Math.PI);
      }
    }

    return (
      <div className="absolute top-20 left-4 right-4 z-15 pointer-events-none">
        <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-lg border border-slate-200 overflow-hidden pointer-events-auto">
          {/* Header */}
          <div className="px-4 py-2 bg-slate-50 border-b border-slate-100">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
              {T.connectors.title}
            </span>
          </div>

          {/* Row 1: Core & Basic Settings */}
          <div className="px-3 pt-3 pb-2 flex items-center gap-3 flex-wrap border-b border-slate-100">
            {/* Style Selector */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase">{T.connectors.style}</span>
              <div className="flex gap-0.5 bg-slate-100 rounded-lg p-0.5">
                {(['sphere', 'cube', 'polygon'] as const).map((coreType) => (
                  <button
                    key={coreType}
                    onClick={() => updateConnectorConfig({ coreConfig: { ...connectorConfig.coreConfig, type: coreType } })}
                    className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all ${
                      connectorConfig.coreConfig.type === coreType
                        ? 'bg-white text-blue-600 shadow-sm'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {coreType === 'sphere' && T.connectors.styleSphere}
                    {coreType === 'cube' && T.connectors.styleCube}
                    {coreType === 'polygon' && T.connectors.stylePolygon}
                  </button>
                ))}
              </div>
            </div>

            <div className="w-px h-5 bg-slate-200" />

            {/* Core Size */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase">{T.connectors.coreSize}</span>
              <button
                onClick={() => updateConnectorConfig({ coreConfig: { ...connectorConfig.coreConfig, size: isAutoCore ? Math.round(autoCoreSizePreview) : 0 } })}
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all ${
                  isAutoCore ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {T.connectors.autoCore}
              </button>
              {isAutoCore ? (
                <span className="text-[10px] font-mono font-bold text-green-600 w-6">{Math.round(autoCoreSizePreview)}</span>
              ) : (
                <>
                  <input type="range" min="8" max="50" value={connectorConfig.coreConfig.size}
                    onChange={(e) => updateConnectorConfig({ coreConfig: { ...connectorConfig.coreConfig, size: Number(e.target.value) } })}
                    className="w-12 h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600" />
                  <span className="text-[10px] font-mono font-bold text-slate-700 w-6">{connectorConfig.coreConfig.size}</span>
                </>
              )}
            </div>

            <div className="w-px h-5 bg-slate-200" />

            {/* Tolerance */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase">{T.connectors.tolerance}</span>
              <input type="range" min="0.1" max="0.5" step="0.05" value={connectorConfig.tolerance}
                onChange={(e) => updateConnectorConfig({ tolerance: Number(e.target.value) })}
                className="w-12 h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600" />
              <span className="text-[10px] font-mono font-bold text-slate-700 w-8">{connectorConfig.tolerance.toFixed(2)}</span>
            </div>

            <div className="w-px h-5 bg-slate-200" />

            {/* Wall Thickness */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase">{T.connectors.wallThickness}</span>
              <button
                onClick={() => updateConnectorConfig({ wallThickness: isAutoWall ? Math.round(autoWallPreview * 10) / 10 : 0 })}
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all ${
                  isAutoWall ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {T.connectors.autoCore}
              </button>
              {isAutoWall ? (
                <span className="text-[10px] font-mono font-bold text-green-600 w-6">{autoWallPreview.toFixed(1)}</span>
              ) : (
                <>
                  <input type="range" min="1" max="5" step="0.5" value={connectorConfig.wallThickness}
                    onChange={(e) => updateConnectorConfig({ wallThickness: Number(e.target.value) })}
                    className="w-12 h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600" />
                  <span className="text-[10px] font-mono font-bold text-slate-700 w-6">{connectorConfig.wallThickness}</span>
                </>
              )}
            </div>

            <div className="w-px h-5 bg-slate-200" />

            {/* Clustering */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase">{T.connectors.clustering}</span>
              <button
                onClick={() => updateConnectorConfig({ enableClustering: !connectorConfig.enableClustering })}
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all ${
                  connectorConfig.enableClustering ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {connectorConfig.enableClustering ? 'ON' : 'OFF'}
              </button>
              {connectorConfig.enableClustering && (
                <>
                  <input type="range" min="15" max="50" step="5" value={connectorConfig.clusterThreshold}
                    onChange={(e) => updateConnectorConfig({ clusterThreshold: Number(e.target.value) })}
                    className="w-10 h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-purple-600" />
                  <span className="text-[10px] font-mono font-bold text-slate-700 w-6">{connectorConfig.clusterThreshold}</span>
                </>
              )}
            </div>
          </div>

          {/* Row 2: Port Parameters */}
          <div className="px-3 py-2 flex items-center gap-3 flex-wrap">
            {/* Grip Length */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase">{T.connectors.gripLength}</span>
              <button
                onClick={() => updateConnectorConfig({ gripLength: isAutoGrip ? Math.round(autoGripPreview) : 0 })}
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all ${
                  isAutoGrip ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {T.connectors.autoCore}
              </button>
              {isAutoGrip ? (
                <span className="text-[10px] font-mono font-bold text-green-600 w-6">{Math.round(autoGripPreview)}</span>
              ) : (
                <>
                  <input type="range" min="8" max="30" step="1" value={connectorConfig.gripLength}
                    onChange={(e) => updateConnectorConfig({ gripLength: Number(e.target.value) })}
                    className="w-12 h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
                  <span className="text-[10px] font-mono font-bold text-slate-700 w-6">{connectorConfig.gripLength}</span>
                </>
              )}
            </div>

            <div className="w-px h-5 bg-slate-200" />

            {/* Insertion Depth */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase">{T.connectors.insertionDepth}</span>
              <button
                onClick={() => updateConnectorConfig({ insertionDepth: isAutoInsertion ? Math.round(autoInsertionPreview) : 0 })}
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all ${
                  isAutoInsertion ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {T.connectors.autoCore}
              </button>
              {isAutoInsertion ? (
                <span className="text-[10px] font-mono font-bold text-green-600 w-6">{Math.round(autoInsertionPreview)}</span>
              ) : (
                <>
                  <input type="range" min="5" max="25" step="1" value={connectorConfig.insertionDepth}
                    onChange={(e) => updateConnectorConfig({ insertionDepth: Number(e.target.value) })}
                    className="w-12 h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
                  <span className="text-[10px] font-mono font-bold text-slate-700 w-6">{connectorConfig.insertionDepth}</span>
                </>
              )}
            </div>

            <div className="w-px h-5 bg-slate-200" />

            {/* Neck Length */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase">{T.connectors.neckLength}</span>
              <input type="range" min="0" max="20" step="1" value={connectorConfig.neckLength}
                onChange={(e) => updateConnectorConfig({ neckLength: Number(e.target.value) })}
                className="w-12 h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
              <span className="text-[10px] font-mono font-bold text-slate-700 w-6">{connectorConfig.neckLength}</span>
            </div>

            <div className="w-px h-5 bg-slate-200" />

            {/* Chamfer Transition */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase">{T.connectors.chamferTransition}</span>
              <div className="flex gap-0.5 bg-slate-100 rounded p-0.5">
                {(['sharp', 'chamfer', 'fillet'] as const).map((type) => (
                  <button
                    key={type}
                    onClick={() => updateConnectorConfig({ transitionType: type })}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold transition-all ${
                      connectorConfig.transitionType === type
                        ? 'bg-white text-indigo-600 shadow-sm'
                        : 'text-slate-500'
                    }`}
                  >
                    {type === 'sharp' && T.connectors.transitionSharp}
                    {type === 'chamfer' && T.connectors.transitionChamfer}
                    {type === 'fillet' && T.connectors.transitionFillet}
                  </button>
                ))}
              </div>
              {connectorConfig.transitionType !== 'sharp' && (
                <>
                  <input type="range" min="0" max="5" step="0.5" value={connectorConfig.chamferTransition}
                    onChange={(e) => updateConnectorConfig({ chamferTransition: Number(e.target.value) })}
                    className="w-10 h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
                  <span className="text-[10px] font-mono font-bold text-slate-700 w-6">{connectorConfig.chamferTransition}</span>
                </>
              )}
            </div>

            <div className="w-px h-5 bg-slate-200" />

            {/* Entry Chamfer */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase">{T.connectors.chamferEntry}</span>
              <button
                onClick={() => updateConnectorConfig({ chamferEntry: isAutoChamferEntry ? Math.round(autoChamferEntryPreview * 10) / 10 : 0 })}
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all ${
                  isAutoChamferEntry ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {T.connectors.autoCore}
              </button>
              {isAutoChamferEntry ? (
                <span className="text-[10px] font-mono font-bold text-green-600 w-6">{autoChamferEntryPreview.toFixed(1)}</span>
              ) : (
                <>
                  <input type="range" min="0" max="3" step="0.5" value={connectorConfig.chamferEntry}
                    onChange={(e) => updateConnectorConfig({ chamferEntry: Number(e.target.value) })}
                    className="w-10 h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
                  <span className="text-[10px] font-mono font-bold text-slate-700 w-6">{connectorConfig.chamferEntry}</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // === PANEL SELECTED: Show Panel Settings ===
  if (selection.type === 'panel') {
    return (
      <div className="absolute top-20 left-4 right-4 z-15 pointer-events-none">
        <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-lg border border-slate-200 overflow-hidden pointer-events-auto">
          {/* Header */}
          <div className="px-4 py-2 bg-slate-50 border-b border-slate-100">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
              {language === 'ru' ? 'ПАНЕЛЬ' : 'PANEL'}
            </span>
          </div>

          {/* Panel Settings */}
          <div className="p-3 flex items-center gap-4">
            <span className="text-xs text-slate-500">
              {language === 'ru' ? 'Настройки панели появятся здесь' : 'Panel settings will appear here'}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

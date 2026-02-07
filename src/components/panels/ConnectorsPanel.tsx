/**
 * Connectors Panel
 *
 * Connector generation and settings using Engine API.
 * Replaces OpenSCAD generation from nodeprint1.
 */

import { useState } from 'react';
import { Loader2, Download, Zap, AlertTriangle, Check, ShieldCheck, ShieldAlert } from 'lucide-react';
import { useProjectStore } from '../../stores/projectStore';
import { useUIStore } from '../../stores/uiStore';
import { downloadConnectorSTL, validatePrintability } from '../../services';
import type { CoreConfig, PrintabilityReport } from '../../types';

export function ConnectorsPanel() {
  const t = useUIStore((s) => s.t);
  const T = t();

  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const connectors = useProjectStore((s) => s.connectors);
  const connectorConfig = useProjectStore((s) => s.connectorConfig);
  const isGenerating = useProjectStore((s) => s.isGeneratingConnectors);
  const updateConnectorConfig = useProjectStore((s) => s.updateConnectorConfig);
  const generateConnector = useProjectStore((s) => s.generateConnector);
  const generateAllConnectors = useProjectStore((s) => s.generateAllConnectors);

  const selection = useUIStore((s) => s.selection);
  const setHighlightedNodes = useUIStore((s) => s.setHighlightedNodes);
  const snapshotId = useProjectStore((s) => s.snapshotId);

  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [validationResult, setValidationResult] = useState<PrintabilityReport | null>(null);
  const [isValidating, setIsValidating] = useState(false);

  const nodeCount = Object.keys(nodes).length;
  const connectorCount = Object.keys(connectors).length;
  const hasNodes = nodeCount > 0;
  const hasSnapshot = !!snapshotId;

  // Handle core type change
  const handleCoreTypeChange = (type: CoreConfig['type']) => {
    updateConnectorConfig({
      coreConfig: { ...connectorConfig.coreConfig, type },
    });
  };

  // Handle core size change
  const handleCoreSizeChange = (size: number) => {
    updateConnectorConfig({
      coreConfig: { ...connectorConfig.coreConfig, size },
    });
  };

  // Handle tolerance change
  const handleToleranceChange = (tolerance: number) => {
    updateConnectorConfig({ tolerance });
  };

  // Generate connector for selected node
  const handleGenerateSelected = async () => {
    if (!selection || selection.type !== 'node') return;
    await generateConnector(selection.id);
  };

  // Generate all connectors
  const handleGenerateAll = async () => {
    await generateAllConnectors();
  };

  // Download connector STL
  const handleDownload = async (connectorId: string) => {
    if (!snapshotId) return;
    setDownloadingId(connectorId);
    try {
      await downloadConnectorSTL(snapshotId, connectorId);
    } finally {
      setDownloadingId(null);
    }
  };

  // Validate connector printability
  const handleValidate = async (connectorId: string) => {
    if (!snapshotId) return;
    setIsValidating(true);
    setValidationResult(null);
    try {
      const result = await validatePrintability(snapshotId, connectorId);
      setValidationResult(result);

      // Highlight nodes from the connector
      const connector = connectors[connectorId];
      if (connector) {
        setHighlightedNodes(connector.nodeIds);
      }
    } catch (error) {
      console.error('Validation failed:', error);
    } finally {
      setIsValidating(false);
    }
  };

  // Get edges count for a node
  const getNodeEdgeCount = (nodeId: string): number => {
    return Object.values(edges).filter(
      (e) => e.fromNode === nodeId || e.toNode === nodeId
    ).length;
  };

  return (
    <div className="space-y-4">
      {/* Core Settings */}
      <div className="space-y-3">
        {/* Core Type */}
        <div>
          <label className="label">{T.connectors.style}</label>
          <div className="grid grid-cols-3 gap-1">
            {(['sphere', 'cube', 'polygon'] as const).map((type) => (
              <button
                key={type}
                onClick={() => handleCoreTypeChange(type)}
                className={`
                  py-2 text-xs font-bold uppercase rounded-lg transition-all
                  ${
                    connectorConfig.coreConfig.type === type
                      ? 'bg-primary-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                  }
                `}
              >
                {type === 'sphere'
                  ? T.connectors.styleSphere
                  : type === 'cube'
                  ? T.connectors.styleCube
                  : T.connectors.stylePolygon}
              </button>
            ))}
          </div>
        </div>

        {/* Core Size */}
        <div>
          <label className="label">
            {T.connectors.coreSize}: {connectorConfig.coreConfig.size}mm
          </label>
          <input
            type="range"
            min={5}
            max={30}
            step={1}
            value={connectorConfig.coreConfig.size}
            onChange={(e) => handleCoreSizeChange(Number(e.target.value))}
            className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
          />
        </div>

        {/* Tolerance */}
        <div>
          <label className="label">
            {T.connectors.tolerance}: {connectorConfig.tolerance}mm
          </label>
          <input
            type="range"
            min={0.1}
            max={0.5}
            step={0.05}
            value={connectorConfig.tolerance}
            onChange={(e) => handleToleranceChange(Number(e.target.value))}
            className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="space-y-2">
        {/* Generate Selected */}
        <button
          onClick={handleGenerateSelected}
          disabled={!hasSnapshot || !selection || selection.type !== 'node' || isGenerating}
          className="btn btn-secondary w-full flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {isGenerating ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Zap size={14} />
          )}
          {T.connectors.generate}
        </button>

        {/* Generate All */}
        <button
          onClick={handleGenerateAll}
          disabled={!hasSnapshot || !hasNodes || isGenerating}
          className="btn btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {isGenerating ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Zap size={14} />
          )}
          {T.connectors.generateAll} ({nodeCount})
        </button>
      </div>

      {/* Status */}
      {!hasSnapshot && (
        <div className="text-xs text-amber-500 flex items-center gap-2">
          <AlertTriangle size={12} />
          No active snapshot. Create a project first.
        </div>
      )}

      {/* Generated Connectors List */}
      {connectorCount > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase text-slate-500 flex items-center gap-2">
            <Check size={12} className="text-green-500" />
            {T.connectors.generated}: {connectorCount}
          </div>

          <div className="max-h-48 overflow-y-auto space-y-1">
            {Object.values(connectors).map((connector) => {
              const portCount = connector.nodeIds.reduce(
                (acc, nodeId) => acc + getNodeEdgeCount(nodeId),
                0
              );

              return (
                <div
                  key={connector.id}
                  className="p-2 bg-slate-800 rounded-lg"
                >
                  <div className="flex items-center justify-between">
                    <div className="text-xs text-slate-300">
                      <span className="font-medium">
                        {connector.id.slice(0, 8)}
                      </span>
                      <span className="text-slate-500 ml-2">
                        {portCount} port{portCount !== 1 ? 's' : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {/* Validate button */}
                      <button
                        onClick={() => handleValidate(connector.id)}
                        disabled={isValidating}
                        className="p-1.5 text-slate-400 hover:text-amber-400 transition-colors"
                        title="Validate printability"
                      >
                        {isValidating ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <ShieldCheck size={14} />
                        )}
                      </button>
                      {/* Download button */}
                      <button
                        onClick={() => handleDownload(connector.id)}
                        disabled={downloadingId === connector.id}
                        className="p-1.5 text-slate-400 hover:text-primary-400 transition-colors"
                        title="Download STL"
                      >
                        {downloadingId === connector.id ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Download size={14} />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Printability Validation Result */}
      {validationResult && (
        <div
          className={`p-3 rounded-lg border ${
            validationResult.isPrintable
              ? 'bg-green-500/10 border-green-500/30'
              : 'bg-amber-500/10 border-amber-500/30'
          }`}
        >
          <div className="flex items-center gap-2 mb-2">
            {validationResult.isPrintable ? (
              <>
                <ShieldCheck size={16} className="text-green-500" />
                <span className="text-xs font-bold text-green-400">
                  Printable
                </span>
              </>
            ) : (
              <>
                <ShieldAlert size={16} className="text-amber-500" />
                <span className="text-xs font-bold text-amber-400">
                  Issues Found
                </span>
              </>
            )}
          </div>

          {validationResult.issues.length > 0 && (
            <div className="space-y-1 mb-2">
              {validationResult.issues.map((issue, index) => (
                <div
                  key={index}
                  className={`text-[10px] ${
                    issue.severity === 'error'
                      ? 'text-red-400'
                      : 'text-amber-400'
                  }`}
                >
                  • {issue.description}
                </div>
              ))}
            </div>
          )}

          {validationResult.suggestions.length > 0 && (
            <div className="border-t border-slate-700 pt-2 mt-2">
              <div className="text-[10px] text-slate-400 mb-1">Suggestions:</div>
              {validationResult.suggestions.map((suggestion, index) => (
                <div key={index} className="text-[10px] text-slate-300">
                  → {suggestion}
                </div>
              ))}
            </div>
          )}

          <button
            onClick={() => {
              setValidationResult(null);
              setHighlightedNodes([]);
            }}
            className="text-[10px] text-slate-500 hover:text-slate-300 mt-2"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}

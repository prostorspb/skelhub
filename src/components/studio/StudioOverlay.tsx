/**
 * StudioOverlay
 *
 * Export controls and actions overlay for Studio mode.
 * Provides STL export, BOM generation, and print functionality.
 *
 * WORKAROUND: REQ-012 (Connector STL Generation)
 * Uses local CSG export while Engine is not available.
 */

import { useState } from 'react';
import { FileText, Printer, Package, Loader2, CheckCircle, ChevronDown, Download, Settings2 } from 'lucide-react';
import { useProjectStore } from '../../stores/projectStore';
import { useUIStore } from '../../stores/uiStore';
import {
  downloadAllConnectorsZIP,
  downloadConnectorSTLLocal,
  getConnectorStats,
  getConnectorList,
  type LocalExportProgress,
} from '../../services';
import { ExportModeDialog } from './ExportModeDialog';
import * as THREE from 'three';

export function StudioOverlay() {
  const language = useUIStore((s) => s.language);
  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const profiles = useProjectStore((s) => s.profiles);
  const connectorConfig = useProjectStore((s) => s.connectorConfig);

  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [exportProgress, setExportProgress] = useState<LocalExportProgress | null>(null);
  const [showConnectorList, setShowConnectorList] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);

  // Calculate summary stats
  const connectorStats = getConnectorStats(nodes, edges);
  const connectorList = getConnectorList(nodes, edges, profiles);
  const edgeCount = Object.keys(edges).length;

  // Calculate total rod length
  const totalLength = Object.values(edges).reduce((sum, edge) => {
    const n1 = nodes[edge.fromNode];
    const n2 = nodes[edge.toNode];
    if (n1 && n2) {
      const p1 = new THREE.Vector3(...n1.position);
      const p2 = new THREE.Vector3(...n2.position);
      return sum + p1.distanceTo(p2);
    }
    return sum;
  }, 0);

  // Export config for local export
  const localExportConfig = {
    coreConfig: connectorConfig.coreConfig,
    tolerance: connectorConfig.tolerance,
    wallThickness: connectorConfig.wallThickness > 0 ? connectorConfig.wallThickness : undefined,
    insertionDepth: connectorConfig.insertionDepth > 0 ? connectorConfig.insertionDepth : undefined,
    gripLength: connectorConfig.gripLength > 0 ? connectorConfig.gripLength : undefined,
  };

  // Export all connectors as ZIP
  const handleExportAllSTL = async () => {
    setIsExporting(true);
    setExportSuccess(null);
    setExportProgress(null);

    try {
      await downloadAllConnectorsZIP(
        nodes,
        edges,
        profiles,
        localExportConfig,
        setExportProgress
      );
      setExportSuccess(language === 'ru' ? 'STL файлы скачаны!' : 'STL files downloaded!');
    } catch (error) {
      console.error('Export failed:', error);
      setExportSuccess(language === 'ru' ? 'Ошибка экспорта' : 'Export failed');
    } finally {
      setIsExporting(false);
      setExportProgress(null);
      setTimeout(() => setExportSuccess(null), 3000);
    }
  };

  // Export single connector
  const handleExportSingleSTL = (nodeId: string) => {
    try {
      downloadConnectorSTLLocal(nodeId, nodes, edges, profiles, localExportConfig);
      setExportSuccess(language === 'ru' ? 'Коннектор скачан!' : 'Connector downloaded!');
      setTimeout(() => setExportSuccess(null), 2000);
    } catch (error) {
      console.error('Export failed:', error);
    }
    setShowConnectorList(false);
  };

  const handleExportBOM = async () => {
    setIsExporting(true);
    setExportSuccess(null);

    try {
      // Generate BOM (Bill of Materials)
      const rodLengths: Record<number, number> = {};
      Object.values(edges).forEach((edge) => {
        const n1 = nodes[edge.fromNode];
        const n2 = nodes[edge.toNode];
        if (n1 && n2) {
          const p1 = new THREE.Vector3(...n1.position);
          const p2 = new THREE.Vector3(...n2.position);
          const len = Math.round(p1.distanceTo(p2));
          rodLengths[len] = (rodLengths[len] || 0) + 1;
        }
      });

      // Create BOM text
      let bomText = language === 'ru' ? '=== СПЕЦИФИКАЦИЯ ===\n\n' : '=== BILL OF MATERIALS ===\n\n';
      bomText += language === 'ru' ? '--- СТЕРЖНИ ---\n' : '--- RODS ---\n';

      Object.entries(rodLengths)
        .sort(([a], [b]) => Number(a) - Number(b))
        .forEach(([length, count]) => {
          bomText += `${length} mm × ${count}\n`;
        });

      bomText += `\n${language === 'ru' ? 'Всего стержней:' : 'Total rods:'} ${edgeCount}\n`;
      bomText += `${language === 'ru' ? 'Общая длина:' : 'Total length:'} ${Math.round(totalLength)} mm\n`;
      bomText += `\n${language === 'ru' ? '--- КОННЕКТОРЫ ---\n' : '--- CONNECTORS ---\n'}`;

      // Add connector stats by valence
      Object.entries(connectorStats.byValence)
        .sort(([a], [b]) => Number(a) - Number(b))
        .forEach(([valence, count]) => {
          bomText += `${valence}-${language === 'ru' ? 'лучевых' : 'way'}: ${count}\n`;
        });

      bomText += `${language === 'ru' ? 'Всего:' : 'Total:'} ${connectorStats.total}\n`;

      // Download as text file
      const blob = new Blob([bomText], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'bom.txt';
      a.click();
      URL.revokeObjectURL(url);

      setExportSuccess(language === 'ru' ? 'Спецификация скачана!' : 'BOM downloaded!');
    } catch (error) {
      console.error('BOM export failed:', error);
    } finally {
      setIsExporting(false);
      setTimeout(() => setExportSuccess(null), 3000);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="absolute inset-0 pointer-events-none z-20">
      {/* Top center - Project summary */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 pointer-events-auto">
        <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-lg border border-slate-200 px-6 py-3">
          <div className="flex items-center gap-6">
            <div className="text-center">
              <div className="text-2xl font-black text-blue-600">{connectorStats.total}</div>
              <div className="text-[10px] font-bold text-slate-400 uppercase">
                {language === 'ru' ? 'Коннекторов' : 'Connectors'}
              </div>
            </div>
            <div className="w-px h-8 bg-slate-200" />
            <div className="text-center">
              <div className="text-2xl font-black text-slate-700">{edgeCount}</div>
              <div className="text-[10px] font-bold text-slate-400 uppercase">
                {language === 'ru' ? 'Стержней' : 'Rods'}
              </div>
            </div>
            <div className="w-px h-8 bg-slate-200" />
            <div className="text-center">
              <div className="text-2xl font-black text-slate-500">{Math.round(totalLength / 10) / 100}m</div>
              <div className="text-[10px] font-bold text-slate-400 uppercase">
                {language === 'ru' ? 'Длина' : 'Length'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom center - Export buttons */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 pointer-events-auto">
        <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200 p-3">
          {/* Success message */}
          {exportSuccess && (
            <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-green-500 text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 whitespace-nowrap">
              <CheckCircle size={16} />
              {exportSuccess}
            </div>
          )}

          {/* Progress bar */}
          {exportProgress && (
            <div className="absolute -top-16 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-xl rounded-xl shadow-lg border border-slate-200 px-4 py-2 min-w-[200px]">
              <div className="text-xs text-slate-600 mb-1">{exportProgress.message}</div>
              <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 transition-all duration-300"
                  style={{ width: `${(exportProgress.current / exportProgress.total) * 100}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            {/* Export STL - with dropdown for individual connectors */}
            <div className="relative">
              <button
                onClick={handleExportAllSTL}
                disabled={isExporting || connectorStats.total === 0}
                className="flex items-center gap-2 px-5 py-3 bg-blue-600 text-white rounded-xl text-sm font-black uppercase hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-blue-200"
              >
                {isExporting ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Package size={18} />
                )}
                {language === 'ru' ? 'Экспорт STL' : 'Export STL'}
                <span className="text-blue-200 text-xs">({connectorStats.total})</span>
              </button>

              {/* Dropdown toggle */}
              {connectorStats.total > 0 && !isExporting && (
                <button
                  onClick={() => setShowConnectorList(!showConnectorList)}
                  className="absolute right-0 top-0 bottom-0 px-2 border-l border-blue-500 hover:bg-blue-700 rounded-r-xl transition-colors"
                >
                  <ChevronDown size={14} className={`transition-transform ${showConnectorList ? 'rotate-180' : ''}`} />
                </button>
              )}

              {/* Connector list dropdown */}
              {showConnectorList && (
                <div className="absolute bottom-full mb-2 left-0 bg-white/95 backdrop-blur-xl rounded-xl shadow-2xl border border-slate-200 p-2 min-w-[220px] max-h-[300px] overflow-y-auto">
                  <div className="text-xs font-bold text-slate-400 uppercase px-2 py-1 mb-1">
                    {language === 'ru' ? 'Скачать отдельно' : 'Download individually'}
                  </div>
                  {connectorList.map((conn, idx) => (
                    <button
                      key={conn.nodeId}
                      onClick={() => handleExportSingleSTL(conn.nodeId)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-100 transition-colors text-left"
                    >
                      <span className="text-sm font-medium text-slate-700">
                        {conn.valence}-{language === 'ru' ? 'луч' : 'way'} #{idx + 1}
                      </span>
                      <Download size={14} className="text-slate-400" />
                    </button>
                  ))}

                  {/* By type section */}
                  <div className="border-t border-slate-200 mt-2 pt-2">
                    <div className="text-xs font-bold text-slate-400 uppercase px-2 py-1">
                      {language === 'ru' ? 'По типу' : 'By type'}
                    </div>
                    {Object.entries(connectorStats.byValence)
                      .sort(([a], [b]) => Number(a) - Number(b))
                      .map(([valence, count]) => (
                        <div
                          key={valence}
                          className="flex items-center justify-between px-3 py-1.5 text-sm text-slate-600"
                        >
                          <span>{valence}-{language === 'ru' ? 'лучевых' : 'way'}</span>
                          <span className="text-slate-400">×{count}</span>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>

            {/* Export BOM */}
            <button
              onClick={handleExportBOM}
              disabled={isExporting || edgeCount === 0}
              className="flex items-center gap-2 px-5 py-3 bg-slate-100 text-slate-700 rounded-xl text-sm font-black uppercase hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              <FileText size={18} />
              {language === 'ru' ? 'Спецификация' : 'BOM'}
            </button>

            {/* Print */}
            <button
              onClick={handlePrint}
              disabled={connectorStats.total === 0}
              className="flex items-center gap-2 px-5 py-3 bg-slate-100 text-slate-700 rounded-xl text-sm font-black uppercase hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              <Printer size={18} />
              {language === 'ru' ? 'Печать' : 'Print'}
            </button>

            {/* Advanced Export */}
            <button
              onClick={() => setShowExportDialog(true)}
              disabled={connectorStats.total === 0}
              className="flex items-center gap-2 px-3 py-3 bg-slate-100 text-slate-700 rounded-xl hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              title={language === 'ru' ? 'Расширенный экспорт' : 'Advanced Export'}
            >
              <Settings2 size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom left - Instructions */}
      <div className="absolute bottom-6 left-6 pointer-events-none">
        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
          {language === 'ru' ? 'Режим просмотра' : 'Preview Mode'}
        </div>
        <div className="text-xs text-slate-500 mt-1">
          {language === 'ru'
            ? 'Нажмите FRAME чтобы вернуться к редактированию'
            : 'Click FRAME to return to editing'}
        </div>
      </div>

      {/* Export Mode Dialog */}
      <ExportModeDialog
        isOpen={showExportDialog}
        onClose={() => setShowExportDialog(false)}
      />
    </div>
  );
}

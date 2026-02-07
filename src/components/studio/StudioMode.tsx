/**
 * StudioMode
 *
 * Complete Studio mode with:
 * - Central 3D viewport with Preview/Assembly toggle
 * - Horizontal connector carousel
 * - Vertical rod carousel (6 visible)
 * - Stats panel
 * - Search by connector number
 * - Export button
 */

import { useState, useMemo, useCallback } from 'react';
import { Printer, Loader2, CheckCircle } from 'lucide-react';
import { useProjectStore } from '../../stores/projectStore';
import { useUIStore } from '../../stores/uiStore';
import {
  getConnectorInfoList,
  getRodInfoList,
  getStudioStats,
  exportLabeledPlatforms,
  generateAssemblyPDF,
  downloadBlobLocal,
  getArcPieceInfoList,
  exportAllArcPieces,
  type ConnectorInfo,
  type RodInfo,
  type LocalExportProgress,
} from '../../services';

import { StudioViewport } from './StudioViewport';
import { ConnectorCarousel } from './ConnectorCarousel';
import { RodCarousel } from './RodCarousel';
import { ArcPieceCarousel } from './ArcPieceCarousel';
import { StatsPanel } from './StatsPanel';
import { SearchInput } from './SearchInput';

// ============================================
// Main Component
// ============================================

export function StudioMode() {
  const language = useUIStore((s) => s.language);
  const activeModule = useUIStore((s) => s.activeModule);
  const setFocusedConnector = useUIStore((s) => s.setStudioFocusedConnector);

  // Mode is determined by activeModule
  const isAssemblyMode = activeModule === 'assembly';

  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const arcEdges = useProjectStore((s) => s.arcEdges);
  const profiles = useProjectStore((s) => s.profiles);
  const connectorConfig = useProjectStore((s) => s.connectorConfig);
  const projectName = useProjectStore((s) => s.name);

  // Export state
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [exportProgress, setExportProgress] = useState<LocalExportProgress | null>(null);

  // Viewport controls ref
  const [viewportControls, setViewportControls] = useState<{ focusOnConnector: (index: number) => void } | null>(null);

  // Computed data
  const connectors = useMemo(() => {
    return getConnectorInfoList(nodes, edges, profiles);
  }, [nodes, edges, profiles]);

  const rods = useMemo(() => {
    return getRodInfoList(nodes, edges, profiles, connectors);
  }, [nodes, edges, profiles, connectors]);

  const arcs = useMemo(() => {
    return getArcPieceInfoList(arcEdges, nodes);
  }, [arcEdges, nodes]);

  const stats = useMemo(() => {
    const baseStats = getStudioStats(nodes, edges);
    return {
      ...baseStats,
      arcs: Object.keys(arcEdges).length,
    };
  }, [nodes, edges, arcEdges]);

  // Handlers
  const handleConnectorClick = useCallback((connector: ConnectorInfo) => {
    setFocusedConnector(connector.index);
    viewportControls?.focusOnConnector(connector.index);
  }, [setFocusedConnector, viewportControls]);

  const handleRodClick = useCallback((rod: RodInfo) => {
    // Focus on the first connector of the rod
    setFocusedConnector(rod.fromConnector);
    viewportControls?.focusOnConnector(rod.fromConnector);
  }, [setFocusedConnector, viewportControls]);

  const handleArcClick = useCallback((arc: { arcId: string; index: number }) => {
    // For now, just log - could focus on arc endpoints later
    console.log('Arc clicked:', arc.index);
  }, []);

  const handleSearch = useCallback((connectorIndex: number) => {
    setFocusedConnector(connectorIndex);
    viewportControls?.focusOnConnector(connectorIndex);
  }, [setFocusedConnector, viewportControls]);

  // Export handler
  const handleExport = useCallback(async () => {
    setIsExporting(true);
    setExportSuccess(false);
    setExportProgress(null);

    try {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();

      // Export config
      const exportConfig = {
        coreConfig: connectorConfig.coreConfig,
        tolerance: connectorConfig.tolerance,
        wallThickness: connectorConfig.wallThickness > 0 ? connectorConfig.wallThickness : undefined,
        insertionDepth: connectorConfig.insertionDepth > 0 ? connectorConfig.insertionDepth : undefined,
        gripLength: connectorConfig.gripLength > 0 ? connectorConfig.gripLength : undefined,
      };

      // Collect node IDs that are part of arcs (their connectors are exported as part of arc pieces)
      const arcNodeIds = new Set<string>();
      for (const arc of Object.values(arcEdges)) {
        arcNodeIds.add(arc.fromNode);
        arcNodeIds.add(arc.toNode);
      }

      // Filter nodes - exclude those that are part of arcs
      const nodesForExport: Record<string, typeof nodes[string]> = {};
      for (const [nodeId, node] of Object.entries(nodes)) {
        if (!arcNodeIds.has(nodeId)) {
          nodesForExport[nodeId] = node;
        }
      }

      const folder = zip.folder('connectors');

      // Generate labeled platforms for regular connectors (separate files)
      const hasRegularConnectors = Object.keys(nodesForExport).length > 0;
      let connectorIndex = 1;

      if (hasRegularConnectors) {
        setExportProgress({ current: 0, total: 3, message: language === 'ru' ? 'Генерация STL...' : 'Generating STL...' });

        const result = await exportLabeledPlatforms(nodesForExport, edges, profiles, exportConfig, {
          platformPadding: 3,
          platformHeight: 0.6,
          gridSpacing: 5,
          gridColumns: 0,
          exportMode: 'separate',
          allNodes: nodes,  // Pass all nodes for direction lookups (includes arc nodes)
        });

        if (result instanceof Map) {
          for (const [filename, blob] of result) {
            folder?.file(filename, blob);
            connectorIndex++;
          }
        }
      }

      // Export arc pieces in the same connectors folder (arc = connector with arc tube fused in)
      if (Object.keys(arcEdges).length > 0) {
        setExportProgress({ current: 1, total: 3, message: language === 'ru' ? 'Генерация дуг...' : 'Generating arcs...' });

        const arcPieces = await exportAllArcPieces(
          arcEdges,
          nodes,
          edges,
          profiles,
          exportConfig
        );

        if (arcPieces.size > 0) {
          // Add arc pieces to connectors folder with continuous numbering
          let arcIndex = 1;
          for (const [, blob] of arcPieces) {
            // Rename to connector_XX_arc.stl format for consistency
            const filename = `connector_${String(connectorIndex).padStart(2, '0')}_arc${arcIndex}.stl`;
            folder?.file(filename, blob);
            connectorIndex++;
            arcIndex++;
          }
        }
      }

      // Generate PDF
      setExportProgress({ current: 2, total: 3, message: language === 'ru' ? 'Генерация PDF...' : 'Generating PDF...' });

      const pdfBlob = await generateAssemblyPDF(nodes, edges, profiles, {
        projectName,
        exportMode: 'labeledPlatforms',
        language,
      });
      zip.file('assembly_guide.pdf', pdfBlob);

      // Add README
      setExportProgress({ current: 2, total: 3, message: language === 'ru' ? 'Создание архива...' : 'Creating archive...' });

      zip.file('README.txt', generateReadme(language));

      // Download
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const filename = `${projectName.replace(/\s+/g, '_').toLowerCase()}_print_${Date.now()}.zip`;
      downloadBlobLocal(zipBlob, filename);

      setExportSuccess(true);
      setTimeout(() => setExportSuccess(false), 3000);
    } catch (error) {
      console.error('Export failed:', error);
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
  }, [nodes, edges, arcEdges, profiles, connectorConfig, projectName, language]);

  return (
    <div className="absolute inset-0 bg-gradient-to-b from-slate-100 to-slate-200">
      {/* Main 3D Viewport */}
      <div className="absolute inset-0">
        <StudioViewport
          connectors={connectors}
          isAssemblyMode={isAssemblyMode}
          onReady={setViewportControls}
        />
      </div>

      {/* UI Overlay - only in Assembly mode */}
      {isAssemblyMode && (
        <div className="absolute inset-0 pointer-events-none">
          {/* Top - Connector Carousel (centered, below header) */}
          <div className="absolute top-20 left-1/2 -translate-x-1/2 pointer-events-auto max-w-lg">
            <ConnectorCarousel
              connectors={connectors}
              onConnectorClick={handleConnectorClick}
            />
          </div>

          {/* Left - Rod Carousel (below connector carousel) */}
          <div className="absolute top-44 left-4 pointer-events-auto flex flex-col gap-3">
            <RodCarousel
              rods={rods}
              onRodClick={handleRodClick}
            />
            {/* Arc Carousel (below rods) */}
            {arcs.length > 0 && (
              <ArcPieceCarousel
                arcs={arcs}
                onArcClick={handleArcClick}
              />
            )}
          </div>

          {/* Right - Stats Panel + Print Button */}
          <div className="absolute top-20 right-4 pointer-events-auto flex flex-col gap-3">
            <StatsPanel stats={stats} />

            {/* Export Progress */}
            {exportProgress && (
              <div className="bg-white/95 backdrop-blur-xl rounded-xl shadow-lg border border-slate-200 px-3 py-2">
                <div className="text-xs text-slate-600 mb-1">{exportProgress.message}</div>
                <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all duration-300"
                    style={{ width: `${(exportProgress.current / exportProgress.total) * 100}%` }}
                  />
                </div>
              </div>
            )}

            {/* Export Success */}
            {exportSuccess && (
              <div className="bg-green-500 text-white px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2">
                <CheckCircle size={14} />
                {language === 'ru' ? 'Скачано!' : 'Downloaded!'}
              </div>
            )}

            {/* Print Button */}
            <button
              onClick={handleExport}
              disabled={isExporting || connectors.length === 0}
              className={`
                flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-black uppercase
                transition-all shadow-lg w-full
                ${isExporting
                  ? 'bg-slate-400 text-white cursor-wait'
                  : 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-200'
                }
                disabled:opacity-50 disabled:cursor-not-allowed
              `}
            >
              {isExporting ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Printer size={18} />
              )}
              {isExporting
                ? (language === 'ru' ? 'Генерация...' : 'Generating...')
                : (language === 'ru' ? 'Печать' : 'Print')
              }
            </button>
          </div>

          {/* Bottom Center - Search */}
          <div className="absolute bottom-24 left-1/2 -translate-x-1/2 pointer-events-auto">
            <SearchInput
              maxConnector={connectors.length}
              onSearch={handleSearch}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================
// Helpers
// ============================================

function generateReadme(language: string): string {
  const isRu = language === 'ru';
  const lines: string[] = [];

  lines.push('NodePrint Export');
  lines.push('='.repeat(40));
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push('');

  lines.push(isRu ? 'ФАЙЛЫ' : 'FILES');
  lines.push('-'.repeat(30));
  lines.push(isRu
    ? '/connectors/ - STL файлы коннекторов'
    : '/connectors/ - STL files of connectors');
  lines.push(isRu
    ? '  connector_XX_Nway.stl - обычные коннекторы'
    : '  connector_XX_Nway.stl - regular connectors');
  lines.push(isRu
    ? '  connector_XX_arcN.stl - коннекторы с дугой (закруглением)'
    : '  connector_XX_arcN.stl - connectors with arc (fillet)');
  lines.push(isRu
    ? '  XX = номер, N = количество портов или номер дуги'
    : '  XX = number, N = port count or arc number');
  lines.push('');
  lines.push(isRu
    ? '- assembly_guide.pdf: Инструкция по сборке'
    : '- assembly_guide.pdf: Assembly instructions');

  lines.push('');
  lines.push(isRu ? 'НАСТРОЙКИ ПЕЧАТИ (FDM)' : 'PRINT SETTINGS (FDM)');
  lines.push('-'.repeat(30));
  lines.push(isRu ? '- Высота слоя: 0.2мм' : '- Layer height: 0.2mm');
  lines.push(isRu ? '- Заполнение: 20-30%' : '- Infill: 20-30%');
  lines.push(isRu ? '- Стенки: 3 периметра' : '- Walls: 3 perimeters');
  lines.push(isRu ? '- Материал: PLA или PETG' : '- Material: PLA or PETG');
  lines.push(isRu ? '- Поддержки: обычно не нужны' : '- Supports: usually not needed');
  lines.push('');

  lines.push('Generated with NodePrint');

  return lines.join('\n');
}

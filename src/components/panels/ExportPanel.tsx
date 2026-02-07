/**
 * Export Panel
 *
 * STL export with quality settings using Engine API.
 * Exports connectors, panels, BOM, and assembly instructions.
 * Supports NPrint (.nprint) and JSON project formats.
 */

import { useState } from 'react';
import { Loader2, Package, FileCheck, FileDown, FileArchive } from 'lucide-react';
import { useProjectStore } from '../../stores/projectStore';
import { useUIStore } from '../../stores/uiStore';
import {
  exportWithProgressLocal,
  downloadBlob,
  type ExportQuality,
  type ExportProgress,
  type LocalExportConfig,
} from '../../services/localExportService';
import { generateBOMLocal, formatBOMAsCSV } from '../../services/localBomService';

type ProjectExportFormat = 'nprint' | 'json';

export function ExportPanel() {
  const t = useUIStore((s) => s.t);
  const T = t();
  const language = useUIStore((s) => s.language);

  const connectors = useProjectStore((s) => s.connectors);
  const panels = useProjectStore((s) => s.panels);
  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const profiles = useProjectStore((s) => s.profiles);
  const customProfiles = useProjectStore((s) => s.customProfiles);
  const connectorConfig = useProjectStore((s) => s.connectorConfig);
  const projectName = useProjectStore((s) => s.name);
  const downloadNPrintFile = useProjectStore((s) => s.downloadNPrintFile);
  const downloadProjectFile = useProjectStore((s) => s.downloadProjectFile);

  // Combine engine profiles and custom profiles
  const allProfiles = { ...profiles, ...customProfiles };

  const [quality, setQuality] = useState<ExportQuality>('standard');
  const [includeBOM, setIncludeBOM] = useState(true);
  const [includePanels, setIncludePanels] = useState(true);
  const [includeInstructions, setIncludeInstructions] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);

  // Project export format
  const [projectFormat, setProjectFormat] = useState<ProjectExportFormat>('nprint');
  const [isExportingProject, setIsExportingProject] = useState(false);

  const connectorIds = Object.keys(connectors);
  const panelIds = Object.keys(panels);
  const hasConnectors = connectorIds.length > 0;
  const hasPanels = panelIds.length > 0;

  const qualityOptions: { id: ExportQuality; label: string }[] = [
    { id: 'draft', label: T.export.qualityDraft },
    { id: 'standard', label: T.export.qualityStandard },
    { id: 'high', label: T.export.qualityHigh },
    { id: 'ultra', label: T.export.qualityUltra },
  ];

  // Generate assembly instructions
  const generateInstructions = (): string => {
    const lines: string[] = [];
    lines.push(`Assembly Instructions: ${projectName}`);
    lines.push('='.repeat(50));
    lines.push(`Generated: ${new Date().toISOString()}`);
    lines.push('');

    // Summary
    lines.push('SUMMARY');
    lines.push('-'.repeat(30));
    lines.push(`Connectors: ${connectorIds.length}`);
    lines.push(`Panels: ${panelIds.length}`);
    lines.push(`Total nodes: ${Object.keys(nodes).length}`);
    lines.push(`Total edges: ${Object.keys(edges).length}`);
    lines.push('');

    // Materials needed
    lines.push('MATERIALS NEEDED');
    lines.push('-'.repeat(30));
    const profileCounts: Record<string, number> = {};
    Object.values(edges).forEach((edge) => {
      const profile = profiles[edge.profileId];
      if (profile) {
        profileCounts[profile.name] = (profileCounts[profile.name] || 0) + 1;
      }
    });
    Object.entries(profileCounts).forEach(([name, count]) => {
      lines.push(`- ${name}: ${count} rods`);
    });
    lines.push(`- 3D printed connectors: ${connectorIds.length}`);
    if (hasPanels) {
      lines.push(`- Panels: ${panelIds.length}`);
    }
    lines.push('');

    // Assembly steps
    lines.push('ASSEMBLY STEPS');
    lines.push('-'.repeat(30));
    lines.push('1. Print all connectors (see STL files)');
    lines.push('2. Cut rods to length (see cut_list.csv)');
    if (hasPanels) {
      lines.push('3. Prepare panels (print or cut to shape)');
      lines.push('4. Assemble frame by inserting rods into connectors');
      lines.push('5. Attach panels to frame');
    } else {
      lines.push('3. Assemble frame by inserting rods into connectors');
    }
    lines.push('');

    // Print settings
    lines.push('RECOMMENDED PRINT SETTINGS (FDM)');
    lines.push('-'.repeat(30));
    lines.push('- Layer height: 0.2mm');
    lines.push('- Infill: 20-30%');
    lines.push('- Walls: 3 perimeters');
    lines.push('- Material: PLA or PETG');
    lines.push('- Supports: Usually not needed');
    lines.push('');

    // Connectors list
    lines.push('CONNECTORS');
    lines.push('-'.repeat(30));
    Object.values(connectors).forEach((conn, idx) => {
      const nodeCount = conn.nodeIds.length;
      const portCount = conn.nodeIds.reduce((acc, nodeId) => {
        return acc + Object.values(edges).filter(
          (e) => e.fromNode === nodeId || e.toNode === nodeId
        ).length;
      }, 0);
      lines.push(`${idx + 1}. connector_${(idx + 1).toString().padStart(2, '0')}_${conn.id.slice(0, 6)}.stl`);
      lines.push(`   Nodes: ${nodeCount}, Ports: ${portCount}`);
    });
    lines.push('');

    // Panels list
    if (hasPanels) {
      lines.push('PANELS');
      lines.push('-'.repeat(30));
      Object.values(panels).forEach((panel, idx) => {
        lines.push(`${idx + 1}. panel_${(idx + 1).toString().padStart(2, '0')}_${panel.id.slice(0, 6)}`);
        lines.push(`   Nodes: ${panel.nodeIds.length}, Thickness: ${panel.thickness}mm`);
        lines.push(`   Material: ${panel.material.type}`);
      });
      lines.push('');
    }

    lines.push('');
    lines.push('Generated with NodePrint');

    return lines.join('\n');
  };

  // Handle ZIP export (local, no SKELCAD dependency)
  const handleExportZIP = async () => {
    if (!hasConnectors) return;

    setIsExporting(true);
    setProgress(null);

    try {
      // Get BOM data if needed (local calculation)
      let bomData: string | undefined;
      if (includeBOM) {
        try {
          const bom = generateBOMLocal(nodes, edges, allProfiles);
          bomData = formatBOMAsCSV(bom);
        } catch (e) {
          console.warn('BOM generation failed:', e);
        }
      }

      // Prepare export config from connector config
      const exportConfig: LocalExportConfig = {
        coreConfig: connectorConfig.coreConfig,
        tolerance: connectorConfig.tolerance,
        wallThickness: connectorConfig.wallThickness,
        insertionDepth: connectorConfig.insertionDepth,
        gripLength: connectorConfig.gripLength,
      };

      // Export connectors with progress (local CSG)
      const blob = await exportWithProgressLocal(
        nodes,
        edges,
        allProfiles,
        exportConfig,
        setProgress,
        {
          quality,
          includeBOM,
          bomData,
          includeInstructions,
          instructions: includeInstructions ? generateInstructions() : undefined,
        }
      );

      const filename = `${projectName.replace(/\s+/g, '_').toLowerCase()}_${Date.now()}.zip`;
      downloadBlob(blob, filename);
    } catch (error) {
      console.error('Export failed:', error);
    } finally {
      setIsExporting(false);
      setProgress(null);
    }
  };

  // Handle project export (NPrint or JSON)
  const handleExportProject = async () => {
    setIsExportingProject(true);
    try {
      if (projectFormat === 'nprint') {
        await downloadNPrintFile();
      } else {
        downloadProjectFile();
      }
    } catch (error) {
      console.error('Project export failed:', error);
    } finally {
      setIsExportingProject(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Project Export Section */}
      <div className="pb-4 border-b border-slate-700">
        <label className="label">
          {language === 'ru' ? 'Экспорт проекта' : 'Project Export'}
        </label>
        <div className="space-y-3">
          {/* Format Selection */}
          <div className="grid grid-cols-2 gap-1">
            <button
              onClick={() => setProjectFormat('nprint')}
              className={`
                py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5
                ${
                  projectFormat === 'nprint'
                    ? 'bg-primary-600 text-white'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                }
              `}
            >
              <FileArchive size={12} />
              .nprint
            </button>
            <button
              onClick={() => setProjectFormat('json')}
              className={`
                py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5
                ${
                  projectFormat === 'json'
                    ? 'bg-primary-600 text-white'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                }
              `}
            >
              <FileDown size={12} />
              .json
            </button>
          </div>

          {/* Format description */}
          <p className="text-[10px] text-slate-500">
            {projectFormat === 'nprint'
              ? language === 'ru'
                ? 'Модульный формат с раздельным хранением скелета и расширений'
                : 'Modular format with separate skeleton and extension layers'
              : language === 'ru'
                ? 'Простой JSON для обратной совместимости'
                : 'Simple JSON for backward compatibility'}
          </p>

          {/* Export button */}
          <button
            onClick={handleExportProject}
            disabled={isExportingProject || Object.keys(nodes).length === 0}
            className="btn btn-secondary w-full flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isExportingProject ? (
              <Loader2 size={14} className="animate-spin" />
            ) : projectFormat === 'nprint' ? (
              <FileArchive size={14} />
            ) : (
              <FileDown size={14} />
            )}
            {language === 'ru' ? 'Сохранить проект' : 'Save Project'}
          </button>
        </div>
      </div>

      {/* Quality Settings */}
      <div>
        <label className="label">{T.export.quality}</label>
        <div className="grid grid-cols-2 gap-1">
          {qualityOptions.map((opt) => (
            <button
              key={opt.id}
              onClick={() => setQuality(opt.id)}
              className={`
                py-2 text-xs font-bold rounded-lg transition-all
                ${
                  quality === opt.id
                    ? 'bg-primary-600 text-white'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                }
              `}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Options */}
      <div className="space-y-2">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={includeBOM}
            onChange={(e) => setIncludeBOM(e.target.checked)}
            className="w-4 h-4 rounded bg-slate-700 border-slate-600 text-primary-600 focus:ring-primary-500"
          />
          <span className="text-xs text-slate-300">{T.export.includeBOM}</span>
        </label>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={includePanels}
            onChange={(e) => setIncludePanels(e.target.checked)}
            disabled={!hasPanels}
            className="w-4 h-4 rounded bg-slate-700 border-slate-600 text-primary-600 focus:ring-primary-500 disabled:opacity-50"
          />
          <span className={`text-xs ${hasPanels ? 'text-slate-300' : 'text-slate-500'}`}>
            Include panels ({panelIds.length})
          </span>
        </label>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={includeInstructions}
            onChange={(e) => setIncludeInstructions(e.target.checked)}
            className="w-4 h-4 rounded bg-slate-700 border-slate-600 text-primary-600 focus:ring-primary-500"
          />
          <span className="text-xs text-slate-300">Include assembly instructions</span>
        </label>
      </div>

      {/* Progress */}
      {progress && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">{progress.message}</span>
            <span className="text-slate-500">
              {progress.current}/{progress.total}
            </span>
          </div>
          <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary-500 transition-all duration-300"
              style={{
                width: `${(progress.current / progress.total) * 100}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Export Button */}
      <button
        onClick={handleExportZIP}
        disabled={!hasConnectors || isExporting}
        className="btn btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-50"
      >
        {isExporting ? (
          <Loader2 size={14} className="animate-spin" />
        ) : (
          <Package size={14} />
        )}
        {T.export.exportZIP} ({connectorIds.length})
      </button>

      {/* Status */}
      {!hasConnectors && (
        <div className="text-xs text-slate-500 text-center py-2">
          Generate connectors first to export
        </div>
      )}

      {hasConnectors && !isExporting && (
        <div className="text-xs text-green-500 flex items-center justify-center gap-2">
          <FileCheck size={12} />
          {connectorIds.length} connector(s) ready for export
        </div>
      )}
    </div>
  );
}

/**
 * Export Mode Dialog
 *
 * Dialog for exporting connectors on labeled platforms.
 * Each connector is exported as a separate STL file with a numbered platform.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  X,
  FileText,
  Download,
  Loader2,
  CheckCircle,
} from 'lucide-react';
import { useProjectStore } from '../../stores/projectStore';
import { useUIStore } from '../../stores/uiStore';
import {
  exportLabeledPlatforms,
  generateAssemblyPDF,
  getLabeledPlatformsInfo,
  downloadBlobLocal,
} from '../../services';

// ============================================
// Types
// ============================================

interface ExportModeDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

type ExportStage = 'idle' | 'generating' | 'success' | 'error';

// ============================================
// Component
// ============================================

export function ExportModeDialog({ isOpen, onClose }: ExportModeDialogProps) {
  const language = useUIStore((s) => s.language);
  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const profiles = useProjectStore((s) => s.profiles);
  const connectorConfig = useProjectStore((s) => s.connectorConfig);
  const projectName = useProjectStore((s) => s.name);

  const [includePDF, setIncludePDF] = useState(true);
  const [stage, setStage] = useState<ExportStage>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Platform options
  const [platformPadding, setPlatformPadding] = useState(3);
  const [platformHeight] = useState(0.6);
  const [gridSpacing, setGridSpacing] = useState(5);

  // Translations (fallback to English for unsupported languages)
  const t = language === 'ru' ? translations.ru : translations.en;

  // ESC key handler
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape' && stage !== 'generating') {
      onClose();
    }
  }, [onClose, stage]);

  useEffect(() => {
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, handleKeyDown]);

  // Export config
  const exportConfig = {
    coreConfig: connectorConfig.coreConfig,
    tolerance: connectorConfig.tolerance,
    wallThickness: connectorConfig.wallThickness > 0 ? connectorConfig.wallThickness : undefined,
    insertionDepth: connectorConfig.insertionDepth > 0 ? connectorConfig.insertionDepth : undefined,
    gripLength: connectorConfig.gripLength > 0 ? connectorConfig.gripLength : undefined,
  };

  // Get info for preview (with error handling)
  let labeledInfo = { gridSize: { columns: 0, rows: 0 }, connectorCount: 0 };
  try {
    labeledInfo = getLabeledPlatformsInfo(nodes, edges, {
      platformPadding,
      gridSpacing,
    });
  } catch (e) {
    console.error('getLabeledPlatformsInfo error:', e);
  }

  // Handle export
  const handleExport = async () => {
    setStage('generating');
    setErrorMessage(null);

    try {
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();

      // Generate separate STL files for each connector
      const result = await exportLabeledPlatforms(nodes, edges, profiles, exportConfig, {
        platformPadding,
        platformHeight,
        gridSpacing,
        gridColumns: 0,
        exportMode: 'separate', // Always separate files
      });

      if (result instanceof Map) {
        const folder = zip.folder('connectors');
        for (const [filename, blob] of result) {
          folder?.file(filename, blob);
        }
      } else {
        // Fallback if single blob returned
        zip.file('connectors_labeled.stl', result);
      }

      // Generate PDF if requested
      if (includePDF) {
        const pdfBlob = await generateAssemblyPDF(nodes, edges, profiles, {
          projectName,
          exportMode: 'labeledPlatforms',
          language,
        });
        zip.file('assembly_guide.pdf', pdfBlob);
      }

      // Add README
      zip.file('README.txt', generateReadme(includePDF, language));

      // Download ZIP
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const filename = `${projectName.replace(/\s+/g, '_').toLowerCase()}_connectors_${Date.now()}.zip`;
      downloadBlobLocal(zipBlob, filename);

      setStage('success');
      setTimeout(() => {
        setStage('idle');
        onClose();
      }, 1500);
    } catch (error) {
      console.error('Export failed:', error);
      setErrorMessage(error instanceof Error ? error.message : 'Export failed');
      setStage('error');
    }
  };

  if (!isOpen) return null;

  // Handle backdrop click
  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget && stage !== 'generating') {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm pointer-events-auto"
      onClick={handleBackdropClick}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 className="text-lg font-bold text-slate-800">{t.title}</h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X size={20} className="text-slate-500" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* Description */}
          <p className="text-sm text-slate-600">{t.description}</p>

          {/* Platform options */}
          <div className="space-y-3 p-4 bg-slate-50 rounded-xl">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-600 uppercase">
                  {t.platformPadding}
                </label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={platformPadding}
                  onChange={(e) => setPlatformPadding(Number(e.target.value))}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 uppercase">
                  {t.gridSpacing}
                </label>
                <input
                  type="number"
                  min="2"
                  max="20"
                  value={gridSpacing}
                  onChange={(e) => setGridSpacing(Number(e.target.value))}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
          </div>

          {/* PDF option */}
          <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-xl">
            <input
              type="checkbox"
              id="includePDF"
              checked={includePDF}
              onChange={(e) => setIncludePDF(e.target.checked)}
              className="w-5 h-5 rounded"
            />
            <label htmlFor="includePDF" className="flex items-center gap-2 cursor-pointer">
              <FileText size={20} className="text-slate-500" />
              <div>
                <div className="font-medium text-slate-700">{t.includePDF}</div>
                <div className="text-xs text-slate-500">{t.pdfDesc}</div>
              </div>
            </label>
          </div>

          {/* Error message */}
          {errorMessage && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
              {errorMessage}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-50 border-t border-slate-200">
          <div className="text-sm text-slate-500">
            {labeledInfo.connectorCount} {t.connectors}
          </div>

          <button
            onClick={handleExport}
            disabled={stage === 'generating' || labeledInfo.connectorCount === 0}
            className={`
              flex items-center gap-2 px-6 py-3 rounded-xl font-bold transition-all
              ${stage === 'success'
                ? 'bg-green-500 text-white'
                : 'bg-blue-600 text-white hover:bg-blue-700'
              }
              disabled:opacity-50 disabled:cursor-not-allowed
            `}
          >
            {stage === 'generating' && <Loader2 size={18} className="animate-spin" />}
            {stage === 'success' && <CheckCircle size={18} />}
            {stage === 'idle' && <Download size={18} />}
            {stage === 'error' && <Download size={18} />}

            {stage === 'generating' ? t.generating : stage === 'success' ? t.done : t.export}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================
// Helpers
// ============================================

function generateReadme(hasPDF: boolean, language: string): string {
  const isRu = language === 'ru';
  const lines: string[] = [];

  lines.push('NodePrint Export');
  lines.push('='.repeat(40));
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push('');

  lines.push(isRu ? 'ФАЙЛЫ' : 'FILES');
  lines.push('-'.repeat(30));
  lines.push(isRu
    ? '/connectors/ - STL файлы коннекторов с номерами'
    : '/connectors/ - STL files of connectors with numbers');
  lines.push(isRu
    ? '  Каждый файл: connector_XX_Nway.stl'
    : '  Each file: connector_XX_Nway.stl');
  lines.push(isRu
    ? '  XX = номер, N = количество портов'
    : '  XX = number, N = port count');

  if (hasPDF) {
    lines.push(isRu
      ? '- assembly_guide.pdf: Инструкция по сборке'
      : '- assembly_guide.pdf: Assembly instructions');
  }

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

// ============================================
// Translations
// ============================================

const translations = {
  en: {
    title: 'Export Connectors',
    description: 'Each connector will be exported as a separate STL file on a platform with a cut-through number.',
    platformPadding: 'Platform padding (mm)',
    gridSpacing: 'Grid spacing (mm)',
    includePDF: 'Include PDF assembly guide',
    pdfDesc: 'Schema with numbered nodes and parts list',
    connectors: 'connectors',
    export: 'Export ZIP',
    generating: 'Generating...',
    done: 'Done!',
  },
  ru: {
    title: 'Экспорт коннекторов',
    description: 'Каждый коннектор будет экспортирован как отдельный STL файл на платформе с вырезанным номером.',
    platformPadding: 'Отступ платформы (мм)',
    gridSpacing: 'Расстояние в сетке (мм)',
    includePDF: 'Включить PDF инструкцию',
    pdfDesc: 'Схема с номерами узлов и список деталей',
    connectors: 'коннекторов',
    export: 'Экспорт ZIP',
    generating: 'Генерация...',
    done: 'Готово!',
  },
};

/**
 * StudioOverlay
 *
 * Export controls and actions overlay for Studio mode.
 * Provides STL export, BOM generation, and print functionality.
 */

import { useState } from 'react';
import { FileText, Printer, Package, Loader2, CheckCircle } from 'lucide-react';
import { useProjectStore, useUIStore } from '../../stores';
import * as THREE from 'three';

export function StudioOverlay() {
  const language = useUIStore((s) => s.language);
  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);

  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);

  // Calculate summary stats
  const nodeCount = Object.keys(nodes).length;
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

  const handleExportSTL = async () => {
    setIsExporting(true);
    setExportSuccess(null);

    try {
      // TODO: Implement actual STL export via Engine API
      await new Promise((resolve) => setTimeout(resolve, 1500));
      setExportSuccess(language === 'ru' ? 'STL файлы готовы!' : 'STL files ready!');
    } catch (error) {
      console.error('Export failed:', error);
    } finally {
      setIsExporting(false);
      setTimeout(() => setExportSuccess(null), 3000);
    }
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
      bomText += `${language === 'ru' ? 'Всего:' : 'Total:'} ${nodeCount}\n`;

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
    <div className="absolute inset-0 pointer-events-none">
      {/* Top center - Project summary */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 pointer-events-auto">
        <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-lg border border-slate-200 px-6 py-3">
          <div className="flex items-center gap-6">
            <div className="text-center">
              <div className="text-2xl font-black text-blue-600">{nodeCount}</div>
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

          <div className="flex items-center gap-2">
            {/* Export STL */}
            <button
              onClick={handleExportSTL}
              disabled={isExporting || nodeCount === 0}
              className="flex items-center gap-2 px-5 py-3 bg-blue-600 text-white rounded-xl text-sm font-black uppercase hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-blue-200"
            >
              {isExporting ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Package size={18} />
              )}
              {language === 'ru' ? 'Экспорт STL' : 'Export STL'}
            </button>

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
              disabled={nodeCount === 0}
              className="flex items-center gap-2 px-5 py-3 bg-slate-100 text-slate-700 rounded-xl text-sm font-black uppercase hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              <Printer size={18} />
              {language === 'ru' ? 'Печать' : 'Print'}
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
    </div>
  );
}

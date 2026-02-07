/**
 * StatsPanel
 *
 * Displays summary statistics: connector count, rod count, total length.
 */

import { Box, Minus, Ruler } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import type { StudioStats } from '../../services';

interface StatsPanelProps {
  stats: StudioStats;
}

export function StatsPanel({ stats }: StatsPanelProps) {
  const language = useUIStore((s) => s.language);

  // Format total length
  const formatLength = (mm: number) => {
    if (mm >= 1000) {
      return `${(mm / 1000).toFixed(2)} m`;
    }
    return `${mm} mm`;
  };

  return (
    <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-lg border border-slate-200 p-4 w-40">
      {/* Title */}
      <div className="text-xs font-bold text-slate-400 uppercase mb-3">
        {language === 'ru' ? 'Сводка' : 'Summary'}
      </div>

      {/* Stats */}
      <div className="space-y-4">
        {/* Connectors */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
            <Box size={18} className="text-blue-600" />
          </div>
          <div>
            <div className="text-2xl font-black text-blue-600">
              {stats.connectorCount}
            </div>
            <div className="text-[10px] font-bold text-slate-400 uppercase">
              {language === 'ru' ? 'Коннекторов' : 'Connectors'}
            </div>
          </div>
        </div>

        {/* Rods */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center">
            <Minus size={18} className="text-slate-600" />
          </div>
          <div>
            <div className="text-2xl font-black text-slate-700">
              {stats.rodCount}
            </div>
            <div className="text-[10px] font-bold text-slate-400 uppercase">
              {language === 'ru' ? 'Стержней' : 'Rods'}
            </div>
          </div>
        </div>

        {/* Total length */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center">
            <Ruler size={18} className="text-slate-500" />
          </div>
          <div>
            <div className="text-lg font-black text-slate-600">
              {formatLength(stats.totalLength)}
            </div>
            <div className="text-[10px] font-bold text-slate-400 uppercase">
              {language === 'ru' ? 'Длина' : 'Length'}
            </div>
          </div>
        </div>
      </div>

      {/* Divider */}
      <div className="my-4 border-t border-slate-200" />

      {/* Breakdown by valence */}
      <div className="text-[10px] font-bold text-slate-400 uppercase mb-2">
        {language === 'ru' ? 'По типу' : 'By type'}
      </div>
      <div className="space-y-1">
        {Object.entries(stats.connectorsByValence)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([valence, count]) => (
            <div key={valence} className="flex justify-between text-xs">
              <span className="text-slate-500">
                {valence}-{language === 'ru' ? 'луч' : 'way'}
              </span>
              <span className="font-bold text-slate-700">×{count}</span>
            </div>
          ))}
      </div>
    </div>
  );
}

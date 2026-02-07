/**
 * ArcPieceCarousel
 *
 * Horizontal carousel showing all arc pieces (fillets) with their info.
 * Similar to ConnectorCarousel but for arc/curved segments.
 */

import { useRef, useCallback } from 'react';
import { Spline } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';

interface ArcPieceInfo {
  arcId: string;
  index: number;
  radius: number;
  angle: number;
  printDiameter: number;
  arcCount?: number; // Number of arcs in this group (for multi-arc corners)
}

interface ArcPieceCarouselProps {
  arcs: ArcPieceInfo[];
  onArcClick: (arc: ArcPieceInfo) => void;
}

export function ArcPieceCarousel({ arcs, onArcClick }: ArcPieceCarouselProps) {
  const language = useUIStore((s) => s.language);

  const scrollRef = useRef<HTMLDivElement>(null);

  // Handle horizontal scroll with wheel
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (scrollRef.current) {
      e.preventDefault();
      scrollRef.current.scrollLeft += e.deltaY;
    }
  }, []);

  if (arcs.length === 0) {
    return null; // Don't show carousel if no arcs
  }

  return (
    <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-lg border border-slate-200 p-3">
      {/* Header */}
      <div className="flex items-center gap-2 mb-2 px-1">
        <Spline size={14} className="text-purple-600" />
        <span className="text-xs font-bold text-slate-500 uppercase">
          {language === 'ru' ? 'Дуги' : 'Arcs'}
        </span>
        <span className="text-xs text-slate-400">({arcs.length})</span>
      </div>

      {/* Scrollable carousel */}
      <div
        ref={scrollRef}
        onWheel={handleWheel}
        className="flex gap-2 overflow-x-auto scrollbar-hide pb-1"
        style={{ scrollBehavior: 'smooth' }}
      >
        {arcs.map((arc) => {
          return (
            <button
              key={arc.arcId}
              onClick={() => onArcClick(arc)}
              className={`
                flex-shrink-0 w-20 h-16 rounded-xl transition-all duration-200
                flex flex-col items-center justify-center gap-1
                bg-purple-50 text-purple-700 border border-purple-200
                hover:border-purple-400 hover:bg-purple-100
              `}
            >
              {/* Arc number + count badge */}
              <div className="flex items-center gap-1">
                <span className="text-lg font-black">
                  {arc.index}
                </span>
                {arc.arcCount && arc.arcCount > 1 && (
                  <span className="text-[9px] bg-purple-200 text-purple-700 px-1 rounded">
                    {arc.arcCount}x
                  </span>
                )}
              </div>
              {/* Radius and angle */}
              <div className="flex gap-1.5">
                <span className="text-[9px] font-bold text-purple-500">
                  R{Math.round(arc.radius)}
                </span>
                <span className="text-[9px] font-bold text-purple-400">
                  {arc.angle}°
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

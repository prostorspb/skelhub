/**
 * RodCarousel
 *
 * Vertical carousel showing rods (6 visible at a time).
 * Shows rod length, profile, and which connectors it connects.
 */

import { useRef, useCallback } from 'react';
import { Minus } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import type { RodInfo } from '../../services';

interface RodCarouselProps {
  rods: RodInfo[];
  onRodClick: (rod: RodInfo) => void;
}

const VISIBLE_COUNT = 5;
const ITEM_HEIGHT = 48; // px

export function RodCarousel({ rods, onRodClick }: RodCarouselProps) {
  const language = useUIStore((s) => s.language);
  const hoveredRod = useUIStore((s) => s.studioHoveredRod);
  const setHoveredRod = useUIStore((s) => s.setStudioHoveredRod);
  const focusedConnector = useUIStore((s) => s.studioFocusedConnector);

  const scrollRef = useRef<HTMLDivElement>(null);

  // Handle vertical scroll with wheel
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (scrollRef.current) {
      e.preventDefault();
      scrollRef.current.scrollTop += e.deltaY;
    }
  }, []);

  if (rods.length === 0) {
    return (
      <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-lg border border-slate-200 p-3 w-32">
        <div className="text-xs text-slate-400 text-center">
          {language === 'ru' ? 'Нет стержней' : 'No rods'}
        </div>
      </div>
    );
  }

  const maxHeight = VISIBLE_COUNT * ITEM_HEIGHT;

  return (
    <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-lg border border-slate-200 p-2 w-32">
      {/* Header */}
      <div className="flex items-center gap-1 mb-1 px-1">
        <Minus size={12} className="text-slate-600" />
        <span className="text-[10px] font-bold text-slate-500 uppercase">
          {language === 'ru' ? 'Стержни' : 'Rods'}
        </span>
        <span className="text-[10px] text-slate-400">({rods.length})</span>
      </div>

      {/* Scrollable list */}
      <div
        ref={scrollRef}
        onWheel={handleWheel}
        className="overflow-y-auto scrollbar-hide"
        style={{
          maxHeight: `${maxHeight}px`,
          scrollBehavior: 'smooth',
        }}
      >
        <div className="flex flex-col gap-1">
          {rods.map((rod) => {
            const isHovered = hoveredRod === rod.index;
            const isConnectedToFocused = focusedConnector !== null &&
              (rod.fromConnector === focusedConnector || rod.toConnector === focusedConnector);

            return (
              <button
                key={rod.edgeId}
                onClick={() => onRodClick(rod)}
                onMouseEnter={() => setHoveredRod(rod.index)}
                onMouseLeave={() => setHoveredRod(null)}
                className={`
                  w-full px-2 py-1.5 rounded-lg transition-all duration-200 text-left
                  ${isHovered
                    ? 'bg-slate-100 border border-slate-300'
                    : isConnectedToFocused
                      ? 'bg-blue-50 border border-blue-200'
                      : 'bg-slate-50 border border-transparent hover:border-slate-200'
                  }
                `}
                style={{ minHeight: `${ITEM_HEIGHT}px` }}
              >
                {/* Rod info */}
                <div className="flex items-center gap-1.5">
                  {/* Color indicator */}
                  <div
                    className="w-1.5 h-5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: rod.profileColor }}
                  />
                  <div className="min-w-0">
                    {/* Length */}
                    <div className="text-xs font-bold text-slate-700">
                      {rod.length} mm
                    </div>
                    {/* Connectors */}
                    <div className="text-[9px] text-slate-400">
                      {rod.fromConnector}→{rod.toConnector}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * ConnectorCarousel
 *
 * Horizontal carousel showing all connectors with their numbers.
 * Supports scroll wheel and click-to-focus functionality.
 */

import { useRef, useCallback } from 'react';
import { Box } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import type { ConnectorInfo } from '../../services';

interface ConnectorCarouselProps {
  connectors: ConnectorInfo[];
  onConnectorClick: (connector: ConnectorInfo) => void;
}

export function ConnectorCarousel({ connectors, onConnectorClick }: ConnectorCarouselProps) {
  const language = useUIStore((s) => s.language);
  const focusedConnector = useUIStore((s) => s.studioFocusedConnector);
  const hoveredConnector = useUIStore((s) => s.studioHoveredConnector);
  const setHoveredConnector = useUIStore((s) => s.setStudioHoveredConnector);

  const scrollRef = useRef<HTMLDivElement>(null);

  // Handle horizontal scroll with wheel
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (scrollRef.current) {
      e.preventDefault();
      scrollRef.current.scrollLeft += e.deltaY;
    }
  }, []);

  if (connectors.length === 0) {
    return (
      <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-lg border border-slate-200 p-4">
        <div className="text-sm text-slate-400 text-center">
          {language === 'ru' ? 'Нет коннекторов' : 'No connectors'}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-lg border border-slate-200 p-3">
      {/* Header */}
      <div className="flex items-center gap-2 mb-2 px-1">
        <Box size={14} className="text-blue-600" />
        <span className="text-xs font-bold text-slate-500 uppercase">
          {language === 'ru' ? 'Коннекторы' : 'Connectors'}
        </span>
        <span className="text-xs text-slate-400">({connectors.length})</span>
      </div>

      {/* Scrollable carousel */}
      <div
        ref={scrollRef}
        onWheel={handleWheel}
        className="flex gap-2 overflow-x-auto scrollbar-hide pb-1"
        style={{ scrollBehavior: 'smooth' }}
      >
        {connectors.map((connector) => {
          const isFocused = focusedConnector === connector.index;
          const isHovered = hoveredConnector === connector.index;

          return (
            <button
              key={connector.nodeId}
              onClick={() => onConnectorClick(connector)}
              onMouseEnter={() => setHoveredConnector(connector.index)}
              onMouseLeave={() => setHoveredConnector(null)}
              className={`
                flex-shrink-0 w-16 h-16 rounded-xl transition-all duration-200
                flex flex-col items-center justify-center gap-1
                ${isFocused
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-200 scale-105'
                  : isHovered
                    ? 'bg-blue-50 text-blue-600 border-2 border-blue-300'
                    : 'bg-slate-50 text-slate-700 border border-slate-200 hover:border-slate-300'
                }
              `}
            >
              {/* Number */}
              <span className={`text-lg font-black ${isFocused ? '' : ''}`}>
                {connector.index}
              </span>
              {/* Valence */}
              <span className={`text-[10px] font-bold uppercase ${isFocused ? 'text-blue-100' : 'text-slate-400'}`}>
                {connector.valence}-{language === 'ru' ? 'луч' : 'way'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

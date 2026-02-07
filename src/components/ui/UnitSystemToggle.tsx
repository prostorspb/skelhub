/**
 * UnitSystemToggle Component
 *
 * A toggle switch for switching between metric and imperial unit systems.
 * Used in Settings panel and optionally in StatusBar.
 */

import { Ruler } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import type { UnitSystem } from '../../utils/units';

interface UnitSystemToggleProps {
  /** Compact mode for status bar */
  compact?: boolean;
  /** Show label */
  showLabel?: boolean;
  /** Custom class name */
  className?: string;
}

export function UnitSystemToggle({
  compact = false,
  showLabel = true,
  className = '',
}: UnitSystemToggleProps) {
  const t = useUIStore((s) => s.t);
  const T = t();
  const unitSystem = useUIStore((s) => s.unitSystem);
  const setUnitSystem = useUIStore((s) => s.setUnitSystem);

  const handleChange = (system: UnitSystem) => {
    setUnitSystem(system);
  };

  if (compact) {
    // Compact version for status bar - just shows current unit with click to toggle
    return (
      <button
        onClick={() => handleChange(unitSystem === 'metric' ? 'imperial' : 'metric')}
        className={`
          flex items-center gap-1 px-2 py-1 rounded text-xs
          bg-slate-700/50 hover:bg-slate-600/50 text-slate-400 hover:text-slate-300
          transition-colors cursor-pointer
          ${className}
        `}
        title={`${T.units.switchTo} ${unitSystem === 'metric' ? T.units.imperial : T.units.metric}`}
      >
        <Ruler size={12} />
        <span className="font-mono font-bold">
          {unitSystem === 'metric' ? 'mm' : 'in'}
        </span>
      </button>
    );
  }

  // Full version for settings
  return (
    <div className={`space-y-2 ${className}`}>
      {showLabel && (
        <label className="text-xs font-bold text-slate-400 uppercase block">
          {T.units.system}
        </label>
      )}
      <div className="flex gap-1 bg-slate-800 p-1 rounded-lg">
        <button
          onClick={() => handleChange('metric')}
          className={`
            flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-bold
            transition-all duration-200
            ${unitSystem === 'metric'
              ? 'bg-primary-600 text-white shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700'
            }
          `}
        >
          <span>{T.units.metric}</span>
          <span className="text-[10px] font-mono opacity-70">(mm)</span>
        </button>
        <button
          onClick={() => handleChange('imperial')}
          className={`
            flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-bold
            transition-all duration-200
            ${unitSystem === 'imperial'
              ? 'bg-primary-600 text-white shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700'
            }
          `}
        >
          <span>{T.units.imperial}</span>
          <span className="text-[10px] font-mono opacity-70">(in)</span>
        </button>
      </div>
    </div>
  );
}

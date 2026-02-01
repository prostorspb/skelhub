/**
 * ReinforcementPanel
 *
 * Simple panel for edge reinforcement mode.
 * Shows current reinforcement settings and mode toggle.
 *
 * Uses context hooks for dependency injection.
 */

import { useEngineUI } from '../../context';

export interface ReinforcementPanelProps {
  /** Custom class name */
  className?: string;
  /** Labels (for i18n) */
  labels?: {
    title?: string;
    edgeReinforcement?: string;
    count?: string;
    diameterStart?: string;
    diameterEnd?: string;
    connectRings?: string;
    hint?: string;
  };
}

export function ReinforcementPanel({
  className = '',
  labels = {},
}: ReinforcementPanelProps) {
  const activeTool = useEngineUI((s) => s.activeTool);
  const setTool = useEngineUI((s) => s.setTool);
  const reinforceCount = useEngineUI((s) => s.reinforceCount);
  const reinforceDiameterStart = useEngineUI((s) => s.reinforceDiameterStart);
  const reinforceDiameterEnd = useEngineUI((s) => s.reinforceDiameterEnd);
  const reinforceConnectRings = useEngineUI((s) => s.reinforceConnectRings);

  const isActive = activeTool === 'reinforce';

  const handleToggle = () => {
    if (isActive) {
      setTool('select');
    } else {
      setTool('reinforce');
    }
  };

  const {
    title = 'Edge Reinforcement',
    edgeReinforcement = 'Reinforce Mode',
    count = 'Count',
    diameterStart = 'Start ⌀',
    diameterEnd = 'End ⌀',
    connectRings = 'Connect Rings',
    hint = 'Click an edge to reinforce it',
  } = labels;

  return (
    <div className={`flex flex-col gap-3 p-4 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">{title}</span>
        <button
          onClick={handleToggle}
          className={`
            px-3 py-1 rounded-lg text-xs font-medium transition-all
            ${isActive
              ? 'bg-green-500 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }
          `}
        >
          {edgeReinforcement}
        </button>
      </div>

      {/* Current Settings (read-only) */}
      {isActive && (
        <div className="flex flex-col gap-2 p-3 bg-gray-50 rounded-lg">
          <div className="text-xs text-gray-500">{hint}</div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex justify-between">
              <span className="text-gray-500">{count}:</span>
              <span className="font-medium">{reinforceCount}×</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">{connectRings}:</span>
              <span className="font-medium">{reinforceConnectRings ? 'On' : 'Off'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">{diameterStart}:</span>
              <span className="font-medium">{reinforceDiameterStart}mm</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">{diameterEnd}:</span>
              <span className="font-medium">{reinforceDiameterEnd}mm</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

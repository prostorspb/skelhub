/**
 * ConstraintContextMenu
 *
 * Context menu for applying constraints to selected elements.
 * Shows available constraints based on selection type.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Equal,
  GitBranch,
  Minus,
  Plus,
  Lock,
  FlipHorizontal,
  AlignVerticalJustifyCenter,
  X,
} from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import type { GeometricConstraintType } from '../../types/constraints';

interface ConstraintOption {
  type: GeometricConstraintType;
  label: string;
  labelRu: string;
  icon: typeof ArrowRight;
  shortcut?: string;
  availableFor: ('node' | 'edge' | 'multi-node' | 'multi-edge')[];
}

const CONSTRAINT_OPTIONS: ConstraintOption[] = [
  // Axis constraints (for edges)
  {
    type: 'ALONG_X',
    label: 'Horizontal (X)',
    labelRu: 'Горизонталь (X)',
    icon: ArrowRight,
    shortcut: 'H',
    availableFor: ['edge'],
  },
  {
    type: 'ALONG_Y',
    label: 'Vertical (Y)',
    labelRu: 'Вертикаль (Y)',
    icon: ArrowUp,
    shortcut: 'V',
    availableFor: ['edge'],
  },
  {
    type: 'ALONG_Z',
    label: 'Along Z',
    labelRu: 'Вдоль Z',
    icon: ArrowDown,
    availableFor: ['edge'],
  },
  // Relation constraints (for multi-edge)
  {
    type: 'EQUAL_LENGTH',
    label: 'Equal Length',
    labelRu: 'Равная длина',
    icon: Equal,
    shortcut: 'E',
    availableFor: ['multi-edge'],
  },
  {
    type: 'PARALLEL',
    label: 'Parallel',
    labelRu: 'Параллельно',
    icon: GitBranch,
    shortcut: 'P',
    availableFor: ['multi-edge'],
  },
  {
    type: 'PERPENDICULAR',
    label: 'Perpendicular',
    labelRu: 'Перпендикулярно',
    icon: Plus,
    availableFor: ['multi-edge'],
  },
  {
    type: 'COLLINEAR',
    label: 'Collinear',
    labelRu: 'На одной прямой',
    icon: Minus,
    availableFor: ['multi-edge'],
  },
  // Node constraints
  {
    type: 'FIX_POSITION',
    label: 'Fix Position',
    labelRu: 'Фиксировать',
    icon: Lock,
    availableFor: ['node', 'multi-node'],
  },
  {
    type: 'COINCIDENT',
    label: 'Coincident',
    labelRu: 'Совпадение',
    icon: AlignVerticalJustifyCenter,
    availableFor: ['multi-node'],
  },
  {
    type: 'MIDPOINT',
    label: 'Midpoint',
    labelRu: 'Середина',
    icon: AlignVerticalJustifyCenter,
    availableFor: ['node'], // node + edge context
  },
  {
    type: 'SYMMETRIC',
    label: 'Symmetric',
    labelRu: 'Симметрия',
    icon: FlipHorizontal,
    availableFor: ['multi-node', 'multi-edge'],
  },
];

interface ConstraintContextMenuProps {
  position: { x: number; y: number };
  onClose: () => void;
}

export function ConstraintContextMenu({ position, onClose }: ConstraintContextMenuProps) {
  const selection = useUIStore((s) => s.selection);
  const highlightedNodeIds = useUIStore((s) => s.highlightedNodeIds);
  const language = useUIStore((s) => s.language);
  const addConstraint = useProjectStore((s) => s.addConstraint);

  // Determine selection type
  const getSelectionType = useCallback((): 'node' | 'edge' | 'multi-node' | 'multi-edge' | null => {
    if (highlightedNodeIds.length > 1) {
      return 'multi-node';
    }
    if (selection?.type === 'node') {
      return 'node';
    }
    if (selection?.type === 'edge') {
      // Check if we have multiple edges selected (via highlightedNodes connected)
      if (highlightedNodeIds.length === 2) {
        return 'multi-edge';
      }
      return 'edge';
    }
    return null;
  }, [selection, highlightedNodeIds]);

  const selectionType = getSelectionType();

  // Filter available constraints based on selection
  const availableConstraints = CONSTRAINT_OPTIONS.filter((opt) =>
    selectionType ? opt.availableFor.includes(selectionType) : false
  );

  // Handle constraint application
  const handleApplyConstraint = useCallback(
    (constraintType: GeometricConstraintType) => {
      if (!selection) return;

      // Build entity IDs based on selection type
      let entityIds: string[] = [];

      if (selection.type === 'edge') {
        entityIds = [selection.id];
      } else if (selection.type === 'node') {
        entityIds = [selection.id];
      }

      // For multi-selection, add all highlighted nodes
      if (highlightedNodeIds.length > 1) {
        entityIds = highlightedNodeIds;
      }

      addConstraint(constraintType, entityIds, false);
      onClose();
    },
    [selection, highlightedNodeIds, addConstraint, onClose]
  );

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
      // Apply shortcut if matching
      const opt = availableConstraints.find(
        (o) => o.shortcut?.toLowerCase() === e.key.toLowerCase()
      );
      if (opt) {
        e.preventDefault();
        handleApplyConstraint(opt.type);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, availableConstraints, handleApplyConstraint]);

  // Close on click outside
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.constraint-context-menu')) {
        onClose();
      }
    };

    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClick);
    }, 100);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClick);
    };
  }, [onClose]);

  if (!selectionType) {
    return null;
  }

  return (
    <div
      className="constraint-context-menu fixed z-50"
      style={{
        left: Math.min(position.x, window.innerWidth - 220),
        top: Math.min(position.y, window.innerHeight - 400),
      }}
    >
      <div className="bg-white/98 backdrop-blur-xl rounded-xl shadow-2xl border border-slate-200 overflow-hidden min-w-[200px]">
        {/* Header */}
        <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
          <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
            {language === 'ru' ? 'ДОБАВИТЬ СВЯЗЬ' : 'ADD CONSTRAINT'}
          </span>
          <button
            onClick={onClose}
            className="p-1 hover:bg-slate-200 rounded transition-colors"
          >
            <X size={12} className="text-slate-400" />
          </button>
        </div>

        {/* Constraints List */}
        <div className="p-1 max-h-[300px] overflow-y-auto">
          {availableConstraints.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.type}
                onClick={() => handleApplyConstraint(opt.type)}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-blue-50 text-slate-700 hover:text-blue-600 transition-colors text-left"
              >
                <Icon size={14} className="flex-shrink-0" />
                <span className="text-xs font-medium flex-1">
                  {language === 'ru' ? opt.labelRu : opt.label}
                </span>
                {opt.shortcut && (
                  <span className="text-[9px] font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                    {opt.shortcut}
                  </span>
                )}
              </button>
            );
          })}

          {/* Hint to use Dimension tool for length */}
          {selection?.type === 'edge' && (
            <div className="px-3 py-1.5 text-[9px] text-slate-400 border-t border-slate-100 mt-1">
              {language === 'ru' ? 'Используйте D для размеров' : 'Use D for dimensions'}
            </div>
          )}
        </div>

        {/* Footer hint */}
        <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-100">
          <span className="text-[9px] text-slate-400">
            {language === 'ru'
              ? 'Нажмите букву для быстрого применения'
              : 'Press letter for quick apply'}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Hook to manage constraint context menu state
 */
export function useConstraintContextMenu() {
  const [menuState, setMenuState] = useState<{
    isOpen: boolean;
    position: { x: number; y: number };
  }>({
    isOpen: false,
    position: { x: 0, y: 0 },
  });

  const openMenu = useCallback((x: number, y: number) => {
    setMenuState({ isOpen: true, position: { x, y } });
  }, []);

  const closeMenu = useCallback(() => {
    setMenuState((s) => ({ ...s, isOpen: false }));
  }, []);

  return {
    isOpen: menuState.isOpen,
    position: menuState.position,
    openMenu,
    closeMenu,
  };
}

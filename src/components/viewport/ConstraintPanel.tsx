/**
 * ConstraintPanel
 *
 * Side panel showing all constraints in the project.
 * Features:
 * - List of constraints with type icons
 * - Status indicator (satisfied/violated/conflict)
 * - Delete actions
 * - DOF status
 */

import { useState, useMemo } from 'react';
import {
  X,
  ChevronDown,
  ChevronRight,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Equal,
  GitBranch,
  Plus,
  Minus,
  Lock,
  Ruler,
  FlipHorizontal,
  AlignVerticalJustifyCenter,
  Link2,
  Eye,
  EyeOff,
  CircleDot,
} from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import { useConstraintStore } from '../../stores/constraintStore';
import type { Constraint, ConstraintStatus, DimensionalConstraint } from '../../types/constraints';
import { ConstraintOrchestrator } from '../../services';

// Constraint type icons - all geometric types
const CONSTRAINT_ICONS: Partial<Record<string, typeof ArrowRight>> = {
  ALONG_X: ArrowRight,
  ALONG_Y: ArrowUp,
  ALONG_Z: ArrowDown,
  PARALLEL: GitBranch,
  PERPENDICULAR: Plus,
  EQUAL_LENGTH: Equal,
  COINCIDENT: AlignVerticalJustifyCenter,
  MIDPOINT: AlignVerticalJustifyCenter,
  COLLINEAR: Minus,
  ON_PLANE: AlignVerticalJustifyCenter,
  ON_EDGE: CircleDot,
  COPLANAR: AlignVerticalJustifyCenter,
  SYMMETRIC: FlipHorizontal,
  FIX_POSITION: Lock,
  FIX_DIRECTION: Lock,
  HORIZONTAL: ArrowRight,
  VERTICAL: ArrowUp,
  LENGTH: Ruler,
  ANGLE: GitBranch,
  DISTANCE: Ruler,
  DISTANCE_X: ArrowRight,
  DISTANCE_Y: ArrowUp,
  DISTANCE_Z: ArrowDown,
  RADIUS: CircleDot,
  DIHEDRAL_ANGLE: GitBranch,
};

// Constraint type labels
const CONSTRAINT_LABELS: Partial<Record<string, Record<string, string>>> = {
  ALONG_X: { en: 'Along X', ru: 'Вдоль X' },
  ALONG_Y: { en: 'Along Y', ru: 'Вдоль Y' },
  ALONG_Z: { en: 'Along Z', ru: 'Вдоль Z' },
  PARALLEL: { en: 'Parallel', ru: 'Параллельно' },
  PERPENDICULAR: { en: 'Perpendicular', ru: 'Перпендикулярно' },
  EQUAL_LENGTH: { en: 'Equal Length', ru: 'Равная длина' },
  COINCIDENT: { en: 'Coincident', ru: 'Совпадение' },
  MIDPOINT: { en: 'Midpoint', ru: 'Середина' },
  COLLINEAR: { en: 'Collinear', ru: 'На одной прямой' },
  ON_PLANE: { en: 'On Plane', ru: 'На плоскости' },
  ON_EDGE: { en: 'On Edge', ru: 'На ребре' },
  COPLANAR: { en: 'Coplanar', ru: 'В одной плоскости' },
  SYMMETRIC: { en: 'Symmetric', ru: 'Симметрия' },
  FIX_POSITION: { en: 'Fixed', ru: 'Фиксировано' },
  FIX_DIRECTION: { en: 'Fixed Direction', ru: 'Фикс. направление' },
  HORIZONTAL: { en: 'Horizontal', ru: 'Горизонталь' },
  VERTICAL: { en: 'Vertical', ru: 'Вертикаль' },
  LENGTH: { en: 'Length', ru: 'Длина' },
  ANGLE: { en: 'Angle', ru: 'Угол' },
  DISTANCE: { en: 'Distance', ru: 'Расстояние' },
  DISTANCE_X: { en: 'Distance X', ru: 'Расстояние по X' },
  DISTANCE_Y: { en: 'Distance Y', ru: 'Расстояние по Y' },
  DISTANCE_Z: { en: 'Distance Z', ru: 'Расстояние по Z' },
  RADIUS: { en: 'Radius', ru: 'Радиус' },
  DIHEDRAL_ANGLE: { en: 'Dihedral Angle', ru: 'Двугранный угол' },
};

// Status colors
const STATUS_COLORS: Record<ConstraintStatus, string> = {
  satisfied: 'text-green-600 bg-green-50',
  violated: 'text-red-600 bg-red-50',
  conflict: 'text-amber-600 bg-amber-50',
  redundant: 'text-slate-400 bg-slate-50',
};

const STATUS_ICONS: Record<ConstraintStatus, typeof CheckCircle2> = {
  satisfied: CheckCircle2,
  violated: AlertCircle,
  conflict: AlertTriangle,
  redundant: AlertCircle,
};

// Helper to check if constraint is dimensional
function isDimensionalConstraint(constraint: Constraint): constraint is DimensionalConstraint {
  return 'value' in constraint && typeof (constraint as DimensionalConstraint).value === 'number';
}

interface ConstraintPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ConstraintPanel({ isOpen, onClose }: ConstraintPanelProps) {
  const language = useUIStore((s) => s.language);
  const constraints = useProjectStore((s) => s.constraints);
  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const deleteConstraint = useProjectStore((s) => s.deleteConstraint);
  const setSelection = useUIStore((s) => s.setSelection);

  const showConstraints = useConstraintStore((s) => s.showConstraints);
  const toggleConstraintVisibility = useConstraintStore((s) => s.toggleConstraintVisibility);

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    geometric: true,
    dimensional: true,
  });

  // Group constraints by type
  const groupedConstraints = useMemo(() => {
    const geometric: Constraint[] = [];
    const dimensional: Constraint[] = [];

    for (const constraint of Object.values(constraints)) {
      if (isDimensionalConstraint(constraint)) {
        dimensional.push(constraint);
      } else {
        geometric.push(constraint);
      }
    }

    return { geometric, dimensional };
  }, [constraints]);

  // Calculate DOF using orchestrator
  const dof = useMemo(() => {
    const analysis = ConstraintOrchestrator.analyze({ nodes, edges, constraints });
    return analysis.dof;
  }, [nodes, edges, constraints]);

  const toggleGroup = (group: string) => {
    setExpandedGroups((s) => ({ ...s, [group]: !s[group] }));
  };

  const handleDelete = (constraintId: string) => {
    deleteConstraint(constraintId);
  };

  const handleSelectEntity = (constraint: Constraint) => {
    // Select the first entity of the constraint
    if (constraint.entityIds.length > 0) {
      const entityId = constraint.entityIds[0];
      // Check if it's a node or edge
      if (nodes[entityId]) {
        setSelection({ type: 'node', id: entityId });
      } else if (edges[entityId]) {
        setSelection({ type: 'edge', id: entityId });
      }
    }
  };

  if (!isOpen) return null;

  const constraintCount = Object.keys(constraints).length;

  return (
    <div className="fixed right-4 top-20 bottom-20 w-72 z-30 pointer-events-auto">
      <div className="h-full bg-white/98 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2">
            <Link2 size={16} className="text-blue-600" />
            <span className="text-sm font-black text-slate-800 uppercase tracking-wide">
              {language === 'ru' ? 'Связи' : 'Constraints'}
            </span>
            <span className="text-[10px] font-bold text-slate-400 bg-slate-200 px-1.5 py-0.5 rounded">
              {constraintCount}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={toggleConstraintVisibility}
              className={`p-1.5 rounded-lg transition-colors ${
                showConstraints ? 'bg-blue-100 text-blue-600' : 'text-slate-400 hover:bg-slate-100'
              }`}
              title={showConstraints ? 'Hide constraints' : 'Show constraints'}
            >
              {showConstraints ? <Eye size={14} /> : <EyeOff size={14} />}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 hover:bg-slate-200 rounded-lg transition-colors"
            >
              <X size={14} className="text-slate-400" />
            </button>
          </div>
        </div>

        {/* DOF Status */}
        <div className="px-4 py-2 bg-gradient-to-r from-slate-50 to-blue-50 border-b border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 uppercase">
              {language === 'ru' ? 'Степени свободы' : 'Degrees of Freedom'}
            </span>
            <span
              className={`text-sm font-black ${
                dof === 0
                  ? 'text-green-600'
                  : dof < 0
                  ? 'text-red-600'
                  : 'text-blue-600'
              }`}
            >
              {dof}
            </span>
          </div>
          <div className="text-[9px] text-slate-400 mt-0.5">
            {dof === 0
              ? (language === 'ru' ? 'Полностью определено' : 'Fully constrained')
              : dof < 0
              ? (language === 'ru' ? 'Переопределено' : 'Over-constrained')
              : (language === 'ru' ? 'Недоопределено' : 'Under-constrained')}
          </div>
        </div>

        {/* Constraints List */}
        <div className="flex-1 overflow-y-auto">
          {/* Geometric Constraints */}
          <div className="border-b border-slate-100">
            <button
              onClick={() => toggleGroup('geometric')}
              className="w-full px-4 py-2 flex items-center gap-2 hover:bg-slate-50 transition-colors"
            >
              {expandedGroups.geometric ? (
                <ChevronDown size={14} className="text-slate-400" />
              ) : (
                <ChevronRight size={14} className="text-slate-400" />
              )}
              <span className="text-xs font-bold text-slate-600">
                {language === 'ru' ? 'Геометрические' : 'Geometric'}
              </span>
              <span className="text-[10px] font-bold text-slate-400">
                ({groupedConstraints.geometric.length})
              </span>
            </button>

            {expandedGroups.geometric && (
              <div className="pb-2">
                {groupedConstraints.geometric.length === 0 ? (
                  <div className="px-4 py-2 text-xs text-slate-400 italic">
                    {language === 'ru' ? 'Нет связей' : 'No constraints'}
                  </div>
                ) : (
                  groupedConstraints.geometric.map((constraint) => (
                    <ConstraintRow
                      key={constraint.id}
                      constraint={constraint}
                      language={language}
                      onDelete={handleDelete}
                      onSelect={handleSelectEntity}
                    />
                  ))
                )}
              </div>
            )}
          </div>

          {/* Dimensional Constraints */}
          <div className="border-b border-slate-100">
            <button
              onClick={() => toggleGroup('dimensional')}
              className="w-full px-4 py-2 flex items-center gap-2 hover:bg-slate-50 transition-colors"
            >
              {expandedGroups.dimensional ? (
                <ChevronDown size={14} className="text-slate-400" />
              ) : (
                <ChevronRight size={14} className="text-slate-400" />
              )}
              <span className="text-xs font-bold text-slate-600">
                {language === 'ru' ? 'Размерные' : 'Dimensional'}
              </span>
              <span className="text-[10px] font-bold text-slate-400">
                ({groupedConstraints.dimensional.length})
              </span>
            </button>

            {expandedGroups.dimensional && (
              <div className="pb-2">
                {groupedConstraints.dimensional.length === 0 ? (
                  <div className="px-4 py-2 text-xs text-slate-400 italic">
                    {language === 'ru' ? 'Нет размеров' : 'No dimensions'}
                  </div>
                ) : (
                  groupedConstraints.dimensional.map((constraint) => (
                    <ConstraintRow
                      key={constraint.id}
                      constraint={constraint}
                      language={language}
                      onDelete={handleDelete}
                      onSelect={handleSelectEntity}
                    />
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 flex-shrink-0">
          <div className="text-[9px] text-slate-400">
            {language === 'ru'
              ? 'Нажмите C для добавления связи'
              : 'Press C to add constraint'}
          </div>
        </div>
      </div>
    </div>
  );
}

interface ConstraintRowProps {
  constraint: Constraint;
  language: string;
  onDelete: (id: string) => void;
  onSelect: (constraint: Constraint) => void;
}

function ConstraintRow({
  constraint,
  language,
  onDelete,
  onSelect,
}: ConstraintRowProps) {
  const Icon = CONSTRAINT_ICONS[constraint.type] || Link2;
  const label = CONSTRAINT_LABELS[constraint.type] || {
    en: constraint.type,
    ru: constraint.type,
  };
  const status = constraint.status || 'satisfied';
  const StatusIcon = STATUS_ICONS[status];
  const statusColor = STATUS_COLORS[status];

  const hasDimensionalValue = isDimensionalConstraint(constraint);

  return (
    <div
      className="mx-2 mb-1 px-2 py-1.5 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer group"
      onClick={() => onSelect(constraint)}
    >
      <div className="flex items-center gap-2">
        {/* Icon */}
        <div className={`p-1 rounded ${statusColor}`}>
          <Icon size={12} />
        </div>

        {/* Label & Value */}
        <div className="flex-1 min-w-0">
          <div className="text-xs font-medium text-slate-700 truncate">
            {label[language] || label.en}
          </div>
          {hasDimensionalValue && (
            <div className="text-[10px] text-slate-500">
              {(constraint as DimensionalConstraint).value}
              {constraint.type === 'ANGLE' || constraint.type === 'DIHEDRAL_ANGLE' ? '°' : 'mm'}
            </div>
          )}
        </div>

        {/* Status */}
        <StatusIcon size={12} className={statusColor.split(' ')[0]} />

        {/* Actions */}
        <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(constraint.id);
            }}
            className="p-1 hover:bg-red-100 rounded transition-colors"
            title={language === 'ru' ? 'Удалить' : 'Delete'}
          >
            <Trash2 size={10} className="text-red-500" />
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Hook to manage constraint panel state
 */
export function useConstraintPanel() {
  const [isOpen, setIsOpen] = useState(false);

  return {
    isOpen,
    open: () => setIsOpen(true),
    close: () => setIsOpen(false),
    toggle: () => setIsOpen((s) => !s),
  };
}

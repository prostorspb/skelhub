/**
 * ConstraintTool
 *
 * UI for applying geometric constraints to selected edges and nodes.
 * Shows constraint palette when constraint tool is active.
 *
 * Features:
 * - Draggable panel (independent of 3D scene rotation)
 * - Renders via portal outside Canvas
 */

import { useCallback, useState, useMemo, useRef, useEffect } from 'react';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import type { GeometricConstraintType } from '../../types';
import { useTranslation } from '../../hooks/useTranslation';

// Available constraint types for each selection type
const EDGE_CONSTRAINTS: GeometricConstraintType[] = [
  'ALONG_X',
  'ALONG_Y',
  'ALONG_Z',
  'HORIZONTAL',
  'VERTICAL',
  'PARALLEL',
  'PERPENDICULAR',
  'COLLINEAR',
  'EQUAL_LENGTH',
];

const NODE_CONSTRAINTS: GeometricConstraintType[] = [
  'FIX_POSITION',
  'COINCIDENT',
  'MIDPOINT',
  'ON_EDGE',
];

// Constraint icons (matching CONSTRAINT_VISUALS from types/constraints.ts)
const CONSTRAINT_ICONS: Record<GeometricConstraintType, string> = {
  ALONG_X: '→',
  ALONG_Y: '↗',
  ALONG_Z: '↑',
  HORIZONTAL: '═',
  VERTICAL: '║',
  COINCIDENT: '◎',
  MIDPOINT: '┼',
  ON_EDGE: '•',
  PARALLEL: '∥',
  PERPENDICULAR: '⊥',
  COLLINEAR: '—',
  EQUAL_LENGTH: '=',
  ON_PLANE: '◫',
  COPLANAR: '▱',
  SYMMETRIC: '⟷',
  FIX_POSITION: '🔒',
  FIX_DIRECTION: '📌',
};

// Constraint colors
const CONSTRAINT_COLORS: Record<GeometricConstraintType, string> = {
  ALONG_X: '#ef4444',
  ALONG_Y: '#22c55e',
  ALONG_Z: '#3b82f6',
  HORIZONTAL: '#ef4444',
  VERTICAL: '#3b82f6',
  COINCIDENT: '#8b5cf6',
  MIDPOINT: '#06b6d4',
  ON_EDGE: '#64748b',
  PARALLEL: '#f59e0b',
  PERPENDICULAR: '#06b6d4',
  COLLINEAR: '#84cc16',
  EQUAL_LENGTH: '#ec4899',
  ON_PLANE: '#64748b',
  COPLANAR: '#64748b',
  SYMMETRIC: '#a855f7',
  FIX_POSITION: '#dc2626',
  FIX_DIRECTION: '#dc2626',
};

// Calculate default position (right side, vertically centered)
function getDefaultPosition() {
  if (typeof window === 'undefined') return { x: 100, y: 100 };
  return {
    x: Math.max(100, window.innerWidth - 520),
    y: Math.max(100, window.innerHeight / 2 - 150)
  };
}

export function ConstraintTool() {
  const activeTool = useUIStore((s) => s.activeTool);
  const selection = useUIStore((s) => s.selection);
  const addConstraint = useProjectStore((s) => s.addConstraint);
  const T = useTranslation();

  // Debug: log when component renders (on every render to see state changes)
  console.log('[ConstraintTool] render - activeTool:', activeTool, 'should show:', activeTool === 'constraint');

  const [selectedConstraintType, setSelectedConstraintType] = useState<GeometricConstraintType | null>(null);

  // Draggable state - initialize lazily
  const [position, setPosition] = useState(() => getDefaultPosition());
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const panelRef = useRef<HTMLDivElement>(null);

  // ALL HOOKS MUST BE CALLED BEFORE ANY CONDITIONAL RETURNS (React Rules of Hooks)

  // Handle constraint application - memoized before early returns
  const handleApplyConstraint = useCallback(
    (type: GeometricConstraintType) => {
      if (!selection) return;

      const entityIds = [selection.id];
      addConstraint(type, entityIds, false);

      // Keep constraint selected for multiple applications
      setSelectedConstraintType(type);
    },
    [selection, addConstraint]
  );

  // Determine available constraints based on selection
  const availableConstraints = useMemo(() => {
    if (selection?.type === 'edge') return EDGE_CONSTRAINTS;
    if (selection?.type === 'node') return NODE_CONSTRAINTS;
    return [];
  }, [selection?.type]);

  // Helper to safely get constraint label
  const getConstraintLabel = useCallback((type: GeometricConstraintType): string => {
    if (!T?.constraints) return type;
    const constraintsObj = T.constraints as Record<string, string>;
    return constraintsObj[type] || type;
  }, [T]);

  // Drag handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    // Only drag from the header area
    if ((e.target as HTMLElement).closest('[data-drag-handle]')) {
      setIsDragging(true);
      dragStartRef.current = {
        x: e.clientX - position.x,
        y: e.clientY - position.y,
      };
      e.preventDefault();
    }
  }, [position]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging) return;

    const newX = e.clientX - dragStartRef.current.x;
    const newY = e.clientY - dragStartRef.current.y;

    // Constrain to viewport
    const panelWidth = panelRef.current?.offsetWidth || 200;
    const panelHeight = panelRef.current?.offsetHeight || 300;

    setPosition({
      x: Math.max(0, Math.min(window.innerWidth - panelWidth, newX)),
      y: Math.max(0, Math.min(window.innerHeight - panelHeight, newY)),
    });
  }, [isDragging]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  // Add/remove global mouse listeners for dragging
  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp]);

  // Reset position when window resizes
  useEffect(() => {
    const handleResize = () => {
      setPosition((prev) => ({
        x: Math.min(prev.x, window.innerWidth - 220),
        y: Math.min(prev.y, window.innerHeight - 300),
      }));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Only show when constraint tool is active
  if (activeTool !== 'constraint') {
    return null;
  }

  console.log('[ConstraintTool] RENDERING! position:', position, 'T:', !!T, 'T.constraints:', !!T?.constraints);

  // Safety check for translations
  if (!T || !T.constraints) {
    console.error('ConstraintTool: translations not available');
    return null;
  }

  // Render directly (component is outside Canvas)
  return (
    <div
      ref={panelRef}
      onMouseDown={handleMouseDown}
      style={{
        position: 'fixed',
        left: Math.max(20, position.x),
        top: Math.max(100, position.y),
        zIndex: 99999,
        userSelect: isDragging ? 'none' : 'auto',
        border: '3px solid red', // DEBUG
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          background: 'rgba(255, 255, 255, 0.98)',
          backdropFilter: 'blur(12px)',
          padding: '12px',
          borderRadius: '12px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
          border: '2px solid #e2e8f0',
          minWidth: '200px',
        }}
      >
        {/* Draggable Header */}
        <div
          data-drag-handle
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            cursor: 'grab',
            marginBottom: '4px',
            padding: '2px 0',
          }}
        >
          <div
            style={{
              fontSize: '11px',
              fontWeight: 700,
              color: '#64748b',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}
          >
            {selection?.type === 'edge' && T.constraints.edgeConstraints}
            {selection?.type === 'node' && T.constraints.nodeConstraints}
            {!selection && T.constraints.selectElement}
          </div>
          {/* Drag indicator */}
          <div
            style={{
              display: 'flex',
              gap: '2px',
              opacity: 0.4,
            }}
          >
            <span style={{ fontSize: '10px', color: '#64748b' }}>⋮⋮</span>
          </div>
        </div>

        {/* Constraint buttons */}
        {availableConstraints.length > 0 ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '6px',
            }}
          >
            {availableConstraints.map((type) => {
              const isSelected = selectedConstraintType === type;
              const color = CONSTRAINT_COLORS[type];
              const icon = CONSTRAINT_ICONS[type];

              return (
                <button
                  key={type}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleApplyConstraint(type);
                  }}
                  title={getConstraintLabel(type)}
                  style={{
                    padding: '8px',
                    background: isSelected ? color : '#f8fafc',
                    border: `2px solid ${isSelected ? color : '#e2e8f0'}`,
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '18px',
                    fontWeight: 600,
                    color: isSelected ? '#fff' : color,
                    transition: 'all 0.15s',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: '44px',
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) {
                      e.currentTarget.style.background = '#f1f5f9';
                      e.currentTarget.style.borderColor = color;
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) {
                      e.currentTarget.style.background = '#f8fafc';
                      e.currentTarget.style.borderColor = '#e2e8f0';
                    }
                  }}
                >
                  {icon}
                </button>
              );
            })}
          </div>
        ) : (
          <div
            style={{
              padding: '12px',
              textAlign: 'center',
              fontSize: '12px',
              color: '#94a3b8',
            }}
          >
            {T.constraints.selectElementHint}
          </div>
        )}

        {/* Hint */}
        {selection && (
          <div
            style={{
              marginTop: '4px',
              padding: '6px',
              background: 'rgba(14, 165, 233, 0.1)',
              borderRadius: '6px',
              fontSize: '10px',
              color: '#0369a1',
              textAlign: 'center',
            }}
          >
            {T.constraints.clickToApply}
          </div>
        )}
      </div>
    </div>
  );
}

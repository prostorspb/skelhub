/**
 * QuickToolbar
 *
 * Contextual radial toolbar that appears at cursor position when pressing S.
 * Inspired by Onshape's S-key shortcut toolbar.
 * Provides quick access to common tools and settings.
 *
 * Also auto-shows when rectangle/polygon tool is active (pinned mode).
 * Supports dragging to reposition.
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import {
  MousePointer2,
  PenTool,
  Grid3X3,
  Magnet,
  RotateCcw,
  Square,
  Hexagon,
  Crosshair,
  CornerUpLeft,
  GripVertical,
  Spline,
  Trash2,
  Undo2,
  Redo2,
  Ruler,
  Link2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useUIStore, type ToolType, type DrawPlane } from '../../stores/uiStore';
import { useConstraintStore } from '../../stores/constraintStore';
import { useHistory } from '../../stores/projectStore';

// Tool configuration
const TOOLS: Array<{
  id: ToolType;
  icon: typeof MousePointer2;
  label: string;
  labelRu: string;
  shortcut: string;
}> = [
  { id: 'select', icon: MousePointer2, label: 'Select', labelRu: 'Выбор', shortcut: 'V' },
  { id: 'draw', icon: PenTool, label: 'Draw', labelRu: 'Рисовать', shortcut: 'L' },
  { id: 'rectangle', icon: Square, label: 'Rectangle', labelRu: 'Прямоуг.', shortcut: 'R' },
  { id: 'polygon', icon: Hexagon, label: 'Polygon', labelRu: 'Полигон', shortcut: 'P' },
  { id: 'fillet', icon: Spline, label: 'Fillet', labelRu: 'Закругл.', shortcut: 'Z' },
  { id: 'dimension', icon: Ruler, label: 'Dimension', labelRu: 'Размер', shortcut: 'D' },
  { id: 'constraint', icon: Link2, label: 'Constraint', labelRu: 'Связи', shortcut: 'C' },
  { id: 'delete', icon: Trash2, label: 'Delete', labelRu: 'Удалить', shortcut: 'Del' },
];

// Plane configuration
const PLANES: Array<{
  id: DrawPlane;
  label: string;
  color: string;
}> = [
  { id: 'XZ', label: 'XZ', color: '#22c55e' },
  { id: 'XY', label: 'XY', color: '#3b82f6' },
  { id: 'YZ', label: 'YZ', color: '#ef4444' },
];

export function QuickToolbar() {
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  const quickToolbarOpen = useUIStore((s) => s.quickToolbarOpen);
  const quickToolbarPosition = useUIStore((s) => s.quickToolbarPosition);
  const quickToolbarPinnedPosition = useUIStore((s) => s.quickToolbarPinnedPosition);
  const setQuickToolbarPinnedPosition = useUIStore((s) => s.setQuickToolbarPinnedPosition);
  const closeQuickToolbar = useUIStore((s) => s.closeQuickToolbar);

  const activeTool = useUIStore((s) => s.activeTool);
  const activeModule = useUIStore((s) => s.activeModule);
  const setTool = useUIStore((s) => s.setTool);
  const drawPlane = useUIStore((s) => s.drawPlane);
  const setDrawPlane = useUIStore((s) => s.setDrawPlane);
  const axisSnapEnabled = useUIStore((s) => s.axisSnapEnabled);
  const toggleAxisSnap = useUIStore((s) => s.toggleAxisSnap);
  const requestZoom = useUIStore((s) => s.requestZoom);
  const toggleGrid = useUIStore((s) => s.toggleGrid);
  const showGrid = useUIStore((s) => s.showGrid);
  const language = useUIStore((s) => s.language);
  const constructionMode = useUIStore((s) => s.constructionMode);
  const toggleConstructionMode = useUIStore((s) => s.toggleConstructionMode);
  const shapeFromCenter = useUIStore((s) => s.shapeFromCenter);
  const toggleShapeFromCenter = useUIStore((s) => s.toggleShapeFromCenter);

  // Constraint store
  const showConstraints = useConstraintStore((s) => s.showConstraints);
  const toggleConstraintVisibility = useConstraintStore((s) => s.toggleConstraintVisibility);
  const showDimensions = useConstraintStore((s) => s.showDimensions);
  const toggleDimensionVisibility = useConstraintStore((s) => s.toggleDimensionVisibility);
  const gridSnapEnabled = useConstraintStore((s) => s.gridSnapEnabled);
  const setGridSnapEnabled = useConstraintStore((s) => s.setGridSnapEnabled);

  // History for undo/redo
  const { undo, redo, canUndo, canRedo } = useHistory();

  // Always visible in Frame mode (pinned), or when explicitly opened via S-key
  const isPinnedMode = activeModule === 'frame';
  const isVisible = quickToolbarOpen || isPinnedMode;

  // Drag handlers
  const handleDragStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    const rect = toolbarRef.current?.getBoundingClientRect();
    if (rect) {
      setDragOffset({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    }
  }, []);

  const handleDragMove = useCallback((e: MouseEvent) => {
    if (!isDragging) return;
    const newX = Math.max(0, Math.min(e.clientX - dragOffset.x, window.innerWidth - 200));
    const newY = Math.max(0, Math.min(e.clientY - dragOffset.y, window.innerHeight - 300));
    setQuickToolbarPinnedPosition({ x: newX, y: newY });
  }, [isDragging, dragOffset, setQuickToolbarPinnedPosition]);

  const handleDragEnd = useCallback(() => {
    setIsDragging(false);
  }, []);

  // Add/remove drag listeners
  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleDragMove);
      document.addEventListener('mouseup', handleDragEnd);
      return () => {
        document.removeEventListener('mousemove', handleDragMove);
        document.removeEventListener('mouseup', handleDragEnd);
      };
    }
  }, [isDragging, handleDragMove, handleDragEnd]);

  // DEBUG: Native event listener to catch clicks on tool buttons
  useEffect(() => {
    const toolbar = toolbarRef.current;
    if (!toolbar) return;

    const handleNativeClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const button = target.closest('[data-tool-id]') as HTMLElement | null;
      if (button) {
        const toolId = button.getAttribute('data-tool-id');
        console.log('[QuickToolbar] NATIVE click detected on tool:', toolId);
      }
    };

    toolbar.addEventListener('click', handleNativeClick, true);
    return () => toolbar.removeEventListener('click', handleNativeClick, true);
  }, []);

  // Close on click outside (only when not in pinned mode)
  useEffect(() => {
    if (!quickToolbarOpen || isPinnedMode) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        closeQuickToolbar();
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeQuickToolbar();
      }
    };

    // Delay to prevent immediate close
    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
    }, 100);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [quickToolbarOpen, isPinnedMode, closeQuickToolbar]);

  if (!isVisible) {
    return null;
  }

  // Debug: Log when toolbar is visible
  console.log('[QuickToolbar] VISIBLE - activeModule:', activeModule, 'isPinnedMode:', isPinnedMode, 'activeTool:', activeTool);

  const handleToolClick = (toolId: ToolType) => {
    console.log('[QuickToolbar] handleToolClick:', toolId, 'current activeTool:', activeTool);
    setTool(toolId);
    console.log('[QuickToolbar] setTool called, new activeTool should be:', toolId);
    // Only close if not switching to a drawing tool
    const isDrawingToolSelected = toolId === 'draw' || toolId === 'rectangle' || toolId === 'polygon';
    if (!isPinnedMode && !isDrawingToolSelected) {
      closeQuickToolbar();
    }
  };

  const handlePlaneClick = (planeId: DrawPlane) => {
    setDrawPlane(planeId);
    // Don't close in pinned mode
    if (!isPinnedMode) {
      closeQuickToolbar();
    }
  };

  // Use pinned position in pinned mode, otherwise use quick toolbar position
  const position = isPinnedMode ? quickToolbarPinnedPosition : quickToolbarPosition;
  if (!position) return null;

  // Position the toolbar, keeping it within viewport
  const style: React.CSSProperties = {
    position: 'fixed',
    left: Math.min(position.x, window.innerWidth - 200),
    top: Math.min(position.y, window.innerHeight - 300),
    zIndex: 1000,
    cursor: isDragging ? 'grabbing' : undefined,
  };

  return (
    <div ref={toolbarRef} style={style} className="pointer-events-auto">
      <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden min-w-[180px]">
        {/* Header with drag handle */}
        <div
          className="px-3 py-2 bg-slate-50 border-b border-slate-100 flex items-center gap-2 select-none"
          onMouseDown={handleDragStart}
          style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
        >
          <GripVertical size={12} className="text-slate-400 flex-shrink-0" />
          <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider flex-1">
            {language === 'ru' ? 'БЫСТРЫЕ ДЕЙСТВИЯ' : 'QUICK ACTIONS'}
          </span>
          {isPinnedMode && (
            <span className="text-[8px] font-bold text-blue-500 bg-blue-50 px-1.5 py-0.5 rounded">
              {activeTool === 'draw' ? '✎' : activeTool === 'rectangle' ? '▢' : activeTool === 'polygon' ? '⬡' : activeTool === 'fillet' ? '⌒' : activeTool === 'select' ? '◇' : ''}
            </span>
          )}
        </div>

        {/* Tools Section */}
        <div className="p-2 border-b border-slate-100">
          <div className="text-[8px] font-bold text-slate-400 uppercase tracking-wider px-2 mb-1">
            {language === 'ru' ? 'Инструменты' : 'Tools'}
          </div>
          <div className="flex gap-1 flex-wrap">
            {TOOLS.map((tool) => {
              const Icon = tool.icon;
              const isActive = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  onClick={(e) => {
                    console.log('[QuickToolbar] button onClick fired for:', tool.id);
                    e.stopPropagation();
                    handleToolClick(tool.id);
                  }}
                  onPointerDown={(e) => {
                    // Using pointer events as they're more reliable
                    console.log('[QuickToolbar] button onPointerDown for:', tool.id, 'at', e.clientX, e.clientY);
                  }}
                  onPointerUp={() => {
                    console.log('[QuickToolbar] button onPointerUp for:', tool.id);
                  }}
                  data-testid={`tool-${tool.id}`}
                  data-tool-id={tool.id}
                  className={`p-2 rounded-lg transition-all flex flex-col items-center gap-1 min-w-[32px] ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'hover:bg-slate-100 text-slate-600'
                  }`}
                  style={{ pointerEvents: 'auto', position: 'relative' }}
                  title={`${language === 'ru' ? tool.labelRu : tool.label} (${tool.shortcut})`}
                >
                  <Icon size={16} style={{ pointerEvents: 'none' }} />
                  <span className="text-[8px] font-bold" style={{ pointerEvents: 'none' }}>{tool.shortcut}</span>
                </button>
              );
            })}
          </div>
          {/* Undo/Redo row */}
          <div className="flex gap-1 mt-2">
            <button
              onClick={() => canUndo && undo()}
              disabled={!canUndo}
              data-testid="btn-undo"
              className={`flex-1 p-2 rounded-lg transition-all flex items-center justify-center gap-1 ${
                canUndo
                  ? 'hover:bg-slate-100 text-slate-600'
                  : 'text-slate-300 cursor-not-allowed'
              }`}
              title={`${language === 'ru' ? 'Отменить' : 'Undo'} (Ctrl+Z)`}
            >
              <Undo2 size={14} />
              <span className="text-[9px] font-bold">
                {language === 'ru' ? 'Отменить' : 'Undo'}
              </span>
            </button>
            <button
              onClick={() => canRedo && redo()}
              disabled={!canRedo}
              data-testid="btn-redo"
              className={`flex-1 p-2 rounded-lg transition-all flex items-center justify-center gap-1 ${
                canRedo
                  ? 'hover:bg-slate-100 text-slate-600'
                  : 'text-slate-300 cursor-not-allowed'
              }`}
              title={`${language === 'ru' ? 'Вернуть' : 'Redo'} (Ctrl+Y)`}
            >
              <Redo2 size={14} />
              <span className="text-[9px] font-bold">
                {language === 'ru' ? 'Вернуть' : 'Redo'}
              </span>
            </button>
          </div>
        </div>

        {/* Plane Section */}
        <div className="p-2 border-b border-slate-100">
          <div className="text-[8px] font-bold text-slate-400 uppercase tracking-wider px-2 mb-1">
            {language === 'ru' ? 'Плоскость' : 'Plane'} (Tab)
          </div>
          <div className="flex gap-1">
            {PLANES.map((plane) => {
              const isActive = drawPlane === plane.id;
              return (
                <button
                  key={plane.id}
                  onClick={() => handlePlaneClick(plane.id)}
                  data-testid={`plane-${plane.id}`}
                  className={`flex-1 py-1.5 px-2 rounded-lg transition-all font-bold text-xs ${
                    isActive
                      ? 'text-white'
                      : 'bg-slate-50 hover:bg-slate-100'
                  }`}
                  style={{
                    backgroundColor: isActive ? plane.color : undefined,
                    color: isActive ? 'white' : plane.color,
                  }}
                >
                  {plane.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Settings Section */}
        <div className="p-2">
          <div className="text-[8px] font-bold text-slate-400 uppercase tracking-wider px-2 mb-1">
            {language === 'ru' ? 'Настройки' : 'Settings'}
          </div>
          <div className="flex flex-col gap-1">
            {/* Construction Mode Toggle */}
            <button
              onClick={() => {
                toggleConstructionMode();
                if (!isPinnedMode) closeQuickToolbar();
              }}
              className={`flex items-center gap-2 px-2 py-1.5 rounded-lg transition-all ${
                constructionMode
                  ? 'bg-orange-50 text-orange-600'
                  : 'hover:bg-slate-50 text-slate-500'
              }`}
            >
              <PenTool size={14} className={constructionMode ? 'opacity-50' : ''} />
              <span className="text-xs font-semibold">
                {language === 'ru' ? 'Осевые' : 'Construction'}
              </span>
              <span className={`ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded ${
                constructionMode ? 'bg-orange-200' : 'bg-slate-200'
              }`}>
                X
              </span>
            </button>

            {/* Shape From Center/Corner Toggle */}
            <button
              onClick={() => {
                toggleShapeFromCenter();
              }}
              className={`flex items-center gap-2 px-2 py-1.5 rounded-lg transition-all ${
                shapeFromCenter
                  ? 'bg-blue-50 text-blue-600'
                  : 'bg-cyan-50 text-cyan-600'
              }`}
            >
              {shapeFromCenter ? <Crosshair size={14} /> : <CornerUpLeft size={14} />}
              <span className="text-xs font-semibold">
                {shapeFromCenter
                  ? (language === 'ru' ? 'Из центра' : 'From Center')
                  : (language === 'ru' ? 'Из угла' : 'From Corner')
                }
              </span>
              <span className={`ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded ${
                shapeFromCenter ? 'bg-blue-200' : 'bg-cyan-200'
              }`}>
                {shapeFromCenter ? '⊕' : '⌜'}
              </span>
            </button>

            {/* Axis Snap Toggle */}
            <button
              onClick={() => {
                toggleAxisSnap();
                if (!isPinnedMode) closeQuickToolbar();
              }}
              className={`flex items-center gap-2 px-2 py-1.5 rounded-lg transition-all ${
                axisSnapEnabled
                  ? 'bg-purple-50 text-purple-600'
                  : 'hover:bg-slate-50 text-slate-500'
              }`}
            >
              <Magnet size={14} />
              <span className="text-xs font-semibold">
                {language === 'ru' ? 'Привязка к осям' : 'Axis Snap'}
              </span>
              <span className={`ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded ${
                axisSnapEnabled ? 'bg-purple-200' : 'bg-slate-200'
              }`}>
                {axisSnapEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            {/* Grid Toggle */}
            <button
              onClick={() => {
                toggleGrid();
                if (!isPinnedMode) closeQuickToolbar();
              }}
              className={`flex items-center gap-2 px-2 py-1.5 rounded-lg transition-all ${
                showGrid
                  ? 'bg-emerald-50 text-emerald-600'
                  : 'hover:bg-slate-50 text-slate-500'
              }`}
            >
              <Grid3X3 size={14} />
              <span className="text-xs font-semibold">
                {language === 'ru' ? 'Сетка' : 'Grid'}
              </span>
              <span className={`ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded ${
                showGrid ? 'bg-emerald-200' : 'bg-slate-200'
              }`}>
                {showGrid ? 'ON' : 'OFF'}
              </span>
            </button>

            {/* Constraint Visibility Toggle - NOTE: This is NOT the constraint tool, just visibility! */}
            <button
              onClick={() => {
                console.log('[QuickToolbar] Constraints VISIBILITY toggle clicked (not the tool!)');
                toggleConstraintVisibility();
              }}
              className={`flex items-center gap-2 px-2 py-1.5 rounded-lg transition-all ${
                showConstraints
                  ? 'bg-indigo-50 text-indigo-600'
                  : 'hover:bg-slate-50 text-slate-500'
              }`}
            >
              {showConstraints ? <Eye size={14} /> : <EyeOff size={14} />}
              <span className="text-xs font-semibold">
                {language === 'ru' ? 'Связи' : 'Constraints'}
              </span>
              <span className={`ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded ${
                showConstraints ? 'bg-indigo-200' : 'bg-slate-200'
              }`}>
                ⇧C
              </span>
            </button>

            {/* Dimension Visibility Toggle */}
            <button
              onClick={() => {
                toggleDimensionVisibility();
              }}
              className={`flex items-center gap-2 px-2 py-1.5 rounded-lg transition-all ${
                showDimensions
                  ? 'bg-amber-50 text-amber-600'
                  : 'hover:bg-slate-50 text-slate-500'
              }`}
            >
              <Ruler size={14} />
              <span className="text-xs font-semibold">
                {language === 'ru' ? 'Размеры' : 'Dimensions'}
              </span>
              <span className={`ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded ${
                showDimensions ? 'bg-amber-200' : 'bg-slate-200'
              }`}>
                ⇧D
              </span>
            </button>

            {/* Grid Snap Toggle */}
            <button
              onClick={() => {
                setGridSnapEnabled(!gridSnapEnabled);
              }}
              className={`flex items-center gap-2 px-2 py-1.5 rounded-lg transition-all ${
                gridSnapEnabled
                  ? 'bg-teal-50 text-teal-600'
                  : 'hover:bg-slate-50 text-slate-500'
              }`}
            >
              <Grid3X3 size={14} />
              <span className="text-xs font-semibold">
                {language === 'ru' ? 'Привязка к сетке' : 'Grid Snap'}
              </span>
              <span className={`ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded ${
                gridSnapEnabled ? 'bg-teal-200' : 'bg-slate-200'
              }`}>
                {gridSnapEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            {/* Reset View */}
            <button
              onClick={() => {
                requestZoom('reset');
                if (!isPinnedMode) closeQuickToolbar();
              }}
              className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 text-slate-500 transition-all"
            >
              <RotateCcw size={14} />
              <span className="text-xs font-semibold">
                {language === 'ru' ? 'Сбросить вид' : 'Reset View'}
              </span>
              <span className="ml-auto text-[9px] font-bold text-slate-400">H</span>
            </button>
          </div>
        </div>

        {/* Footer hint */}
        <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-100">
          <span className="text-[8px] text-slate-400">
            {isPinnedMode
              ? (language === 'ru' ? 'Перетащите заголовок для перемещения' : 'Drag header to move')
              : (language === 'ru' ? 'Нажмите S снова чтобы закрыть' : 'Press S again to close')
            }
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Status Bar
 *
 * Shows project stats, cursor coordinates, tool/plane info, and keyboard hints.
 * Enhanced for Frame mode with 3D sketch capabilities.
 */

import { useProjectStore } from '../../stores/projectStore';
import { useUIStore, type ToolType, type DrawPlane } from '../../stores/uiStore';
import { useProjectsStore } from '../../stores/projectsStore';
import { Circle, Clock } from 'lucide-react';

// Tool labels (en + ru, others fallback to en)
const TOOL_LABELS: Record<ToolType, Record<string, string>> = {
  select: { en: 'Select', ru: 'Выбор' },
  draw: { en: 'Draw', ru: 'Рисование' },
  delete: { en: 'Delete', ru: 'Удаление' },
  rectangle: { en: 'Rectangle', ru: 'Прямоугольник' },
  polygon: { en: 'Polygon', ru: 'Многоугольник' },
  fillet: { en: 'Fillet', ru: 'Закругление' },
  dimension: { en: 'Dimension', ru: 'Размер' },
  constraint: { en: 'Constraint', ru: 'Ограничение' },
  reinforce: { en: 'Reinforce', ru: 'Усиление' },
};

// Helper to get tool label with fallback
const getToolLabel = (tool: ToolType, lang: string) => TOOL_LABELS[tool][lang] || TOOL_LABELS[tool].en;

// Plane colors
const PLANE_COLORS: Record<DrawPlane, string> = {
  XZ: '#22c55e',
  XY: '#3b82f6',
  YZ: '#ef4444',
};

// Keyboard hints based on context (ru = Russian, others = English)
const getKeyboardHints = (tool: ToolType, hasSelection: boolean, lang: string): string => {
  const isRu = lang === 'ru';
  const hints: string[] = [];

  if (tool === 'draw') {
    hints.push(isRu ? 'Клик: создать узел' : 'Click: create node');
    hints.push(isRu ? 'Tab: сменить плоскость' : 'Tab: switch plane');
  } else if (tool === 'select' && hasSelection) {
    hints.push(isRu ? 'Del: удалить' : 'Del: delete');
    hints.push(isRu ? 'F: фокус' : 'F: focus');
    hints.push(isRu ? 'Ctrl+D: дублировать' : 'Ctrl+D: duplicate');
  } else {
    hints.push(isRu ? 'S: меню' : 'S: menu');
    hints.push(isRu ? 'V: выбор, L: рисовать, X: конструкция' : 'V: select, L: draw, X: construction');
  }

  return hints.join(' • ');
};

// Format time ago (ru = Russian, others = English)
const formatTimeAgo = (timestamp: number | null, lang: string): string => {
  const isRu = lang === 'ru';
  if (!timestamp) return isRu ? 'Нет бэкапа' : 'No backup';

  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);

  if (minutes < 1) {
    return isRu ? 'только что' : 'just now';
  } else if (minutes < 60) {
    return isRu ? `${minutes} мин назад` : `${minutes}m ago`;
  } else if (hours < 24) {
    return isRu ? `${hours} ч назад` : `${hours}h ago`;
  } else {
    const days = Math.floor(hours / 24);
    return isRu ? `${days} д назад` : `${days}d ago`;
  }
};

export function StatusBar() {
  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const connectors = useProjectStore((s) => s.connectors);
  const isGenerating = useProjectStore((s) => s.isGeneratingConnectors);
  const projectName = useProjectStore((s) => s.name);

  const gridSnap = useUIStore((s) => s.gridSnap);
  const activeTool = useUIStore((s) => s.activeTool);
  const drawPlane = useUIStore((s) => s.drawPlane);
  const axisSnapEnabled = useUIStore((s) => s.axisSnapEnabled);
  const cursor3DPosition = useUIStore((s) => s.cursor3DPosition);
  const selection = useUIStore((s) => s.selection);
  const activeModule = useUIStore((s) => s.activeModule);
  const language = useUIStore((s) => s.language);
  const constructionMode = useUIStore((s) => s.constructionMode);
  const constructionLines = useProjectStore((s) => s.constructionLines);
  const referencePoints = useProjectStore((s) => s.referencePoints);

  // Projects info
  const activeProjectId = useProjectsStore((s) => s.activeProjectId);
  const hasBackup = useProjectsStore((s) => s.hasBackup);
  const backupAt = useProjectsStore((s) => s.backupAt);

  const nodeCount = Object.keys(nodes).length;
  const edgeCount = Object.keys(edges).length;
  const connectorCount = Object.keys(connectors).length;
  const constructionLineCount = Object.keys(constructionLines).length;
  const referencePointCount = Object.keys(referencePoints).length;

  const isFrameMode = activeModule === 'frame';

  // Format coordinate for display
  const formatCoord = (value: number): string => {
    return value.toFixed(1);
  };

  return (
    <div className="absolute bottom-0 left-0 right-0 pointer-events-auto">
      <div className="flex items-center justify-between px-4 py-1.5 bg-slate-900/90 backdrop-blur border-t border-slate-800 text-[10px] text-slate-500">
        {/* Left: Project info + Cursor position & Tool info (Frame mode) */}
        {isFrameMode ? (
          <div className="flex items-center gap-4">
            {/* Project name and backup status */}
            {activeProjectId && (
              <div className="flex items-center gap-2 border-r border-slate-700 pr-3 mr-1">
                <span className="text-slate-300 font-medium truncate max-w-[120px]" title={projectName}>
                  {projectName}
                </span>
                <div className={`flex items-center gap-1 ${hasBackup ? 'text-green-500' : 'text-slate-600'}`}>
                  <Clock size={10} />
                  <span className="text-[9px]">{formatTimeAgo(backupAt, language)}</span>
                </div>
              </div>
            )}

            {/* Cursor coordinates */}
            <div className="flex items-center gap-1 font-mono">
              {cursor3DPosition ? (
                <>
                  <span className="text-red-400">X:{formatCoord(cursor3DPosition[0])}</span>
                  <span className="text-green-400">Y:{formatCoord(cursor3DPosition[1])}</span>
                  <span className="text-blue-400">Z:{formatCoord(cursor3DPosition[2])}</span>
                </>
              ) : (
                <span className="text-slate-600">---</span>
              )}
            </div>

            {/* Current plane */}
            <div className="flex items-center gap-1">
              <span className="text-slate-500">
                {language === 'ru' ? 'Плоскость:' : 'Plane:'}
              </span>
              <span
                className="font-bold px-1 rounded text-[9px]"
                style={{ color: PLANE_COLORS[drawPlane] }}
              >
                {drawPlane}
              </span>
            </div>

            {/* Axis snap indicator */}
            <span className={axisSnapEnabled ? 'text-purple-400' : 'text-slate-600'}>
              {language === 'ru' ? 'Привязка:' : 'Snap:'}{' '}
              <strong>{axisSnapEnabled ? 'ON' : 'OFF'}</strong>
            </span>

            {/* Construction mode indicator */}
            {constructionMode && (
              <span className="text-orange-400 font-semibold px-1.5 py-0.5 bg-orange-500/20 rounded">
                {language === 'ru' ? 'ОСЕВЫЕ' : 'CONSTRUCTION'}
              </span>
            )}
          </div>
        ) : (
          // Non-frame mode: show stats
          <div className="flex items-center gap-4">
            <span>
              <strong className="text-slate-300">{nodeCount}</strong> nodes
            </span>
            <span>
              <strong className="text-slate-300">{edgeCount}</strong> edges
            </span>
            {(constructionLineCount > 0 || referencePointCount > 0) && (
              <span className="text-orange-400">
                <strong>{constructionLineCount}</strong> constr.
                {referencePointCount > 0 && (
                  <> / <strong>{referencePointCount}</strong> ref</>
                )}
              </span>
            )}
            <span>
              <strong className="text-slate-300">{connectorCount}</strong> connectors
            </span>
          </div>
        )}

        {/* Center: Keyboard hints (Frame mode) or Status */}
        <div className="flex items-center gap-2">
          {isGenerating ? (
            <span className="text-primary-400 animate-pulse">
              {language === 'ru' ? 'Генерация коннекторов...' : 'Generating connectors...'}
            </span>
          ) : isFrameMode ? (
            <span className="text-slate-400 text-[9px]">
              {getKeyboardHints(activeTool, !!selection, language)}
            </span>
          ) : null}
        </div>

        {/* Right: Tool, Grid & Engine */}
        <div className="flex items-center gap-4">
          {isFrameMode && (
            <span>
              {language === 'ru' ? 'Инструмент:' : 'Tool:'}{' '}
              <strong className="text-slate-300">
                {getToolLabel(activeTool, language)}
              </strong>
            </span>
          )}
          <span>
            {language === 'ru' ? 'Сетка:' : 'Grid:'}{' '}
            <strong className="text-slate-300">{gridSnap}mm</strong>
          </span>
          <div className="flex items-center gap-1">
            <Circle size={8} className="fill-green-500 text-green-500" />
            <span className="text-green-500">Engine</span>
          </div>
        </div>
      </div>
    </div>
  );
}

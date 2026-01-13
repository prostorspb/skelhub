/**
 * Status Bar
 *
 * Shows project stats and Engine connection status.
 */

import { useProjectStore, useUIStore } from '../../stores';
import { Circle } from 'lucide-react';

export function StatusBar() {
  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const connectors = useProjectStore((s) => s.connectors);
  const isGenerating = useProjectStore((s) => s.isGeneratingConnectors);
  const gridSnap = useUIStore((s) => s.gridSnap);

  const nodeCount = Object.keys(nodes).length;
  const edgeCount = Object.keys(edges).length;
  const connectorCount = Object.keys(connectors).length;

  return (
    <div className="absolute bottom-0 left-0 right-0 pointer-events-auto">
      <div className="flex items-center justify-between px-4 py-1.5 bg-slate-900/90 backdrop-blur border-t border-slate-800 text-[10px] text-slate-500">
        {/* Left: Stats */}
        <div className="flex items-center gap-4">
          <span>
            <strong className="text-slate-300">{nodeCount}</strong> nodes
          </span>
          <span>
            <strong className="text-slate-300">{edgeCount}</strong> edges
          </span>
          <span>
            <strong className="text-slate-300">{connectorCount}</strong> connectors
          </span>
        </div>

        {/* Center: Status */}
        <div className="flex items-center gap-2">
          {isGenerating && (
            <span className="text-primary-400 animate-pulse">
              Generating connectors...
            </span>
          )}
        </div>

        {/* Right: Grid & Engine */}
        <div className="flex items-center gap-4">
          <span>
            Grid: <strong className="text-slate-300">{gridSnap}mm</strong>
          </span>
          <div className="flex items-center gap-1">
            <Circle size={8} className="fill-green-500 text-green-500" />
            <span className="text-green-500">Engine Connected</span>
          </div>
        </div>
      </div>
    </div>
  );
}

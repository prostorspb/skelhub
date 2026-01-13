/**
 * Sidebar
 *
 * Studio mode sidebar with Connectors, Panels, Rods, and Export panels.
 */

import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { ConnectorsPanel } from '../panels/ConnectorsPanel';
import { PanelsPanel } from '../panels/PanelsPanel';
import { RodsPanel } from '../panels/RodsPanel';
import { ExportPanel } from '../panels/ExportPanel';

interface CollapsibleSectionProps {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

function CollapsibleSection({
  title,
  defaultOpen = true,
  children,
}: CollapsibleSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-slate-700 last:border-b-0">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-800/50 transition-colors"
      >
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
          {title}
        </span>
        {isOpen ? (
          <ChevronUp size={14} className="text-slate-500" />
        ) : (
          <ChevronDown size={14} className="text-slate-500" />
        )}
      </button>
      {isOpen && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}

export function Sidebar() {
  return (
    <div className="absolute right-0 top-14 bottom-8 w-80 pointer-events-auto">
      <div className="h-full bg-slate-900/95 backdrop-blur border-l border-slate-800 overflow-y-auto">
        <CollapsibleSection title="Connectors" defaultOpen={true}>
          <ConnectorsPanel />
        </CollapsibleSection>

        <CollapsibleSection title="Panels" defaultOpen={false}>
          <PanelsPanel />
        </CollapsibleSection>

        <CollapsibleSection title="Materials" defaultOpen={false}>
          <RodsPanel />
        </CollapsibleSection>

        <CollapsibleSection title="Export" defaultOpen={false}>
          <ExportPanel />
        </CollapsibleSection>
      </div>
    </div>
  );
}

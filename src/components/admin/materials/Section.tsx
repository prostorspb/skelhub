/**
 * Section Component
 *
 * Collapsible section container for materials admin.
 */

import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export interface SectionProps {
  title: string;
  icon: React.ReactNode;
  count?: number;
  children: React.ReactNode;
  actions?: React.ReactNode;
  defaultExpanded?: boolean;
}

export function Section({ title, icon, count, children, actions, defaultExpanded = true }: SectionProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
      <div
        className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-3">
          <span className="text-slate-500">{icon}</span>
          <h3 className="font-medium text-slate-800">{title}</h3>
          {count !== undefined && (
            <span className="px-2 py-0.5 text-xs font-medium bg-slate-200 text-slate-600 rounded-full">
              {count}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {actions && <div onClick={(e) => e.stopPropagation()}>{actions}</div>}
          {expanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
        </div>
      </div>
      {expanded && <div className="p-4">{children}</div>}
    </div>
  );
}

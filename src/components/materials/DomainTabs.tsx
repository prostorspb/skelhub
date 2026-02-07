/**
 * Domain Tabs
 *
 * Horizontal tabs for filtering profiles by domain.
 */

import { Armchair, Bot, Building, Box, Palette } from 'lucide-react';
import { useMaterialsStore } from '../../stores/materialsStore';
import { useUIStore } from '../../stores/uiStore';

const domainIcons: Record<string, React.ReactNode> = {
  models: <Box size={16} />,
  furniture: <Armchair size={16} />,
  architecture: <Building size={16} />,
  robotics: <Bot size={16} />,
  art: <Palette size={16} />,
};

export function DomainTabs() {
  const t = useUIStore((s) => s.t);
  const T = t();

  const domains = useMaterialsStore((s) => s.domains);
  const filters = useMaterialsStore((s) => s.filters);
  const setFilters = useMaterialsStore((s) => s.setFilters);
  const getLocalizedName = useMaterialsStore((s) => s.getLocalizedName);

  const handleDomainClick = (domainCode: string | null) => {
    setFilters({ domain: domainCode || undefined });
  };

  return (
    <div className="flex gap-1 overflow-x-auto pb-1 -mb-1">
      {/* All domains */}
      <button
        onClick={() => handleDomainClick(null)}
        className={`
          flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors
          ${!filters.domain
            ? 'bg-slate-800 text-white'
            : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
          }
        `}
      >
        {T.materials?.allDomains || 'All'}
      </button>

      {/* Domain tabs */}
      {domains.map((domain) => (
        <button
          key={domain.id}
          onClick={() => handleDomainClick(domain.code)}
          className={`
            flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors
            ${filters.domain === domain.code
              ? 'bg-slate-800 text-white'
              : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
            }
          `}
        >
          {domainIcons[domain.code] || <Box size={16} />}
          <span>{getLocalizedName(domain)}</span>
        </button>
      ))}
    </div>
  );
}

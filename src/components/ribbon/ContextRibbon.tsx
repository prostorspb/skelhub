/**
 * ContextRibbon
 *
 * Horizontal template carousel that appears when an element is selected.
 * Shows relevant presets based on selection type.
 */

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';

interface Template {
  id: string;
  name: string;
  nameRu?: string;
  icon: string;
  config: Record<string, unknown>;
}

interface TemplatesData {
  connectors: Template[];
  materials: Template[];
  panels: Template[];
}

export function ContextRibbon() {
  const selection = useUIStore((s) => s.selection);
  const activeModule = useUIStore((s) => s.activeModule);
  const language = useUIStore((s) => s.language);

  const updateEdge = useProjectStore((s) => s.updateEdge);
  const updatePanel = useProjectStore((s) => s.updatePanel);
  const updateConnectorConfig = useProjectStore((s) => s.updateConnectorConfig);
  const profiles = useProjectStore((s) => s.profiles);

  const [templates, setTemplates] = useState<TemplatesData | null>(null);
  const [scrollPosition, setScrollPosition] = useState(0);

  // Load templates
  useEffect(() => {
    fetch('/templates.json')
      .then((res) => res.json())
      .then((data) => setTemplates(data))
      .catch((err) => console.error('Failed to load templates:', err));
  }, []);

  // Only show in builder mode
  if (activeModule !== 'builder') return null;

  // Don't show if nothing selected
  if (!selection) return null;

  // Get templates based on selection type
  const getRelevantTemplates = (): Template[] => {
    if (!templates) return [];

    if (selection.type === 'node') {
      return templates.connectors || [];
    }
    if (selection.type === 'edge') {
      return templates.materials || [];
    }
    if (selection.type === 'panel') {
      return templates.panels || [];
    }
    return [];
  };

  const relevantTemplates = getRelevantTemplates();

  if (relevantTemplates.length === 0) return null;

  const handleTemplateClick = (template: Template) => {
    if (selection.type === 'node') {
      // Apply connector template
      updateConnectorConfig(template.config as Parameters<typeof updateConnectorConfig>[0]);
    } else if (selection.type === 'edge') {
      // Apply material template - find matching profile from loaded profiles
      const config = template.config as {
        name: string;
        outer_diameter: number;
        shape: string;
        color: string;
        inner_diameter?: number;
        sides?: number;
      };

      // Find profile by name or matching properties
      const matchingProfile = Object.values(profiles).find(
        (p) =>
          p.name === config.name ||
          (p.outer_diameter === config.outer_diameter && p.shape === config.shape)
      );

      if (matchingProfile) {
        updateEdge(selection.id, { profileId: matchingProfile.id });
      } else {
        // WORKAROUND: REQ-XXX (Profile creation)
        // TODO: Add profile creation to Engine API
        // For now, use first available profile as fallback
        const profileList = Object.values(profiles);
        if (profileList.length > 0) {
          updateEdge(selection.id, { profileId: profileList[0].id });
        }
      }
    } else if (selection.type === 'panel') {
      // Apply panel template
      updatePanel(selection.id, template.config as Parameters<typeof updatePanel>[1]);
    }
  };

  const getTitle = () => {
    if (selection.type === 'node') {
      return language === 'ru' ? 'ШАБЛОНЫ КОННЕКТОРОВ' : 'CONNECTOR TEMPLATES';
    }
    if (selection.type === 'edge') {
      return language === 'ru' ? 'ШАБЛОНЫ МАТЕРИАЛОВ' : 'MATERIAL TEMPLATES';
    }
    if (selection.type === 'panel') {
      return language === 'ru' ? 'ШАБЛОНЫ ПАНЕЛЕЙ' : 'PANEL TEMPLATES';
    }
    return '';
  };

  const getTemplateName = (template: Template) => {
    return language === 'ru' && template.nameRu ? template.nameRu : template.name;
  };

  const scrollLeft = () => {
    setScrollPosition((prev) => Math.max(0, prev - 200));
  };

  const scrollRight = () => {
    setScrollPosition((prev) => prev + 200);
  };

  return (
    <div className="absolute top-20 left-4 right-4 z-15 pointer-events-none">
      <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-lg border border-slate-200 overflow-hidden pointer-events-auto">
        {/* Header */}
        <div className="px-4 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
          <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
            {getTitle()}
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={scrollLeft}
              className="p-1 hover:bg-slate-200 rounded-lg transition-colors text-slate-400"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              onClick={scrollRight}
              className="p-1 hover:bg-slate-200 rounded-lg transition-colors text-slate-400"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>

        {/* Templates */}
        <div className="p-2 overflow-hidden">
          <div
            className="flex gap-2 transition-transform duration-300"
            style={{ transform: `translateX(-${scrollPosition}px)` }}
          >
            {relevantTemplates.map((template) => (
              <button
                key={template.id}
                onClick={() => handleTemplateClick(template)}
                className="flex-shrink-0 w-24 p-3 bg-slate-50 hover:bg-blue-50 border border-slate-100 hover:border-blue-200 rounded-xl transition-all group"
              >
                <div className="w-full aspect-square bg-white rounded-lg border border-slate-200 flex items-center justify-center mb-2 text-2xl text-slate-400 group-hover:text-blue-500 transition-colors">
                  {template.icon}
                </div>
                <div className="text-[10px] font-bold text-slate-600 group-hover:text-blue-600 text-center truncate transition-colors">
                  {getTemplateName(template)}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

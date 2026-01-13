import React, { useEffect, useState } from 'react';
import { useStore } from '../store';
import { Template, TemplatesData } from '../types';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const ContextRibbon: React.FC = () => {
  const {
    selection,
    activeModule,
    updateConnectorConfig,
    updateMaterial,
    updatePanel,
    edges,
    panels,
    language
  } = useStore();

  const [templates, setTemplates] = useState<TemplatesData | null>(null);
  const [scrollPosition, setScrollPosition] = useState(0);

  // Load templates
  useEffect(() => {
    fetch('/templates.json')
      .then(res => res.json())
      .then(data => setTemplates(data))
      .catch(err => console.error('Failed to load templates:', err));
  }, []);

  // Don't show in studio mode
  if (activeModule === 'studio') return null;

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
      updateConnectorConfig(template.config);
    } else if (selection.type === 'edge') {
      // Apply material template to selected edge
      const edge = edges[selection.id];
      if (edge) {
        updateMaterial(edge.materialId, template.config);
      }
    } else if (selection.type === 'panel') {
      // Apply panel template
      updatePanel(selection.id, template.config);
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
    return language === 'ru' && (template as any).nameRu
      ? (template as any).nameRu
      : template.name;
  };

  const scrollLeft = () => {
    setScrollPosition(prev => Math.max(0, prev - 200));
  };

  const scrollRight = () => {
    setScrollPosition(prev => prev + 200);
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
};

export default ContextRibbon;

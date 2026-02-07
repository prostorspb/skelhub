/**
 * End Types List
 *
 * List of end types (caps, plugs, feet, etc.).
 */

import { useMaterialsStore } from '../../stores/materialsStore';
import { useUIStore } from '../../stores/uiStore';
import type { EndTypeCategory } from '../../types/materials';

interface EndTypesListProps {
  onSelect?: (endTypeId: string) => void;
  selectedId?: string;
}

export function EndTypesList({ onSelect, selectedId }: EndTypesListProps) {
  const t = useUIStore((s) => s.t);
  const T = t();

  const endTypes = useMaterialsStore((s) => s.endTypes);
  const getLocalizedName = useMaterialsStore((s) => s.getLocalizedName);

  // Group by category
  const groupedEndTypes = endTypes.reduce(
    (acc, endType) => {
      const category = endType.category;
      if (!acc[category]) {
        acc[category] = [];
      }
      acc[category].push(endType);
      return acc;
    },
    {} as Record<EndTypeCategory, typeof endTypes>
  );

  const categoryLabels: Record<EndTypeCategory, string> = {
    cap: T.materials?.endTypeCap || 'Caps',
    plug: T.materials?.endTypePlug || 'Plugs',
    foot: T.materials?.endTypeFoot || 'Feet',
    wheel: T.materials?.endTypeWheel || 'Wheels',
    hook: T.materials?.endTypeHook || 'Hooks',
    bracket: T.materials?.endTypeBracket || 'Brackets',
    adapter: T.materials?.endTypeAdapter || 'Adapters',
    custom: T.materials?.endTypeCustom || 'Custom',
  };

  const categoryOrder: EndTypeCategory[] = [
    'cap',
    'plug',
    'foot',
    'wheel',
    'hook',
    'bracket',
    'adapter',
    'custom',
  ];

  return (
    <div className="space-y-4">
      {categoryOrder.map((category) => {
        const categoryEndTypes = groupedEndTypes[category];
        if (!categoryEndTypes?.length) return null;

        return (
          <div key={category}>
            <h4 className="text-xs font-medium text-slate-400 uppercase mb-2">
              {categoryLabels[category]}
            </h4>
            <div className="grid grid-cols-2 gap-2">
              {categoryEndTypes.map((endType) => (
                <button
                  key={endType.id}
                  onClick={() => onSelect?.(endType.id)}
                  className={`
                    flex flex-col items-center gap-2 p-3 rounded-lg border transition-colors
                    ${selectedId === endType.id
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }
                  `}
                >
                  {endType.thumbnailUrl ? (
                    <img
                      src={endType.thumbnailUrl}
                      alt={getLocalizedName(endType)}
                      className="w-10 h-10 object-contain"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded bg-slate-100 flex items-center justify-center text-slate-400 text-xs">
                      {category.slice(0, 3).toUpperCase()}
                    </div>
                  )}
                  <span className="text-xs text-slate-700 text-center">
                    {getLocalizedName(endType)}
                  </span>
                  {endType.length && (
                    <span className="text-xs text-slate-400">
                      {endType.length}mm
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        );
      })}

      {endTypes.length === 0 && (
        <div className="text-center text-slate-400 py-8">
          {T.materials?.noEndTypes || 'No end types available'}
        </div>
      )}
    </div>
  );
}

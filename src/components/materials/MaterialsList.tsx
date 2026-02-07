/**
 * Materials List
 *
 * List of materials for filtering or selecting.
 */

import { useMaterialsStore } from '../../stores/materialsStore';
import { useUIStore } from '../../stores/uiStore';

export function MaterialsList() {
  const t = useUIStore((s) => s.t);
  const T = t();

  const materials = useMaterialsStore((s) => s.materials);
  const selectedMaterialId = useMaterialsStore((s) => s.selectedMaterialId);
  const selectMaterial = useMaterialsStore((s) => s.selectMaterial);
  const getLocalizedName = useMaterialsStore((s) => s.getLocalizedName);

  // Group materials by category
  const groupedMaterials = materials.reduce(
    (acc, material) => {
      const category = material.category;
      if (!acc[category]) {
        acc[category] = [];
      }
      acc[category].push(material);
      return acc;
    },
    {} as Record<string, typeof materials>
  );

  const categoryLabels: Record<string, string> = {
    wood: T.materials?.categoryWood || 'Wood',
    metal: T.materials?.categoryMetal || 'Metal',
    plastic: T.materials?.categoryPlastic || 'Plastic',
    composite: T.materials?.categoryComposite || 'Composite',
    other: T.materials?.categoryOther || 'Other',
  };

  return (
    <div className="space-y-4">
      {Object.entries(groupedMaterials).map(([category, categoryMaterials]) => (
        <div key={category}>
          <h4 className="text-xs font-medium text-slate-400 uppercase mb-2">
            {categoryLabels[category] || category}
          </h4>
          <div className="space-y-1">
            {categoryMaterials.map((material) => (
              <button
                key={material.id}
                onClick={() =>
                  selectMaterial(
                    selectedMaterialId === material.id ? null : material.id
                  )
                }
                className={`
                  w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors
                  ${selectedMaterialId === material.id
                    ? 'bg-blue-50 text-blue-700'
                    : 'hover:bg-slate-50 text-slate-700'
                  }
                `}
              >
                <div
                  className="w-4 h-4 rounded-full border border-slate-200"
                  style={{ backgroundColor: material.defaultColor }}
                />
                <span className="text-sm">{getLocalizedName(material)}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

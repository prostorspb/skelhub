/**
 * Profile Details
 *
 * Detailed view of selected profile with connector preset and products.
 */

import { useEffect, useState } from 'react';
import { X, Star, ShoppingCart, Settings, Circle, Square, Hexagon, ExternalLink } from 'lucide-react';
import { useMaterialsStore, useSelectedProfile } from '../../stores/materialsStore';
import { useUIStore } from '../../stores/uiStore';
import type { ProfileConnectorPreset, Product } from '../../types/materials';

export function ProfileDetails() {
  const t = useUIStore((s) => s.t);
  const T = t();

  const profile = useSelectedProfile();
  const selectProfile = useMaterialsStore((s) => s.selectProfile);
  const favoriteProfileIds = useMaterialsStore((s) => s.favoriteProfileIds);
  const toggleFavorite = useMaterialsStore((s) => s.toggleFavorite);
  const getConnectorPreset = useMaterialsStore((s) => s.getConnectorPreset);
  const getProductsForProfile = useMaterialsStore((s) => s.getProductsForProfile);
  const getLocalizedName = useMaterialsStore((s) => s.getLocalizedName);

  const [preset, setPreset] = useState<ProfileConnectorPreset | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const isFavorite = profile ? favoriteProfileIds.includes(profile.id) : false;

  // Load connector preset and products
  useEffect(() => {
    if (!profile) return;

    // Load preset
    getConnectorPreset(profile.id).then(setPreset);

    // Load products
    setLoadingProducts(true);
    getProductsForProfile(profile.id)
      .then(setProducts)
      .finally(() => setLoadingProducts(false));
  }, [profile, getConnectorPreset, getProductsForProfile]);

  if (!profile) {
    return (
      <div className="p-6 text-center text-slate-400">
        <p>{T.materials?.selectProfile || 'Select a profile to view details'}</p>
      </div>
    );
  }

  const name = getLocalizedName(profile);

  // Get shape icon
  const ShapeIcon = () => {
    switch (profile.shape) {
      case 'round':
        return <Circle size={32} className="text-slate-400" />;
      case 'square':
      case 'rectangular':
        return <Square size={32} className="text-slate-400" />;
      case 'polygon':
        return <Hexagon size={32} className="text-slate-400" />;
      default:
        return <Circle size={32} className="text-slate-400" />;
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-start justify-between p-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className={`
            w-12 h-12 rounded-full flex items-center justify-center
            ${profile.form === 'tube' ? 'bg-blue-50' : 'bg-slate-50'}
          `}>
            <ShapeIcon />
          </div>
          <div>
            <h3 className="font-semibold text-slate-800">{name}</h3>
            <p className="text-xs text-slate-500">{profile.code}</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => toggleFavorite(profile.id)}
            className={`
              p-1.5 rounded-lg transition-colors
              ${isFavorite
                ? 'text-yellow-500 hover:bg-yellow-50'
                : 'text-slate-400 hover:bg-slate-100'
              }
            `}
          >
            <Star size={18} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
          <button
            onClick={() => selectProfile(null)}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {/* Dimensions */}
        <div className="p-4 border-b border-slate-100">
          <h4 className="text-xs font-medium text-slate-400 uppercase mb-3">
            {T.materials?.dimensions || 'Dimensions'}
          </h4>
          <div className="grid grid-cols-2 gap-3">
            {profile.outerDiameter && (
              <DimensionRow
                label={T.materials?.outerDiameter || 'Outer Ø'}
                value={`${profile.outerDiameter} mm`}
              />
            )}
            {profile.innerDiameter && (
              <DimensionRow
                label={T.materials?.innerDiameter || 'Inner Ø'}
                value={`${profile.innerDiameter} mm`}
              />
            )}
            {profile.wallThickness && (
              <DimensionRow
                label={T.materials?.wallThickness || 'Wall'}
                value={`${profile.wallThickness} mm`}
              />
            )}
            {profile.width && (
              <DimensionRow
                label={T.materials?.width || 'Width'}
                value={`${profile.width} mm`}
              />
            )}
            {profile.height && (
              <DimensionRow
                label={T.materials?.height || 'Height'}
                value={`${profile.height} mm`}
              />
            )}
            {profile.sides && (
              <DimensionRow
                label={T.materials?.sides || 'Sides'}
                value={profile.sides.toString()}
              />
            )}
          </div>
        </div>

        {/* Connector Preset */}
        {preset && (
          <div className="p-4 border-b border-slate-100">
            <h4 className="text-xs font-medium text-slate-400 uppercase mb-3 flex items-center gap-2">
              <Settings size={14} />
              {T.materials?.connectorPreset || 'Connector Preset'}
            </h4>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <PresetRow
                label={T.materials?.insertionDepth || 'Insertion'}
                value={`${preset.insertionDepth} mm`}
              />
              <PresetRow
                label={T.materials?.gripLength || 'Grip'}
                value={`${preset.gripLength} mm`}
              />
              <PresetRow
                label={T.materials?.neckLength || 'Neck'}
                value={`${preset.neckLength} mm`}
              />
              <PresetRow
                label={T.materials?.tolerance || 'Tolerance'}
                value={`${preset.tolerance} mm`}
              />
              <PresetRow
                label={T.materials?.chamferEntry || 'Chamfer Entry'}
                value={`${preset.chamferEntry} mm`}
              />
              <PresetRow
                label={T.materials?.chamferTransition || 'Chamfer Trans.'}
                value={`${preset.chamferTransition} mm`}
              />
            </div>
          </div>
        )}

        {/* Tags */}
        {profile.tags && profile.tags.length > 0 && (
          <div className="p-4 border-b border-slate-100">
            <h4 className="text-xs font-medium text-slate-400 uppercase mb-3">
              {T.materials?.tags || 'Tags'}
            </h4>
            <div className="flex flex-wrap gap-2">
              {profile.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-1 text-xs bg-slate-100 text-slate-600 rounded-lg"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Products */}
        <div className="p-4">
          <h4 className="text-xs font-medium text-slate-400 uppercase mb-3 flex items-center gap-2">
            <ShoppingCart size={14} />
            {T.materials?.whereToBy || 'Where to Buy'}
          </h4>

          {loadingProducts ? (
            <div className="text-center text-slate-400 py-4">
              {T.common?.loading || 'Loading...'}
            </div>
          ) : products.length > 0 ? (
            <div className="space-y-2">
              {products.slice(0, 5).map((product) => (
                <a
                  key={product.id}
                  href={product.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  {product.thumbnailUrl ? (
                    <img
                      src={product.thumbnailUrl}
                      alt={product.name}
                      className="w-10 h-10 rounded object-cover"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded bg-slate-100 flex items-center justify-center">
                      <ShoppingCart size={16} className="text-slate-400" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-700 truncate">{product.name}</p>
                    <div className="flex items-center gap-2">
                      {product.currentPrice && (
                        <span className="text-sm font-medium text-green-600">
                          {product.currentPrice.price} {product.currentPrice.currencyCode}
                        </span>
                      )}
                      {product.marketplace && (
                        <span className="text-xs text-slate-400">
                          {product.marketplace.name}
                        </span>
                      )}
                    </div>
                  </div>
                  <ExternalLink size={14} className="text-slate-400 flex-shrink-0" />
                </a>
              ))}
            </div>
          ) : (
            <div className="text-center text-slate-400 py-4 text-sm">
              {T.materials?.noProducts || 'No products available'}
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex-shrink-0 p-4 border-t border-slate-100">
        <button
          onClick={() => {
            // TODO: Apply profile to selected edges
            console.log('Apply profile:', profile.id);
          }}
          className="w-full py-2 px-4 bg-blue-500 text-white rounded-lg font-medium hover:bg-blue-600 transition-colors"
        >
          {T.materials?.applyProfile || 'Apply to Selected'}
        </button>
      </div>
    </div>
  );
}

// Helper components
function DimensionRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-slate-400">{label}</p>
      <p className="text-sm font-medium text-slate-700">{value}</p>
    </div>
  );
}

function PresetRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium text-slate-700">{value}</span>
    </div>
  );
}

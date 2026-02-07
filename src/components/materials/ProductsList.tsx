/**
 * Products List
 *
 * List of products with prices and marketplace info.
 */

import { useEffect } from 'react';
import { ShoppingCart, ExternalLink, Loader2 } from 'lucide-react';
import { useMaterialsStore } from '../../stores/materialsStore';
import { useUIStore } from '../../stores/uiStore';
import type { ProductSearchParams } from '../../types/materials';

interface ProductsListProps {
  params?: ProductSearchParams;
  profileId?: string;
}

export function ProductsList({ params, profileId }: ProductsListProps) {
  const t = useUIStore((s) => s.t);
  const T = t();

  const products = useMaterialsStore((s) => s.products);
  const productsLoading = useMaterialsStore((s) => s.productsLoading);
  const loadProducts = useMaterialsStore((s) => s.loadProducts);
  const getProductsForProfile = useMaterialsStore((s) => s.getProductsForProfile);

  // Load products
  useEffect(() => {
    if (profileId) {
      getProductsForProfile(profileId);
    } else if (params) {
      loadProducts(params);
    }
  }, [params, profileId, loadProducts, getProductsForProfile]);

  if (productsLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="text-center py-8">
        <ShoppingCart className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <p className="text-slate-500">
          {T.materials?.noProducts || 'No products found'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {products.map((product) => (
        <a
          key={product.id}
          href={product.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 hover:border-slate-300 hover:shadow-sm transition-all"
        >
          {/* Image */}
          {product.thumbnailUrl ? (
            <img
              src={product.thumbnailUrl}
              alt={product.name}
              className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
              <ShoppingCart size={24} className="text-slate-400" />
            </div>
          )}

          {/* Info */}
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-medium text-slate-800 line-clamp-2 mb-1">
              {product.name}
            </h4>

            {/* Price */}
            {product.currentPrice && (
              <p className="text-lg font-bold text-green-600">
                {formatPrice(product.currentPrice.price, product.currentPrice.currencyCode)}
              </p>
            )}

            {/* Marketplace */}
            <div className="flex items-center gap-2 mt-1">
              {product.marketplace?.logoUrl && (
                <img
                  src={product.marketplace.logoUrl}
                  alt={product.marketplace.name}
                  className="h-4 object-contain"
                />
              )}
              <span className="text-xs text-slate-500">
                {product.marketplace?.name}
              </span>

              {/* Pack quantity */}
              {product.packQuantity > 1 && (
                <span className="text-xs text-slate-400">
                  • {product.packQuantity} {T.materials?.pcs || 'pcs'}
                </span>
              )}

              {/* Length */}
              {product.lengthMm && (
                <span className="text-xs text-slate-400">
                  • {product.lengthMm}mm
                </span>
              )}
            </div>
          </div>

          {/* External link icon */}
          <ExternalLink size={16} className="text-slate-400 flex-shrink-0 mt-1" />
        </a>
      ))}
    </div>
  );
}

// Price formatting
function formatPrice(price: number, currency: string): string {
  const formatter = new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

  return formatter.format(price);
}

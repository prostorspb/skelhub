/**
 * Products Section Component
 *
 * Displays and manages the products grid with sorting, filtering, and marketplace integration.
 */

import { useState } from 'react';
import {
  Box,
  Globe,
  Plus,
  Pencil,
  Trash2,
  Search,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import { Section } from './Section';
import type { Product, Marketplace, ProductStatus } from '../../../types/materials';

export interface ProductsSectionProps {
  products: Product[];
  marketplaces: Marketplace[];
  loading: boolean;
  onAdd: () => void;
  onImportUrl: () => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onRefresh: () => void;
}

type ProductSortField = 'name' | 'marketplace' | 'price' | 'status';
type SortDirection = 'asc' | 'desc';

export function ProductsSection({
  products,
  marketplaces,
  loading,
  onAdd,
  onImportUrl,
  onEdit,
  onDelete,
  onRefresh,
}: ProductsSectionProps) {
  const [search, setSearch] = useState('');
  const [marketplaceFilter, setMarketplaceFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProductStatus | ''>('');
  const [showAll, setShowAll] = useState(false);
  const PAGE_SIZE = 10;

  const [sort, setSort] = useState<{ field: ProductSortField; direction: SortDirection }>({
    field: 'name',
    direction: 'asc',
  });

  const getMarketplaceName = (id: string) => {
    const mp = marketplaces.find((m) => m.id === id);
    return mp?.name || id;
  };

  const filteredProducts = products.filter((p) => {
    if (search && !p.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (marketplaceFilter && p.marketplaceId !== marketplaceFilter) return false;
    if (statusFilter && p.status !== statusFilter) return false;
    return true;
  });

  const sortedProducts = [...filteredProducts].sort((a, b) => {
    const dir = sort.direction === 'asc' ? 1 : -1;
    switch (sort.field) {
      case 'name':
        return dir * a.name.localeCompare(b.name);
      case 'marketplace':
        return dir * getMarketplaceName(a.marketplaceId).localeCompare(getMarketplaceName(b.marketplaceId));
      case 'price': {
        const priceA = a.currentPrice?.price || 0;
        const priceB = b.currentPrice?.price || 0;
        return dir * (priceA - priceB);
      }
      case 'status':
        return dir * a.status.localeCompare(b.status);
      default:
        return 0;
    }
  });

  const getStatusColor = (status: ProductStatus) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-700';
      case 'out_of_stock': return 'bg-orange-100 text-orange-700';
      case 'discontinued': return 'bg-red-100 text-red-700';
      default: return 'bg-slate-100 text-slate-600';
    }
  };

  const formatPrice = (price?: { price: number; currencyCode: string }) => {
    if (!price) return '—';
    const symbol = price.currencyCode === 'USD' ? '$' : price.currencyCode === 'RUB' ? '₽' : price.currencyCode === 'EUR' ? '€' : '';
    return `${symbol}${price.price.toFixed(2)}`;
  };

  return (
    <Section
      title="Products"
      icon={<Box size={20} />}
      count={products.length}
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={onRefresh}
            className="p-1.5 rounded-lg bg-slate-50 text-slate-600 hover:bg-slate-100"
            title="Refresh"
            disabled={loading}
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            onClick={onImportUrl}
            className="px-2 py-1 text-xs rounded-lg bg-purple-50 text-purple-600 hover:bg-purple-100 flex items-center gap-1"
            title="Import from URL"
          >
            <Globe size={14} />
            URL
          </button>
          <button
            onClick={onAdd}
            className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100"
            title="Add Product"
          >
            <Plus size={16} />
          </button>
        </div>
      }
    >
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="relative flex-1 min-w-[180px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={marketplaceFilter}
          onChange={(e) => setMarketplaceFilter(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All marketplaces</option>
          {marketplaces.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ProductStatus | '')}
          className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="out_of_stock">Out of Stock</option>
          <option value="discontinued">Discontinued</option>
        </select>
        <select
          value={`${sort.field}-${sort.direction}`}
          onChange={(e) => {
            const [field, direction] = e.target.value.split('-') as [ProductSortField, SortDirection];
            setSort({ field, direction });
          }}
          className="px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="name-asc">Name A-Z</option>
          <option value="name-desc">Name Z-A</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
          <option value="status-asc">Status A-Z</option>
          <option value="marketplace-asc">Marketplace A-Z</option>
        </select>
      </div>

      {/* Products Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="animate-spin text-blue-500" size={24} />
        </div>
      ) : sortedProducts.length === 0 ? (
        <div className="text-center py-12 text-slate-500">
          <Box size={48} className="mx-auto mb-4 opacity-30" />
          <p>No products found</p>
          <p className="text-sm mt-1">Add products manually or import from URL</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(showAll ? sortedProducts : sortedProducts.slice(0, PAGE_SIZE)).map((product) => (
            <div
              key={product.id}
              className="border border-slate-200 rounded-lg overflow-hidden hover:border-blue-300 group"
            >
              {/* Image */}
              <div className="aspect-video bg-slate-100 relative">
                {product.thumbnailUrl || product.imageUrls?.[0] ? (
                  <img
                    src={product.thumbnailUrl || product.imageUrls[0]}
                    alt={product.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-300">
                    <Box size={32} />
                  </div>
                )}
                {/* Marketplace badge */}
                {product.marketplace && (
                  <div className="absolute top-2 left-2 px-2 py-1 bg-white/90 rounded text-xs font-medium">
                    {product.marketplace.name}
                  </div>
                )}
                {/* Status badge */}
                <div className={`absolute top-2 right-2 px-2 py-1 rounded text-xs ${getStatusColor(product.status)}`}>
                  {product.status}
                </div>
              </div>

              {/* Content */}
              <div className="p-3">
                <h4 className="font-medium text-slate-800 line-clamp-2 text-sm">{product.name}</h4>

                {/* MaterialProfile link */}
                <div className="flex items-center gap-1.5 mt-1.5 text-xs">
                  {product.materialProfile ? (
                    <>
                      <span className="px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded">
                        {product.materialProfile.material?.code || product.materialProfile.materialId}
                      </span>
                      <span className="text-slate-300">+</span>
                      <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded">
                        {product.materialProfile.profile?.code || product.materialProfile.profileId}
                      </span>
                    </>
                  ) : (
                    <span className="px-1.5 py-0.5 bg-red-100 text-red-600 rounded">
                      ⚠ Not linked
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between mt-2">
                  <span className="text-lg font-bold text-slate-900">
                    {formatPrice(product.currentPrice)}
                  </span>
                  {product.packQuantity > 1 && (
                    <span className="text-xs text-slate-500">{product.packQuantity} pcs</span>
                  )}
                </div>
                {product.lengthMm && (
                  <p className="text-xs text-slate-500 mt-1">{product.lengthMm}mm length</p>
                )}

                {/* Actions */}
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
                  <a
                    href={product.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                  >
                    Open link ↗
                  </a>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => onEdit(product)}
                      className="p-1.5 text-slate-400 hover:text-blue-600 rounded"
                      title="Edit"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => onDelete(product)}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                      title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {sortedProducts.length > PAGE_SIZE && (
        <div className="flex items-center justify-center gap-2 mt-4">
          <span className="text-sm text-slate-400">
            Showing {showAll ? sortedProducts.length : Math.min(PAGE_SIZE, sortedProducts.length)} of {sortedProducts.length}
          </span>
          <button
            onClick={() => setShowAll(!showAll)}
            className="text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            {showAll ? 'Show less' : 'Show all'}
          </button>
        </div>
      )}
    </Section>
  );
}

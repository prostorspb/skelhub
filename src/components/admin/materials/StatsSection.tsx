/**
 * Stats Section Component
 *
 * Statistics dashboard for materials catalog.
 */

import { Layers, Box, Settings2, Globe, Database, BarChart3, Activity, Loader2 } from 'lucide-react';
import { useMaterialsStore } from '../../../stores/materialsStore';

function StatCard({
  title,
  value,
  icon,
  color,
  subtitle,
}: {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  color: string;
  subtitle?: string;
}) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 p-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <p className="text-2xl font-bold text-slate-800 mt-1">{value}</p>
          {subtitle && <p className="text-xs text-slate-400 mt-1">{subtitle}</p>}
        </div>
        <div className={`p-2 rounded-lg ${color}`}>{icon}</div>
      </div>
    </div>
  );
}

function MiniBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-slate-500 w-20 truncate">{label}</span>
      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-slate-600 w-8 text-right">{value}</span>
    </div>
  );
}

export function StatsSection() {
  const profiles = useMaterialsStore((s) => s.profiles);
  const materials = useMaterialsStore((s) => s.materials);
  const connectorPresets = useMaterialsStore((s) => s.connectorPresets);
  const domains = useMaterialsStore((s) => s.domains);
  const catalogLoading = useMaterialsStore((s) => s.catalogLoading);

  // Profile stats
  const activeProfiles = profiles.filter((p) => p.isActive).length;
  const profilesByShape = profiles.reduce((acc, p) => {
    acc[p.shape] = (acc[p.shape] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  const profilesByForm = profiles.reduce((acc, p) => {
    acc[p.form] = (acc[p.form] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Material stats
  const activeMaterials = materials.filter((m) => m.isActive).length;
  const printableMaterials = materials.filter((m) => m.isPrintable).length;
  const materialsByCategory = materials.reduce((acc, m) => {
    acc[m.category] = (acc[m.category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  // Domain stats
  const activeDomains = domains.filter((d) => d.isActive).length;

  const maxShapeCount = Math.max(...Object.values(profilesByShape), 1);
  const maxCategoryCount = Math.max(...Object.values(materialsByCategory), 1);

  const shapeColors: Record<string, string> = {
    round: 'bg-blue-500',
    square: 'bg-green-500',
    rectangular: 'bg-yellow-500',
    polygon: 'bg-purple-500',
    c_channel: 'bg-orange-500',
    l_angle: 'bg-pink-500',
    i_beam: 'bg-indigo-500',
    t_beam: 'bg-teal-500',
    custom: 'bg-slate-500',
  };

  const categoryColors: Record<string, string> = {
    wood: 'bg-amber-500',
    metal: 'bg-slate-500',
    plastic: 'bg-blue-500',
    composite: 'bg-purple-500',
    other: 'bg-gray-500',
  };

  if (catalogLoading) {
    return (
      <div className="bg-white rounded-lg border border-slate-200 p-8">
        <div className="flex items-center justify-center gap-2 text-slate-400">
          <Loader2 size={20} className="animate-spin" />
          <span>Loading statistics...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard
          title="Profiles"
          value={profiles.length}
          icon={<Layers size={20} className="text-blue-600" />}
          color="bg-blue-50"
          subtitle={`${activeProfiles} active`}
        />
        <StatCard
          title="Materials"
          value={materials.length}
          icon={<Box size={20} className="text-green-600" />}
          color="bg-green-50"
          subtitle={`${printableMaterials} printable`}
        />
        <StatCard
          title="Presets"
          value={connectorPresets.length}
          icon={<Settings2 size={20} className="text-orange-600" />}
          color="bg-orange-50"
          subtitle={`${connectorPresets.filter((p) => p.isDefault).length} default`}
        />
        <StatCard
          title="Domains"
          value={domains.length}
          icon={<Globe size={20} className="text-indigo-600" />}
          color="bg-indigo-50"
          subtitle={`${activeDomains} active`}
        />
        <StatCard
          title="Total Items"
          value={profiles.length + materials.length + connectorPresets.length + domains.length}
          icon={<Database size={20} className="text-slate-600" />}
          color="bg-slate-100"
        />
      </div>

      {/* Distribution Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Profiles by Shape */}
        <div className="bg-white rounded-lg border border-slate-200 p-4">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 size={18} className="text-slate-500" />
            <h4 className="font-medium text-slate-700">Profiles by Shape</h4>
          </div>
          <div className="space-y-2">
            {Object.entries(profilesByShape)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 6)
              .map(([shape, count]) => (
                <MiniBar
                  key={shape}
                  label={shape}
                  value={count}
                  max={maxShapeCount}
                  color={shapeColors[shape] || 'bg-slate-400'}
                />
              ))}
          </div>
        </div>

        {/* Materials by Category */}
        <div className="bg-white rounded-lg border border-slate-200 p-4">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 size={18} className="text-slate-500" />
            <h4 className="font-medium text-slate-700">Materials by Category</h4>
          </div>
          <div className="space-y-2">
            {Object.entries(materialsByCategory)
              .sort((a, b) => b[1] - a[1])
              .map(([category, count]) => (
                <MiniBar
                  key={category}
                  label={category}
                  value={count}
                  max={maxCategoryCount}
                  color={categoryColors[category] || 'bg-slate-400'}
                />
              ))}
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <div className="flex items-center gap-2 mb-3">
          <Activity size={18} className="text-slate-500" />
          <h4 className="font-medium text-slate-700">Quick Stats</h4>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500" />
            <span className="text-slate-600">Solid profiles:</span>
            <span className="font-medium">{profilesByForm['solid'] || 0}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-blue-500" />
            <span className="text-slate-600">Tube profiles:</span>
            <span className="font-medium">{profilesByForm['tube'] || 0}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-purple-500" />
            <span className="text-slate-600">Active materials:</span>
            <span className="font-medium">{activeMaterials}/{materials.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-orange-500" />
            <span className="text-slate-600">Active domains:</span>
            <span className="font-medium">{activeDomains}/{domains.length}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Materials Tab
 *
 * Admin panel for managing the materials catalog:
 * - Profiles (shapes, forms, dimensions)
 * - Materials (physical substances)
 * - Connector Presets (per profile)
 * - Domains (application areas)
 * - Products (marketplace items)
 *
 * All state and handlers are managed by useMaterialsAdminController hook.
 */

import {
  Layers,
  Box,
  Settings2,
  Globe,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  Database,
  X,
  ShoppingBag,
  Keyboard,
} from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import {
  DeleteConfirmModal,
  BulkDeleteConfirmModal,
  KeyboardShortcutsHelp,
  QuickFilters,
  StatsSection,
  EditProfileModal,
  CreateProfileModal,
  EditMaterialModal,
  CreateMaterialModal,
  CreateDomainModal,
  EditDomainModal,
  CreateConnectorPresetModal,
  EditConnectorPresetModal,
  CreateProductModal,
  EditProductModal,
  ImportProductUrlModal,
  // Section components
  ProfilesSection,
  MaterialsSection,
  DomainsSection,
  ConnectorPresetsSection,
  ProductsSection,
  // Controller hook
  useMaterialsAdminController,
} from './materials';

// ============================================
// Helper Functions
// ============================================

function getItemName(item: { nameI18n: { en?: string; ru?: string }; code: string } | null): string {
  if (!item) return '';
  return item.nameI18n.en || item.nameI18n.ru || item.code;
}

// ============================================
// Main Component
// ============================================

export function MaterialsTab() {
  const t = useUIStore((s) => s.t);
  const T = t();

  // All state and handlers from controller
  const ctrl = useMaterialsAdminController();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">
            {T.admin?.materialsTitle || 'Materials Catalog'}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {T.admin?.materialsDescription || 'Manage profiles, materials, presets, and products'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => ctrl.refreshCatalog()}
            disabled={ctrl.catalogLoading}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={ctrl.catalogLoading ? 'animate-spin' : ''} />
            Refresh
          </button>

          <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700">
            <Database size={16} />
            Sync from DB
          </button>

          <button
            onClick={() => ctrl.setShowShortcutsHelp(true)}
            className="p-2 bg-white border border-slate-200 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-50"
            title="Keyboard shortcuts (?)"
          >
            <Keyboard size={16} />
          </button>
        </div>
      </div>

      {/* Quick Filters */}
      <QuickFilters filters={ctrl.quickFilters} onFiltersChange={ctrl.setQuickFilters} />

      {/* Section Navigation */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
        <button
          onClick={() => ctrl.scrollToSection('Profiles')}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-white rounded-md whitespace-nowrap transition-colors"
        >
          <Layers size={16} />
          Profiles
        </button>
        <button
          onClick={() => ctrl.scrollToSection('Materials')}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-white rounded-md whitespace-nowrap transition-colors"
        >
          <Box size={16} />
          Materials
        </button>
        <button
          onClick={() => ctrl.scrollToSection('Domains')}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-white rounded-md whitespace-nowrap transition-colors"
        >
          <Globe size={16} />
          Domains
        </button>
        <button
          onClick={() => ctrl.scrollToSection('Connector Presets')}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-white rounded-md whitespace-nowrap transition-colors"
        >
          <Settings2 size={16} />
          Presets
        </button>
        <button
          onClick={() => ctrl.scrollToSection('Products')}
          className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md whitespace-nowrap transition-colors"
        >
          <ShoppingBag size={16} />
          Products
        </button>
      </div>

      {/* Action Result Toast - Fixed position at bottom right */}
      {ctrl.actionResult && (
        <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-4 rounded-lg shadow-lg animate-in fade-in slide-in-from-bottom-2 ${
          ctrl.actionResult.type === 'success'
            ? 'bg-green-600 text-white'
            : 'bg-red-600 text-white'
        }`}>
          {ctrl.actionResult.type === 'success' ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
          <span className="font-medium">{ctrl.actionResult.message}</span>
          <button
            onClick={() => ctrl.setActionResult(null)}
            className="ml-2 p-1 rounded hover:bg-white/20 transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Error */}
      {ctrl.catalogError && (
        <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          <AlertCircle size={20} />
          <span>{ctrl.catalogError}</span>
        </div>
      )}

      {/* Stats */}
      <StatsSection />

      {/* Main Sections Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column */}
        <div className="space-y-6">
          <ProfilesSection
            onEdit={ctrl.handleEditProfile}
            onDelete={ctrl.handleDeleteProfile}
            onDuplicate={ctrl.handleDuplicateProfile}
            onAdd={ctrl.handleAddProfile}
            onBulkDelete={ctrl.handleBulkDeleteProfiles}
            onExport={ctrl.handleExportProfiles}
            onImport={ctrl.handleImportProfiles}
            quickFilters={{
              profileShape: ctrl.quickFilters.profileShape,
              profileForm: ctrl.quickFilters.profileForm,
              profileActive: ctrl.quickFilters.profileActive,
            }}
          />
          <ConnectorPresetsSection
            onAdd={ctrl.handleAddPreset}
            onEdit={ctrl.handleEditPreset}
            onDelete={ctrl.handleDeletePreset}
            onBulkDelete={ctrl.handleBulkDeletePresets}
            onExport={ctrl.handleExportPresets}
            onImport={ctrl.handleImportPresets}
          />
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          <MaterialsSection
            onEdit={ctrl.handleEditMaterial}
            onDelete={ctrl.handleDeleteMaterial}
            onDuplicate={ctrl.handleDuplicateMaterial}
            onAdd={ctrl.handleAddMaterial}
            onBulkDelete={ctrl.handleBulkDeleteMaterials}
            onExport={ctrl.handleExportMaterials}
            onImport={ctrl.handleImportMaterials}
            quickFilters={{
              materialCategory: ctrl.quickFilters.materialCategory,
            }}
          />
          <DomainsSection
            onAdd={ctrl.handleAddDomain}
            onEdit={ctrl.handleEditDomain}
            onDelete={ctrl.handleDeleteDomain}
            onDuplicate={ctrl.handleDuplicateDomain}
            onBulkDelete={ctrl.handleBulkDeleteDomains}
            onExport={ctrl.handleExportDomains}
            onImport={ctrl.handleImportDomains}
          />
        </div>
      </div>

      {/* Products Section - Full Width */}
      <ProductsSection
        products={ctrl.products}
        marketplaces={ctrl.marketplaces}
        loading={ctrl.productsLoading}
        onAdd={ctrl.handleAddProduct}
        onImportUrl={ctrl.handleImportUrl}
        onEdit={ctrl.handleEditProduct}
        onDelete={ctrl.handleDeleteProduct}
        onRefresh={ctrl.loadProducts}
      />

      {/* Modals */}
      <EditProfileModal
        isOpen={ctrl.modals.editProfile.isOpen}
        onClose={ctrl.closeAllModals}
        profile={ctrl.modals.editProfile.data}
        onSave={ctrl.handleSaveProfile}
        loading={ctrl.actionLoading}
      />

      <EditMaterialModal
        isOpen={ctrl.modals.editMaterial.isOpen}
        onClose={ctrl.closeAllModals}
        material={ctrl.modals.editMaterial.data}
        onSave={ctrl.handleSaveMaterial}
        loading={ctrl.actionLoading}
      />

      <CreateProfileModal
        isOpen={ctrl.modals.createProfile}
        onClose={ctrl.closeAllModals}
        onCreate={ctrl.handleCreateProfile}
        loading={ctrl.actionLoading}
      />

      <CreateMaterialModal
        isOpen={ctrl.modals.createMaterial}
        onClose={ctrl.closeAllModals}
        onCreate={ctrl.handleCreateMaterial}
        loading={ctrl.actionLoading}
      />

      <DeleteConfirmModal
        isOpen={ctrl.modals.delete.isOpen}
        onClose={ctrl.closeAllModals}
        onConfirm={ctrl.handleConfirmDelete}
        itemName={getItemName(ctrl.modals.delete.item)}
        itemType={ctrl.modals.delete.itemType === 'profile' ? 'Profile' : 'Material'}
        loading={ctrl.actionLoading}
      />

      {/* Bulk Delete Modal */}
      <BulkDeleteConfirmModal
        isOpen={ctrl.modals.bulkDelete.isOpen}
        onClose={ctrl.closeAllModals}
        onConfirm={ctrl.handleConfirmBulkDelete}
        count={ctrl.modals.bulkDelete.ids.length}
        itemType={ctrl.modals.bulkDelete.itemType}
        loading={ctrl.actionLoading}
      />

      {/* Product Modals */}
      <CreateProductModal
        isOpen={ctrl.modals.createProduct.isOpen}
        onClose={ctrl.closeAllModals}
        onCreate={ctrl.handleCreateProduct}
        marketplaces={ctrl.marketplaces}
        profiles={ctrl.profiles}
        materials={ctrl.materials}
        loading={ctrl.actionLoading}
        initialData={ctrl.modals.createProduct.initialData}
      />

      <EditProductModal
        isOpen={ctrl.modals.editProduct.isOpen}
        onClose={ctrl.closeAllModals}
        product={ctrl.modals.editProduct.data}
        onSave={ctrl.handleSaveProduct}
        marketplaces={ctrl.marketplaces}
        loading={ctrl.actionLoading}
      />

      <ImportProductUrlModal
        isOpen={ctrl.modals.importUrl}
        onClose={ctrl.closeAllModals}
        onImport={ctrl.handleParseUrl}
        loading={ctrl.actionLoading}
      />

      <DeleteConfirmModal
        isOpen={ctrl.modals.deleteProduct.isOpen}
        onClose={ctrl.closeAllModals}
        onConfirm={ctrl.handleConfirmDeleteProduct}
        itemName={ctrl.modals.deleteProduct.data?.name || ''}
        itemType="Product"
        loading={ctrl.actionLoading}
      />

      {/* Domain Modals */}
      <CreateDomainModal
        isOpen={ctrl.modals.createDomain}
        onClose={ctrl.closeAllModals}
        onCreate={ctrl.handleCreateDomain}
        loading={ctrl.actionLoading}
      />

      <EditDomainModal
        isOpen={ctrl.modals.editDomain.isOpen}
        onClose={ctrl.closeAllModals}
        domain={ctrl.modals.editDomain.data}
        onSave={ctrl.handleSaveDomain}
        loading={ctrl.actionLoading}
      />

      <DeleteConfirmModal
        isOpen={ctrl.modals.deleteDomain.isOpen}
        onClose={ctrl.closeAllModals}
        onConfirm={ctrl.handleConfirmDeleteDomain}
        itemName={ctrl.modals.deleteDomain.data?.nameI18n?.en || ctrl.modals.deleteDomain.data?.code || ''}
        itemType="Domain"
        loading={ctrl.actionLoading}
      />

      {/* Connector Preset Modals */}
      <CreateConnectorPresetModal
        isOpen={ctrl.modals.createPreset}
        onClose={ctrl.closeAllModals}
        onCreate={ctrl.handleCreatePreset}
        profiles={ctrl.profiles}
        loading={ctrl.actionLoading}
      />

      <EditConnectorPresetModal
        isOpen={ctrl.modals.editPreset.isOpen}
        onClose={ctrl.closeAllModals}
        preset={ctrl.modals.editPreset.data}
        onSave={ctrl.handleSavePreset}
        profiles={ctrl.profiles}
        loading={ctrl.actionLoading}
      />

      <DeleteConfirmModal
        isOpen={ctrl.modals.deletePreset.isOpen}
        onClose={ctrl.closeAllModals}
        onConfirm={ctrl.handleConfirmDeletePreset}
        itemName={`${ctrl.modals.deletePreset.data?.connectorType || ''} preset`}
        itemType="Connector Preset"
        loading={ctrl.actionLoading}
      />

      {/* Keyboard Shortcuts Help */}
      <KeyboardShortcutsHelp
        isOpen={ctrl.showShortcutsHelp}
        onClose={() => ctrl.setShowShortcutsHelp(false)}
      />
    </div>
  );
}

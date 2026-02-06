/**
 * Materials Admin Components - Barrel Export
 *
 * Phase 1: Shared components
 * Phase 2: Modal components
 */

// ============================================
// Phase 1: Shared UI Components
// ============================================

export { Modal } from './Modal';
export type { ModalProps } from './Modal';

export { DeleteConfirmModal } from './DeleteConfirmModal';
export type { DeleteConfirmModalProps } from './DeleteConfirmModal';

export { BulkDeleteConfirmModal } from './BulkDeleteConfirmModal';
export type { BulkDeleteConfirmModalProps } from './BulkDeleteConfirmModal';

export { KeyboardShortcutsHelp } from './KeyboardShortcutsHelp';
export type { KeyboardShortcutsHelpProps } from './KeyboardShortcutsHelp';

export { QuickFilters } from './QuickFilters';
export type { QuickFiltersProps, QuickFiltersState } from './QuickFilters';

export { Section } from './Section';
export type { SectionProps } from './Section';

export { StatsSection } from './StatsSection';

// ============================================
// Phase 2: Profile Modals
// ============================================

export { EditProfileModal } from './EditProfileModal';
export type { EditProfileModalProps } from './EditProfileModal';

export { CreateProfileModal } from './CreateProfileModal';
export type { CreateProfileModalProps } from './CreateProfileModal';

// ============================================
// Phase 2: Material Modals
// ============================================

export { EditMaterialModal } from './EditMaterialModal';
export type { EditMaterialModalProps } from './EditMaterialModal';

export { CreateMaterialModal } from './CreateMaterialModal';
export type { CreateMaterialModalProps } from './CreateMaterialModal';

// ============================================
// Phase 2: Domain Modals
// ============================================

export { CreateDomainModal } from './CreateDomainModal';
export type { CreateDomainModalProps } from './CreateDomainModal';

export { EditDomainModal } from './EditDomainModal';
export type { EditDomainModalProps } from './EditDomainModal';

// ============================================
// Phase 2: Connector Preset Modals
// ============================================

export { CreateConnectorPresetModal } from './CreateConnectorPresetModal';
export type { CreateConnectorPresetModalProps } from './CreateConnectorPresetModal';

export { EditConnectorPresetModal } from './EditConnectorPresetModal';
export type { EditConnectorPresetModalProps } from './EditConnectorPresetModal';

// ============================================
// Phase 2: Product Modals
// ============================================

export { CreateProductModal } from './CreateProductModal';
export type { CreateProductModalProps } from './CreateProductModal';

export { EditProductModal } from './EditProductModal';
export type { EditProductModalProps } from './EditProductModal';

export { ImportProductUrlModal } from './ImportProductUrlModal';
export type { ImportProductUrlModalProps } from './ImportProductUrlModal';

// ============================================
// Phase 3: Section Components
// ============================================

export { ProfilesSection } from './ProfilesSection';
export type { ProfilesSectionProps } from './ProfilesSection';

export { MaterialsSection } from './MaterialsSection';
export type { MaterialsSectionProps } from './MaterialsSection';

export { DomainsSection } from './DomainsSection';
export type { DomainsSectionProps } from './DomainsSection';

export { ConnectorPresetsSection } from './ConnectorPresetsSection';
export type { ConnectorPresetsSectionProps } from './ConnectorPresetsSection';

export { ProductsSection } from './ProductsSection';
export type { ProductsSectionProps } from './ProductsSection';

// ============================================
// Phase 4: Controller Hook
// ============================================

export { useMaterialsAdminController } from './useMaterialsAdminController';
export type {
  MaterialsAdminController,
  ModalState,
  CreateProductInitialData,
  ActionResult,
} from './useMaterialsAdminController';

// ============================================
// Phase 5: Import/Export Service
// ============================================

export {
  // Generic utilities
  downloadAsJson,
  generateFilename,
  readJsonFile,
  openFilePicker,
  // Export functions
  exportProfiles,
  exportMaterials,
  exportDomains,
  exportPresets,
  exportCatalog,
  // Import functions
  importProfiles,
  importMaterials,
  importDomains,
  importPresets,
  importCatalog,
  // Validation helpers
  validateProfileData,
  validateMaterialData,
  validateDomainData,
  validatePresetData,
} from './importExportService';
export type { ImportResult, EntityType, CatalogExport } from './importExportService';

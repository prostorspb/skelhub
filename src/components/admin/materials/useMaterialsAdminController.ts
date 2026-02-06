/**
 * Materials Admin Controller Hook
 *
 * Centralized state management and handlers for the Materials admin panel.
 * Manages modal states, CRUD operations, bulk actions, and keyboard shortcuts.
 */

import { useEffect, useState, useCallback } from 'react';
import { useMaterialsStore } from '../../../stores/materialsStore';
import {
  updateProfile,
  deleteProfile,
  createProfile,
  updateMaterial,
  deleteMaterial,
  createMaterial,
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  addProductPrice,
  getMarketplaces,
  parseProductFromUrl,
  findOrCreateMaterialProfile,
  createDomain,
  updateDomain,
  deleteDomain,
  createConnectorPreset,
  updateConnectorPreset,
  deleteConnectorPreset,
} from '../../../services/materialsService';
import {
  exportProfiles as exportProfilesService,
  exportMaterials as exportMaterialsService,
  exportDomains as exportDomainsService,
  exportPresets as exportPresetsService,
  importProfiles as importProfilesService,
  importMaterials as importMaterialsService,
  importDomains as importDomainsService,
  importPresets as importPresetsService,
} from './importExportService';
import type {
  Profile,
  Material,
  Domain,
  Product,
  Marketplace,
  ProfileConnectorPreset,
} from '../../../types/materials';
import type { QuickFiltersState } from './QuickFilters';

// ============================================
// Types
// ============================================

export interface ModalState<T> {
  isOpen: boolean;
  data: T | null;
}

export interface CreateProductInitialData {
  url?: string;
  externalId?: string;
  marketplaceCode?: string;
  name?: string;
  price?: number;
  currency?: string;
}

export interface ActionResult {
  type: 'success' | 'error';
  message: string;
}

export interface MaterialsAdminController {
  // Store data
  profiles: Profile[];
  materials: Material[];
  catalogLoading: boolean;
  catalogError: string | null;

  // Products data
  products: Product[];
  marketplaces: Marketplace[];
  productsLoading: boolean;
  loadProducts: () => Promise<void>;

  // Action state
  actionLoading: boolean;
  actionResult: ActionResult | null;
  setActionResult: (result: ActionResult | null) => void;

  // Quick filters
  quickFilters: QuickFiltersState;
  setQuickFilters: (filters: QuickFiltersState) => void;

  // Keyboard shortcuts
  showShortcutsHelp: boolean;
  setShowShortcutsHelp: (show: boolean) => void;

  // Modal states
  modals: {
    editProfile: ModalState<Profile>;
    createProfile: boolean;
    editMaterial: ModalState<Material>;
    createMaterial: boolean;
    delete: { isOpen: boolean; itemType: 'profile' | 'material'; item: Profile | Material | null };
    bulkDelete: { isOpen: boolean; itemType: 'profile' | 'material' | 'preset' | 'domain'; ids: string[] };
    createProduct: { isOpen: boolean; initialData?: CreateProductInitialData };
    editProduct: ModalState<Product>;
    deleteProduct: ModalState<Product>;
    importUrl: boolean;
    createDomain: boolean;
    editDomain: ModalState<Domain>;
    deleteDomain: ModalState<Domain>;
    createPreset: boolean;
    editPreset: ModalState<ProfileConnectorPreset>;
    deletePreset: ModalState<ProfileConnectorPreset>;
  };

  // Modal actions
  closeAllModals: () => void;
  isAnyModalOpen: () => boolean;

  // Profile handlers
  handleEditProfile: (profile: Profile) => void;
  handleDeleteProfile: (profile: Profile) => void;
  handleDuplicateProfile: (profile: Profile) => Promise<void>;
  handleAddProfile: () => void;
  handleCreateProfile: (data: Partial<Profile>) => Promise<void>;
  handleSaveProfile: (updates: Partial<Profile>) => Promise<void>;
  handleBulkDeleteProfiles: (ids: string[]) => void;
  handleExportProfiles: () => void;
  handleImportProfiles: (data: Profile[]) => Promise<void>;

  // Material handlers
  handleEditMaterial: (material: Material) => void;
  handleDeleteMaterial: (material: Material) => void;
  handleDuplicateMaterial: (material: Material) => Promise<void>;
  handleAddMaterial: () => void;
  handleCreateMaterial: (data: Partial<Material>) => Promise<void>;
  handleSaveMaterial: (updates: Partial<Material>) => Promise<void>;
  handleBulkDeleteMaterials: (ids: string[]) => void;
  handleExportMaterials: () => void;
  handleImportMaterials: (data: Material[]) => Promise<void>;

  // Domain handlers
  handleAddDomain: () => void;
  handleEditDomain: (domain: Domain) => void;
  handleDeleteDomain: (domain: Domain) => void;
  handleDuplicateDomain: (domain: Domain) => Promise<void>;
  handleCreateDomain: (data: Omit<Domain, 'id' | 'createdAt'>) => Promise<void>;
  handleSaveDomain: (updates: Partial<Domain>) => Promise<void>;
  handleConfirmDeleteDomain: () => Promise<void>;
  handleBulkDeleteDomains: (ids: string[]) => void;
  handleExportDomains: () => void;
  handleImportDomains: (data: Domain[]) => Promise<void>;

  // Preset handlers
  handleAddPreset: () => void;
  handleEditPreset: (preset: ProfileConnectorPreset) => void;
  handleDeletePreset: (preset: ProfileConnectorPreset) => void;
  handleCreatePreset: (data: Omit<ProfileConnectorPreset, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  handleSavePreset: (updates: Partial<ProfileConnectorPreset>) => Promise<void>;
  handleConfirmDeletePreset: () => Promise<void>;
  handleBulkDeletePresets: (ids: string[]) => void;
  handleExportPresets: () => void;
  handleImportPresets: (data: ProfileConnectorPreset[]) => Promise<void>;

  // Product handlers
  handleAddProduct: () => void;
  handleImportUrl: () => void;
  handleEditProduct: (product: Product) => void;
  handleDeleteProduct: (product: Product) => void;
  handleCreateProduct: (
    data: Partial<Product>,
    price?: { amount: number; currency: string },
    profileId?: string,
    materialId?: string
  ) => Promise<void>;
  handleSaveProduct: (id: string, data: Partial<Product>) => Promise<void>;
  handleConfirmDeleteProduct: () => Promise<void>;
  handleParseUrl: (url: string) => Promise<void>;

  // Generic handlers
  handleConfirmDelete: () => Promise<void>;
  handleConfirmBulkDelete: () => Promise<void>;

  // Utilities
  scrollToSection: (sectionTitle: string) => void;
  refreshCatalog: () => void;
}

// ============================================
// Hook Implementation
// ============================================

export function useMaterialsAdminController(): MaterialsAdminController {
  // Store subscriptions
  const loadCatalog = useMaterialsStore((s) => s.loadCatalog);
  const refreshCatalog = useMaterialsStore((s) => s.refreshCatalog);
  const catalogLoading = useMaterialsStore((s) => s.catalogLoading);
  const catalogLoaded = useMaterialsStore((s) => s.catalogLoaded);
  const catalogError = useMaterialsStore((s) => s.catalogError);
  const profiles = useMaterialsStore((s) => s.profiles);
  const materials = useMaterialsStore((s) => s.materials);
  const domains = useMaterialsStore((s) => s.domains);
  const connectorPresets = useMaterialsStore((s) => s.connectorPresets);

  // ============================================
  // Modal States
  // ============================================

  const [editProfileModal, setEditProfileModal] = useState<ModalState<Profile>>({
    isOpen: false,
    data: null,
  });
  const [editMaterialModal, setEditMaterialModal] = useState<ModalState<Material>>({
    isOpen: false,
    data: null,
  });
  const [createProfileModal, setCreateProfileModal] = useState(false);
  const [createMaterialModal, setCreateMaterialModal] = useState(false);
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    itemType: 'profile' | 'material';
    item: Profile | Material | null;
  }>({
    isOpen: false,
    itemType: 'profile',
    item: null,
  });
  const [bulkDeleteModal, setBulkDeleteModal] = useState<{
    isOpen: boolean;
    itemType: 'profile' | 'material' | 'preset' | 'domain';
    ids: string[];
  }>({ isOpen: false, itemType: 'profile', ids: [] });

  // Product modals
  const [createProductModal, setCreateProductModal] = useState<{
    isOpen: boolean;
    initialData?: CreateProductInitialData;
  }>({ isOpen: false });
  const [editProductModal, setEditProductModal] = useState<ModalState<Product>>({
    isOpen: false,
    data: null,
  });
  const [importUrlModal, setImportUrlModal] = useState(false);
  const [deleteProductModal, setDeleteProductModal] = useState<ModalState<Product>>({
    isOpen: false,
    data: null,
  });

  // Domain modals
  const [createDomainModal, setCreateDomainModal] = useState(false);
  const [editDomainModal, setEditDomainModal] = useState<ModalState<Domain>>({
    isOpen: false,
    data: null,
  });
  const [deleteDomainModal, setDeleteDomainModal] = useState<ModalState<Domain>>({
    isOpen: false,
    data: null,
  });

  // Preset modals
  const [createPresetModal, setCreatePresetModal] = useState(false);
  const [editPresetModal, setEditPresetModal] = useState<ModalState<ProfileConnectorPreset>>({
    isOpen: false,
    data: null,
  });
  const [deletePresetModal, setDeletePresetModal] = useState<ModalState<ProfileConnectorPreset>>({
    isOpen: false,
    data: null,
  });

  // ============================================
  // Action States
  // ============================================

  const [actionLoading, setActionLoading] = useState(false);
  const [actionResult, setActionResult] = useState<ActionResult | null>(null);

  // ============================================
  // Products State
  // ============================================

  const [products, setProducts] = useState<Product[]>([]);
  const [marketplaces, setMarketplaces] = useState<Marketplace[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);

  // ============================================
  // UI States
  // ============================================

  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  const [quickFilters, setQuickFilters] = useState<QuickFiltersState>({
    profileShape: null,
    profileForm: null,
    profileActive: null,
    materialCategory: null,
  });

  // ============================================
  // Effects
  // ============================================

  // Load catalog on mount
  useEffect(() => {
    if (!catalogLoaded) {
      loadCatalog();
    }
  }, [loadCatalog, catalogLoaded]);

  // Load products on mount
  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    const [productsData, marketplacesData] = await Promise.all([
      getProducts(),
      getMarketplaces(),
    ]);
    setProducts(productsData);
    setMarketplaces(marketplacesData);
    setProductsLoading(false);
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // Clear action result after 3 seconds
  useEffect(() => {
    if (actionResult) {
      const timer = setTimeout(() => setActionResult(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [actionResult]);

  // ============================================
  // Modal Helpers
  // ============================================

  const isAnyModalOpen = useCallback(() => {
    return (
      editProfileModal.isOpen ||
      editMaterialModal.isOpen ||
      createProfileModal ||
      createMaterialModal ||
      deleteModal.isOpen ||
      bulkDeleteModal.isOpen ||
      createProductModal.isOpen ||
      editProductModal.isOpen ||
      importUrlModal ||
      deleteProductModal.isOpen ||
      createDomainModal ||
      editDomainModal.isOpen ||
      deleteDomainModal.isOpen ||
      createPresetModal ||
      editPresetModal.isOpen ||
      deletePresetModal.isOpen ||
      showShortcutsHelp
    );
  }, [
    editProfileModal.isOpen,
    editMaterialModal.isOpen,
    createProfileModal,
    createMaterialModal,
    deleteModal.isOpen,
    bulkDeleteModal.isOpen,
    createProductModal.isOpen,
    editProductModal.isOpen,
    importUrlModal,
    deleteProductModal.isOpen,
    createDomainModal,
    editDomainModal.isOpen,
    deleteDomainModal.isOpen,
    createPresetModal,
    editPresetModal.isOpen,
    deletePresetModal.isOpen,
    showShortcutsHelp,
  ]);

  const closeAllModals = useCallback(() => {
    setEditProfileModal({ isOpen: false, data: null });
    setEditMaterialModal({ isOpen: false, data: null });
    setCreateProfileModal(false);
    setCreateMaterialModal(false);
    setDeleteModal({ isOpen: false, itemType: 'profile', item: null });
    setBulkDeleteModal({ isOpen: false, itemType: 'profile', ids: [] });
    setCreateProductModal({ isOpen: false });
    setEditProductModal({ isOpen: false, data: null });
    setImportUrlModal(false);
    setDeleteProductModal({ isOpen: false, data: null });
    setCreateDomainModal(false);
    setEditDomainModal({ isOpen: false, data: null });
    setDeleteDomainModal({ isOpen: false, data: null });
    setCreatePresetModal(false);
    setEditPresetModal({ isOpen: false, data: null });
    setDeletePresetModal({ isOpen: false, data: null });
    setShowShortcutsHelp(false);
  }, []);

  // ============================================
  // Keyboard Shortcuts
  // ============================================

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger shortcuts when typing in inputs
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        // Allow Escape to close modals even in inputs
        if (e.key === 'Escape') {
          closeAllModals();
        }
        return;
      }

      // Escape closes all modals
      if (e.key === 'Escape') {
        closeAllModals();
        return;
      }

      // Don't trigger other shortcuts if a modal is open
      if (isAnyModalOpen()) return;

      // ? - Show shortcuts help
      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setShowShortcutsHelp(true);
        return;
      }

      // r - Refresh catalog
      if (e.key === 'r' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        refreshCatalog();
        return;
      }

      // Number keys 1-5 for section navigation
      const sectionMap: Record<string, string> = {
        '1': 'Profiles',
        '2': 'Materials',
        '3': 'Domains',
        '4': 'Connector Presets',
        '5': 'Products',
      };

      if (sectionMap[e.key]) {
        e.preventDefault();
        scrollToSection(sectionMap[e.key]);
        return;
      }

      // n - New Profile
      if (e.key === 'n' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setCreateProfileModal(true);
        return;
      }

      // m - New Material
      if (e.key === 'm' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setCreateMaterialModal(true);
        return;
      }

      // d - New Domain
      if (e.key === 'd' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setCreateDomainModal(true);
        return;
      }

      // p - New Preset
      if (e.key === 'p' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setCreatePresetModal(true);
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAnyModalOpen, closeAllModals, refreshCatalog]);

  // ============================================
  // Profile Handlers
  // ============================================

  const handleEditProfile = useCallback((profile: Profile) => {
    setEditProfileModal({ isOpen: true, data: profile });
  }, []);

  const handleDeleteProfile = useCallback((profile: Profile) => {
    setDeleteModal({ isOpen: true, itemType: 'profile', item: profile });
  }, []);

  const handleDuplicateProfile = useCallback(async (profile: Profile) => {
    setActionLoading(true);
    const result = await createProfile({
      code: `${profile.code}_copy`,
      nameI18n: {
        ...profile.nameI18n,
        en: `${profile.nameI18n.en || profile.code} (Copy)`,
        ru: profile.nameI18n.ru ? `${profile.nameI18n.ru} (Копия)` : undefined,
      },
      shape: profile.shape,
      form: profile.form,
      outerDiameter: profile.outerDiameter,
      innerDiameter: profile.innerDiameter,
      wallThickness: profile.wallThickness,
      width: profile.width,
      height: profile.height,
      sides: profile.sides,
      domain: profile.domain,
      isActive: profile.isActive,
      sortOrder: profile.sortOrder,
      tags: profile.tags,
      unitSystem: profile.unitSystem,
      isStandard: false,
    });
    setActionLoading(false);
    if (result.success) {
      setActionResult({ type: 'success', message: 'Profile duplicated successfully' });
      refreshCatalog();
    } else {
      setActionResult({ type: 'error', message: result.error || 'Failed to duplicate profile' });
    }
  }, [refreshCatalog]);

  const handleAddProfile = useCallback(() => {
    setCreateProfileModal(true);
  }, []);

  const handleCreateProfile = useCallback(async (data: Partial<Profile>) => {
    setActionLoading(true);
    const result = await createProfile({
      code: data.code || '',
      nameI18n: data.nameI18n || { en: '', ru: '' },
      shape: data.shape || 'round',
      form: data.form || 'solid',
      outerDiameter: data.outerDiameter,
      innerDiameter: data.innerDiameter,
      wallThickness: data.wallThickness,
      width: data.width,
      height: data.height,
      sides: data.sides,
      domain: data.domain,
      isActive: data.isActive ?? true,
      sortOrder: data.sortOrder ?? 0,
      tags: data.tags ?? [],
      unitSystem: data.unitSystem ?? 'metric',
      isStandard: data.isStandard ?? false,
    });
    setActionLoading(false);

    if (result.success) {
      setActionResult({ type: 'success', message: 'Profile created successfully' });
      setCreateProfileModal(false);
      refreshCatalog();
    } else {
      setActionResult({ type: 'error', message: result.error || 'Failed to create profile' });
    }
  }, [refreshCatalog]);

  const handleSaveProfile = useCallback(async (updates: Partial<Profile>) => {
    if (!editProfileModal.data) return;

    setActionLoading(true);
    const result = await updateProfile(editProfileModal.data.id, updates);
    setActionLoading(false);

    if (result.success) {
      setActionResult({ type: 'success', message: 'Profile updated successfully' });
      setEditProfileModal({ isOpen: false, data: null });
      refreshCatalog();
    } else {
      setActionResult({ type: 'error', message: result.error || 'Failed to update profile' });
    }
  }, [editProfileModal.data, refreshCatalog]);

  const handleBulkDeleteProfiles = useCallback((ids: string[]) => {
    setBulkDeleteModal({ isOpen: true, itemType: 'profile', ids });
  }, []);

  const handleExportProfiles = useCallback(() => {
    const count = exportProfilesService(profiles);
    setActionResult({ type: 'success', message: `Exported ${count} profiles` });
  }, [profiles]);

  const handleImportProfiles = useCallback(async (data: Profile[]) => {
    setActionLoading(true);
    const result = await importProfilesService(data);
    setActionLoading(false);

    if (result.failCount === 0) {
      setActionResult({ type: 'success', message: `Imported ${result.successCount} profiles` });
    } else {
      setActionResult({ type: 'error', message: `Imported ${result.successCount}, failed ${result.failCount}` });
    }
    refreshCatalog();
  }, [refreshCatalog]);

  // ============================================
  // Material Handlers
  // ============================================

  const handleEditMaterial = useCallback((material: Material) => {
    setEditMaterialModal({ isOpen: true, data: material });
  }, []);

  const handleDeleteMaterial = useCallback((material: Material) => {
    setDeleteModal({ isOpen: true, itemType: 'material', item: material });
  }, []);

  const handleDuplicateMaterial = useCallback(async (material: Material) => {
    setActionLoading(true);
    const result = await createMaterial({
      code: `${material.code}_copy`,
      nameI18n: {
        ...material.nameI18n,
        en: `${material.nameI18n.en || material.code} (Copy)`,
        ru: material.nameI18n.ru ? `${material.nameI18n.ru} (Копия)` : undefined,
      },
      category: material.category,
      subcategory: material.subcategory,
      descriptionI18n: material.descriptionI18n,
      defaultColor: material.defaultColor,
      textureUrl: material.textureUrl,
      density: material.density,
      tensileStrength: material.tensileStrength,
      elasticModulus: material.elasticModulus,
      thermalExpansion: material.thermalExpansion,
      isPrintable: material.isPrintable,
      isActive: material.isActive,
    });
    setActionLoading(false);
    if (result.success) {
      setActionResult({ type: 'success', message: 'Material duplicated successfully' });
      refreshCatalog();
    } else {
      setActionResult({ type: 'error', message: result.error || 'Failed to duplicate material' });
    }
  }, [refreshCatalog]);

  const handleAddMaterial = useCallback(() => {
    setCreateMaterialModal(true);
  }, []);

  const handleCreateMaterial = useCallback(async (data: Partial<Material>) => {
    setActionLoading(true);
    const result = await createMaterial({
      code: data.code || '',
      nameI18n: data.nameI18n || { en: '', ru: '' },
      category: data.category || 'other',
      subcategory: data.subcategory,
      descriptionI18n: data.descriptionI18n,
      density: data.density,
      tensileStrength: data.tensileStrength,
      elasticModulus: data.elasticModulus,
      thermalExpansion: data.thermalExpansion,
      defaultColor: data.defaultColor || '#808080',
      textureUrl: data.textureUrl,
      isPrintable: data.isPrintable ?? false,
      isActive: data.isActive ?? true,
    });
    setActionLoading(false);

    if (result.success) {
      setActionResult({ type: 'success', message: 'Material created successfully' });
      setCreateMaterialModal(false);
      refreshCatalog();
    } else {
      setActionResult({ type: 'error', message: result.error || 'Failed to create material' });
    }
  }, [refreshCatalog]);

  const handleSaveMaterial = useCallback(async (updates: Partial<Material>) => {
    if (!editMaterialModal.data) return;

    setActionLoading(true);
    const result = await updateMaterial(editMaterialModal.data.id, updates);
    setActionLoading(false);

    if (result.success) {
      setActionResult({ type: 'success', message: 'Material updated successfully' });
      setEditMaterialModal({ isOpen: false, data: null });
      refreshCatalog();
    } else {
      setActionResult({ type: 'error', message: result.error || 'Failed to update material' });
    }
  }, [editMaterialModal.data, refreshCatalog]);

  const handleBulkDeleteMaterials = useCallback((ids: string[]) => {
    setBulkDeleteModal({ isOpen: true, itemType: 'material', ids });
  }, []);

  const handleExportMaterials = useCallback(() => {
    const count = exportMaterialsService(materials);
    setActionResult({ type: 'success', message: `Exported ${count} materials` });
  }, [materials]);

  const handleImportMaterials = useCallback(async (data: Material[]) => {
    setActionLoading(true);
    const result = await importMaterialsService(data);
    setActionLoading(false);

    if (result.failCount === 0) {
      setActionResult({ type: 'success', message: `Imported ${result.successCount} materials` });
    } else {
      setActionResult({ type: 'error', message: `Imported ${result.successCount}, failed ${result.failCount}` });
    }
    refreshCatalog();
  }, [refreshCatalog]);

  // ============================================
  // Domain Handlers
  // ============================================

  const handleAddDomain = useCallback(() => {
    setCreateDomainModal(true);
  }, []);

  const handleEditDomain = useCallback((domain: Domain) => {
    setEditDomainModal({ isOpen: true, data: domain });
  }, []);

  const handleDeleteDomain = useCallback((domain: Domain) => {
    setDeleteDomainModal({ isOpen: true, data: domain });
  }, []);

  const handleDuplicateDomain = useCallback(async (domain: Domain) => {
    setActionLoading(true);
    const result = await createDomain({
      code: `${domain.code}_copy`,
      nameI18n: {
        ...domain.nameI18n,
        en: `${domain.nameI18n.en || domain.code} (Copy)`,
        ru: domain.nameI18n.ru ? `${domain.nameI18n.ru} (Копия)` : undefined,
      },
      descriptionI18n: domain.descriptionI18n,
      icon: domain.icon,
      defaultProfileId: domain.defaultProfileId,
      isActive: domain.isActive,
      sortOrder: domain.sortOrder,
    });
    setActionLoading(false);
    if (result.success) {
      setActionResult({ type: 'success', message: 'Domain duplicated successfully' });
      refreshCatalog();
    } else {
      setActionResult({ type: 'error', message: result.error || 'Failed to duplicate domain' });
    }
  }, [refreshCatalog]);

  const handleCreateDomain = useCallback(async (data: Omit<Domain, 'id' | 'createdAt'>) => {
    setActionLoading(true);
    const result = await createDomain(data);
    setActionLoading(false);

    if (result.success) {
      setActionResult({ type: 'success', message: 'Domain created successfully' });
      setCreateDomainModal(false);
      refreshCatalog();
    } else {
      setActionResult({ type: 'error', message: result.error || 'Failed to create domain' });
    }
  }, [refreshCatalog]);

  const handleSaveDomain = useCallback(async (updates: Partial<Domain>) => {
    if (!editDomainModal.data) return;

    setActionLoading(true);
    const result = await updateDomain(editDomainModal.data.id, updates);
    setActionLoading(false);

    if (result.success) {
      setActionResult({ type: 'success', message: 'Domain updated successfully' });
      setEditDomainModal({ isOpen: false, data: null });
      refreshCatalog();
    } else {
      setActionResult({ type: 'error', message: result.error || 'Failed to update domain' });
    }
  }, [editDomainModal.data, refreshCatalog]);

  const handleConfirmDeleteDomain = useCallback(async () => {
    if (!deleteDomainModal.data) return;

    setActionLoading(true);
    const result = await deleteDomain(deleteDomainModal.data.id);
    setActionLoading(false);

    if (result.success) {
      setActionResult({ type: 'success', message: 'Domain deleted successfully' });
      setDeleteDomainModal({ isOpen: false, data: null });
      refreshCatalog();
    } else {
      setActionResult({ type: 'error', message: result.error || 'Failed to delete domain' });
    }
  }, [deleteDomainModal.data, refreshCatalog]);

  const handleBulkDeleteDomains = useCallback((ids: string[]) => {
    setBulkDeleteModal({ isOpen: true, itemType: 'domain', ids });
  }, []);

  const handleExportDomains = useCallback(() => {
    const count = exportDomainsService(domains);
    setActionResult({ type: 'success', message: `Exported ${count} domains` });
  }, [domains]);

  const handleImportDomains = useCallback(async (data: Domain[]) => {
    setActionLoading(true);
    const result = await importDomainsService(data);
    setActionLoading(false);

    if (result.failCount === 0) {
      setActionResult({ type: 'success', message: `Imported ${result.successCount} domains` });
    } else {
      setActionResult({ type: 'error', message: `Imported ${result.successCount}, failed ${result.failCount}` });
    }
    refreshCatalog();
  }, [refreshCatalog]);

  // ============================================
  // Preset Handlers
  // ============================================

  const handleAddPreset = useCallback(() => {
    setCreatePresetModal(true);
  }, []);

  const handleEditPreset = useCallback((preset: ProfileConnectorPreset) => {
    setEditPresetModal({ isOpen: true, data: preset });
  }, []);

  const handleDeletePreset = useCallback((preset: ProfileConnectorPreset) => {
    setDeletePresetModal({ isOpen: true, data: preset });
  }, []);

  const handleCreatePreset = useCallback(async (data: Omit<ProfileConnectorPreset, 'id' | 'createdAt' | 'updatedAt'>) => {
    setActionLoading(true);
    const result = await createConnectorPreset(data);
    setActionLoading(false);

    if (result.success) {
      setActionResult({ type: 'success', message: 'Connector Preset created successfully' });
      setCreatePresetModal(false);
      refreshCatalog();
    } else {
      setActionResult({ type: 'error', message: result.error || 'Failed to create connector preset' });
    }
  }, [refreshCatalog]);

  const handleSavePreset = useCallback(async (updates: Partial<ProfileConnectorPreset>) => {
    if (!editPresetModal.data) return;

    setActionLoading(true);
    const result = await updateConnectorPreset(editPresetModal.data.id, updates);
    setActionLoading(false);

    if (result.success) {
      setActionResult({ type: 'success', message: 'Connector Preset updated successfully' });
      setEditPresetModal({ isOpen: false, data: null });
      refreshCatalog();
    } else {
      setActionResult({ type: 'error', message: result.error || 'Failed to update connector preset' });
    }
  }, [editPresetModal.data, refreshCatalog]);

  const handleConfirmDeletePreset = useCallback(async () => {
    if (!deletePresetModal.data) return;

    setActionLoading(true);
    const result = await deleteConnectorPreset(deletePresetModal.data.id);
    setActionLoading(false);

    if (result.success) {
      setActionResult({ type: 'success', message: 'Connector Preset deleted successfully' });
      setDeletePresetModal({ isOpen: false, data: null });
      refreshCatalog();
    } else {
      setActionResult({ type: 'error', message: result.error || 'Failed to delete connector preset' });
    }
  }, [deletePresetModal.data, refreshCatalog]);

  const handleBulkDeletePresets = useCallback((ids: string[]) => {
    setBulkDeleteModal({ isOpen: true, itemType: 'preset', ids });
  }, []);

  const handleExportPresets = useCallback(() => {
    const count = exportPresetsService(connectorPresets);
    setActionResult({ type: 'success', message: `Exported ${count} presets` });
  }, [connectorPresets]);

  const handleImportPresets = useCallback(async (data: ProfileConnectorPreset[]) => {
    setActionLoading(true);
    const result = await importPresetsService(data);
    setActionLoading(false);

    if (result.failCount === 0) {
      setActionResult({ type: 'success', message: `Imported ${result.successCount} presets` });
    } else {
      setActionResult({ type: 'error', message: `Imported ${result.successCount}, failed ${result.failCount}` });
    }
    refreshCatalog();
  }, [refreshCatalog]);

  // ============================================
  // Product Handlers
  // ============================================

  const handleAddProduct = useCallback(() => {
    setCreateProductModal({ isOpen: true });
  }, []);

  const handleImportUrl = useCallback(() => {
    setImportUrlModal(true);
  }, []);

  const handleEditProduct = useCallback((product: Product) => {
    setEditProductModal({ isOpen: true, data: product });
  }, []);

  const handleDeleteProduct = useCallback((product: Product) => {
    setDeleteProductModal({ isOpen: true, data: product });
  }, []);

  const handleCreateProduct = useCallback(async (
    data: Partial<Product>,
    price?: { amount: number; currency: string },
    profileId?: string,
    materialId?: string
  ) => {
    setActionLoading(true);

    // Profile and Material are required to create MaterialProfile link
    if (!profileId || !materialId) {
      setActionLoading(false);
      setActionResult({ type: 'error', message: 'Profile and Material are required to create a product' });
      return;
    }

    // Find or create MaterialProfile
    const mpResult = await findOrCreateMaterialProfile(profileId, materialId);
    if (!mpResult.success || !mpResult.id) {
      setActionLoading(false);
      setActionResult({ type: 'error', message: mpResult.error || 'Failed to create material profile link' });
      return;
    }
    const materialProfileId = mpResult.id;

    const result = await createProduct({
      name: data.name || '',
      url: data.url || '',
      externalId: data.externalId || '',
      marketplaceId: data.marketplaceId || '',
      materialProfileId,
      description: data.description,
      imageUrls: data.imageUrls || [],
      thumbnailUrl: data.thumbnailUrl,
      lengthMm: data.lengthMm,
      packQuantity: data.packQuantity || 1,
      status: data.status || 'active',
    });
    setActionLoading(false);

    if (result.success) {
      // Add price if provided
      if (price && result.id) {
        await addProductPrice(result.id, price.amount, price.currency);
      }
      const msg = materialProfileId
        ? 'Product created and linked to profile+material'
        : 'Product created successfully';
      setActionResult({ type: 'success', message: msg });
      setCreateProductModal({ isOpen: false });
      loadProducts();
    } else {
      setActionResult({ type: 'error', message: result.error || 'Failed to create product' });
    }
  }, [loadProducts]);

  const handleSaveProduct = useCallback(async (id: string, data: Partial<Product>) => {
    setActionLoading(true);
    const result = await updateProduct(id, data);
    setActionLoading(false);

    if (result.success) {
      setActionResult({ type: 'success', message: 'Product updated successfully' });
      setEditProductModal({ isOpen: false, data: null });
      loadProducts();
    } else {
      setActionResult({ type: 'error', message: result.error || 'Failed to update product' });
    }
  }, [loadProducts]);

  const handleConfirmDeleteProduct = useCallback(async () => {
    if (!deleteProductModal.data) return;

    setActionLoading(true);
    const result = await deleteProduct(deleteProductModal.data.id);
    setActionLoading(false);

    if (result.success) {
      setActionResult({ type: 'success', message: 'Product deleted successfully' });
      setDeleteProductModal({ isOpen: false, data: null });
      loadProducts();
    } else {
      setActionResult({ type: 'error', message: result.error || 'Failed to delete product' });
    }
  }, [deleteProductModal.data, loadProducts]);

  const handleParseUrl = useCallback(async (url: string) => {
    setActionLoading(true);
    const result = await parseProductFromUrl(url);
    setActionLoading(false);

    if (result.success && result.product) {
      // Close import modal and open create modal with pre-filled data
      setImportUrlModal(false);

      // Detect marketplace code from URL
      let marketplaceCode = 'unknown';
      try {
        const hostname = new URL(url).hostname.toLowerCase();
        if (hostname.includes('ozon')) marketplaceCode = 'ozon';
        else if (hostname.includes('wildberries')) marketplaceCode = 'wildberries';
        else if (hostname.includes('amazon.com')) marketplaceCode = 'amazon_us';
        else if (hostname.includes('amazon.de')) marketplaceCode = 'amazon_de';
        else if (hostname.includes('amazon')) marketplaceCode = 'amazon_us';
        else if (hostname.includes('aliexpress')) marketplaceCode = 'aliexpress';
        else if (hostname.includes('market.yandex')) marketplaceCode = 'yandex_market';
      } catch { /* ignore */ }

      // Open CreateProductModal with parsed data
      setCreateProductModal({
        isOpen: true,
        initialData: {
          url,
          externalId: result.product.externalId,
          marketplaceCode,
          name: result.product.name,
          price: result.price?.amount,
          currency: result.price?.currency,
        }
      });

      setActionResult({
        type: 'success',
        message: `Detected: ${marketplaceCode.toUpperCase()} product ID: ${result.product.externalId || 'unknown'}. Fill remaining fields.`
      });
    } else {
      setActionResult({ type: 'error', message: result.error || 'Failed to parse URL' });
    }
  }, []);

  // ============================================
  // Generic Handlers
  // ============================================

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteModal.item) return;

    setActionLoading(true);

    let result;
    if (deleteModal.itemType === 'profile') {
      result = await deleteProfile(deleteModal.item.id);
    } else {
      result = await deleteMaterial(deleteModal.item.id);
    }

    setActionLoading(false);

    if (result.success) {
      setActionResult({ type: 'success', message: `${deleteModal.itemType} deleted successfully` });
      setDeleteModal({ isOpen: false, itemType: 'profile', item: null });
      refreshCatalog();
    } else {
      setActionResult({ type: 'error', message: result.error || `Failed to delete ${deleteModal.itemType}` });
    }
  }, [deleteModal.item, deleteModal.itemType, refreshCatalog]);

  const handleConfirmBulkDelete = useCallback(async () => {
    const { itemType, ids } = bulkDeleteModal;
    setActionLoading(true);

    let successCount = 0;
    let failCount = 0;

    for (const id of ids) {
      let result;
      switch (itemType) {
        case 'profile':
          result = await deleteProfile(id);
          break;
        case 'material':
          result = await deleteMaterial(id);
          break;
        case 'preset':
          result = await deleteConnectorPreset(id);
          break;
        case 'domain':
          result = await deleteDomain(id);
          break;
        default:
          result = { success: false };
      }
      if (result.success) {
        successCount++;
      } else {
        failCount++;
      }
    }

    setActionLoading(false);
    setBulkDeleteModal({ isOpen: false, itemType: 'profile', ids: [] });

    if (failCount === 0) {
      setActionResult({ type: 'success', message: `Deleted ${successCount} items` });
    } else {
      setActionResult({ type: 'error', message: `Deleted ${successCount}, failed ${failCount}` });
    }
    refreshCatalog();
  }, [bulkDeleteModal, refreshCatalog]);

  // ============================================
  // Utilities
  // ============================================

  const scrollToSection = useCallback((sectionTitle: string) => {
    const section = Array.from(document.querySelectorAll('h3')).find(
      h => h.textContent?.includes(sectionTitle)
    );
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  // ============================================
  // Return Controller
  // ============================================

  return {
    // Store data
    profiles,
    materials,
    catalogLoading,
    catalogError,

    // Products data
    products,
    marketplaces,
    productsLoading,
    loadProducts,

    // Action state
    actionLoading,
    actionResult,
    setActionResult,

    // Quick filters
    quickFilters,
    setQuickFilters,

    // Keyboard shortcuts
    showShortcutsHelp,
    setShowShortcutsHelp,

    // Modal states
    modals: {
      editProfile: { isOpen: editProfileModal.isOpen, data: editProfileModal.data },
      createProfile: createProfileModal,
      editMaterial: { isOpen: editMaterialModal.isOpen, data: editMaterialModal.data },
      createMaterial: createMaterialModal,
      delete: deleteModal,
      bulkDelete: bulkDeleteModal,
      createProduct: createProductModal,
      editProduct: { isOpen: editProductModal.isOpen, data: editProductModal.data },
      deleteProduct: { isOpen: deleteProductModal.isOpen, data: deleteProductModal.data },
      importUrl: importUrlModal,
      createDomain: createDomainModal,
      editDomain: { isOpen: editDomainModal.isOpen, data: editDomainModal.data },
      deleteDomain: { isOpen: deleteDomainModal.isOpen, data: deleteDomainModal.data },
      createPreset: createPresetModal,
      editPreset: { isOpen: editPresetModal.isOpen, data: editPresetModal.data },
      deletePreset: { isOpen: deletePresetModal.isOpen, data: deletePresetModal.data },
    },

    // Modal actions
    closeAllModals,
    isAnyModalOpen,

    // Profile handlers
    handleEditProfile,
    handleDeleteProfile,
    handleDuplicateProfile,
    handleAddProfile,
    handleCreateProfile,
    handleSaveProfile,
    handleBulkDeleteProfiles,
    handleExportProfiles,
    handleImportProfiles,

    // Material handlers
    handleEditMaterial,
    handleDeleteMaterial,
    handleDuplicateMaterial,
    handleAddMaterial,
    handleCreateMaterial,
    handleSaveMaterial,
    handleBulkDeleteMaterials,
    handleExportMaterials,
    handleImportMaterials,

    // Domain handlers
    handleAddDomain,
    handleEditDomain,
    handleDeleteDomain,
    handleDuplicateDomain,
    handleCreateDomain,
    handleSaveDomain,
    handleConfirmDeleteDomain,
    handleBulkDeleteDomains,
    handleExportDomains,
    handleImportDomains,

    // Preset handlers
    handleAddPreset,
    handleEditPreset,
    handleDeletePreset,
    handleCreatePreset,
    handleSavePreset,
    handleConfirmDeletePreset,
    handleBulkDeletePresets,
    handleExportPresets,
    handleImportPresets,

    // Product handlers
    handleAddProduct,
    handleImportUrl,
    handleEditProduct,
    handleDeleteProduct,
    handleCreateProduct,
    handleSaveProduct,
    handleConfirmDeleteProduct,
    handleParseUrl,

    // Generic handlers
    handleConfirmDelete,
    handleConfirmBulkDelete,

    // Utilities
    scrollToSection,
    refreshCatalog,
  };
}

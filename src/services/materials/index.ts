/**
 * Materials Service - Barrel Export
 *
 * Modular materials service split into domain-focused modules.
 * Original monolith: materialsService.ts (1744 lines)
 * Now: 10 focused modules (~150-250 lines each)
 */

// Core utilities
export { getLocalizedText, getCurrentLanguage } from './client';
export { toCamelCase, toCamelCaseArray, toSnakeCase } from './mappers';

// Profiles & Materials (read operations)
export {
  getMaterials,
  getMaterialById,
  getProfiles,
  getProfileById,
  getProfileByCode,
  getProfileGroups,
  getProfilesByGroup,
} from './profilesApi';

// Domains
export {
  getDomains,
  getProfilesForDomain,
  getProfileTemplates,
} from './domainsApi';

// End Types
export {
  getEndTypes,
  getEndTypesForProfile,
} from './endTypesApi';

// Products & Marketplaces
export {
  getProducts,
  getProductsForProfile,
  getMarketplaces,
  parseProductFromUrl,
} from './productsApi';

// User Data (favorites, recent, custom profiles)
export {
  getUserFavoriteProfiles,
  addFavoriteProfile,
  removeFavoriteProfile,
  getUserRecentProfiles,
  updateRecentProfile,
  getUserCustomProfiles,
  createCustomProfile,
  deleteCustomProfile,
} from './userDataApi';

// Geo (countries, marketplace routing)
export {
  getCountries,
  getMarketplaceForCountry,
  detectGeoContext,
} from './geoApi';

// BOM (Bill of Materials)
export {
  calculateBOM,
  getMaterialProfiles,
  findOrCreateMaterialProfile,
} from './bomApi';

// Connector Presets
export {
  getConnectorPresets,
  getDefaultConnectorPreset,
  createConnectorPreset,
  updateConnectorPreset,
  deleteConnectorPreset,
  // Legacy aliases
  getConnectorPreset,
  getConnectorPresetsForProfile,
  getAllConnectorPresets,
} from './connectorPresetsApi';

// Admin CRUD operations
export {
  // Profiles
  createProfile,
  updateProfile,
  deleteProfile,
  // Materials
  createMaterial,
  updateMaterial,
  deleteMaterial,
  // End Types
  createEndType,
  updateEndType,
  deleteEndType,
  // Domains
  createDomain,
  updateDomain,
  deleteDomain,
  // Products
  createProduct,
  updateProduct,
  deleteProduct,
  addProductPrice,
} from './adminApi';

/**
 * Materials Catalog Types
 *
 * Complete type definitions for the NodePrint materials system.
 *
 * @ai-index
 * @generated 2026-01-20
 *
 * | Section                    | Line | End  |
 * |---------------------------|------|------|
 * | enums                     |   20 |   75 |
 * | i18n                      |   77 |   85 |
 * | materials                 |   87 |  120 |
 * | profiles                  |  122 |  195 |
 * | connector-presets         |  197 |  235 |
 * | end-types                 |  237 |  280 |
 * | domains                   |  282 |  320 |
 * | geo-marketplaces          |  322 |  385 |
 * | products                  |  387 |  455 |
 * | agent                     |  457 |  530 |
 * | user-data                 |  532 |  575 |
 * | api-params                |  577 |  650 |
 * | store-state               |  652 |  720 |
 */

// ============================================
// SECTION: enums
// ============================================

export type ProfileShape =
  | 'round'
  | 'square'
  | 'rectangular'
  | 'polygon'
  | 'c_channel'
  | 'l_angle'
  | 'i_beam'
  | 't_beam'
  | 'custom';

export type ProfileForm = 'solid' | 'tube';

/** Shape of rod end */
export type EndShape = 'flat' | 'rounded' | 'pointed';

/** Which sides have the end treatment */
export type EndSides = 'none' | 'one' | 'both';

/** @deprecated Use EndShape instead */
export type EndTypeCategory =
  | 'cap'
  | 'plug'
  | 'foot'
  | 'wheel'
  | 'hook'
  | 'bracket'
  | 'adapter'
  | 'custom';

export type ConnectorType = 'rigid' | 'hinge' | 'ball' | 'arc';

export type UnitSystem = 'metric' | 'imperial';

export type ProductStatus =
  | 'active'
  | 'out_of_stock'
  | 'discontinued'
  | 'pending_review';

export type AgentToolStatus = 'active' | 'deprecated' | 'testing';

export type AgentSessionStatus =
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type MaterialCategory =
  | 'wood'
  | 'metal'
  | 'plastic'
  | 'composite'
  | 'other';

// ============================================
// SECTION: i18n
// ============================================

/**
 * Localized text object
 *
 * Supported languages: en (required), ru, de, fr, es, zh, ja
 * See src/constants/i18n.ts for the full list
 *
 * EN is always required as the fallback language.
 * Other languages are optional.
 */
export interface I18nText {
  /** English - REQUIRED (fallback for all languages) */
  en: string;
  /** Russian */
  ru?: string;
  /** German */
  de?: string;
  /** French */
  fr?: string;
  /** Spanish */
  es?: string;
  /** Chinese */
  zh?: string;
  /** Japanese */
  ja?: string;
  /** Allow additional languages */
  [lang: string]: string | undefined;
}

// ============================================
// SECTION: materials
// ============================================

/** Material (physical substance) */
export interface Material {
  id: string;
  code: string;
  nameI18n: I18nText;
  descriptionI18n?: I18nText;

  // Category
  category: MaterialCategory;
  subcategory?: string;

  // Physical properties
  density?: number; // g/cm³
  tensileStrength?: number; // MPa
  elasticModulus?: number; // GPa
  thermalExpansion?: number; // 1/K

  // Visual
  defaultColor: string;
  textureUrl?: string;

  // Flags
  isPrintable: boolean;
  isActive: boolean;

  createdAt: string;
  updatedAt: string;
}

// ============================================
// SECTION: profiles
// ============================================

/** Profile (geometric cross-section) */
export interface Profile {
  id: string;
  code: string;
  nameI18n: I18nText;
  descriptionI18n?: I18nText;

  // Geometry
  shape: ProfileShape;
  form: ProfileForm;
  unitSystem: UnitSystem;

  // Dimensions (mm for metric)
  outerDiameter?: number;
  innerDiameter?: number;
  wallThickness?: number;
  width?: number;
  height?: number;
  sides?: number;

  // Custom shape
  customPath?: string;

  // Categorization
  domain?: string;
  tags: string[];

  // Versioning
  version: number;
  deprecatedAt?: string;
  successorId?: string;

  // Flags
  isStandard: boolean;
  isActive: boolean;
  sortOrder: number;

  createdAt: string;
  updatedAt: string;
}

/** Profile group (manufacturer/series) */
export interface ProfileGroup {
  id: string;
  code: string;
  nameI18n: I18nText;
  descriptionI18n?: I18nText;

  manufacturer?: string;
  series?: string;
  logoUrl?: string;

  isActive: boolean;
  sortOrder: number;
  createdAt: string;
}

/** Material-Profile combination */
export interface MaterialProfile {
  id: string;
  materialId: string;
  profileId: string;

  isStandard: boolean;
  availabilityNoteI18n?: I18nText;

  recommendedTolerance?: number;
  maxSpanLength?: number;

  // Joined data
  material?: Material;
  profile?: Profile;

  createdAt: string;
}

// ============================================
// SECTION: connector-presets
// ============================================

/** Connector preset for a profile */
export interface ProfileConnectorPreset {
  id: string;
  profileId: string;
  connectorType: ConnectorType;

  // Port geometry
  insertionDepth: number;
  gripLength: number;
  neckLength: number;
  chamferEntry: number;
  chamferTransition: number;

  // Tolerances
  tolerance: number;
  interferenceFit: number;

  // Visual
  transitionType: 'chamfer' | 'fillet' | 'none';

  // Type-specific
  hingePinDiameter?: number;
  ballDiameter?: number;

  // Flags
  isDefault: boolean;
  notes?: string;

  createdAt: string;
  updatedAt: string;
}

// ============================================
// SECTION: end-types
// ============================================

/**
 * Product end configuration
 * Describes the end shape of rods/sticks as sold
 */
export interface ProductEndConfig {
  /** Shape of the end: flat, rounded, or pointed */
  shape: EndShape;
  /** Which sides have this end treatment */
  sides: EndSides;
  /** Length of taper in mm (for pointed/rounded ends) */
  taperLengthMm?: number;
}

/**
 * @deprecated Old end type model - kept for migration
 * Use ProductEndConfig instead
 */
export interface EndType {
  id: string;
  code: string;
  nameI18n: I18nText;
  descriptionI18n?: I18nText;

  category: EndTypeCategory;

  // Geometry
  length?: number;
  insertionDepth?: number;

  // Visual
  thumbnailUrl?: string;
  modelUrl?: string;

  // Flags
  isPrintable: boolean;
  isActive: boolean;
  sortOrder: number;

  createdAt: string;
  updatedAt: string;
}

/**
 * @deprecated Old profile-endtype link - no longer used
 */
export interface ProfileEndType {
  id: string;
  profileId: string;
  endTypeId: string;

  tolerance: number;
  requiresGlue: boolean;

  // Joined
  endType?: EndType;

  createdAt: string;
}

// ============================================
// SECTION: domains
// ============================================

/** Application domain */
export interface Domain {
  id: string;
  code: string;
  nameI18n: I18nText;
  descriptionI18n?: I18nText;
  icon?: string;

  defaultProfileId?: string;

  isActive: boolean;
  sortOrder: number;
  createdAt: string;
}

/** Profile template */
export interface ProfileTemplate {
  id: string;
  code: string;
  nameI18n: I18nText;
  descriptionI18n?: I18nText;

  profiles: ProfileTemplateItem[];
  connectorConfig?: Record<string, unknown>;

  domainId?: string;
  tags: string[];

  thumbnailUrl?: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface ProfileTemplateItem {
  profileId: string;
  isDefault?: boolean;
  label?: string;
}

// ============================================
// SECTION: geo-marketplaces
// ============================================

/** Country */
export interface Country {
  code: string; // ISO 3166-1 alpha-2
  nameI18n: I18nText;
  currencyCode: string; // ISO 4217
  defaultLanguage: string;
  isActive: boolean;
}

/** Marketplace */
export interface Marketplace {
  id: string;
  code: string;
  name: string;

  countryCode?: string;
  region: string;

  apiBaseUrl?: string;
  apiType?: string;
  affiliateTag?: string;

  logoUrl?: string;

  isActive: boolean;
  priority: number;
  createdAt: string;
}

/** User's geo context */
export interface GeoContext {
  countryCode: string;
  currencyCode: string;
  language: string;
  marketplace?: Marketplace;
}

// ============================================
// SECTION: products
// ============================================

/** Product (real item for sale) */
export interface Product {
  id: string;

  /** Reference to MaterialProfile - required, every product must be linked to a material */
  materialProfileId: string;
  marketplaceId: string;

  externalId: string;
  name: string;
  description?: string;
  url: string;

  imageUrls: string[];
  thumbnailUrl?: string;

  lengthMm?: number;
  packQuantity: number;

  // End type (how the rod ends are shaped)
  endShape?: EndShape;      // flat, rounded, pointed
  endSides?: EndSides;      // none, one, both
  taperLengthMm?: number;   // length of point/rounding in mm

  status: ProductStatus;
  lastCheckedAt?: string;

  // Joined
  marketplace?: Marketplace;
  materialProfile?: MaterialProfile;
  currentPrice?: Price;

  createdAt: string;
  updatedAt: string;
}

/** Price record */
export interface Price {
  id: string;
  productId: string;

  price: number;
  currencyCode: string;

  priceUsd?: number;

  recordedAt: string;
  validUntil?: string;
}

/** Product analogue group */
export interface ProductAnalogue {
  id: string;
  analogueGroupId: string;
  productId: string;

  similarityScore?: number;

  verifiedBy?: string;
  verifiedAt?: string;

  // Joined
  product?: Product;

  createdAt: string;
}

// ============================================
// SECTION: agent
// ============================================

/** Agent tool definition */
export interface AgentTool {
  id: string;
  code: string;
  name: string;
  description?: string;

  handlerType: 'api' | 'scraper' | 'llm';
  config: Record<string, unknown>;

  inputSchema?: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;

  status: AgentToolStatus;

  rateLimitPerMinute: number;
  rateLimitPerDay: number;

  createdAt: string;
  updatedAt: string;
}

/** Agent session (task execution) */
export interface AgentSession {
  id: string;

  taskType: string;
  taskParams: Record<string, unknown>;

  status: AgentSessionStatus;
  startedAt: string;
  completedAt?: string;

  result?: Record<string, unknown>;
  errorMessage?: string;

  itemsProcessed: number;
  itemsCreated: number;
  itemsUpdated: number;

  initiatedBy?: string;

  // Joined
  logs?: AgentSessionLog[];

  createdAt: string;
}

/** Agent session log entry */
export interface AgentSessionLog {
  id: string;
  sessionId: string;

  level: 'debug' | 'info' | 'warn' | 'error';
  message: string;
  data?: Record<string, unknown>;

  toolId?: string;

  createdAt: string;
}

// ============================================
// SECTION: user-data
// ============================================

/** User's custom profile */
export interface UserCustomProfile {
  id: string;
  userId: string;

  code: string;
  nameI18n: I18nText;

  shape: ProfileShape;
  form: ProfileForm;

  outerDiameter?: number;
  innerDiameter?: number;
  wallThickness?: number;
  width?: number;
  height?: number;
  sides?: number;
  customPath?: string;

  isPublic: boolean;

  createdAt: string;
  updatedAt: string;
}

/** User's recent profile usage */
export interface UserRecentProfile {
  userId: string;
  profileId: string;
  usedAt: string;
  useCount: number;
}

// ============================================
// SECTION: api-params
// ============================================

/** Profile search/filter parameters */
export interface ProfileSearchParams {
  query?: string;
  shape?: ProfileShape;
  form?: ProfileForm;
  domain?: string;
  tags?: string[];
  materialId?: string;
  minDiameter?: number;
  maxDiameter?: number;
  limit?: number;
  offset?: number;
}

/** Product search parameters */
export interface ProductSearchParams {
  query?: string;
  materialProfileId?: string;
  marketplaceId?: string;
  countryCode?: string;
  minPrice?: number;
  maxPrice?: number;
  status?: ProductStatus;
  limit?: number;
  offset?: number;
}

/** Agent task parameters */
export interface AgentTaskParams {
  taskType: 'find_products' | 'update_prices' | 'deduplicate' | 'parse_url';
  params: Record<string, unknown>;
}

/** BOM calculation result */
export interface BOMResult {
  rods: BOMRodItem[];
  connectors: BOMConnectorItem[];
  endTypes: BOMEndTypeItem[];

  totals: {
    rodCount: number;
    totalRodLength: number;
    connectorCount: number;
    endTypeCount: number;
  };
}

export interface BOMRodItem {
  profileId: string;
  profile?: Profile;
  materialId?: string;
  material?: Material;

  lengths: number[];
  totalLength: number;
  quantity: number;
}

export interface BOMConnectorItem {
  nodeId: string;
  portCount: number;
  preset?: ProfileConnectorPreset;
}

export interface BOMEndTypeItem {
  endTypeId: string;
  endType?: EndType;
  quantity: number;
}

// ============================================
// SECTION: store-state
// ============================================

/** Materials store state */
export interface MaterialsState {
  // Catalog data
  materials: Material[];
  profiles: Profile[];
  profileGroups: ProfileGroup[];
  /** @deprecated No longer used - end types are now Product properties */
  endTypes: EndType[];
  domains: Domain[];
  materialProfiles: MaterialProfile[];
  connectorPresets: ProfileConnectorPreset[];

  // Selected items
  selectedProfileId: string | null;
  selectedMaterialId: string | null;

  // User data
  favoriteProfileIds: string[];
  recentProfileIds: string[];
  customProfiles: UserCustomProfile[];

  // Geo
  geoContext: GeoContext | null;

  // Products
  products: Product[];
  productsLoading: boolean;

  // Agent
  agentSessions: AgentSession[];
  activeSessionId: string | null;

  // Loading states
  catalogLoading: boolean;
  catalogLoaded: boolean;
  catalogError: string | null;

  // Search
  searchQuery: string;
  searchResults: Profile[];
  searchLoading: boolean;

  // Filters
  filters: ProfileSearchParams;
}

/** Materials store actions */
export interface MaterialsActions {
  // Catalog
  loadCatalog: () => Promise<void>;
  refreshCatalog: () => Promise<void>;

  // Profiles
  selectProfile: (id: string | null) => void;
  searchProfiles: (query: string) => Promise<void>;
  setFilters: (filters: Partial<ProfileSearchParams>) => void;

  // Materials
  selectMaterial: (id: string | null) => void;

  // Favorites
  addFavorite: (profileId: string) => Promise<void>;
  removeFavorite: (profileId: string) => Promise<void>;
  toggleFavorite: (profileId: string) => Promise<void>;

  // Recent
  addRecent: (profileId: string) => Promise<void>;

  // Custom profiles
  createCustomProfile: (profile: Omit<UserCustomProfile, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateCustomProfile: (id: string, updates: Partial<UserCustomProfile>) => Promise<void>;
  deleteCustomProfile: (id: string) => Promise<void>;

  // Products
  loadProducts: (params: ProductSearchParams) => Promise<void>;
  getProductsForProfile: (profileId: string) => Promise<Product[]>;

  // Agent
  startAgentTask: (params: AgentTaskParams) => Promise<string>;
  cancelAgentTask: (sessionId: string) => Promise<void>;
  getAgentSession: (sessionId: string) => Promise<AgentSession | null>;

  // BOM
  calculateBOM: (nodeIds: string[], edgeIds: string[]) => Promise<BOMResult>;

  // Connector presets
  getConnectorPreset: (profileId: string, connectorType?: ConnectorType) => Promise<ProfileConnectorPreset | null>;

  // Geo
  detectGeo: () => Promise<void>;
  setGeo: (countryCode: string) => Promise<void>;

  // Utils
  getLocalizedName: (item: { nameI18n: I18nText }) => string;
  getProfileById: (id: string) => Profile | undefined;
  getMaterialById: (id: string) => Material | undefined;
}

/** Full materials store */
export type MaterialsStore = MaterialsState & MaterialsActions;

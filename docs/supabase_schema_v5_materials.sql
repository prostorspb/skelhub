-- =====================================================
-- NodePrint Materials Catalog Schema v5
-- Full materials system with AI agent support
-- =====================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";  -- For embeddings/deduplication

-- =====================================================
-- SECTION 1: ENUMS
-- =====================================================

-- Profile shape types
CREATE TYPE profile_shape AS ENUM (
  'round',
  'square',
  'rectangular',
  'polygon',
  'c_channel',
  'l_angle',
  'i_beam',
  't_beam',
  'custom'
);

-- Profile form (solid vs hollow)
CREATE TYPE profile_form AS ENUM (
  'solid',
  'tube'
);

-- End type categories
CREATE TYPE end_type_category AS ENUM (
  'cap',           -- Simple end cap
  'plug',          -- Internal plug
  'foot',          -- Floor contact (rubber, felt)
  'wheel',         -- Caster wheel
  'hook',          -- Hanging hook
  'bracket',       -- Wall/surface mount
  'adapter',       -- Transition to different profile
  'custom'
);

-- Connector types for presets
CREATE TYPE connector_type AS ENUM (
  'rigid',
  'hinge',
  'ball',
  'arc'
);

-- Unit systems
CREATE TYPE unit_system AS ENUM (
  'metric',
  'imperial'
);

-- Product status
CREATE TYPE product_status AS ENUM (
  'active',
  'out_of_stock',
  'discontinued',
  'pending_review'
);

-- Agent tool status
CREATE TYPE agent_tool_status AS ENUM (
  'active',
  'deprecated',
  'testing'
);

-- Agent session status
CREATE TYPE agent_session_status AS ENUM (
  'running',
  'completed',
  'failed',
  'cancelled'
);

-- =====================================================
-- SECTION 2: CORE TABLES
-- =====================================================

-- Materials (wood, metal, plastic, etc.)
CREATE TABLE materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Basic info
  code TEXT UNIQUE NOT NULL,           -- 'wood_birch', 'steel_304', 'pla'
  name_i18n JSONB NOT NULL DEFAULT '{}', -- {"ru": "Берёза", "en": "Birch"}
  description_i18n JSONB DEFAULT '{}',

  -- Category hierarchy
  category TEXT NOT NULL,              -- 'wood', 'metal', 'plastic', 'composite'
  subcategory TEXT,                    -- 'hardwood', 'stainless', 'filament'

  -- Physical properties
  density DECIMAL(8,3),                -- g/cm³
  tensile_strength DECIMAL(10,2),      -- MPa
  elastic_modulus DECIMAL(12,2),       -- GPa
  thermal_expansion DECIMAL(10,6),     -- 1/K

  -- Visual properties
  default_color TEXT DEFAULT '#8B7355',
  texture_url TEXT,

  -- Metadata
  is_printable BOOLEAN DEFAULT false,  -- Can be 3D printed
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Profiles (geometric cross-sections)
CREATE TABLE profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Basic info
  code TEXT UNIQUE NOT NULL,           -- 'round_tube_10x1', 'square_solid_8'
  name_i18n JSONB NOT NULL DEFAULT '{}',
  description_i18n JSONB DEFAULT '{}',

  -- Geometry
  shape profile_shape NOT NULL,
  form profile_form NOT NULL,
  unit_system unit_system DEFAULT 'metric',

  -- Dimensions (metric, in mm)
  outer_diameter DECIMAL(8,2),         -- For round
  inner_diameter DECIMAL(8,2),         -- For tubes
  wall_thickness DECIMAL(6,2),
  width DECIMAL(8,2),                  -- For rectangular
  height DECIMAL(8,2),                 -- For rectangular
  sides INTEGER,                       -- For polygon

  -- Custom shape (SVG path for complex profiles)
  custom_path TEXT,

  -- Categorization
  domain TEXT,                         -- 'furniture', 'robotics', 'architecture'
  tags TEXT[] DEFAULT '{}',

  -- Versioning
  version INTEGER DEFAULT 1,
  deprecated_at TIMESTAMPTZ,
  successor_id UUID REFERENCES profiles(id),

  -- Metadata
  is_standard BOOLEAN DEFAULT true,    -- vs custom
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Profile groups (for organizing by manufacturer/series)
CREATE TABLE profile_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  code TEXT UNIQUE NOT NULL,
  name_i18n JSONB NOT NULL DEFAULT '{}',
  description_i18n JSONB DEFAULT '{}',

  -- Branding
  manufacturer TEXT,
  series TEXT,
  logo_url TEXT,

  -- Metadata
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Profile to group mapping
CREATE TABLE profile_group_members (
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  group_id UUID REFERENCES profile_groups(id) ON DELETE CASCADE,
  sort_order INTEGER DEFAULT 0,
  PRIMARY KEY (profile_id, group_id)
);

-- Material-Profile compatibility matrix
CREATE TABLE material_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,

  -- Availability
  is_standard BOOLEAN DEFAULT true,    -- Commonly available combination
  availability_note_i18n JSONB DEFAULT '{}',

  -- Overrides for this specific combination
  recommended_tolerance DECIMAL(4,2),  -- mm
  max_span_length DECIMAL(8,2),        -- mm (before support needed)

  created_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(material_id, profile_id)
);

-- Profile compatibility matrix (which profiles can connect)
CREATE TABLE profile_compatibility (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_a_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  profile_b_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,

  -- Compatibility details
  requires_adapter BOOLEAN DEFAULT false,
  adapter_profile_id UUID REFERENCES profiles(id),
  compatibility_note_i18n JSONB DEFAULT '{}',

  created_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(profile_a_id, profile_b_id)
);

-- =====================================================
-- SECTION 3: CONNECTOR INTEGRATION
-- =====================================================

-- Connector presets per profile (how connectors should be generated)
CREATE TABLE profile_connector_presets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  connector_type connector_type NOT NULL DEFAULT 'rigid',

  -- Port geometry parameters
  insertion_depth DECIMAL(6,2) NOT NULL,     -- mm
  grip_length DECIMAL(6,2) NOT NULL,         -- mm
  neck_length DECIMAL(6,2) DEFAULT 5,        -- mm
  chamfer_entry DECIMAL(4,2) DEFAULT 1,      -- mm
  chamfer_transition DECIMAL(4,2) DEFAULT 0.5, -- mm

  -- Tolerances
  tolerance DECIMAL(4,2) DEFAULT 0.2,        -- mm
  interference_fit DECIMAL(4,2) DEFAULT 0,   -- mm (negative for tight fit)

  -- Visual
  transition_type TEXT DEFAULT 'chamfer',    -- 'chamfer', 'fillet', 'none'

  -- For specific connector types
  hinge_pin_diameter DECIMAL(6,2),           -- For hinge connectors
  ball_diameter DECIMAL(6,2),                -- For ball joints

  -- Metadata
  is_default BOOLEAN DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(profile_id, connector_type)
);

-- Print settings recommendations per profile
CREATE TABLE profile_print_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,

  -- Printer settings
  layer_height DECIMAL(4,2),                 -- mm
  infill_percent INTEGER,                    -- 0-100
  wall_count INTEGER,
  support_required BOOLEAN DEFAULT false,

  -- Material recommendations
  recommended_materials TEXT[],              -- ['PLA', 'PETG', 'ABS']

  -- Orientation
  print_orientation TEXT,                    -- 'standing', 'lying', 'angled'
  orientation_angle DECIMAL(5,2),            -- degrees

  -- Notes
  notes_i18n JSONB DEFAULT '{}',

  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- SECTION 4: END TYPES
-- =====================================================

-- End types (caps, plugs, feet, etc.)
CREATE TABLE end_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Basic info
  code TEXT UNIQUE NOT NULL,
  name_i18n JSONB NOT NULL DEFAULT '{}',
  description_i18n JSONB DEFAULT '{}',

  -- Categorization
  category end_type_category NOT NULL,

  -- Geometry
  length DECIMAL(8,2),                       -- mm (how much it extends)
  insertion_depth DECIMAL(6,2),              -- mm (how far it goes into rod)

  -- Visual
  thumbnail_url TEXT,
  model_url TEXT,                            -- STL/GLTF for preview

  -- Metadata
  is_printable BOOLEAN DEFAULT true,
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Which end types fit which profiles
CREATE TABLE profile_end_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  end_type_id UUID NOT NULL REFERENCES end_types(id) ON DELETE CASCADE,

  -- Fit parameters
  tolerance DECIMAL(4,2) DEFAULT 0.2,
  requires_glue BOOLEAN DEFAULT false,

  created_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(profile_id, end_type_id)
);

-- =====================================================
-- SECTION 5: DOMAINS & TEMPLATES
-- =====================================================

-- Application domains
CREATE TABLE domains (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  code TEXT UNIQUE NOT NULL,                 -- 'furniture', 'robotics', 'architecture'
  name_i18n JSONB NOT NULL DEFAULT '{}',
  description_i18n JSONB DEFAULT '{}',
  icon TEXT,                                 -- Lucide icon name

  -- Recommended profiles for this domain
  default_profile_id UUID REFERENCES profiles(id),

  -- Metadata
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Domain to profile recommendations
CREATE TABLE domain_profiles (
  domain_id UUID REFERENCES domains(id) ON DELETE CASCADE,
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,

  is_recommended BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,

  PRIMARY KEY (domain_id, profile_id)
);

-- Profile templates (preset configurations for common use cases)
CREATE TABLE profile_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  code TEXT UNIQUE NOT NULL,
  name_i18n JSONB NOT NULL DEFAULT '{}',
  description_i18n JSONB DEFAULT '{}',

  -- Template content
  profiles JSONB NOT NULL,                   -- Array of profile configs
  connector_config JSONB,                    -- Default connector settings

  -- Categorization
  domain_id UUID REFERENCES domains(id),
  tags TEXT[] DEFAULT '{}',

  -- Metadata
  thumbnail_url TEXT,
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- SECTION 6: GEO & MARKETPLACES
-- =====================================================

-- Countries
CREATE TABLE countries (
  code TEXT PRIMARY KEY,                     -- ISO 3166-1 alpha-2
  name_i18n JSONB NOT NULL DEFAULT '{}',
  currency_code TEXT NOT NULL,               -- ISO 4217
  default_language TEXT DEFAULT 'en',
  is_active BOOLEAN DEFAULT true
);

-- Marketplaces
CREATE TABLE marketplaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  code TEXT UNIQUE NOT NULL,                 -- 'amazon_us', 'ozon_ru', 'aliexpress'
  name TEXT NOT NULL,

  -- Location
  country_code TEXT REFERENCES countries(code),
  region TEXT,                               -- 'global', 'europe', 'asia'

  -- API integration
  api_base_url TEXT,
  api_type TEXT,                             -- 'amazon_pa', 'affiliate', 'scrape'
  affiliate_tag TEXT,

  -- Visual
  logo_url TEXT,

  -- Metadata
  is_active BOOLEAN DEFAULT true,
  priority INTEGER DEFAULT 0,                -- Higher = preferred
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Country to marketplace mapping
CREATE TABLE country_marketplaces (
  country_code TEXT REFERENCES countries(code) ON DELETE CASCADE,
  marketplace_id UUID REFERENCES marketplaces(id) ON DELETE CASCADE,
  priority INTEGER DEFAULT 0,
  PRIMARY KEY (country_code, marketplace_id)
);

-- =====================================================
-- SECTION 7: PRODUCTS & PRICES
-- =====================================================

-- Products (actual items for sale)
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- References
  material_profile_id UUID REFERENCES material_profiles(id),
  marketplace_id UUID NOT NULL REFERENCES marketplaces(id),

  -- Product info
  external_id TEXT NOT NULL,                 -- Marketplace's product ID
  name TEXT NOT NULL,
  description TEXT,
  url TEXT NOT NULL,

  -- Images
  image_urls TEXT[] DEFAULT '{}',
  thumbnail_url TEXT,

  -- Specifications
  length_mm DECIMAL(10,2),                   -- If rod/profile
  pack_quantity INTEGER DEFAULT 1,

  -- Status
  status product_status DEFAULT 'active',
  last_checked_at TIMESTAMPTZ,

  -- Deduplication
  name_embedding vector(384),                -- For similarity matching

  -- Metadata
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(marketplace_id, external_id)
);

-- Product prices (historical)
CREATE TABLE prices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,

  -- Price info
  price DECIMAL(12,2) NOT NULL,
  currency_code TEXT NOT NULL,

  -- Converted price (for comparison)
  price_usd DECIMAL(12,2),

  -- Validity
  recorded_at TIMESTAMPTZ DEFAULT NOW(),
  valid_until TIMESTAMPTZ
);

-- Product analogues (same product on different marketplaces)
CREATE TABLE product_analogues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Group identifier
  analogue_group_id UUID NOT NULL,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,

  -- Similarity score
  similarity_score DECIMAL(5,4),             -- 0.0000 - 1.0000

  -- Manual verification
  verified_by UUID REFERENCES auth.users(id),
  verified_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(analogue_group_id, product_id)
);

-- =====================================================
-- SECTION 8: AI AGENT
-- =====================================================

-- Agent tools (capabilities)
CREATE TABLE agent_tools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  code TEXT UNIQUE NOT NULL,                 -- 'search_amazon', 'parse_ozon'
  name TEXT NOT NULL,
  description TEXT,

  -- Tool configuration
  handler_type TEXT NOT NULL,                -- 'api', 'scraper', 'llm'
  config JSONB NOT NULL DEFAULT '{}',        -- Handler-specific config

  -- Input/output schema
  input_schema JSONB,
  output_schema JSONB,

  -- Status
  status agent_tool_status DEFAULT 'active',

  -- Rate limiting
  rate_limit_per_minute INTEGER DEFAULT 60,
  rate_limit_per_day INTEGER DEFAULT 1000,

  -- Metadata
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Agent sessions (task execution history)
CREATE TABLE agent_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Task info
  task_type TEXT NOT NULL,                   -- 'find_products', 'update_prices', 'deduplicate'
  task_params JSONB NOT NULL DEFAULT '{}',

  -- Execution
  status agent_session_status DEFAULT 'running',
  started_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,

  -- Results
  result JSONB,
  error_message TEXT,

  -- Stats
  items_processed INTEGER DEFAULT 0,
  items_created INTEGER DEFAULT 0,
  items_updated INTEGER DEFAULT 0,

  -- Who initiated
  initiated_by UUID REFERENCES auth.users(id),

  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Agent session logs (detailed execution log)
CREATE TABLE agent_session_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES agent_sessions(id) ON DELETE CASCADE,

  -- Log entry
  level TEXT DEFAULT 'info',                 -- 'debug', 'info', 'warn', 'error'
  message TEXT NOT NULL,
  data JSONB,

  -- Tool reference
  tool_id UUID REFERENCES agent_tools(id),

  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- SECTION 9: USER DATA
-- =====================================================

-- User favorite profiles
CREATE TABLE user_favorite_profiles (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, profile_id)
);

-- User custom profiles
CREATE TABLE user_custom_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Profile data (same structure as profiles)
  code TEXT NOT NULL,
  name_i18n JSONB NOT NULL DEFAULT '{}',
  shape profile_shape NOT NULL,
  form profile_form NOT NULL,
  outer_diameter DECIMAL(8,2),
  inner_diameter DECIMAL(8,2),
  wall_thickness DECIMAL(6,2),
  width DECIMAL(8,2),
  height DECIMAL(8,2),
  sides INTEGER,
  custom_path TEXT,

  -- Metadata
  is_public BOOLEAN DEFAULT false,           -- Share with community
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(user_id, code)
);

-- User recent profiles (for quick access)
CREATE TABLE user_recent_profiles (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  used_at TIMESTAMPTZ DEFAULT NOW(),
  use_count INTEGER DEFAULT 1,
  PRIMARY KEY (user_id, profile_id)
);

-- =====================================================
-- SECTION 10: INDEXES
-- =====================================================

-- Materials
CREATE INDEX idx_materials_category ON materials(category);
CREATE INDEX idx_materials_active ON materials(is_active) WHERE is_active = true;

-- Profiles
CREATE INDEX idx_profiles_shape ON profiles(shape);
CREATE INDEX idx_profiles_form ON profiles(form);
CREATE INDEX idx_profiles_domain ON profiles(domain);
CREATE INDEX idx_profiles_active ON profiles(is_active) WHERE is_active = true;
CREATE INDEX idx_profiles_tags ON profiles USING GIN(tags);

-- Products
CREATE INDEX idx_products_status ON products(status);
CREATE INDEX idx_products_marketplace ON products(marketplace_id);
CREATE INDEX idx_products_material_profile ON products(material_profile_id);
CREATE INDEX idx_products_embedding ON products USING ivfflat (name_embedding vector_cosine_ops);

-- Prices
CREATE INDEX idx_prices_product ON prices(product_id);
CREATE INDEX idx_prices_recorded ON prices(recorded_at DESC);

-- Agent
CREATE INDEX idx_agent_sessions_status ON agent_sessions(status);
CREATE INDEX idx_agent_sessions_task ON agent_sessions(task_type);
CREATE INDEX idx_agent_session_logs_session ON agent_session_logs(session_id);

-- User data
CREATE INDEX idx_user_recent_profiles ON user_recent_profiles(user_id, used_at DESC);

-- =====================================================
-- SECTION 11: FUNCTIONS
-- =====================================================

-- Get localized text
CREATE OR REPLACE FUNCTION get_i18n(data JSONB, lang TEXT DEFAULT 'en')
RETURNS TEXT AS $$
BEGIN
  RETURN COALESCE(
    data->>lang,
    data->>'en',
    (SELECT value FROM jsonb_each_text(data) LIMIT 1)
  );
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Get connector preset for profile
CREATE OR REPLACE FUNCTION get_connector_preset(
  p_profile_id UUID,
  p_connector_type connector_type DEFAULT 'rigid'
)
RETURNS profile_connector_presets AS $$
DECLARE
  preset profile_connector_presets;
BEGIN
  -- Try exact match
  SELECT * INTO preset
  FROM profile_connector_presets
  WHERE profile_id = p_profile_id
    AND connector_type = p_connector_type;

  IF FOUND THEN
    RETURN preset;
  END IF;

  -- Try default for profile
  SELECT * INTO preset
  FROM profile_connector_presets
  WHERE profile_id = p_profile_id
    AND is_default = true;

  RETURN preset;
END;
$$ LANGUAGE plpgsql STABLE;

-- Find similar products (deduplication)
CREATE OR REPLACE FUNCTION find_similar_products(
  p_embedding vector(384),
  p_threshold DECIMAL DEFAULT 0.85,
  p_limit INTEGER DEFAULT 10
)
RETURNS TABLE (
  product_id UUID,
  similarity DECIMAL
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    1 - (p.name_embedding <=> p_embedding) AS similarity
  FROM products p
  WHERE p.name_embedding IS NOT NULL
    AND 1 - (p.name_embedding <=> p_embedding) >= p_threshold
  ORDER BY p.name_embedding <=> p_embedding
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql STABLE;

-- Get best price for product
CREATE OR REPLACE FUNCTION get_current_price(p_product_id UUID)
RETURNS prices AS $$
DECLARE
  result prices;
BEGIN
  SELECT * INTO result
  FROM prices
  WHERE product_id = p_product_id
    AND (valid_until IS NULL OR valid_until > NOW())
  ORDER BY recorded_at DESC
  LIMIT 1;

  RETURN result;
END;
$$ LANGUAGE plpgsql STABLE;

-- Get marketplace for user's country
CREATE OR REPLACE FUNCTION get_user_marketplace(p_country_code TEXT)
RETURNS marketplaces AS $$
DECLARE
  result marketplaces;
BEGIN
  SELECT m.* INTO result
  FROM marketplaces m
  JOIN country_marketplaces cm ON cm.marketplace_id = m.id
  WHERE cm.country_code = p_country_code
    AND m.is_active = true
  ORDER BY cm.priority DESC
  LIMIT 1;

  -- Fallback to global marketplace
  IF NOT FOUND THEN
    SELECT * INTO result
    FROM marketplaces
    WHERE region = 'global' AND is_active = true
    ORDER BY priority DESC
    LIMIT 1;
  END IF;

  RETURN result;
END;
$$ LANGUAGE plpgsql STABLE;

-- Update user recent profiles
CREATE OR REPLACE FUNCTION update_recent_profile(
  p_user_id UUID,
  p_profile_id UUID
)
RETURNS VOID AS $$
BEGIN
  INSERT INTO user_recent_profiles (user_id, profile_id, used_at, use_count)
  VALUES (p_user_id, p_profile_id, NOW(), 1)
  ON CONFLICT (user_id, profile_id)
  DO UPDATE SET
    used_at = NOW(),
    use_count = user_recent_profiles.use_count + 1;

  -- Keep only last 20 recent profiles per user
  DELETE FROM user_recent_profiles
  WHERE user_id = p_user_id
    AND profile_id NOT IN (
      SELECT profile_id
      FROM user_recent_profiles
      WHERE user_id = p_user_id
      ORDER BY used_at DESC
      LIMIT 20
    );
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- SECTION 12: TRIGGERS
-- =====================================================

-- Updated at trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_materials_updated
  BEFORE UPDATE ON materials
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_profiles_updated
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_end_types_updated
  BEFORE UPDATE ON end_types
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_products_updated
  BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_profile_connector_presets_updated
  BEFORE UPDATE ON profile_connector_presets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_agent_tools_updated
  BEFORE UPDATE ON agent_tools
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_user_custom_profiles_updated
  BEFORE UPDATE ON user_custom_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- =====================================================
-- SECTION 13: RLS POLICIES
-- =====================================================

-- Enable RLS
ALTER TABLE materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE material_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_compatibility ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_connector_presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_print_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE end_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_end_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE domain_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE country_marketplaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_analogues ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_tools ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_session_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_favorite_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_custom_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_recent_profiles ENABLE ROW LEVEL SECURITY;

-- Public read access to catalog data
CREATE POLICY "Public read materials" ON materials FOR SELECT USING (is_active = true);
CREATE POLICY "Public read profiles" ON profiles FOR SELECT USING (is_active = true);
CREATE POLICY "Public read profile_groups" ON profile_groups FOR SELECT USING (is_active = true);
CREATE POLICY "Public read profile_group_members" ON profile_group_members FOR SELECT USING (true);
CREATE POLICY "Public read material_profiles" ON material_profiles FOR SELECT USING (true);
CREATE POLICY "Public read profile_compatibility" ON profile_compatibility FOR SELECT USING (true);
CREATE POLICY "Public read profile_connector_presets" ON profile_connector_presets FOR SELECT USING (true);
CREATE POLICY "Public read profile_print_settings" ON profile_print_settings FOR SELECT USING (true);
CREATE POLICY "Public read end_types" ON end_types FOR SELECT USING (is_active = true);
CREATE POLICY "Public read profile_end_types" ON profile_end_types FOR SELECT USING (true);
CREATE POLICY "Public read domains" ON domains FOR SELECT USING (is_active = true);
CREATE POLICY "Public read domain_profiles" ON domain_profiles FOR SELECT USING (true);
CREATE POLICY "Public read profile_templates" ON profile_templates FOR SELECT USING (is_active = true);
CREATE POLICY "Public read countries" ON countries FOR SELECT USING (is_active = true);
CREATE POLICY "Public read marketplaces" ON marketplaces FOR SELECT USING (is_active = true);
CREATE POLICY "Public read country_marketplaces" ON country_marketplaces FOR SELECT USING (true);
CREATE POLICY "Public read products" ON products FOR SELECT USING (status = 'active');
CREATE POLICY "Public read prices" ON prices FOR SELECT USING (true);
CREATE POLICY "Public read product_analogues" ON product_analogues FOR SELECT USING (true);
CREATE POLICY "Public read agent_tools" ON agent_tools FOR SELECT USING (status = 'active');

-- Agent sessions - authenticated read own
CREATE POLICY "Read own agent_sessions" ON agent_sessions
  FOR SELECT USING (auth.uid() = initiated_by);
CREATE POLICY "Read own agent_session_logs" ON agent_session_logs
  FOR SELECT USING (
    session_id IN (SELECT id FROM agent_sessions WHERE initiated_by = auth.uid())
  );

-- User data - own records only
CREATE POLICY "Users manage own favorites" ON user_favorite_profiles
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users manage own custom profiles" ON user_custom_profiles
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users manage own recent profiles" ON user_recent_profiles
  FOR ALL USING (auth.uid() = user_id);

-- Read public custom profiles
CREATE POLICY "Public read shared custom profiles" ON user_custom_profiles
  FOR SELECT USING (is_public = true);

-- Admin full access (using existing is_admin function)
CREATE POLICY "Admin manage materials" ON materials FOR ALL USING (is_admin());
CREATE POLICY "Admin manage profiles" ON profiles FOR ALL USING (is_admin());
CREATE POLICY "Admin manage profile_groups" ON profile_groups FOR ALL USING (is_admin());
CREATE POLICY "Admin manage profile_group_members" ON profile_group_members FOR ALL USING (is_admin());
CREATE POLICY "Admin manage material_profiles" ON material_profiles FOR ALL USING (is_admin());
CREATE POLICY "Admin manage profile_compatibility" ON profile_compatibility FOR ALL USING (is_admin());
CREATE POLICY "Admin manage profile_connector_presets" ON profile_connector_presets FOR ALL USING (is_admin());
CREATE POLICY "Admin manage profile_print_settings" ON profile_print_settings FOR ALL USING (is_admin());
CREATE POLICY "Admin manage end_types" ON end_types FOR ALL USING (is_admin());
CREATE POLICY "Admin manage profile_end_types" ON profile_end_types FOR ALL USING (is_admin());
CREATE POLICY "Admin manage domains" ON domains FOR ALL USING (is_admin());
CREATE POLICY "Admin manage domain_profiles" ON domain_profiles FOR ALL USING (is_admin());
CREATE POLICY "Admin manage profile_templates" ON profile_templates FOR ALL USING (is_admin());
CREATE POLICY "Admin manage countries" ON countries FOR ALL USING (is_admin());
CREATE POLICY "Admin manage marketplaces" ON marketplaces FOR ALL USING (is_admin());
CREATE POLICY "Admin manage country_marketplaces" ON country_marketplaces FOR ALL USING (is_admin());
CREATE POLICY "Admin manage products" ON products FOR ALL USING (is_admin());
CREATE POLICY "Admin manage prices" ON prices FOR ALL USING (is_admin());
CREATE POLICY "Admin manage product_analogues" ON product_analogues FOR ALL USING (is_admin());
CREATE POLICY "Admin manage agent_tools" ON agent_tools FOR ALL USING (is_admin());
CREATE POLICY "Admin manage agent_sessions" ON agent_sessions FOR ALL USING (is_admin());
CREATE POLICY "Admin manage agent_session_logs" ON agent_session_logs FOR ALL USING (is_admin());

-- =====================================================
-- SECTION 14: SEED DATA
-- =====================================================

-- Basic materials
INSERT INTO materials (code, name_i18n, category, subcategory, density, is_printable) VALUES
  ('wood_birch', '{"ru": "Берёза", "en": "Birch"}', 'wood', 'hardwood', 0.67, false),
  ('wood_pine', '{"ru": "Сосна", "en": "Pine"}', 'wood', 'softwood', 0.52, false),
  ('wood_bamboo', '{"ru": "Бамбук", "en": "Bamboo"}', 'wood', 'bamboo', 0.35, false),
  ('metal_steel', '{"ru": "Сталь", "en": "Steel"}', 'metal', 'carbon', 7.85, false),
  ('metal_aluminum', '{"ru": "Алюминий", "en": "Aluminum"}', 'metal', 'aluminum', 2.70, false),
  ('metal_brass', '{"ru": "Латунь", "en": "Brass"}', 'metal', 'alloy', 8.50, false),
  ('plastic_pla', '{"ru": "PLA", "en": "PLA"}', 'plastic', 'filament', 1.25, true),
  ('plastic_petg', '{"ru": "PETG", "en": "PETG"}', 'plastic', 'filament', 1.27, true),
  ('plastic_abs', '{"ru": "ABS", "en": "ABS"}', 'plastic', 'filament', 1.04, true),
  ('composite_carbon', '{"ru": "Карбон", "en": "Carbon Fiber"}', 'composite', 'fiber', 1.55, false),
  ('composite_fiberglass', '{"ru": "Стеклопластик", "en": "Fiberglass"}', 'composite', 'fiber', 1.80, false);

-- Basic profiles (commonly used rods)
INSERT INTO profiles (code, name_i18n, shape, form, outer_diameter, wall_thickness, domain, tags) VALUES
  ('round_solid_3', '{"ru": "Круглый стержень 3мм", "en": "Round Rod 3mm"}', 'round', 'solid', 3, NULL, 'models', '{skewer, craft}'),
  ('round_solid_4', '{"ru": "Круглый стержень 4мм", "en": "Round Rod 4mm"}', 'round', 'solid', 4, NULL, 'models', '{skewer, craft}'),
  ('round_solid_5', '{"ru": "Круглый стержень 5мм", "en": "Round Rod 5mm"}', 'round', 'solid', 5, NULL, 'models', '{dowel}'),
  ('round_solid_6', '{"ru": "Круглый стержень 6мм", "en": "Round Rod 6mm"}', 'round', 'solid', 6, NULL, 'models', '{dowel, carbon}'),
  ('round_solid_8', '{"ru": "Круглый стержень 8мм", "en": "Round Rod 8mm"}', 'round', 'solid', 8, NULL, 'furniture', '{dowel}'),
  ('round_solid_10', '{"ru": "Круглый стержень 10мм", "en": "Round Rod 10mm"}', 'round', 'solid', 10, NULL, 'furniture', '{dowel}'),
  ('round_tube_6x1', '{"ru": "Трубка 6x1мм", "en": "Tube 6x1mm"}', 'round', 'tube', 6, 1, 'models', '{straw, aluminum}'),
  ('round_tube_8x1', '{"ru": "Трубка 8x1мм", "en": "Tube 8x1mm"}', 'round', 'tube', 8, 1, 'models', '{aluminum}'),
  ('round_tube_10x1', '{"ru": "Трубка 10x1мм", "en": "Tube 10x1mm"}', 'round', 'tube', 10, 1, 'furniture', '{aluminum, copper}'),
  ('round_tube_12x1', '{"ru": "Трубка 12x1мм", "en": "Tube 12x1mm"}', 'round', 'tube', 12, 1, 'furniture', '{aluminum, copper}'),
  ('round_tube_16x1', '{"ru": "Трубка 16x1мм", "en": "Tube 16x1mm"}', 'round', 'tube', 16, 1, 'furniture', '{aluminum}'),
  ('round_tube_20x1.5', '{"ru": "Трубка 20x1.5мм", "en": "Tube 20x1.5mm"}', 'round', 'tube', 20, 1.5, 'architecture', '{steel, aluminum}'),
  ('square_solid_5', '{"ru": "Квадрат 5мм", "en": "Square Rod 5mm"}', 'square', 'solid', 5, NULL, 'models', '{}'),
  ('square_solid_8', '{"ru": "Квадрат 8мм", "en": "Square Rod 8mm"}', 'square', 'solid', 8, NULL, 'furniture', '{}'),
  ('square_solid_10', '{"ru": "Квадрат 10мм", "en": "Square Rod 10mm"}', 'square', 'solid', 10, NULL, 'furniture', '{}'),
  ('square_tube_10x1', '{"ru": "Профиль квадратный 10x1мм", "en": "Square Tube 10x1mm"}', 'square', 'tube', 10, 1, 'furniture', '{}'),
  ('square_tube_15x1', '{"ru": "Профиль квадратный 15x1мм", "en": "Square Tube 15x1mm"}', 'square', 'tube', 15, 1, 'furniture', '{}'),
  ('square_tube_20x1.5', '{"ru": "Профиль квадратный 20x1.5мм", "en": "Square Tube 20x1.5mm"}', 'square', 'tube', 20, 1.5, 'architecture', '{}');

-- Connector presets for profiles
INSERT INTO profile_connector_presets (profile_id, connector_type, insertion_depth, grip_length, neck_length, tolerance, is_default)
SELECT id, 'rigid',
  CASE
    WHEN outer_diameter <= 5 THEN 8
    WHEN outer_diameter <= 10 THEN 10
    ELSE 12
  END,
  CASE
    WHEN outer_diameter <= 5 THEN 6
    WHEN outer_diameter <= 10 THEN 8
    ELSE 10
  END,
  5, 0.2, true
FROM profiles;

-- Basic domains
INSERT INTO domains (code, name_i18n, icon) VALUES
  ('models', '{"ru": "Макеты и модели", "en": "Models & Prototypes"}', 'Cube'),
  ('furniture', '{"ru": "Мебель", "en": "Furniture"}', 'Armchair'),
  ('architecture', '{"ru": "Архитектура", "en": "Architecture"}', 'Building'),
  ('robotics', '{"ru": "Робототехника", "en": "Robotics"}', 'Bot'),
  ('art', '{"ru": "Арт-объекты", "en": "Art Objects"}', 'Palette');

-- Basic end types
INSERT INTO end_types (code, name_i18n, category, length, insertion_depth, is_printable) VALUES
  ('cap_flat', '{"ru": "Плоская заглушка", "en": "Flat Cap"}', 'cap', 2, 5, true),
  ('cap_dome', '{"ru": "Купольная заглушка", "en": "Dome Cap"}', 'cap', 5, 5, true),
  ('plug_internal', '{"ru": "Внутренняя заглушка", "en": "Internal Plug"}', 'plug', 0, 8, true),
  ('foot_rubber', '{"ru": "Резиновая ножка", "en": "Rubber Foot"}', 'foot', 5, 5, false),
  ('foot_felt', '{"ru": "Фетровая накладка", "en": "Felt Pad"}', 'foot', 2, 0, false),
  ('wheel_caster', '{"ru": "Колёсико", "en": "Caster Wheel"}', 'wheel', 30, 8, false),
  ('hook_wall', '{"ru": "Настенный крюк", "en": "Wall Hook"}', 'hook', 20, 10, true),
  ('bracket_l', '{"ru": "L-кронштейн", "en": "L-Bracket"}', 'bracket', 15, 8, true);

-- Countries
INSERT INTO countries (code, name_i18n, currency_code, default_language) VALUES
  ('RU', '{"ru": "Россия", "en": "Russia"}', 'RUB', 'ru'),
  ('US', '{"ru": "США", "en": "United States"}', 'USD', 'en'),
  ('GB', '{"ru": "Великобритания", "en": "United Kingdom"}', 'GBP', 'en'),
  ('DE', '{"ru": "Германия", "en": "Germany"}', 'EUR', 'de'),
  ('CN', '{"ru": "Китай", "en": "China"}', 'CNY', 'zh'),
  ('JP', '{"ru": "Япония", "en": "Japan"}', 'JPY', 'ja');

-- Marketplaces
INSERT INTO marketplaces (code, name, country_code, region, api_type, priority) VALUES
  ('ozon', 'Ozon', 'RU', 'russia', 'affiliate', 10),
  ('wildberries', 'Wildberries', 'RU', 'russia', 'affiliate', 9),
  ('yandex_market', 'Яндекс Маркет', 'RU', 'russia', 'affiliate', 8),
  ('amazon_us', 'Amazon US', 'US', 'usa', 'amazon_pa', 10),
  ('amazon_de', 'Amazon DE', 'DE', 'europe', 'amazon_pa', 10),
  ('amazon_uk', 'Amazon UK', 'GB', 'europe', 'amazon_pa', 10),
  ('aliexpress', 'AliExpress', NULL, 'global', 'affiliate', 5);

-- Country to marketplace mapping
INSERT INTO country_marketplaces (country_code, marketplace_id, priority)
SELECT 'RU', id,
  CASE code
    WHEN 'ozon' THEN 10
    WHEN 'wildberries' THEN 9
    WHEN 'yandex_market' THEN 8
    WHEN 'aliexpress' THEN 3
    ELSE 1
  END
FROM marketplaces WHERE code IN ('ozon', 'wildberries', 'yandex_market', 'aliexpress');

INSERT INTO country_marketplaces (country_code, marketplace_id, priority)
SELECT 'US', id,
  CASE code
    WHEN 'amazon_us' THEN 10
    WHEN 'aliexpress' THEN 3
    ELSE 1
  END
FROM marketplaces WHERE code IN ('amazon_us', 'aliexpress');

-- Agent tools
INSERT INTO agent_tools (code, name, description, handler_type, config, status) VALUES
  ('search_ozon', 'Ozon Search', 'Search products on Ozon marketplace', 'api', '{"base_url": "https://api.ozon.ru"}', 'active'),
  ('search_wildberries', 'Wildberries Search', 'Search products on Wildberries', 'scraper', '{"base_url": "https://www.wildberries.ru"}', 'active'),
  ('search_aliexpress', 'AliExpress Search', 'Search products on AliExpress', 'affiliate', '{"base_url": "https://api.aliexpress.com"}', 'active'),
  ('parse_product_page', 'Product Page Parser', 'Extract product details from page URL', 'scraper', '{}', 'active'),
  ('generate_embedding', 'Embedding Generator', 'Generate text embedding for deduplication', 'llm', '{"model": "text-embedding-3-small"}', 'active'),
  ('find_analogues', 'Analogue Finder', 'Find similar products across marketplaces', 'llm', '{}', 'active');

-- =====================================================
-- DONE
-- =====================================================

COMMENT ON SCHEMA public IS 'NodePrint Materials Catalog v5 - Full materials system with AI agent support';

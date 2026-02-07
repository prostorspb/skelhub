-- NodePrint Supabase Schema v3 - Templates & Primitives
-- Adds tables for storing project templates (catalog) and primitives
--
-- Run after supabase_schema_v2.sql

-- ============================================
-- Step 1: Categories enum
-- ============================================

CREATE TYPE template_category AS ENUM (
  'primitives',
  'furniture',
  'animals',
  'vehicles',
  'buildings',
  'containers',
  'tools',
  'decorative',
  'anatomy',
  'modular',
  'other'
);

-- ============================================
-- Step 2: Templates table
-- ============================================

CREATE TABLE IF NOT EXISTS public.templates (
  id TEXT PRIMARY KEY,

  -- Names (bilingual)
  name_en TEXT NOT NULL,
  name_ru TEXT NOT NULL,

  -- Description (bilingual, optional)
  description_en TEXT,
  description_ru TEXT,

  -- Keywords for search (array)
  keywords TEXT[] NOT NULL DEFAULT '{}',

  -- Category
  category template_category NOT NULL DEFAULT 'other',

  -- Source type
  source TEXT NOT NULL CHECK (source IN ('primitive', 'community', 'user', 'modular')),

  -- Author
  author TEXT,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,

  -- Counts
  node_count INTEGER NOT NULL DEFAULT 0,
  edge_count INTEGER NOT NULL DEFAULT 0,

  -- Geometry data (for community/user templates)
  nodes JSONB,  -- { "n1": { "position": [x, y, z] }, ... }
  edges JSONB,  -- { "e1": { "fromNode": "n1", "toNode": "n2" }, ... }

  -- For modular projects
  modular_project_path TEXT,

  -- For primitives (reference to generator)
  primitive_id TEXT,

  -- Optional thumbnail URL
  thumbnail_url TEXT,

  -- Metadata
  is_featured BOOLEAN NOT NULL DEFAULT false,
  is_public BOOLEAN NOT NULL DEFAULT true,
  view_count INTEGER NOT NULL DEFAULT 0,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- Step 3: Primitives table (generated shapes)
-- ============================================

CREATE TABLE IF NOT EXISTS public.primitives (
  id TEXT PRIMARY KEY,

  -- Names
  name_en TEXT NOT NULL,
  name_ru TEXT NOT NULL,

  -- Keywords for search
  keywords TEXT[] NOT NULL DEFAULT '{}',

  -- Counts
  node_count INTEGER NOT NULL DEFAULT 0,
  edge_count INTEGER NOT NULL DEFAULT 0,

  -- Generator parameters (for programmatic generation)
  -- Stored as JSONB for flexibility
  generator_params JSONB,

  -- Optional: Pre-computed geometry for default size
  default_nodes JSONB,
  default_edges JSONB,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- Step 4: RLS Policies
-- ============================================

ALTER TABLE public.templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.primitives ENABLE ROW LEVEL SECURITY;

-- Templates: Anyone can read public templates
CREATE POLICY "Anyone can read public templates"
  ON public.templates
  FOR SELECT
  USING (is_public = true);

-- Templates: Users can read their own templates
CREATE POLICY "Users can read own templates"
  ON public.templates
  FOR SELECT
  USING (auth.uid() = user_id);

-- Templates: Users can insert their own templates
CREATE POLICY "Users can insert own templates"
  ON public.templates
  FOR INSERT
  WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

-- Templates: Users can update their own templates
CREATE POLICY "Users can update own templates"
  ON public.templates
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Templates: Users can delete their own templates
CREATE POLICY "Users can delete own templates"
  ON public.templates
  FOR DELETE
  USING (auth.uid() = user_id);

-- Primitives: Anyone can read all primitives
CREATE POLICY "Anyone can read primitives"
  ON public.primitives
  FOR SELECT
  USING (true);

-- ============================================
-- Step 5: Indexes
-- ============================================

CREATE INDEX IF NOT EXISTS idx_templates_category
  ON public.templates(category);

CREATE INDEX IF NOT EXISTS idx_templates_source
  ON public.templates(source);

CREATE INDEX IF NOT EXISTS idx_templates_is_featured
  ON public.templates(is_featured) WHERE is_featured = true;

CREATE INDEX IF NOT EXISTS idx_templates_user_id
  ON public.templates(user_id) WHERE user_id IS NOT NULL;

-- Full-text search on keywords
CREATE INDEX IF NOT EXISTS idx_templates_keywords
  ON public.templates USING GIN(keywords);

-- Full-text search on primitives keywords
CREATE INDEX IF NOT EXISTS idx_primitives_keywords
  ON public.primitives USING GIN(keywords);

-- ============================================
-- Step 6: Grants
-- ============================================

GRANT SELECT ON public.templates TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.templates TO authenticated;
GRANT SELECT ON public.primitives TO anon;
GRANT SELECT ON public.primitives TO authenticated;

-- ============================================
-- Step 7: Updated_at trigger
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER templates_updated_at
  BEFORE UPDATE ON public.templates
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER primitives_updated_at
  BEFORE UPDATE ON public.primitives
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- ============================================
-- Step 8: Seed data - Primitives
-- ============================================

INSERT INTO public.primitives (id, name_en, name_ru, keywords, node_count, edge_count)
VALUES
  ('cube', 'Cube', 'Куб', ARRAY['cube', 'box', 'куб', 'коробка', 'квадрат', 'square'], 8, 12),
  ('tetrahedron', 'Tetrahedron', 'Тетраэдр', ARRAY['tetrahedron', 'тетраэдр', 'треугольник', 'triangle', 'pyramid', 'пирамида'], 4, 6),
  ('pyramid', 'Pyramid', 'Пирамида', ARRAY['pyramid', 'пирамида', 'египет', 'egypt'], 5, 8),
  ('prism', 'Triangular Prism', 'Треугольная призма', ARRAY['prism', 'призма', 'треугольная призма', 'triangular'], 6, 9),
  ('octahedron', 'Octahedron', 'Октаэдр', ARRAY['octahedron', 'октаэдр', 'diamond', 'алмаз', 'ромб'], 6, 12),
  ('box', 'Rectangular Box', 'Прямоугольник', ARRAY['rectangle', 'rectangular', 'box', 'прямоугольник', 'ящик', 'коробка'], 8, 12),
  ('icosahedron', 'Icosahedron', 'Икосаэдр', ARRAY['icosahedron', 'икосаэдр', 'd20', 'dice', 'кубик'], 12, 30),
  ('table', 'Table', 'Стол', ARRAY['table', 'стол', 'desk', 'столик', 'furniture', 'мебель'], 8, 12),
  ('chair', 'Chair', 'Стул', ARRAY['chair', 'стул', 'seat', 'сиденье', 'furniture', 'мебель'], 8, 12)
ON CONFLICT (id) DO NOTHING;

-- ============================================
-- Step 9: Seed data - Templates (featured)
-- ============================================

INSERT INTO public.templates (
  id, name_en, name_ru, description_en, description_ru,
  keywords, category, source, author,
  node_count, edge_count, is_featured
)
VALUES
  (
    'human-skeleton',
    'Human Skeleton (Poseable)',
    'Скелет человека (позируемый)',
    'Anatomically accurate human skeleton with 206 bones and poseable joints',
    'Анатомически точный скелет человека с 206 костями и подвижными суставами',
    ARRAY['skeleton', 'скелет', 'human', 'человек', 'body', 'тело', 'anatomy', 'анатомия', 'bones', 'кости', 'poseable', 'позы', 'medical', 'медицина', 'education', 'образование'],
    'anatomy',
    'modular',
    'NodePrint AI',
    315,
    333,
    true
  )
ON CONFLICT (id) DO NOTHING;

-- ============================================
-- Usage examples:
-- ============================================

-- Search templates by keyword:
-- SELECT * FROM templates WHERE 'skeleton' = ANY(keywords);

-- Get featured templates:
-- SELECT * FROM templates WHERE is_featured = true;

-- Get templates by category:
-- SELECT * FROM templates WHERE category = 'anatomy';

-- Full-text search:
-- SELECT * FROM templates WHERE keywords @> ARRAY['human'];

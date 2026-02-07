-- NodePrint Supabase Schema
-- Run this in the Supabase SQL editor to create the required tables

-- ============================================
-- Projects Table
-- ============================================

CREATE TABLE IF NOT EXISTS public.projects (
  -- Primary key (UUID from client)
  id UUID PRIMARY KEY,

  -- Owner (references auth.users)
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Short ID for sharing (8 chars)
  share_id TEXT NOT NULL UNIQUE,

  -- Project name
  name TEXT NOT NULL DEFAULT 'Untitled',

  -- Full project data as JSONB
  data JSONB NOT NULL,

  -- Thumbnail (base64 data URL or storage URL)
  thumbnail_url TEXT,

  -- Cached counts for list display
  node_count INTEGER NOT NULL DEFAULT 0,
  edge_count INTEGER NOT NULL DEFAULT 0,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for user queries
CREATE INDEX IF NOT EXISTS idx_projects_user_id ON public.projects(user_id);

-- Index for share ID lookups
CREATE INDEX IF NOT EXISTS idx_projects_share_id ON public.projects(share_id);

-- Index for sorting by update time
CREATE INDEX IF NOT EXISTS idx_projects_updated_at ON public.projects(updated_at DESC);

-- ============================================
-- Row Level Security (RLS)
-- ============================================

-- Enable RLS
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read their own projects
CREATE POLICY "Users can read own projects"
  ON public.projects
  FOR SELECT
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own projects
CREATE POLICY "Users can insert own projects"
  ON public.projects
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own projects
CREATE POLICY "Users can update own projects"
  ON public.projects
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Policy: Users can delete their own projects
CREATE POLICY "Users can delete own projects"
  ON public.projects
  FOR DELETE
  USING (auth.uid() = user_id);

-- Policy: Anyone can read projects by share_id (for sharing)
CREATE POLICY "Anyone can read shared projects"
  ON public.projects
  FOR SELECT
  USING (true);

-- ============================================
-- Auto-update updated_at trigger
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- User Profiles Table (if not exists)
-- ============================================

CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own profile"
  ON public.user_profiles
  FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.user_profiles
  FOR ALL
  USING (auth.uid() = id);

-- ============================================
-- Favorite Profiles Table (if not exists)
-- ============================================

CREATE TABLE IF NOT EXISTS public.favorite_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, profile_id)
);

ALTER TABLE public.favorite_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own favorites"
  ON public.favorite_profiles
  FOR ALL
  USING (auth.uid() = user_id);

-- ============================================
-- Grant permissions
-- ============================================

GRANT ALL ON public.projects TO authenticated;
GRANT SELECT ON public.projects TO anon;
GRANT ALL ON public.user_profiles TO authenticated;
GRANT ALL ON public.favorite_profiles TO authenticated;

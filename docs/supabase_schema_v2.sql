-- NodePrint Supabase Schema v2
-- Unified projects table (user projects + public/agent projects)
--
-- MIGRATION: Run this to update existing schema

-- ============================================
-- Step 1: Modify projects table
-- ============================================

-- Make user_id nullable (for public/agent projects)
ALTER TABLE public.projects
  ALTER COLUMN user_id DROP NOT NULL;

-- Add is_public flag
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT false;

-- Add expiration for public projects (NULL = never expires)
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ DEFAULT NULL;

-- ============================================
-- Step 2: Drop old RLS policies
-- ============================================

DROP POLICY IF EXISTS "Users can read own projects" ON public.projects;
DROP POLICY IF EXISTS "Users can insert own projects" ON public.projects;
DROP POLICY IF EXISTS "Users can update own projects" ON public.projects;
DROP POLICY IF EXISTS "Users can delete own projects" ON public.projects;
DROP POLICY IF EXISTS "Anyone can read shared projects" ON public.projects;

-- ============================================
-- Step 3: Create new RLS policies
-- ============================================

-- Users can read their own projects
CREATE POLICY "Users can read own projects"
  ON public.projects
  FOR SELECT
  USING (auth.uid() = user_id);

-- Users can insert their own projects
CREATE POLICY "Users can insert own projects"
  ON public.projects
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own projects
CREATE POLICY "Users can update own projects"
  ON public.projects
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Users can delete their own projects
CREATE POLICY "Users can delete own projects"
  ON public.projects
  FOR DELETE
  USING (auth.uid() = user_id);

-- Anyone can read public projects (is_public = true OR by share_id)
CREATE POLICY "Anyone can read public projects"
  ON public.projects
  FOR SELECT
  USING (is_public = true);

-- Anyone can insert public projects (without user_id)
CREATE POLICY "Anyone can insert public projects"
  ON public.projects
  FOR INSERT
  WITH CHECK (user_id IS NULL AND is_public = true);

-- ============================================
-- Step 4: Update grants
-- ============================================

-- Anon users can insert and select public projects
GRANT INSERT, SELECT ON public.projects TO anon;

-- ============================================
-- Step 5: Index for public projects
-- ============================================

CREATE INDEX IF NOT EXISTS idx_projects_is_public
  ON public.projects(is_public) WHERE is_public = true;

CREATE INDEX IF NOT EXISTS idx_projects_expires_at
  ON public.projects(expires_at) WHERE expires_at IS NOT NULL;

-- ============================================
-- Optional: Cleanup function for expired projects
-- ============================================

-- Run periodically: DELETE FROM public.projects WHERE expires_at < NOW();

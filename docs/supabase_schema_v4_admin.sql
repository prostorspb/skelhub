-- NodePrint Supabase Schema v4
-- Admin Panel: Roles, User Management, Audit Logs
--
-- MIGRATION: Run this to add admin functionality
-- Run with: node scripts/supabase-migrate.mjs docs/supabase_schema_v4_admin.sql

-- ============================================
-- Step 1: Create user_role enum
-- ============================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('admin', 'moderator', 'partner', 'user');
  END IF;
END$$;

-- ============================================
-- Step 2: Add role and blocking columns to user_profiles
-- ============================================

-- Add role column (default: 'user')
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS role user_role NOT NULL DEFAULT 'user';

-- Add email column for easier admin queries
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS email TEXT;

-- Add blocking columns
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS blocked_at TIMESTAMPTZ DEFAULT NULL;

ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS blocked_by UUID REFERENCES auth.users(id) DEFAULT NULL;

ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS blocked_reason TEXT DEFAULT NULL;

-- ============================================
-- Step 3: Create audit_logs table
-- ============================================

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Who performed the action
  actor_id UUID NOT NULL REFERENCES auth.users(id),
  actor_email TEXT,
  actor_role user_role,

  -- What action was performed
  action TEXT NOT NULL,  -- 'block_user', 'unblock_user', 'change_role', 'delete_project'

  -- Target of the action (optional)
  target_user_id UUID REFERENCES auth.users(id),
  target_user_email TEXT,
  target_project_id UUID,

  -- Additional context
  details JSONB DEFAULT '{}',

  -- Previous and new values (for tracking changes)
  old_value TEXT,
  new_value TEXT,

  -- IP address and user agent (optional, for security)
  ip_address INET,
  user_agent TEXT,

  -- Timestamp
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON public.audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target_user_id ON public.audit_logs(target_user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- ============================================
-- Step 4: Helper functions for role checking
-- ============================================

-- Check if current user is admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Check if current user is moderator or above
CREATE OR REPLACE FUNCTION public.is_moderator_or_above()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE id = auth.uid() AND role IN ('admin', 'moderator')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Get current user's role
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS user_role AS $$
DECLARE
  v_role user_role;
BEGIN
  SELECT role INTO v_role FROM public.user_profiles WHERE id = auth.uid();
  RETURN COALESCE(v_role, 'user');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Check if target user can be modified by current user (role hierarchy)
CREATE OR REPLACE FUNCTION public.can_modify_user(target_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  current_role user_role;
  target_role user_role;
BEGIN
  -- Get current user's role
  SELECT role INTO current_role FROM public.user_profiles WHERE id = auth.uid();

  -- Get target user's role
  SELECT role INTO target_role FROM public.user_profiles WHERE id = target_id;

  -- Can't modify self
  IF auth.uid() = target_id THEN
    RETURN FALSE;
  END IF;

  -- Admins can modify anyone except other admins
  IF current_role = 'admin' THEN
    RETURN target_role != 'admin';
  END IF;

  -- Moderators can only modify users and partners
  IF current_role = 'moderator' THEN
    RETURN target_role IN ('user', 'partner');
  END IF;

  -- Others cannot modify anyone
  RETURN FALSE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ============================================
-- Step 5: RLS Policies for user_profiles (admin access)
-- ============================================

-- Drop existing policies that might conflict
DROP POLICY IF EXISTS "Users can read own profile" ON public.user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.user_profiles;
DROP POLICY IF EXISTS "Admins can read all profiles" ON public.user_profiles;
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.user_profiles;

-- Users can read their own profile
CREATE POLICY "Users can read own profile"
  ON public.user_profiles
  FOR SELECT
  USING (auth.uid() = id);

-- Users can update their own profile (except role and blocked fields)
CREATE POLICY "Users can update own profile"
  ON public.user_profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id AND
    role = (SELECT role FROM public.user_profiles WHERE id = auth.uid()) AND
    is_blocked = (SELECT is_blocked FROM public.user_profiles WHERE id = auth.uid())
  );

-- Admins and moderators can read all profiles
CREATE POLICY "Admins can read all profiles"
  ON public.user_profiles
  FOR SELECT
  USING (public.is_moderator_or_above());

-- Only admins can update any profile
CREATE POLICY "Admins can update all profiles"
  ON public.user_profiles
  FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================
-- Step 6: RLS Policies for audit_logs
-- ============================================

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Admins and moderators can read audit logs
CREATE POLICY "Admins can read audit logs"
  ON public.audit_logs
  FOR SELECT
  USING (public.is_moderator_or_above());

-- Only system can insert audit logs (via service role)
-- Users cannot insert directly
CREATE POLICY "System can insert audit logs"
  ON public.audit_logs
  FOR INSERT
  WITH CHECK (public.is_moderator_or_above());

-- No one can update or delete audit logs
-- (audit logs are immutable)

-- ============================================
-- Step 7: Trigger to sync email to user_profiles
-- ============================================

CREATE OR REPLACE FUNCTION public.sync_user_email()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.user_profiles
  SET email = NEW.email
  WHERE id = NEW.id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'sync_user_email_trigger'
  ) THEN
    CREATE TRIGGER sync_user_email_trigger
      AFTER INSERT OR UPDATE OF email ON auth.users
      FOR EACH ROW
      EXECUTE FUNCTION public.sync_user_email();
  END IF;
END$$;

-- ============================================
-- Step 8: Function to create user profile on signup
-- ============================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.user_profiles (id, email, created_at, updated_at)
  VALUES (
    NEW.id,
    NEW.email,
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'on_auth_user_created'
  ) THEN
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW
      EXECUTE FUNCTION public.handle_new_user();
  END IF;
END$$;

-- ============================================
-- Step 9: Grants
-- ============================================

GRANT ALL ON public.user_profiles TO authenticated;
GRANT ALL ON public.audit_logs TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_moderator_or_above() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_modify_user(UUID) TO authenticated;

-- ============================================
-- Step 10: Update existing users to have profiles
-- ============================================

-- Sync existing auth.users to user_profiles
INSERT INTO public.user_profiles (id, email, created_at, updated_at)
SELECT id, email, created_at, NOW()
FROM auth.users
ON CONFLICT (id) DO UPDATE SET
  email = EXCLUDED.email,
  updated_at = NOW();

-- ============================================
-- Verification queries (run these to test)
-- ============================================

-- Check your role:
-- SELECT public.get_user_role();

-- Check if you're admin:
-- SELECT public.is_admin();

-- List all users with roles:
-- SELECT id, email, role, is_blocked FROM public.user_profiles;

-- Make yourself admin (replace with your email):
-- UPDATE public.user_profiles SET role = 'admin' WHERE email = 'your@email.com';

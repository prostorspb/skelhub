/**
 * Setup Supabase Database Schema
 *
 * Run with: node scripts/setup-supabase.mjs
 */

import postgres from 'postgres';

// Session mode pooler (IPv4)
const DATABASE_URL = 'postgresql://postgres.sozjrhdclneprpjzryja:dMeRHDabZND0EMWZ@aws-0-us-east-1.pooler.supabase.com:5432/postgres';

const sql = postgres(DATABASE_URL, {
  ssl: 'require',
  max: 1,
  idle_timeout: 20,
  connect_timeout: 10,
});

const schema = `
-- Projects Table
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  share_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT 'Untitled',
  data JSONB NOT NULL,
  thumbnail_url TEXT,
  node_count INTEGER NOT NULL DEFAULT 0,
  edge_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_projects_user_id ON public.projects(user_id);
CREATE INDEX IF NOT EXISTS idx_projects_share_id ON public.projects(share_id);
CREATE INDEX IF NOT EXISTS idx_projects_updated_at ON public.projects(updated_at DESC);
`;

const rls = `
-- Enable RLS
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any (to avoid conflicts)
DROP POLICY IF EXISTS "Users can read own projects" ON public.projects;
DROP POLICY IF EXISTS "Users can insert own projects" ON public.projects;
DROP POLICY IF EXISTS "Users can update own projects" ON public.projects;
DROP POLICY IF EXISTS "Users can delete own projects" ON public.projects;
DROP POLICY IF EXISTS "Anyone can read shared projects" ON public.projects;

-- Create policies
CREATE POLICY "Users can read own projects" ON public.projects FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own projects" ON public.projects FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own projects" ON public.projects FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own projects" ON public.projects FOR DELETE USING (auth.uid() = user_id);
CREATE POLICY "Anyone can read shared projects" ON public.projects FOR SELECT USING (true);
`;

const trigger = `
-- Auto-update trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_projects_updated_at ON public.projects;
CREATE TRIGGER update_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
`;

const permissions = `
-- Permissions
GRANT ALL ON public.projects TO authenticated;
GRANT SELECT ON public.projects TO anon;
`;

async function main() {
  console.log('🚀 Setting up Supabase database schema...\n');

  try {
    console.log('1. Creating projects table...');
    await sql.unsafe(schema);
    console.log('   ✅ Table created\n');

    console.log('2. Setting up Row Level Security...');
    await sql.unsafe(rls);
    console.log('   ✅ RLS policies created\n');

    console.log('3. Creating update trigger...');
    await sql.unsafe(trigger);
    console.log('   ✅ Trigger created\n');

    console.log('4. Granting permissions...');
    await sql.unsafe(permissions);
    console.log('   ✅ Permissions granted\n');

    console.log('✨ Database setup complete!\n');

    // Verify table exists
    const tables = await sql`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'projects'
    `;

    if (tables.length > 0) {
      console.log('📋 Verification: projects table exists');
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.message.includes('already exists')) {
      console.log('\n💡 Some objects already exist. This is fine if you\'re re-running the script.');
    }
  } finally {
    await sql.end();
  }
}

main();

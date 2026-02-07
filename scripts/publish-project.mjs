#!/usr/bin/env node
/**
 * Publish NodePrint project to Supabase (public_projects table)
 *
 * Usage: node scripts/publish-project.mjs projects/cube-100.json
 * Output: http://localhost:5173/p/{share_id}
 *
 * Requires: SUPABASE_URL and SUPABASE_ANON_KEY in .env
 */

import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';
import { config } from 'dotenv';

// Load .env
config();

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY;
const BASE_URL = process.env.NODEPRINT_URL || 'http://localhost:5173';

function generateShareId() {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

async function publishProject(projectPath) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    console.error('Error: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be set in .env');
    process.exit(1);
  }

  const filePath = resolve(projectPath);
  if (!existsSync(filePath)) {
    console.error(`Error: File not found: ${filePath}`);
    process.exit(1);
  }

  const content = readFileSync(filePath, 'utf-8');
  const project = JSON.parse(content);
  const shareId = generateShareId();
  const projectId = crypto.randomUUID();

  // Use unified projects table with is_public = true
  const response = await fetch(`${SUPABASE_URL}/rest/v1/projects`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      'Prefer': 'return=representation',
    },
    body: JSON.stringify({
      id: projectId,
      user_id: null,  // No user - public project
      share_id: shareId,
      name: project.name || 'AI Generated',
      data: project,
      node_count: Object.keys(project.nodes || {}).length,
      edge_count: Object.keys(project.edges || {}).length,
      is_public: true,
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    console.error('Error publishing project:', error);
    process.exit(1);
  }

  const result = await response.json();
  const shareUrl = `${BASE_URL}/p/${result[0]?.share_id || shareId}`;

  console.log('Published!');
  console.log('');
  console.log('Share URL:', shareUrl);
  console.log('Share ID:', shareId);
  console.log('Expires in 7 days');

  return shareUrl;
}

// Main
const args = process.argv.slice(2);
if (args.length === 0) {
  console.log('Usage: node scripts/publish-project.mjs <project.json>');
  console.log('');
  console.log('Example: node scripts/publish-project.mjs projects/cube-100.json');
  process.exit(1);
}

publishProject(args[0]).catch(console.error);

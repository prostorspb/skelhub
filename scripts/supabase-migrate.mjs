#!/usr/bin/env node
/**
 * Supabase Migration Script
 *
 * Executes SQL migrations using Supabase Management API.
 * Requires SUPABASE_ACCESS_TOKEN in .env (personal access token from dashboard)
 *
 * Usage:
 *   node scripts/supabase-migrate.mjs <sql-file>
 *   node scripts/supabase-migrate.mjs docs/supabase_schema_v3_templates.sql
 *   node scripts/supabase-migrate.mjs --sql "SELECT * FROM projects LIMIT 5"
 *   node scripts/supabase-migrate.mjs --list-tables
 *   node scripts/supabase-migrate.mjs --check
 *
 * Setup:
 *   1. Go to: https://supabase.com/dashboard/account/tokens
 *   2. Create new access token
 *   3. Add to .env: SUPABASE_ACCESS_TOKEN=sbp_xxxxx
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SUPABASE_API = 'https://api.supabase.com';

// Load .env
function loadEnv() {
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) {
    console.error('❌ .env file not found');
    process.exit(1);
  }

  const envContent = fs.readFileSync(envPath, 'utf-8');
  const env = {};

  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const eqIndex = trimmed.indexOf('=');
    if (eqIndex > 0) {
      const key = trimmed.slice(0, eqIndex).trim();
      const value = trimmed.slice(eqIndex + 1).trim();
      env[key] = value;
    }
  }

  return env;
}

// Extract project ref from Supabase URL
function getProjectRef(supabaseUrl) {
  // https://sozjrhdclneprpjzryja.supabase.co -> sozjrhdclneprpjzryja
  const match = supabaseUrl.match(/https:\/\/([^.]+)\.supabase\.co/);
  return match ? match[1] : null;
}

// Execute SQL via Supabase Management API
async function executeSQL(projectRef, accessToken, sql) {
  const url = `${SUPABASE_API}/v1/projects/${projectRef}/database/query`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ query: sql }),
  });

  if (!response.ok) {
    const text = await response.text();
    let errorMessage = `HTTP ${response.status}`;
    try {
      const json = JSON.parse(text);
      errorMessage = json.message || json.error || text;
    } catch {
      errorMessage = text;
    }
    throw new Error(errorMessage);
  }

  return await response.json();
}

// Split SQL into individual statements (handles PostgreSQL syntax)
function splitStatements(sql) {
  const statements = [];
  let current = '';
  let inString = false;
  let stringChar = '';
  let inDollarQuote = false;
  let dollarTag = '';

  for (let i = 0; i < sql.length; i++) {
    const char = sql[i];
    const next = sql[i + 1] || '';

    // Handle dollar-quoted strings (PostgreSQL functions)
    if (!inString && char === '$') {
      const tagMatch = sql.slice(i).match(/^\$([a-zA-Z_]*)\$/);
      if (tagMatch) {
        if (!inDollarQuote) {
          inDollarQuote = true;
          dollarTag = tagMatch[0];
          current += tagMatch[0];
          i += tagMatch[0].length - 1;
          continue;
        } else if (sql.slice(i, i + dollarTag.length) === dollarTag) {
          current += dollarTag;
          i += dollarTag.length - 1;
          inDollarQuote = false;
          dollarTag = '';
          continue;
        }
      }
    }

    if (inDollarQuote) {
      current += char;
      continue;
    }

    // Handle regular strings
    if ((char === "'" || char === '"') && !inString) {
      inString = true;
      stringChar = char;
      current += char;
      continue;
    }

    if (inString && char === stringChar) {
      if (next === stringChar) {
        current += char + next;
        i++;
        continue;
      }
      inString = false;
      current += char;
      continue;
    }

    if (inString) {
      current += char;
      continue;
    }

    // Handle line comments
    if (char === '-' && next === '-') {
      const endOfLine = sql.indexOf('\n', i);
      if (endOfLine === -1) break;
      i = endOfLine;
      current += '\n';
      continue;
    }

    // Handle block comments
    if (char === '/' && next === '*') {
      const endComment = sql.indexOf('*/', i + 2);
      if (endComment === -1) break;
      i = endComment + 1;
      continue;
    }

    // Handle statement terminator
    if (char === ';') {
      const trimmed = current.trim();
      if (trimmed) {
        statements.push(trimmed);
      }
      current = '';
      continue;
    }

    current += char;
  }

  const trimmed = current.trim();
  if (trimmed) {
    statements.push(trimmed);
  }

  return statements;
}

// Main
async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.log(`
Supabase Migration Script

Usage:
  node scripts/supabase-migrate.mjs <sql-file>
  node scripts/supabase-migrate.mjs --sql "SELECT 1"
  node scripts/supabase-migrate.mjs --list-tables
  node scripts/supabase-migrate.mjs --check

Examples:
  node scripts/supabase-migrate.mjs docs/supabase_schema_v3_templates.sql
  node scripts/supabase-migrate.mjs --sql "SELECT * FROM projects LIMIT 5"

Setup:
  1. Go to: https://supabase.com/dashboard/account/tokens
  2. Click "Generate new token"
  3. Add to .env: SUPABASE_ACCESS_TOKEN=sbp_xxxxx
`);
    process.exit(0);
  }

  const env = loadEnv();
  const supabaseUrl = env.VITE_SUPABASE_URL;
  const accessToken = env.SUPABASE_ACCESS_TOKEN;

  if (!supabaseUrl) {
    console.error('❌ VITE_SUPABASE_URL not found in .env');
    process.exit(1);
  }

  const projectRef = getProjectRef(supabaseUrl);
  if (!projectRef) {
    console.error('❌ Could not extract project ref from VITE_SUPABASE_URL');
    process.exit(1);
  }

  if (!accessToken) {
    console.error(`
❌ SUPABASE_ACCESS_TOKEN not found in .env

To add it:
1. Go to: https://supabase.com/dashboard/account/tokens
2. Click "Generate new token"
3. Add to .env:
   SUPABASE_ACCESS_TOKEN=sbp_xxxxx

This is your personal access token, NOT the anon or service_role key.
`);
    process.exit(1);
  }

  let sql = '';

  // Parse arguments
  if (args[0] === '--sql') {
    sql = args.slice(1).join(' ');
  } else if (args[0] === '--list-tables') {
    sql = `
      SELECT table_name, table_type
      FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name;
    `;
  } else if (args[0] === '--check') {
    sql = 'SELECT 1 as connected, current_database() as database, current_user as user;';
  } else {
    const filePath = path.resolve(args[0]);
    if (!fs.existsSync(filePath)) {
      console.error(`❌ File not found: ${filePath}`);
      process.exit(1);
    }
    sql = fs.readFileSync(filePath, 'utf-8');
  }

  console.log(`🔌 Project: ${projectRef}`);

  try {
    const statements = splitStatements(sql);
    console.log(`📝 Found ${statements.length} SQL statement(s)\n`);

    let successCount = 0;
    let errorCount = 0;

    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i];
      const preview = stmt.slice(0, 70).replace(/\s+/g, ' ');
      process.stdout.write(`[${i + 1}/${statements.length}] ${preview}...`);

      try {
        const result = await executeSQL(projectRef, accessToken, stmt);
        console.log(' ✅');
        successCount++;

        // Show results for SELECT queries
        if (stmt.trim().toUpperCase().startsWith('SELECT') && result && result.length > 0) {
          console.log('   Result:', JSON.stringify(result, null, 2).split('\n').slice(0, 10).join('\n'));
          if (result.length > 5) {
            console.log(`   ... and ${result.length - 5} more rows`);
          }
        }
      } catch (error) {
        console.log(' ❌');
        console.log(`   Error: ${error.message}`);
        errorCount++;

        // Continue on some errors (like "already exists")
        if (error.message.includes('already exists')) {
          console.log('   (skipping - already exists)');
        }
      }
    }

    console.log(`\n✨ Done! Success: ${successCount}, Errors: ${errorCount}`);

  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

main();

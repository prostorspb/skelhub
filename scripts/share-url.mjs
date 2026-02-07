#!/usr/bin/env node
/**
 * Generate Share URL from NodePrint project JSON
 *
 * Usage: node scripts/share-url.mjs projects/cube-100.json
 * Output: http://localhost:5173/?data={base64}
 */

import { readFileSync } from 'fs';
import { resolve } from 'path';

const BASE_URL = process.env.NODEPRINT_URL || 'http://localhost:5173';

function createShareUrl(projectJson) {
  const json = JSON.stringify(projectJson);
  // Handle Unicode characters + URL-safe base64
  const base64 = Buffer.from(json, 'utf-8').toString('base64');
  // Make URL-safe: + -> -, / -> _, remove padding =
  const urlSafe = base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${BASE_URL}/?data=${urlSafe}`;
}

// Main
const args = process.argv.slice(2);
if (args.length === 0) {
  console.log('Usage: node scripts/share-url.mjs <project.json>');
  console.log('');
  console.log('Example: node scripts/share-url.mjs projects/cube-100.json');
  process.exit(1);
}

const filePath = resolve(args[0]);
try {
  const content = readFileSync(filePath, 'utf-8');
  const project = JSON.parse(content);
  const url = createShareUrl(project);

  console.log('Share URL:');
  console.log(url);
  console.log('');
  console.log(`URL length: ${url.length} characters`);
} catch (e) {
  console.error(`Error: ${e.message}`);
  process.exit(1);
}

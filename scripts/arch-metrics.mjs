#!/usr/bin/env node
/**
 * Architecture Metrics Script
 *
 * Collects and reports architecture metrics for refactoring tracking.
 * Run: node scripts/arch-metrics.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const TRACKED_FILES = [
  'src/stores/projectStore.ts',
  'src/stores/uiStore.ts',
  'src/components/admin/MaterialsTab.tsx',
  'src/services/materialsService.ts',
];

const FORBIDDEN_IMPORTS = [
  { from: 'src/services', pattern: /from\s+['"]\.\.\/stores/ },
];

function countLines(filePath) {
  try {
    const content = fs.readFileSync(path.join(ROOT, filePath), 'utf-8');
    return content.split('\n').length;
  } catch {
    return -1;
  }
}

function countFunctions(filePath) {
  try {
    const content = fs.readFileSync(path.join(ROOT, filePath), 'utf-8');
    // Count arrow functions, function declarations, and methods
    const patterns = [
      /const\s+\w+\s*=\s*\([^)]*\)\s*=>/g,
      /function\s+\w+/g,
      /\w+\s*:\s*\([^)]*\)\s*=>/g,
      /async\s+\w+\s*\(/g,
    ];
    let count = 0;
    for (const pattern of patterns) {
      const matches = content.match(pattern);
      if (matches) count += matches.length;
    }
    return count;
  } catch {
    return -1;
  }
}

function findViolations() {
  const violations = [];

  for (const rule of FORBIDDEN_IMPORTS) {
    const dir = path.join(ROOT, rule.from);
    if (!fs.existsSync(dir)) continue;

    const files = fs.readdirSync(dir).filter(f => f.endsWith('.ts'));
    for (const file of files) {
      const content = fs.readFileSync(path.join(dir, file), 'utf-8');
      const lines = content.split('\n');
      lines.forEach((line, idx) => {
        if (rule.pattern.test(line)) {
          violations.push({
            file: `${rule.from}/${file}`,
            line: idx + 1,
            violation: 'services → stores import',
            content: line.trim(),
          });
        }
      });
    }
  }

  return violations;
}

function countGetStateCalls() {
  const componentsDir = path.join(ROOT, 'src/components');
  let count = 0;

  function scanDir(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanDir(fullPath);
      } else if (entry.name.endsWith('.tsx')) {
        const content = fs.readFileSync(fullPath, 'utf-8');
        const matches = content.match(/\.getState\(\)/g);
        if (matches) count += matches.length;
      }
    }
  }

  scanDir(componentsDir);
  return count;
}

function generateReport() {
  console.log('='.repeat(60));
  console.log('ARCHITECTURE METRICS REPORT');
  console.log('Date:', new Date().toISOString().split('T')[0]);
  console.log('='.repeat(60));

  console.log('\n## File Size Metrics\n');
  console.log('| File | Lines | Functions |');
  console.log('|------|-------|-----------|');

  let totalLines = 0;
  const fileMetrics = [];

  for (const file of TRACKED_FILES) {
    const lines = countLines(file);
    const funcs = countFunctions(file);
    totalLines += lines > 0 ? lines : 0;
    fileMetrics.push({ file, lines, funcs });
    console.log(`| ${file} | ${lines} | ${funcs} |`);
  }

  console.log(`\n**Total monolith lines:** ${totalLines}`);

  console.log('\n## Architectural Violations\n');
  const violations = findViolations();
  if (violations.length === 0) {
    console.log('No violations found.');
  } else {
    for (const v of violations) {
      console.log(`- ${v.file}:${v.line} — ${v.violation}`);
      console.log(`  \`${v.content}\``);
    }
  }

  console.log('\n## Component getState() Calls\n');
  const getStateCalls = countGetStateCalls();
  console.log(`Found ${getStateCalls} getState() calls in components`);

  // Output JSON for CI
  const metrics = {
    date: new Date().toISOString(),
    files: fileMetrics,
    totalMonolithLines: totalLines,
    violations: violations.length,
    getStateCalls,
  };

  const outputPath = path.join(ROOT, 'arch-baseline.json');
  fs.writeFileSync(outputPath, JSON.stringify(metrics, null, 2));
  console.log(`\nJSON output saved to: arch-baseline.json`);

  // Exit with error if violations found
  if (violations.length > 0) {
    console.log('\n⚠️  VIOLATIONS DETECTED — fix before merging');
    process.exit(1);
  }

  console.log('\n✓ Metrics collection complete');
}

generateReport();

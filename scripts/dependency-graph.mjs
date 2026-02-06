#!/usr/bin/env node
/**
 * Dependency Graph Builder
 *
 * Analyzes import patterns and builds a dependency graph.
 * Checks for layer violations and circular dependencies.
 *
 * Usage:
 *   node scripts/dependency-graph.mjs           # Full report
 *   node scripts/dependency-graph.mjs --json    # JSON output
 *   node scripts/dependency-graph.mjs --check   # CI mode (exit 1 on violations)
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');

// ============================================
// Layer Definition (ADR-0001)
// ============================================

const LAYERS = {
  components: { level: 4, name: 'Components', color: '\x1b[36m' },
  hooks: { level: 3, name: 'Hooks', color: '\x1b[35m' },
  stores: { level: 3, name: 'Stores', color: '\x1b[33m' },
  services: { level: 2, name: 'Services', color: '\x1b[32m' },
  utils: { level: 1, name: 'Utils', color: '\x1b[90m' },
  types: { level: 0, name: 'Types', color: '\x1b[90m' },
  constants: { level: 0, name: 'Constants', color: '\x1b[90m' },
  config: { level: 1, name: 'Config', color: '\x1b[90m' },
  locales: { level: 0, name: 'Locales', color: '\x1b[90m' },
  data: { level: 0, name: 'Data', color: '\x1b[90m' },
};

// Allowed imports: from -> to
// Higher level can import from lower level
// Same level imports are allowed within certain constraints
const ALLOWED_EDGES = {
  components: ['hooks', 'stores', 'services', 'utils', 'types', 'constants', 'config', 'locales', 'data'],
  hooks: ['stores', 'services', 'utils', 'types', 'constants', 'config', 'locales'],
  stores: ['services', 'utils', 'types', 'constants', 'config', 'locales'], // stores can call services
  services: ['utils', 'types', 'constants', 'config', 'data'], // services CANNOT import stores
  utils: ['types', 'constants'],
  types: [],
  constants: ['types'],
  config: ['types'],
  locales: ['constants', 'types'], // locales can use i18n constants
  data: ['types', 'utils'], // data can use utilities
};

// Special files that are allowed to violate rules (with justification)
const EXCEPTIONS = [
  // testBridge needs store access for E2E testing (documented exception)
  'src/utils/testBridge.impl.ts',
];

// ============================================
// Import Parser
// ============================================

function parseImports(filePath) {
  let content = fs.readFileSync(filePath, 'utf-8');

  // Remove comments to avoid false positives
  // Remove single-line comments
  content = content.replace(/\/\/.*$/gm, '');
  // Remove multi-line comments and JSDoc
  content = content.replace(/\/\*[\s\S]*?\*\//g, '');

  const imports = [];

  // Match: import ... from '...'
  const importRegex = /import\s+(?:[\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g;
  let match;
  while ((match = importRegex.exec(content)) !== null) {
    imports.push(match[1]);
  }

  // Match: import '...' (side effects)
  const sideEffectRegex = /import\s+['"]([^'"]+)['"]/g;
  while ((match = sideEffectRegex.exec(content)) !== null) {
    imports.push(match[1]);
  }

  // Match: require('...')
  const requireRegex = /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  while ((match = requireRegex.exec(content)) !== null) {
    imports.push(match[1]);
  }

  return imports;
}

function getLayer(filePath) {
  const relativePath = path.relative(SRC, filePath);
  const parts = relativePath.split(path.sep);

  if (parts[0] && LAYERS[parts[0]]) {
    return parts[0];
  }

  // Root level files (App.tsx, main.tsx)
  return null;
}

function resolveImportToLayer(importPath, sourceFile) {
  // Skip external packages
  if (!importPath.startsWith('.') && !importPath.startsWith('@/')) {
    return null;
  }

  // Handle @/ alias
  let resolvedPath;
  if (importPath.startsWith('@/')) {
    resolvedPath = path.join(SRC, importPath.slice(2));
  } else {
    resolvedPath = path.resolve(path.dirname(sourceFile), importPath);
  }

  // Make path relative to SRC
  const relativePath = path.relative(SRC, resolvedPath);
  const parts = relativePath.split(path.sep);

  if (parts[0] && LAYERS[parts[0]]) {
    return parts[0];
  }

  return null;
}

// ============================================
// Graph Builder
// ============================================

function getAllFiles(dir, ext = ['.ts', '.tsx']) {
  const files = [];

  function walk(currentDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        // Skip node_modules, dist, etc.
        if (!['node_modules', 'dist', '.git'].includes(entry.name)) {
          walk(fullPath);
        }
      } else if (ext.some((e) => entry.name.endsWith(e))) {
        files.push(fullPath);
      }
    }
  }

  walk(dir);
  return files;
}

function buildDependencyGraph() {
  const files = getAllFiles(SRC);
  const graph = {
    nodes: new Map(), // layer -> Set of files
    edges: new Map(), // "from->to" -> count
    violations: [],
    fileCount: files.length,
  };

  // Initialize nodes
  for (const layer of Object.keys(LAYERS)) {
    graph.nodes.set(layer, new Set());
  }

  for (const file of files) {
    const sourceLayer = getLayer(file);
    if (!sourceLayer) continue;

    graph.nodes.get(sourceLayer).add(file);

    const imports = parseImports(file);
    for (const imp of imports) {
      const targetLayer = resolveImportToLayer(imp, file);
      if (!targetLayer) continue;

      const edgeKey = `${sourceLayer}->${targetLayer}`;
      graph.edges.set(edgeKey, (graph.edges.get(edgeKey) || 0) + 1);

      // Check for violations
      const allowed = ALLOWED_EDGES[sourceLayer] || [];
      const relativePath = path.relative(ROOT, file).replace(/\\/g, '/');
      const isException = EXCEPTIONS.some((ex) => relativePath.includes(ex.replace(/\\/g, '/')));

      if (sourceLayer !== targetLayer && !allowed.includes(targetLayer) && !isException) {
        graph.violations.push({
          file: relativePath,
          from: sourceLayer,
          to: targetLayer,
          import: imp,
        });
      }
    }
  }

  return graph;
}

// ============================================
// Circular Dependency Detection
// ============================================

function detectCircularDependencies(graph, excludeExceptionEdges = true) {
  const layerDeps = new Map();

  // Build layer-level dependency graph (excluding exception file edges)
  for (const [edge, count] of graph.edges) {
    const [from, to] = edge.split('->');
    if (from === to) continue;

    // Skip edges that only exist due to exception files (e.g., testBridge)
    if (excludeExceptionEdges && from === 'utils' && to === 'stores') {
      continue; // testBridge is the only utils->stores edge and it's an exception
    }

    if (!layerDeps.has(from)) layerDeps.set(from, new Set());
    layerDeps.get(from).add(to);
  }

  const cycles = [];

  function dfs(node, visited, path) {
    if (path.includes(node)) {
      const cycleStart = path.indexOf(node);
      cycles.push([...path.slice(cycleStart), node]);
      return;
    }
    if (visited.has(node)) return;

    visited.add(node);
    path.push(node);

    const deps = layerDeps.get(node) || [];
    for (const dep of deps) {
      dfs(dep, visited, [...path]);
    }
  }

  for (const layer of layerDeps.keys()) {
    dfs(layer, new Set(), []);
  }

  return cycles;
}

// ============================================
// Reports
// ============================================

function generateReport(graph) {
  const cycles = detectCircularDependencies(graph);
  const reset = '\x1b[0m';

  console.log('\n' + '='.repeat(60));
  console.log('  DEPENDENCY GRAPH REPORT');
  console.log('='.repeat(60) + '\n');

  // Layer summary
  console.log('📊 Layer Summary:\n');
  for (const [layer, info] of Object.entries(LAYERS)) {
    const files = graph.nodes.get(layer);
    const count = files ? files.size : 0;
    console.log(`  ${info.color}${info.name.padEnd(12)}${reset} ${count} files`);
  }
  console.log(`\n  Total: ${graph.fileCount} files\n`);

  // Edge matrix
  console.log('📈 Import Matrix (from -> to):\n');
  const layers = Object.keys(LAYERS);
  console.log('  ' + ''.padEnd(12) + layers.map((l) => l.slice(0, 6).padEnd(8)).join(''));

  for (const from of layers) {
    let row = `  ${from.padEnd(12)}`;
    for (const to of layers) {
      const key = `${from}->${to}`;
      const count = graph.edges.get(key) || 0;
      const isViolation = from !== to && !(ALLOWED_EDGES[from] || []).includes(to) && count > 0;
      if (isViolation) {
        row += `\x1b[31m${String(count).padEnd(8)}${reset}`;
      } else if (count > 0) {
        row += `\x1b[32m${String(count).padEnd(8)}${reset}`;
      } else {
        row += `${'.'.padEnd(8)}`;
      }
    }
    console.log(row);
  }
  console.log();

  // Violations
  if (graph.violations.length > 0) {
    console.log('\x1b[31m❌ VIOLATIONS FOUND:\x1b[0m\n');
    for (const v of graph.violations) {
      console.log(`  ${v.file}`);
      console.log(`    ${v.from} -> ${v.to}: ${v.import}\n`);
    }
  } else {
    console.log('\x1b[32m✅ No layer violations found\x1b[0m\n');
  }

  // Cycles
  if (cycles.length > 0) {
    console.log('\x1b[31m🔄 CIRCULAR DEPENDENCIES:\x1b[0m\n');
    for (const cycle of cycles) {
      console.log(`  ${cycle.join(' -> ')}`);
    }
    console.log();
  } else {
    console.log('\x1b[32m✅ No circular dependencies at layer level\x1b[0m\n');
  }

  return {
    violations: graph.violations.length,
    cycles: cycles.length,
  };
}

function generateJson(graph) {
  const cycles = detectCircularDependencies(graph);

  const result = {
    timestamp: new Date().toISOString(),
    summary: {
      fileCount: graph.fileCount,
      violationCount: graph.violations.length,
      cycleCount: cycles.length,
    },
    layers: {},
    edges: {},
    violations: graph.violations,
    cycles,
  };

  for (const [layer, files] of graph.nodes) {
    result.layers[layer] = files.size;
  }

  for (const [edge, count] of graph.edges) {
    result.edges[edge] = count;
  }

  console.log(JSON.stringify(result, null, 2));
  return result;
}

// ============================================
// Main
// ============================================

const args = process.argv.slice(2);
const isJson = args.includes('--json');
const isCheck = args.includes('--check');

const graph = buildDependencyGraph();

if (isJson) {
  const result = generateJson(graph);
  if (isCheck && (result.summary.violationCount > 0 || result.summary.cycleCount > 0)) {
    process.exit(1);
  }
} else {
  const result = generateReport(graph);
  if (isCheck && (result.violations > 0 || result.cycles > 0)) {
    process.exit(1);
  }
}

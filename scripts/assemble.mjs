#!/usr/bin/env node
/**
 * NodePrint Modular Project Assembler
 *
 * Собирает модульный проект в единый JSON файл для импорта в NodePrint.
 * Поддерживает генерацию AI-Index для эффективной работы с большими проектами.
 *
 * Usage:
 *   node scripts/assemble.mjs projects/human-skeleton
 *   node scripts/assemble.mjs projects/human-skeleton --validate
 *   node scripts/assemble.mjs projects/human-skeleton --with-index
 *   node scripts/assemble.mjs projects/human-skeleton --output=custom-name.json
 */

import { readFile, writeFile, readdir, stat, mkdir } from 'fs/promises';
import { join, dirname, basename, relative } from 'path';
import { fileURLToPath } from 'url';
import { existsSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));

// ============================================
// Configuration
// ============================================

const PROJECT_VERSION = '2.0';

const DEFAULT_CONNECTOR_CONFIG = {
  coreConfig: { type: 'sphere', size: 15 },
  tolerance: 0.2,
  wallThickness: 0,
  insertionDepth: 10,
  gripLength: 8,
  neckLength: 5,
  chamferEntry: 1,
  chamferTransition: 0.5,
  transitionType: 'chamfer',
  clusterThreshold: 5,
  enableClustering: true
};

// ============================================
// Helpers
// ============================================

async function readJson(filePath) {
  try {
    const content = await readFile(filePath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    throw new Error(`Failed to read ${filePath}: ${error.message}`);
  }
}

async function findComponents(dir, basePath = '') {
  const components = [];
  const entries = await readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    const relativePath = join(basePath, entry.name);

    if (entry.isDirectory()) {
      // Skip build directory
      if (entry.name === '_build') continue;

      // Recurse into subdirectories
      const subComponents = await findComponents(fullPath, relativePath);
      components.push(...subComponents);
    } else if (entry.isFile() && entry.name.endsWith('.json')) {
      // Skip meta files
      if (entry.name.startsWith('_')) continue;
      if (entry.name === 'manifest.json') continue;

      components.push({
        path: relativePath,
        fullPath
      });
    }
  }

  return components;
}

function prefixId(id, prefix) {
  return `${prefix}_${id}`;
}

function resolveProfile(profileId, profileMap, defaultProfile) {
  // If it's a named profile (like "bone_medium"), resolve to actual profile ID
  if (profileMap && profileMap[profileId]) {
    return profileMap[profileId];
  }
  // Otherwise return as-is or default
  return profileId || defaultProfile;
}

// ============================================
// AI-Index Generator
// ============================================

/**
 * Генерирует AI-Index для JSON файла проекта.
 * Анализирует структуру и создаёт карту секций с номерами строк.
 */
function generateAiIndex(output, jsonString) {
  const lines = jsonString.split('\n');
  const sections = {};

  // Ищем начало каждой секции по ключам верхнего уровня
  const topLevelKeys = ['id', 'name', 'version', 'nodes', 'edges', 'arcEdges',
                        'panels', 'constraints', 'constructionLines', 'referencePoints',
                        'connectorConfig', 'customProfiles', '_npm'];

  for (const key of topLevelKeys) {
    // Ищем строку с началом секции: "key":
    const pattern = new RegExp(`^\\s*"${key}"\\s*:`);

    for (let i = 0; i < lines.length; i++) {
      if (pattern.test(lines[i])) {
        const startLine = i + 1; // 1-based

        // Ищем конец секции (следующий ключ верхнего уровня или конец)
        let endLine = lines.length;
        let braceCount = 0;
        let started = false;

        for (let j = i; j < lines.length; j++) {
          const line = lines[j];

          // Считаем скобки для объектов/массивов
          for (const char of line) {
            if (char === '{' || char === '[') {
              braceCount++;
              started = true;
            } else if (char === '}' || char === ']') {
              braceCount--;
            }
          }

          // Если скобки закрылись и это не простое значение
          if (started && braceCount === 0) {
            endLine = j + 1; // 1-based
            break;
          }

          // Для простых значений (id, name, version)
          if (!started && (line.includes(',') || j === lines.length - 1)) {
            endLine = j + 1;
            break;
          }
        }

        const size = endLine - startLine + 1;

        // Добавляем только если секция достаточно большая или это важная секция
        if (size > 3 || ['nodes', 'edges', 'connectorConfig'].includes(key)) {
          sections[key] = {
            line: startLine,
            end: endLine,
            size,
            desc: getSectionDescription(key, output)
          };
        }

        break;
      }
    }
  }

  // Добавляем подсекции для nodes и edges по доменам
  if (output.nodes && Object.keys(output.nodes).length > 0) {
    const nodeDomains = groupByDomain(Object.keys(output.nodes));
    for (const [domain, nodeIds] of Object.entries(nodeDomains)) {
      const firstNode = nodeIds[0];
      const lastNode = nodeIds[nodeIds.length - 1];

      // Ищем строки первого и последнего узла
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].includes(`"${firstNode}"`)) {
          const startLine = i + 1;
          // Ищем последний узел
          for (let j = i; j < lines.length; j++) {
            if (lines[j].includes(`"${lastNode}"`)) {
              // Ищем конец объекта узла
              for (let k = j; k < lines.length; k++) {
                if (lines[k].trim().startsWith('}')) {
                  sections[`nodes/${domain}`] = {
                    line: startLine,
                    end: k + 1,
                    size: k - i + 1,
                    desc: `${nodeIds.length} nodes`
                  };
                  break;
                }
              }
              break;
            }
          }
          break;
        }
      }
    }
  }

  return {
    version: '1.0',
    generated: new Date().toISOString(),
    tool: 'nodeprint-assembler',
    totalLines: lines.length,
    sections
  };
}

function getSectionDescription(key, output) {
  const counts = {
    nodes: `${Object.keys(output.nodes || {}).length} nodes`,
    edges: `${Object.keys(output.edges || {}).length} edges`,
    arcEdges: `${Object.keys(output.arcEdges || {}).length} arcs`,
    panels: `${Object.keys(output.panels || {}).length} panels`,
    constraints: `${Object.keys(output.constraints || {}).length} constraints`,
    connectorConfig: 'Connector settings',
    customProfiles: `${Object.keys(output.customProfiles || {}).length} profiles`,
  };
  return counts[key] || '';
}

function groupByDomain(ids) {
  const domains = {};
  for (const id of ids) {
    const parts = id.split('_');
    const domain = parts[0] || 'default';
    if (!domains[domain]) domains[domain] = [];
    domains[domain].push(id);
  }
  return domains;
}

// ============================================
// Assembler
// ============================================

async function assemble(projectPath, options = {}) {
  const manifestPath = join(projectPath, 'manifest.json');

  if (!existsSync(manifestPath)) {
    throw new Error(`manifest.json not found in ${projectPath}`);
  }

  console.log(`\n📦 Assembling: ${projectPath}\n`);

  // Read manifest
  const manifest = await readJson(manifestPath);
  console.log(`   Assembly: ${manifest.assembly.name} v${manifest.assembly.version}`);

  // Initialize output structure
  const output = {
    id: manifest.assembly.id,
    name: manifest.assembly.name,
    version: PROJECT_VERSION,
    nodes: {},
    edges: {},
    arcEdges: {},
    panels: {},
    constraints: {},
    constructionLines: {},
    referencePoints: {},
    connectorConfig: DEFAULT_CONNECTOR_CONFIG,
    customProfiles: {},
    _npm: {
      version: manifest.npm_version,
      assembled_at: new Date().toISOString(),
      source: relative(process.cwd(), projectPath)
    }
  };

  // Find all component files
  const components = await findComponents(projectPath);
  console.log(`   Found ${components.length} component(s)\n`);

  // Statistics
  const stats = {
    domains: new Set(),
    modules: new Set(),
    components: 0,
    elements: 0,
    nodes: 0,
    edges: 0,
    ports: [],
    errors: [],
    warnings: []
  };

  // Process each component
  for (const comp of components) {
    const component = await readJson(comp.fullPath);

    // Skip if not a valid component (no nodes/edges)
    if (!component.nodes || !component.edges) {
      continue;
    }

    stats.components++;

    // Extract path parts for prefixing
    const pathParts = dirname(comp.path).split(/[/\\]/).filter(Boolean);
    const prefix = pathParts.join('_');

    // Track domains and modules
    if (pathParts[0]) stats.domains.add(pathParts[0]);
    if (pathParts[1]) stats.modules.add(`${pathParts[0]}/${pathParts[1]}`);

    console.log(`   📄 ${comp.path}`);

    // Count elements
    if (component.elements) {
      stats.elements += Object.keys(component.elements).length;
    }

    // Process nodes
    for (const [nodeId, node] of Object.entries(component.nodes)) {
      // Skip comment fields
      if (nodeId.startsWith('_')) continue;

      const prefixedId = prefixId(nodeId, prefix);
      output.nodes[prefixedId] = {
        id: prefixedId,
        position: node.position,
        // Preserve metadata for debugging
        _source: {
          component: comp.path,
          original_id: nodeId,
          element: node.element,
          anatomical: node.anatomical
        }
      };
      stats.nodes++;
    }

    // Process edges
    for (const [edgeId, edge] of Object.entries(component.edges)) {
      // Skip comment fields
      if (edgeId.startsWith('_')) continue;

      const prefixedId = prefixId(edgeId, prefix);
      const fromNode = prefixId(edge.fromNode, prefix);
      const toNode = prefixId(edge.toNode, prefix);

      // Resolve profile
      const profileId = resolveProfile(
        edge.profileId,
        manifest.profiles,
        manifest.defaults?.profileId || 'skewer_4'
      );

      output.edges[prefixedId] = {
        id: prefixedId,
        fromNode,
        toNode,
        profileId,
        _source: {
          component: comp.path,
          original_id: edgeId,
          element: edge.element,
          type: edge.type,
          joint_name: edge.joint_name
        }
      };
      stats.edges++;
    }

    // Collect ports
    if (component.ports) {
      // Get component name (without .json extension)
      const componentName = basename(comp.path, '.json');
      const fullPrefix = `${prefix}_${componentName}`;

      for (const [portName, port] of Object.entries(component.ports)) {
        stats.ports.push({
          id: `${fullPrefix}:${portName}`,
          node: prefixId(port.node, prefix),
          component: comp.path
        });
      }
    }
  }

  // Build port node map for connections
  // Port id format in stats.ports: "prefix:portName", e.g. "appendicular_lower-left_leg:ankle"
  // Connection address format: "appendicular/lower-left/leg:ankle"
  const portNodeMap = {};
  for (const port of stats.ports) {
    // Convert port.id format "prefix:portName" to connection address format
    // stats.ports has id like "appendicular_lower-left_leg:ankle"
    // manifest connections use "appendicular/lower-left/leg:ankle"
    // We need to map connection address → node id
    const connAddr = port.id.replace(/_/g, '/').replace(/\/([^/]+):/, '/$1:');
    portNodeMap[connAddr] = port.node;
    // Also store underscore version for easier lookup
    const underscoreAddr = port.id.replace(':', '_');
    portNodeMap[underscoreAddr] = port.node;
  }

  // Process connections from manifest
  if (manifest.connections) {
    console.log(`\n   🔗 Processing ${manifest.connections.length} connection(s)...`);

    for (const conn of manifest.connections) {
      console.log(`      ${conn.from} → ${conn.to}`);

      // Try direct lookup first
      let fromNodeId = portNodeMap[conn.from];
      let toNodeId = portNodeMap[conn.to];

      // If not found, try underscore format
      if (!fromNodeId) {
        const fromKey = conn.from.replace(/\//g, '_').replace(':', '_');
        fromNodeId = portNodeMap[fromKey];
      }
      if (!toNodeId) {
        const toKey = conn.to.replace(/\//g, '_').replace(':', '_');
        toNodeId = portNodeMap[toKey];
      }

      if (fromNodeId && toNodeId) {
        const connEdgeId = `conn_${conn.from.replace(/[/:]/g, '_')}_to_${conn.to.split(':').pop()}`;
        output.edges[connEdgeId] = {
          id: connEdgeId,
          fromNode: fromNodeId,
          toNode: toNodeId,
          profileId: conn.profileId || 'bone_medium',
          connection: true,
          label: conn.label || `Connection: ${conn.from} → ${conn.to}`
        };
        stats.edges++;
      } else {
        console.log(`      ⚠️ Could not resolve: from=${conn.from} (${fromNodeId || 'not found'}), to=${conn.to} (${toNodeId || 'not found'})`);
      }
    }
  }

  // Validation
  if (options.validate) {
    console.log('\n   🔍 Validating...');

    // Check for orphan nodes (nodes not connected to any edge)
    const connectedNodes = new Set();
    for (const edge of Object.values(output.edges)) {
      connectedNodes.add(edge.fromNode);
      connectedNodes.add(edge.toNode);
    }

    for (const nodeId of Object.keys(output.nodes)) {
      if (!connectedNodes.has(nodeId)) {
        stats.warnings.push({
          type: 'orphan_node',
          id: nodeId,
          message: `Node ${nodeId} is not connected to any edge`
        });
      }
    }

    // Check for edges referencing non-existent nodes
    for (const [edgeId, edge] of Object.entries(output.edges)) {
      if (!output.nodes[edge.fromNode]) {
        stats.errors.push({
          type: 'missing_node',
          edge: edgeId,
          node: edge.fromNode,
          message: `Edge ${edgeId} references non-existent fromNode ${edge.fromNode}`
        });
      }
      if (!output.nodes[edge.toNode]) {
        stats.errors.push({
          type: 'missing_node',
          edge: edgeId,
          node: edge.toNode,
          message: `Edge ${edgeId} references non-existent toNode ${edge.toNode}`
        });
      }
    }

    // Report validation results
    if (stats.errors.length > 0) {
      console.log(`\n   ❌ ${stats.errors.length} error(s):`);
      for (const err of stats.errors.slice(0, 5)) {
        console.log(`      - ${err.message}`);
      }
      if (stats.errors.length > 5) {
        console.log(`      ... and ${stats.errors.length - 5} more`);
      }
    }

    if (stats.warnings.length > 0) {
      console.log(`\n   ⚠️  ${stats.warnings.length} warning(s):`);
      for (const warn of stats.warnings.slice(0, 5)) {
        console.log(`      - ${warn.message}`);
      }
      if (stats.warnings.length > 5) {
        console.log(`      ... and ${stats.warnings.length - 5} more`);
      }
    }

    if (stats.errors.length === 0 && stats.warnings.length === 0) {
      console.log('      ✅ No issues found');
    }
  }

  // Write output
  const buildDir = join(projectPath, '_build');
  if (!existsSync(buildDir)) {
    await mkdir(buildDir, { recursive: true });
  }

  const outputFilename = options.output || 'assembled.json';
  const outputPath = join(buildDir, outputFilename);

  // Remove _source fields for production output (optional)
  if (!options.debug) {
    for (const node of Object.values(output.nodes)) {
      delete node._source;
    }
    for (const edge of Object.values(output.edges)) {
      delete edge._source;
    }
  }

  // Generate JSON string first (without index)
  let jsonString = JSON.stringify(output, null, 2);

  // Add AI-Index if requested
  if (options.withIndex) {
    console.log('\n   📑 Generating AI-Index...');

    // Generate index based on current JSON structure
    const aiIndex = generateAiIndex(output, jsonString);

    // Insert _ai_index at the beginning
    const outputWithIndex = {
      _ai_index: aiIndex,
      ...output
    };

    // Regenerate JSON with index
    jsonString = JSON.stringify(outputWithIndex, null, 2);

    // Recalculate line numbers (index shifted everything)
    const finalIndex = generateAiIndex(outputWithIndex, jsonString);
    outputWithIndex._ai_index = finalIndex;
    jsonString = JSON.stringify(outputWithIndex, null, 2);

    console.log(`      Sections: ${Object.keys(finalIndex.sections).length}`);
    console.log(`      Total lines: ${finalIndex.totalLines}`);
  }

  await writeFile(outputPath, jsonString);

  // Print summary
  console.log('\n   ────────────────────────────');
  console.log(`   📊 Summary:`);
  console.log(`      Domains:    ${stats.domains.size}`);
  console.log(`      Modules:    ${stats.modules.size}`);
  console.log(`      Components: ${stats.components}`);
  console.log(`      Elements:   ${stats.elements}`);
  console.log(`      Nodes:      ${stats.nodes}`);
  console.log(`      Edges:      ${stats.edges}`);
  console.log(`      Ports:      ${stats.ports.length}`);
  console.log('   ────────────────────────────');
  console.log(`\n   ✅ Output: ${outputPath}\n`);

  return {
    output,
    stats,
    outputPath
  };
}

// ============================================
// CLI
// ============================================

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    console.log(`
NodePrint Modular Project Assembler

Usage:
  node scripts/assemble.mjs <project-path> [options]

Options:
  --validate    Run validation checks
  --with-index  Add AI-Index for efficient AI reading
  --debug       Keep source metadata in output
  --output=NAME Custom output filename (default: assembled.json)
  --help, -h    Show this help

Examples:
  node scripts/assemble.mjs projects/human-skeleton
  node scripts/assemble.mjs projects/human-skeleton --validate --with-index
  node scripts/assemble.mjs projects/house-2floor --output=house.json
`);
    process.exit(0);
  }

  const projectPath = args[0];
  const options = {
    validate: args.includes('--validate'),
    withIndex: args.includes('--with-index'),
    debug: args.includes('--debug'),
    output: args.find(a => a.startsWith('--output='))?.split('=')[1]
  };

  try {
    await assemble(projectPath, options);
  } catch (error) {
    console.error(`\n❌ Error: ${error.message}\n`);
    process.exit(1);
  }
}

main();

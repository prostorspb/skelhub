#!/usr/bin/env node
/**
 * NodePrint Project Indexer
 *
 * Добавляет AI-Index в существующие JSON проекты NodePrint.
 * Позволяет AI эффективно читать большие проекты по секциям.
 *
 * Usage:
 *   node scripts/index-project.mjs <file.json>
 *   node scripts/index-project.mjs <file.json> --verify
 *   node scripts/index-project.mjs <file.json> --remove
 */

import { readFile, writeFile } from 'fs/promises';
import { basename } from 'path';

// ============================================
// AI-Index Generator
// ============================================

/**
 * Генерирует AI-Index для JSON файла проекта
 */
function generateAiIndex(data, jsonString) {
  const lines = jsonString.split('\n');
  const sections = {};

  // Ключи верхнего уровня NodePrint проекта
  const topLevelKeys = [
    '_ai_index', 'id', 'name', 'version',
    'nodes', 'edges', 'arcEdges', 'panels',
    'constraints', 'constructionLines', 'referencePoints',
    'connectorConfig', 'customProfiles', '_npm'
  ];

  for (const key of topLevelKeys) {
    if (key === '_ai_index') continue; // Пропускаем сам индекс

    const pattern = new RegExp(`^\\s*"${key}"\\s*:`);

    for (let i = 0; i < lines.length; i++) {
      if (pattern.test(lines[i])) {
        const startLine = i + 1;

        // Ищем конец секции
        let endLine = lines.length;
        let braceCount = 0;
        let started = false;

        for (let j = i; j < lines.length; j++) {
          const line = lines[j];

          for (const char of line) {
            if (char === '{' || char === '[') {
              braceCount++;
              started = true;
            } else if (char === '}' || char === ']') {
              braceCount--;
            }
          }

          if (started && braceCount === 0) {
            endLine = j + 1;
            break;
          }

          if (!started && (line.includes(',') || j === lines.length - 1)) {
            endLine = j + 1;
            break;
          }
        }

        const size = endLine - startLine + 1;

        if (size > 3 || ['nodes', 'edges', 'connectorConfig'].includes(key)) {
          sections[key] = {
            line: startLine,
            end: endLine,
            size,
            desc: getSectionDescription(key, data)
          };
        }

        break;
      }
    }
  }

  // Подсекции для nodes по доменам
  if (data.nodes && Object.keys(data.nodes).length > 20) {
    addDomainSubsections('nodes', data.nodes, lines, sections);
  }

  // Подсекции для edges по доменам
  if (data.edges && Object.keys(data.edges).length > 20) {
    addDomainSubsections('edges', data.edges, lines, sections);
  }

  return {
    version: '1.0',
    generated: new Date().toISOString(),
    tool: 'nodeprint-indexer',
    totalLines: lines.length,
    sections
  };
}

function addDomainSubsections(type, items, lines, sections) {
  const domains = {};

  for (const id of Object.keys(items)) {
    const parts = id.split('_');
    const domain = parts[0] || 'default';
    if (!domains[domain]) domains[domain] = [];
    domains[domain].push(id);
  }

  for (const [domain, ids] of Object.entries(domains)) {
    if (ids.length < 5) continue; // Пропускаем маленькие домены

    const firstId = ids[0];
    const lastId = ids[ids.length - 1];

    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes(`"${firstId}"`)) {
        const startLine = i + 1;

        for (let j = i; j < lines.length; j++) {
          if (lines[j].includes(`"${lastId}"`)) {
            // Ищем конец объекта
            let braceCount = 0;
            for (let k = j; k < lines.length; k++) {
              for (const char of lines[k]) {
                if (char === '{') braceCount++;
                if (char === '}') braceCount--;
              }
              if (braceCount <= 0) {
                sections[`${type}/${domain}`] = {
                  line: startLine,
                  end: k + 1,
                  size: k - i + 1,
                  desc: `${ids.length} items`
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

function getSectionDescription(key, data) {
  const counts = {
    nodes: `${Object.keys(data.nodes || {}).length} nodes`,
    edges: `${Object.keys(data.edges || {}).length} edges`,
    arcEdges: `${Object.keys(data.arcEdges || {}).length} arcs`,
    panels: `${Object.keys(data.panels || {}).length} panels`,
    constraints: `${Object.keys(data.constraints || {}).length} constraints`,
    connectorConfig: 'Connector settings',
    customProfiles: `${Object.keys(data.customProfiles || {}).length} profiles`,
  };
  return counts[key] || '';
}

// ============================================
// Commands
// ============================================

async function indexProject(filePath) {
  console.log(`\n📑 Indexing: ${basename(filePath)}\n`);

  const content = await readFile(filePath, 'utf-8');
  const data = JSON.parse(content);

  // Удаляем старый индекс если есть
  delete data._ai_index;

  // Генерируем JSON без индекса
  let jsonString = JSON.stringify(data, null, 2);

  // Создаём индекс
  const aiIndex = generateAiIndex(data, jsonString);

  // Добавляем индекс в начало
  const dataWithIndex = {
    _ai_index: aiIndex,
    ...data
  };

  // Перегенерируем с правильными номерами строк
  jsonString = JSON.stringify(dataWithIndex, null, 2);
  const finalIndex = generateAiIndex(dataWithIndex, jsonString);
  dataWithIndex._ai_index = finalIndex;

  // Записываем
  await writeFile(filePath, JSON.stringify(dataWithIndex, null, 2));

  console.log(`   Sections: ${Object.keys(finalIndex.sections).length}`);
  console.log(`   Total lines: ${finalIndex.totalLines}`);
  console.log(`\n   ✅ Index added\n`);

  return finalIndex;
}

async function verifyIndex(filePath) {
  console.log(`\n🔍 Verifying: ${basename(filePath)}\n`);

  const content = await readFile(filePath, 'utf-8');
  const data = JSON.parse(content);

  if (!data._ai_index) {
    console.log(`   ❌ No _ai_index found\n`);
    return false;
  }

  const lines = content.split('\n');
  const errors = [];

  for (const [name, section] of Object.entries(data._ai_index.sections)) {
    if (section.line > lines.length || section.end > lines.length) {
      errors.push(`${name}: line numbers exceed file length`);
    }
  }

  if (errors.length > 0) {
    console.log(`   ⚠️  ${errors.length} issue(s):`);
    for (const err of errors) {
      console.log(`      - ${err}`);
    }
    console.log(`\n   Run without --verify to reindex\n`);
    return false;
  }

  console.log(`   ✅ Index valid`);
  console.log(`   Sections: ${Object.keys(data._ai_index.sections).length}`);
  console.log(`   Generated: ${data._ai_index.generated}\n`);
  return true;
}

async function removeIndex(filePath) {
  console.log(`\n🗑️  Removing index: ${basename(filePath)}\n`);

  const content = await readFile(filePath, 'utf-8');
  const data = JSON.parse(content);

  if (!data._ai_index) {
    console.log(`   ⏭️  No index to remove\n`);
    return;
  }

  delete data._ai_index;
  await writeFile(filePath, JSON.stringify(data, null, 2));

  console.log(`   ✅ Index removed\n`);
}

// ============================================
// CLI
// ============================================

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    console.log(`
NodePrint Project Indexer

Adds AI-Index to NodePrint JSON projects for efficient AI reading.

Usage:
  node scripts/index-project.mjs <file.json> [options]

Options:
  --verify    Check if index is valid
  --remove    Remove index from file
  --help, -h  Show this help

Examples:
  node scripts/index-project.mjs public/projects/skeleton.json
  node scripts/index-project.mjs public/projects/skeleton.json --verify

AI-Index Format:
  {
    "_ai_index": {
      "sections": {
        "nodes": { "line": 50, "end": 500, "desc": "206 nodes" },
        "nodes/axial": { "line": 52, "end": 300, "desc": "80 items" },
        "edges": { "line": 502, "end": 1000, "desc": "300 edges" }
      }
    }
  }

AI Workflow:
  1. Read lines 1-30 to get _ai_index
  2. Find section: nodes/axial at lines 52-300
  3. Read only lines 52-300 (not entire file)
`);
    process.exit(0);
  }

  const filePath = args[0];
  const isVerify = args.includes('--verify');
  const isRemove = args.includes('--remove');

  try {
    if (isVerify) {
      await verifyIndex(filePath);
    } else if (isRemove) {
      await removeIndex(filePath);
    } else {
      await indexProject(filePath);
    }
  } catch (error) {
    console.error(`\n❌ Error: ${error.message}\n`);
    process.exit(1);
  }
}

main();

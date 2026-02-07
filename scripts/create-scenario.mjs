#!/usr/bin/env node
/**
 * Scenario Generator
 *
 * Creates YAML test scenarios from templates or descriptions.
 *
 * Usage:
 *   node scripts/create-scenario.mjs <name> [--template <type>]
 *
 * Templates:
 *   basic      - Simple test scenario (default)
 *   tutorial   - Video tutorial with narration
 *   visual     - Visual regression test
 *   feature    - Feature test with assertions
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCENARIOS_DIR = path.join(__dirname, '../tests/e2e/scenarios/examples');

// Colors
const c = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  dim: '\x1b[2m',
};

function log(msg, color = 'reset') {
  console.log(`${c[color]}${msg}${c.reset}`);
}

// Templates
const templates = {
  basic: (name) => `# ${name}
# Basic test scenario

meta:
  name: ${name}
  description: Basic test for ${name.toLowerCase()}
  tags: [e2e, basic]

setup:
  view: iso
  tool: draw
  plane: XZ
  gridSnap: 10

steps:
  - action: log
    message: Starting ${name}

  # === Setup ===
  - action: addNode
    position: [0, 0, 0]
    as: n1

  - action: addNode
    position: [100, 0, 0]
    as: n2

  # === Action ===
  - action: addEdge
    from: $n1
    to: $n2
    profileId: skewer_4

  # === Verify ===
  - action: assertNodeCount
    expected: 2

  - action: assertEdgeCount
    expected: 1

  - action: log
    message: ${name} completed successfully
`,

  tutorial: (name) => `# ${name}
# Video tutorial with narration

meta:
  name: ${name}
  description: Learn how to ${name.toLowerCase()}
  author: NodePrint
  tags: [video, tutorial]
  duration: 60
  language: en

setup:
  view: iso
  tool: select
  plane: XZ
  gridSnap: 10

steps:
  # === Introduction ===
  - action: narrate
    text: Welcome! In this tutorial, you'll learn ${name.toLowerCase()}.
    duration: 4000
    position: center

  - action: wait
    ms: 500

  # === Step 1 ===
  - action: narrate
    text: First, let's select the Draw tool.
    duration: 2500

  - action: setTool
    tool: draw
    delay: 800

  - action: narrate
    text: Great! The Draw tool is now active.
    duration: 2000

  # === Step 2 ===
  - action: narrate
    text: Now let's create our first node.
    duration: 2000

  - action: addNode
    position: [0, 0, 0]
    as: n1
    delay: 1000
    screenshot: step-1

  - action: narrate
    text: Excellent! You've created your first node.
    duration: 2500

  # === Step 3 ===
  - action: narrate
    text: Let's add another node and connect them.
    duration: 2500

  - action: addNode
    position: [100, 0, 0]
    as: n2
    delay: 800

  - action: addEdge
    from: $n1
    to: $n2
    profileId: skewer_4
    delay: 800
    screenshot: step-2

  - action: narrate
    text: Now you have two connected nodes!
    duration: 2500

  # === Conclusion ===
  - action: narrate
    text: Congratulations! You've completed this tutorial.
    duration: 3000
    position: center

  - action: log
    message: Tutorial completed
`,

  visual: (name) => `# ${name}
# Visual regression test

meta:
  name: ${name}
  description: Visual test for ${name.toLowerCase()}
  tags: [visual, regression]

setup:
  view: iso
  tool: select
  plane: XZ

steps:
  # === Setup structure ===
  - action: addNode
    position: [0, 0, 0]
    as: n1

  - action: addNode
    position: [100, 0, 0]
    as: n2

  - action: addNode
    position: [50, 0, 100]
    as: n3

  - action: addEdge
    from: $n1
    to: $n2

  - action: addEdge
    from: $n2
    to: $n3

  - action: addEdge
    from: $n3
    to: $n1

  - action: waitIdle

  # === Capture views ===
  - action: setView
    view: iso
    delay: 500

  - action: snapshot
    name: ${name.toLowerCase().replace(/\\s+/g, '-')}-iso
    maxDiffPixels: 200
    threshold: 0.15

  - action: setView
    view: top
    delay: 500

  - action: snapshot
    name: ${name.toLowerCase().replace(/\\s+/g, '-')}-top
    maxDiffPixels: 200
    threshold: 0.15

  - action: setView
    view: front
    delay: 500

  - action: snapshot
    name: ${name.toLowerCase().replace(/\\s+/g, '-')}-front
    maxDiffPixels: 200
    threshold: 0.15

  - action: log
    message: Visual test completed
`,

  feature: (name) => `# ${name}
# Feature test with comprehensive assertions

meta:
  name: ${name}
  description: Test ${name.toLowerCase()} functionality
  tags: [e2e, feature]

setup:
  view: iso
  tool: draw
  plane: XZ
  gridSnap: 10

steps:
  - action: log
    message: Testing ${name}

  # === Test Case 1: Basic operation ===
  - action: addNode
    position: [0, 0, 0]
    as: n1

  - action: assertNodeCount
    expected: 1

  - action: assertNodeExists
    id: $n1

  - action: assertNodePosition
    id: $n1
    position: [0, 0, 0]
    tolerance: 1

  # === Test Case 2: Multiple operations ===
  - action: addNode
    position: [100, 0, 0]
    as: n2

  - action: addNode
    position: [50, 0, 100]
    as: n3

  - action: assertNodeCount
    expected: 3

  # === Test Case 3: Edge creation ===
  - action: addEdge
    from: $n1
    to: $n2
    profileId: skewer_4
    as: e1

  - action: addEdge
    from: $n2
    to: $n3
    as: e2

  - action: addEdge
    from: $n3
    to: $n1
    as: e3

  - action: assertEdgeCount
    expected: 3

  # === Test Case 4: Selection ===
  - action: setTool
    tool: select

  - action: selectNode
    id: $n1

  - action: assertSelection
    type: node
    id: $n1

  - action: clearSelection

  - action: assertSelection
    type: null

  # === Test Case 5: Undo/Redo ===
  - action: undo

  - action: assertEdgeCount
    expected: 2

  - action: redo

  - action: assertEdgeCount
    expected: 3

  # === Cleanup ===
  - action: log
    message: All test cases passed for ${name}
`,
};

function showHelp() {
  console.log(`
${c.yellow}Scenario Generator${c.reset}

${c.blue}Usage:${c.reset}
  node scripts/create-scenario.mjs <name> [options]

${c.blue}Options:${c.reset}
  --template, -t <type>   Template type (basic, tutorial, visual, feature)
  --help, -h              Show this help

${c.blue}Templates:${c.reset}
  ${c.yellow}basic${c.reset}      Simple test scenario (default)
  ${c.yellow}tutorial${c.reset}   Video tutorial with narration
  ${c.yellow}visual${c.reset}     Visual regression test with snapshots
  ${c.yellow}feature${c.reset}    Feature test with comprehensive assertions

${c.blue}Examples:${c.reset}
  node scripts/create-scenario.mjs "My Test"
  node scripts/create-scenario.mjs "Quick Start" --template tutorial
  node scripts/create-scenario.mjs "Selection" --template feature
`);
}

function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    showHelp();
    process.exit(0);
  }

  // Parse arguments
  let name = '';
  let template = 'basic';

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--template' || args[i] === '-t') {
      template = args[++i];
    } else if (!args[i].startsWith('-')) {
      name = args[i];
    }
  }

  if (!name) {
    log('Please specify a scenario name', 'red');
    process.exit(1);
  }

  if (!templates[template]) {
    log(`Unknown template: ${template}`, 'red');
    log(`Available: ${Object.keys(templates).join(', ')}`, 'dim');
    process.exit(1);
  }

  // Generate filename
  const filename = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') + '.yaml';

  const filepath = path.join(SCENARIOS_DIR, filename);

  // Check if exists
  if (fs.existsSync(filepath)) {
    log(`Scenario already exists: ${filename}`, 'red');
    process.exit(1);
  }

  // Ensure directory exists
  if (!fs.existsSync(SCENARIOS_DIR)) {
    fs.mkdirSync(SCENARIOS_DIR, { recursive: true });
  }

  // Generate content
  const content = templates[template](name);

  // Write file
  fs.writeFileSync(filepath, content);

  log(`\n✓ Created scenario: ${filepath}`, 'green');
  log(`\nTemplate: ${template}`, 'dim');
  log(`\nNext steps:`, 'blue');
  log(`  1. Edit the scenario file to customize`, 'dim');
  log(`  2. Run: pnpm scenario:run ${filename}`, 'dim');
  if (template === 'tutorial') {
    log(`  3. Generate video: pnpm video:generate ${filename}`, 'dim');
  }
  log('');
}

main();

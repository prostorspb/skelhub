#!/usr/bin/env node
/**
 * Test Runner CLI
 *
 * Unified interface for all NodePrint test commands.
 * Used by /test agent skill.
 *
 * Usage:
 *   node scripts/test-runner.mjs <command> [options]
 *
 * Commands:
 *   run [filter]     Run E2E tests
 *   visual           Run visual regression tests
 *   scenarios        Run YAML scenarios
 *   video <name>     Generate video for scenario
 *   summary          Show test summary
 *   list             List available tests/scenarios
 *   create <name>    Create new scenario template
 */

import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.join(__dirname, '..');
const SCENARIOS_DIR = path.join(ROOT_DIR, 'tests/e2e/scenarios/examples');

// Colors
const c = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(msg, color = 'reset') {
  console.log(`${c[color]}${msg}${c.reset}`);
}

function header(title) {
  log('\n' + '═'.repeat(60), 'cyan');
  log(`  ${title}`, 'bold');
  log('═'.repeat(60), 'cyan');
}

/**
 * Run a command and stream output
 */
function runCommand(cmd, args = []) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, {
      stdio: 'inherit',
      shell: true,
      cwd: ROOT_DIR,
    });

    proc.on('close', (code) => {
      if (code === 0) resolve(code);
      else reject(new Error(`Command failed with code ${code}`));
    });

    proc.on('error', reject);
  });
}

/**
 * Show help
 */
function showHelp() {
  console.log(`
${c.bold}NodePrint Test Runner${c.reset}

${c.cyan}Usage:${c.reset}
  node scripts/test-runner.mjs <command> [options]

${c.cyan}Commands:${c.reset}
  ${c.yellow}run${c.reset} [filter]         Run E2E tests (optional filter pattern)
  ${c.yellow}visual${c.reset}               Run visual regression tests
  ${c.yellow}scenarios${c.reset}            Run all YAML scenarios
  ${c.yellow}video${c.reset} <name>         Generate video for scenario
  ${c.yellow}summary${c.reset}              Show test results summary
  ${c.yellow}list${c.reset}                 List available tests and scenarios
  ${c.yellow}create${c.reset} <name>        Create new scenario from template

${c.cyan}Options:${c.reset}
  --headed           Run with visible browser
  --debug            Run in debug mode
  --verbose          Show detailed output
  --quality <level>  Video quality (low/medium/high)
  --help, -h         Show this help

${c.cyan}Examples:${c.reset}
  node scripts/test-runner.mjs run
  node scripts/test-runner.mjs run "node creation"
  node scripts/test-runner.mjs visual
  node scripts/test-runner.mjs video video-quickstart
  node scripts/test-runner.mjs create my-new-test
`);
}

/**
 * Run E2E tests
 */
async function runTests(filter, options) {
  header('Running E2E Tests');

  const args = ['test:e2e'];

  if (options.headed) args.push('--', '--headed');
  if (options.debug) args.push('--', '--debug');
  if (filter) args.push('--', '--grep', filter);

  log(`\nFilter: ${filter || '(all tests)'}`, 'dim');
  log(`Command: pnpm ${args.join(' ')}\n`, 'dim');

  try {
    await runCommand('pnpm', args);
    log('\n✓ Tests completed successfully', 'green');
  } catch (err) {
    log('\n✗ Some tests failed', 'red');
    process.exit(1);
  }
}

/**
 * Run visual regression tests
 */
async function runVisualTests(options) {
  header('Running Visual Regression Tests');

  const args = ['ci:visual'];
  if (options.headed) args.push('--', '--headed');

  log(`\nCommand: pnpm ${args.join(' ')}\n`, 'dim');

  try {
    await runCommand('pnpm', args);
    log('\n✓ Visual tests passed', 'green');
  } catch (err) {
    log('\n✗ Visual differences detected', 'red');
    log('Run "pnpm test:e2e:update -- tests/e2e/visual/" to update baselines', 'yellow');
    process.exit(1);
  }
}

/**
 * Run scenario tests
 */
async function runScenarios(options) {
  header('Running YAML Scenarios');

  const args = ['scenario:all'];
  if (!options.verbose) {
    // Remove --verbose from scenario:all
  }

  log(`\nCommand: pnpm ${args.join(' ')}\n`, 'dim');

  try {
    await runCommand('pnpm', args);
    log('\n✓ All scenarios passed', 'green');
  } catch (err) {
    log('\n✗ Some scenarios failed', 'red');
    process.exit(1);
  }
}

/**
 * Generate video
 */
async function generateVideo(name, options) {
  header(`Generating Video: ${name}`);

  // Resolve scenario path
  let scenarioPath = name;
  if (!name.endsWith('.yaml') && !name.endsWith('.yml')) {
    scenarioPath = name + '.yaml';
  }

  const fullPath = path.join(SCENARIOS_DIR, scenarioPath);
  if (!fs.existsSync(fullPath)) {
    log(`\n✗ Scenario not found: ${scenarioPath}`, 'red');
    log('\nAvailable scenarios:', 'yellow');
    listScenarios();
    process.exit(1);
  }

  const args = ['video:generate', scenarioPath];
  if (options.quality) args.push('--quality', options.quality);
  if (options.verbose) args.push('--verbose');

  log(`\nScenario: ${scenarioPath}`, 'dim');
  log(`Quality: ${options.quality || 'medium'}`, 'dim');
  log(`Command: pnpm ${args.join(' ')}\n`, 'dim');

  try {
    await runCommand('pnpm', args);
    log('\n✓ Video generated successfully', 'green');
    log(`Output: test-results/videos/`, 'dim');
  } catch (err) {
    log('\n✗ Video generation failed', 'red');
    process.exit(1);
  }
}

/**
 * Show test summary
 */
async function showSummary() {
  await runCommand('pnpm', ['test:summary']);
}

/**
 * List available scenarios
 */
function listScenarios() {
  if (!fs.existsSync(SCENARIOS_DIR)) {
    log('No scenarios found', 'yellow');
    return;
  }

  const files = fs.readdirSync(SCENARIOS_DIR)
    .filter(f => f.endsWith('.yaml') || f.endsWith('.yml'));

  for (const file of files) {
    log(`  ${file}`, 'dim');
  }
}

/**
 * List available tests
 */
function listTests() {
  header('Available Tests');

  // E2E tests
  log('\n📁 E2E Tests (tests/e2e/basic/):', 'blue');
  const basicDir = path.join(ROOT_DIR, 'tests/e2e/basic');
  if (fs.existsSync(basicDir)) {
    const files = fs.readdirSync(basicDir).filter(f => f.endsWith('.spec.ts'));
    for (const file of files) {
      log(`  ${file}`, 'dim');
    }
  }

  // Visual tests
  log('\n📁 Visual Tests (tests/e2e/visual/):', 'blue');
  const visualDir = path.join(ROOT_DIR, 'tests/e2e/visual');
  if (fs.existsSync(visualDir)) {
    const files = fs.readdirSync(visualDir).filter(f => f.endsWith('.spec.ts'));
    for (const file of files) {
      log(`  ${file}`, 'dim');
    }
  }

  // Scenarios
  log('\n📁 YAML Scenarios (tests/e2e/scenarios/examples/):', 'blue');
  listScenarios();

  log('');
}

/**
 * Create new scenario from template
 */
function createScenario(name) {
  header(`Creating Scenario: ${name}`);

  const filename = name.replace(/[^a-z0-9-]/gi, '-').toLowerCase() + '.yaml';
  const filepath = path.join(SCENARIOS_DIR, filename);

  if (fs.existsSync(filepath)) {
    log(`\n✗ Scenario already exists: ${filename}`, 'red');
    process.exit(1);
  }

  const template = `# ${name}
# Created: ${new Date().toISOString().split('T')[0]}

meta:
  name: ${name}
  description: Description of what this scenario tests
  tags: [e2e]

setup:
  view: iso
  tool: draw
  plane: XZ
  gridSnap: 10

steps:
  # Setup
  - action: log
    message: Starting ${name}

  # Add your test steps here
  - action: addNode
    position: [0, 0, 0]
    as: n1
    description: Create first node

  - action: assertNodeCount
    expected: 1

  # Cleanup
  - action: log
    message: ${name} completed
`;

  fs.writeFileSync(filepath, template);
  log(`\n✓ Created: ${filepath}`, 'green');
  log('\nEdit the file to add your test steps.', 'dim');
  log('Run with: pnpm scenario:run ' + filename, 'dim');
}

// Main
async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    showHelp();
    process.exit(0);
  }

  const command = args[0];
  const options = {
    headed: args.includes('--headed'),
    debug: args.includes('--debug'),
    verbose: args.includes('--verbose'),
    quality: args.includes('--quality') ? args[args.indexOf('--quality') + 1] : null,
  };

  // Get non-flag arguments
  const positionalArgs = args.filter(a => !a.startsWith('--'));

  try {
    switch (command) {
      case 'run':
        await runTests(positionalArgs[1], options);
        break;

      case 'visual':
        await runVisualTests(options);
        break;

      case 'scenarios':
        await runScenarios(options);
        break;

      case 'video':
        if (!positionalArgs[1]) {
          log('Please specify scenario name', 'red');
          log('Example: node scripts/test-runner.mjs video video-quickstart', 'dim');
          process.exit(1);
        }
        await generateVideo(positionalArgs[1], options);
        break;

      case 'summary':
        await showSummary();
        break;

      case 'list':
        listTests();
        break;

      case 'create':
        if (!positionalArgs[1]) {
          log('Please specify scenario name', 'red');
          log('Example: node scripts/test-runner.mjs create my-new-test', 'dim');
          process.exit(1);
        }
        createScenario(positionalArgs[1]);
        break;

      default:
        log(`Unknown command: ${command}`, 'red');
        showHelp();
        process.exit(1);
    }
  } catch (err) {
    log(`\nError: ${err.message}`, 'red');
    process.exit(1);
  }
}

main();

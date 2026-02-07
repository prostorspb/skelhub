#!/usr/bin/env node
/**
 * Scenario Runner CLI
 *
 * Run scenarios from command line using Playwright.
 *
 * Usage:
 *   node scripts/run-scenario.mjs <scenario-file>
 *   node scripts/run-scenario.mjs --list
 *   node scripts/run-scenario.mjs --all
 */

import { chromium } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { parse as parseYAML } from 'yaml';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCENARIOS_DIR = path.join(__dirname, '../tests/e2e/scenarios/examples');
const BASE_URL = process.env.BASE_URL || 'http://localhost:5173';

// Colors for terminal output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  dim: '\x1b[2m',
};

function log(msg, color = 'reset') {
  console.log(`${colors[color]}${msg}${colors.reset}`);
}

// List available scenarios
function listScenarios() {
  if (!fs.existsSync(SCENARIOS_DIR)) {
    log('No scenarios directory found', 'red');
    return [];
  }

  const files = fs.readdirSync(SCENARIOS_DIR)
    .filter(f => f.endsWith('.yaml') || f.endsWith('.yml'));

  log('\nAvailable scenarios:', 'blue');
  log('=' .repeat(50), 'dim');

  for (const file of files) {
    const filepath = path.join(SCENARIOS_DIR, file);
    const content = fs.readFileSync(filepath, 'utf-8');
    const data = parseYAML(content);
    const name = data?.meta?.name || file;
    const desc = data?.meta?.description || '';

    log(`  ${file}`, 'yellow');
    log(`    ${name}`, 'green');
    if (desc) log(`    ${desc}`, 'dim');
    console.log();
  }

  return files;
}

// Parse scenario file
function parseScenario(filepath) {
  const content = fs.readFileSync(filepath, 'utf-8');
  return parseYAML(content);
}

// Run a single scenario
async function runScenario(filepath, options = {}) {
  const scenario = parseScenario(filepath);
  const filename = path.basename(filepath, path.extname(filepath));

  log(`\n▶ Running: ${scenario.meta.name}`, 'blue');
  if (scenario.meta.description) {
    log(`  ${scenario.meta.description}`, 'dim');
  }

  const browser = await chromium.launch({
    headless: !options.headed,
    args: ['--use-gl=angle', '--use-angle=swiftshader'],
  });

  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    recordVideo: options.video ? {
      dir: `./test-results/videos/${filename}`,
      size: { width: 1920, height: 1080 },
    } : undefined,
  });

  const page = await context.newPage();

  try {
    // Navigate to app
    await page.goto(BASE_URL);
    await page.waitForSelector('canvas', { timeout: 30000 });

    // Wait for test bridge
    await page.waitForFunction(
      () => window.__NODEPRINT_TEST__?.isReady() === true,
      { timeout: 30000 }
    );

    // Execute setup
    if (scenario.setup) {
      await page.evaluate((setup) => {
        const bridge = window.__NODEPRINT_TEST__;
        if (setup.view) bridge.viewport.setView(setup.view);
        if (setup.tool) bridge.actions.setTool(setup.tool);
        if (setup.plane) bridge.actions.setDrawPlane(setup.plane);
        if (setup.gridSnap) bridge.actions.setGridSnap(setup.gridSnap);
        bridge.actions.clearProject();
      }, scenario.setup);

      await page.evaluate(() => window.__NODEPRINT_TEST__.wait.forIdle());
    }

    // Execute steps
    const variables = {};
    let stepIndex = 0;

    for (const step of scenario.steps) {
      stepIndex++;

      if (options.verbose) {
        log(`  [${stepIndex}/${scenario.steps.length}] ${step.action}`, 'dim');
      }

      // Execute step via bridge
      const result = await page.evaluate(async ({ step, variables }) => {
        const bridge = window.__NODEPRINT_TEST__;

        // Helper to resolve variables
        const resolve = (val) => {
          if (typeof val === 'string' && val.startsWith('$')) {
            return variables[val.slice(1)] || val;
          }
          return val;
        };

        switch (step.action) {
          case 'addNode': {
            const id = bridge.actions.addNode(step.position);
            if (step.as) return { varName: step.as, varValue: id };
            break;
          }
          case 'addEdge': {
            const from = resolve(step.from);
            const to = resolve(step.to);
            const id = bridge.actions.addEdge(from, to, step.profileId);
            if (step.as) return { varName: step.as, varValue: id };
            break;
          }
          case 'deleteNode':
            bridge.actions.deleteNode(resolve(step.id));
            break;
          case 'deleteEdge':
            bridge.actions.deleteEdge(resolve(step.id));
            break;
          case 'moveNode':
            bridge.actions.moveNode(resolve(step.id), step.position);
            break;
          case 'selectNode':
            bridge.actions.setSelection('node', resolve(step.id));
            break;
          case 'selectEdge':
            bridge.actions.setSelection('edge', resolve(step.id));
            break;
          case 'clearSelection':
            bridge.actions.clearSelection();
            break;
          case 'setTool':
            bridge.actions.setTool(step.tool);
            break;
          case 'setPlane':
            bridge.actions.setDrawPlane(step.plane);
            break;
          case 'setView':
            bridge.viewport.setView(step.view);
            break;
          case 'setGridSnap':
            bridge.actions.setGridSnap(step.value);
            break;
          case 'undo':
            bridge.actions.undo();
            break;
          case 'redo':
            bridge.actions.redo();
            break;
          case 'wait':
            await new Promise(r => setTimeout(r, step.ms));
            break;
          case 'waitIdle':
            await bridge.wait.forIdle(step.timeout);
            break;
          case 'waitRender':
            await bridge.wait.forRender();
            break;
          case 'clearProject':
            bridge.actions.clearProject();
            break;
          case 'assertNodeCount': {
            const count = Object.keys(bridge.state.project().nodes).length;
            if (count !== step.expected) {
              throw new Error(`Expected ${step.expected} nodes, got ${count}`);
            }
            break;
          }
          case 'assertEdgeCount': {
            const count = Object.keys(bridge.state.project().edges).length;
            if (count !== step.expected) {
              throw new Error(`Expected ${step.expected} edges, got ${count}`);
            }
            break;
          }
          case 'assertTool': {
            const ui = bridge.state.ui();
            if (ui.activeTool !== step.tool) {
              throw new Error(`Expected tool ${step.tool}, got ${ui.activeTool}`);
            }
            break;
          }
          case 'assertSelection': {
            const ui = bridge.state.ui();
            if (step.type === null) {
              if (ui.selection !== null) {
                throw new Error(`Expected no selection, got ${ui.selection?.type}`);
              }
            } else {
              if (!ui.selection || ui.selection.type !== step.type) {
                throw new Error(`Expected ${step.type} selection`);
              }
              if (step.id && ui.selection.id !== resolve(step.id)) {
                throw new Error(`Expected selection ${step.id}`);
              }
            }
            break;
          }
          case 'log':
            bridge.debug.log(step.message);
            break;
          case 'narrate':
            // In CLI mode, just log narration
            console.log(`[Narrate] ${step.text}`);
            break;
          default:
            // Ignore unknown actions in CLI
            break;
        }

        return null;
      }, { step, variables });

      // Store variable if returned
      if (result?.varName) {
        variables[result.varName] = result.varValue;
      }

      // Delay between steps
      const delay = step.delay ?? 300;
      if (delay > 0) {
        await new Promise(r => setTimeout(r, delay));
      }

      // Take screenshot if requested
      if (step.screenshot) {
        const screenshotDir = `./test-results/scenarios/${filename}`;
        if (!fs.existsSync(screenshotDir)) {
          fs.mkdirSync(screenshotDir, { recursive: true });
        }
        await page.screenshot({
          path: `${screenshotDir}/${step.screenshot}.png`,
        });
      }
    }

    log(`✓ Completed: ${scenario.meta.name}`, 'green');
    log(`  ${scenario.steps.length} steps executed`, 'dim');

    return { success: true, steps: scenario.steps.length };
  } catch (error) {
    log(`✗ Failed: ${scenario.meta.name}`, 'red');
    log(`  ${error.message}`, 'red');

    // Screenshot on failure
    try {
      const screenshotDir = `./test-results/scenarios/${filename}`;
      if (!fs.existsSync(screenshotDir)) {
        fs.mkdirSync(screenshotDir, { recursive: true });
      }
      await page.screenshot({
        path: `${screenshotDir}/failure.png`,
      });
    } catch {}

    return { success: false, error: error.message };
  } finally {
    await context.close();
    await browser.close();
  }
}

// Main
async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    console.log(`
Scenario Runner CLI

Usage:
  node scripts/run-scenario.mjs <scenario-file>    Run a single scenario
  node scripts/run-scenario.mjs --list             List available scenarios
  node scripts/run-scenario.mjs --all              Run all scenarios

Options:
  --headed      Run with visible browser
  --video       Record video of execution
  --verbose     Show each step
  --help, -h    Show this help
`);
    process.exit(0);
  }

  if (args.includes('--list')) {
    listScenarios();
    process.exit(0);
  }

  const options = {
    headed: args.includes('--headed'),
    video: args.includes('--video'),
    verbose: args.includes('--verbose'),
  };

  if (args.includes('--all')) {
    // Run all scenarios
    const files = listScenarios();
    let passed = 0;
    let failed = 0;

    for (const file of files) {
      const filepath = path.join(SCENARIOS_DIR, file);
      const result = await runScenario(filepath, options);
      if (result.success) passed++;
      else failed++;
    }

    console.log();
    log('=' .repeat(50), 'dim');
    log(`Results: ${passed} passed, ${failed} failed`, passed > 0 && failed === 0 ? 'green' : 'red');

    process.exit(failed > 0 ? 1 : 0);
  }

  // Run single scenario
  const scenarioArg = args.find(a => !a.startsWith('--'));
  if (!scenarioArg) {
    log('Please specify a scenario file', 'red');
    process.exit(1);
  }

  // Resolve scenario path
  let filepath = scenarioArg;
  if (!path.isAbsolute(filepath)) {
    // Check if it's in examples directory
    const examplePath = path.join(SCENARIOS_DIR, scenarioArg);
    if (fs.existsSync(examplePath)) {
      filepath = examplePath;
    } else if (fs.existsSync(examplePath + '.yaml')) {
      filepath = examplePath + '.yaml';
    } else if (fs.existsSync(examplePath + '.yml')) {
      filepath = examplePath + '.yml';
    }
  }

  if (!fs.existsSync(filepath)) {
    log(`Scenario file not found: ${filepath}`, 'red');
    process.exit(1);
  }

  const result = await runScenario(filepath, options);
  process.exit(result.success ? 0 : 1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

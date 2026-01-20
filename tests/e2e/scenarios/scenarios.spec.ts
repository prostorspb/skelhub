/**
 * Scenario Runner Tests
 *
 * Discovers and runs all YAML scenarios as Playwright tests.
 * Each scenario file becomes a test case.
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { test, expect } from '../fixtures/nodeprint';
import { parseScenarioFile } from './parser';
import { executeScenario } from './executor';

// ES module __dirname equivalent
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Scenarios directory
const SCENARIOS_DIR = path.join(__dirname, 'examples');

// Discover all scenario files
function discoverScenarios(): string[] {
  if (!fs.existsSync(SCENARIOS_DIR)) {
    return [];
  }

  return fs.readdirSync(SCENARIOS_DIR)
    .filter(f => f.endsWith('.yaml') || f.endsWith('.yml'))
    .map(f => path.join(SCENARIOS_DIR, f));
}

// Get scenario files
const scenarioFiles = discoverScenarios();

test.describe('Scenario Tests', () => {
  // Skip if no scenarios found
  test.skip(scenarioFiles.length === 0, 'No scenario files found');

  for (const filepath of scenarioFiles) {
    const filename = path.basename(filepath, path.extname(filepath));

    test(`scenario: ${filename}`, async ({ page, bridge }) => {
      // Parse scenario
      const scenario = parseScenarioFile(filepath);

      // Execute scenario
      const result = await executeScenario(scenario, page, bridge, {
        verbose: true,
        screenshotDir: `./test-results/scenarios/${filename}`,
        stopOnFailure: true,
      });

      // Assert success
      expect(result.success, `Scenario failed at step ${result.failedStep}: ${result.error}`).toBe(true);
      expect(result.stepsExecuted).toBe(result.totalSteps);
    });
  }
});

// Individual scenario tests for specific testing
test.describe('Individual Scenarios', () => {
  test('first-edge tutorial', async ({ page, bridge }) => {
    const filepath = path.join(SCENARIOS_DIR, '01-first-edge.yaml');
    test.skip(!fs.existsSync(filepath), 'Scenario file not found');

    const scenario = parseScenarioFile(filepath);
    const result = await executeScenario(scenario, page, bridge, { verbose: true });

    expect(result.success).toBe(true);
  });

  test('triangle structure', async ({ page, bridge }) => {
    const filepath = path.join(SCENARIOS_DIR, '02-triangle.yaml');
    test.skip(!fs.existsSync(filepath), 'Scenario file not found');

    const scenario = parseScenarioFile(filepath);
    const result = await executeScenario(scenario, page, bridge, { verbose: true });

    expect(result.success).toBe(true);
  });

  test('cube structure', async ({ page, bridge }) => {
    const filepath = path.join(SCENARIOS_DIR, '03-cube.yaml');
    test.skip(!fs.existsSync(filepath), 'Scenario file not found');

    const scenario = parseScenarioFile(filepath);
    const result = await executeScenario(scenario, page, bridge, { verbose: true });

    expect(result.success).toBe(true);
  });

  test('undo-redo operations', async ({ page, bridge }) => {
    const filepath = path.join(SCENARIOS_DIR, '04-undo-redo.yaml');
    test.skip(!fs.existsSync(filepath), 'Scenario file not found');

    const scenario = parseScenarioFile(filepath);
    const result = await executeScenario(scenario, page, bridge, { verbose: true });

    expect(result.success).toBe(true);
  });

  test('tools and planes', async ({ page, bridge }) => {
    const filepath = path.join(SCENARIOS_DIR, '05-tools-planes.yaml');
    test.skip(!fs.existsSync(filepath), 'Scenario file not found');

    const scenario = parseScenarioFile(filepath);
    const result = await executeScenario(scenario, page, bridge, { verbose: true });

    expect(result.success).toBe(true);
  });
});

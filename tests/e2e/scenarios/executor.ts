/**
 * Scenario Executor
 *
 * Executes parsed scenarios using Playwright and TestBridge.
 * Handles variable substitution, assertions, and screenshots.
 */

import { Page, expect } from '@playwright/test';
import { TestBridgeClient } from '../helpers/bridge';
import type {
  Scenario,
  ScenarioStep,
  ScenarioVariables,
  ScenarioResult,
  Vector3,
} from './types';

// ==========================================
// Configuration
// ==========================================

export interface ExecutorConfig {
  /** Default delay between steps in ms */
  defaultDelay: number;
  /** Whether to take screenshots on failure */
  screenshotOnFailure: boolean;
  /** Directory for screenshots */
  screenshotDir: string;
  /** Whether to stop on first failure */
  stopOnFailure: boolean;
  /** Log each step to console */
  verbose: boolean;
  /** Callback for narration (video mode) */
  onNarrate?: (text: string, duration: number, position: string) => Promise<void>;
  /** Callback for step execution (video mode) */
  onStepStart?: (step: ScenarioStep, index: number) => Promise<void>;
  /** Callback for step completion (video mode) */
  onStepComplete?: (step: ScenarioStep, index: number) => Promise<void>;
}

const DEFAULT_CONFIG: ExecutorConfig = {
  defaultDelay: 300,
  screenshotOnFailure: true,
  screenshotDir: './test-results/screenshots',
  stopOnFailure: true,
  verbose: false,
};

// ==========================================
// Variable Substitution
// ==========================================

/**
 * Resolve variable references in string values
 * Variables are referenced with $ prefix: $nodeA, $edgeB
 */
function resolveVariable(value: string, variables: ScenarioVariables): string {
  if (value.startsWith('$')) {
    const varName = value.slice(1);
    if (varName in variables) {
      return variables[varName];
    }
    throw new Error(`Undefined variable: ${value}`);
  }
  return value;
}

// ==========================================
// Step Executors
// ==========================================

type StepExecutor = (
  step: ScenarioStep,
  context: ExecutionContext
) => Promise<void>;

interface ExecutionContext {
  page: Page;
  bridge: TestBridgeClient;
  variables: ScenarioVariables;
  config: ExecutorConfig;
}

const stepExecutors: Record<string, StepExecutor> = {
  // ==========================================
  // Node Operations
  // ==========================================

  addNode: async (step, ctx) => {
    const s = step as { position: Vector3; as?: string };
    const nodeId = await ctx.bridge.addNode(s.position);
    if (s.as) {
      ctx.variables[s.as] = nodeId;
    }
  },

  deleteNode: async (step, ctx) => {
    const s = step as { id: string };
    const id = resolveVariable(s.id, ctx.variables);
    await ctx.bridge.deleteNode(id);
  },

  moveNode: async (step, ctx) => {
    const s = step as { id: string; position: Vector3 };
    const id = resolveVariable(s.id, ctx.variables);
    await ctx.bridge.moveNode(id, s.position);
  },

  selectNode: async (step, ctx) => {
    const s = step as { id: string };
    const id = resolveVariable(s.id, ctx.variables);
    await ctx.bridge.selectNode(id);
  },

  // ==========================================
  // Edge Operations
  // ==========================================

  addEdge: async (step, ctx) => {
    const s = step as { from: string; to: string; profileId?: string; as?: string };
    const fromId = resolveVariable(s.from, ctx.variables);
    const toId = resolveVariable(s.to, ctx.variables);
    const edgeId = await ctx.bridge.addEdge(fromId, toId, s.profileId);
    if (s.as) {
      ctx.variables[s.as] = edgeId;
    }
  },

  deleteEdge: async (step, ctx) => {
    const s = step as { id: string };
    const id = resolveVariable(s.id, ctx.variables);
    await ctx.bridge.deleteEdge(id);
  },

  selectEdge: async (step, ctx) => {
    const s = step as { id: string };
    const id = resolveVariable(s.id, ctx.variables);
    await ctx.bridge.selectEdge(id);
  },

  // ==========================================
  // Selection
  // ==========================================

  clearSelection: async (_step, ctx) => {
    await ctx.bridge.clearSelection();
  },

  // ==========================================
  // Tool & View
  // ==========================================

  setTool: async (step, ctx) => {
    const s = step as { tool: string };
    await ctx.bridge.setTool(s.tool);
  },

  setPlane: async (step, ctx) => {
    const s = step as { plane: 'XZ' | 'XY' | 'YZ' };
    await ctx.bridge.setDrawPlane(s.plane);
  },

  setView: async (step, ctx) => {
    const s = step as { view: string };
    await ctx.bridge.setView(s.view as 'top' | 'front' | 'right' | 'iso');
  },

  setGridSnap: async (step, ctx) => {
    const s = step as { value: number };
    await ctx.bridge.setGridSnap(s.value);
  },

  // ==========================================
  // Viewport Interactions
  // ==========================================

  click3D: async (step, ctx) => {
    const s = step as {
      position: Vector3;
      button?: 'left' | 'right' | 'middle';
      shift?: boolean;
      ctrl?: boolean;
    };
    await ctx.bridge.click3D(s.position, {
      button: s.button,
      shiftKey: s.shift,
      ctrlKey: s.ctrl,
    });
  },

  drag3D: async (step, ctx) => {
    const s = step as { from: Vector3; to: Vector3; steps?: number };
    await ctx.bridge.drag3D(s.from, s.to, { steps: s.steps });
  },

  dragNode: async (step, ctx) => {
    const s = step as { id: string; to: Vector3 };
    const id = resolveVariable(s.id, ctx.variables);
    await ctx.bridge.dragNode(id, s.to);
  },

  // ==========================================
  // UI Interactions
  // ==========================================

  clickUI: async (step, ctx) => {
    const s = step as { testId: string };
    await ctx.page.locator(`[data-testid="${s.testId}"]`).click();
  },

  typeText: async (step, ctx) => {
    const s = step as { testId: string; text: string };
    await ctx.page.locator(`[data-testid="${s.testId}"]`).fill(s.text);
  },

  pressKey: async (step, ctx) => {
    const s = step as { key: string };
    await ctx.page.keyboard.press(s.key);
  },

  // ==========================================
  // Undo/Redo
  // ==========================================

  undo: async (_step, ctx) => {
    await ctx.bridge.undo();
  },

  redo: async (_step, ctx) => {
    await ctx.bridge.redo();
  },

  // ==========================================
  // Wait Operations
  // ==========================================

  wait: async (step, _ctx) => {
    const s = step as { ms: number };
    await new Promise(resolve => setTimeout(resolve, s.ms));
  },

  waitIdle: async (step, ctx) => {
    const s = step as { timeout?: number };
    await ctx.bridge.waitForIdle(s.timeout);
  },

  waitRender: async (_step, ctx) => {
    await ctx.bridge.waitForRender();
  },

  // ==========================================
  // Project Operations
  // ==========================================

  loadProject: async (step, ctx) => {
    const s = step as { project: string | object };
    if (typeof s.project === 'string') {
      // Load from file path - would need fs access, simplified here
      throw new Error('Loading project from file path not implemented in browser context');
    }
    await ctx.bridge.loadProject(s.project);
  },

  clearProject: async (_step, ctx) => {
    await ctx.bridge.clearProject();
  },

  // ==========================================
  // Assertions
  // ==========================================

  assertNodeCount: async (step, ctx) => {
    const s = step as { expected: number };
    const count = await ctx.bridge.getNodeCount();
    expect(count, `Expected ${s.expected} nodes, got ${count}`).toBe(s.expected);
  },

  assertEdgeCount: async (step, ctx) => {
    const s = step as { expected: number };
    const count = await ctx.bridge.getEdgeCount();
    expect(count, `Expected ${s.expected} edges, got ${count}`).toBe(s.expected);
  },

  assertNodeExists: async (step, ctx) => {
    const s = step as { id: string };
    const id = resolveVariable(s.id, ctx.variables);
    const node = await ctx.bridge.getNode(id);
    expect(node, `Node ${id} should exist`).toBeDefined();
  },

  assertNodePosition: async (step, ctx) => {
    const s = step as { id: string; position: Vector3; tolerance?: number };
    const id = resolveVariable(s.id, ctx.variables);
    const tolerance = s.tolerance ?? 1;
    const node = await ctx.bridge.getNode(id);

    expect(node, `Node ${id} should exist`).toBeDefined();

    const [x, y, z] = node!.position;
    const [ex, ey, ez] = s.position;

    expect(Math.abs(x - ex), `X: expected ${ex}, got ${x}`).toBeLessThanOrEqual(tolerance);
    expect(Math.abs(y - ey), `Y: expected ${ey}, got ${y}`).toBeLessThanOrEqual(tolerance);
    expect(Math.abs(z - ez), `Z: expected ${ez}, got ${z}`).toBeLessThanOrEqual(tolerance);
  },

  assertSelection: async (step, ctx) => {
    const s = step as { type: 'node' | 'edge' | null; id?: string };
    const state = await ctx.bridge.getUIState();

    if (s.type === null) {
      expect(state.selection, 'Expected no selection').toBeNull();
    } else {
      expect(state.selection, 'Expected selection').not.toBeNull();
      expect(state.selection?.type).toBe(s.type);
      if (s.id) {
        const expectedId = resolveVariable(s.id, ctx.variables);
        expect(state.selection?.id).toBe(expectedId);
      }
    }
  },

  assertTool: async (step, ctx) => {
    const s = step as { tool: string };
    const state = await ctx.bridge.getUIState();
    expect(state.activeTool, `Expected tool ${s.tool}`).toBe(s.tool);
  },

  // ==========================================
  // Visual
  // ==========================================

  snapshot: async (step, ctx) => {
    const s = step as { name: string; maxDiffPixels?: number; threshold?: number };
    await ctx.bridge.waitForIdle();
    await ctx.page.waitForTimeout(300); // Extra stabilization

    await expect(ctx.page.locator('canvas')).toHaveScreenshot(`${s.name}.png`, {
      maxDiffPixels: s.maxDiffPixels ?? 200,
      threshold: s.threshold ?? 0.15,
    });
  },

  // ==========================================
  // Documentation
  // ==========================================

  log: async (step, ctx) => {
    const s = step as { message: string };
    if (ctx.config.verbose) {
      console.log(`[Scenario] ${s.message}`);
    }
    await ctx.bridge.log(s.message);
  },

  narrate: async (step, ctx) => {
    const s = step as { text: string; duration?: number; position?: string };
    if (ctx.config.onNarrate) {
      await ctx.config.onNarrate(s.text, s.duration ?? 3000, s.position ?? 'bottom');
    }
  },
};

// ==========================================
// Main Executor
// ==========================================

/**
 * Execute a single step
 */
async function executeStep(
  step: ScenarioStep,
  context: ExecutionContext
): Promise<void> {
  const executor = stepExecutors[step.action];
  if (!executor) {
    throw new Error(`No executor for action: ${step.action}`);
  }

  if (context.config.verbose) {
    console.log(`  → ${step.action}${step.description ? `: ${step.description}` : ''}`);
  }

  // Execute step
  await executor(step, context);

  // Post-step delay
  const delay = step.delay ?? context.config.defaultDelay;
  if (delay > 0) {
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  // Capture screenshot if requested
  if (step.screenshot) {
    await context.bridge.waitForIdle();
    await context.page.screenshot({
      path: `${context.config.screenshotDir}/${step.screenshot}.png`,
    });
  }
}

/**
 * Execute scenario setup
 */
async function executeSetup(
  scenario: Scenario,
  context: ExecutionContext
): Promise<void> {
  const setup = scenario.setup;
  if (!setup) return;

  // Clear project first
  await context.bridge.clearProject();
  await context.bridge.waitForIdle();

  // Load project if specified
  if (setup.project) {
    if (typeof setup.project === 'object') {
      await context.bridge.loadProject(setup.project);
    }
  }

  // Set initial view
  if (setup.view) {
    await context.bridge.setView(setup.view as 'top' | 'front' | 'right' | 'iso');
  }

  // Set initial tool
  if (setup.tool) {
    await context.bridge.setTool(setup.tool);
  }

  // Set initial plane
  if (setup.plane) {
    await context.bridge.setDrawPlane(setup.plane);
  }

  // Set grid snap
  if (setup.gridSnap !== undefined) {
    await context.bridge.setGridSnap(setup.gridSnap);
  }

  await context.bridge.waitForIdle();
}

/**
 * Execute a complete scenario
 */
export async function executeScenario(
  scenario: Scenario,
  page: Page,
  bridge: TestBridgeClient,
  config: Partial<ExecutorConfig> = {}
): Promise<ScenarioResult> {
  const fullConfig: ExecutorConfig = { ...DEFAULT_CONFIG, ...config };
  const startTime = Date.now();
  const screenshots: string[] = [];
  const variables: ScenarioVariables = {};

  const context: ExecutionContext = {
    page,
    bridge,
    variables,
    config: fullConfig,
  };

  if (fullConfig.verbose) {
    console.log(`\nExecuting scenario: ${scenario.meta.name}`);
    if (scenario.meta.description) {
      console.log(`  ${scenario.meta.description}`);
    }
  }

  // Execute setup
  try {
    await executeSetup(scenario, context);
  } catch (error) {
    return {
      success: false,
      name: scenario.meta.name,
      duration: Date.now() - startTime,
      stepsExecuted: 0,
      totalSteps: scenario.steps.length,
      error: `Setup failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      screenshots,
    };
  }

  // Execute steps
  for (let i = 0; i < scenario.steps.length; i++) {
    const step = scenario.steps[i];

    try {
      // Callback for video mode
      if (fullConfig.onStepStart) {
        await fullConfig.onStepStart(step, i);
      }

      await executeStep(step, context);

      // Track screenshots
      if (step.screenshot) {
        screenshots.push(`${fullConfig.screenshotDir}/${step.screenshot}.png`);
      }

      // Callback for video mode
      if (fullConfig.onStepComplete) {
        await fullConfig.onStepComplete(step, i);
      }
    } catch (error) {
      // Screenshot on failure
      if (fullConfig.screenshotOnFailure) {
        const failPath = `${fullConfig.screenshotDir}/failure-step-${i + 1}.png`;
        try {
          await page.screenshot({ path: failPath });
          screenshots.push(failPath);
        } catch {
          // Ignore screenshot errors
        }
      }

      if (fullConfig.stopOnFailure) {
        return {
          success: false,
          name: scenario.meta.name,
          duration: Date.now() - startTime,
          stepsExecuted: i,
          totalSteps: scenario.steps.length,
          error: error instanceof Error ? error.message : 'Unknown error',
          failedStep: i,
          screenshots,
        };
      }
    }
  }

  return {
    success: true,
    name: scenario.meta.name,
    duration: Date.now() - startTime,
    stepsExecuted: scenario.steps.length,
    totalSteps: scenario.steps.length,
    screenshots,
  };
}

/**
 * Execute multiple scenarios
 */
export async function executeScenarios(
  scenarios: Scenario[],
  page: Page,
  bridge: TestBridgeClient,
  config: Partial<ExecutorConfig> = {}
): Promise<ScenarioResult[]> {
  const results: ScenarioResult[] = [];

  for (const scenario of scenarios) {
    const result = await executeScenario(scenario, page, bridge, config);
    results.push(result);

    // Clear between scenarios
    await bridge.clearProject();
    await bridge.waitForIdle();
  }

  return results;
}

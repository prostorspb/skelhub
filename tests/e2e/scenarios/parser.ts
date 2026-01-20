/**
 * Scenario Parser
 *
 * Parses YAML scenario files into typed Scenario objects.
 * Validates structure and provides helpful error messages.
 */

import * as fs from 'fs';
import * as path from 'path';
import { parse as parseYAML } from 'yaml';
import type { Scenario, ScenarioStep, ScenarioMeta, ScenarioSetup } from './types';

// ==========================================
// Validation
// ==========================================

const VALID_ACTIONS = new Set([
  'addNode', 'addEdge', 'deleteNode', 'deleteEdge', 'moveNode',
  'selectNode', 'selectEdge', 'clearSelection',
  'setTool', 'setPlane', 'setView', 'setGridSnap',
  'click3D', 'drag3D', 'dragNode', 'clickUI', 'typeText', 'pressKey',
  'undo', 'redo',
  'wait', 'waitIdle', 'waitRender',
  'loadProject', 'clearProject',
  'assertNodeCount', 'assertEdgeCount', 'assertNodeExists',
  'assertNodePosition', 'assertSelection', 'assertTool',
  'snapshot', 'log', 'narrate',
]);

const VALID_TOOLS = new Set(['select', 'draw', 'move', 'arc', 'measure']);
const VALID_PLANES = new Set(['XZ', 'XY', 'YZ']);
const VALID_VIEWS = new Set(['top', 'front', 'right', 'left', 'back', 'bottom', 'iso']);

/**
 * Validation error with context
 */
export class ScenarioParseError extends Error {
  constructor(
    message: string,
    public readonly file?: string,
    public readonly stepIndex?: number,
    public readonly field?: string
  ) {
    super(message);
    this.name = 'ScenarioParseError';
  }

  toString(): string {
    let msg = this.message;
    if (this.file) msg = `[${this.file}] ${msg}`;
    if (this.stepIndex !== undefined) msg = `${msg} (step ${this.stepIndex + 1})`;
    if (this.field) msg = `${msg} [field: ${this.field}]`;
    return msg;
  }
}

/**
 * Validate a position array
 */
function validatePosition(pos: unknown, field: string): [number, number, number] {
  if (!Array.isArray(pos) || pos.length !== 3) {
    throw new ScenarioParseError(`${field} must be [x, y, z] array`, undefined, undefined, field);
  }
  const [x, y, z] = pos;
  if (typeof x !== 'number' || typeof y !== 'number' || typeof z !== 'number') {
    throw new ScenarioParseError(`${field} values must be numbers`, undefined, undefined, field);
  }
  return [x, y, z];
}

/**
 * Validate and normalize a step
 */
function validateStep(step: Record<string, unknown>, index: number): ScenarioStep {
  if (!step.action || typeof step.action !== 'string') {
    throw new ScenarioParseError('Step must have "action" field', undefined, index);
  }

  const action = step.action;
  if (!VALID_ACTIONS.has(action)) {
    throw new ScenarioParseError(
      `Unknown action "${action}". Valid: ${[...VALID_ACTIONS].join(', ')}`,
      undefined,
      index
    );
  }

  // Action-specific validation
  switch (action) {
    case 'addNode':
      if (!step.position) {
        throw new ScenarioParseError('addNode requires "position"', undefined, index);
      }
      step.position = validatePosition(step.position, 'position');
      break;

    case 'addEdge':
      if (!step.from || !step.to) {
        throw new ScenarioParseError('addEdge requires "from" and "to"', undefined, index);
      }
      break;

    case 'moveNode':
      if (!step.id || !step.position) {
        throw new ScenarioParseError('moveNode requires "id" and "position"', undefined, index);
      }
      step.position = validatePosition(step.position, 'position');
      break;

    case 'deleteNode':
    case 'selectNode':
      if (!step.id) {
        throw new ScenarioParseError(`${action} requires "id"`, undefined, index);
      }
      break;

    case 'deleteEdge':
    case 'selectEdge':
      if (!step.id) {
        throw new ScenarioParseError(`${action} requires "id"`, undefined, index);
      }
      break;

    case 'setTool':
      if (!step.tool || !VALID_TOOLS.has(step.tool as string)) {
        throw new ScenarioParseError(
          `setTool requires valid "tool": ${[...VALID_TOOLS].join(', ')}`,
          undefined,
          index
        );
      }
      break;

    case 'setPlane':
      if (!step.plane || !VALID_PLANES.has(step.plane as string)) {
        throw new ScenarioParseError(
          `setPlane requires valid "plane": ${[...VALID_PLANES].join(', ')}`,
          undefined,
          index
        );
      }
      break;

    case 'setView':
      if (!step.view || !VALID_VIEWS.has(step.view as string)) {
        throw new ScenarioParseError(
          `setView requires valid "view": ${[...VALID_VIEWS].join(', ')}`,
          undefined,
          index
        );
      }
      break;

    case 'setGridSnap':
      if (typeof step.value !== 'number') {
        throw new ScenarioParseError('setGridSnap requires numeric "value"', undefined, index);
      }
      break;

    case 'click3D':
      if (!step.position) {
        throw new ScenarioParseError('click3D requires "position"', undefined, index);
      }
      step.position = validatePosition(step.position, 'position');
      break;

    case 'drag3D':
      if (!step.from || !step.to) {
        throw new ScenarioParseError('drag3D requires "from" and "to"', undefined, index);
      }
      step.from = validatePosition(step.from, 'from');
      step.to = validatePosition(step.to, 'to');
      break;

    case 'dragNode':
      if (!step.id || !step.to) {
        throw new ScenarioParseError('dragNode requires "id" and "to"', undefined, index);
      }
      step.to = validatePosition(step.to, 'to');
      break;

    case 'clickUI':
      if (!step.testId) {
        throw new ScenarioParseError('clickUI requires "testId"', undefined, index);
      }
      break;

    case 'typeText':
      if (!step.testId || typeof step.text !== 'string') {
        throw new ScenarioParseError('typeText requires "testId" and "text"', undefined, index);
      }
      break;

    case 'pressKey':
      if (!step.key) {
        throw new ScenarioParseError('pressKey requires "key"', undefined, index);
      }
      break;

    case 'wait':
      if (typeof step.ms !== 'number') {
        throw new ScenarioParseError('wait requires numeric "ms"', undefined, index);
      }
      break;

    case 'assertNodeCount':
    case 'assertEdgeCount':
      if (typeof step.expected !== 'number') {
        throw new ScenarioParseError(`${action} requires numeric "expected"`, undefined, index);
      }
      break;

    case 'assertNodeExists':
      if (!step.id) {
        throw new ScenarioParseError('assertNodeExists requires "id"', undefined, index);
      }
      break;

    case 'assertNodePosition':
      if (!step.id || !step.position) {
        throw new ScenarioParseError('assertNodePosition requires "id" and "position"', undefined, index);
      }
      step.position = validatePosition(step.position, 'position');
      break;

    case 'assertSelection':
      // type can be null, 'node', or 'edge'
      break;

    case 'assertTool':
      if (!step.tool || !VALID_TOOLS.has(step.tool as string)) {
        throw new ScenarioParseError(
          `assertTool requires valid "tool": ${[...VALID_TOOLS].join(', ')}`,
          undefined,
          index
        );
      }
      break;

    case 'snapshot':
      if (!step.name) {
        throw new ScenarioParseError('snapshot requires "name"', undefined, index);
      }
      break;

    case 'log':
      if (!step.message) {
        throw new ScenarioParseError('log requires "message"', undefined, index);
      }
      break;

    case 'narrate':
      if (!step.text) {
        throw new ScenarioParseError('narrate requires "text"', undefined, index);
      }
      break;
  }

  return step as unknown as ScenarioStep;
}

/**
 * Validate scenario metadata
 */
function validateMeta(meta: unknown): ScenarioMeta {
  if (!meta || typeof meta !== 'object') {
    throw new ScenarioParseError('Scenario must have "meta" section');
  }

  const m = meta as Record<string, unknown>;
  if (!m.name || typeof m.name !== 'string') {
    throw new ScenarioParseError('meta.name is required');
  }

  return {
    name: m.name,
    description: m.description as string | undefined,
    author: m.author as string | undefined,
    version: m.version as string | undefined,
    tags: m.tags as string[] | undefined,
    duration: m.duration as number | undefined,
    language: m.language as string | undefined,
  };
}

/**
 * Validate scenario setup
 */
function validateSetup(setup: unknown): ScenarioSetup | undefined {
  if (!setup) return undefined;
  if (typeof setup !== 'object') {
    throw new ScenarioParseError('setup must be an object');
  }

  const s = setup as Record<string, unknown>;

  if (s.view && !VALID_VIEWS.has(s.view as string)) {
    throw new ScenarioParseError(`Invalid setup.view: ${s.view}`);
  }

  if (s.tool && !VALID_TOOLS.has(s.tool as string)) {
    throw new ScenarioParseError(`Invalid setup.tool: ${s.tool}`);
  }

  if (s.plane && !VALID_PLANES.has(s.plane as string)) {
    throw new ScenarioParseError(`Invalid setup.plane: ${s.plane}`);
  }

  return s as ScenarioSetup;
}

// ==========================================
// Parser
// ==========================================

/**
 * Parse scenario from YAML string
 */
export function parseScenarioYAML(yaml: string, filename?: string): Scenario {
  let data: unknown;

  try {
    data = parseYAML(yaml);
  } catch (e) {
    throw new ScenarioParseError(
      `YAML parse error: ${e instanceof Error ? e.message : 'Unknown error'}`,
      filename
    );
  }

  if (!data || typeof data !== 'object') {
    throw new ScenarioParseError('Scenario must be a YAML object', filename);
  }

  const doc = data as Record<string, unknown>;

  // Validate meta
  const meta = validateMeta(doc.meta);

  // Validate setup (optional)
  const setup = validateSetup(doc.setup);

  // Validate steps
  if (!Array.isArray(doc.steps)) {
    throw new ScenarioParseError('Scenario must have "steps" array', filename);
  }

  if (doc.steps.length === 0) {
    throw new ScenarioParseError('Scenario must have at least one step', filename);
  }

  const steps: ScenarioStep[] = [];
  for (let i = 0; i < doc.steps.length; i++) {
    try {
      steps.push(validateStep(doc.steps[i] as Record<string, unknown>, i));
    } catch (e) {
      if (e instanceof ScenarioParseError) {
        e.file = filename;
        e.stepIndex = i;
      }
      throw e;
    }
  }

  return { meta, setup, steps };
}

/**
 * Parse scenario from file
 */
export function parseScenarioFile(filepath: string): Scenario {
  if (!fs.existsSync(filepath)) {
    throw new ScenarioParseError(`File not found: ${filepath}`);
  }

  const content = fs.readFileSync(filepath, 'utf-8');
  const filename = path.basename(filepath);

  return parseScenarioYAML(content, filename);
}

/**
 * Parse all scenarios from a directory
 */
export function parseScenarioDirectory(dirpath: string): Scenario[] {
  if (!fs.existsSync(dirpath)) {
    throw new ScenarioParseError(`Directory not found: ${dirpath}`);
  }

  const files = fs.readdirSync(dirpath).filter(f => f.endsWith('.yaml') || f.endsWith('.yml'));
  const scenarios: Scenario[] = [];

  for (const file of files) {
    const filepath = path.join(dirpath, file);
    scenarios.push(parseScenarioFile(filepath));
  }

  return scenarios;
}

/**
 * List available scenarios in directory (without parsing)
 */
export function listScenarios(dirpath: string): string[] {
  if (!fs.existsSync(dirpath)) return [];

  return fs.readdirSync(dirpath)
    .filter(f => f.endsWith('.yaml') || f.endsWith('.yml'))
    .map(f => f.replace(/\.ya?ml$/, ''));
}

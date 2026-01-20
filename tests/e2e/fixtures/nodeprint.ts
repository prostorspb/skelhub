/**
 * NodePrint Test Fixtures
 *
 * Playwright fixtures for NodePrint E2E testing.
 * Provides pre-configured page and bridge for tests.
 */

import { test as base, expect } from '@playwright/test';
import { getBridge, TestBridgeClient } from '../helpers/bridge';

/**
 * Custom fixture types
 */
export interface NodePrintFixtures {
  /** TestBridge client connected to the page */
  bridge: TestBridgeClient;

  /** Fixture that ensures project is cleared before test */
  freshProject: void;

  /** Fixture that loads a cube project */
  cubeProject: void;
}

/**
 * Extended test with NodePrint fixtures
 */
export const test = base.extend<NodePrintFixtures>({
  /**
   * Bridge fixture
   * Navigates to app and provides connected TestBridge client
   */
  bridge: async ({ page }, use) => {
    // Navigate to app
    await page.goto('/');

    // Wait for app to load (any content)
    await page.waitForLoadState('domcontentloaded');

    // Wait for React to render (check for app container)
    await page.waitForFunction(() => {
      return document.body.children.length > 0;
    }, { timeout: 30000 });

    // Wait for bridge to be initialized (not fully ready yet)
    await page.waitForFunction(
      () => window.__NODEPRINT_TEST__ !== undefined,
      { timeout: 30000 }
    );

    // Switch to frame mode if not already (default is 'home' mode)
    await page.evaluate(() => {
      const bridge = window.__NODEPRINT_TEST__;
      if (bridge?.actions?.setModule) {
        bridge.actions.setModule('frame');
      }
    });

    // Wait for canvas to appear (frame mode renders Viewport with canvas)
    await page.waitForSelector('canvas', { timeout: 30000 });

    // Wait for bridge to be fully ready (viewport registered)
    await page.waitForFunction(() => {
      return window.__NODEPRINT_TEST__?.isReady?.() === true;
    }, { timeout: 10000 });

    // Now get the fully connected bridge client
    const bridge = await getBridge(page);

    // Clear any existing project for clean state
    await bridge.clearProject();
    await bridge.waitForIdle();

    // Provide bridge to test
    await use(bridge);
  },

  /**
   * Fresh project fixture
   * Project is already cleared by bridge fixture, this is for extra assurance
   */
  freshProject: async ({ bridge }, use) => {
    // Bridge fixture already clears project, but double-check
    const nodeCount = await bridge.getNodeCount();
    if (nodeCount > 0) {
      await bridge.clearProject();
      await bridge.waitForIdle();
    }

    // Run test
    await use();
  },

  /**
   * Cube project fixture
   * Loads a predefined cube structure for testing
   */
  cubeProject: async ({ bridge }, use) => {
    // Clear first
    await bridge.clearProject();

    // Load cube project
    await bridge.loadProject(CUBE_PROJECT);
    await bridge.waitForIdle();

    // Run test
    await use();
  },
});

/**
 * Re-export expect for convenience
 */
export { expect };

// ==========================================
// Test Data
// ==========================================

/**
 * Cube project data (100mm cube)
 */
export const CUBE_PROJECT = {
  id: 'test-cube',
  name: 'Test Cube',
  version: '2.0',
  nodes: {
    n0: { id: 'n0', position: [0, 0, 0] },
    n1: { id: 'n1', position: [100, 0, 0] },
    n2: { id: 'n2', position: [100, 0, 100] },
    n3: { id: 'n3', position: [0, 0, 100] },
    n4: { id: 'n4', position: [0, 100, 0] },
    n5: { id: 'n5', position: [100, 100, 0] },
    n6: { id: 'n6', position: [100, 100, 100] },
    n7: { id: 'n7', position: [0, 100, 100] },
  },
  edges: {
    // Bottom face
    e0: { id: 'e0', fromNode: 'n0', toNode: 'n1', profileId: 'skewer_4' },
    e1: { id: 'e1', fromNode: 'n1', toNode: 'n2', profileId: 'skewer_4' },
    e2: { id: 'e2', fromNode: 'n2', toNode: 'n3', profileId: 'skewer_4' },
    e3: { id: 'e3', fromNode: 'n3', toNode: 'n0', profileId: 'skewer_4' },
    // Top face
    e4: { id: 'e4', fromNode: 'n4', toNode: 'n5', profileId: 'skewer_4' },
    e5: { id: 'e5', fromNode: 'n5', toNode: 'n6', profileId: 'skewer_4' },
    e6: { id: 'e6', fromNode: 'n6', toNode: 'n7', profileId: 'skewer_4' },
    e7: { id: 'e7', fromNode: 'n7', toNode: 'n4', profileId: 'skewer_4' },
    // Vertical edges
    e8: { id: 'e8', fromNode: 'n0', toNode: 'n4', profileId: 'skewer_4' },
    e9: { id: 'e9', fromNode: 'n1', toNode: 'n5', profileId: 'skewer_4' },
    e10: { id: 'e10', fromNode: 'n2', toNode: 'n6', profileId: 'skewer_4' },
    e11: { id: 'e11', fromNode: 'n3', toNode: 'n7', profileId: 'skewer_4' },
  },
  arcEdges: {},
  panels: {},
  constraints: {},
  constructionLines: {},
  referencePoints: {},
  connectorConfig: {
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
    enableClustering: true,
  },
  customProfiles: {},
};

/**
 * Simple triangle project data
 */
export const TRIANGLE_PROJECT = {
  id: 'test-triangle',
  name: 'Test Triangle',
  version: '2.0',
  nodes: {
    n0: { id: 'n0', position: [0, 0, 0] },
    n1: { id: 'n1', position: [100, 0, 0] },
    n2: { id: 'n2', position: [50, 0, 86.6] }, // Equilateral triangle
  },
  edges: {
    e0: { id: 'e0', fromNode: 'n0', toNode: 'n1', profileId: 'skewer_4' },
    e1: { id: 'e1', fromNode: 'n1', toNode: 'n2', profileId: 'skewer_4' },
    e2: { id: 'e2', fromNode: 'n2', toNode: 'n0', profileId: 'skewer_4' },
  },
  arcEdges: {},
  panels: {},
  constraints: {},
  constructionLines: {},
  referencePoints: {},
  connectorConfig: {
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
    enableClustering: true,
  },
  customProfiles: {},
};

/**
 * Empty project template
 */
export const EMPTY_PROJECT = {
  id: 'test-empty',
  name: 'Empty Project',
  version: '2.0',
  nodes: {},
  edges: {},
  arcEdges: {},
  panels: {},
  constraints: {},
  constructionLines: {},
  referencePoints: {},
  connectorConfig: {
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
    enableClustering: true,
  },
  customProfiles: {},
};

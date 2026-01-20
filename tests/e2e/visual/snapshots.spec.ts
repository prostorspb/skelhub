/**
 * Visual Regression Tests
 *
 * Screenshot comparison tests for NodePrint viewport.
 * These tests compare canvas snapshots against baseline images.
 *
 * Run `pnpm test:e2e:update` to update baseline snapshots.
 */

import { test, expect, CUBE_PROJECT, TRIANGLE_PROJECT } from '../fixtures/nodeprint';

test.describe('Viewport Visual Regression', () => {
  test.beforeEach(async ({ freshProject }) => {
    // Start with empty project
  });

  test('empty viewport', async ({ page, bridge }) => {
    // Set consistent view
    await bridge.setView('iso');
    await bridge.waitForIdle();

    // Wait for render to stabilize
    await page.waitForTimeout(500);

    // Take screenshot of canvas
    await expect(page.locator('canvas')).toHaveScreenshot('empty-viewport.png', {
      maxDiffPixels: 200,
      threshold: 0.15,
    });
  });

  test('single node', async ({ page, bridge }) => {
    // Add one node
    await bridge.addNode([0, 0, 0]);
    await bridge.setView('iso');
    await bridge.waitForIdle();

    // Wait for render
    await page.waitForTimeout(500);

    await expect(page.locator('canvas')).toHaveScreenshot('single-node.png', {
      maxDiffPixels: 200,
      threshold: 0.15,
    });
  });

  test('single edge', async ({ page, bridge }) => {
    // Add two nodes with edge
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);
    await bridge.addEdge(n1, n2);

    await bridge.setView('iso');
    await bridge.waitForIdle();
    await page.waitForTimeout(500);

    await expect(page.locator('canvas')).toHaveScreenshot('single-edge.png', {
      maxDiffPixels: 200,
      threshold: 0.15,
    });
  });

  test('triangle structure', async ({ page, bridge }) => {
    // Load triangle project
    await bridge.loadProject(TRIANGLE_PROJECT);
    await bridge.setView('iso');
    await bridge.waitForIdle();
    await page.waitForTimeout(500);

    await expect(page.locator('canvas')).toHaveScreenshot('triangle.png', {
      maxDiffPixels: 200,
      threshold: 0.15,
    });
  });

  test('cube structure', async ({ page, bridge }) => {
    // Load cube project
    await bridge.loadProject(CUBE_PROJECT);
    await bridge.setView('iso');
    await bridge.waitForIdle();
    await page.waitForTimeout(500);

    await expect(page.locator('canvas')).toHaveScreenshot('cube-iso.png', {
      maxDiffPixels: 300,
      threshold: 0.15,
    });
  });
});

test.describe('View Presets', () => {
  test.beforeEach(async ({ bridge }) => {
    // Load cube for consistent testing
    await bridge.loadProject(CUBE_PROJECT);
    await bridge.waitForIdle();
  });

  test('top view', async ({ page, bridge }) => {
    await bridge.setView('top');
    await bridge.waitForIdle();
    await page.waitForTimeout(500);

    await expect(page.locator('canvas')).toHaveScreenshot('cube-top.png', {
      maxDiffPixels: 300,
      threshold: 0.15,
    });
  });

  test('front view', async ({ page, bridge }) => {
    await bridge.setView('front');
    await bridge.waitForIdle();
    await page.waitForTimeout(500);

    await expect(page.locator('canvas')).toHaveScreenshot('cube-front.png', {
      maxDiffPixels: 300,
      threshold: 0.15,
    });
  });

  test('right view', async ({ page, bridge }) => {
    await bridge.setView('right');
    await bridge.waitForIdle();
    await page.waitForTimeout(500);

    await expect(page.locator('canvas')).toHaveScreenshot('cube-right.png', {
      maxDiffPixels: 300,
      threshold: 0.15,
    });
  });
});

test.describe('Selection Highlighting', () => {
  test.beforeEach(async ({ bridge }) => {
    // Load cube
    await bridge.loadProject(CUBE_PROJECT);
    await bridge.setView('iso');
    await bridge.waitForIdle();
  });

  test('selected node highlight', async ({ page, bridge }) => {
    // Select a node
    await bridge.selectNode('n0');
    await bridge.waitForIdle();
    await page.waitForTimeout(500);

    await expect(page.locator('canvas')).toHaveScreenshot('node-selected.png', {
      maxDiffPixels: 400,
      threshold: 0.2,
    });
  });

  test('selected edge highlight', async ({ page, bridge }) => {
    // Select an edge
    await bridge.selectEdge('e0');
    await bridge.waitForIdle();
    await page.waitForTimeout(500);

    await expect(page.locator('canvas')).toHaveScreenshot('edge-selected.png', {
      maxDiffPixels: 400,
      threshold: 0.2,
    });
  });
});

test.describe('Draw Planes', () => {
  test.beforeEach(async ({ freshProject, bridge }) => {
    // Set draw tool to show plane indicator
    await bridge.setTool('draw');
  });

  test('XZ plane indicator', async ({ page, bridge }) => {
    await bridge.setDrawPlane('XZ');
    await bridge.setView('iso');
    await bridge.waitForIdle();
    await page.waitForTimeout(500);

    await expect(page.locator('canvas')).toHaveScreenshot('plane-xz.png', {
      maxDiffPixels: 200,
      threshold: 0.15,
    });
  });

  test('XY plane indicator', async ({ page, bridge }) => {
    await bridge.setDrawPlane('XY');
    await bridge.setView('iso');
    await bridge.waitForIdle();
    await page.waitForTimeout(500);

    await expect(page.locator('canvas')).toHaveScreenshot('plane-xy.png', {
      maxDiffPixels: 200,
      threshold: 0.15,
    });
  });

  test('YZ plane indicator', async ({ page, bridge }) => {
    await bridge.setDrawPlane('YZ');
    await bridge.setView('iso');
    await bridge.waitForIdle();
    await page.waitForTimeout(500);

    await expect(page.locator('canvas')).toHaveScreenshot('plane-yz.png', {
      maxDiffPixels: 200,
      threshold: 0.15,
    });
  });
});

test.describe('UI Elements', () => {
  test('toolbar visible', async ({ page, bridge }) => {
    await bridge.waitForIdle();

    // Check toolbar is visible
    const toolbar = page.locator('[data-testid="module-frame"]');
    await expect(toolbar).toBeVisible();
  });

  test('tool buttons visible', async ({ page, bridge }) => {
    await bridge.waitForIdle();

    // Check key tool buttons
    await expect(page.locator('[data-testid="tool-select"]')).toBeVisible();
    await expect(page.locator('[data-testid="tool-draw"]')).toBeVisible();
  });

  test('plane selector visible', async ({ page, bridge }) => {
    await bridge.waitForIdle();

    // Check plane buttons
    await expect(page.locator('[data-testid="plane-XZ"]')).toBeVisible();
    await expect(page.locator('[data-testid="plane-XY"]')).toBeVisible();
    await expect(page.locator('[data-testid="plane-YZ"]')).toBeVisible();
  });
});

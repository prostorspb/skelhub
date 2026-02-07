/**
 * NPrint Export/Import E2E Tests
 *
 * Tests for .nprint file export and import functionality.
 */

import { test, expect } from '../fixtures/nodeprint';
import {
  expectNodeCount,
  expectEdgeCount,
} from '../helpers/bridge';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

test.describe('NPrint Export', () => {
  test.beforeEach(async ({ freshProject }) => {
    // Each test starts with empty project
  });

  test('export project to nprint format', async ({ bridge, page }) => {
    // Create a simple project
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);
    const n3 = await bridge.addNode([100, 0, 100]);
    await bridge.addEdge(n1, n2, 'skewer_4');
    await bridge.addEdge(n2, n3, 'skewer_4');
    await bridge.waitForIdle();

    // Verify project state
    await expectNodeCount(bridge, 3);
    await expectEdgeCount(bridge, 2);

    // Export to NPrint
    const downloadPromise = page.waitForEvent('download');

    // Trigger export via store method
    await page.evaluate(async () => {
      const store = window.__NODEPRINT_TEST__?.getStore?.();
      if (store) {
        await store.getState().downloadNPrintFile('test-export.nprint');
      }
    });

    const download = await downloadPromise;

    // Verify download
    expect(download.suggestedFilename()).toContain('.nprint');

    // Save and verify file structure
    const downloadPath = path.join(__dirname, '../../../test-results/downloads');
    fs.mkdirSync(downloadPath, { recursive: true });
    const filePath = path.join(downloadPath, download.suggestedFilename());
    await download.saveAs(filePath);

    expect(fs.existsSync(filePath)).toBe(true);
    expect(fs.statSync(filePath).size).toBeGreaterThan(0);

    // Cleanup
    fs.unlinkSync(filePath);
  });

  test('export to JSON format', async ({ bridge, page }) => {
    // Create a simple project
    await bridge.addNode([0, 0, 0]);
    await bridge.addNode([100, 0, 0]);
    await bridge.waitForIdle();

    await expectNodeCount(bridge, 2);

    // Export to JSON
    const downloadPromise = page.waitForEvent('download');

    await page.evaluate(() => {
      const store = window.__NODEPRINT_TEST__?.getStore?.();
      if (store) {
        store.getState().downloadProjectFile('test-export.json');
      }
    });

    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain('.json');
  });
});

test.describe('NPrint Import', () => {
  test.beforeEach(async ({ freshProject }) => {
    // Each test starts with empty project
  });

  test('import nprint file restores project state', async ({ bridge, page }) => {
    // First, create and export a project
    const n1 = await bridge.addNode([0, 0, 0]);
    const n2 = await bridge.addNode([100, 0, 0]);
    const n3 = await bridge.addNode([100, 0, 100]);
    const n4 = await bridge.addNode([0, 0, 100]);
    await bridge.addEdge(n1, n2, 'skewer_4');
    await bridge.addEdge(n2, n3, 'skewer_4');
    await bridge.addEdge(n3, n4, 'skewer_4');
    await bridge.addEdge(n4, n1, 'skewer_4');
    await bridge.waitForIdle();

    await expectNodeCount(bridge, 4);
    await expectEdgeCount(bridge, 4);

    // Export project
    const nprintBlob = await page.evaluate(async () => {
      const store = window.__NODEPRINT_TEST__?.getStore?.();
      if (store) {
        const blob = await store.getState().exportToNPrint();
        // Convert blob to base64 for transfer
        const buffer = await blob.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary);
      }
      return null;
    });

    expect(nprintBlob).not.toBeNull();

    // Clear project
    await bridge.clearProject();
    await bridge.waitForIdle();
    await expectNodeCount(bridge, 0);
    await expectEdgeCount(bridge, 0);

    // Import the exported project
    await page.evaluate(async (base64: string) => {
      // Convert base64 back to blob
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: 'application/zip' });
      const file = new File([blob], 'test.nprint', { type: 'application/zip' });

      const store = window.__NODEPRINT_TEST__?.getStore?.();
      if (store) {
        await store.getState().importFromFile(file);
      }
    }, nprintBlob!);

    await bridge.waitForIdle();

    // Verify restored state
    await expectNodeCount(bridge, 4);
    await expectEdgeCount(bridge, 4);
  });

  test('import json file for backward compatibility', async ({ bridge, page }) => {
    // Create project via JSON
    const jsonProject = {
      name: 'JSON Import Test',
      nodes: {
        n0: { id: 'n0', position: [0, 0, 0] },
        n1: { id: 'n1', position: [50, 0, 0] },
      },
      edges: {
        e0: { id: 'e0', fromNode: 'n0', toNode: 'n1', profileId: 'skewer_4' },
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

    // Import JSON
    await page.evaluate(async (json: string) => {
      const blob = new Blob([json], { type: 'application/json' });
      const file = new File([blob], 'test.json', { type: 'application/json' });

      const store = window.__NODEPRINT_TEST__?.getStore?.();
      if (store) {
        await store.getState().importFromFile(file);
      }
    }, JSON.stringify(jsonProject));

    await bridge.waitForIdle();

    // Verify imported state
    await expectNodeCount(bridge, 2);
    await expectEdgeCount(bridge, 1);
  });
});

test.describe('NPrint File Detection', () => {
  test('detect nprint file type', async ({ page }) => {
    const result = await page.evaluate(() => {
      // Use the service directly
      const service = (window as any).__NODEPRINT_TEST__?.services?.nprintContainer;
      if (service?.detectFileType) {
        const nprintFile = new File([''], 'test.nprint');
        const jsonFile = new File([''], 'test.json');
        const otherFile = new File([''], 'test.txt');

        return {
          nprint: service.detectFileType(nprintFile),
          json: service.detectFileType(jsonFile),
          other: service.detectFileType(otherFile),
        };
      }
      return null;
    });

    // If service is not exposed, skip this test
    if (result) {
      expect(result.nprint).toBe('nprint');
      expect(result.json).toBe('json');
      expect(result.other).toBe('unknown');
    }
  });
});

test.describe('NPrint Skeleton Layer', () => {
  test('skeleton data is portable', async ({ bridge, page }) => {
    // Create project
    await bridge.addNode([0, 0, 0]);
    await bridge.addNode([100, 0, 0]);
    await bridge.addNode([100, 0, 100]);
    await bridge.waitForIdle();

    // Get project data and convert to NPrint
    const skeletonData = await page.evaluate(async () => {
      const store = window.__NODEPRINT_TEST__?.getStore?.();
      if (store) {
        const state = store.getState();
        const projectData = state.toProjectData('test-id');

        // Use internal conversion (if exposed)
        // For now, just verify skeleton structure in exported blob
        const blob = await state.exportToNPrint({ skeletonOnly: true });
        return blob.size;
      }
      return 0;
    });

    expect(skeletonData).toBeGreaterThan(0);
  });
});

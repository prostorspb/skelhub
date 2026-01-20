/**
 * Video Recorder
 *
 * Records scenario execution as video using Playwright.
 * Includes overlays for narration, cursor, and step indicators.
 */

import { chromium, Browser, BrowserContext, Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import type {
  VideoConfig,
  VideoResult,
  VideoMetadata,
  VideoResolution,
  VIDEO_RESOLUTIONS,
  DEFAULT_VIDEO_CONFIG,
} from './types';
import {
  injectOverlays,
  showNarration,
  hideNarration,
  showCursor,
  moveCursor,
  hideCursor,
  animateClick,
  updateStepIndicator,
  hideStepIndicator,
  showIntro,
  showOutro,
  removeOverlays,
} from './overlays';
import type { Scenario, ScenarioStep, ScenarioVariables, Vector3 } from '../scenarios/types';

/**
 * Video Recorder class
 */
export class VideoRecorder {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;
  private config: VideoConfig;
  private baseUrl: string;
  private variables: ScenarioVariables = {};
  private startTime: number = 0;

  constructor(config: Partial<VideoConfig> = {}, baseUrl: string = 'http://localhost:5173') {
    this.config = { ...DEFAULT_VIDEO_CONFIG, ...config };
    this.baseUrl = baseUrl;
  }

  /**
   * Get resolution based on config
   */
  private getResolution(): VideoResolution {
    return this.config.resolution || VIDEO_RESOLUTIONS[this.config.quality];
  }

  /**
   * Initialize browser and page
   */
  async init(): Promise<void> {
    const resolution = this.getResolution();

    this.browser = await chromium.launch({
      headless: true,
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        `--window-size=${resolution.width},${resolution.height}`,
      ],
    });

    // Ensure output directory exists
    if (!fs.existsSync(this.config.outputDir)) {
      fs.mkdirSync(this.config.outputDir, { recursive: true });
    }
  }

  /**
   * Start recording a scenario
   */
  async startRecording(scenario: Scenario): Promise<string> {
    if (!this.browser) {
      throw new Error('Browser not initialized. Call init() first.');
    }

    const resolution = this.getResolution();
    const videoName = this.sanitizeFilename(scenario.meta.name);
    const videoPath = path.join(this.config.outputDir, `${videoName}.webm`);

    this.context = await this.browser.newContext({
      viewport: resolution,
      recordVideo: {
        dir: this.config.outputDir,
        size: resolution,
      },
    });

    this.page = await this.context.newPage();
    this.variables = {};
    this.startTime = Date.now();

    // Navigate to app
    await this.page.goto(this.baseUrl);
    await this.page.waitForSelector('canvas', { timeout: 30000 });

    // Wait for test bridge
    await this.page.waitForFunction(
      () => (window as any).__NODEPRINT_TEST__?.isReady() === true,
      { timeout: 30000 }
    );

    // Inject overlays
    await injectOverlays(this.page);

    return videoPath;
  }

  /**
   * Execute scenario and record
   */
  async recordScenario(scenario: Scenario): Promise<VideoResult> {
    const screenshots: string[] = [];

    try {
      const videoPath = await this.startRecording(scenario);

      // Show intro
      if (this.config.introDuration > 0) {
        await showIntro(
          this.page!,
          scenario.meta.name,
          scenario.meta.description,
          this.config.introDuration
        );
      }

      // Execute setup
      await this.executeSetup(scenario);

      // Execute steps
      for (let i = 0; i < scenario.steps.length; i++) {
        const step = scenario.steps[i];

        // Update step indicator
        if (this.config.showStepIndicator) {
          await updateStepIndicator(
            this.page!,
            i + 1,
            scenario.steps.length,
            step.description
          );
        }

        // Execute step with video enhancements
        await this.executeStep(step, i);

        // Capture screenshot if requested
        if (step.screenshot) {
          const screenshotPath = path.join(
            this.config.outputDir,
            `${step.screenshot}.png`
          );
          await this.page!.screenshot({ path: screenshotPath });
          screenshots.push(screenshotPath);
        }
      }

      // Hide step indicator
      if (this.config.showStepIndicator) {
        await hideStepIndicator(this.page!);
      }

      // Show outro
      if (this.config.outroDuration > 0) {
        await showOutro(
          this.page!,
          'Tutorial Complete!',
          scenario.meta.description,
          this.config.outroDuration
        );
      }

      // Finalize recording
      const result = await this.stopRecording(scenario, videoPath);
      result.screenshots = screenshots;

      return result;
    } catch (error) {
      // Try to stop recording even on error
      try {
        await this.stopRecording(scenario, '');
      } catch {}

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        screenshots,
      };
    }
  }

  /**
   * Stop recording and finalize video
   */
  private async stopRecording(scenario: Scenario, expectedPath: string): Promise<VideoResult> {
    const duration = (Date.now() - this.startTime) / 1000;

    // Remove overlays
    if (this.page) {
      await removeOverlays(this.page);
    }

    // Close context to finalize video
    if (this.context) {
      await this.context.close();
      this.context = null;
      this.page = null;
    }

    // Find the actual video file (Playwright creates it with a unique name)
    const files = fs.readdirSync(this.config.outputDir)
      .filter(f => f.endsWith('.webm'))
      .map(f => ({
        name: f,
        path: path.join(this.config.outputDir, f),
        mtime: fs.statSync(path.join(this.config.outputDir, f)).mtime,
      }))
      .sort((a, b) => b.mtime.getTime() - a.mtime.getTime());

    if (files.length === 0) {
      return {
        success: false,
        error: 'No video file found',
        screenshots: [],
      };
    }

    const videoFile = files[0];
    const finalName = this.sanitizeFilename(scenario.meta.name) + '.webm';
    const finalPath = path.join(this.config.outputDir, finalName);

    // Rename to proper name
    if (videoFile.path !== finalPath) {
      if (fs.existsSync(finalPath)) {
        fs.unlinkSync(finalPath);
      }
      fs.renameSync(videoFile.path, finalPath);
    }

    const stats = fs.statSync(finalPath);

    // Write metadata
    const metadata: VideoMetadata = {
      name: scenario.meta.name,
      description: scenario.meta.description,
      author: scenario.meta.author,
      createdAt: new Date().toISOString(),
      duration,
      resolution: this.getResolution(),
      language: scenario.meta.language,
      tags: scenario.meta.tags,
    };

    const metadataPath = finalPath.replace('.webm', '.json');
    fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));

    return {
      success: true,
      videoPath: finalPath,
      duration,
      fileSize: stats.size,
      screenshots: [],
    };
  }

  /**
   * Execute scenario setup
   */
  private async executeSetup(scenario: Scenario): Promise<void> {
    if (!this.page || !scenario.setup) return;

    await this.page.evaluate((setup) => {
      const bridge = (window as any).__NODEPRINT_TEST__;
      bridge.actions.clearProject();

      if (setup.view) bridge.viewport.setView(setup.view);
      if (setup.tool) bridge.actions.setTool(setup.tool);
      if (setup.plane) bridge.actions.setDrawPlane(setup.plane);
      if (setup.gridSnap) bridge.actions.setGridSnap(setup.gridSnap);
    }, scenario.setup);

    await this.waitForIdle();
  }

  /**
   * Execute a single step with video enhancements
   */
  private async executeStep(step: ScenarioStep, index: number): Promise<void> {
    if (!this.page) return;

    // Handle narration
    if (step.action === 'narrate') {
      const s = step as { text: string; duration?: number; position?: string };
      await showNarration(
        this.page,
        s.text,
        { ...this.config.narrationStyle, position: s.position as any },
        s.duration || 3000
      );
      await this.page.waitForTimeout(s.duration || 3000);
      return;
    }

    // Show cursor for viewport actions
    if (this.config.showCursor && this.isViewportAction(step)) {
      await this.showCursorForStep(step);
    }

    // Execute the actual step
    await this.executeStepAction(step);

    // Post-step delay
    const delay = step.delay ?? this.config.stepDelay;
    if (delay > 0) {
      await this.page.waitForTimeout(delay);
    }

    // Hide cursor after viewport actions
    if (this.config.showCursor && this.isViewportAction(step)) {
      await hideCursor(this.page);
    }
  }

  /**
   * Check if step is a viewport interaction
   */
  private isViewportAction(step: ScenarioStep): boolean {
    return ['click3D', 'drag3D', 'dragNode', 'addNode'].includes(step.action);
  }

  /**
   * Show cursor animation for step
   */
  private async showCursorForStep(step: ScenarioStep): Promise<void> {
    if (!this.page) return;

    let position: Vector3 | undefined;

    if (step.action === 'click3D' || step.action === 'addNode') {
      position = (step as any).position;
    } else if (step.action === 'drag3D') {
      position = (step as any).from;
    } else if (step.action === 'dragNode') {
      // Get current node position
      const nodeId = this.resolveVariable((step as any).id);
      const node = await this.page.evaluate((id) => {
        return (window as any).__NODEPRINT_TEST__.state.project().nodes[id];
      }, nodeId);
      if (node) {
        position = node.position as Vector3;
      }
    }

    if (position) {
      // Convert 3D position to screen coordinates
      const screenPos = await this.page.evaluate((pos) => {
        return (window as any).__NODEPRINT_TEST__.viewport.worldToScreen(pos);
      }, position);

      if (screenPos) {
        await showCursor(this.page, screenPos.x, screenPos.y);
        await this.page.waitForTimeout(200);
        await animateClick(this.page, screenPos.x, screenPos.y);
      }
    }
  }

  /**
   * Execute step action via bridge
   */
  private async executeStepAction(step: ScenarioStep): Promise<void> {
    if (!this.page) return;

    const result = await this.page.evaluate(({ step, variables }) => {
      const bridge = (window as any).__NODEPRINT_TEST__;

      const resolve = (val: string) => {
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
        case 'clearProject':
          bridge.actions.clearProject();
          break;
        case 'log':
          bridge.debug.log(step.message);
          break;
        // Skip assertions and waits for video
        default:
          break;
      }

      return null;
    }, { step: step as any, variables: this.variables });

    if (result?.varName) {
      this.variables[result.varName] = result.varValue;
    }

    // Wait for idle after modifying actions
    if (this.isModifyingAction(step)) {
      await this.waitForIdle();
    }
  }

  /**
   * Check if step modifies state
   */
  private isModifyingAction(step: ScenarioStep): boolean {
    return [
      'addNode', 'addEdge', 'deleteNode', 'deleteEdge',
      'moveNode', 'clearProject', 'undo', 'redo',
    ].includes(step.action);
  }

  /**
   * Wait for idle state
   */
  private async waitForIdle(): Promise<void> {
    if (!this.page) return;
    await this.page.evaluate(() => {
      return (window as any).__NODEPRINT_TEST__.wait.forIdle();
    });
  }

  /**
   * Resolve variable reference
   */
  private resolveVariable(value: string): string {
    if (value.startsWith('$')) {
      return this.variables[value.slice(1)] || value;
    }
    return value;
  }

  /**
   * Sanitize filename
   */
  private sanitizeFilename(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  /**
   * Clean up
   */
  async close(): Promise<void> {
    if (this.context) {
      await this.context.close();
    }
    if (this.browser) {
      await this.browser.close();
    }
  }
}

/**
 * Record a scenario to video (convenience function)
 */
export async function recordScenarioToVideo(
  scenario: Scenario,
  config: Partial<VideoConfig> = {},
  baseUrl: string = 'http://localhost:5173'
): Promise<VideoResult> {
  const recorder = new VideoRecorder(config, baseUrl);

  try {
    await recorder.init();
    return await recorder.recordScenario(scenario);
  } finally {
    await recorder.close();
  }
}

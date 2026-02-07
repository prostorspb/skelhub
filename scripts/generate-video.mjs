#!/usr/bin/env node
/**
 * Video Generator CLI
 *
 * Generate tutorial videos from YAML scenarios.
 *
 * Usage:
 *   node scripts/generate-video.mjs <scenario-file>
 *   node scripts/generate-video.mjs --all
 *   node scripts/generate-video.mjs 01-first-edge.yaml --quality high
 */

import { chromium } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { parse as parseYAML } from 'yaml';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCENARIOS_DIR = path.join(__dirname, '../tests/e2e/scenarios/examples');
const OUTPUT_DIR = process.env.VIDEO_OUTPUT_DIR || './test-results/videos';
const BASE_URL = process.env.BASE_URL || 'http://localhost:5173';

// Quality presets
const RESOLUTIONS = {
  low: { width: 1280, height: 720 },
  medium: { width: 1920, height: 1080 },
  high: { width: 2560, height: 1440 },
  '4k': { width: 3840, height: 2160 },
};

// Colors
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  dim: '\x1b[2m',
};

function log(msg, color = 'reset') {
  console.log(`${colors[color]}${msg}${colors.reset}`);
}

function sanitizeFilename(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// Inject overlay elements
async function injectOverlays(page) {
  await page.evaluate(() => {
    if (document.getElementById('video-overlay')) return;

    const overlay = document.createElement('div');
    overlay.id = 'video-overlay';
    overlay.innerHTML = `
      <style>
        #video-overlay {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
          z-index: 99999;
        }
        #narration {
          position: absolute;
          bottom: 60px;
          left: 50%;
          transform: translateX(-50%);
          max-width: 80%;
          padding: 20px 30px;
          background: rgba(0, 0, 0, 0.85);
          color: white;
          font-size: 24px;
          font-family: system-ui, -apple-system, sans-serif;
          border-radius: 12px;
          text-align: center;
          opacity: 0;
          transition: opacity 0.3s;
        }
        #step-indicator {
          position: absolute;
          top: 20px;
          right: 20px;
          padding: 12px 20px;
          background: rgba(59, 130, 246, 0.9);
          color: white;
          font-family: system-ui, -apple-system, sans-serif;
          font-size: 14px;
          border-radius: 8px;
          opacity: 0;
          transition: opacity 0.2s;
        }
        #cursor-dot {
          position: absolute;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: #ff6b6b;
          border: 3px solid white;
          box-shadow: 0 2px 8px rgba(0,0,0,0.4);
          transform: translate(-50%, -50%);
          opacity: 0;
          transition: opacity 0.15s, left 0.2s, top 0.2s;
        }
        #intro-screen {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, #1e3a5f 0%, #0f172a 100%);
          opacity: 0;
          transition: opacity 0.5s;
        }
        .intro-title {
          font-size: 48px;
          font-weight: 700;
          color: white;
          text-align: center;
          margin-bottom: 16px;
          font-family: system-ui, -apple-system, sans-serif;
        }
        .intro-subtitle {
          font-size: 24px;
          color: rgba(255,255,255,0.8);
          text-align: center;
          font-family: system-ui, -apple-system, sans-serif;
        }
        .intro-badge {
          margin-top: 40px;
          padding: 12px 32px;
          background: rgba(255,255,255,0.1);
          border-radius: 8px;
          color: rgba(255,255,255,0.7);
          font-size: 16px;
          font-family: system-ui, -apple-system, sans-serif;
        }
      </style>
      <div id="narration"></div>
      <div id="step-indicator"></div>
      <div id="cursor-dot"></div>
      <div id="intro-screen"></div>
    `;
    document.body.appendChild(overlay);
  });
}

// Show intro screen
async function showIntro(page, title, subtitle, duration = 2000) {
  await page.evaluate(({ title, subtitle }) => {
    const intro = document.getElementById('intro-screen');
    intro.innerHTML = `
      <div class="intro-title">${title}</div>
      ${subtitle ? `<div class="intro-subtitle">${subtitle}</div>` : ''}
      <div class="intro-badge">NodePrint - 3D Frame Designer</div>
    `;
    intro.style.opacity = '1';
  }, { title, subtitle });

  await page.waitForTimeout(duration);

  await page.evaluate(() => {
    document.getElementById('intro-screen').style.opacity = '0';
  });
  await page.waitForTimeout(500);
}

// Show outro screen
async function showOutro(page, duration = 3000) {
  await page.evaluate(() => {
    const intro = document.getElementById('intro-screen');
    intro.innerHTML = `
      <div class="intro-title">Tutorial Complete!</div>
      <div class="intro-subtitle">Try it yourself at nodeprint.app</div>
      <div class="intro-badge">NodePrint - 3D Frame Designer</div>
    `;
    intro.style.opacity = '1';
  });
  await page.waitForTimeout(duration);
}

// Show narration
async function showNarration(page, text, duration = 3000) {
  await page.evaluate(({ text }) => {
    const el = document.getElementById('narration');
    el.textContent = text;
    el.style.opacity = '1';
  }, { text });

  await page.waitForTimeout(duration);

  await page.evaluate(() => {
    document.getElementById('narration').style.opacity = '0';
  });
}

// Update step indicator
async function updateStep(page, current, total, description = '') {
  await page.evaluate(({ current, total, description }) => {
    const el = document.getElementById('step-indicator');
    el.innerHTML = `
      <div style="font-weight: 600;">Step ${current}/${total}</div>
      ${description ? `<div style="font-size: 12px; opacity: 0.9; margin-top: 4px;">${description}</div>` : ''}
    `;
    el.style.opacity = '1';
  }, { current, total, description });
}

// Hide step indicator
async function hideStep(page) {
  await page.evaluate(() => {
    document.getElementById('step-indicator').style.opacity = '0';
  });
}

// Generate video for a scenario
async function generateVideo(scenarioPath, options = {}) {
  const content = fs.readFileSync(scenarioPath, 'utf-8');
  const scenario = parseYAML(content);
  const filename = sanitizeFilename(scenario.meta?.name || path.basename(scenarioPath, '.yaml'));

  log(`\n🎬 Generating video: ${scenario.meta?.name || filename}`, 'cyan');
  if (scenario.meta?.description) {
    log(`   ${scenario.meta.description}`, 'dim');
  }

  const quality = options.quality || 'medium';
  const resolution = RESOLUTIONS[quality] || RESOLUTIONS.medium;

  // Ensure output directory exists
  const outputDir = options.outputDir || OUTPUT_DIR;
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const browser = await chromium.launch({
    headless: !options.headed,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      `--window-size=${resolution.width},${resolution.height}`,
    ],
  });

  const context = await browser.newContext({
    viewport: resolution,
    recordVideo: {
      dir: outputDir,
      size: resolution,
    },
  });

  const page = await context.newPage();
  const startTime = Date.now();
  const variables = {};

  try {
    // Navigate to app
    await page.goto(BASE_URL);
    await page.waitForSelector('canvas', { timeout: 30000 });

    // Wait for test bridge
    await page.waitForFunction(
      () => window.__NODEPRINT_TEST__?.isReady() === true,
      { timeout: 30000 }
    );

    // Inject overlays
    await injectOverlays(page);

    // Show intro
    await showIntro(page, scenario.meta?.name || 'Tutorial', scenario.meta?.description);

    // Execute setup
    if (scenario.setup) {
      await page.evaluate((setup) => {
        const bridge = window.__NODEPRINT_TEST__;
        bridge.actions.clearProject();
        if (setup.view) bridge.viewport.setView(setup.view);
        if (setup.tool) bridge.actions.setTool(setup.tool);
        if (setup.plane) bridge.actions.setDrawPlane(setup.plane);
        if (setup.gridSnap) bridge.actions.setGridSnap(setup.gridSnap);
      }, scenario.setup);
      await page.evaluate(() => window.__NODEPRINT_TEST__.wait.forIdle());
    }

    // Execute steps
    const steps = scenario.steps || [];
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];

      // Show step indicator
      await updateStep(page, i + 1, steps.length, step.description);

      if (options.verbose) {
        log(`   [${i + 1}/${steps.length}] ${step.action}`, 'dim');
      }

      // Handle narration
      if (step.action === 'narrate') {
        await showNarration(page, step.text, step.duration || 3000);
        continue;
      }

      // Execute step
      const result = await page.evaluate(({ step, variables }) => {
        const bridge = window.__NODEPRINT_TEST__;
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
          case 'clearProject':
            bridge.actions.clearProject();
            break;
          case 'log':
            bridge.debug.log(step.message);
            break;
          case 'wait':
            // Handled outside evaluate
            break;
        }
        return null;
      }, { step, variables });

      if (result?.varName) {
        variables[result.varName] = result.varValue;
      }

      // Wait handling
      if (step.action === 'wait') {
        await page.waitForTimeout(step.ms || 1000);
      } else if (step.action === 'waitIdle') {
        await page.evaluate(() => window.__NODEPRINT_TEST__.wait.forIdle());
      } else {
        // Default delay between steps
        await page.waitForTimeout(step.delay || 500);
      }
    }

    // Hide step indicator
    await hideStep(page);

    // Show outro
    await showOutro(page);

    // Close context to finalize video
    await context.close();
    await browser.close();

    // Find and rename video file
    const files = fs.readdirSync(outputDir)
      .filter(f => f.endsWith('.webm'))
      .map(f => ({
        name: f,
        path: path.join(outputDir, f),
        mtime: fs.statSync(path.join(outputDir, f)).mtime,
      }))
      .sort((a, b) => b.mtime.getTime() - a.mtime.getTime());

    if (files.length > 0) {
      const videoFile = files[0];
      const finalPath = path.join(outputDir, `${filename}.webm`);

      if (videoFile.path !== finalPath) {
        if (fs.existsSync(finalPath)) {
          fs.unlinkSync(finalPath);
        }
        fs.renameSync(videoFile.path, finalPath);
      }

      const stats = fs.statSync(finalPath);
      const duration = (Date.now() - startTime) / 1000;

      // Write metadata
      const metadata = {
        name: scenario.meta?.name,
        description: scenario.meta?.description,
        author: scenario.meta?.author,
        createdAt: new Date().toISOString(),
        duration,
        resolution,
        language: scenario.meta?.language,
        tags: scenario.meta?.tags,
      };
      fs.writeFileSync(finalPath.replace('.webm', '.json'), JSON.stringify(metadata, null, 2));

      log(`✓ Video saved: ${finalPath}`, 'green');
      log(`  Duration: ${duration.toFixed(1)}s, Size: ${(stats.size / 1024 / 1024).toFixed(2)} MB`, 'dim');

      return { success: true, path: finalPath, duration, size: stats.size };
    }

    return { success: false, error: 'No video file generated' };
  } catch (error) {
    log(`✗ Failed: ${error.message}`, 'red');
    await browser.close();
    return { success: false, error: error.message };
  }
}

// List scenarios
function listScenarios() {
  if (!fs.existsSync(SCENARIOS_DIR)) {
    log('No scenarios directory found', 'red');
    return [];
  }

  const files = fs.readdirSync(SCENARIOS_DIR)
    .filter(f => f.endsWith('.yaml') || f.endsWith('.yml'));

  log('\nAvailable scenarios for video generation:', 'blue');
  log('=' .repeat(50), 'dim');

  for (const file of files) {
    const filepath = path.join(SCENARIOS_DIR, file);
    const content = fs.readFileSync(filepath, 'utf-8');
    const data = parseYAML(content);
    log(`  ${file}`, 'yellow');
    log(`    ${data?.meta?.name || 'Unnamed'}`, 'green');
  }

  return files;
}

// Main
async function main() {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
Video Generator CLI

Usage:
  node scripts/generate-video.mjs <scenario>     Generate video for scenario
  node scripts/generate-video.mjs --all          Generate videos for all scenarios
  node scripts/generate-video.mjs --list         List available scenarios

Options:
  --quality <level>   Video quality: low, medium, high, 4k (default: medium)
  --output <dir>      Output directory (default: ./test-results/videos)
  --headed            Show browser window during recording
  --verbose           Show progress for each step
  --help, -h          Show this help
`);
    process.exit(0);
  }

  if (args.includes('--list')) {
    listScenarios();
    process.exit(0);
  }

  // Parse options
  const options = {
    quality: args.includes('--quality') ? args[args.indexOf('--quality') + 1] : 'medium',
    outputDir: args.includes('--output') ? args[args.indexOf('--output') + 1] : OUTPUT_DIR,
    headed: args.includes('--headed'),
    verbose: args.includes('--verbose'),
  };

  if (args.includes('--all')) {
    // Generate all
    const files = listScenarios();
    let success = 0;
    let failed = 0;

    for (const file of files) {
      const filepath = path.join(SCENARIOS_DIR, file);
      const result = await generateVideo(filepath, options);
      if (result.success) success++;
      else failed++;
    }

    log('\n' + '=' .repeat(50), 'dim');
    log(`Results: ${success} generated, ${failed} failed`, success > 0 && failed === 0 ? 'green' : 'yellow');
    process.exit(failed > 0 ? 1 : 0);
  }

  // Single scenario
  const scenarioArg = args.find(a => !a.startsWith('--') && a !== options.quality && a !== options.outputDir);
  if (!scenarioArg) {
    log('Please specify a scenario file or use --all', 'red');
    process.exit(1);
  }

  // Resolve path
  let filepath = scenarioArg;
  if (!path.isAbsolute(filepath)) {
    const examplePath = path.join(SCENARIOS_DIR, scenarioArg);
    if (fs.existsSync(examplePath)) {
      filepath = examplePath;
    } else if (fs.existsSync(examplePath + '.yaml')) {
      filepath = examplePath + '.yaml';
    }
  }

  if (!fs.existsSync(filepath)) {
    log(`Scenario file not found: ${filepath}`, 'red');
    process.exit(1);
  }

  const result = await generateVideo(filepath, options);
  process.exit(result.success ? 0 : 1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

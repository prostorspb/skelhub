/**
 * Playwright Configuration
 *
 * E2E testing configuration for NodePrint.
 * Optimized for WebGL/Three.js canvas testing.
 */

import { defineConfig, devices } from '@playwright/test';

/**
 * See https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: './tests/e2e',

  // Run tests sequentially for WebGL stability
  fullyParallel: false,
  workers: 1,

  // Fail the build on CI if test.only is left in code
  forbidOnly: !!process.env.CI,

  // Retry failed tests
  retries: process.env.CI ? 2 : 0,

  // Reporter configuration
  reporter: [
    ['html', { outputFolder: 'test-results/html', open: 'never' }],
    ['json', { outputFile: 'test-results/results.json' }],
    ['list'],
  ],

  // Output directory for test artifacts
  outputDir: 'test-results/artifacts',

  // Shared settings for all projects
  use: {
    // Base URL for navigation
    baseURL: 'http://localhost:5173',

    // Collect trace on first retry
    trace: 'on-first-retry',

    // Record video for all tests (useful for debugging)
    video: 'on',

    // Screenshot on failure
    screenshot: 'only-on-failure',

    // Viewport for consistent snapshots
    viewport: { width: 1920, height: 1080 },

    // WebGL requires specific GPU flags
    launchOptions: {
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader', // Software rendering for CI
        '--disable-gpu-sandbox',
        '--no-sandbox',
      ],
    },

    // Longer timeout for WebGL initialization
    actionTimeout: 10000,
    navigationTimeout: 30000,
  },

  // Test timeout (WebGL can be slow to initialize)
  timeout: 60000,

  // Expect timeout
  expect: {
    timeout: 10000,

    // Visual snapshot configuration
    toHaveScreenshot: {
      // Allow some pixel differences due to GPU rendering variations
      maxDiffPixels: 100,
      maxDiffPixelRatio: 0.01,
      threshold: 0.1,
      animations: 'disabled',
    },

    toMatchSnapshot: {
      maxDiffPixels: 100,
      maxDiffPixelRatio: 0.01,
      threshold: 0.1,
    },
  },

  // Configure projects for different browsers
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Ensure WebGL is available
        contextOptions: {
          permissions: [],
        },
      },
    },

    // Firefox for additional coverage (optional)
    // {
    //   name: 'firefox',
    //   use: { ...devices['Desktop Firefox'] },
    // },

    // WebKit for Safari coverage (optional)
    // {
    //   name: 'webkit',
    //   use: { ...devices['Desktop Safari'] },
    // },
  ],

  // Run local dev server before starting tests
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
    stdout: 'pipe',
    stderr: 'pipe',
  },

  // Global setup/teardown (optional)
  // globalSetup: './tests/e2e/global-setup.ts',
  // globalTeardown: './tests/e2e/global-teardown.ts',
});

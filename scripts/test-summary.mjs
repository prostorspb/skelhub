#!/usr/bin/env node
/**
 * Test Summary Script
 *
 * Generates a summary of all test results.
 * Useful for CI/CD pipelines and quick status checks.
 *
 * Usage:
 *   node scripts/test-summary.mjs
 *   node scripts/test-summary.mjs --json
 *   node scripts/test-summary.mjs --markdown
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.join(__dirname, '..');

// Colors for terminal
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
};

function log(msg, color = 'reset') {
  console.log(`${colors[color]}${msg}${colors.reset}`);
}

/**
 * Parse Playwright JSON report
 */
function parsePlaywrightReport() {
  const reportPath = path.join(ROOT_DIR, 'test-results', 'results.json');

  if (!fs.existsSync(reportPath)) {
    return null;
  }

  try {
    const data = JSON.parse(fs.readFileSync(reportPath, 'utf-8'));

    let passed = 0;
    let failed = 0;
    let skipped = 0;
    let duration = 0;
    const failures = [];

    for (const suite of data.suites || []) {
      for (const spec of suite.specs || []) {
        for (const test of spec.tests || []) {
          duration += test.results?.[0]?.duration || 0;

          const status = test.results?.[0]?.status;
          if (status === 'passed') passed++;
          else if (status === 'failed') {
            failed++;
            failures.push({
              name: `${suite.title} > ${spec.title}`,
              error: test.results?.[0]?.error?.message || 'Unknown error',
            });
          }
          else if (status === 'skipped') skipped++;
        }
      }
    }

    return {
      type: 'e2e',
      passed,
      failed,
      skipped,
      total: passed + failed + skipped,
      duration: duration / 1000,
      failures,
    };
  } catch {
    return null;
  }
}

/**
 * Parse Vitest JSON report
 */
function parseVitestReport() {
  const reportPath = path.join(ROOT_DIR, 'test-results', 'vitest-results.json');

  if (!fs.existsSync(reportPath)) {
    return null;
  }

  try {
    const data = JSON.parse(fs.readFileSync(reportPath, 'utf-8'));

    return {
      type: 'unit',
      passed: data.numPassedTests || 0,
      failed: data.numFailedTests || 0,
      skipped: data.numPendingTests || 0,
      total: data.numTotalTests || 0,
      duration: (data.startTime && data.endTime)
        ? (data.endTime - data.startTime) / 1000
        : 0,
      failures: (data.testResults || [])
        .flatMap(file =>
          (file.assertionResults || [])
            .filter(r => r.status === 'failed')
            .map(r => ({
              name: `${file.name} > ${r.title}`,
              error: r.failureMessages?.[0] || 'Unknown error',
            }))
        ),
    };
  } catch {
    return null;
  }
}

/**
 * Count scenario files
 */
function countScenarios() {
  const scenariosDir = path.join(ROOT_DIR, 'tests', 'e2e', 'scenarios', 'examples');

  if (!fs.existsSync(scenariosDir)) {
    return 0;
  }

  return fs.readdirSync(scenariosDir)
    .filter(f => f.endsWith('.yaml') || f.endsWith('.yml'))
    .length;
}

/**
 * Count generated videos
 */
function countVideos() {
  const videosDir = path.join(ROOT_DIR, 'test-results', 'videos');

  if (!fs.existsSync(videosDir)) {
    return { count: 0, totalSize: 0 };
  }

  const videos = fs.readdirSync(videosDir).filter(f => f.endsWith('.webm'));
  let totalSize = 0;

  for (const video of videos) {
    const stats = fs.statSync(path.join(videosDir, video));
    totalSize += stats.size;
  }

  return { count: videos.length, totalSize };
}

/**
 * Generate summary object
 */
function generateSummary() {
  const e2eResults = parsePlaywrightReport();
  const unitResults = parseVitestReport();
  const scenarioCount = countScenarios();
  const videos = countVideos();

  return {
    timestamp: new Date().toISOString(),
    e2e: e2eResults,
    unit: unitResults,
    scenarios: scenarioCount,
    videos: videos.count,
    videosSize: videos.totalSize,
  };
}

/**
 * Format as terminal output
 */
function formatTerminal(summary) {
  log('\n' + '═'.repeat(60), 'cyan');
  log('  NodePrint Test Summary', 'bold');
  log('═'.repeat(60), 'cyan');
  log(`  Generated: ${new Date(summary.timestamp).toLocaleString()}`, 'dim');
  log('');

  // E2E Tests
  if (summary.e2e) {
    const e2e = summary.e2e;
    const status = e2e.failed === 0 ? 'green' : 'red';
    const icon = e2e.failed === 0 ? '✓' : '✗';

    log(`  ${icon} E2E Tests`, status);
    log(`    Passed: ${e2e.passed}  Failed: ${e2e.failed}  Skipped: ${e2e.skipped}`, 'dim');
    log(`    Duration: ${e2e.duration.toFixed(1)}s`, 'dim');

    if (e2e.failures.length > 0) {
      log('    Failures:', 'red');
      for (const f of e2e.failures.slice(0, 3)) {
        log(`      - ${f.name}`, 'red');
      }
      if (e2e.failures.length > 3) {
        log(`      ... and ${e2e.failures.length - 3} more`, 'dim');
      }
    }
    log('');
  } else {
    log('  ○ E2E Tests: No results found', 'yellow');
    log('');
  }

  // Unit Tests
  if (summary.unit) {
    const unit = summary.unit;
    const status = unit.failed === 0 ? 'green' : 'red';
    const icon = unit.failed === 0 ? '✓' : '✗';

    log(`  ${icon} Unit Tests`, status);
    log(`    Passed: ${unit.passed}  Failed: ${unit.failed}  Skipped: ${unit.skipped}`, 'dim');
    log(`    Duration: ${unit.duration.toFixed(1)}s`, 'dim');
    log('');
  } else {
    log('  ○ Unit Tests: No results found', 'yellow');
    log('');
  }

  // Scenarios
  log(`  ○ Scenarios: ${summary.scenarios} available`, 'blue');
  log('');

  // Videos
  if (summary.videos > 0) {
    const sizeMB = (summary.videosSize / 1024 / 1024).toFixed(2);
    log(`  ○ Videos: ${summary.videos} generated (${sizeMB} MB)`, 'blue');
  } else {
    log('  ○ Videos: None generated', 'dim');
  }

  log('');
  log('═'.repeat(60), 'cyan');

  // Overall status
  const allPassed =
    (!summary.e2e || summary.e2e.failed === 0) &&
    (!summary.unit || summary.unit.failed === 0);

  if (allPassed) {
    log('  ✓ All tests passed!', 'green');
  } else {
    log('  ✗ Some tests failed', 'red');
  }

  log('═'.repeat(60), 'cyan');
  log('');

  return allPassed ? 0 : 1;
}

/**
 * Format as JSON
 */
function formatJSON(summary) {
  console.log(JSON.stringify(summary, null, 2));

  const allPassed =
    (!summary.e2e || summary.e2e.failed === 0) &&
    (!summary.unit || summary.unit.failed === 0);

  return allPassed ? 0 : 1;
}

/**
 * Format as Markdown
 */
function formatMarkdown(summary) {
  const lines = [];

  lines.push('# Test Summary');
  lines.push('');
  lines.push(`Generated: ${new Date(summary.timestamp).toLocaleString()}`);
  lines.push('');

  // E2E Tests
  lines.push('## E2E Tests');
  if (summary.e2e) {
    const e2e = summary.e2e;
    const status = e2e.failed === 0 ? '✅ Passed' : '❌ Failed';
    lines.push(`**Status:** ${status}`);
    lines.push('');
    lines.push('| Metric | Value |');
    lines.push('|--------|-------|');
    lines.push(`| Passed | ${e2e.passed} |`);
    lines.push(`| Failed | ${e2e.failed} |`);
    lines.push(`| Skipped | ${e2e.skipped} |`);
    lines.push(`| Duration | ${e2e.duration.toFixed(1)}s |`);

    if (e2e.failures.length > 0) {
      lines.push('');
      lines.push('### Failures');
      for (const f of e2e.failures) {
        lines.push(`- **${f.name}**`);
        lines.push(`  \`${f.error.substring(0, 100)}...\``);
      }
    }
  } else {
    lines.push('No E2E test results found.');
  }
  lines.push('');

  // Unit Tests
  lines.push('## Unit Tests');
  if (summary.unit) {
    const unit = summary.unit;
    const status = unit.failed === 0 ? '✅ Passed' : '❌ Failed';
    lines.push(`**Status:** ${status}`);
    lines.push('');
    lines.push('| Metric | Value |');
    lines.push('|--------|-------|');
    lines.push(`| Passed | ${unit.passed} |`);
    lines.push(`| Failed | ${unit.failed} |`);
    lines.push(`| Skipped | ${unit.skipped} |`);
    lines.push(`| Duration | ${unit.duration.toFixed(1)}s |`);
  } else {
    lines.push('No unit test results found.');
  }
  lines.push('');

  // Resources
  lines.push('## Resources');
  lines.push(`- **Scenarios:** ${summary.scenarios} available`);
  lines.push(`- **Videos:** ${summary.videos} generated`);
  lines.push('');

  console.log(lines.join('\n'));

  const allPassed =
    (!summary.e2e || summary.e2e.failed === 0) &&
    (!summary.unit || summary.unit.failed === 0);

  return allPassed ? 0 : 1;
}

// Main
const args = process.argv.slice(2);
const summary = generateSummary();

let exitCode = 0;

if (args.includes('--json')) {
  exitCode = formatJSON(summary);
} else if (args.includes('--markdown') || args.includes('--md')) {
  exitCode = formatMarkdown(summary);
} else {
  exitCode = formatTerminal(summary);
}

process.exit(exitCode);

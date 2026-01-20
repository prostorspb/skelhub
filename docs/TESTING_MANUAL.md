# NodePrint UI Testing Manual

Complete guide for automated UI testing, scenario creation, and video tutorial generation.

## Table of Contents

1. [Getting Started](#getting-started)
2. [Running Tests](#running-tests)
3. [Creating Test Scenarios](#creating-test-scenarios)
4. [Visual Regression Testing](#visual-regression-testing)
5. [Video Tutorial Generation](#video-tutorial-generation)
6. [Test Bridge API](#test-bridge-api)
7. [CI/CD Integration](#cicd-integration)
8. [Best Practices](#best-practices)
9. [Troubleshooting](#troubleshooting)

---

## Getting Started

### Prerequisites

- Node.js 20+
- pnpm 9+
- Chrome/Chromium (for headed mode)

### Installation

```bash
# Install dependencies
pnpm install

# Install Playwright browsers
pnpm exec playwright install chromium
```

### Environment Setup

Add to `.env`:

```env
VITE_ENABLE_TEST_BRIDGE=true
```

### Quick Test

```bash
# Start dev server (in terminal 1)
pnpm dev

# Run tests (in terminal 2)
pnpm test:e2e
```

---

## Running Tests

### E2E Tests

```bash
# Run all tests
pnpm test:e2e

# Run with visible browser
pnpm test:e2e:headed

# Run specific test file
pnpm test:e2e -- tests/e2e/basic/nodes.spec.ts

# Run tests matching pattern
pnpm test:e2e -- --grep "node creation"

# Interactive UI mode
pnpm test:e2e:ui

# Debug mode (step through)
pnpm test:e2e:debug
```

### Scenario Tests

```bash
# List available scenarios
pnpm scenario:list

# Run specific scenario
pnpm scenario:run 01-first-edge.yaml

# Run all scenarios
pnpm scenario:all

# Run with verbose output
pnpm scenario:run 01-first-edge.yaml --verbose

# Run with visible browser
pnpm scenario:run 01-first-edge.yaml --headed
```

### Visual Tests

```bash
# Run visual regression tests
pnpm ci:visual

# Update baseline screenshots
pnpm test:e2e:update -- tests/e2e/visual/
```

### Test Summary

```bash
# Terminal output
pnpm test:summary

# JSON format (for CI)
pnpm test:summary:json

# Markdown format
pnpm test:summary:md
```

---

## Creating Test Scenarios

### Using Templates

```bash
# Basic test scenario
pnpm scenario:create "My Test"

# Video tutorial with narration
pnpm scenario:create "Quick Start" --template tutorial

# Visual regression test
pnpm scenario:create "View Tests" --template visual

# Feature test with assertions
pnpm scenario:create "Selection Feature" --template feature
```

### Scenario Structure

```yaml
# meta: Scenario metadata
meta:
  name: My Test Scenario
  description: What this scenario tests
  author: Your Name
  version: "1.0"
  tags: [e2e, feature-name]
  duration: 60        # Estimated seconds (for video)
  language: en

# setup: Initial state configuration
setup:
  view: iso           # top, front, right, iso
  tool: draw          # select, draw, move, arc
  plane: XZ           # XZ, XY, YZ
  gridSnap: 10        # Grid snap value in mm

# steps: Test actions
steps:
  - action: addNode
    position: [0, 0, 0]
    as: n1              # Store ID in variable
    description: Create first node
    delay: 500          # Wait after step (ms)
    screenshot: step-1  # Capture screenshot
```

### Variable System

Store IDs and reference them later:

```yaml
steps:
  # Store node ID
  - action: addNode
    position: [0, 0, 0]
    as: myNode

  # Reference with $ prefix
  - action: selectNode
    id: $myNode

  # Store edge ID
  - action: addEdge
    from: $myNode
    to: $otherNode
    as: myEdge
```

### Available Actions

#### Node Operations

```yaml
# Create node
- action: addNode
  position: [x, y, z]
  as: variableName      # Optional

# Delete node
- action: deleteNode
  id: nodeId            # or $variable

# Move node
- action: moveNode
  id: nodeId
  position: [x, y, z]

# Select node
- action: selectNode
  id: nodeId
```

#### Edge Operations

```yaml
# Create edge
- action: addEdge
  from: nodeId1
  to: nodeId2
  profileId: skewer_4   # Optional profile
  as: variableName

# Delete edge
- action: deleteEdge
  id: edgeId

# Select edge
- action: selectEdge
  id: edgeId
```

#### Tool & View

```yaml
# Set tool
- action: setTool
  tool: draw            # select, draw, move, arc, measure

# Set camera view
- action: setView
  view: iso             # top, front, right, left, back, bottom, iso

# Set draw plane
- action: setPlane
  plane: XZ             # XZ, XY, YZ

# Set grid snap
- action: setGridSnap
  value: 10
```

#### Viewport Interactions

```yaml
# Click at 3D position
- action: click3D
  position: [x, y, z]
  button: left          # left, right, middle
  shift: false
  ctrl: false

# Drag in 3D
- action: drag3D
  from: [x1, y1, z1]
  to: [x2, y2, z2]
  steps: 10             # Animation steps

# Drag specific node
- action: dragNode
  id: nodeId
  to: [x, y, z]
```

#### UI Interactions

```yaml
# Click UI element
- action: clickUI
  testId: tool-draw     # data-testid attribute

# Type text
- action: typeText
  testId: input-name
  text: "Hello"

# Press key
- action: pressKey
  key: Delete           # or "Control+z", "Escape"
```

#### History

```yaml
# Undo
- action: undo

# Redo
- action: redo
```

#### Synchronization

```yaml
# Wait milliseconds
- action: wait
  ms: 1000

# Wait for app idle
- action: waitIdle
  timeout: 5000

# Wait for render frame
- action: waitRender
```

#### Assertions

```yaml
# Assert node count
- action: assertNodeCount
  expected: 3

# Assert edge count
- action: assertEdgeCount
  expected: 2

# Assert node exists
- action: assertNodeExists
  id: $myNode

# Assert node position
- action: assertNodePosition
  id: $myNode
  position: [100, 0, 100]
  tolerance: 1          # Position tolerance

# Assert selection
- action: assertSelection
  type: node            # node, edge, or null
  id: $myNode           # Optional specific ID

# Assert active tool
- action: assertTool
  tool: draw
```

#### Visual & Documentation

```yaml
# Visual snapshot comparison
- action: snapshot
  name: my-snapshot
  maxDiffPixels: 200
  threshold: 0.15

# Log message
- action: log
  message: Test passed!

# Narration (for video tutorials)
- action: narrate
  text: Welcome to NodePrint!
  duration: 3000
  position: bottom      # top, center, bottom
```

---

## Visual Regression Testing

### How It Works

1. First run captures baseline screenshots
2. Subsequent runs compare against baselines
3. Differences beyond threshold fail the test

### Configuration

In test file:

```typescript
await expect(page.locator('canvas')).toHaveScreenshot('my-test.png', {
  maxDiffPixels: 200,    // Allowed pixel differences
  threshold: 0.15,       // Color threshold (0-1)
});
```

In YAML scenario:

```yaml
- action: snapshot
  name: my-snapshot
  maxDiffPixels: 200
  threshold: 0.15
```

### Updating Baselines

When visual changes are intentional:

```bash
# Update all snapshots
pnpm test:e2e:update

# Update specific test
pnpm test:e2e:update -- tests/e2e/visual/snapshots.spec.ts
```

### Reviewing Differences

Failed tests produce:
- `*-actual.png` - What the test captured
- `*-expected.png` - The baseline
- `*-diff.png` - Highlighted differences

Located in `test-results/` directory.

---

## Video Tutorial Generation

### Creating a Video

```bash
# Generate from scenario
pnpm video:generate video-quickstart.yaml

# With quality setting
pnpm video:generate video-quickstart.yaml --quality high

# Generate all videos
pnpm video:all
```

### Quality Presets

| Preset | Resolution |
|--------|------------|
| low | 1280×720 |
| medium | 1920×1080 |
| high | 2560×1440 |
| 4k | 3840×2160 |

### Video Scenario Features

```yaml
meta:
  name: My Tutorial
  duration: 120         # Estimated seconds

steps:
  # Show narration text
  - action: narrate
    text: Welcome to the tutorial!
    duration: 3000      # How long to show
    position: center    # top, center, bottom

  # Add delay for pacing
  - action: wait
    ms: 500

  # Capture screenshot
  - action: addNode
    position: [0, 0, 0]
    screenshot: step-1  # Saves PNG
```

### Output

Videos saved to `test-results/videos/`:
- `tutorial-name.webm` - Video file
- `tutorial-name.json` - Metadata

---

## Test Bridge API

### Enabling

In `.env`:

```env
VITE_ENABLE_TEST_BRIDGE=true
```

### Browser Console Access

```javascript
const bridge = window.__NODEPRINT_TEST__;

// Check if ready
bridge.isReady();

// Get project state
bridge.state.project();
// Returns: { nodes, edges, arcEdges, connectors, profiles }

// Get UI state
bridge.state.ui();
// Returns: { activeModule, activeTool, selection, drawPlane, gridSnap }
```

### Actions

```javascript
// Add node
const nodeId = bridge.actions.addNode([100, 0, 100]);

// Add edge
const edgeId = bridge.actions.addEdge('n1', 'n2', 'skewer_4');

// Set tool
bridge.actions.setTool('draw');

// Set selection
bridge.actions.setSelection('node', nodeId);

// Clear selection
bridge.actions.clearSelection();

// Undo/Redo
bridge.actions.undo();
bridge.actions.redo();

// Clear project
bridge.actions.clearProject();
```

### Viewport

```javascript
// Set camera view
bridge.viewport.setView('iso'); // top, front, right, iso

// Click at 3D position
bridge.viewport.click3D([0, 0, 0], { button: 'left' });

// Drag in 3D
bridge.viewport.drag3D([0, 0, 0], [100, 0, 0]);

// Drag node
bridge.viewport.dragNode('n1', [200, 0, 200]);

// Get canvas snapshot
const base64 = bridge.viewport.getSnapshot();
```

### Synchronization

```javascript
// Wait for render frame
await bridge.wait.forRender();

// Wait for idle (no pending updates)
await bridge.wait.forIdle(5000); // timeout ms

// Wait for node to exist
await bridge.wait.forNode('n1');

// Wait for custom condition
await bridge.wait.forCondition(() => {
  return bridge.state.project().nodes['n1'] !== undefined;
});
```

---

## CI/CD Integration

### GitHub Actions Workflows

#### E2E Tests (`.github/workflows/e2e-tests.yml`)

Runs on:
- Push to main/develop
- Pull requests

```yaml
# Manual trigger with filter
workflow_dispatch:
  inputs:
    test_filter:
      description: 'Test filter'
```

#### Visual Regression (`.github/workflows/visual-regression.yml`)

Features:
- Auto-comments on PR with diffs
- Baseline update workflow
- Diff artifact upload

#### Video Generation (`.github/workflows/generate-videos.yml`)

Features:
- Manual or automatic trigger
- Quality selection
- WebM to MP4 conversion
- Draft release creation

### Running in CI

```bash
# All tests
pnpm ci:test

# Visual only
pnpm ci:visual

# Scenarios only
pnpm ci:scenarios
```

### Artifacts

| Artifact | Contents | Retention |
|----------|----------|-----------|
| e2e-test-results | Screenshots, results | 7 days |
| playwright-report | HTML report | 7 days |
| visual-diff | Screenshot diffs | 7 days |
| tutorial-videos | Generated videos | 30 days |

---

## Best Practices

### Writing Tests

1. **Use descriptive names**
   ```yaml
   meta:
     name: Triangle Creation Test
     description: Verifies triangle structure with 3 nodes and 3 edges
   ```

2. **Start with clean state**
   ```yaml
   setup:
     view: iso
     tool: draw
   ```

3. **Use variables for dynamic IDs**
   ```yaml
   - action: addNode
     position: [0, 0, 0]
     as: n1
   ```

4. **Add assertions after actions**
   ```yaml
   - action: addNode
     position: [0, 0, 0]

   - action: assertNodeCount
     expected: 1
   ```

5. **Use waitIdle after state changes**
   ```yaml
   - action: addEdge
     from: $n1
     to: $n2

   - action: waitIdle
   ```

### Video Tutorials

1. **Plan narration flow**
   - Introduction (what you'll learn)
   - Step-by-step instructions
   - Summary/conclusion

2. **Use appropriate pacing**
   ```yaml
   - action: narrate
     text: Now let's add a node.
     duration: 2000    # Give time to read

   - action: addNode
     delay: 800        # Pause before next step
   ```

3. **Capture key moments**
   ```yaml
   - action: addNode
     screenshot: step-1
   ```

### Visual Tests

1. **Wait for stability**
   ```yaml
   - action: waitIdle
   - action: wait
     ms: 500
   - action: snapshot
     name: my-test
   ```

2. **Use appropriate thresholds**
   - Lower threshold = stricter (may cause flaky tests)
   - Higher maxDiffPixels = more tolerant

3. **Test specific views**
   ```yaml
   - action: setView
     view: top
   - action: snapshot
     name: top-view
   ```

---

## Troubleshooting

### Tests fail with "Bridge not ready"

**Solution:** Ensure `VITE_ENABLE_TEST_BRIDGE=true` in `.env`

### WebGL errors in CI

**Solution:** SwiftShader is configured automatically. Check Playwright config:
```typescript
args: ['--use-gl=angle', '--use-angle=swiftshader']
```

### Visual tests are flaky

**Solutions:**
1. Increase `maxDiffPixels`
2. Add `waitForIdle()` before screenshot
3. Add `waitForTimeout(500)` for animations
4. Ensure consistent viewport size

### Scenario execution timeout

**Solutions:**
1. Add explicit wait steps
2. Check for infinite loops
3. Increase timeout in config

### Videos not generating

**Solutions:**
1. Ensure dev server is running
2. Check `BASE_URL` environment variable
3. Verify scenario file exists
4. Check for syntax errors in YAML

### Can't find test elements

**Solutions:**
1. Verify `data-testid` attributes exist
2. Use Playwright UI mode to inspect
3. Check element visibility

### Node/Edge IDs don't match

**Solutions:**
1. Use variables (`as: n1` / `$n1`)
2. Don't rely on auto-generated IDs
3. Clear project between tests

---

## Quick Reference

### npm Scripts

| Script | Description |
|--------|-------------|
| `pnpm test:e2e` | Run all E2E tests |
| `pnpm test:e2e:ui` | Interactive UI mode |
| `pnpm test:e2e:headed` | With visible browser |
| `pnpm test:e2e:debug` | Debug mode |
| `pnpm test:e2e:update` | Update snapshots |
| `pnpm scenario:list` | List scenarios |
| `pnpm scenario:run FILE` | Run scenario |
| `pnpm scenario:all` | Run all scenarios |
| `pnpm scenario:create NAME` | Create scenario |
| `pnpm video:generate FILE` | Generate video |
| `pnpm video:all` | Generate all videos |
| `pnpm test:summary` | Show test summary |
| `pnpm ci:test` | CI: all tests |
| `pnpm ci:visual` | CI: visual tests |
| `pnpm ci:scenarios` | CI: scenarios |

### File Locations

| Path | Contents |
|------|----------|
| `tests/e2e/basic/` | E2E test files |
| `tests/e2e/visual/` | Visual tests |
| `tests/e2e/scenarios/examples/` | YAML scenarios |
| `tests/e2e/video/` | Video generation |
| `test-results/` | Test outputs |
| `playwright-report/` | HTML report |

### /test Agent Commands

| Command | Description |
|---------|-------------|
| `/test` | Show status |
| `/test run` | Run E2E tests |
| `/test visual` | Visual tests |
| `/test scenarios` | Run scenarios |
| `/test video NAME` | Generate video |
| `/test create NAME` | Create scenario |
| `/test summary` | Test summary |

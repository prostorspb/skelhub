# CI/CD Testing Documentation

Comprehensive guide for NodePrint's automated testing and CI/CD pipelines.

## Overview

NodePrint uses a multi-layered testing approach:

| Layer | Tool | Purpose |
|-------|------|---------|
| Unit Tests | Vitest | Test services and utilities |
| E2E Tests | Playwright | Test full application flows |
| Visual Tests | Playwright Screenshots | Detect visual regressions |
| Scenario Tests | YAML DSL | Declarative test scripts |
| Video Generation | Playwright + Overlays | Tutorial videos |

## Local Development

### Running Tests

```bash
# Unit tests
pnpm test              # Watch mode
pnpm test:run          # Single run
pnpm test:coverage     # With coverage

# E2E tests
pnpm test:e2e          # Run all E2E tests
pnpm test:e2e:ui       # Interactive UI mode
pnpm test:e2e:headed   # With visible browser
pnpm test:e2e:debug    # Debug mode

# Visual regression
pnpm ci:visual         # Run visual tests
pnpm test:e2e:update   # Update baselines

# Scenarios
pnpm scenario:list     # List available scenarios
pnpm scenario:run FILE # Run specific scenario
pnpm scenario:all      # Run all scenarios

# Videos
pnpm video:list        # List scenarios
pnpm video:generate FILE  # Generate video
pnpm video:all         # Generate all videos

# Summary
pnpm test:summary      # Show test summary
pnpm test:summary:json # JSON format
pnpm test:summary:md   # Markdown format
```

### Test Bridge

The Test Bridge enables programmatic control of the viewport:

```typescript
// Enable in .env
VITE_ENABLE_TEST_BRIDGE=true

// Access in browser console
window.__NODEPRINT_TEST__.actions.addNode([0, 0, 0])
window.__NODEPRINT_TEST__.state.project()
```

## GitHub Actions Workflows

### 1. E2E Tests (`e2e-tests.yml`)

**Triggers:**
- Push to `main` or `develop`
- Pull requests to `main` or `develop`
- Manual dispatch with test filter

**Jobs:**
1. **e2e-tests** - Run Playwright tests
2. **scenario-tests** - Run YAML scenarios

**Artifacts:**
- `e2e-test-results` - Test results and screenshots
- `playwright-report` - HTML report (on failure)

### 2. Visual Regression (`visual-regression.yml`)

**Triggers:**
- Push to `main` (components/stores changes)
- Pull requests (components/stores changes)
- Manual dispatch with snapshot update option

**Features:**
- Automatic PR comments on visual diff
- Baseline update workflow
- Diff artifact upload

**Updating Baselines:**
1. Run workflow with `update_snapshots: true`
2. Or locally: `pnpm test:e2e:update -- tests/e2e/visual/`
3. Commit updated snapshots

### 3. Video Generation (`generate-videos.yml`)

**Triggers:**
- Manual dispatch (single or all scenarios)
- Push to `main` (scenario changes)

**Options:**
- `scenario` - Specific scenario file
- `quality` - low/medium/high

**Artifacts:**
- `tutorial-videos` - WebM videos + metadata
- `tutorial-videos-mp4` - Converted MP4s

## Scenario DSL

### Basic Structure

```yaml
meta:
  name: My Test
  description: What it tests
  tags: [e2e, feature]

setup:
  view: iso
  tool: draw
  plane: XZ

steps:
  - action: addNode
    position: [0, 0, 0]
    as: n1

  - action: assertNodeCount
    expected: 1
```

### Available Actions

| Category | Actions |
|----------|---------|
| Nodes | `addNode`, `deleteNode`, `moveNode`, `selectNode` |
| Edges | `addEdge`, `deleteEdge`, `selectEdge` |
| Selection | `clearSelection` |
| Tools | `setTool`, `setPlane`, `setView`, `setGridSnap` |
| Viewport | `click3D`, `drag3D`, `dragNode` |
| UI | `clickUI`, `typeText`, `pressKey` |
| History | `undo`, `redo` |
| Wait | `wait`, `waitIdle`, `waitRender` |
| Project | `loadProject`, `clearProject` |
| Assertions | `assertNodeCount`, `assertEdgeCount`, etc. |
| Video | `narrate`, `log`, `snapshot` |

### Variables

```yaml
- action: addNode
  position: [0, 0, 0]
  as: myNode          # Store ID in variable

- action: selectNode
  id: $myNode         # Reference variable
```

## Test Results

### Directory Structure

```
test-results/
├── results.json           # Playwright results
├── screenshots/           # E2E screenshots
├── scenarios/             # Scenario results
│   └── {scenario}/
│       ├── step-01.png
│       └── failure.png
└── videos/
    ├── {name}.webm
    └── {name}.json
```

### CI Artifacts

| Artifact | Contents | Retention |
|----------|----------|-----------|
| e2e-test-results | Test results, screenshots | 7 days |
| playwright-report | HTML report | 7 days |
| visual-diff | Screenshot diffs | 7 days |
| updated-snapshots | New baselines | 30 days |
| tutorial-videos | Generated videos | 30 days |

## Best Practices

### Writing E2E Tests

1. **Use fixtures** for common setup
2. **Use data-testid** for reliable selectors
3. **Wait for idle** after state changes
4. **Assert expected state**, not implementation

```typescript
test('create triangle', async ({ bridge }) => {
  // Create structure
  const n1 = await bridge.addNode([0, 0, 0]);
  const n2 = await bridge.addNode([100, 0, 0]);
  const n3 = await bridge.addNode([50, 0, 100]);

  await bridge.addEdge(n1, n2);
  await bridge.addEdge(n2, n3);
  await bridge.addEdge(n3, n1);

  // Assert
  await expectNodeCount(bridge, 3);
  await expectEdgeCount(bridge, 3);
});
```

### Writing Scenarios

1. **Include narration** for documentation value
2. **Use descriptive step names**
3. **Add screenshots** at key points
4. **Test one flow** per scenario

### Visual Testing

1. **Be specific** with maxDiffPixels
2. **Use consistent viewport** sizes
3. **Wait for animations** to complete
4. **Update baselines intentionally**

## Troubleshooting

### Tests fail locally but pass in CI

- Check Node.js version matches (20.x)
- Clear `node_modules` and reinstall
- Delete `test-results/` directory

### Visual tests flaky

- Increase `maxDiffPixels` threshold
- Add `waitForIdle()` before screenshot
- Use `waitForTimeout(500)` for animations

### WebGL errors in CI

- SwiftShader is configured automatically
- Check browser args in config

### Scenarios timeout

- Increase step delays
- Add explicit `waitIdle` steps
- Check for infinite loops

## Configuration Files

| File | Purpose |
|------|---------|
| `playwright.config.ts` | Playwright configuration |
| `vitest.config.ts` | Vitest configuration |
| `.github/workflows/*.yml` | CI workflows |
| `tests/e2e/fixtures/nodeprint.ts` | Test fixtures |
| `tests/e2e/helpers/bridge.ts` | Bridge helper |

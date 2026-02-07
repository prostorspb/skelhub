# /test — UI Testing Agent

Automated UI testing agent for NodePrint. Run tests, generate scenarios, create tutorial videos, and analyze test results.

## Quick Commands

| Command | Description |
|---------|-------------|
| `/test` | Show status and available actions |
| `/test run` | Run all E2E tests |
| `/test run nodes` | Run tests matching "nodes" |
| `/test visual` | Run visual regression tests |
| `/test scenarios` | Run all YAML scenarios |
| `/test video <name>` | Generate video for scenario |
| `/test create <name>` | Create new test scenario |
| `/test summary` | Show test results summary |
| `/test help` | Show detailed help |

## Capabilities

### 1. Run Tests

Execute E2E tests using Playwright:

```bash
# Run all tests
pnpm test:e2e

# Run specific test file
pnpm test:e2e -- tests/e2e/basic/nodes.spec.ts

# Run tests matching pattern
pnpm test:e2e --grep "node creation"

# Run with visible browser
pnpm test:e2e:headed

# Run in debug mode
pnpm test:e2e:debug
```

### 2. Visual Regression

Compare screenshots against baselines:

```bash
# Run visual tests
pnpm ci:visual

# Update baselines after intentional changes
pnpm test:e2e:update -- tests/e2e/visual/
```

### 3. Scenario Testing

Run YAML-based test scenarios:

```bash
# List available scenarios
pnpm scenario:list

# Run specific scenario
pnpm scenario:run 01-first-edge.yaml

# Run all scenarios
pnpm scenario:all
```

### 4. Video Generation

Create tutorial videos from scenarios:

```bash
# List scenarios for video
pnpm video:list

# Generate video
pnpm video:generate video-quickstart.yaml

# Generate with high quality
pnpm video:generate video-quickstart.yaml --quality high

# Generate all videos
pnpm video:all
```

### 5. Test Summary

View aggregated test results:

```bash
# Terminal output
pnpm test:summary

# JSON format (for CI)
pnpm test:summary:json

# Markdown format
pnpm test:summary:md
```

## Creating Test Scenarios

### Scenario Structure

```yaml
meta:
  name: My Test Scenario
  description: What this scenario tests
  tags: [e2e, feature-name]

setup:
  view: iso           # Initial view (top/front/right/iso)
  tool: draw          # Initial tool (select/draw/move)
  plane: XZ           # Draw plane (XZ/XY/YZ)
  gridSnap: 10        # Grid snap value

steps:
  - action: addNode
    position: [0, 0, 0]
    as: node1          # Store ID in variable

  - action: addEdge
    from: $node1       # Reference variable with $
    to: $node2
    profileId: skewer_4

  - action: assertNodeCount
    expected: 2
```

### Available Actions

**Node Operations:**
- `addNode` - Create node at position
- `deleteNode` - Delete node by ID
- `moveNode` - Move node to position
- `selectNode` - Select node

**Edge Operations:**
- `addEdge` - Create edge between nodes
- `deleteEdge` - Delete edge
- `selectEdge` - Select edge

**View/Tool:**
- `setTool` - Set active tool (select/draw/move/arc)
- `setView` - Set camera view (top/front/right/iso)
- `setPlane` - Set draw plane (XZ/XY/YZ)
- `setGridSnap` - Set grid snap value

**Viewport:**
- `click3D` - Click at 3D position
- `drag3D` - Drag from one position to another
- `dragNode` - Drag specific node

**History:**
- `undo` - Undo last action
- `redo` - Redo action

**Assertions:**
- `assertNodeCount` - Check node count
- `assertEdgeCount` - Check edge count
- `assertNodeExists` - Check node exists
- `assertNodePosition` - Check node position
- `assertSelection` - Check current selection
- `assertTool` - Check active tool

**Video/Documentation:**
- `narrate` - Show narration text (for videos)
- `log` - Log message
- `screenshot` - Capture screenshot
- `wait` - Wait for milliseconds
- `waitIdle` - Wait for app to be idle

## Test File Locations

```
tests/
├── e2e/
│   ├── basic/
│   │   ├── nodes.spec.ts      # Node operations
│   │   └── edges.spec.ts      # Edge operations
│   ├── visual/
│   │   └── snapshots.spec.ts  # Visual regression
│   ├── scenarios/
│   │   ├── examples/          # YAML scenarios
│   │   │   ├── 01-first-edge.yaml
│   │   │   ├── 02-triangle.yaml
│   │   │   ├── 03-cube.yaml
│   │   │   └── ...
│   │   ├── types.ts           # Scenario types
│   │   ├── parser.ts          # YAML parser
│   │   └── executor.ts        # Step executor
│   ├── video/
│   │   ├── types.ts           # Video config types
│   │   ├── overlays.ts        # Narration/cursor overlays
│   │   └── recorder.ts        # Video recorder
│   ├── fixtures/
│   │   └── nodeprint.ts       # Test fixtures
│   └── helpers/
│       └── bridge.ts          # TestBridge client
└── utils/
    └── testBridge.test.ts     # Bridge unit tests
```

## Test Bridge API

The Test Bridge exposes app internals for testing:

```typescript
// In browser console (dev mode only)
const bridge = window.__NODEPRINT_TEST__;

// State access
bridge.state.project()     // Get project state
bridge.state.ui()          // Get UI state

// Actions
bridge.actions.addNode([x, y, z])
bridge.actions.addEdge(from, to, profileId)
bridge.actions.setTool('draw')
bridge.actions.undo()

// Viewport
bridge.viewport.setView('iso')
bridge.viewport.click3D([x, y, z])

// Sync
bridge.wait.forIdle()
bridge.wait.forRender()
```

## CI/CD Integration

GitHub Actions workflows:

| Workflow | Trigger | Purpose |
|----------|---------|---------|
| `e2e-tests.yml` | Push/PR | Run E2E tests |
| `visual-regression.yml` | Push/PR | Screenshot comparison |
| `generate-videos.yml` | Manual/Push | Create tutorial videos |

## Troubleshooting

### Tests fail with WebGL errors
- SwiftShader is configured for CI
- Locally, ensure GPU drivers are updated

### Visual tests flaky
- Increase `maxDiffPixels` in test
- Add `waitForIdle()` before screenshot
- Ensure consistent viewport size

### Scenario execution fails
- Check YAML syntax
- Verify action names match schema
- Check variable references use `$` prefix

### Videos not generating
- Ensure dev server is running
- Check `VITE_ENABLE_TEST_BRIDGE=true`
- Verify scenario file exists

## Examples

### Create a new test for a feature

```typescript
// tests/e2e/basic/my-feature.spec.ts
import { test, expect } from '../fixtures/nodeprint';

test.describe('My Feature', () => {
  test('should do something', async ({ bridge }) => {
    // Setup
    await bridge.setTool('draw');
    await bridge.setView('iso');

    // Action
    const nodeId = await bridge.addNode([0, 0, 0]);

    // Assert
    const node = await bridge.getNode(nodeId);
    expect(node).toBeDefined();
    expect(node.position).toEqual([0, 0, 0]);
  });
});
```

### Create a scenario for testing

```yaml
# tests/e2e/scenarios/examples/my-feature.yaml
meta:
  name: My Feature Test
  description: Tests the new feature
  tags: [e2e, my-feature]

setup:
  view: iso
  tool: draw

steps:
  - action: narrate
    text: Testing my new feature
    duration: 2000

  - action: addNode
    position: [0, 0, 0]
    as: n1

  - action: assertNodeCount
    expected: 1

  - action: log
    message: Feature test passed
```

### Generate video tutorial

```bash
# Create scenario with narration
# Then generate video
pnpm video:generate my-feature.yaml --quality high --verbose
```

## Agent Instructions

When user asks to:

1. **Run tests** → Execute appropriate `pnpm test:*` command
2. **Check test status** → Run `pnpm test:summary`
3. **Create test** → Generate TypeScript test or YAML scenario
4. **Fix failing test** → Analyze error, suggest fix
5. **Update baselines** → Run `pnpm test:e2e:update`
6. **Generate video** → Run `pnpm video:generate`
7. **Debug test** → Suggest `pnpm test:e2e:debug`

Always provide command output and next steps.

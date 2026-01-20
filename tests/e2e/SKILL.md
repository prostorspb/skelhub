# NodePrint UI Testing System

Complete documentation for the automated UI testing system.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    /test Agent Skill                        │
│  Commands: run, visual, scenarios, video, create, summary   │
└─────────────────────────────────────────────────────────────┘
                              │
         ┌────────────────────┼────────────────────┐
         ▼                    ▼                    ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│  Playwright E2E │  │  Scenario DSL   │  │ Video Generator │
│     Tests       │  │    (YAML)       │  │   (WebM/MP4)    │
└─────────────────┘  └─────────────────┘  └─────────────────┘
         │                    │                    │
         └────────────────────┼────────────────────┘
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                      Test Bridge API                        │
│           window.__NODEPRINT_TEST__ (dev mode)              │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   NodePrint Application                     │
│        Zustand Stores + Three.js Viewport + React UI        │
└─────────────────────────────────────────────────────────────┘
```

## Components

### 1. Test Bridge (`src/utils/testBridge.ts`)

Exposes app internals for programmatic control:

```typescript
interface TestBridge {
  state: {
    project(): ProjectState;    // nodes, edges, connectors
    ui(): UIState;              // tool, selection, view
  };
  actions: {
    addNode(pos): string;
    addEdge(from, to): string;
    deleteNode(id): void;
    setTool(tool): void;
    undo(): void;
    redo(): void;
    // ...
  };
  viewport: {
    setView(preset): void;
    click3D(pos): void;
    drag3D(from, to): void;
    getSnapshot(): string;
  };
  wait: {
    forIdle(): Promise<void>;
    forRender(): Promise<void>;
    forNode(id): Promise<void>;
  };
}
```

### 2. Playwright Tests (`tests/e2e/`)

Standard Playwright tests with custom fixtures:

```typescript
import { test, expect } from '../fixtures/nodeprint';

test('create triangle', async ({ bridge }) => {
  const n1 = await bridge.addNode([0, 0, 0]);
  const n2 = await bridge.addNode([100, 0, 0]);
  const n3 = await bridge.addNode([50, 0, 100]);

  await bridge.addEdge(n1, n2);
  await bridge.addEdge(n2, n3);
  await bridge.addEdge(n3, n1);

  await expectNodeCount(bridge, 3);
  await expectEdgeCount(bridge, 3);
});
```

### 3. Scenario DSL (`tests/e2e/scenarios/`)

YAML-based declarative test scripts:

```yaml
meta:
  name: Triangle Test
  description: Create a triangular frame

setup:
  view: iso
  tool: draw

steps:
  - action: addNode
    position: [0, 0, 0]
    as: n1

  - action: addNode
    position: [100, 0, 0]
    as: n2

  - action: addEdge
    from: $n1
    to: $n2

  - action: assertEdgeCount
    expected: 1
```

### 4. Video Generator (`tests/e2e/video/`)

Records scenario execution as tutorial videos:

- Narration overlays
- Cursor indicators
- Step progress display
- Intro/outro screens
- Multiple quality presets

## Quick Reference

### npm Scripts

```bash
# Unit tests
pnpm test                    # Watch mode
pnpm test:run                # Single run

# E2E tests
pnpm test:e2e                # Run all
pnpm test:e2e:ui             # Interactive UI
pnpm test:e2e:headed         # Visible browser
pnpm test:e2e:debug          # Debug mode
pnpm test:e2e:update         # Update snapshots

# Scenarios
pnpm scenario:list           # List scenarios
pnpm scenario:run FILE       # Run one
pnpm scenario:all            # Run all

# Videos
pnpm video:list              # List scenarios
pnpm video:generate FILE     # Generate one
pnpm video:all               # Generate all

# Summary
pnpm test:summary            # Show results

# CI
pnpm ci:test                 # All tests
pnpm ci:visual               # Visual only
pnpm ci:scenarios            # Scenarios only
```

### Action Reference

| Action | Parameters | Description |
|--------|------------|-------------|
| `addNode` | `position`, `as?` | Create node |
| `addEdge` | `from`, `to`, `profileId?`, `as?` | Create edge |
| `deleteNode` | `id` | Delete node |
| `deleteEdge` | `id` | Delete edge |
| `moveNode` | `id`, `position` | Move node |
| `selectNode` | `id` | Select node |
| `selectEdge` | `id` | Select edge |
| `clearSelection` | - | Clear selection |
| `setTool` | `tool` | Set active tool |
| `setView` | `view` | Set camera view |
| `setPlane` | `plane` | Set draw plane |
| `setGridSnap` | `value` | Set grid snap |
| `click3D` | `position`, `button?`, `shift?`, `ctrl?` | Click in viewport |
| `drag3D` | `from`, `to`, `steps?` | Drag in viewport |
| `dragNode` | `id`, `to` | Drag node |
| `clickUI` | `testId` | Click UI element |
| `pressKey` | `key` | Press keyboard key |
| `undo` | - | Undo |
| `redo` | - | Redo |
| `wait` | `ms` | Wait milliseconds |
| `waitIdle` | `timeout?` | Wait for idle |
| `waitRender` | - | Wait for render |
| `loadProject` | `project` | Load project data |
| `clearProject` | - | Clear project |
| `assertNodeCount` | `expected` | Assert node count |
| `assertEdgeCount` | `expected` | Assert edge count |
| `assertNodeExists` | `id` | Assert node exists |
| `assertNodePosition` | `id`, `position`, `tolerance?` | Assert position |
| `assertSelection` | `type`, `id?` | Assert selection |
| `assertTool` | `tool` | Assert active tool |
| `snapshot` | `name`, `maxDiffPixels?`, `threshold?` | Visual snapshot |
| `narrate` | `text`, `duration?`, `position?` | Show narration |
| `log` | `message` | Log message |

### View Presets

| View | Description |
|------|-------------|
| `top` | Looking down (XZ plane) |
| `front` | Looking at front (XY plane) |
| `right` | Looking from right (YZ plane) |
| `left` | Looking from left |
| `back` | Looking from back |
| `bottom` | Looking up |
| `iso` | Isometric 3D view |

### Tools

| Tool | Key | Description |
|------|-----|-------------|
| `select` | V | Select/move objects |
| `draw` | D | Create nodes/edges |
| `move` | M | Move selected |
| `arc` | A | Create arc edges |
| `measure` | - | Measure distances |

### Draw Planes

| Plane | Description |
|-------|-------------|
| `XZ` | Floor plane (Y=0) |
| `XY` | Front wall (Z=0) |
| `YZ` | Side wall (X=0) |

## File Structure

```
tests/
├── e2e/
│   ├── basic/                    # Core functionality tests
│   │   ├── nodes.spec.ts
│   │   └── edges.spec.ts
│   ├── visual/                   # Screenshot comparison
│   │   └── snapshots.spec.ts
│   ├── scenarios/                # YAML scenario system
│   │   ├── examples/             # Example scenarios
│   │   │   ├── 01-first-edge.yaml
│   │   │   ├── 02-triangle.yaml
│   │   │   ├── 03-cube.yaml
│   │   │   ├── 04-undo-redo.yaml
│   │   │   ├── 05-tools-planes.yaml
│   │   │   └── video-quickstart.yaml
│   │   ├── types.ts              # TypeScript types
│   │   ├── parser.ts             # YAML parser
│   │   ├── executor.ts           # Step executor
│   │   ├── scenarios.spec.ts     # Playwright runner
│   │   └── index.ts
│   ├── video/                    # Video generation
│   │   ├── types.ts              # Config types
│   │   ├── overlays.ts           # UI overlays
│   │   ├── recorder.ts           # Video recorder
│   │   └── index.ts
│   ├── fixtures/                 # Test fixtures
│   │   └── nodeprint.ts
│   └── helpers/                  # Helper utilities
│       └── bridge.ts
├── utils/
│   └── testBridge.test.ts        # Bridge unit tests
└── SKILL.md                      # This file

scripts/
├── run-scenario.mjs              # Scenario CLI
├── generate-video.mjs            # Video CLI
└── test-summary.mjs              # Summary CLI

.github/workflows/
├── e2e-tests.yml                 # E2E workflow
├── visual-regression.yml         # Visual workflow
└── generate-videos.yml           # Video workflow

src/utils/
├── testBridge.ts                 # Bridge types
└── testBridge.impl.ts            # Bridge implementation

src/components/viewport/
└── ViewportBridge.tsx            # Bridge registration
```

## Creating New Tests

### TypeScript Test

```typescript
// tests/e2e/basic/my-feature.spec.ts
import { test, expect } from '../fixtures/nodeprint';
import { expectNodeCount } from '../helpers/bridge';

test.describe('My Feature', () => {
  test.beforeEach(async ({ freshProject }) => {
    // Start with empty project
  });

  test('should work correctly', async ({ bridge }) => {
    // Setup
    await bridge.setTool('draw');

    // Action
    const nodeId = await bridge.addNode([0, 0, 0]);

    // Assert
    await expectNodeCount(bridge, 1);
    const node = await bridge.getNode(nodeId);
    expect(node.position).toEqual([0, 0, 0]);
  });
});
```

### YAML Scenario

```yaml
# tests/e2e/scenarios/examples/my-scenario.yaml
meta:
  name: My Scenario
  description: Tests something specific
  tags: [e2e, my-feature]

setup:
  view: iso
  tool: draw
  plane: XZ

steps:
  - action: log
    message: Starting test

  - action: addNode
    position: [0, 0, 0]
    as: n1
    description: Create first node

  - action: assertNodeCount
    expected: 1

  - action: log
    message: Test completed
```

### Video Tutorial

```yaml
# tests/e2e/scenarios/examples/my-tutorial.yaml
meta:
  name: My Tutorial
  description: Learn how to use feature X
  tags: [video, tutorial]
  duration: 60

setup:
  view: iso
  tool: select

steps:
  - action: narrate
    text: Welcome! Today we'll learn about feature X.
    duration: 3000
    position: center

  - action: narrate
    text: First, select the Draw tool.
    duration: 2000

  - action: setTool
    tool: draw
    delay: 1000

  - action: narrate
    text: Now click to create a node.
    duration: 2000

  - action: addNode
    position: [0, 0, 0]
    screenshot: step-1

  - action: narrate
    text: Great! You've created your first node.
    duration: 3000
    position: center
```

## Best Practices

1. **Use descriptive test names** that explain what's being tested
2. **Use `freshProject` fixture** for clean state
3. **Use `waitForIdle()`** after state changes
4. **Use variables (`as`/`$`)** for dynamic IDs
5. **Add narration** for video scenarios
6. **Include assertions** to verify expected state
7. **Keep scenarios focused** on one workflow
8. **Use appropriate delays** for video pacing

## Troubleshooting

| Issue | Solution |
|-------|----------|
| WebGL errors | SwiftShader configured in CI |
| Flaky visual tests | Increase `maxDiffPixels`, add `waitForIdle` |
| Scenario timeout | Add explicit waits, check for loops |
| Bridge not ready | Ensure `VITE_ENABLE_TEST_BRIDGE=true` |
| Video not recording | Check dev server, verify scenario exists |

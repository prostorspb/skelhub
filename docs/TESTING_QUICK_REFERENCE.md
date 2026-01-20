# NodePrint Testing Quick Reference

## npm Scripts

| Command | Description |
|---------|-------------|
| `pnpm test:e2e` | Run all E2E tests |
| `pnpm test:e2e:headed` | Run with visible browser |
| `pnpm test:e2e:ui` | Interactive UI mode |
| `pnpm test:e2e:debug` | Debug mode |
| `pnpm test:e2e:update` | Update snapshots |
| `pnpm scenario:list` | List scenarios |
| `pnpm scenario:run FILE` | Run scenario |
| `pnpm scenario:all` | Run all scenarios |
| `pnpm scenario:create NAME` | Create scenario |
| `pnpm video:generate FILE` | Generate video |
| `pnpm test:summary` | Show test summary |

## /test Agent Commands

```
/test              Show status
/test run          Run E2E tests
/test visual       Visual regression tests
/test scenarios    Run YAML scenarios
/test video NAME   Generate video
/test create NAME  Create scenario
/test summary      Test summary
```

## Scenario Actions

### Node Operations
```yaml
- action: addNode
  position: [x, y, z]
  as: n1              # Store ID

- action: deleteNode
  id: $n1             # Use stored ID

- action: moveNode
  id: $n1
  position: [x, y, z]

- action: selectNode
  id: $n1
```

### Edge Operations
```yaml
- action: addEdge
  from: $n1
  to: $n2
  profileId: skewer_4
  as: e1

- action: deleteEdge
  id: $e1

- action: selectEdge
  id: $e1
```

### Tool & View
```yaml
- action: setTool
  tool: draw          # select, draw, move, arc

- action: setView
  view: iso           # top, front, right, left, back, bottom, iso

- action: setPlane
  plane: XZ           # XZ, XY, YZ

- action: setGridSnap
  value: 10
```

### Viewport Interactions
```yaml
- action: click3D
  position: [x, y, z]
  button: left        # left, right, middle

- action: drag3D
  from: [x1, y1, z1]
  to: [x2, y2, z2]

- action: dragNode
  id: $n1
  to: [x, y, z]
```

### UI & Keyboard
```yaml
- action: clickUI
  testId: tool-draw

- action: pressKey
  key: Delete         # or "Control+z"

- action: undo
- action: redo
```

### Synchronization
```yaml
- action: wait
  ms: 1000

- action: waitIdle
  timeout: 5000

- action: waitRender
```

### Assertions
```yaml
- action: assertNodeCount
  expected: 3

- action: assertEdgeCount
  expected: 2

- action: assertNodeExists
  id: $n1

- action: assertNodePosition
  id: $n1
  position: [100, 0, 100]
  tolerance: 1

- action: assertSelection
  type: node          # node, edge, null
  id: $n1

- action: assertTool
  tool: draw
```

### Visual & Documentation
```yaml
- action: snapshot
  name: my-snapshot
  maxDiffPixels: 200
  threshold: 0.15

- action: narrate
  text: Welcome!
  duration: 3000
  position: center    # top, center, bottom

- action: log
  message: Test passed
```

## Scenario Template

```yaml
meta:
  name: My Test
  description: What this tests
  tags: [e2e, feature]

setup:
  view: iso
  tool: draw
  plane: XZ
  gridSnap: 10

steps:
  - action: addNode
    position: [0, 0, 0]
    as: n1

  - action: assertNodeCount
    expected: 1
```

## Variable System

```yaml
# Store ID with 'as'
- action: addNode
  position: [0, 0, 0]
  as: myNode

# Reference with $prefix
- action: selectNode
  id: $myNode
```

## View Presets

| View | Plane | Description |
|------|-------|-------------|
| `top` | XZ | Looking down |
| `front` | XY | Looking at front |
| `right` | YZ | Looking from right |
| `iso` | - | Isometric 3D |

## Tools

| Tool | Key | Description |
|------|-----|-------------|
| `select` | V | Select/move |
| `draw` | D | Create nodes/edges |
| `move` | M | Move selected |
| `arc` | A | Create arcs |

## Rod Profiles

| ID | Name | Diameter |
|----|------|----------|
| `skewer_4` | Skewers | 4mm |
| `straw_6` | Straws | 6mm |
| `dowel_10` | Dowels | 10mm |
| `carbon_6` | Carbon | 6mm |

## File Locations

| Path | Contents |
|------|----------|
| `tests/e2e/basic/` | E2E test files |
| `tests/e2e/visual/` | Visual tests |
| `tests/e2e/scenarios/examples/` | YAML scenarios |
| `test-results/` | Test outputs |
| `playwright-report/` | HTML report |

## Test Bridge API (Browser Console)

```javascript
const bridge = window.__NODEPRINT_TEST__;

// State
bridge.state.project();  // {nodes, edges, connectors}
bridge.state.ui();       // {tool, selection, view}

// Actions
bridge.actions.addNode([100, 0, 100]);
bridge.actions.addEdge('n1', 'n2');
bridge.actions.setTool('draw');
bridge.actions.undo();
bridge.actions.redo();

// Viewport
bridge.viewport.setView('iso');
bridge.viewport.click3D([0, 0, 0]);

// Wait
await bridge.wait.forIdle();
await bridge.wait.forRender();
```

## Environment Setup

```env
VITE_ENABLE_TEST_BRIDGE=true
```

## CI Scripts

| Script | Description |
|--------|-------------|
| `pnpm ci:test` | All tests |
| `pnpm ci:visual` | Visual only |
| `pnpm ci:scenarios` | Scenarios only |

## Video Quality

| Preset | Resolution |
|--------|------------|
| low | 1280x720 |
| medium | 1920x1080 |
| high | 2560x1440 |
| 4k | 3840x2160 |

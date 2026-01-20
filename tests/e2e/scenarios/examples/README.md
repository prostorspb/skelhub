# Example Scenarios

This directory contains example YAML scenarios for testing and tutorials.

## Test Scenarios

| File | Description | Tags |
|------|-------------|------|
| `01-first-edge.yaml` | Create two nodes and connect with edge | tutorial, beginner |
| `02-triangle.yaml` | Create triangular frame structure | e2e, structure |
| `03-cube.yaml` | Create cube/box wireframe structure | e2e, structure |
| `04-undo-redo.yaml` | Test undo/redo operations | e2e, history |
| `05-tools-planes.yaml` | Test tool switching and draw planes | e2e, tools |
| `06-selection.yaml` | Test node/edge selection operations | e2e, selection |
| `07-pyramid.yaml` | Create pyramid with square base | e2e, structure |
| `08-visual-regression.yaml` | Visual baseline test with house shape | visual, regression |
| `09-profiles.yaml` | Test different rod profiles | e2e, profiles |

## Video Tutorials

| File | Description | Duration |
|------|-------------|----------|
| `video-quickstart.yaml` | Quick start - first edge creation | ~60s |
| `video-house-tutorial.yaml` | Build a complete house frame | ~120s |

## Running Scenarios

```bash
# List all scenarios
pnpm scenario:list

# Run specific scenario
pnpm scenario:run 01-first-edge.yaml

# Run with verbose output
pnpm scenario:run 01-first-edge.yaml --verbose

# Run with visible browser
pnpm scenario:run 01-first-edge.yaml --headed

# Run all scenarios
pnpm scenario:all
```

## Generating Videos

```bash
# List video scenarios
pnpm video:list

# Generate video from scenario
pnpm video:generate video-quickstart.yaml

# With quality setting
pnpm video:generate video-house-tutorial.yaml --quality high
```

## Creating New Scenarios

```bash
# Basic test scenario
pnpm scenario:create "My Test"

# Video tutorial with narration
pnpm scenario:create "My Tutorial" --template tutorial

# Visual regression test
pnpm scenario:create "My Visual" --template visual

# Feature test with assertions
pnpm scenario:create "My Feature" --template feature
```

## Scenario Categories

### Beginner (01-02)
- Basic node and edge creation
- Simple structures (triangle)

### Intermediate (03-05)
- Complex structures (cube)
- History operations
- Tool usage

### Advanced (06-09)
- Selection system
- Multiple structures
- Visual testing
- Profile system

### Video Tutorials
- Step-by-step narrated guides
- Suitable for video generation

## Tips

1. Use `as:` to store IDs for later reference
2. Reference stored IDs with `$` prefix
3. Add `waitIdle` after complex operations
4. Use `delay` for video pacing
5. Add `screenshot` for key moments
6. Use `narrate` for video tutorials

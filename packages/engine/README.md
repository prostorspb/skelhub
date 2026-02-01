# @nodeprint/engine

Core frame editor engine for NodePrint - reusable 3D frame structure editor.

## Installation

```bash
pnpm add @nodeprint/engine
```

## Usage

### Basic Setup

Wrap your app with `EngineProvider`:

```tsx
import { EngineProvider } from '@nodeprint/engine';

function App() {
  return (
    <EngineProvider>
      <YourEditor />
    </EngineProvider>
  );
}
```

### Accessing State

Use the provided hooks to access project and UI state:

```tsx
import { useEngineProject, useEngineUI } from '@nodeprint/engine';

function YourEditor() {
  // Project state
  const nodes = useEngineProject((s) => s.nodes);
  const edges = useEngineProject((s) => s.edges);
  const addNode = useEngineProject((s) => s.addNode);

  // UI state
  const activeTool = useEngineUI((s) => s.activeTool);
  const selection = useEngineUI((s) => s.selection);
  const setTool = useEngineUI((s) => s.setTool);

  return (
    // Your editor UI
  );
}
```

### Using Components

Import ready-to-use components:

```tsx
import { ReinforcementTool } from '@nodeprint/engine/components';

function Viewport() {
  return (
    <Canvas>
      {/* Your 3D content */}
      <ReinforcementTool />
    </Canvas>
  );
}
```

### Initial State

Pass initial state to the provider:

```tsx
<EngineProvider
  initialProject={{
    nodes: { ... },
    edges: { ... },
  }}
  initialUI={{
    activeTool: 'draw',
    showGrid: true,
  }}
>
  <YourEditor />
</EngineProvider>
```

## Architecture

### Store Pattern

The engine uses **vanilla Zustand stores** with **React context** for dependency injection:

1. **Store Factories**: `createProjectStore()` and `createUIStore()` create isolated store instances
2. **Context Provider**: `EngineProvider` creates stores and provides them via context
3. **Selector Hooks**: `useEngineProject()` and `useEngineUI()` select state with React re-renders

This pattern allows:
- Multiple editor instances with isolated state
- Easy testing with custom stores
- No tight coupling between components and stores

### Slices

State is organized into modular slices:
- `nodesSlice` - Node CRUD operations
- `edgesSlice` - Edge CRUD operations
- `reinforcementsSlice` - Edge reinforcement groups
- `uiSlice` - Tool, selection, grid settings

## Peer Dependencies

- `react` >= 18.0.0
- `react-dom` >= 18.0.0
- `three` >= 0.150.0
- `@react-three/fiber` >= 8.0.0
- `@react-three/drei` >= 9.0.0
- `zustand` >= 4.0.0

## License

MIT

/**
 * @nodeprint/engine
 *
 * Core frame editor engine for NodePrint.
 * Provides reusable stores, components, and hooks for building frame structure editors.
 *
 * @example
 * ```tsx
 * import { EngineProvider, useEngineProject, useEngineUI } from '@nodeprint/engine';
 * import { ReinforcementTool } from '@nodeprint/engine/components';
 *
 * function App() {
 *   return (
 *     <EngineProvider>
 *       <YourEditor />
 *     </EngineProvider>
 *   );
 * }
 *
 * function YourEditor() {
 *   const nodes = useEngineProject((s) => s.nodes);
 *   const activeTool = useEngineUI((s) => s.activeTool);
 *   // ...
 * }
 * ```
 */

// Context & Provider
export {
  EngineProvider,
  useEngine,
  useEngineProject,
  useEngineUI,
  useProjectStore,
  useUIStoreRaw,
} from './context';
export type { EngineProviderProps } from './context';

// Store factories (for advanced usage)
export {
  createProjectStore,
  createUIStore,
} from './stores';
export type {
  ProjectStore,
  ProjectState,
  ProjectStoreInitialState,
  UIStore,
  UIState,
  UIStoreInitialState,
} from './stores';

// Store slices (for composition)
export type {
  NodesSlice,
  EdgesSlice,
  ConnectorsSlice,
  ProfilesSlice,
  ReinforcementsSlice,
  UISlice,
  ToolType,
  DrawPlane,
  EditorModule,
  Selection,
  ReinforcementGroup,
  RodProfile,
  ConnectorConfig,
  CoreConfig,
} from './stores/slices';

// Re-export types from @nodeprint/types for convenience
export type { Node, Edge, Connector, Vector3 } from '@nodeprint/types';

// Components
export { NodeMesh, EdgeMesh, ReinforcementTool } from './components/viewport';
export { ReinforcementPanel } from './components/panels';

/**
 * Engine Provider
 *
 * React context provider that creates and provides engine stores.
 * This enables dependency injection - components use stores from context,
 * not directly imported singletons.
 *
 * @example
 * ```tsx
 * // In your app
 * <EngineProvider>
 *   <YourFrameEditor />
 * </EngineProvider>
 *
 * // In components
 * const nodes = useEngineProject((s) => s.nodes);
 * const activeTool = useEngineUI((s) => s.activeTool);
 * ```
 */

import {
  createContext,
  useContext,
  useRef,
  type ReactNode,
} from 'react';
import { useStore } from 'zustand';
import {
  createProjectStore,
  createUIStore,
  type ProjectStore,
  type ProjectState,
  type ProjectStoreInitialState,
  type UIStore,
  type UIState,
  type UIStoreInitialState,
} from '../stores';

/**
 * Context value containing both stores
 */
interface EngineContextValue {
  projectStore: ProjectStore;
  uiStore: UIStore;
}

/**
 * Engine context - null if not within provider
 */
const EngineContext = createContext<EngineContextValue | null>(null);

/**
 * Props for EngineProvider
 */
export interface EngineProviderProps {
  children: ReactNode;
  /** Initial project state (nodes, edges, etc.) */
  initialProject?: ProjectStoreInitialState;
  /** Initial UI state (tool, grid, etc.) */
  initialUI?: UIStoreInitialState;
}

/**
 * Engine Provider Component
 *
 * Creates isolated store instances and provides them via context.
 * Stores are created once on mount and persist for the lifetime of the provider.
 */
export function EngineProvider({
  children,
  initialProject,
  initialUI,
}: EngineProviderProps) {
  // Use ref to ensure stores are created only once
  const storesRef = useRef<EngineContextValue | null>(null);

  if (!storesRef.current) {
    storesRef.current = {
      projectStore: createProjectStore(initialProject),
      uiStore: createUIStore(initialUI),
    };
  }

  return (
    <EngineContext.Provider value={storesRef.current}>
      {children}
    </EngineContext.Provider>
  );
}

/**
 * Hook to access both stores directly
 *
 * @throws Error if used outside of EngineProvider
 */
export function useEngine(): EngineContextValue {
  const context = useContext(EngineContext);
  if (!context) {
    throw new Error('useEngine must be used within an EngineProvider');
  }
  return context;
}

/**
 * Hook to select state from project store
 *
 * @example
 * ```tsx
 * const nodes = useEngineProject((s) => s.nodes);
 * const addNode = useEngineProject((s) => s.addNode);
 * ```
 */
export function useEngineProject<T>(selector: (state: ProjectState) => T): T {
  const { projectStore } = useEngine();
  return useStore(projectStore, selector);
}

/**
 * Hook to select state from UI store
 *
 * @example
 * ```tsx
 * const activeTool = useEngineUI((s) => s.activeTool);
 * const setTool = useEngineUI((s) => s.setTool);
 * ```
 */
export function useEngineUI<T>(selector: (state: UIState) => T): T {
  const { uiStore } = useEngine();
  return useStore(uiStore, selector);
}

/**
 * Hook to access the raw project store (for advanced usage)
 *
 * Useful when you need to subscribe outside of React or access getState/setState directly.
 */
export function useProjectStore(): ProjectStore {
  const { projectStore } = useEngine();
  return projectStore;
}

/**
 * Hook to access the raw UI store (for advanced usage)
 */
export function useUIStoreRaw(): UIStore {
  const { uiStore } = useEngine();
  return uiStore;
}

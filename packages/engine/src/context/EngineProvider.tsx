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
 * Store-like interface that's compatible with both vanilla and React zustand stores
 * Both create() and createStore() return objects with this interface
 */
export interface ZustandStoreLike<T> {
  getState: () => T;
  setState: (partial: Partial<T> | ((state: T) => Partial<T>)) => void;
  subscribe: (listener: (state: T, prevState: T) => void) => () => void;
}

/**
 * Props for EngineProvider
 */
export interface EngineProviderProps {
  children: ReactNode;
  /** Initial project state (nodes, edges, etc.) - used when creating new stores */
  initialProject?: ProjectStoreInitialState;
  /** Initial UI state (tool, grid, etc.) - used when creating new stores */
  initialUI?: UIStoreInitialState;
  /**
   * External project store to use instead of creating a new one.
   * This allows apps to provide their own stores (e.g., with more features).
   * The store must have at least the basic ProjectState shape.
   */
  projectStore?: ZustandStoreLike<any>;
  /**
   * External UI store to use instead of creating a new one.
   */
  uiStore?: ZustandStoreLike<any>;
}

/**
 * Engine Provider Component
 *
 * Creates isolated store instances and provides them via context.
 * Stores are created once on mount and persist for the lifetime of the provider.
 *
 * If external stores are provided (projectStore, uiStore), they will be used
 * instead of creating new ones. This enables apps to use their own stores
 * with additional features while still using engine components.
 *
 * @example
 * ```tsx
 * // Option 1: Let engine create stores
 * <EngineProvider initialProject={{ nodes: {...} }}>
 *   <Editor />
 * </EngineProvider>
 *
 * // Option 2: Use app's existing stores
 * <EngineProvider projectStore={useProjectStore} uiStore={useUIStore}>
 *   <Editor />
 * </EngineProvider>
 * ```
 */
export function EngineProvider({
  children,
  initialProject,
  initialUI,
  projectStore: externalProjectStore,
  uiStore: externalUIStore,
}: EngineProviderProps) {
  // Use ref to ensure stores are created only once
  const storesRef = useRef<EngineContextValue | null>(null);

  if (!storesRef.current) {
    storesRef.current = {
      // Use external stores if provided, otherwise create new ones
      projectStore: (externalProjectStore as ProjectStore) ?? createProjectStore(initialProject),
      uiStore: (externalUIStore as UIStore) ?? createUIStore(initialUI),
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

/**
 * Engine Stores
 *
 * Factory functions for creating isolated store instances.
 * These stores are created via context provider for dependency injection.
 */

// Store factories
export { createProjectStore } from './createProjectStore';
export type {
  ProjectStore,
  ProjectState,
  ProjectStoreInitialState,
} from './createProjectStore';

export { createUIStore } from './createUIStore';
export type {
  UIStore,
  UIState,
  UIStoreInitialState,
} from './createUIStore';

// Re-export slices for advanced usage
export * from './slices';

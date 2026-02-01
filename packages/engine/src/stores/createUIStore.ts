/**
 * UI Store Factory
 *
 * Creates a vanilla Zustand store for UI state.
 */

import { createStore } from 'zustand/vanilla';
import { createUISlice, type UISlice } from './slices';

/**
 * UI state type
 */
export type UIState = UISlice;

/**
 * Initial state that can be passed to customize the store
 */
export interface UIStoreInitialState {
  activeTool?: UISlice['activeTool'];
  activeProfileId?: UISlice['activeProfileId'];
  gridSnap?: UISlice['gridSnap'];
  showGrid?: UISlice['showGrid'];
  drawPlane?: UISlice['drawPlane'];
}

/**
 * Factory function to create a new UI store instance.
 */
export function createUIStore(initialState?: UIStoreInitialState) {
  return createStore<UIState>()((...args) => ({
    ...createUISlice(...args),
    // Apply initial state overrides
    ...(initialState || {}),
  }));
}

/**
 * Type of the store returned by createUIStore
 */
export type UIStore = ReturnType<typeof createUIStore>;

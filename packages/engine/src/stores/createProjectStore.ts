/**
 * Project Store Factory
 *
 * Creates a vanilla Zustand store for project state.
 * Uses composition of slices for modularity.
 */

import { createStore } from 'zustand/vanilla';
import {
  createNodesSlice,
  createEdgesSlice,
  createConnectorsSlice,
  createProfilesSlice,
  createReinforcementsSlice,
  type NodesSlice,
  type EdgesSlice,
  type ConnectorsSlice,
  type ProfilesSlice,
  type ReinforcementsSlice,
  type RodProfile,
} from './slices';
import type { Connector } from '@nodeprint/types';

/**
 * Combined project state from all slices
 */
export type ProjectState = NodesSlice & EdgesSlice & ConnectorsSlice & ProfilesSlice & ReinforcementsSlice;

/**
 * Initial state that can be passed to customize the store
 */
export interface ProjectStoreInitialState {
  nodes?: NodesSlice['nodes'];
  edges?: EdgesSlice['edges'];
  connectors?: Record<string, Connector>;
  profiles?: Record<string, RodProfile>;
  reinforcements?: ReinforcementsSlice['reinforcements'];
}

/**
 * Factory function to create a new project store instance.
 * Each call creates an isolated store - useful for testing and multiple instances.
 */
export function createProjectStore(initialState?: ProjectStoreInitialState) {
  return createStore<ProjectState>()((...args) => ({
    ...createNodesSlice(...args),
    ...createEdgesSlice(...args),
    ...createConnectorsSlice(...args),
    ...createProfilesSlice(...args),
    ...createReinforcementsSlice(...args),
    // Apply initial state overrides
    ...(initialState?.nodes ? { nodes: initialState.nodes } : {}),
    ...(initialState?.edges ? { edges: initialState.edges } : {}),
    ...(initialState?.connectors ? { connectors: initialState.connectors } : {}),
    ...(initialState?.profiles ? { profiles: initialState.profiles } : {}),
    ...(initialState?.reinforcements ? { reinforcements: initialState.reinforcements } : {}),
  }));
}

/**
 * Type of the store returned by createProjectStore
 */
export type ProjectStore = ReturnType<typeof createProjectStore>;

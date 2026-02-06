/**
 * Project Store - Modular Architecture
 *
 * This module provides a slice-based project store architecture.
 * The original projectStore.ts (2788 lines) is decomposed into:
 * - types.ts - Type definitions
 * - initialState.ts - Default state
 * - slices/ - Individual domain slices
 *
 * Usage:
 *   // For new code, import from slices
 *   import { createNodesSlice } from './project/slices';
 *
 *   // The main useProjectStore is still in projectStore.ts (legacy facade)
 */

// Types
export * from './types';

// Initial state
export { initialState } from './initialState';

// Slices
export * from './slices';

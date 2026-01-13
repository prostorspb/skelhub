/**
 * WASM Engine wrapper
 * Provides lazy initialization and exports for skelengine WASM functions
 */

import init, {
  compute_mc_fabrication,
  validate_edit,
  validate_fabrication,
  validate_analysis,
  fabrication_cutlist_1d
} from '@skelcad/wasm-engine';

let initialized = false;
let initPromise: Promise<void> | null = null;

/**
 * Initialize the WASM module (lazy, singleton)
 */
export async function initEngine(): Promise<void> {
  if (initialized) return;

  if (initPromise) {
    await initPromise;
    return;
  }

  initPromise = (async () => {
    await init();
    initialized = true;
  })();

  await initPromise;
}

/**
 * Check if engine is initialized
 */
export function isEngineReady(): boolean {
  return initialized;
}

// Re-export WASM functions
export {
  compute_mc_fabrication,
  validate_edit,
  validate_fabrication,
  validate_analysis,
  fabrication_cutlist_1d
};

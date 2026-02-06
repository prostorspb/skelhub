/**
 * Feature Flags for Gradual Refactoring Rollout
 *
 * Usage:
 *   import { getFlag, FEATURE_FLAGS } from '@/config/featureFlags';
 *   if (getFlag('USE_ENGINE_NODE_MESH')) { ... }
 *
 * Override via environment:
 *   VITE_FF_USE_ENGINE_NODE_MESH=true pnpm dev
 *
 * See docs/REFACTOR_ROLLBACK.md for rollout strategy.
 */

export const FEATURE_FLAGS = {
  // =============================================
  // EP05: Project Store Slices
  // =============================================

  /** Use new slice-based project store architecture */
  USE_SLICED_PROJECT_STORE: false,

  // =============================================
  // EP06: UI Store Slices
  // =============================================

  /** Use new slice-based UI store architecture */
  USE_SLICED_UI_STORE: false,

  // =============================================
  // EP09: Engine Adoption
  // =============================================

  /** Wrap app in EngineProvider with external stores */
  USE_ENGINE_PROVIDER: false,

  /** Use NodeMesh from @nodeprint/engine instead of local */
  USE_ENGINE_NODE_MESH: false,

  /** Use EdgeMesh from @nodeprint/engine instead of local */
  USE_ENGINE_EDGE_MESH: false,

  /** Use ReinforcementTool from @nodeprint/engine */
  USE_ENGINE_REINFORCEMENT_TOOL: false,

  /** Use full Viewport from @nodeprint/engine */
  USE_ENGINE_VIEWPORT: false,

  // =============================================
  // EP08: Admin Materials Split
  // =============================================

  /** Use new feature-module based MaterialsTab */
  USE_NEW_MATERIALS_TAB: false,

  // =============================================
  // Debug / Development
  // =============================================

  /** Enable verbose logging for refactoring debugging */
  REFACTOR_DEBUG_LOGGING: false,
} as const;

export type FeatureFlag = keyof typeof FEATURE_FLAGS;

/**
 * Get feature flag value with environment override support.
 *
 * Environment variables take precedence:
 *   VITE_FF_USE_ENGINE_NODE_MESH=true -> true
 *   VITE_FF_USE_ENGINE_NODE_MESH=false -> false
 *   (not set) -> default from FEATURE_FLAGS
 */
export function getFlag(flag: FeatureFlag): boolean {
  const envKey = `VITE_FF_${flag}`;

  // Check environment variable (works in Vite)
  if (typeof import.meta !== 'undefined' && import.meta.env) {
    const envValue = import.meta.env[envKey];
    if (envValue !== undefined) {
      return envValue === 'true' || envValue === '1';
    }
  }

  // Fallback to default
  return FEATURE_FLAGS[flag];
}

/**
 * Set feature flag at runtime (for testing/debugging).
 * Only works in development mode.
 */
export function setFlag(flag: FeatureFlag, value: boolean): void {
  if (import.meta.env?.DEV) {
    (FEATURE_FLAGS as Record<string, boolean>)[flag] = value;
    console.warn(`[FeatureFlags] ${flag} set to ${value} at runtime`);
  }
}

/**
 * Get all current flag values (for debugging).
 */
export function getAllFlags(): Record<FeatureFlag, boolean> {
  return Object.fromEntries(
    Object.keys(FEATURE_FLAGS).map((key) => [
      key,
      getFlag(key as FeatureFlag),
    ])
  ) as Record<FeatureFlag, boolean>;
}

// Expose to window for debugging in dev mode
if (typeof window !== 'undefined' && import.meta.env?.DEV) {
  (window as unknown as { __FEATURE_FLAGS__: typeof getAllFlags }).__FEATURE_FLAGS__ = getAllFlags;
}

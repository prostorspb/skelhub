/**
 * Axis Snap Utility
 *
 * Detects when cursor is aligned with an axis relative to an origin point.
 * Provides snap position and guide line coordinates for visualization.
 */

import type { Vector3 } from '../types';

export type SnapAxis = 'X' | 'Y' | 'Z' | null;

export interface AxisSnapResult {
  /** Snapped position (or original if no snap) */
  position: Vector3;
  /** Which axis was snapped to (null if none) */
  snappedAxis: SnapAxis;
  /** Start point of guide line (origin) */
  guideStart: Vector3 | null;
  /** End point of guide line (snapped cursor) */
  guideEnd: Vector3 | null;
}

/**
 * Axis snap threshold in units.
 * If cursor is within this distance from an axis, it snaps.
 */
const DEFAULT_THRESHOLD = 8;

/**
 * Detect axis alignment and snap cursor position.
 *
 * @param currentPos - Current cursor position
 * @param originPos - Origin point (usually last placed node)
 * @param threshold - Snap threshold in units (default 8)
 * @returns Snap result with position and guide info
 */
export function detectAxisSnap(
  currentPos: Vector3,
  originPos: Vector3,
  threshold: number = DEFAULT_THRESHOLD
): AxisSnapResult {
  const [cx, cy, cz] = currentPos;
  const [ox, oy, oz] = originPos;

  // Calculate distance from each axis
  const dx = Math.abs(cx - ox); // Distance from X axis (same X as origin)
  const dy = Math.abs(cy - oy); // Distance from Y axis
  const dz = Math.abs(cz - oz); // Distance from Z axis

  // Find minimum distance
  const minDist = Math.min(dx, dy, dz);

  // Check if within threshold
  if (minDist > threshold) {
    return {
      position: currentPos,
      snappedAxis: null,
      guideStart: null,
      guideEnd: null,
    };
  }

  // Determine which axis to snap to
  let snappedAxis: SnapAxis = null;
  let snappedPos: Vector3 = currentPos;

  if (dx === minDist && dx <= threshold) {
    // Snap to X axis (keep X same as origin)
    snappedAxis = 'X';
    snappedPos = [ox, cy, cz];
  } else if (dy === minDist && dy <= threshold) {
    // Snap to Y axis (keep Y same as origin)
    snappedAxis = 'Y';
    snappedPos = [cx, oy, cz];
  } else if (dz === minDist && dz <= threshold) {
    // Snap to Z axis (keep Z same as origin)
    snappedAxis = 'Z';
    snappedPos = [cx, cy, oz];
  }

  if (snappedAxis) {
    return {
      position: snappedPos,
      snappedAxis,
      guideStart: originPos,
      guideEnd: snappedPos,
    };
  }

  return {
    position: currentPos,
    snappedAxis: null,
    guideStart: null,
    guideEnd: null,
  };
}

/**
 * Get the axis label for a snap result
 */
export function getAxisLabel(axis: SnapAxis, language: string): string {
  if (!axis) return '';

  const labels: Record<string, Record<string, string>> = {
    X: { en: 'Along X', ru: 'По X' },
    Y: { en: 'Along Y', ru: 'По Y' },
    Z: { en: 'Along Z', ru: 'По Z' },
  };

  return labels[axis][language] || labels[axis].en;
}

/**
 * Get axis color for visualization
 */
export function getAxisColor(axis: SnapAxis): string {
  const colors = {
    X: '#ef4444', // Red
    Y: '#22c55e', // Green
    Z: '#3b82f6', // Blue
  };

  return axis ? colors[axis] : '#94a3b8';
}

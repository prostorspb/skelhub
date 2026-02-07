/**
 * Stock Length Service
 *
 * Service for managing stock lengths and optimizing rod cutting.
 * Supports:
 * - Stock length database per profile/material
 * - Finding nearest stock length
 * - Optimizing cutting plans to minimize waste
 * - Integration with snap system
 */

import type { Vector3, Node, Edge } from '../types';
import { distance } from './constraintService';

// ============================================
// Types
// ============================================

/**
 * Stock length entry
 */
export interface StockLength {
  length: number;      // Length in mm
  profileId?: string;  // Optional: specific to a profile
  materialType?: string; // Optional: wood, metal, plastic, etc.
  available: boolean;  // Whether currently available
  price?: number;      // Optional: price per unit
}

/**
 * Stock length catalog for a specific material/profile type
 */
export interface StockCatalog {
  id: string;
  name: string;
  materialType: string;
  lengths: number[];  // Available lengths in mm
  defaultLength?: number;
}

/**
 * Cutting plan for a single stock piece
 */
export interface CuttingPlan {
  stockLength: number;
  cuts: Array<{
    edgeId: string;
    length: number;
    position: number;  // Start position in stock
  }>;
  waste: number;       // Unused material
  wastePercent: number;
}

/**
 * Overall cutting optimization result
 */
export interface StockCuttingResult {
  plans: CuttingPlan[];
  totalStock: number;      // Total stock pieces needed
  totalLength: number;     // Total stock length used
  totalWaste: number;      // Total waste
  wastePercent: number;    // Overall waste percentage
  edgeAssignments: Record<string, number>;  // edgeId -> planIndex
}

/**
 * Stock length suggestion for an edge
 */
export interface StockSuggestion {
  edgeId: string;
  currentLength: number;
  suggestedStock: number;
  difference: number;      // suggestedStock - currentLength
  percentDiff: number;     // percentage difference
  action: 'extend' | 'shorten' | 'exact';
}

// ============================================
// Default Stock Catalogs
// ============================================

/**
 * Common stock lengths for different materials
 */
export const DEFAULT_STOCK_CATALOGS: StockCatalog[] = [
  {
    id: 'wood-dowels',
    name: 'Wood Dowels',
    materialType: 'wood',
    lengths: [150, 200, 250, 300, 400, 500, 600, 800, 1000, 1200],
    defaultLength: 300,
  },
  {
    id: 'metal-tubes',
    name: 'Metal Tubes',
    materialType: 'metal',
    lengths: [500, 1000, 1500, 2000, 3000, 6000],
    defaultLength: 1000,
  },
  {
    id: 'carbon-rods',
    name: 'Carbon Fiber Rods',
    materialType: 'carbon',
    lengths: [200, 300, 500, 1000],
    defaultLength: 500,
  },
  {
    id: 'pvc-pipes',
    name: 'PVC Pipes',
    materialType: 'plastic',
    lengths: [500, 1000, 2000, 3000],
    defaultLength: 1000,
  },
  {
    id: 'bamboo-sticks',
    name: 'Bamboo Sticks',
    materialType: 'bamboo',
    lengths: [150, 200, 250, 300, 400],
    defaultLength: 300,
  },
  {
    id: 'generic',
    name: 'Generic',
    materialType: 'generic',
    lengths: [100, 150, 200, 250, 300, 400, 500, 600, 800, 1000],
    defaultLength: 300,
  },
];

// ============================================
// Stock Length Functions
// ============================================

/**
 * Get stock catalog by material type
 */
export function getStockCatalog(materialType: string): StockCatalog {
  const catalog = DEFAULT_STOCK_CATALOGS.find(c => c.materialType === materialType);
  return catalog || DEFAULT_STOCK_CATALOGS.find(c => c.id === 'generic')!;
}

/**
 * Get available stock lengths for a profile
 */
export function getStockLengthsForProfile(profile: { materialType?: string }): number[] {
  // Check if profile has materialType, otherwise use generic
  const materialType = profile.materialType || 'generic';
  const catalog = getStockCatalog(materialType);
  return catalog.lengths;
}

/**
 * Find nearest stock length
 */
export function findNearestStockLength(
  targetLength: number,
  stockLengths: number[],
  preferLonger: boolean = true
): number {
  if (stockLengths.length === 0) return targetLength;

  // Sort lengths
  const sorted = [...stockLengths].sort((a, b) => a - b);

  // Find exact match
  const exact = sorted.find(l => Math.abs(l - targetLength) < 0.001);
  if (exact !== undefined) return exact;

  if (preferLonger) {
    // Find smallest length >= target
    const longer = sorted.find(l => l >= targetLength);
    if (longer !== undefined) return longer;
    // If no longer, return the longest available
    return sorted[sorted.length - 1];
  } else {
    // Find closest
    let closest = sorted[0];
    let minDiff = Math.abs(sorted[0] - targetLength);

    for (const length of sorted) {
      const diff = Math.abs(length - targetLength);
      if (diff < minDiff) {
        minDiff = diff;
        closest = length;
      }
    }

    return closest;
  }
}

/**
 * Find stock length that requires minimum adjustment
 */
export function findMinAdjustmentStock(
  targetLength: number,
  stockLengths: number[],
  maxExtendPercent: number = 10,
  maxShortenPercent: number = 5
): StockSuggestion | null {
  if (stockLengths.length === 0) return null;

  const maxExtend = targetLength * (1 + maxExtendPercent / 100);
  const minShorten = targetLength * (1 - maxShortenPercent / 100);

  let best: { length: number; diff: number; action: 'extend' | 'shorten' | 'exact' } | null = null;

  for (const stockLength of stockLengths) {
    const diff = stockLength - targetLength;

    // Check if within acceptable range
    if (stockLength >= minShorten && stockLength <= maxExtend) {
      let action: 'extend' | 'shorten' | 'exact';
      if (Math.abs(diff) < 0.001) {
        action = 'exact';
      } else if (diff > 0) {
        action = 'extend';
      } else {
        action = 'shorten';
      }

      const absDiff = Math.abs(diff);
      if (!best || absDiff < best.diff) {
        best = { length: stockLength, diff: absDiff, action };
      }
    }
  }

  if (!best) return null;

  return {
    edgeId: '',
    currentLength: targetLength,
    suggestedStock: best.length,
    difference: best.length - targetLength,
    percentDiff: ((best.length - targetLength) / targetLength) * 100,
    action: best.action,
  };
}

/**
 * Get stock suggestions for all edges
 */
export function getStockSuggestions(
  edges: Record<string, Edge>,
  nodes: Record<string, Node>,
  stockLengths: number[],
  maxExtendPercent: number = 10,
  maxShortenPercent: number = 5
): StockSuggestion[] {
  const suggestions: StockSuggestion[] = [];

  for (const edge of Object.values(edges)) {
    const fromNode = nodes[edge.fromNode];
    const toNode = nodes[edge.toNode];
    if (!fromNode || !toNode) continue;

    const edgeLength = distance(fromNode.position, toNode.position);
    const suggestion = findMinAdjustmentStock(
      edgeLength,
      stockLengths,
      maxExtendPercent,
      maxShortenPercent
    );

    if (suggestion) {
      suggestions.push({
        ...suggestion,
        edgeId: edge.id,
      });
    }
  }

  return suggestions;
}

// ============================================
// Cutting Optimization (First Fit Decreasing)
// ============================================

/**
 * Optimize cutting plan using First Fit Decreasing algorithm
 * This is a bin-packing approximation algorithm
 */
export function optimizeCutting(
  edges: Record<string, Edge>,
  nodes: Record<string, Node>,
  stockLength: number,
  sawKerfWidth: number = 2  // Width of saw cut in mm
): StockCuttingResult {
  // Collect edge lengths
  const edgeLengths: Array<{ edgeId: string; length: number }> = [];

  for (const edge of Object.values(edges)) {
    const fromNode = nodes[edge.fromNode];
    const toNode = nodes[edge.toNode];
    if (!fromNode || !toNode) continue;

    const length = distance(fromNode.position, toNode.position);
    edgeLengths.push({ edgeId: edge.id, length });
  }

  // Sort by length descending (First Fit Decreasing)
  edgeLengths.sort((a, b) => b.length - a.length);

  // Bin packing
  const plans: CuttingPlan[] = [];
  const edgeAssignments: Record<string, number> = {};

  for (const { edgeId, length } of edgeLengths) {
    // Try to fit in existing bin
    let placed = false;

    for (let i = 0; i < plans.length; i++) {
      const plan = plans[i];
      const usedLength = plan.cuts.reduce((sum, cut) => sum + cut.length + sawKerfWidth, 0);
      const remaining = stockLength - usedLength;

      if (remaining >= length) {
        // Fits in this bin
        plan.cuts.push({
          edgeId,
          length,
          position: usedLength,
        });
        edgeAssignments[edgeId] = i;
        placed = true;
        break;
      }
    }

    if (!placed) {
      // Need new bin
      const newPlan: CuttingPlan = {
        stockLength,
        cuts: [{
          edgeId,
          length,
          position: 0,
        }],
        waste: 0,
        wastePercent: 0,
      };
      plans.push(newPlan);
      edgeAssignments[edgeId] = plans.length - 1;
    }
  }

  // Calculate waste for each plan
  let totalWaste = 0;
  for (const plan of plans) {
    const usedLength = plan.cuts.reduce((sum, cut) => sum + cut.length + sawKerfWidth, 0) - sawKerfWidth;
    plan.waste = stockLength - usedLength;
    plan.wastePercent = (plan.waste / stockLength) * 100;
    totalWaste += plan.waste;
  }

  const totalLength = plans.length * stockLength;

  return {
    plans,
    totalStock: plans.length,
    totalLength,
    totalWaste,
    wastePercent: (totalWaste / totalLength) * 100,
    edgeAssignments,
  };
}

/**
 * Optimize cutting with multiple stock length options
 * Tries each stock length and returns the best result
 */
export function optimizeCuttingMultiStock(
  edges: Record<string, Edge>,
  nodes: Record<string, Node>,
  stockLengths: number[],
  sawKerfWidth: number = 2
): StockCuttingResult {
  if (stockLengths.length === 0) {
    throw new Error('At least one stock length required');
  }

  let bestResult: StockCuttingResult | null = null;

  for (const stockLength of stockLengths) {
    const result = optimizeCutting(edges, nodes, stockLength, sawKerfWidth);

    // Compare by waste percentage
    if (!bestResult || result.wastePercent < bestResult.wastePercent) {
      bestResult = result;
    }
  }

  return bestResult!;
}

// ============================================
// Stock Length Adjustment
// ============================================

/**
 * Calculate adjusted node position to match stock length
 */
export function adjustEdgeToStockLength(
  fromPos: Vector3,
  toPos: Vector3,
  targetLength: number
): Vector3 {
  const dx = toPos[0] - fromPos[0];
  const dy = toPos[1] - fromPos[1];
  const dz = toPos[2] - fromPos[2];
  const currentLength = Math.sqrt(dx * dx + dy * dy + dz * dz);

  if (currentLength < 0.0001) {
    // Zero-length edge - extend along X
    return [fromPos[0] + targetLength, fromPos[1], fromPos[2]];
  }

  const scale = targetLength / currentLength;

  return [
    fromPos[0] + dx * scale,
    fromPos[1] + dy * scale,
    fromPos[2] + dz * scale,
  ];
}

/**
 * Get edge length
 */
export function getEdgeLength(
  edge: Edge,
  nodes: Record<string, Node>
): number {
  const fromNode = nodes[edge.fromNode];
  const toNode = nodes[edge.toNode];
  if (!fromNode || !toNode) return 0;

  return distance(fromNode.position, toNode.position);
}

/**
 * Check if edge length matches a stock length
 */
export function isStockLength(
  edge: Edge,
  nodes: Record<string, Node>,
  stockLengths: number[],
  tolerance: number = 0.1  // mm
): boolean {
  const length = getEdgeLength(edge, nodes);

  return stockLengths.some(
    stockLength => Math.abs(stockLength - length) <= tolerance
  );
}

/**
 * Get edges that don't match stock lengths
 */
export function getNonStockEdges(
  edges: Record<string, Edge>,
  nodes: Record<string, Node>,
  stockLengths: number[],
  tolerance: number = 0.1
): Edge[] {
  return Object.values(edges).filter(
    edge => !isStockLength(edge, nodes, stockLengths, tolerance)
  );
}

// ============================================
// Formatting
// ============================================

/**
 * Format stock length for display
 */
export function formatStockLength(length: number): string {
  if (length >= 1000) {
    return `${(length / 1000).toFixed(1)}m`;
  }
  return `${length}mm`;
}

/**
 * Format waste percentage
 */
export function formatWaste(waste: number, total: number): string {
  const percent = (waste / total) * 100;
  return `${waste.toFixed(1)}mm (${percent.toFixed(1)}%)`;
}

/**
 * Format cutting plan as text
 */
export function formatCuttingPlan(plan: CuttingPlan, index: number): string {
  const lines: string[] = [];
  lines.push(`Stock #${index + 1}: ${formatStockLength(plan.stockLength)}`);

  for (const cut of plan.cuts) {
    lines.push(`  - Cut: ${cut.length.toFixed(1)}mm @ position ${cut.position.toFixed(1)}mm`);
  }

  lines.push(`  Waste: ${formatWaste(plan.waste, plan.stockLength)}`);

  return lines.join('\n');
}

/**
 * Format full cutting optimization as text
 */
export function formatStockCuttingResult(opt: StockCuttingResult): string {
  const lines: string[] = [];

  lines.push('=== Cutting Optimization ===');
  lines.push(`Total stock pieces: ${opt.totalStock}`);
  lines.push(`Total length: ${formatStockLength(opt.totalLength)}`);
  lines.push(`Total waste: ${formatWaste(opt.totalWaste, opt.totalLength)}`);
  lines.push('');

  for (let i = 0; i < opt.plans.length; i++) {
    lines.push(formatCuttingPlan(opt.plans[i], i));
    lines.push('');
  }

  return lines.join('\n');
}

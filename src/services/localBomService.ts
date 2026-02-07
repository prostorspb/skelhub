/**
 * Local BOM Service (Bill of Materials)
 *
 * Local calculation of rod cut list without SKELCAD Engine.
 * Calculates edge lengths based on node positions and accounts for
 * insertion depth into connectors.
 *
 * This replaces the Engine-based bomService.ts for offline/independent operation.
 */

import type {
  Node,
  Edge,
  RodProfile,
  BOMResponse,
  RodCut,
  BOMSummary,
  CuttingOptimization,
  CutPlan,
  Vector3,
} from '../types';
import type { UnitSystem } from '../utils/units';
import { formatBOMLength } from '../utils/units';

// ============================================
// Types
// ============================================

export interface LocalBOMConfig {
  /** Default insertion depth if not specified in profile (mm) */
  defaultInsertionDepth?: number;
  /** Whether to include cutting optimization */
  includeOptimization?: boolean;
  /** Stock lengths by profile ID for optimization */
  stockLengths?: Record<string, number[]>;
}

// ============================================
// Constants
// ============================================

const DEFAULT_INSERTION_DEPTH = 15; // mm

// ============================================
// Main Function
// ============================================

/**
 * Generate Bill of Materials locally from project data.
 *
 * Calculates rod cut lengths as:
 *   cutLength = edgeLength - (insertionDepth × 2)
 *
 * Where insertionDepth accounts for how deep the rod goes into connectors
 * at each end.
 */
export function generateBOMLocal(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  profiles: Record<string, RodProfile>,
  config?: LocalBOMConfig
): BOMResponse {
  const {
    defaultInsertionDepth = DEFAULT_INSERTION_DEPTH,
    includeOptimization = false,
    stockLengths,
  } = config || {};

  const rodCuts: RodCut[] = [];

  // Calculate cut length for each edge
  for (const edge of Object.values(edges)) {
    const fromNode = nodes[edge.fromNode];
    const toNode = nodes[edge.toNode];

    if (!fromNode || !toNode) {
      console.warn(`[LocalBOM] Edge ${edge.id} has missing node(s)`);
      continue;
    }

    const profile = profiles[edge.profileId];
    if (!profile) {
      console.warn(`[LocalBOM] Edge ${edge.id} has unknown profile: ${edge.profileId}`);
      continue;
    }

    // Calculate raw edge length (distance between nodes)
    const rawLength = distance(fromNode.position, toNode.position);

    // Get insertion depth from profile or use default
    const insertionDepth = getInsertionDepth(profile, defaultInsertionDepth);

    // Cut length = raw length - (insertion at both ends)
    // Ensure minimum cut length of 0
    const cutLength = Math.max(0, rawLength - insertionDepth * 2);

    rodCuts.push({
      edgeId: edge.id,
      profileId: profile.id,
      profileName: profile.name,
      cutLength: Math.round(cutLength * 10) / 10, // Round to 0.1mm
      rawLength: Math.round(rawLength * 10) / 10,
      quantity: 1,
    });
  }

  // Group identical cuts (same profile and length)
  const groupedCuts = groupIdenticalCuts(rodCuts);

  // Calculate summary
  const summary = calculateSummary(groupedCuts);

  // Calculate optimization if requested
  let optimization: CuttingOptimization | undefined;
  if (includeOptimization && stockLengths) {
    optimization = calculateOptimization(groupedCuts, stockLengths);
  }

  return {
    rodCuts: groupedCuts,
    summary,
    optimization,
  };
}

// ============================================
// Helpers
// ============================================

/**
 * Calculate distance between two 3D points.
 */
function distance(a: Vector3, b: Vector3): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Get insertion depth from profile.
 */
function getInsertionDepth(profile: RodProfile, defaultDepth: number): number {
  // Priority: portDefaults > printability > default_insertion_depth > calculated
  if (profile.portDefaults?.insertionDepth) {
    return profile.portDefaults.insertionDepth;
  }
  if (profile.printability?.insertionDepthMm) {
    return profile.printability.insertionDepthMm;
  }
  if (profile.default_insertion_depth) {
    return profile.default_insertion_depth;
  }
  // Auto-calculate: 1.5× diameter or default
  return Math.max(profile.outer_diameter * 1.5, defaultDepth);
}

/**
 * Group cuts with same profile and length.
 */
function groupIdenticalCuts(cuts: RodCut[]): RodCut[] {
  const grouped = new Map<string, RodCut>();

  for (const cut of cuts) {
    // Key by profile + rounded length (to 0.1mm precision)
    const key = `${cut.profileId}:${cut.cutLength.toFixed(1)}`;

    const existing = grouped.get(key);
    if (existing) {
      // Merge - keep first edgeId, increment quantity
      existing.quantity += cut.quantity;
    } else {
      grouped.set(key, { ...cut });
    }
  }

  // Sort by profile name, then by length
  return Array.from(grouped.values()).sort((a, b) => {
    const nameCompare = a.profileName.localeCompare(b.profileName);
    if (nameCompare !== 0) return nameCompare;
    return a.cutLength - b.cutLength;
  });
}

/**
 * Calculate BOM summary.
 */
function calculateSummary(cuts: RodCut[]): BOMSummary {
  const byProfile: Record<string, { count: number; totalLength: number }> = {};
  let totalCuts = 0;

  for (const cut of cuts) {
    if (!byProfile[cut.profileName]) {
      byProfile[cut.profileName] = { count: 0, totalLength: 0 };
    }
    byProfile[cut.profileName].count += cut.quantity;
    byProfile[cut.profileName].totalLength += cut.cutLength * cut.quantity;
    totalCuts += cut.quantity;
  }

  return { totalCuts, byProfile };
}

/**
 * Calculate cutting optimization using First Fit Decreasing (FFD) algorithm.
 */
function calculateOptimization(
  cuts: RodCut[],
  stockLengths: Record<string, number[]>
): CuttingOptimization {
  const cutPlans: CutPlan[] = [];
  let totalStockUsed = 0;
  let totalWaste = 0;

  // Group cuts by profile
  const cutsByProfile = new Map<string, RodCut[]>();
  for (const cut of cuts) {
    if (!cutsByProfile.has(cut.profileId)) {
      cutsByProfile.set(cut.profileId, []);
    }
    cutsByProfile.get(cut.profileId)!.push(cut);
  }

  // Optimize each profile separately
  for (const [profileId, profileCuts] of cutsByProfile) {
    const availableStocks = stockLengths[profileId] || [1000]; // Default 1m stock

    // Expand cuts by quantity and sort descending (FFD)
    const expandedCuts: number[] = [];
    for (const cut of profileCuts) {
      for (let i = 0; i < cut.quantity; i++) {
        expandedCuts.push(cut.cutLength);
      }
    }
    expandedCuts.sort((a, b) => b - a);

    // Find best stock length for this profile
    const bestStock = Math.max(...availableStocks);

    // FFD bin packing
    const bins: { cuts: number[]; remaining: number }[] = [];

    for (const cutLength of expandedCuts) {
      // Find first bin that fits
      let placed = false;
      for (const bin of bins) {
        if (bin.remaining >= cutLength) {
          bin.cuts.push(cutLength);
          bin.remaining -= cutLength;
          placed = true;
          break;
        }
      }

      // If no bin fits, create new one
      if (!placed) {
        bins.push({
          cuts: [cutLength],
          remaining: bestStock - cutLength,
        });
      }
    }

    // Convert bins to cut plans
    for (const bin of bins) {
      const waste = bin.remaining;
      cutPlans.push({
        stockLength: bestStock,
        cuts: bin.cuts,
        waste,
      });
      totalStockUsed += bestStock;
      totalWaste += waste;
    }
  }

  return {
    stockUsed: totalStockUsed,
    waste: totalWaste,
    cuts: cutPlans,
  };
}

// ============================================
// CSV/Text Formatting (re-export from bomService)
// ============================================

/**
 * Format BOM as CSV string.
 *
 * @param bom - The BOM response object
 * @param unitSystem - Unit system for display (metric or imperial)
 */
export function formatBOMAsCSV(bom: BOMResponse, unitSystem: UnitSystem = 'metric'): string {
  const lines: string[] = [];

  // Header - for imperial, show both units
  const lengthHeader = unitSystem === 'imperial' ? 'Cut Length' : 'Cut Length (mm)';
  const rawHeader = unitSystem === 'imperial' ? 'Raw Length' : 'Raw Length (mm)';
  const totalHeader = unitSystem === 'imperial' ? 'Total' : 'Total (mm)';
  lines.push(`Profile,Quantity,${lengthHeader},${rawHeader},${totalHeader}`);

  // Group cuts by profile for cleaner output
  const grouped = groupByProfile(bom.rodCuts);

  for (const [profileName, cuts] of grouped) {
    // Group identical lengths
    const lengthCounts = new Map<number, { qty: number; raw: number }>();
    for (const cut of cuts) {
      const key = Math.round(cut.cutLength * 10) / 10;
      const existing = lengthCounts.get(key);
      if (existing) {
        existing.qty += cut.quantity;
      } else {
        lengthCounts.set(key, { qty: cut.quantity, raw: cut.rawLength });
      }
    }

    // Sort by length
    const sortedLengths = Array.from(lengthCounts.entries()).sort(
      (a, b) => a[0] - b[0]
    );

    for (const [length, data] of sortedLengths) {
      const totalLength = length * data.qty;
      // Format with unit system
      const cutLengthStr = formatBOMLength(length, unitSystem);
      const rawLengthStr = formatBOMLength(data.raw, unitSystem);
      const totalStr = formatBOMLength(totalLength, unitSystem);
      lines.push(`${profileName},${data.qty},${cutLengthStr},${rawLengthStr},${totalStr}`);
    }
  }

  // Summary
  lines.push('');
  lines.push('Summary');
  lines.push(`Total cuts,${bom.summary.totalCuts}`);

  for (const [profile, data] of Object.entries(bom.summary.byProfile)) {
    const totalLengthStr = formatBOMLength(data.totalLength, unitSystem);
    lines.push(`${profile},${data.count} cuts,${totalLengthStr} total`);
  }

  // Add note for imperial
  if (unitSystem === 'imperial') {
    lines.push('');
    lines.push('Note: STL files are always exported in millimeters');
  }

  return lines.join('\n');
}

/**
 * Format BOM as human-readable text.
 */
export function formatBOMAsText(bom: BOMResponse, language: 'en' | 'ru' = 'en'): string {
  const lines: string[] = [];

  const labels = language === 'ru'
    ? {
        title: 'СПИСОК НАРЕЗКИ СТЕРЖНЕЙ',
        profile: 'Материал',
        qty: 'шт.',
        length: 'мм',
        total: 'Всего',
        summary: 'Итого',
        cuts: 'нарезок',
        totalLength: 'общая длина',
      }
    : {
        title: 'ROD CUT LIST',
        profile: 'Material',
        qty: 'pcs',
        length: 'mm',
        total: 'Total',
        summary: 'Summary',
        cuts: 'cuts',
        totalLength: 'total length',
      };

  lines.push('═'.repeat(50));
  lines.push(`  ${labels.title}`);
  lines.push('═'.repeat(50));
  lines.push('');

  const grouped = groupByProfile(bom.rodCuts);

  for (const [profileName, cuts] of grouped) {
    lines.push(`▸ ${profileName}`);
    lines.push('─'.repeat(40));

    const lengthCounts = new Map<number, number>();
    for (const cut of cuts) {
      const key = Math.round(cut.cutLength * 10) / 10;
      lengthCounts.set(key, (lengthCounts.get(key) || 0) + cut.quantity);
    }

    const sortedLengths = Array.from(lengthCounts.entries()).sort(
      (a, b) => a[0] - b[0]
    );

    for (const [length, qty] of sortedLengths) {
      const line = `  ${qty} ${labels.qty} × ${length.toFixed(1)} ${labels.length}`;
      lines.push(line.padEnd(35) + `= ${(length * qty).toFixed(1)} ${labels.length}`);
    }

    lines.push('');
  }

  lines.push('═'.repeat(50));
  lines.push(`  ${labels.summary}`);
  lines.push('─'.repeat(50));

  for (const [profile, data] of Object.entries(bom.summary.byProfile)) {
    lines.push(
      `  ${profile}: ${data.count} ${labels.cuts}, ${data.totalLength.toFixed(1)} ${labels.length} ${labels.totalLength}`
    );
  }

  lines.push('═'.repeat(50));

  return lines.join('\n');
}

/**
 * Format cutting optimization as text.
 */
export function formatOptimizationReport(
  bom: BOMResponse,
  language: 'en' | 'ru' = 'en'
): string | null {
  if (!bom.optimization) {
    return null;
  }

  const opt = bom.optimization;
  const lines: string[] = [];

  const labels = language === 'ru'
    ? {
        title: 'ОПТИМИЗАЦИЯ РАСКРОЯ',
        stock: 'Исходник',
        waste: 'Отход',
        total: 'Всего использовано',
        totalWaste: 'Общий отход',
        efficiency: 'Эффективность',
      }
    : {
        title: 'CUTTING OPTIMIZATION',
        stock: 'Stock',
        waste: 'Waste',
        total: 'Total stock used',
        totalWaste: 'Total waste',
        efficiency: 'Efficiency',
      };

  lines.push('');
  lines.push('═'.repeat(50));
  lines.push(`  ${labels.title}`);
  lines.push('═'.repeat(50));
  lines.push('');

  opt.cuts.forEach((plan, index) => {
    lines.push(`${labels.stock} #${index + 1}: ${plan.stockLength} mm`);
    lines.push(`  Cuts: ${plan.cuts.map((c) => c.toFixed(1)).join(' + ')} mm`);
    lines.push(`  ${labels.waste}: ${plan.waste.toFixed(1)} mm`);
    lines.push('');
  });

  lines.push('─'.repeat(50));
  lines.push(`${labels.total}: ${opt.stockUsed.toFixed(1)} mm`);
  lines.push(`${labels.totalWaste}: ${opt.waste.toFixed(1)} mm`);

  const efficiency = ((opt.stockUsed - opt.waste) / opt.stockUsed) * 100;
  lines.push(`${labels.efficiency}: ${efficiency.toFixed(1)}%`);

  return lines.join('\n');
}

// ============================================
// Download Helpers
// ============================================

/**
 * Download BOM as CSV file.
 *
 * @param bom - The BOM response object
 * @param filename - Optional filename for the download
 * @param unitSystem - Unit system for display (metric or imperial)
 */
export function downloadBOMAsCSV(
  bom: BOMResponse,
  filename?: string,
  unitSystem: UnitSystem = 'metric'
): void {
  const csv = formatBOMAsCSV(bom, unitSystem);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || `cut_list_${new Date().getTime()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Download BOM as text file.
 */
export function downloadBOMAsText(
  bom: BOMResponse,
  language: 'en' | 'ru' = 'en',
  filename?: string
): void {
  let content = formatBOMAsText(bom, language);

  const optimization = formatOptimizationReport(bom, language);
  if (optimization) {
    content += '\n' + optimization;
  }

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || `cut_list_${new Date().getTime()}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ============================================
// Validation
// ============================================

export interface BOMWarning {
  type: 'long_rod' | 'zero_length' | 'negative_length' | 'missing_profile';
  edgeId: string;
  message: string;
}

/**
 * Validate BOM for common issues.
 */
export function validateBOM(
  bom: BOMResponse,
  maxLengths?: Record<string, number>
): BOMWarning[] {
  const warnings: BOMWarning[] = [];

  for (const cut of bom.rodCuts) {
    // Check max stock length
    if (maxLengths) {
      const maxLength = maxLengths[cut.profileId];
      if (maxLength && cut.cutLength > maxLength) {
        warnings.push({
          type: 'long_rod',
          edgeId: cut.edgeId,
          message: `Cut length ${cut.cutLength.toFixed(1)}mm exceeds max stock length ${maxLength}mm for ${cut.profileName}`,
        });
      }
    }

    // Check zero/negative length
    if (cut.cutLength <= 0) {
      warnings.push({
        type: 'zero_length',
        edgeId: cut.edgeId,
        message: `Zero or negative cut length for ${cut.profileName}`,
      });
    }
  }

  return warnings;
}

// ============================================
// Internal Helpers
// ============================================

function groupByProfile(cuts: RodCut[]): Map<string, RodCut[]> {
  const grouped = new Map<string, RodCut[]>();

  for (const cut of cuts) {
    const existing = grouped.get(cut.profileName) || [];
    existing.push(cut);
    grouped.set(cut.profileName, existing);
  }

  return grouped;
}

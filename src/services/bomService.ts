/**
 * BOM Service (Bill of Materials)
 *
 * Handles rod cut list generation using SKELCAD Engine API.
 * Replaces local BOM calculation (nodeprint1/exportService.ts:generateBOM).
 *
 * OLD (nodeprint1):
 *   Manual calculation: length = distance - (insertionDepth * 2)
 *   No optimization, no connector geometry consideration
 *
 * NEW (Engine):
 *   Engine calculates exact lengths based on actual connector geometry
 *   Optional cutting optimization to minimize waste
 */

import { getSkelcadClient } from './skelcadClient';
import type { BOMResponse, RodCut } from '../types';

// ============================================
// BOM Generation
// ============================================

/**
 * Generate Bill of Materials for a project.
 *
 * Returns rod cut lengths, grouped by profile.
 */
export async function generateBOM(
  snapshotId: string,
  options?: {
    includeOptimization?: boolean;
    stockLengths?: Record<string, number[]>;
  }
): Promise<BOMResponse> {
  const client = getSkelcadClient();

  return client.generateBOM({
    snapshotId,
    options: {
      includeOptimization: options?.includeOptimization,
      stockLengths: options?.stockLengths,
    },
  });
}

// ============================================
// CSV Export
// ============================================

/**
 * Format BOM as CSV string.
 *
 * Compatible with Excel, Google Sheets, etc.
 */
export function formatBOMAsCSV(bom: BOMResponse): string {
  const lines: string[] = [];

  // Header
  lines.push('Profile,Quantity,Cut Length (mm),Raw Length (mm),Total (mm)');

  // Group cuts by profile for cleaner output
  const grouped = groupByProfile(bom.rodCuts);

  for (const [profileName, cuts] of grouped) {
    // Group identical lengths
    const lengthCounts = new Map<number, number>();
    for (const cut of cuts) {
      const key = Math.round(cut.cutLength * 10) / 10; // Round to 0.1mm
      lengthCounts.set(key, (lengthCounts.get(key) || 0) + cut.quantity);
    }

    // Sort by length
    const sortedLengths = Array.from(lengthCounts.entries()).sort(
      (a, b) => a[0] - b[0]
    );

    for (const [length, qty] of sortedLengths) {
      const total = (length * qty).toFixed(1);
      lines.push(`${profileName},${qty},${length.toFixed(1)},,${total}`);
    }
  }

  // Summary
  lines.push('');
  lines.push('Summary');
  lines.push(`Total cuts,${bom.summary.totalCuts}`);

  for (const [profile, data] of Object.entries(bom.summary.byProfile)) {
    lines.push(
      `${profile},${data.count} cuts,${data.totalLength.toFixed(1)} mm total`
    );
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

// ============================================
// Cutting Optimization Report
// ============================================

/**
 * Format cutting optimization as text.
 *
 * Shows how to cut stock material with minimal waste.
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
// BOM Validation
// ============================================

export interface BOMWarning {
  type: 'long_rod' | 'zero_length' | 'missing_profile';
  edgeId: string;
  message: string;
}

/**
 * Validate BOM for common issues.
 */
export function validateBOM(
  bom: BOMResponse,
  maxLengths: Record<string, number>
): BOMWarning[] {
  const warnings: BOMWarning[] = [];

  for (const cut of bom.rodCuts) {
    const maxLength = maxLengths[cut.profileId];

    if (maxLength && cut.cutLength > maxLength) {
      warnings.push({
        type: 'long_rod',
        edgeId: cut.edgeId,
        message: `Cut length ${cut.cutLength.toFixed(1)}mm exceeds max stock length ${maxLength}mm for ${cut.profileName}`,
      });
    }

    if (cut.cutLength <= 0) {
      warnings.push({
        type: 'zero_length',
        edgeId: cut.edgeId,
        message: `Zero or negative cut length for edge ${cut.edgeId}`,
      });
    }
  }

  return warnings;
}

// ============================================
// Download Helpers
// ============================================

/**
 * Download BOM as CSV file.
 */
export function downloadBOMAsCSV(bom: BOMResponse, filename?: string): void {
  const csv = formatBOMAsCSV(bom);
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
 * Download BOM as text file (human-readable).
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
// Helpers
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

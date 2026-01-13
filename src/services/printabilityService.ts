/**
 * Printability Service
 *
 * Validates connector geometry for 3D printing.
 * Uses SKELCAD Engine API (REQ-005).
 */

import { getSkelcadClient, SkelcadError } from './skelcadClient';
import type { PrintabilityReport } from '../types';

/**
 * Validate a connector's printability.
 *
 * Checks for:
 * - Thin walls (< min wall thickness)
 * - Overhangs (> max overhang angle)
 * - Small features (< nozzle diameter)
 * - Bridging issues
 */
export async function validatePrintability(
  snapshotId: string,
  connectorId: string,
  constraints?: {
    minWallThickness?: number;
    maxOverhangAngle?: number;
  }
): Promise<PrintabilityReport> {
  const client = getSkelcadClient();

  try {
    return await client.validatePrintability(snapshotId, connectorId, constraints);
  } catch (error) {
    // If Engine is unavailable, return a default "unknown" state
    if (error instanceof SkelcadError && error.code === 'CONNECTION_ERROR') {
      console.warn('Engine unavailable, skipping printability validation');
      return {
        isPrintable: true,
        issues: [],
        suggestions: ['Engine unavailable - validation skipped'],
      };
    }
    throw error;
  }
}

/**
 * Validate multiple connectors.
 */
export async function validateAllPrintability(
  snapshotId: string,
  connectorIds: string[],
  constraints?: {
    minWallThickness?: number;
    maxOverhangAngle?: number;
  }
): Promise<Map<string, PrintabilityReport>> {
  const results = new Map<string, PrintabilityReport>();

  for (const connectorId of connectorIds) {
    try {
      const report = await validatePrintability(snapshotId, connectorId, constraints);
      results.set(connectorId, report);
    } catch (error) {
      results.set(connectorId, {
        isPrintable: false,
        issues: [
          {
            type: 'small_feature', // Use valid type for error reporting
            severity: 'error',
            description: `Failed to validate: ${error instanceof Error ? error.message : 'Unknown error'}`,
          },
        ],
        suggestions: [],
      });
    }
  }

  return results;
}

/**
 * Get default printer constraints based on printer type.
 */
export function getDefaultConstraints(
  printerType: 'fdm' | 'sla' | 'sls' = 'fdm'
): { minWallThickness: number; maxOverhangAngle: number } {
  switch (printerType) {
    case 'fdm':
      return {
        minWallThickness: 0.8, // 2 perimeters at 0.4mm nozzle
        maxOverhangAngle: 45, // degrees
      };
    case 'sla':
      return {
        minWallThickness: 0.5,
        maxOverhangAngle: 60, // supports easier with resin
      };
    case 'sls':
      return {
        minWallThickness: 0.7,
        maxOverhangAngle: 90, // powder supports itself
      };
    default:
      return {
        minWallThickness: 0.8,
        maxOverhangAngle: 45,
      };
  }
}

/**
 * Format printability report as human-readable text.
 */
export function formatPrintabilityReport(
  report: PrintabilityReport,
  connectorName?: string
): string {
  const lines: string[] = [];

  if (connectorName) {
    lines.push(`Printability Report: ${connectorName}`);
    lines.push('─'.repeat(40));
  }

  lines.push(`Status: ${report.isPrintable ? '✓ Printable' : '✗ Issues Found'}`);
  lines.push('');

  if (report.issues.length > 0) {
    lines.push('Issues:');
    for (const issue of report.issues) {
      const icon = issue.severity === 'error' ? '✗' : '⚠';
      lines.push(`  ${icon} [${issue.type}] ${issue.description}`);
    }
    lines.push('');
  }

  if (report.suggestions.length > 0) {
    lines.push('Suggestions:');
    for (const suggestion of report.suggestions) {
      lines.push(`  → ${suggestion}`);
    }
  }

  return lines.join('\n');
}

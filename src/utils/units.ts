/**
 * Unit System Utilities
 *
 * Storage in mm, Display by preference.
 * - Internal storage always in millimeters
 * - UI displays per user preference (metric/imperial)
 * - Imperial uses fractional inches (1/4", 3/8")
 */

export type UnitSystem = 'metric' | 'imperial';

// ============================================
// Constants
// ============================================

const MM_PER_INCH = 25.4;

// Common fractional inch denominators (32nds precision)
const FRACTION_DENOMINATORS = [1, 2, 4, 8, 16, 32];

// Standard imperial sizes (for profile matching)
export const STANDARD_IMPERIAL_FRACTIONS = [
  { fraction: '1/8', decimal: 0.125 },
  { fraction: '3/16', decimal: 0.1875 },
  { fraction: '1/4', decimal: 0.25 },
  { fraction: '5/16', decimal: 0.3125 },
  { fraction: '3/8', decimal: 0.375 },
  { fraction: '7/16', decimal: 0.4375 },
  { fraction: '1/2', decimal: 0.5 },
  { fraction: '9/16', decimal: 0.5625 },
  { fraction: '5/8', decimal: 0.625 },
  { fraction: '11/16', decimal: 0.6875 },
  { fraction: '3/4', decimal: 0.75 },
  { fraction: '13/16', decimal: 0.8125 },
  { fraction: '7/8', decimal: 0.875 },
  { fraction: '15/16', decimal: 0.9375 },
  { fraction: '1', decimal: 1.0 },
];

// ============================================
// Conversion Functions
// ============================================

/**
 * Convert millimeters to inches.
 */
export function mmToInches(mm: number): number {
  return mm / MM_PER_INCH;
}

/**
 * Convert inches to millimeters.
 */
export function inchesToMm(inches: number): number {
  return inches * MM_PER_INCH;
}

// ============================================
// Fraction Formatting
// ============================================

/**
 * Greatest common divisor using Euclidean algorithm.
 */
function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b !== 0) {
    const t = b;
    b = a % b;
    a = t;
  }
  return a;
}

/**
 * Convert decimal to fraction with given precision.
 * Returns [numerator, denominator] or null if can't convert cleanly.
 */
function decimalToFraction(decimal: number, maxDenominator = 32): [number, number] | null {
  // Handle whole numbers
  if (Math.abs(decimal - Math.round(decimal)) < 0.001) {
    return [Math.round(decimal), 1];
  }

  // Try each denominator
  for (const denom of FRACTION_DENOMINATORS) {
    if (denom > maxDenominator) break;
    const num = Math.round(decimal * denom);
    if (Math.abs(num / denom - decimal) < 0.01) {
      const g = gcd(num, denom);
      return [num / g, denom / g];
    }
  }

  return null;
}

/**
 * Format inches as fractional string: 0.25 -> "1/4""
 *
 * Examples:
 * - 0.25 -> '1/4"'
 * - 1.375 -> '1-3/8"'
 * - 2.0 -> '2"'
 * - 0.333 -> '0.33"' (if can't express as fraction)
 */
export function formatInchFraction(inches: number): string {
  if (inches === 0) return '0"';

  const wholeInches = Math.floor(inches);
  const fractionalPart = inches - wholeInches;

  // Handle whole inches only
  if (fractionalPart < 0.01) {
    return `${wholeInches}"`;
  }

  // Try to convert fractional part
  const fraction = decimalToFraction(fractionalPart);

  if (fraction) {
    const [num, denom] = fraction;
    if (wholeInches > 0) {
      if (denom === 1) {
        return `${wholeInches + num}"`;
      }
      return `${wholeInches}-${num}/${denom}"`;
    }
    if (denom === 1) {
      return `${num}"`;
    }
    return `${num}/${denom}"`;
  }

  // Fallback to decimal if can't express as fraction
  if (wholeInches > 0) {
    return `${inches.toFixed(2)}"`;
  }
  return `${inches.toFixed(3)}"`;
}

/**
 * Find closest standard imperial fraction to a given decimal inch.
 */
export function findClosestFraction(inches: number): { fraction: string; decimal: number } {
  const wholeInches = Math.floor(inches);
  const fractionalPart = inches - wholeInches;

  if (fractionalPart < 0.05) {
    return { fraction: wholeInches > 0 ? `${wholeInches}` : '0', decimal: wholeInches };
  }

  let closest = STANDARD_IMPERIAL_FRACTIONS[0];
  let minDiff = Math.abs(fractionalPart - closest.decimal);

  for (const frac of STANDARD_IMPERIAL_FRACTIONS) {
    const diff = Math.abs(fractionalPart - frac.decimal);
    if (diff < minDiff) {
      minDiff = diff;
      closest = frac;
    }
  }

  if (wholeInches > 0) {
    if (closest.decimal === 1.0) {
      return { fraction: `${wholeInches + 1}`, decimal: wholeInches + 1 };
    }
    return { fraction: `${wholeInches}-${closest.fraction}`, decimal: wholeInches + closest.decimal };
  }

  return closest;
}

// ============================================
// Universal Formatting Functions
// ============================================

/**
 * Format length for display (edge lengths, cut list).
 *
 * @param mm - Length in millimeters
 * @param unitSystem - Target unit system
 * @param precision - Decimal places for metric (default: 1)
 */
export function formatLength(mm: number, unitSystem: UnitSystem, precision = 1): string {
  if (unitSystem === 'imperial') {
    const inches = mmToInches(mm);
    return formatInchFraction(inches);
  }
  return `${mm.toFixed(precision)} mm`;
}

/**
 * Format diameter for display (profile diameters).
 *
 * @param mm - Diameter in millimeters
 * @param unitSystem - Target unit system
 */
export function formatDiameter(mm: number, unitSystem: UnitSystem): string {
  if (unitSystem === 'imperial') {
    const inches = mmToInches(mm);
    return formatInchFraction(inches);
  }
  return `${mm.toFixed(1)} mm`;
}

/**
 * Format wall thickness for display.
 */
export function formatWallThickness(mm: number, unitSystem: UnitSystem): string {
  if (unitSystem === 'imperial') {
    const inches = mmToInches(mm);
    // Wall thickness usually shown as decimal for precision
    return `${inches.toFixed(3)}"`;
  }
  return `${mm.toFixed(1)} mm`;
}

/**
 * Get unit label for form inputs.
 */
export function getUnitLabel(unitSystem: UnitSystem, _type: 'length' | 'diameter' = 'length'): string {
  if (unitSystem === 'imperial') {
    return 'in';
  }
  return 'mm';
}

/**
 * Get placeholder text for dimension input.
 */
export function getDimensionPlaceholder(unitSystem: UnitSystem): string {
  if (unitSystem === 'imperial') {
    return 'e.g., 1/4 or 0.25';
  }
  return 'e.g., 6';
}

// ============================================
// Input Parsing
// ============================================

/**
 * Parse user input to millimeters.
 *
 * Supports formats:
 * - Metric: "10", "10mm", "10 mm", "10.5"
 * - Imperial fractions: "1/4"", "1/4", "1-3/8"", "1 3/8"
 * - Imperial decimal: "0.25"", "0.25 in", "0.25in"
 *
 * @param input - User input string
 * @param defaultUnit - Unit system to assume if not specified
 * @returns Value in millimeters, or null if parse fails
 */
export function parseLength(input: string, defaultUnit: UnitSystem): number | null {
  if (!input || typeof input !== 'string') return null;

  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return null;

  // Check for explicit unit suffix
  const hasInchSuffix = trimmed.endsWith('"') || trimmed.endsWith('in') || trimmed.endsWith('inch');
  const hasMmSuffix = trimmed.endsWith('mm');

  // Remove suffix for parsing
  let value = trimmed
    .replace(/"$/i, '')
    .replace(/\s*in(ch)?$/i, '')
    .replace(/\s*mm$/i, '')
    .trim();

  // Determine unit system
  let isImperial = hasInchSuffix || (defaultUnit === 'imperial' && !hasMmSuffix);

  // Try parsing as fraction (imperial only makes sense for fractions)
  // Format: "1/4", "1-3/8", "1 3/8"
  const fractionMatch = value.match(/^(\d+)?[\s-]?(\d+)\/(\d+)$/);
  if (fractionMatch) {
    const whole = fractionMatch[1] ? parseInt(fractionMatch[1], 10) : 0;
    const num = parseInt(fractionMatch[2], 10);
    const denom = parseInt(fractionMatch[3], 10);
    if (denom === 0) return null;
    const inches = whole + num / denom;
    return inchesToMm(inches);
  }

  // Try parsing as decimal
  const num = parseFloat(value);
  if (isNaN(num)) return null;

  if (isImperial) {
    return inchesToMm(num);
  }

  return num; // Already in mm
}

// ============================================
// BOM Formatting
// ============================================

/**
 * Format length for BOM/Cut list with dual units.
 * Imperial shows both: '1/4" (6.35 mm)'
 *
 * @param mm - Length in millimeters
 * @param unitSystem - Primary display unit
 */
export function formatBOMLength(mm: number, unitSystem: UnitSystem): string {
  if (unitSystem === 'imperial') {
    const inches = mmToInches(mm);
    const imperial = formatInchFraction(inches);
    return `${imperial} (${mm.toFixed(1)} mm)`;
  }
  return `${mm.toFixed(1)} mm`;
}

/**
 * Format diameter for BOM/Cut list with dual units.
 */
export function formatBOMDiameter(mm: number, unitSystem: UnitSystem): string {
  if (unitSystem === 'imperial') {
    const inches = mmToInches(mm);
    const imperial = formatInchFraction(inches);
    return `${imperial} (${mm.toFixed(1)} mm)`;
  }
  return `${mm.toFixed(1)} mm`;
}

// ============================================
// Profile Helpers
// ============================================

/**
 * Check if a profile is imperial (US standard sizes).
 * Imperial profiles have IDs starting with 'imperial_'.
 */
export function isImperialProfile(profileId: string): boolean {
  return profileId.startsWith('imperial_');
}

/**
 * Check if a profile matches the current unit system.
 */
export function profileMatchesUnitSystem(profileId: string, unitSystem: UnitSystem): boolean {
  const isImperial = isImperialProfile(profileId);
  return unitSystem === 'imperial' ? isImperial : !isImperial;
}

/**
 * Convert imperial fraction string to diameter in mm.
 * Used for profile definitions.
 *
 * @param fraction - e.g., "1/4", "3/8", "1"
 */
export function imperialFractionToMm(fraction: string): number {
  const parsed = parseLength(fraction, 'imperial');
  return parsed ?? 0;
}

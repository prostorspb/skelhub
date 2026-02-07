/**
 * Imperial (US) Profile Library
 *
 * Standard US rod/tube sizes commonly available at hardware stores.
 * All dimensions stored in millimeters internally.
 *
 * ID format: imperial_{type}_{fraction} where fraction uses underscores
 * Example: imperial_dowel_1_4 for 1/4" dowel
 */

import type { RodProfile } from '../types';
import { inchesToMm } from '../utils/units';

// ============================================
// Helper: Convert fraction string to mm
// ============================================

function fracToMm(fraction: string): number {
  const parts = fraction.split('/');
  if (parts.length === 2) {
    const num = parseFloat(parts[0]);
    const denom = parseFloat(parts[1]);
    return inchesToMm(num / denom);
  }
  return inchesToMm(parseFloat(fraction));
}

// ============================================
// Wooden Dowels (Hardwood)
// ============================================

const woodenDowels: RodProfile[] = [
  {
    id: 'imperial_dowel_1_8',
    name: '1/8" Dowel',
    name_ru: 'Штифт 1/8"',
    shape: 'round',
    form: 'solid',
    outer_diameter: fracToMm('1/8'), // 3.175 mm
    material_type: 'wood',
    color: '#D2691E',
    max_stock_length: inchesToMm(36), // 914 mm
    typical_stock_lengths: [inchesToMm(36)],
    default_insertion_depth: fracToMm('1/4'), // 6.35 mm
    default_connection_type: 'sleeve',
  },
  {
    id: 'imperial_dowel_3_16',
    name: '3/16" Dowel',
    name_ru: 'Штифт 3/16"',
    shape: 'round',
    form: 'solid',
    outer_diameter: fracToMm('3/16'), // 4.762 mm
    material_type: 'wood',
    color: '#D2691E',
    max_stock_length: inchesToMm(36),
    typical_stock_lengths: [inchesToMm(36)],
    default_insertion_depth: fracToMm('5/16'),
    default_connection_type: 'sleeve',
  },
  {
    id: 'imperial_dowel_1_4',
    name: '1/4" Dowel',
    name_ru: 'Штифт 1/4"',
    shape: 'round',
    form: 'solid',
    outer_diameter: fracToMm('1/4'), // 6.35 mm
    material_type: 'wood',
    color: '#D2691E',
    max_stock_length: inchesToMm(48),
    typical_stock_lengths: [inchesToMm(36), inchesToMm(48)],
    default_insertion_depth: fracToMm('3/8'),
    default_connection_type: 'sleeve',
  },
  {
    id: 'imperial_dowel_5_16',
    name: '5/16" Dowel',
    name_ru: 'Штифт 5/16"',
    shape: 'round',
    form: 'solid',
    outer_diameter: fracToMm('5/16'), // 7.938 mm
    material_type: 'wood',
    color: '#D2691E',
    max_stock_length: inchesToMm(48),
    typical_stock_lengths: [inchesToMm(36), inchesToMm(48)],
    default_insertion_depth: fracToMm('1/2'),
    default_connection_type: 'sleeve',
  },
  {
    id: 'imperial_dowel_3_8',
    name: '3/8" Dowel',
    name_ru: 'Штифт 3/8"',
    shape: 'round',
    form: 'solid',
    outer_diameter: fracToMm('3/8'), // 9.525 mm
    material_type: 'wood',
    color: '#D2691E',
    max_stock_length: inchesToMm(48),
    typical_stock_lengths: [inchesToMm(36), inchesToMm(48)],
    default_insertion_depth: fracToMm('1/2'),
    default_connection_type: 'sleeve',
  },
  {
    id: 'imperial_dowel_1_2',
    name: '1/2" Dowel',
    name_ru: 'Штифт 1/2"',
    shape: 'round',
    form: 'solid',
    outer_diameter: fracToMm('1/2'), // 12.7 mm
    material_type: 'wood',
    color: '#8B4513',
    max_stock_length: inchesToMm(48),
    typical_stock_lengths: [inchesToMm(36), inchesToMm(48)],
    default_insertion_depth: fracToMm('3/4'),
    default_connection_type: 'sleeve',
  },
  {
    id: 'imperial_dowel_5_8',
    name: '5/8" Dowel',
    name_ru: 'Штифт 5/8"',
    shape: 'round',
    form: 'solid',
    outer_diameter: fracToMm('5/8'), // 15.875 mm
    material_type: 'wood',
    color: '#8B4513',
    max_stock_length: inchesToMm(48),
    typical_stock_lengths: [inchesToMm(36), inchesToMm(48)],
    default_insertion_depth: fracToMm('7/8'),
    default_connection_type: 'sleeve',
  },
  {
    id: 'imperial_dowel_3_4',
    name: '3/4" Dowel',
    name_ru: 'Штифт 3/4"',
    shape: 'round',
    form: 'solid',
    outer_diameter: fracToMm('3/4'), // 19.05 mm
    material_type: 'wood',
    color: '#8B4513',
    max_stock_length: inchesToMm(48),
    typical_stock_lengths: [inchesToMm(36), inchesToMm(48)],
    default_insertion_depth: fracToMm('1'),
    default_connection_type: 'sleeve',
  },
  {
    id: 'imperial_dowel_1',
    name: '1" Dowel',
    name_ru: 'Штифт 1"',
    shape: 'round',
    form: 'solid',
    outer_diameter: fracToMm('1'), // 25.4 mm
    material_type: 'wood',
    color: '#8B4513',
    max_stock_length: inchesToMm(48),
    typical_stock_lengths: [inchesToMm(36), inchesToMm(48)],
    default_insertion_depth: inchesToMm(1.25),
    default_connection_type: 'sleeve',
  },
];

// ============================================
// PVC Pipes (Schedule 40)
// ============================================

const pvcPipes: RodProfile[] = [
  {
    id: 'imperial_pvc_1_2',
    name: '1/2" PVC Pipe',
    name_ru: 'ПВХ труба 1/2"',
    shape: 'round',
    form: 'tube',
    outer_diameter: inchesToMm(0.84), // Actual OD for 1/2" Schedule 40
    wall_thickness: inchesToMm(0.109),
    material_type: 'plastic',
    color: '#808080',
    max_stock_length: inchesToMm(120), // 10 ft
    typical_stock_lengths: [inchesToMm(120)],
    default_insertion_depth: fracToMm('1'),
    default_connection_type: 'peg',
  },
  {
    id: 'imperial_pvc_3_4',
    name: '3/4" PVC Pipe',
    name_ru: 'ПВХ труба 3/4"',
    shape: 'round',
    form: 'tube',
    outer_diameter: inchesToMm(1.05), // Actual OD for 3/4" Schedule 40
    wall_thickness: inchesToMm(0.113),
    material_type: 'plastic',
    color: '#808080',
    max_stock_length: inchesToMm(120),
    typical_stock_lengths: [inchesToMm(120)],
    default_insertion_depth: inchesToMm(1.25),
    default_connection_type: 'peg',
  },
  {
    id: 'imperial_pvc_1',
    name: '1" PVC Pipe',
    name_ru: 'ПВХ труба 1"',
    shape: 'round',
    form: 'tube',
    outer_diameter: inchesToMm(1.315), // Actual OD for 1" Schedule 40
    wall_thickness: inchesToMm(0.133),
    material_type: 'plastic',
    color: '#808080',
    max_stock_length: inchesToMm(120),
    typical_stock_lengths: [inchesToMm(120)],
    default_insertion_depth: inchesToMm(1.5),
    default_connection_type: 'peg',
  },
];

// ============================================
// Aluminum Tubes (Common Hardware Store)
// ============================================

const aluminumTubes: RodProfile[] = [
  {
    id: 'imperial_alu_1_4',
    name: '1/4" Aluminum Round',
    name_ru: 'Алюминий 1/4" круглый',
    shape: 'round',
    form: 'solid',
    outer_diameter: fracToMm('1/4'),
    material_type: 'metal',
    color: '#C0C0C0',
    max_stock_length: inchesToMm(36),
    typical_stock_lengths: [inchesToMm(36)],
    default_insertion_depth: fracToMm('3/8'),
    default_connection_type: 'sleeve',
  },
  {
    id: 'imperial_alu_3_8',
    name: '3/8" Aluminum Round',
    name_ru: 'Алюминий 3/8" круглый',
    shape: 'round',
    form: 'solid',
    outer_diameter: fracToMm('3/8'),
    material_type: 'metal',
    color: '#C0C0C0',
    max_stock_length: inchesToMm(36),
    typical_stock_lengths: [inchesToMm(36)],
    default_insertion_depth: fracToMm('1/2'),
    default_connection_type: 'sleeve',
  },
  {
    id: 'imperial_alu_tube_3_8',
    name: '3/8" Aluminum Tube',
    name_ru: 'Алюминиевая трубка 3/8"',
    shape: 'round',
    form: 'tube',
    outer_diameter: fracToMm('3/8'),
    wall_thickness: inchesToMm(0.035),
    material_type: 'metal',
    color: '#C0C0C0',
    max_stock_length: inchesToMm(36),
    typical_stock_lengths: [inchesToMm(36)],
    default_insertion_depth: fracToMm('1/2'),
    default_connection_type: 'peg',
  },
  {
    id: 'imperial_alu_1_2',
    name: '1/2" Aluminum Round',
    name_ru: 'Алюминий 1/2" круглый',
    shape: 'round',
    form: 'solid',
    outer_diameter: fracToMm('1/2'),
    material_type: 'metal',
    color: '#C0C0C0',
    max_stock_length: inchesToMm(36),
    typical_stock_lengths: [inchesToMm(36)],
    default_insertion_depth: fracToMm('3/4'),
    default_connection_type: 'sleeve',
  },
  {
    id: 'imperial_alu_tube_1_2',
    name: '1/2" Aluminum Tube',
    name_ru: 'Алюминиевая трубка 1/2"',
    shape: 'round',
    form: 'tube',
    outer_diameter: fracToMm('1/2'),
    wall_thickness: inchesToMm(0.049),
    material_type: 'metal',
    color: '#C0C0C0',
    max_stock_length: inchesToMm(36),
    typical_stock_lengths: [inchesToMm(36)],
    default_insertion_depth: fracToMm('3/4'),
    default_connection_type: 'peg',
  },
  {
    id: 'imperial_alu_square_1_2',
    name: '1/2" Aluminum Square',
    name_ru: 'Алюминий 1/2" квадрат',
    shape: 'square',
    form: 'tube',
    outer_diameter: fracToMm('1/2'),
    wall_thickness: inchesToMm(0.063),
    material_type: 'metal',
    color: '#C0C0C0',
    max_stock_length: inchesToMm(36),
    typical_stock_lengths: [inchesToMm(36)],
    default_insertion_depth: fracToMm('3/4'),
    default_connection_type: 'peg',
  },
];

// ============================================
// Carbon Fiber Rods (Common US sizes)
// ============================================

const carbonFiberRods: RodProfile[] = [
  {
    id: 'imperial_carbon_1_8',
    name: '1/8" Carbon Rod',
    name_ru: 'Карбон 1/8"',
    shape: 'round',
    form: 'solid',
    outer_diameter: fracToMm('1/8'),
    material_type: 'carbon',
    color: '#2F2F2F',
    max_stock_length: inchesToMm(48),
    typical_stock_lengths: [inchesToMm(48)],
    default_insertion_depth: fracToMm('1/4'),
    default_connection_type: 'sleeve',
  },
  {
    id: 'imperial_carbon_3_16',
    name: '3/16" Carbon Rod',
    name_ru: 'Карбон 3/16"',
    shape: 'round',
    form: 'solid',
    outer_diameter: fracToMm('3/16'),
    material_type: 'carbon',
    color: '#2F2F2F',
    max_stock_length: inchesToMm(48),
    typical_stock_lengths: [inchesToMm(48)],
    default_insertion_depth: fracToMm('5/16'),
    default_connection_type: 'sleeve',
  },
  {
    id: 'imperial_carbon_1_4',
    name: '1/4" Carbon Rod',
    name_ru: 'Карбон 1/4"',
    shape: 'round',
    form: 'solid',
    outer_diameter: fracToMm('1/4'),
    material_type: 'carbon',
    color: '#2F2F2F',
    max_stock_length: inchesToMm(48),
    typical_stock_lengths: [inchesToMm(48)],
    default_insertion_depth: fracToMm('3/8'),
    default_connection_type: 'sleeve',
  },
  {
    id: 'imperial_carbon_tube_1_4',
    name: '1/4" Carbon Tube',
    name_ru: 'Карбоновая трубка 1/4"',
    shape: 'round',
    form: 'tube',
    outer_diameter: fracToMm('1/4'),
    wall_thickness: inchesToMm(0.030),
    material_type: 'carbon',
    color: '#2F2F2F',
    max_stock_length: inchesToMm(48),
    typical_stock_lengths: [inchesToMm(48)],
    default_insertion_depth: fracToMm('3/8'),
    default_connection_type: 'peg',
  },
  {
    id: 'imperial_carbon_3_8',
    name: '3/8" Carbon Rod',
    name_ru: 'Карбон 3/8"',
    shape: 'round',
    form: 'solid',
    outer_diameter: fracToMm('3/8'),
    material_type: 'carbon',
    color: '#2F2F2F',
    max_stock_length: inchesToMm(48),
    typical_stock_lengths: [inchesToMm(48)],
    default_insertion_depth: fracToMm('1/2'),
    default_connection_type: 'sleeve',
  },
];

// ============================================
// Export All Imperial Profiles
// ============================================

export const IMPERIAL_PROFILES: RodProfile[] = [
  ...woodenDowels,
  ...pvcPipes,
  ...aluminumTubes,
  ...carbonFiberRods,
];

/**
 * Get all imperial profiles as a record (for merging with other profiles).
 */
export function getImperialProfilesRecord(): Record<string, RodProfile> {
  const record: Record<string, RodProfile> = {};
  for (const profile of IMPERIAL_PROFILES) {
    record[profile.id] = profile;
  }
  return record;
}

/**
 * Check if a profile ID is an imperial profile.
 */
export function isImperialProfileId(profileId: string): boolean {
  return profileId.startsWith('imperial_');
}

/**
 * Get imperial profile by fraction size.
 * @param type - 'dowel', 'pvc', 'alu', 'carbon'
 * @param fraction - '1/4', '3/8', '1/2', etc.
 */
export function getImperialProfileBySize(
  type: 'dowel' | 'pvc' | 'alu' | 'carbon',
  fraction: string
): RodProfile | undefined {
  // Convert fraction to ID format: "1/4" -> "1_4"
  const fractionId = fraction.replace('/', '_');
  const id = `imperial_${type}_${fractionId}`;
  return IMPERIAL_PROFILES.find((p) => p.id === id);
}


import { Material } from './types';

export const INITIAL_MATERIALS: Record<string, Material> = {
  'straw': {
    id: 'straw',
    name: 'Cocktail Straw',
    color: '#3b82f6',
    shape: 'round',
    form: 'tube',
    connectionType: 'peg', // Straws usually go OVER a connector peg
    outerDimension: 6,
    wallThickness: 0.5,
    sides: 32,
    innerDiameter: 5, // 6 - 0.5*2
    outerDiameter: 6,
    insertionDepth: 15,
    maxLength: 200,
  },
  'pencil': {
    id: 'pencil',
    name: 'Hex Pencil',
    color: '#fbbf24',
    shape: 'polygon',
    form: 'solid',
    connectionType: 'sleeve', // Solids must use sleeves
    outerDimension: 7, // Flat to Flat roughly
    wallThickness: 0,
    sides: 6,
    innerDiameter: 0,
    outerDiameter: 7,
    insertionDepth: 20,
    maxLength: 180,
  },
  'skewer': {
    id: 'skewer',
    name: 'Wooden Skewer',
    color: '#d1d5db',
    shape: 'round',
    form: 'solid',
    connectionType: 'sleeve',
    outerDimension: 4,
    wallThickness: 0,
    sides: 32,
    innerDiameter: 0,
    outerDiameter: 4,
    insertionDepth: 10,
    maxLength: 300,
  }
};

export const MATERIAL_PRESETS: Omit<Material, 'id'>[] = [
  {
    name: 'PVC Pipe 1/2"',
    color: '#f1f5f9',
    shape: 'round',
    form: 'tube',
    connectionType: 'sleeve',
    outerDimension: 21.3,
    wallThickness: 2.7,
    sides: 32,
    innerDiameter: 15.9,
    outerDiameter: 21.3,
    insertionDepth: 30,
    maxLength: 2000,
  },
  {
    name: 'Alu Square 20x20',
    color: '#94a3b8',
    shape: 'square',
    form: 'tube',
    connectionType: 'sleeve', // Can be peg if using plastic corners, but usually sleeve for printed
    outerDimension: 20,
    wallThickness: 1.5,
    sides: 4,
    innerDiameter: 17,
    outerDiameter: 20,
    insertionDepth: 25,
    maxLength: 2000,
  },
  {
    name: 'Wooden Dowel 10mm',
    color: '#d97706',
    shape: 'round',
    form: 'solid',
    connectionType: 'sleeve',
    outerDimension: 10,
    wallThickness: 0,
    sides: 32,
    innerDiameter: 0,
    outerDiameter: 10,
    insertionDepth: 25,
    maxLength: 900,
  },
  {
    name: 'Carbon Rod 6mm',
    color: '#1e293b',
    shape: 'round',
    form: 'solid',
    connectionType: 'sleeve',
    outerDimension: 6,
    wallThickness: 0,
    sides: 32,
    innerDiameter: 0,
    outerDiameter: 6,
    insertionDepth: 15,
    maxLength: 1000,
  }
];

export const GRID_SIZE = 500;
export const GRID_DIVISIONS = 50;
export const DEFAULT_SNAP = 10;

/**
 * Frame Catalog Service
 *
 * Unified catalog for frame templates:
 * 1. Primitives - programmatically generated (cube, pyramid, etc.)
 * 2. Community - pre-made popular models (cat, mug, house, etc.)
 * 3. User - user-saved templates (localStorage)
 *
 * Search priority: primitives → community → user → Thingi10K (external)
 */

import type { Node, Edge } from '../types';
import {
  PRIMITIVE_LIBRARY,
  searchPrimitives,
  generatePrimitive,
  type PrimitiveFrame,
} from './primitiveLibrary';

// ============================================================================
// Types
// ============================================================================

export interface CatalogEntry {
  id: string;
  name: { en: string; ru: string };
  keywords: string[];
  category: CatalogCategory;
  source: 'primitive' | 'community' | 'user' | 'modular';
  author?: string;
  nodeCount: number;
  edgeCount: number;
  createdAt?: string;
  // For non-primitives, actual geometry is stored
  nodes?: Record<string, Omit<Node, 'id'>>;
  edges?: Record<string, Omit<Edge, 'id' | 'profileId'>>;
  // For primitives, reference to generator
  primitiveId?: string;
  // For large modular projects, path to assembled JSON (relative to public/)
  modularProjectPath?: string;
  // Optional description for complex projects
  description?: { en: string; ru: string };
  // Optional thumbnail path
  thumbnail?: string;
}

export type CatalogCategory =
  | 'primitives'    // Basic geometric shapes
  | 'furniture'     // Table, chair, shelf, etc.
  | 'animals'       // Cat, dog, bird, etc.
  | 'vehicles'      // Car, bike, plane, etc.
  | 'buildings'     // House, tower, bridge, etc.
  | 'containers'    // Box, mug, vase, etc.
  | 'tools'         // Wrench, hammer, etc.
  | 'decorative'    // Star, heart, etc.
  | 'anatomy'       // Skeleton, organs, body parts
  | 'modular'       // Large modular projects (loaded from file)
  | 'other';

export interface SearchResult {
  entry: CatalogEntry;
  score: number;
  source: 'primitive' | 'community' | 'user';
}

// ============================================================================
// Category names (for UI)
// ============================================================================

export const CATEGORY_NAMES: Record<CatalogCategory, { en: string; ru: string }> = {
  primitives: { en: 'Primitives', ru: 'Примитивы' },
  furniture: { en: 'Furniture', ru: 'Мебель' },
  animals: { en: 'Animals', ru: 'Животные' },
  vehicles: { en: 'Vehicles', ru: 'Транспорт' },
  buildings: { en: 'Buildings', ru: 'Здания' },
  containers: { en: 'Containers', ru: 'Ёмкости' },
  tools: { en: 'Tools', ru: 'Инструменты' },
  decorative: { en: 'Decorative', ru: 'Декор' },
  anatomy: { en: 'Anatomy', ru: 'Анатомия' },
  modular: { en: 'Modular Projects', ru: 'Модульные проекты' },
  other: { en: 'Other', ru: 'Другое' },
};

// ============================================================================
// Community catalog (built-in popular models)
// ============================================================================

/**
 * Community catalog - popular wireframe templates.
 * These are hand-crafted or simplified from reference models.
 */
export const COMMUNITY_CATALOG: CatalogEntry[] = [
  // === Furniture ===
  {
    id: 'shelf',
    name: { en: 'Shelf', ru: 'Полка' },
    keywords: ['shelf', 'полка', 'shelving', 'стеллаж', 'rack'],
    category: 'furniture',
    source: 'community',
    author: 'nodeprint',
    nodeCount: 8,
    edgeCount: 13,
    nodes: {
      // Bottom shelf
      n1: { position: [-50, 0, -20] },
      n2: { position: [50, 0, -20] },
      n3: { position: [50, 0, 20] },
      n4: { position: [-50, 0, 20] },
      // Top shelf
      n5: { position: [-50, 60, -20] },
      n6: { position: [50, 60, -20] },
      n7: { position: [50, 60, 20] },
      n8: { position: [-50, 60, 20] },
    },
    edges: {
      // Bottom frame
      e1: { fromNode: 'n1', toNode: 'n2' },
      e2: { fromNode: 'n2', toNode: 'n3' },
      e3: { fromNode: 'n3', toNode: 'n4' },
      e4: { fromNode: 'n4', toNode: 'n1' },
      // Top frame
      e5: { fromNode: 'n5', toNode: 'n6' },
      e6: { fromNode: 'n6', toNode: 'n7' },
      e7: { fromNode: 'n7', toNode: 'n8' },
      e8: { fromNode: 'n8', toNode: 'n5' },
      // Verticals
      e9: { fromNode: 'n1', toNode: 'n5' },
      e10: { fromNode: 'n2', toNode: 'n6' },
      e11: { fromNode: 'n3', toNode: 'n7' },
      e12: { fromNode: 'n4', toNode: 'n8' },
      // Middle brace
      e13: { fromNode: 'n1', toNode: 'n6' },
    },
  },

  // === Containers ===
  {
    id: 'mug',
    name: { en: 'Mug', ru: 'Кружка' },
    keywords: ['mug', 'кружка', 'cup', 'чашка', 'coffee', 'кофе'],
    category: 'containers',
    source: 'community',
    author: 'nodeprint',
    nodeCount: 10,
    edgeCount: 14,
    nodes: {
      // Bottom circle (4 points)
      n1: { position: [0, 0, -25] },
      n2: { position: [25, 0, 0] },
      n3: { position: [0, 0, 25] },
      n4: { position: [-25, 0, 0] },
      // Top circle (4 points)
      n5: { position: [0, 50, -25] },
      n6: { position: [25, 50, 0] },
      n7: { position: [0, 50, 25] },
      n8: { position: [-25, 50, 0] },
      // Handle
      n9: { position: [40, 40, 0] },
      n10: { position: [40, 15, 0] },
    },
    edges: {
      // Bottom
      e1: { fromNode: 'n1', toNode: 'n2' },
      e2: { fromNode: 'n2', toNode: 'n3' },
      e3: { fromNode: 'n3', toNode: 'n4' },
      e4: { fromNode: 'n4', toNode: 'n1' },
      // Top
      e5: { fromNode: 'n5', toNode: 'n6' },
      e6: { fromNode: 'n6', toNode: 'n7' },
      e7: { fromNode: 'n7', toNode: 'n8' },
      e8: { fromNode: 'n8', toNode: 'n5' },
      // Verticals
      e9: { fromNode: 'n1', toNode: 'n5' },
      e10: { fromNode: 'n2', toNode: 'n6' },
      e11: { fromNode: 'n3', toNode: 'n7' },
      e12: { fromNode: 'n4', toNode: 'n8' },
      // Handle
      e13: { fromNode: 'n6', toNode: 'n9' },
      e14: { fromNode: 'n9', toNode: 'n10' },
    },
  },

  // === Animals ===
  {
    id: 'cat',
    name: { en: 'Cat', ru: 'Кот' },
    keywords: ['cat', 'кот', 'котик', 'kitty', 'kitten', 'animal', 'животное', 'pet'],
    category: 'animals',
    source: 'community',
    author: 'nodeprint',
    nodeCount: 14,
    edgeCount: 17,
    nodes: {
      // Body
      n1: { position: [0, 25, -30] },   // Back
      n2: { position: [0, 25, 30] },    // Front
      n3: { position: [0, 40, 0] },     // Top body
      // Head
      n4: { position: [0, 50, 40] },    // Head center
      n5: { position: [-10, 60, 45] },  // Left ear
      n6: { position: [10, 60, 45] },   // Right ear
      // Legs
      n7: { position: [-15, 0, -20] },  // Back left
      n8: { position: [15, 0, -20] },   // Back right
      n9: { position: [-15, 0, 20] },   // Front left
      n10: { position: [15, 0, 20] },   // Front right
      // Tail
      n11: { position: [0, 35, -50] },  // Tail base
      n12: { position: [0, 50, -60] },  // Tail tip
      // Leg tops
      n13: { position: [-12, 20, 0] },  // Left body
      n14: { position: [12, 20, 0] },   // Right body
    },
    edges: {
      // Body frame
      e1: { fromNode: 'n1', toNode: 'n2' },
      e2: { fromNode: 'n1', toNode: 'n3' },
      e3: { fromNode: 'n2', toNode: 'n3' },
      // Head
      e4: { fromNode: 'n2', toNode: 'n4' },
      e5: { fromNode: 'n4', toNode: 'n5' },
      e6: { fromNode: 'n4', toNode: 'n6' },
      // Legs
      e7: { fromNode: 'n13', toNode: 'n7' },
      e8: { fromNode: 'n14', toNode: 'n8' },
      e9: { fromNode: 'n13', toNode: 'n9' },
      e10: { fromNode: 'n14', toNode: 'n10' },
      // Body to legs
      e11: { fromNode: 'n1', toNode: 'n13' },
      e12: { fromNode: 'n1', toNode: 'n14' },
      e13: { fromNode: 'n2', toNode: 'n13' },
      e14: { fromNode: 'n2', toNode: 'n14' },
      // Tail
      e15: { fromNode: 'n1', toNode: 'n11' },
      e16: { fromNode: 'n11', toNode: 'n12' },
      // Body sides
      e17: { fromNode: 'n13', toNode: 'n14' },
    },
  },

  {
    id: 'dog',
    name: { en: 'Dog', ru: 'Собака' },
    keywords: ['dog', 'собака', 'пёс', 'puppy', 'щенок', 'animal', 'животное', 'pet'],
    category: 'animals',
    source: 'community',
    author: 'nodeprint',
    nodeCount: 12,
    edgeCount: 15,
    nodes: {
      // Body
      n1: { position: [0, 30, -35] },   // Back
      n2: { position: [0, 30, 25] },    // Front
      // Head
      n3: { position: [0, 40, 45] },    // Head
      n4: { position: [0, 35, 60] },    // Snout
      n5: { position: [-10, 50, 40] },  // Left ear
      n6: { position: [10, 50, 40] },   // Right ear
      // Legs
      n7: { position: [-15, 0, -25] },  // Back left
      n8: { position: [15, 0, -25] },   // Back right
      n9: { position: [-15, 0, 15] },   // Front left
      n10: { position: [15, 0, 15] },   // Front right
      // Tail
      n11: { position: [0, 45, -50] },  // Tail up
      n12: { position: [0, 55, -55] },  // Tail tip
    },
    edges: {
      // Body
      e1: { fromNode: 'n1', toNode: 'n2' },
      // Head
      e2: { fromNode: 'n2', toNode: 'n3' },
      e3: { fromNode: 'n3', toNode: 'n4' },
      e4: { fromNode: 'n3', toNode: 'n5' },
      e5: { fromNode: 'n3', toNode: 'n6' },
      // Legs
      e6: { fromNode: 'n1', toNode: 'n7' },
      e7: { fromNode: 'n1', toNode: 'n8' },
      e8: { fromNode: 'n2', toNode: 'n9' },
      e9: { fromNode: 'n2', toNode: 'n10' },
      // Cross braces
      e10: { fromNode: 'n7', toNode: 'n9' },
      e11: { fromNode: 'n8', toNode: 'n10' },
      // Back
      e12: { fromNode: 'n1', toNode: 'n11' },
      e13: { fromNode: 'n11', toNode: 'n12' },
      // Body top
      e14: { fromNode: 'n1', toNode: 'n3' },
      e15: { fromNode: 'n7', toNode: 'n8' },
    },
  },

  // === Decorative ===
  {
    id: 'star',
    name: { en: 'Star', ru: 'Звезда' },
    keywords: ['star', 'звезда', 'звёздочка', 'christmas', 'новый год'],
    category: 'decorative',
    source: 'community',
    author: 'nodeprint',
    nodeCount: 11,
    edgeCount: 15,
    nodes: {
      // Outer points (5)
      n1: { position: [0, 50, 0] },      // Top
      n2: { position: [47, 15, 0] },     // Right upper
      n3: { position: [29, -40, 0] },    // Right lower
      n4: { position: [-29, -40, 0] },   // Left lower
      n5: { position: [-47, 15, 0] },    // Left upper
      // Inner points (5)
      n6: { position: [0, 20, 0] },      // Top inner
      n7: { position: [18, 5, 0] },      // Right upper inner
      n8: { position: [11, -15, 0] },    // Right lower inner
      n9: { position: [-11, -15, 0] },   // Left lower inner
      n10: { position: [-18, 5, 0] },    // Left upper inner
      // Center
      n11: { position: [0, 0, 0] },
    },
    edges: {
      // Outer star shape
      e1: { fromNode: 'n1', toNode: 'n7' },
      e2: { fromNode: 'n7', toNode: 'n2' },
      e3: { fromNode: 'n2', toNode: 'n8' },
      e4: { fromNode: 'n8', toNode: 'n3' },
      e5: { fromNode: 'n3', toNode: 'n9' },
      e6: { fromNode: 'n9', toNode: 'n4' },
      e7: { fromNode: 'n4', toNode: 'n10' },
      e8: { fromNode: 'n10', toNode: 'n5' },
      e9: { fromNode: 'n5', toNode: 'n6' },
      e10: { fromNode: 'n6', toNode: 'n1' },
      // Inner connections to center
      e11: { fromNode: 'n11', toNode: 'n6' },
      e12: { fromNode: 'n11', toNode: 'n7' },
      e13: { fromNode: 'n11', toNode: 'n8' },
      e14: { fromNode: 'n11', toNode: 'n9' },
      e15: { fromNode: 'n11', toNode: 'n10' },
    },
  },

  {
    id: 'heart',
    name: { en: 'Heart', ru: 'Сердце' },
    keywords: ['heart', 'сердце', 'сердечко', 'love', 'любовь', 'valentine'],
    category: 'decorative',
    source: 'community',
    author: 'nodeprint',
    nodeCount: 9,
    edgeCount: 12,
    nodes: {
      // Top curves
      n1: { position: [-25, 40, 0] },   // Left top
      n2: { position: [25, 40, 0] },    // Right top
      n3: { position: [-40, 25, 0] },   // Left outer
      n4: { position: [40, 25, 0] },    // Right outer
      n5: { position: [0, 35, 0] },     // Center top (dip)
      // Sides
      n6: { position: [-30, 0, 0] },    // Left side
      n7: { position: [30, 0, 0] },     // Right side
      // Bottom
      n8: { position: [-15, -20, 0] },  // Left lower
      n9: { position: [15, -20, 0] },   // Right lower
    },
    edges: {
      // Left lobe
      e1: { fromNode: 'n5', toNode: 'n1' },
      e2: { fromNode: 'n1', toNode: 'n3' },
      e3: { fromNode: 'n3', toNode: 'n6' },
      // Right lobe
      e4: { fromNode: 'n5', toNode: 'n2' },
      e5: { fromNode: 'n2', toNode: 'n4' },
      e6: { fromNode: 'n4', toNode: 'n7' },
      // Sides to bottom
      e7: { fromNode: 'n6', toNode: 'n8' },
      e8: { fromNode: 'n7', toNode: 'n9' },
      // Bottom point
      e9: { fromNode: 'n8', toNode: 'n9' },
      // Cross braces
      e10: { fromNode: 'n1', toNode: 'n6' },
      e11: { fromNode: 'n2', toNode: 'n7' },
      e12: { fromNode: 'n5', toNode: 'n8' },
    },
  },

  // === Buildings ===
  {
    id: 'house',
    name: { en: 'House', ru: 'Дом' },
    keywords: ['house', 'дом', 'домик', 'home', 'building', 'здание'],
    category: 'buildings',
    source: 'community',
    author: 'nodeprint',
    nodeCount: 10,
    edgeCount: 17,
    nodes: {
      // Base corners
      n1: { position: [-40, 0, -30] },
      n2: { position: [40, 0, -30] },
      n3: { position: [40, 0, 30] },
      n4: { position: [-40, 0, 30] },
      // Walls top
      n5: { position: [-40, 40, -30] },
      n6: { position: [40, 40, -30] },
      n7: { position: [40, 40, 30] },
      n8: { position: [-40, 40, 30] },
      // Roof
      n9: { position: [0, 60, -30] },
      n10: { position: [0, 60, 30] },
    },
    edges: {
      // Base
      e1: { fromNode: 'n1', toNode: 'n2' },
      e2: { fromNode: 'n2', toNode: 'n3' },
      e3: { fromNode: 'n3', toNode: 'n4' },
      e4: { fromNode: 'n4', toNode: 'n1' },
      // Walls
      e5: { fromNode: 'n1', toNode: 'n5' },
      e6: { fromNode: 'n2', toNode: 'n6' },
      e7: { fromNode: 'n3', toNode: 'n7' },
      e8: { fromNode: 'n4', toNode: 'n8' },
      // Walls top
      e9: { fromNode: 'n5', toNode: 'n6' },
      e10: { fromNode: 'n6', toNode: 'n7' },
      e11: { fromNode: 'n7', toNode: 'n8' },
      e12: { fromNode: 'n8', toNode: 'n5' },
      // Roof
      e13: { fromNode: 'n5', toNode: 'n9' },
      e14: { fromNode: 'n6', toNode: 'n9' },
      e15: { fromNode: 'n7', toNode: 'n10' },
      e16: { fromNode: 'n8', toNode: 'n10' },
      e17: { fromNode: 'n9', toNode: 'n10' },
    },
  },

  // === Vehicles ===
  {
    id: 'car_simple',
    name: { en: 'Simple Car', ru: 'Простая машина' },
    keywords: ['car', 'машина', 'автомобиль', 'авто', 'vehicle', 'транспорт'],
    category: 'vehicles',
    source: 'community',
    author: 'nodeprint',
    nodeCount: 12,
    edgeCount: 18,
    nodes: {
      // Body bottom
      n1: { position: [-40, 10, -15] },
      n2: { position: [40, 10, -15] },
      n3: { position: [40, 10, 15] },
      n4: { position: [-40, 10, 15] },
      // Body top (cabin)
      n5: { position: [-20, 30, -12] },
      n6: { position: [15, 30, -12] },
      n7: { position: [15, 30, 12] },
      n8: { position: [-20, 30, 12] },
      // Wheels (simplified as points)
      n9: { position: [-25, 0, -18] },   // Front left
      n10: { position: [25, 0, -18] },   // Front right
      n11: { position: [-25, 0, 18] },   // Back left
      n12: { position: [25, 0, 18] },    // Back right
    },
    edges: {
      // Body bottom
      e1: { fromNode: 'n1', toNode: 'n2' },
      e2: { fromNode: 'n2', toNode: 'n3' },
      e3: { fromNode: 'n3', toNode: 'n4' },
      e4: { fromNode: 'n4', toNode: 'n1' },
      // Cabin
      e5: { fromNode: 'n5', toNode: 'n6' },
      e6: { fromNode: 'n6', toNode: 'n7' },
      e7: { fromNode: 'n7', toNode: 'n8' },
      e8: { fromNode: 'n8', toNode: 'n5' },
      // Cabin pillars
      e9: { fromNode: 'n1', toNode: 'n5' },
      e10: { fromNode: 'n2', toNode: 'n6' },
      e11: { fromNode: 'n3', toNode: 'n7' },
      e12: { fromNode: 'n4', toNode: 'n8' },
      // Wheel connections
      e13: { fromNode: 'n1', toNode: 'n9' },
      e14: { fromNode: 'n2', toNode: 'n10' },
      e15: { fromNode: 'n4', toNode: 'n11' },
      e16: { fromNode: 'n3', toNode: 'n12' },
      // Axles
      e17: { fromNode: 'n9', toNode: 'n11' },
      e18: { fromNode: 'n10', toNode: 'n12' },
    },
  },

  // === Anatomy (Modular Projects) ===
  {
    id: 'human-skeleton',
    name: { en: 'Human Skeleton (Poseable)', ru: 'Скелет человека (позируемый)' },
    keywords: [
      'skeleton', 'скелет', 'human', 'человек', 'body', 'тело',
      'anatomy', 'анатомия', 'bones', 'кости', 'poseable', 'позы',
      'medical', 'медицина', 'education', 'образование'
    ],
    category: 'anatomy',
    source: 'modular',
    author: 'NodePrint AI',
    nodeCount: 315,
    edgeCount: 333,
    description: {
      en: 'Anatomically accurate human skeleton with 206 bones and poseable joints',
      ru: 'Анатомически точный скелет человека с 206 костями и подвижными суставами'
    },
    modularProjectPath: 'projects/human-skeleton-poseable/assembled.json',
    thumbnail: 'projects/human-skeleton-poseable/thumbnail.png',
  },
];

// ============================================================================
// User catalog (localStorage)
// ============================================================================

const USER_CATALOG_KEY = 'nodeprint_user_catalog';

function loadUserCatalog(): CatalogEntry[] {
  try {
    const data = localStorage.getItem(USER_CATALOG_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

function saveUserCatalog(entries: CatalogEntry[]): void {
  localStorage.setItem(USER_CATALOG_KEY, JSON.stringify(entries));
}

// ============================================================================
// Search functions
// ============================================================================

/**
 * Search all catalogs for matching entries.
 * Priority: primitives → community → user
 */
export function searchCatalog(query: string, limit = 50): SearchResult[] {
  const q = query.toLowerCase().trim();
  const results: SearchResult[] = [];

  // 1. Search primitives
  const primitives = searchPrimitives(query);
  for (const prim of primitives) {
    results.push({
      entry: primitiveToEntry(prim),
      score: 100, // Primitives get highest score
      source: 'primitive',
    });
  }

  // 2. Search community catalog
  for (const entry of COMMUNITY_CATALOG) {
    const score = scoreEntry(entry, q);
    if (score > 0) {
      results.push({ entry, score: score + 50, source: 'community' }); // Community gets bonus
    }
  }

  // 3. Search user catalog
  const userCatalog = loadUserCatalog();
  for (const entry of userCatalog) {
    const score = scoreEntry(entry, q);
    if (score > 0) {
      results.push({ entry, score, source: 'user' });
    }
  }

  // Sort by score descending
  results.sort((a, b) => b.score - a.score);

  return results.slice(0, limit);
}

/**
 * Score an entry against a query.
 */
function scoreEntry(entry: CatalogEntry, query: string): number {
  let score = 0;

  // Exact ID match
  if (entry.id === query) {
    score += 50;
  }

  // Name match
  const nameEn = entry.name.en.toLowerCase();
  const nameRu = entry.name.ru.toLowerCase();
  if (nameEn === query || nameRu === query) {
    score += 40;
  } else if (nameEn.includes(query) || nameRu.includes(query)) {
    score += 20;
  }

  // Keyword match
  for (const kw of entry.keywords) {
    const kwLower = kw.toLowerCase();
    if (kwLower === query) {
      score += 30;
    } else if (kwLower.includes(query) || query.includes(kwLower)) {
      score += 15;
    }
  }

  return score;
}

/**
 * Convert primitive to catalog entry.
 */
function primitiveToEntry(prim: PrimitiveFrame): CatalogEntry {
  return {
    id: prim.id,
    name: { en: prim.name, ru: prim.nameRu },
    keywords: prim.keywords,
    category: 'primitives',
    source: 'primitive',
    author: 'nodeprint',
    nodeCount: prim.nodeCount,
    edgeCount: prim.edgeCount,
    primitiveId: prim.id,
  };
}

// ============================================================================
// Generate frame from entry
// ============================================================================

/**
 * Generate a frame from a catalog entry (sync version).
 * For modular projects, use loadModularProject() instead.
 */
export function generateFromEntry(
  entry: CatalogEntry,
  profileId: string = 'default'
): { nodes: Record<string, Node>; edges: Record<string, Edge> } | null {
  // For primitives, use the generator
  if (entry.source === 'primitive' && entry.primitiveId) {
    return generatePrimitive(entry.primitiveId, 100);
  }

  // For modular projects, return null - use loadModularProject() instead
  if (entry.source === 'modular') {
    return null;
  }

  // For community/user entries, use stored geometry
  if (!entry.nodes || !entry.edges) {
    return null;
  }

  const nodes: Record<string, Node> = {};
  const edges: Record<string, Edge> = {};

  // Copy nodes with IDs
  for (const [id, node] of Object.entries(entry.nodes)) {
    nodes[id] = { id, position: [...node.position] };
  }

  // Copy edges with IDs and profileId
  for (const [id, edge] of Object.entries(entry.edges)) {
    edges[id] = {
      id,
      fromNode: edge.fromNode,
      toNode: edge.toNode,
      profileId,
    };
  }

  return { nodes, edges };
}

/**
 * Load a modular project from its assembled JSON file.
 * Returns full ProjectData for import.
 */
export async function loadModularProject(entry: CatalogEntry): Promise<{
  nodes: Record<string, Node>;
  edges: Record<string, Edge>;
  connectorConfig?: unknown;
  customProfiles?: Record<string, unknown>;
} | null> {
  if (!entry.modularProjectPath) {
    return null;
  }

  try {
    const response = await fetch(`/${entry.modularProjectPath}`);
    if (!response.ok) {
      console.error(`Failed to load modular project: ${response.statusText}`);
      return null;
    }

    const data = await response.json();

    // Return nodes, edges, and optional config
    return {
      nodes: data.nodes || {},
      edges: data.edges || {},
      connectorConfig: data.connectorConfig,
      customProfiles: data.customProfiles,
    };
  } catch (error) {
    console.error('Error loading modular project:', error);
    return null;
  }
}

/**
 * Check if an entry is a modular project that needs async loading.
 */
export function isModularProject(entry: CatalogEntry): boolean {
  return entry.source === 'modular' && !!entry.modularProjectPath;
}

// ============================================================================
// User catalog management
// ============================================================================

/**
 * Save current frame to user catalog.
 */
export function saveToUserCatalog(
  id: string,
  name: { en: string; ru: string },
  keywords: string[],
  category: CatalogCategory,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>
): CatalogEntry {
  const entry: CatalogEntry = {
    id,
    name,
    keywords,
    category,
    source: 'user',
    nodeCount: Object.keys(nodes).length,
    edgeCount: Object.keys(edges).length,
    createdAt: new Date().toISOString(),
    nodes: {},
    edges: {},
  };

  // Store nodes without IDs (they'll be regenerated)
  for (const [nodeId, node] of Object.entries(nodes)) {
    entry.nodes![nodeId] = { position: [...node.position] };
  }

  // Store edges without IDs and profileId
  for (const [edgeId, edge] of Object.entries(edges)) {
    entry.edges![edgeId] = {
      fromNode: edge.fromNode,
      toNode: edge.toNode,
    };
  }

  // Add to catalog
  const catalog = loadUserCatalog();

  // Replace if exists
  const existingIndex = catalog.findIndex(e => e.id === id);
  if (existingIndex >= 0) {
    catalog[existingIndex] = entry;
  } else {
    catalog.push(entry);
  }

  saveUserCatalog(catalog);
  return entry;
}

/**
 * Delete entry from user catalog.
 */
export function deleteFromUserCatalog(id: string): boolean {
  const catalog = loadUserCatalog();
  const index = catalog.findIndex(e => e.id === id);
  if (index >= 0) {
    catalog.splice(index, 1);
    saveUserCatalog(catalog);
    return true;
  }
  return false;
}

/**
 * Get all user catalog entries.
 */
export function getUserCatalog(): CatalogEntry[] {
  return loadUserCatalog();
}

/**
 * Get all community catalog entries.
 */
export function getCommunityCatalog(): CatalogEntry[] {
  return COMMUNITY_CATALOG;
}

/**
 * Get all primitive entries.
 */
export function getPrimitiveCatalog(): CatalogEntry[] {
  return PRIMITIVE_LIBRARY.map(primitiveToEntry);
}

/**
 * Get full catalog (all sources).
 */
export function getFullCatalog(): CatalogEntry[] {
  return [
    ...getPrimitiveCatalog(),
    ...COMMUNITY_CATALOG,
    ...loadUserCatalog(),
  ];
}

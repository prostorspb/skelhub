/**
 * Data adapter between scelcad (GraphState) and skelengine (SkelProject)
 */

import type { GraphState, Material, Node, Edge } from '../types';

/**
 * Skelengine Project format
 */
export interface SkelProject {
  id: string;
  name: string;
  version: string;
  units: string;
  nodes: Array<{ id: string; position: [number, number, number] }>;
  edges: Array<{ id: string; nodes: [string, string]; materialId: string }>;
  materials: Array<{
    id: string;
    name: string;
    profile: {
      shape: string;
      form: string;
      outerSize: number;
      innerSize?: number;
    };
    physical?: {
      density?: number;
    };
  }>;
  stocks: Array<{
    id: string;
    type: string;
    materialId: string;
    length: number;
    quantity: number;
  }>;
  joints: any[];
  connectors: any[];
  parameters: any[];
  groups: any[];
  loadCases: any[];
  loadCombinations: any[];
  panels: any[];
  fabrication: {
    kerf: number;
    endAllowance: number;
    tolerance: number;
    minCutLength: number;
  };
}

/**
 * Stock definition for nesting
 */
export interface Stock {
  materialId: string;
  length: number;
  quantity: number;
}

/**
 * Computed edge data from engine
 */
export interface ComputedEdge {
  id: string;
  length: number;
  cutLength: number;
  weight?: number;
}

/**
 * Validation issue from engine
 */
export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: { en: string; ru?: string };
  entity_refs: Array<{ entity_type: string; id: string }>;
  fix_hint?: { en: string; ru?: string };
}

/**
 * Convert scelcad GraphState to skelengine SkelProject
 */
export function toSkelProject(state: GraphState): SkelProject {
  const materials = Object.values(state.materials);
  const firstMaterial = materials[0];

  return {
    id: 'current',
    name: 'scelcad-project',
    version: '0.3.2',
    units: 'metric_mm',
    nodes: Object.values(state.nodes).map((n: Node) => ({
      id: n.id,
      position: n.position as [number, number, number]
    })),
    edges: Object.values(state.edges).map((e: Edge) => ({
      id: e.id,
      nodes: [e.fromNode, e.toNode] as [string, string],
      materialId: e.materialId
    })),
    materials: materials.map((m: Material) => ({
      id: m.id,
      name: m.name,
      profile: {
        shape: m.shape,
        form: m.form,
        outerSize: m.outerDimension,
        innerSize: m.form === 'tube'
          ? m.outerDimension - m.wallThickness * 2
          : undefined
      },
      physical: {
        density: 7850 // Default steel density, TODO: add to Material type
      }
    })),
    stocks: [],
    joints: [],
    connectors: [],
    parameters: [],
    groups: [],
    loadCases: [],
    loadCombinations: [],
    panels: [],
    fabrication: {
      kerf: 0,
      endAllowance: firstMaterial?.insertionDepth || 0,
      tolerance: state.tolerance || 0.5,
      minCutLength: 20
    }
  };
}

/**
 * Convert skelengine edges to a map of computed values
 */
export function fromSkelEdges(skelEdges: any[]): Map<string, ComputedEdge> {
  const map = new Map<string, ComputedEdge>();

  for (const edge of skelEdges) {
    if (edge.id) {
      map.set(edge.id, {
        id: edge.id,
        length: edge.length || 0,
        cutLength: edge.cutLength || edge.length || 0,
        weight: edge.weight
      });
    }
  }

  return map;
}

/**
 * Convert stocks array to skelengine format
 */
export function toSkelStocks(stocks: Stock[]): SkelProject['stocks'] {
  return stocks.map((s, i) => ({
    id: `stock_${i}`,
    type: 'bar',
    materialId: s.materialId,
    length: s.length,
    quantity: s.quantity
  }));
}

/**
 * Extract issues for a specific entity
 */
export function getIssuesForEntity(
  issues: ValidationIssue[],
  entityType: string,
  entityId: string
): ValidationIssue[] {
  return issues.filter(issue =>
    issue.entity_refs.some(ref =>
      ref.entity_type === entityType && ref.id === entityId
    )
  );
}

/**
 * Get localized message from issue
 */
export function getIssueMessage(
  issue: ValidationIssue,
  lang: 'en' | 'ru' = 'en'
): string {
  return issue.message[lang] || issue.message.en;
}

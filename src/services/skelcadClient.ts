/**
 * SKELCAD Engine API Client
 *
 * Provides typed access to SKELCAD Engine services.
 * Replaces local workarounds (OpenSCAD, local calculations) with Engine API calls.
 */

import type {
  ExportSTLRequest,
  ExportSTLResponse,
  GenerateConnectorRequest,
  GenerateConnectorResponse,
  GenerateBOMRequest,
  BOMResponse,
  RodProfile,
  PrintabilityReport,
  Snapshot,
} from '../types';

// ============================================
// Auth Context (Dependency Injection)
// ============================================

/**
 * Auth context provider function type.
 * Services use this instead of importing stores directly.
 * See ADR-0001: services must not import stores.
 */
export type AuthContextProvider = () => { userId: string | null };

/**
 * Default auth context for development (no auth required).
 */
const DEFAULT_AUTH_CONTEXT: AuthContextProvider = () => ({ userId: null });

/**
 * Global auth context provider.
 * Set via configureAuthContext() at app initialization.
 */
let authContextProvider: AuthContextProvider = DEFAULT_AUTH_CONTEXT;

/**
 * Configure the auth context provider.
 * Call this once at app startup from the auth store initialization.
 *
 * @example
 * // In App.tsx or auth initialization:
 * import { configureAuthContext } from '@/services/skelcadClient';
 * import { useAuthStore } from '@/stores/authStore';
 *
 * configureAuthContext(() => ({
 *   userId: useAuthStore.getState().user?.id ?? null
 * }));
 */
export function configureAuthContext(provider: AuthContextProvider): void {
  authContextProvider = provider;
}

// ============================================
// Configuration
// ============================================

interface SkelcadClientConfig {
  baseUrl: string;
  timeout?: number;
}

const DEFAULT_CONFIG: SkelcadClientConfig = {
  baseUrl: import.meta.env.VITE_SKELCAD_URL || 'http://localhost:8080',
  timeout: 30000,
};

// ============================================
// Error Types
// ============================================

export class SkelcadError extends Error {
  constructor(
    message: string,
    public code: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'SkelcadError';
  }
}

// ============================================
// API Client
// ============================================

export class SkelcadClient {
  private config: SkelcadClientConfig;

  constructor(config: Partial<SkelcadClientConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.config.baseUrl}${endpoint}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      this.config.timeout
    );

    // Build headers with auth context if user is logged in
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    // Merge existing headers
    if (options.headers) {
      const existingHeaders = options.headers as Record<string, string>;
      Object.assign(headers, existingHeaders);
    }

    // Add SKELCAD auth headers (tenant/actor context)
    // Uses injected auth context provider (see ADR-0001)
    // In dev mode, use default tenant if no user is logged in
    const { userId } = authContextProvider();
    const DEV_TENANT_ID = 'dev-user';
    headers['x-tenant-id'] = userId || DEV_TENANT_ID;
    headers['x-actor-id'] = userId || DEV_TENANT_ID;

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new SkelcadError(
          error.message || `HTTP ${response.status}`,
          error.code || 'HTTP_ERROR',
          error.details
        );
      }

      return response.json();
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof SkelcadError) {
        throw error;
      }

      if (error instanceof Error && error.name === 'AbortError') {
        throw new SkelcadError('Request timeout', 'TIMEOUT');
      }

      throw new SkelcadError(
        'Failed to connect to SKELCAD Engine',
        'CONNECTION_ERROR',
        error
      );
    }
  }

  // ============================================
  // Project Operations
  // ============================================

  async createProject(name: string): Promise<{ projectId: string; branchId: string }> {
    return this.request('/api/v1/projects', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  }

  async getSnapshot(projectId: string, branchId: string): Promise<Snapshot> {
    return this.request(`/api/v1/projects/${projectId}/branches/${branchId}/snapshot`);
  }

  // ============================================
  // Connector Generation (REQ-002)
  // ============================================

  /**
   * Generate a connector for a single node.
   * Replaces local OpenSCAD generation in nodeprint1.
   */
  async generateConnector(
    request: GenerateConnectorRequest
  ): Promise<GenerateConnectorResponse> {
    return this.request('/api/v1/connectors/generate', {
      method: 'POST',
      body: JSON.stringify({
        snapshot_id: request.snapshotId,
        node_id: request.nodeId,
        core_config: {
          type: request.coreConfig.type,
          size: request.coreConfig.size,
          sides: request.coreConfig.sides,
          bionic_params: request.coreConfig.bionicParams,
        },
        ports: request.ports?.map((p) => ({
          direction: p.direction,
          rod: p.rod
            ? {
                type: p.rod.type,
                rod_profile_id: p.rod.rodProfileId,
                insertion_depth: p.rod.insertionDepth,
                grip_length: p.rod.gripLength,
                neck_length: p.rod.neckLength,
                clearance: p.rod.clearance,
                chamfer_entry: p.rod.chamferEntry,
              }
            : undefined,
          external: p.external
            ? {
                type: p.external.type,
                mount_diameter: p.external.mountDiameter,
                thread_spec: p.external.threadSpec,
              }
            : undefined,
          transition: p.transition,
        })),
        tolerance: request.tolerance,
      }),
    });
  }

  /**
   * Generate connectors for all nodes in a snapshot.
   * Returns results as they complete (streaming would be ideal).
   */
  async generateAllConnectors(
    snapshotId: string,
    nodeIds: string[],
    coreConfig: GenerateConnectorRequest['coreConfig'],
    tolerance: number
  ): Promise<GenerateConnectorResponse[]> {
    return this.request('/api/v1/connectors/generate-all', {
      method: 'POST',
      body: JSON.stringify({
        snapshot_id: snapshotId,
        node_ids: nodeIds,
        core_config: {
          type: coreConfig.type,
          size: coreConfig.size,
          sides: coreConfig.sides,
          bionic_params: coreConfig.bionicParams,
        },
        tolerance,
      }),
    });
  }

  // ============================================
  // STL Export (REQ-001)
  // ============================================

  /**
   * Export entities to STL format.
   * Replaces OpenSCAD → STL pipeline from nodeprint1.
   */
  async exportSTL(request: ExportSTLRequest): Promise<ExportSTLResponse> {
    const response = await this.request<{
      bundle?: { stl_by_entity: Record<string, string> };
      merged_stl?: string;
    }>('/api/v1/geometry/export-stl', {
      method: 'POST',
      body: JSON.stringify({
        snapshot_id: request.snapshotId,
        entity_ids: request.entityIds,
        format: request.format,
        options: request.options
          ? {
              linear_deflection: request.options.linearDeflection,
              angular_deflection: request.options.angularDeflection,
              merge_all: request.options.mergeAll,
            }
          : undefined,
      }),
    });

    // Convert base64 strings to ArrayBuffers
    if (response.bundle) {
      const stlByEntity: Record<string, ArrayBuffer> = {};
      for (const [id, base64] of Object.entries(response.bundle.stl_by_entity)) {
        stlByEntity[id] = base64ToArrayBuffer(base64);
      }
      return { bundle: { stlByEntity } };
    }

    if (response.merged_stl) {
      return { mergedStl: base64ToArrayBuffer(response.merged_stl) };
    }

    throw new SkelcadError('Invalid export response', 'INVALID_RESPONSE');
  }

  /**
   * Export a single connector to STL.
   * Convenience method for common use case.
   */
  async exportConnectorSTL(
    snapshotId: string,
    connectorId: string,
    quality: 'low' | 'medium' | 'high' = 'medium'
  ): Promise<ArrayBuffer> {
    const deflection = {
      low: 0.5,
      medium: 0.1,
      high: 0.05,
    }[quality];

    const response = await this.exportSTL({
      snapshotId,
      entityIds: [connectorId],
      format: 'binary',
      options: {
        linearDeflection: deflection,
        mergeAll: false,
      },
    });

    if (!response.bundle?.stlByEntity[connectorId]) {
      throw new SkelcadError(
        `No STL generated for connector ${connectorId}`,
        'NO_GEOMETRY'
      );
    }

    return response.bundle.stlByEntity[connectorId];
  }

  // ============================================
  // BOM Generation (REQ-003)
  // ============================================

  /**
   * Generate Bill of Materials with rod cut lengths.
   * Replaces local BOM calculation in nodeprint1.
   */
  async generateBOM(request: GenerateBOMRequest): Promise<BOMResponse> {
    const response = await this.request<{
      rod_cuts: Array<{
        edge_id: string;
        profile_id: string;
        profile_name: string;
        cut_length_mm: number;
        raw_length_mm: number;
        quantity: number;
      }>;
      summary: {
        total_cuts: number;
        by_profile: Record<string, { count: number; total_length: number }>;
      };
      optimization?: {
        stock_used: number;
        waste: number;
        cuts: Array<{ stock_length: number; cuts: number[]; waste: number }>;
      };
    }>('/api/v1/export/bom', {
      method: 'POST',
      body: JSON.stringify({
        snapshot_id: request.snapshotId,
        options: request.options
          ? {
              include_optimization: request.options.includeOptimization,
              stock_lengths: request.options.stockLengths,
            }
          : undefined,
      }),
    });

    return {
      rodCuts: response.rod_cuts.map((cut) => ({
        edgeId: cut.edge_id,
        profileId: cut.profile_id,
        profileName: cut.profile_name,
        cutLength: cut.cut_length_mm,
        rawLength: cut.raw_length_mm,
        quantity: cut.quantity,
      })),
      summary: {
        totalCuts: response.summary.total_cuts,
        byProfile: Object.fromEntries(
          Object.entries(response.summary.by_profile).map(([key, val]) => [
            key,
            { count: val.count, totalLength: val.total_length },
          ])
        ),
      },
      optimization: response.optimization
        ? {
            stockUsed: response.optimization.stock_used,
            waste: response.optimization.waste,
            cuts: response.optimization.cuts.map((c) => ({
              stockLength: c.stock_length,
              cuts: c.cuts,
              waste: c.waste,
            })),
          }
        : undefined,
    };
  }

  // ============================================
  // Rod Profiles (REQ-004)
  // ============================================

  /**
   * Get all available rod profiles from Engine KB.
   * Replaces hardcoded INITIAL_MATERIALS in nodeprint1.
   */
  async listProfiles(): Promise<RodProfile[]> {
    const response = await this.request<{
      profiles: Array<{
        id: string;
        name: string;
        name_ru?: string;
        shape: 'round' | 'square' | 'polygon';
        form: 'tube' | 'solid';
        outer_diameter: number;
        wall_thickness?: number;
        sides?: number;
        material_type?: string;
        color: string;
        max_stock_length: number;
        typical_stock_lengths?: number[];
        default_insertion_depth: number;
        default_connection_type: 'sleeve' | 'peg';
      }>;
    }>('/api/v1/kb/profiles');

    return response.profiles.map((p) => ({
      id: p.id,
      name: p.name,
      name_ru: p.name_ru,
      shape: p.shape,
      form: p.form,
      outer_diameter: p.outer_diameter,
      wall_thickness: p.wall_thickness,
      sides: p.sides,
      material_type: p.material_type as RodProfile['material_type'],
      color: p.color,
      max_stock_length: p.max_stock_length,
      typical_stock_lengths: p.typical_stock_lengths,
      default_insertion_depth: p.default_insertion_depth,
      default_connection_type: p.default_connection_type,
    }));
  }

  async getProfile(profileId: string): Promise<RodProfile> {
    return this.request(`/api/v1/kb/profiles/${profileId}`);
  }

  // ============================================
  // Printability Validation (REQ-005)
  // ============================================

  /**
   * Validate connector printability.
   * Checks for thin walls, overhangs, etc.
   */
  async validatePrintability(
    snapshotId: string,
    connectorId: string,
    printerConstraints?: {
      minWallThickness?: number;
      maxOverhangAngle?: number;
    }
  ): Promise<PrintabilityReport> {
    const response = await this.request<{
      is_printable: boolean;
      issues: Array<{
        type: string;
        severity: string;
        location?: { min: number[]; max: number[] };
        description: string;
      }>;
      suggestions: string[];
    }>('/api/v1/geometry/validate-printability', {
      method: 'POST',
      body: JSON.stringify({
        snapshot_id: snapshotId,
        connector_id: connectorId,
        constraints: printerConstraints
          ? {
              min_wall_thickness: printerConstraints.minWallThickness,
              max_overhang_angle: printerConstraints.maxOverhangAngle,
            }
          : undefined,
      }),
    });

    return {
      isPrintable: response.is_printable,
      issues: response.issues.map((issue) => ({
        type: issue.type as PrintabilityReport['issues'][0]['type'],
        severity: issue.severity as 'error' | 'warning',
        location: issue.location
          ? {
              min: issue.location.min as [number, number, number],
              max: issue.location.max as [number, number, number],
            }
          : undefined,
        description: issue.description,
      })),
      suggestions: response.suggestions,
    };
  }
}

// ============================================
// Utility Functions
// ============================================

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

// ============================================
// Singleton Instance
// ============================================

let clientInstance: SkelcadClient | null = null;

export function getSkelcadClient(): SkelcadClient {
  if (!clientInstance) {
    clientInstance = new SkelcadClient();
  }
  return clientInstance;
}

export function configureSkelcadClient(config: Partial<SkelcadClientConfig>): void {
  clientInstance = new SkelcadClient(config);
}

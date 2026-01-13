# Migration from nodeprint1 to Engine API

This document describes the migration from local workarounds in `nodeprint1/` to SKELCAD Engine API in `src/`.

## Overview

| Feature | nodeprint1 (workaround) | src/ (Engine API) |
|---------|-------------------------|-------------------|
| Connector generation | OpenSCAD code generation | `ConnectorService.GenerateConnector()` |
| STL export | SCAD file → OpenSCAD → STL | `GeometryService.ExportSTL()` |
| BOM calculation | Local math | `ExportService.GenerateBOM()` |
| Rod profiles | Hardcoded `INITIAL_MATERIALS` | `ProfileService.ListProfiles()` |
| Printability check | None | `GeometryService.ValidatePrintability()` |

## Files Created

```
src/
├── types/
│   └── index.ts              # TypeScript types for Engine API
├── services/
│   ├── skelcadClient.ts      # SKELCAD Engine API client
│   ├── connectorService.ts   # Connector generation via Engine
│   ├── exportService.ts      # STL export via Engine
│   ├── bomService.ts         # BOM generation via Engine
│   ├── profileService.ts     # Rod profiles from Engine KB
│   └── index.ts              # Barrel export
├── stores/
│   ├── projectStore.ts       # Zustand store with Engine integration
│   └── index.ts              # Barrel export
└── index.ts                  # Main entry point
```

## API Endpoints Used

Based on resolved ENGINE_REQUESTS:

### REQ-001: STL Export
```typescript
POST /api/v1/geometry/export-stl
{
  "snapshot_id": "...",
  "entity_ids": ["conn_1", "conn_2"],
  "format": "binary",
  "options": { "linear_deflection": 0.1 }
}
```

### REQ-002: Connector Generation
```typescript
POST /api/v1/connectors/generate
{
  "snapshot_id": "...",
  "node_id": "...",
  "core_config": { "type": "sphere", "size": 12 },
  "tolerance": 0.2
}
```

### REQ-003: BOM Generation
```typescript
POST /api/v1/export/bom
{
  "snapshot_id": "..."
}
```

### REQ-004: Rod Profiles
```typescript
GET /api/v1/kb/profiles
```

### REQ-005: Printability Validation
```typescript
POST /api/v1/geometry/validate-printability
{
  "snapshot_id": "...",
  "connector_id": "..."
}
```

## Migration Mapping

### Connector Generation

**Before (nodeprint1/exportService.ts):**
```typescript
// ~400 lines of OpenSCAD code generation
export const generateOpenSCAD = (state: GraphState): string => {
  // Manual CSG operations
  // getClusterCode(), getProfileCode(), etc.
}
```

**After (src/services/connectorService.ts):**
```typescript
export async function generateConnector(
  snapshotId: string,
  nodeId: string,
  params: ConnectorParams
): Promise<GenerateConnectorResponse> {
  const client = getSkelcadClient();
  return client.generateConnector({ snapshotId, nodeId, ...params });
}
```

### BOM Calculation

**Before (nodeprint1/exportService.ts):**
```typescript
// Manual calculation
const cutLength = Math.max(0, dist - (material.insertionDepth * 2));
```

**After (src/services/bomService.ts):**
```typescript
export async function generateBOM(snapshotId: string): Promise<BOMResponse> {
  const client = getSkelcadClient();
  return client.generateBOM({ snapshotId });
}
```

### Rod Profiles

**Before (nodeprint1/constants.ts):**
```typescript
export const INITIAL_MATERIALS = {
  straw: { name: 'Cocktail Straw', outerDimension: 6, ... },
  // hardcoded
};
```

**After (src/services/profileService.ts):**
```typescript
export async function getProfiles(): Promise<RodProfile[]> {
  const client = getSkelcadClient();
  return client.listProfiles();
}
```

### STL Export

**Before:**
1. Generate SCAD file
2. User opens in OpenSCAD
3. User manually exports STL

**After:**
```typescript
export async function exportConnectorSTL(
  snapshotId: string,
  connectorId: string
): Promise<{ blob: Blob; filename: string }> {
  const client = getSkelcadClient();
  const stlBuffer = await client.exportConnectorSTL(snapshotId, connectorId);
  return { blob: new Blob([stlBuffer]), filename: `connector_${connectorId}.stl` };
}
```

## Fallback Behavior

If Engine is unavailable, services fall back to:

1. **Profiles**: Use default profiles from `profileService.ts:getDefaultProfiles()`
2. **Connector preview**: Client-side geometry for UI only (not export-ready)
3. **BOM**: Not available without Engine

## Environment Variables

```env
VITE_SKELCAD_URL=http://localhost:8080
```

## Next Steps

1. Create UI components that use new services
2. Migrate viewport components (NodeMesh, EdgeMesh, ConnectorMesh)
3. Add error handling UI for Engine connection issues
4. Implement offline mode with local storage

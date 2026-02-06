# Constraint System API

## Overview

The NodePrint constraint system provides geometric constraints for Frame Mode. It follows a layered architecture:

```
┌─────────────────────────────────────────┐
│           UI Components                  │
│  (ConstraintPanel, ConstraintStatusBar) │
└─────────────────┬───────────────────────┘
                  │ use
                  ▼
┌─────────────────────────────────────────┐
│      ConstraintOrchestrator              │  ← Entry point for UI
│  (unified API, state management)         │
└───────┬─────────────────────┬───────────┘
        │ delegates           │ delegates
        ▼                     ▼
┌───────────────────┐  ┌──────────────────┐
│ constraintService │  │ constraintSolver │
│ (geometry, check) │  │ (DOF, conflicts) │
└───────────────────┘  └──────────────────┘
```

## Entry Point: ConstraintOrchestrator

UI components should use `ConstraintOrchestrator` for all constraint operations:

```typescript
import { ConstraintOrchestrator, type ConstraintSystemState } from '@/services';

const state: ConstraintSystemState = {
  nodes: projectStore.nodes,
  edges: projectStore.edges,
  constraints: projectStore.constraints,
};

// Analyze system
const analysis = ConstraintOrchestrator.analyze(state);
// Returns: { dof, status, conflictPairs, redundantIds, unsatisfiedIds }

// Check if constraint is satisfied
const satisfied = ConstraintOrchestrator.isSatisfied(constraint, state);

// Solve constraint system
const result = ConstraintOrchestrator.solve(state, { attemptSolve: true });

// Get suggested fixes
const fixes = ConstraintOrchestrator.getSuggestedFixes(state);

// Apply constraint to geometry
const { success, updatedNodes } = ConstraintOrchestrator.applyConstraint(
  'ALONG_X',
  [edgeId],
  state
);
```

## Service Layer Details

### constraintService

Low-level geometry validation and basic constraint application.

**Geometry Helpers:**
```typescript
distance(p1: Vector3, p2: Vector3): number
edgeDirection(edge: Edge, nodes: Record<string, Node>): Vector3 | null
dot(v1: Vector3, v2: Vector3): number
cross(v1: Vector3, v2: Vector3): Vector3
vectorLength(v: Vector3): number
normalize(v: Vector3): Vector3
angleBetweenVectors(v1: Vector3, v2: Vector3): number
```

**Validation (check*):**
```typescript
checkAlongX(edge: Edge, nodes: Record<string, Node>): boolean
checkAlongY(edge: Edge, nodes: Record<string, Node>): boolean
checkAlongZ(edge: Edge, nodes: Record<string, Node>): boolean
checkParallel(edge1: Edge, edge2: Edge, nodes: Record<string, Node>): boolean
checkPerpendicular(edge1: Edge, edge2: Edge, nodes: Record<string, Node>): boolean
checkEqualLength(edge1: Edge, edge2: Edge, nodes: Record<string, Node>): boolean
checkCoincident(node1: Node, node2: Node): boolean
checkMidpoint(node: Node, edge: Edge, nodes: Record<string, Node>): boolean
checkCollinear(edge1: Edge, edge2: Edge, nodes: Record<string, Node>): boolean
checkHorizontal(edge: Edge, nodes: Record<string, Node>): boolean
checkVertical(edge: Edge, nodes: Record<string, Node>): boolean
// ... and more
```

**State Predicates (is*):**
```typescript
isConstraintSatisfied(
  constraint: Constraint,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>
): boolean
```

**Application (apply*):**
```typescript
applyAlongX(fromPos: Vector3, toPos: Vector3): Vector3
applyAlongY(fromPos: Vector3, toPos: Vector3): Vector3
applyAlongZ(fromPos: Vector3, toPos: Vector3): Vector3
applyLength(fromPos: Vector3, toPos: Vector3, targetLength: number): Vector3
```

**Calculation (calculate*):**
```typescript
calculateEdgeLength(edge: Edge, nodes: Record<string, Node>): number
calculateAngleBetweenEdges(
  edge1: Edge,
  edge2: Edge,
  nodes: Record<string, Node>
): number | null
```

**Inference (infer*):**
```typescript
inferConstraintFromEdge(
  edge: Edge,
  nodes: Record<string, Node>,
  config: InferConstraintConfig
): GeometricConstraintType | null

inferEdgeConstraints(
  edge: Edge,
  nodes: Record<string, Node>,
  existingConstraints: Constraint[]
): Constraint[]
```

### constraintSolver

DOF calculation, conflict/redundancy detection, and iterative solving.

**DOF Calculation:**
```typescript
calculateDOF(
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  constraints: Record<string, Constraint>
): number

calculateNodeDOF(
  nodes: Record<string, Node>,
  constraints: Record<string, Constraint>
): Record<string, number>  // nodeId -> remaining DOF
```

**Conflict Detection:**
```typescript
checkConstraintConflict(
  c1: Constraint,
  c2: Constraint,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>
): boolean

findConflicts(
  constraints: Record<string, Constraint>,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>
): Array<[string, string]>  // pairs of conflicting constraint IDs
```

**Redundancy Detection:**
```typescript
isConstraintRedundant(
  constraint: Constraint,
  otherConstraints: Constraint[],
  nodes: Record<string, Node>,
  edges: Record<string, Edge>
): boolean

findRedundant(
  constraints: Record<string, Constraint>,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>
): string[]  // IDs of redundant constraints
```

**Iterative Solver:**
```typescript
runIterativeSolver(
  constraints: Record<string, Constraint>,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  fixedNodeIds?: string[]
): {
  nodes: Record<string, Node>;
  iterations: number;
  converged: boolean;
  finalError: number;
}
```

**Suggested Fixes:**
```typescript
generateSuggestedFixes(
  constraints: Record<string, Constraint>,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  conflicts: Array<[string, string]>,
  redundant: string[],
  violated: string[]
): ConstraintFix[]
```

**Full System Solver:**
```typescript
solveConstraintSystem(
  constraints: Record<string, Constraint>,
  nodes: Record<string, Node>,
  edges: Record<string, Edge>,
  options?: {
    attemptSolve?: boolean;
    maxIterations?: number;
  }
): ConstraintSolverResult & { solvedNodes?: Record<string, Node> }
```

## Naming Conventions

| Prefix | Purpose | Returns |
|--------|---------|---------|
| `check*` | Validate geometry against constraint | `boolean` |
| `is*` | Predicate about state | `boolean` |
| `calculate*` | Compute value | `number` or object |
| `find*` | Search for matching items | Array of IDs or pairs |
| `apply*` | Modify geometry | New position (`Vector3`) |
| `infer*` | Detect constraint from geometry | Type or `null` |
| `generate*` | Create suggestions | Array |
| `solve*` / `run*` | Execute solver | Result object |

## Constraint Types

Geometric constraints:
- `ALONG_X`, `ALONG_Y`, `ALONG_Z` - Edge aligned to axis
- `HORIZONTAL`, `VERTICAL` - Edge orientation
- `PARALLEL`, `PERPENDICULAR` - Edge relationships
- `EQUAL_LENGTH` - Two edges same length
- `COINCIDENT` - Two nodes at same position
- `MIDPOINT` - Node at edge midpoint
- `COLLINEAR` - Edges on same line
- `ON_PLANE`, `COPLANAR` - Plane constraints
- `SYMMETRIC` - Symmetry constraint
- `FIX_POSITION` - Lock node position

Dimensional constraints:
- `LENGTH`, `DISTANCE`, `DISTANCE_X/Y/Z` - Distance values
- `ANGLE`, `DIHEDRAL_ANGLE` - Angle values
- `RADIUS` - Arc radius

## System Status

The constraint system can be in one of three states:

| Status | DOF | Conflicts | Description |
|--------|-----|-----------|-------------|
| `under-constrained` | > 0 | None | System has free DOF |
| `well-constrained` | 0 | None | Fully constrained |
| `over-constrained` | Any | Yes | Conflicting constraints |

## Related Files

- `src/services/constraintOrchestrator.ts` - Unified API
- `src/services/constraintService.ts` - Geometry and validation
- `src/services/constraintSolver.ts` - DOF and solving
- `src/stores/constraintStore.ts` - UI state (settings, visibility)
- `src/types/constraints.ts` - Type definitions

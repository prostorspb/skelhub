# @nodeprint/geometry

3D geometry utilities for NodePrint frame structure designer.

## Installation

```bash
npm install @nodeprint/geometry
```

## Usage

```typescript
import {
  distance,
  normalize,
  dot,
  cross,
  edgeDirection,
  edgeLength,
} from '@nodeprint/geometry';

// Vector operations
const d = distance([0, 0, 0], [3, 4, 0]); // 5
const n = normalize([3, 4, 0]); // [0.6, 0.8, 0]
const angle = dot([1, 0, 0], [0, 1, 0]); // 0 (perpendicular)

// Edge operations
const dir = edgeDirection(edge, nodes);
const len = edgeLength(edge, nodes);
```

## API

### Vector Operations

| Function | Description |
|----------|-------------|
| `distance(p1, p2)` | Distance between two points |
| `length(v)` | Vector magnitude |
| `normalize(v)` | Unit vector |
| `dot(v1, v2)` | Dot product |
| `cross(v1, v2)` | Cross product |
| `add(v1, v2)` | Vector addition |
| `subtract(v1, v2)` | Vector subtraction |
| `scale(v, s)` | Scalar multiplication |
| `lerp(v1, v2, t)` | Linear interpolation |
| `angleBetween(v1, v2)` | Angle in radians |
| `projectOnto(v, onto)` | Vector projection |
| `isParallel(v1, v2)` | Check parallelism |
| `isPerpendicular(v1, v2)` | Check perpendicularity |

### Edge Operations

| Function | Description |
|----------|-------------|
| `edgeDirection(edge, nodes)` | Normalized direction vector |
| `edgeLength(edge, nodes)` | Edge length in mm |
| `edgeMidpoint(edge, nodes)` | Center point |
| `pointOnEdge(edge, nodes, t)` | Point at parameter t |
| `closestPointOnEdge(edge, nodes, point)` | Nearest point on edge |
| `distanceToEdge(edge, nodes, point)` | Distance from point to edge |

### Plane Operations

| Function | Description |
|----------|-------------|
| `planeFromPoints(p1, p2, p3)` | Create plane from 3 points |
| `projectOntoPlane(point, plane)` | Project point onto plane |
| `distanceToPlane(point, plane)` | Distance from point to plane |
| `isOnPlane(point, plane)` | Check if point on plane |
| `areCoplanar(points)` | Check if points are coplanar |
| `mirrorAcrossPlane(point, plane)` | Mirror point |
| `linePlaneIntersection(origin, dir, plane)` | Line-plane intersection |

## Constants

```typescript
import { ZERO, UNIT_X, UNIT_Y, UNIT_Z } from '@nodeprint/geometry';

ZERO   // [0, 0, 0]
UNIT_X // [1, 0, 0]
UNIT_Y // [0, 1, 0]
UNIT_Z // [0, 0, 1]
```

## License

MIT

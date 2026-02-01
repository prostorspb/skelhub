# @nodeprint/types

TypeScript types for NodePrint 3D frame structure designer.

## Installation

```bash
npm install @nodeprint/types
```

## Usage

```typescript
import {
  Node,
  Edge,
  Connector,
  Vector3,
  isHingeConnector,
  createNode,
} from '@nodeprint/types';

// Create a node
const node: Node = {
  id: 'n1',
  position: [100, 0, 50],
};

// Or use factory helper
const node2 = createNode([200, 0, 100]);

// Type guards for connectors
if (isHingeConnector(connector)) {
  console.log(connector.geometry.pinDiameter);
}
```

## Modules

Import specific modules for smaller bundles:

```typescript
// Geometry primitives
import { Vector3, BoundingBox } from '@nodeprint/types/geometry';

// Core entities
import { Node, Edge, RodProfile } from '@nodeprint/types/entities';

// Connector types
import { Connector, Port } from '@nodeprint/types/connectors';

// Constraint types
import { Constraint, ConstraintType } from '@nodeprint/types/constraints';

// Project types
import { ProjectData, ProjectMetadata } from '@nodeprint/types/project';
```

## Types Overview

### Geometry

- `Vector3` - 3D point/direction `[x, y, z]`
- `Quaternion` - Rotation `[x, y, z, w]`
- `BoundingBox` - Axis-aligned bounding box
- `PlaneDefinition` - Named or custom plane

### Entities

- `Node` - Point where edges meet
- `Edge` - Rod connecting two nodes
- `Panel` - Surface defined by node loop
- `RodProfile` - Rod specifications (diameter, material)

### Connectors

Four connector types with discriminated union:

- `rigid` - Fixed connections (standard and super-connectors)
- `arc` - Curved/fillet connections
- `hinge` - Rotational joints (1 DOF)
- `ball` - Ball joints (3 DOF)

```typescript
type ConnectorGeometry =
  | RigidConnectorGeometry   // kind: 'rigid'
  | ArcConnectorGeometry     // kind: 'arc'
  | HingeConnectorGeometry   // kind: 'hinge'
  | BallJointGeometry;       // kind: 'ball'
```

### Constraints

24 constraint types for parametric design:

- Geometric: `PARALLEL`, `PERPENDICULAR`, `COINCIDENT`, etc.
- Dimensional: `LENGTH`, `ANGLE`, `DISTANCE`, etc.

### Project

- `ProjectData` - Full project state
- `ProjectMetadata` - List view data
- `ConnectorConfig` - Global connector settings

## Type Guards

```typescript
import {
  isRigidConnector,
  isHingeConnector,
  isBallJointConnector,
  isGeometricConstraint,
  isDimensionalConstraint,
} from '@nodeprint/types';
```

## Factory Helpers

```typescript
import {
  createNode,
  createEdge,
  createRigidConnector,
  createHingeConnectorGeometry,
  createBallJointGeometry,
} from '@nodeprint/types';

const node = createNode([0, 0, 0]);
const edge = createEdge('n1', 'n2', 'skewer_4');
```

## Related Projects

- [NodePrint](https://github.com/nodeprint/nodeprint) - Main application
- [skel-engine](https://github.com/nodeprint/skel-engine) - Minimal editor engine

## License

MIT

/**
 * ConstraintIndicator
 *
 * Visual indicator showing constraints on edges and nodes.
 * Displays small icons at edge midpoints or node positions.
 *
 * Updated to use comprehensive constraint types from constraints.ts
 */

import { useMemo } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useProjectStore } from '../../stores/projectStore';
import { useConstraintStore } from '../../stores/constraintStore';
import type { Constraint } from '../../types';
import { CONSTRAINT_VISUALS } from '../../types/constraints';

interface EdgeConstraintProps {
  edgeId: string;
  midpoint: THREE.Vector3;
  constraints: Constraint[];
}

function EdgeConstraint({ midpoint, constraints }: EdgeConstraintProps) {
  if (constraints.length === 0) return null;

  // Get the first (primary) constraint for display
  const primaryConstraint = constraints[0];
  const config = CONSTRAINT_VISUALS[primaryConstraint.type];

  return (
    <Html position={midpoint} center style={{ pointerEvents: 'none' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '2px',
          background: 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(4px)',
          padding: '2px 6px',
          borderRadius: '6px',
          border: `2px solid ${config.color}`,
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
        }}
      >
        <span
          style={{
            fontSize: '12px',
            fontWeight: 800,
            color: config.color,
          }}
        >
          {config.icon}
        </span>
        {constraints.length > 1 && (
          <span
            style={{
              fontSize: '8px',
              fontWeight: 700,
              color: '#64748b',
              marginLeft: '2px',
            }}
          >
            +{constraints.length - 1}
          </span>
        )}
      </div>
    </Html>
  );
}

export function ConstraintIndicator() {
  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const constraints = useProjectStore((s) => s.constraints);
  const showConstraints = useConstraintStore((s) => s.showConstraints);

  // Calculate edge midpoints and their constraints
  const edgeConstraints = useMemo(() => {
    if (!showConstraints) return [];

    const result: Array<{
      edgeId: string;
      midpoint: THREE.Vector3;
      constraints: Constraint[];
    }> = [];

    for (const edge of Object.values(edges)) {
      const fromNode = nodes[edge.fromNode];
      const toNode = nodes[edge.toNode];

      if (!fromNode || !toNode) continue;

      // Find constraints for this edge
      const edgeConstraintsList = Object.values(constraints).filter((c) =>
        c.entityIds.includes(edge.id)
      );

      if (edgeConstraintsList.length === 0) continue;

      // Calculate midpoint
      const midpoint = new THREE.Vector3(
        (fromNode.position[0] + toNode.position[0]) / 2,
        (fromNode.position[1] + toNode.position[1]) / 2,
        (fromNode.position[2] + toNode.position[2]) / 2
      );

      result.push({
        edgeId: edge.id,
        midpoint,
        constraints: edgeConstraintsList,
      });
    }

    // Also find node constraints (COINCIDENT, FIX_POSITION, etc.)
    for (const node of Object.values(nodes)) {
      const nodeConstraintsList = Object.values(constraints).filter((c) =>
        c.entityIds.includes(node.id)
      );

      if (nodeConstraintsList.length === 0) continue;

      const position = new THREE.Vector3(
        node.position[0],
        node.position[1] + 5, // Slightly above node
        node.position[2]
      );

      result.push({
        edgeId: `node_${node.id}`,
        midpoint: position,
        constraints: nodeConstraintsList,
      });
    }

    return result;
  }, [nodes, edges, constraints, showConstraints]);

  if (!showConstraints || edgeConstraints.length === 0) return null;

  return (
    <>
      {edgeConstraints.map(({ edgeId, midpoint, constraints: edgeConsts }) => (
        <EdgeConstraint
          key={edgeId}
          edgeId={edgeId}
          midpoint={midpoint}
          constraints={edgeConsts}
        />
      ))}
    </>
  );
}

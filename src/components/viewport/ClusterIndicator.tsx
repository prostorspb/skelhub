/**
 * ClusterIndicator
 *
 * Visual indicator showing which nodes belong to the same cluster (super-connector).
 * Renders a semi-transparent hull or bounding shape around clustered nodes.
 */

import { useMemo } from 'react';
import * as THREE from 'three';
import { Line } from '@react-three/drei';
import type { Node } from '../../types';

interface ClusterIndicatorProps {
  cluster: string[];
  nodes: Record<string, Node>;
  isSelected: boolean;
}

export function ClusterIndicator({ cluster, nodes, isSelected }: ClusterIndicatorProps) {
  // Calculate centroid and bounding sphere
  const { centroid, radius, nodePositions } = useMemo(() => {
    if (cluster.length < 2) {
      return { centroid: [0, 0, 0] as [number, number, number], radius: 0, nodePositions: [] };
    }

    const positions = cluster
      .map((id) => nodes[id]?.position)
      .filter((p): p is [number, number, number] => p !== undefined);

    if (positions.length < 2) return { centroid: [0, 0, 0] as [number, number, number], radius: 0, nodePositions: [] };

    // Calculate centroid
    const centroid: [number, number, number] = [
      positions.reduce((sum, p) => sum + p[0], 0) / positions.length,
      positions.reduce((sum, p) => sum + p[1], 0) / positions.length,
      positions.reduce((sum, p) => sum + p[2], 0) / positions.length,
    ];

    // Calculate bounding radius
    const radius = Math.max(
      ...positions.map((p) => {
        const dx = p[0] - centroid[0];
        const dy = p[1] - centroid[1];
        const dz = p[2] - centroid[2];
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
      })
    );

    return { centroid, radius: radius + 5, nodePositions: positions };
  }, [cluster, nodes]);

  // Color based on selection
  const color = isSelected ? '#22c55e' : '#8b5cf6';

  // Create lines connecting nodes in cluster
  const linePoints = useMemo(() => {
    if (nodePositions.length < 2) return [];

    const points: THREE.Vector3[][] = [];
    for (let i = 0; i < nodePositions.length; i++) {
      for (let j = i + 1; j < nodePositions.length; j++) {
        points.push([
          new THREE.Vector3(...nodePositions[i]),
          new THREE.Vector3(...nodePositions[j]),
        ]);
      }
    }
    return points;
  }, [nodePositions]);

  // Only show indicator for multi-node clusters
  if (cluster.length < 2 || nodePositions.length < 2) return null;

  return (
    <group>
      {/* Bounding sphere indicator */}
      <mesh position={centroid}>
        <sphereGeometry args={[radius, 16, 16]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.08}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Wireframe sphere */}
      <lineSegments position={centroid}>
        <edgesGeometry args={[new THREE.SphereGeometry(radius, 8, 8)]} />
        <lineBasicMaterial color={color} transparent opacity={0.3} />
      </lineSegments>

      {/* Connection lines between clustered nodes */}
      {linePoints.map((points, i) => (
        <Line
          key={i}
          points={points}
          color={color}
          lineWidth={1}
          transparent
          opacity={0.5}
          dashed
          dashSize={3}
          gapSize={2}
        />
      ))}

      {/* Cluster label at centroid */}
      <sprite position={[centroid[0], centroid[1] + radius + 5, centroid[2]]} scale={[20, 10, 1]}>
        <spriteMaterial
          color={color}
          transparent
          opacity={0.6}
        />
      </sprite>
    </group>
  );
}

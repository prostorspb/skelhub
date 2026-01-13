/**
 * ConnectorMesh
 *
 * 3D visualization of a connector at a node.
 * Shows preview geometry while Engine generates actual mesh.
 */

import { useMemo } from 'react';
import * as THREE from 'three';
import { useUIStore, useProjectStore } from '../../stores';
import { generatePreviewGeometry } from '../../services';
import type { Node, Connector } from '../../types';

interface ConnectorMeshProps {
  node: Node;
  connector?: Connector;
}

export function ConnectorMesh({ node, connector }: ConnectorMeshProps) {
  const selection = useUIStore((s) => s.selection);
  const highlightedNodeIds = useUIStore((s) => s.highlightedNodeIds);

  const edges = useProjectStore((s) => s.edges);
  const nodes = useProjectStore((s) => s.nodes);
  const profiles = useProjectStore((s) => s.profiles);
  const connectorConfig = useProjectStore((s) => s.connectorConfig);

  const isSelected =
    (selection?.type === 'node' && selection.id === node.id) ||
    (selection?.type === 'connector' && connector && selection.id === connector.id);
  const isHighlighted = highlightedNodeIds.includes(node.id);

  // Get edges connected to this node
  const connectedEdges = useMemo(() => {
    return Object.values(edges).filter(
      (e) => e.fromNode === node.id || e.toNode === node.id
    );
  }, [edges, node.id]);

  // Generate preview geometry
  const preview = useMemo(() => {
    return generatePreviewGeometry(
      node,
      connectedEdges,
      nodes,
      profiles,
      connectorConfig.coreConfig
    );
  }, [node, connectedEdges, nodes, profiles, connectorConfig.coreConfig]);

  // Colors
  const coreColor = useMemo(() => {
    if (isSelected) return '#3b82f6'; // Blue
    if (isHighlighted) return '#22c55e'; // Green
    if (connector) return '#8b5cf6'; // Purple - has generated connector
    return '#6366f1'; // Indigo - preview only
  }, [isSelected, isHighlighted, connector]);

  const portColor = useMemo(() => {
    if (isSelected) return '#60a5fa';
    if (connector) return '#a78bfa';
    return '#818cf8';
  }, [isSelected, connector]);

  // Core geometry
  const coreGeometry = useMemo(() => {
    if (preview.type === 'box') {
      return new THREE.BoxGeometry(preview.size, preview.size, preview.size);
    }
    return new THREE.SphereGeometry(preview.size / 2, 24, 24);
  }, [preview.type, preview.size]);

  return (
    <group position={node.position}>
      {/* Core */}
      <mesh geometry={coreGeometry}>
        <meshStandardMaterial
          color={coreColor}
          roughness={0.3}
          metalness={0.4}
          transparent
          opacity={connector ? 0.9 : 0.6}
        />
      </mesh>

      {/* Ports (cylinders extending from core) */}
      {preview.ports.map((port, index) => (
        <PortCylinder
          key={index}
          direction={port.direction}
          length={port.length}
          radius={port.radius}
          color={portColor}
          hasConnector={!!connector}
        />
      ))}

      {/* Ring indicator for generated connectors */}
      {connector && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -preview.size / 2 - 1, 0]}>
          <ringGeometry args={[preview.size / 2 + 2, preview.size / 2 + 4, 32]} />
          <meshBasicMaterial color="#22c55e" transparent opacity={0.5} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}

// Port cylinder component
interface PortCylinderProps {
  direction: [number, number, number];
  length: number;
  radius: number;
  color: string;
  hasConnector: boolean;
}

function PortCylinder({ direction, length, radius, color, hasConnector }: PortCylinderProps) {
  // Calculate rotation to align cylinder with direction
  const quaternion = useMemo(() => {
    const dir = new THREE.Vector3(...direction);
    const up = new THREE.Vector3(0, 1, 0);
    const quat = new THREE.Quaternion();
    quat.setFromUnitVectors(up, dir);
    return quat;
  }, [direction]);

  // Position: half way along the direction
  const position = useMemo(() => {
    const halfLength = length / 2;
    return [
      direction[0] * halfLength,
      direction[1] * halfLength,
      direction[2] * halfLength,
    ] as [number, number, number];
  }, [direction, length]);

  return (
    <mesh position={position} quaternion={quaternion}>
      <cylinderGeometry args={[radius * 1.2, radius, length, 16]} />
      <meshStandardMaterial
        color={color}
        roughness={0.4}
        metalness={0.3}
        transparent
        opacity={hasConnector ? 0.85 : 0.5}
      />
    </mesh>
  );
}

/**
 * NodeMesh
 *
 * 3D representation of a node (vertex) in the frame.
 * Supports selection, drawing edges, and deletion.
 *
 * Uses context hooks for dependency injection.
 */

import { useRef, useState } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useEngineUI, useEngineProject } from '../../context';
import type { Node } from '@nodeprint/types';

interface NodeMeshProps {
  node: Node;
}

export function NodeMesh({ node }: NodeMeshProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  // UI state from context
  const selection = useEngineUI((s) => s.selection);
  const setSelection = useEngineUI((s) => s.setSelection);
  const clearSelection = useEngineUI((s) => s.clearSelection);
  const highlightedNodeIds = useEngineUI((s) => s.highlightedNodeIds);
  const activeTool = useEngineUI((s) => s.activeTool);

  // Project state from context
  const connectors = useEngineProject((s) => s.connectors);
  const addEdge = useEngineProject((s) => s.addEdge);
  const deleteNode = useEngineProject((s) => s.deleteNode);
  const profiles = useEngineProject((s) => s.profiles);

  const isSelected = selection?.type === 'node' && selection.id === node.id;
  const isHighlighted = highlightedNodeIds.includes(node.id);
  const hasConnector = Object.values(connectors).some((c) =>
    c.nodeIds.includes(node.id)
  );

  // Small node size for wireframe view
  const size = 4;

  // Get default profile ID
  const getDefaultProfileId = (): string => {
    const profileList = Object.values(profiles);
    return profileList.length > 0 ? profileList[0].id : 'default';
  };

  // Color based on state and tool - default red for wireframe look
  const getColor = () => {
    if (activeTool === 'delete' && hovered) return '#000000'; // Black for delete hover
    if (isSelected) return '#22c55e'; // Green when selected
    if (isHighlighted) return '#f59e0b'; // Amber when highlighted
    if (hovered) return '#ff6b6b'; // Lighter red on hover
    return '#c41e3a'; // Dark red (cardinal) default
  };

  // Handle click based on active tool
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();

    switch (activeTool) {
      case 'select':
        setSelection({ type: 'node', id: node.id });
        break;

      case 'draw':
        // If another node is selected, create edge between them
        if (selection?.type === 'node' && selection.id !== node.id) {
          const profileId = getDefaultProfileId();
          addEdge(selection.id, node.id, profileId);
        }
        // Select this node for next edge
        setSelection({ type: 'node', id: node.id });
        break;

      case 'delete':
        deleteNode(node.id);
        clearSelection();
        break;
    }
  };

  // Cursor based on tool
  const getCursor = () => {
    switch (activeTool) {
      case 'delete':
        return 'pointer';
      case 'draw':
        return 'crosshair';
      default:
        return 'pointer';
    }
  };

  return (
    <mesh
      ref={meshRef}
      position={node.position as [number, number, number]}
      onClick={handleClick}
      onPointerOver={() => {
        setHovered(true);
        document.body.style.cursor = getCursor();
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      <sphereGeometry args={[size, 16, 16]} />
      <meshStandardMaterial
        color={getColor()}
        roughness={0.4}
        metalness={0.3}
        transparent={!isSelected && !hasConnector}
        opacity={isSelected || hasConnector ? 1 : 0.8}
      />
    </mesh>
  );
}

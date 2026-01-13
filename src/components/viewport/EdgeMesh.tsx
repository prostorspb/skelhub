/**
 * EdgeMesh
 *
 * 3D representation of an edge (rod) in the frame.
 * Wireframe style: thin blue lines.
 */

import { useState, useMemo } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { useUIStore, useProjectStore } from '../../stores';
import type { Node, Edge, RodProfile } from '../../types';

interface EdgeMeshProps {
  edge: Edge;
  fromNode: Node;
  toNode: Node;
  profile?: RodProfile;
}

export function EdgeMesh({ edge, fromNode, toNode }: EdgeMeshProps) {
  const [hovered, setHovered] = useState(false);

  const selection = useUIStore((s) => s.selection);
  const setSelection = useUIStore((s) => s.setSelection);
  const clearSelection = useUIStore((s) => s.clearSelection);
  const setFocusTarget = useUIStore((s) => s.setFocusTarget);
  const activeTool = useUIStore((s) => s.activeTool);

  const deleteEdge = useProjectStore((s) => s.deleteEdge);

  const isSelected = selection?.type === 'edge' && selection.id === edge.id;

  // Line points
  const points = useMemo(() => {
    return [fromNode.position, toNode.position] as [
      [number, number, number],
      [number, number, number]
    ];
  }, [fromNode.position, toNode.position]);

  // Color based on state - wireframe blue style
  const getColor = () => {
    if (activeTool === 'delete' && hovered) return '#ef4444'; // Red for delete
    if (isSelected) return '#22c55e'; // Green when selected
    if (hovered) return '#60a5fa'; // Lighter blue on hover
    return '#5b9bd5'; // Steel blue default (like in the image)
  };

  // Line width
  const lineWidth = isSelected ? 3 : hovered ? 2.5 : 2;

  // Handle click based on active tool
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();

    switch (activeTool) {
      case 'select':
        setSelection({ type: 'edge', id: edge.id });
        break;

      case 'delete':
        deleteEdge(edge.id);
        clearSelection();
        break;
    }
  };

  // Handle double-click to open editor
  const handleDoubleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (activeTool === 'select') {
      setFocusTarget({ type: 'edge', id: edge.id });
    }
  };

  return (
    <Line
      points={points}
      color={getColor()}
      lineWidth={lineWidth}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    />
  );
}

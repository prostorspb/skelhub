/**
 * GroundPlane
 *
 * Invisible plane for capturing clicks to create nodes.
 * Only active when draw tool is selected.
 */

import { useRef } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useUIStore, useProjectStore } from '../../stores';
import type { Vector3 } from '../../types';

export function GroundPlane() {
  const meshRef = useRef<THREE.Mesh>(null);

  const activeTool = useUIStore((s) => s.activeTool);
  const gridSnap = useUIStore((s) => s.gridSnap);
  const selection = useUIStore((s) => s.selection);
  const setSelection = useUIStore((s) => s.setSelection);
  const clearSelection = useUIStore((s) => s.clearSelection);
  const activeProfileId = useUIStore((s) => s.activeProfileId);

  const addNode = useProjectStore((s) => s.addNode);
  const addEdge = useProjectStore((s) => s.addEdge);
  const profiles = useProjectStore((s) => s.profiles);

  // Snap position to grid
  const snapToGrid = (pos: THREE.Vector3): Vector3 => {
    if (gridSnap <= 0) {
      return [pos.x, pos.y, pos.z];
    }
    return [
      Math.round(pos.x / gridSnap) * gridSnap,
      Math.round(pos.y / gridSnap) * gridSnap,
      Math.round(pos.z / gridSnap) * gridSnap,
    ];
  };

  // Get profile ID (active or first available)
  const getProfileId = (): string => {
    if (activeProfileId && profiles[activeProfileId]) {
      return activeProfileId;
    }
    const profileList = Object.values(profiles);
    return profileList.length > 0 ? profileList[0].id : 'default';
  };

  // Handle click on ground plane
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();

    if (activeTool !== 'draw') {
      // In select mode, clicking on ground clears selection
      if (activeTool === 'select') {
        clearSelection();
      }
      return;
    }

    // Get intersection point
    const point = e.point;
    const snappedPos = snapToGrid(point);

    // If we have a node selected, create edge to new node
    if (selection?.type === 'node') {
      const fromNodeId = selection.id;
      const newNodeId = addNode(snappedPos);
      const profileId = getProfileId();
      addEdge(fromNodeId, newNodeId, profileId);
      // Select the new node to continue drawing
      setSelection({ type: 'node', id: newNodeId });
    } else {
      // Create new node
      const nodeId = addNode(snappedPos);
      setSelection({ type: 'node', id: nodeId });
    }
  };

  return (
    <mesh
      ref={meshRef}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0, 0]}
      onClick={handleClick}
      visible={false}
    >
      <planeGeometry args={[2000, 2000]} />
      <meshBasicMaterial transparent opacity={0} side={THREE.DoubleSide} />
    </mesh>
  );
}

/**
 * DraggableNode
 *
 * Node mesh with drag support for repositioning.
 * Dragging works on XZ plane (horizontal).
 */

import { useRef, useState, useCallback } from 'react';
import { ThreeEvent, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useUIStore, useProjectStore } from '../../stores';
import type { Node, Vector3 } from '../../types';

interface DraggableNodeProps {
  node: Node;
}

export function DraggableNode({ node }: DraggableNodeProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragPlaneRef = useRef<THREE.Plane>(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));

  const { camera, gl } = useThree();

  const selection = useUIStore((s) => s.selection);
  const setSelection = useUIStore((s) => s.setSelection);
  const clearSelection = useUIStore((s) => s.clearSelection);
  const setFocusTarget = useUIStore((s) => s.setFocusTarget);
  const highlightedNodeIds = useUIStore((s) => s.highlightedNodeIds);
  const activeTool = useUIStore((s) => s.activeTool);
  const activeModule = useUIStore((s) => s.activeModule);
  const gridSnap = useUIStore((s) => s.gridSnap);
  const activeProfileId = useUIStore((s) => s.activeProfileId);

  const connectorConfig = useProjectStore((s) => s.connectorConfig);
  const connectors = useProjectStore((s) => s.connectors);
  const addEdge = useProjectStore((s) => s.addEdge);
  const deleteNode = useProjectStore((s) => s.deleteNode);
  const moveNode = useProjectStore((s) => s.moveNode);
  const profiles = useProjectStore((s) => s.profiles);

  const isSelected = selection?.type === 'node' && selection.id === node.id;
  const isHighlighted = highlightedNodeIds.includes(node.id);
  const hasConnector = Object.values(connectors).some((c) =>
    c.nodeIds.includes(node.id)
  );

  // In frame mode: small dots (2mm radius), in other modes: connector size
  const isFrameMode = activeModule === 'frame';
  const size = isFrameMode ? 2 : connectorConfig.coreConfig.size / 2;

  // Get profile ID (active or first available)
  const getProfileId = (): string => {
    if (activeProfileId && profiles[activeProfileId]) {
      return activeProfileId;
    }
    const profileList = Object.values(profiles);
    return profileList.length > 0 ? profileList[0].id : 'default';
  };

  // Snap position to grid
  const snapToGrid = useCallback((pos: THREE.Vector3): Vector3 => {
    if (gridSnap <= 0) {
      return [pos.x, pos.y, pos.z];
    }
    return [
      Math.round(pos.x / gridSnap) * gridSnap,
      Math.round(pos.y / gridSnap) * gridSnap,
      Math.round(pos.z / gridSnap) * gridSnap,
    ];
  }, [gridSnap]);

  // Get intersection point with drag plane
  const getIntersectionPoint = useCallback((e: ThreeEvent<PointerEvent>): THREE.Vector3 | null => {
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2(
      (e.nativeEvent.clientX / gl.domElement.clientWidth) * 2 - 1,
      -(e.nativeEvent.clientY / gl.domElement.clientHeight) * 2 + 1
    );
    raycaster.setFromCamera(mouse, camera);

    const intersection = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(dragPlaneRef.current, intersection)) {
      return intersection;
    }
    return null;
  }, [camera, gl]);

  // Color based on state, tool, and mode
  const getColor = () => {
    if (isDragging) return '#10b981'; // Emerald when dragging
    if (activeTool === 'delete' && hovered) return '#ef4444';
    if (isSelected) return '#3b82f6';
    if (isHighlighted) return '#22c55e';

    // In frame mode: red dots by default
    if (isFrameMode) {
      if (hovered) return '#f59e0b';
      return '#ef4444'; // Red
    }

    if (hasConnector) return '#8b5cf6';
    if (hovered) return '#f59e0b';
    return '#64748b';
  };

  // Handle pointer down - start drag or handle tool action
  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();

    if (activeTool === 'select') {
      setSelection({ type: 'node', id: node.id });

      // Start drag
      setIsDragging(true);

      // Set drag plane at node's Y level
      dragPlaneRef.current.setFromNormalAndCoplanarPoint(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(...node.position)
      );

      // Capture pointer
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } else if (activeTool === 'draw') {
      if (selection?.type === 'node' && selection.id !== node.id) {
        const profileId = getProfileId();
        addEdge(selection.id, node.id, profileId);
      }
      setSelection({ type: 'node', id: node.id });
    } else if (activeTool === 'delete') {
      deleteNode(node.id);
      clearSelection();
    }
  };

  // Handle pointer move - drag node
  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!isDragging || activeTool !== 'select') return;

    const point = getIntersectionPoint(e);
    if (point) {
      const snappedPos = snapToGrid(point);
      moveNode(node.id, snappedPos);
    }
  };

  // Handle pointer up - end drag
  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (isDragging) {
      setIsDragging(false);
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    }
  };

  // Cursor based on tool and state
  const getCursor = () => {
    if (isDragging) return 'grabbing';
    if (activeTool === 'select' && hovered) return 'grab';
    if (activeTool === 'delete') return 'pointer';
    if (activeTool === 'draw') return 'crosshair';
    return 'pointer';
  };

  // Handle double-click to open editor
  const handleDoubleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (activeTool === 'select') {
      setFocusTarget({ type: 'node', id: node.id });
    }
  };

  return (
    <mesh
      ref={meshRef}
      position={node.position}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onDoubleClick={handleDoubleClick}
      onPointerOver={() => {
        setHovered(true);
        document.body.style.cursor = getCursor();
      }}
      onPointerOut={() => {
        if (!isDragging) {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }
      }}
    >
      <sphereGeometry args={[size, 16, 16]} />
      <meshStandardMaterial
        color={getColor()}
        roughness={isFrameMode ? 0.8 : 0.4}
        metalness={isFrameMode ? 0.1 : 0.3}
        transparent={false}
        opacity={1}
      />
    </mesh>
  );
}

/**
 * DraggableNode
 *
 * Node mesh with drag support for repositioning.
 * Dragging works on the current draw plane (XZ, XY, or YZ).
 */

import { useRef, useState, useCallback, useMemo } from 'react';
import { ThreeEvent, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useShallow } from 'zustand/react/shallow';
import { useUIStore, type DrawPlane } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import type { Node, Vector3, FrameLayer } from '../../types';

// Reusable objects to avoid GC pressure
const _raycaster = new THREE.Raycaster();
const _mouse = new THREE.Vector2();
const _intersection = new THREE.Vector3();

// Layer colors for skeleton visualization
const LAYER_COLORS: Record<FrameLayer, string> = {
  skeleton: '#ff6b6b',  // Red for spine
  bridge: '#ffd93d',    // Yellow for ribs
  shell: '#ef4444',     // Red for shell (default node color)
};

// Plane normals for dragging
const PLANE_NORMALS: Record<DrawPlane, THREE.Vector3> = {
  XZ: new THREE.Vector3(0, 1, 0),
  XY: new THREE.Vector3(0, 0, 1),
  YZ: new THREE.Vector3(1, 0, 0),
};

// Which axes to snap for each plane
const SNAP_AXES: Record<DrawPlane, [number, number, number]> = {
  XZ: [1, 0, 1],
  XY: [1, 1, 0],
  YZ: [0, 1, 1],
};

interface DraggableNodeProps {
  node: Node;
}

export function DraggableNode({ node }: DraggableNodeProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragPlaneRef = useRef<THREE.Plane>(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));

  const { camera, gl } = useThree();

  // Combined UI store selector with shallow comparison
  const {
    selection,
    setSelection,
    clearSelection,
    highlightedNodeIds,
    activeTool,
    activeModule,
    gridSnap,
    activeProfileId,
    drawPlane,
    isManipulatorHovered,
    filletRadius,
  } = useUIStore(
    useShallow((s) => ({
      selection: s.selection,
      setSelection: s.setSelection,
      clearSelection: s.clearSelection,
      highlightedNodeIds: s.highlightedNodeIds,
      activeTool: s.activeTool,
      activeModule: s.activeModule,
      gridSnap: s.gridSnap,
      activeProfileId: s.activeProfileId,
      drawPlane: s.drawPlane,
      isManipulatorHovered: s.isManipulatorHovered,
      filletRadius: s.filletRadius,
    }))
  );

  // Get snap axes for current plane
  const snapAxes = useMemo(() => SNAP_AXES[drawPlane], [drawPlane]);

  // Combined project store selector with shallow comparison
  const {
    connectors,
    nodes,
    addEdge,
    deleteNode,
    moveNode,
    profiles,
    applyFillet,
  } = useProjectStore(
    useShallow((s) => ({
      connectors: s.connectors,
      nodes: s.nodes,
      addEdge: s.addEdge,
      deleteNode: s.deleteNode,
      moveNode: s.moveNode,
      profiles: s.profiles,
      applyFillet: s.applyFillet,
    }))
  );

  const isSelected = selection?.type === 'node' && selection.id === node.id;

  // Check if click would be in manipulator zone of currently selected node
  const isInSelectedNodeManipulatorZone = useMemo(() => {
    if (!selection || selection.type !== 'node' || selection.id === node.id) {
      return false;
    }
    const selectedNode = nodes[selection.id];
    if (!selectedNode) return false;

    const thisPos = new THREE.Vector3(...node.position);
    const selectedPos = new THREE.Vector3(...selectedNode.position);
    const distance = thisPos.distanceTo(selectedPos);
    // If this node is within manipulator zone of selected node
    return distance < 120;
  }, [selection, nodes, node.id, node.position]);
  const isHighlighted = highlightedNodeIds.includes(node.id);
  const hasConnector = Object.values(connectors).some((c) =>
    c.nodeIds.includes(node.id)
  );

  // In frame mode: visible dots; in builder/studio: invisible (ConnectorMesh handles visualization)
  const isFrameMode = activeModule === 'frame';
  const showVisual = isFrameMode; // Only show dot in frame mode
  const visualSize = 4; // Small dot (4mm radius)
  const hitboxSize = 8; // Larger hitbox for easier clicking

  // Get profile ID (active or first available)
  const getProfileId = (): string => {
    if (activeProfileId && profiles[activeProfileId]) {
      return activeProfileId;
    }
    const profileList = Object.values(profiles);
    return profileList.length > 0 ? profileList[0].id : 'default';
  };

  // Snap position to grid (only on active plane axes)
  const snapToGrid = useCallback((pos: THREE.Vector3): Vector3 => {
    if (gridSnap <= 0) {
      return [pos.x, pos.y, pos.z];
    }
    const [snapX, snapY, snapZ] = snapAxes;
    return [
      snapX ? Math.round(pos.x / gridSnap) * gridSnap : pos.x,
      snapY ? Math.round(pos.y / gridSnap) * gridSnap : pos.y,
      snapZ ? Math.round(pos.z / gridSnap) * gridSnap : pos.z,
    ];
  }, [gridSnap, snapAxes]);

  // Get intersection point with drag plane
  const getIntersectionPoint = useCallback((e: ThreeEvent<PointerEvent>): THREE.Vector3 | null => {
    _mouse.set(
      (e.nativeEvent.clientX / gl.domElement.clientWidth) * 2 - 1,
      -(e.nativeEvent.clientY / gl.domElement.clientHeight) * 2 + 1
    );
    _raycaster.setFromCamera(_mouse, camera);

    if (_raycaster.ray.intersectPlane(dragPlaneRef.current, _intersection)) {
      return _intersection.clone();
    }
    return null;
  }, [camera, gl]);

  // Get layer-specific base color
  const nodeLayer = node.layer || 'shell';
  const layerColor = LAYER_COLORS[nodeLayer];

  // Color based on state, tool, and mode
  const getColor = () => {
    if (isDragging) return '#10b981'; // Emerald when dragging
    if (activeTool === 'delete' && hovered) return '#ef4444';
    if (activeTool === 'fillet' && hovered) return '#22c55e'; // Green for fillet preview
    if (isSelected) return '#3b82f6';
    if (isHighlighted) return '#22c55e';

    // In frame mode: layer-specific colors
    if (isFrameMode) {
      if (hovered) return '#f59e0b';
      return layerColor; // Use layer color instead of always red
    }

    if (hasConnector) return '#8b5cf6';
    if (hovered) return '#f59e0b';
    return '#64748b';
  };

  // Handle pointer down - start drag or handle tool action
  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();

    // Ignore if cursor is over manipulator or this node is in manipulator zone of selected node
    if (isManipulatorHovered || isInSelectedNodeManipulatorZone) {
      return;
    }

    // In Builder mode - only selection, no dragging
    if (activeModule === 'builder') {
      setSelection({ type: 'node', id: node.id });
      return;
    }

    if (activeTool === 'select') {
      setSelection({ type: 'node', id: node.id });

      // Start drag (only in Frame mode)
      setIsDragging(true);

      // Set drag plane based on current draw plane
      const planeNormal = PLANE_NORMALS[drawPlane].clone();
      dragPlaneRef.current.setFromNormalAndCoplanarPoint(
        planeNormal,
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
    } else if (activeTool === 'fillet') {
      // Apply fillet to all edges at this node
      applyFillet(node.id, filletRadius);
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
    if (activeTool === 'fillet') return 'pointer';
    return 'pointer';
  };

  // Handle click - ensure selection persists
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    // Ignore if cursor is over manipulator or in manipulator zone
    if (isManipulatorHovered || isInSelectedNodeManipulatorZone) {
      return;
    }
    // Re-set selection on click to ensure it persists after pointer events
    if (activeTool === 'select') {
      setSelection({ type: 'node', id: node.id });
    }
  };

  // Handle double-click to open editor
  // Temporarily disabled due to crash - TODO: investigate
  const handleDoubleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    // Disabled for now
    // if (activeTool === 'select') {
    //   setFocusTarget({ type: 'node', id: node.id });
    // }
  };

  return (
    <group position={node.position}>
      {/* Visual sphere - only visible in frame mode */}
      {showVisual && (
        <mesh ref={meshRef}>
          <sphereGeometry args={[visualSize, 16, 16]} />
          <meshStandardMaterial
            color={getColor()}
            roughness={0.8}
            metalness={0.1}
          />
        </mesh>
      )}

      {/* Invisible hitbox for reliable clicking (larger than visual) */}
      {isFrameMode && (
        <mesh
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onClick={handleClick}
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
          <sphereGeometry args={[hitboxSize, 8, 8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* Non-frame mode: use visual mesh for events */}
      {!isFrameMode && (
        <mesh
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onClick={handleClick}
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
          <sphereGeometry args={[visualSize, 16, 16]} />
          <meshBasicMaterial transparent opacity={0} />
        </mesh>
      )}
    </group>
  );
}

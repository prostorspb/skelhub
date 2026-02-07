/**
 * TriadManipulator
 *
 * 3D axis gizmo (Fusion 360 style) for axis-constrained node movement.
 * Shows RGB arrows at selected node for X/Y/Z axis dragging.
 */

import { useRef, useState, useCallback } from 'react';
import { useThree, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';

// Reusable objects to avoid GC pressure
const _raycaster = new THREE.Raycaster();
const _mouse = new THREE.Vector2();

// Axis configuration
const AXES = [
  { axis: 'X', direction: new THREE.Vector3(1, 0, 0), color: '#ef4444' }, // Red
  { axis: 'Y', direction: new THREE.Vector3(0, 1, 0), color: '#22c55e' }, // Green
  { axis: 'Z', direction: new THREE.Vector3(0, 0, 1), color: '#3b82f6' }, // Blue
] as const;

type AxisType = 'X' | 'Y' | 'Z';

interface AxisHandleProps {
  position: THREE.Vector3;
  direction: THREE.Vector3;
  color: string;
  axis: AxisType;
  onDragStart: (axis: AxisType) => void;
  onDrag: (axis: AxisType, delta: number) => void;
  onDragEnd: () => void;
  isDraggingOther: boolean;
  scale: number;
}

function AxisHandle({
  position,
  direction,
  color,
  axis,
  onDragStart,
  onDrag,
  onDragEnd,
  isDraggingOther,
  scale,
}: AxisHandleProps) {
  const [hovered, setHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const lastPointRef = useRef<THREE.Vector3 | null>(null);
  const dragLineRef = useRef<THREE.Line3 | null>(null);

  const { camera, gl } = useThree();

  // Calculate handle position (offset from center)
  // Start handles outside the node sphere (offset by ~20 units to clear typical node size)
  const nodeOffset = 20 * scale;
  const handleLength = 40 * scale;
  const coneLength = 10 * scale;
  const lineStart = position.clone().add(direction.clone().multiplyScalar(nodeOffset));
  const lineEnd = position.clone().add(direction.clone().multiplyScalar(nodeOffset + handleLength));
  const conePosition = lineEnd.clone().add(direction.clone().multiplyScalar(coneLength / 2));

  // Create rotation for cone to point along axis
  const quaternion = new THREE.Quaternion();
  quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);

  // Project mouse position to axis line
  const getProjectedPoint = useCallback((evt: ThreeEvent<PointerEvent>): number | null => {
    if (!dragLineRef.current) return null;

    _mouse.set(
      (evt.nativeEvent.clientX / gl.domElement.clientWidth) * 2 - 1,
      -(evt.nativeEvent.clientY / gl.domElement.clientHeight) * 2 + 1
    );
    _raycaster.setFromCamera(_mouse, camera);

    // Find closest point on axis line to ray
    const ray = _raycaster.ray;
    const lineDir = direction.clone();

    // Using closest point between two lines algorithm
    const w0 = ray.origin.clone().sub(position);
    const a = ray.direction.dot(ray.direction);
    const b = ray.direction.dot(lineDir);
    const c = lineDir.dot(lineDir);
    const d = ray.direction.dot(w0);
    const lineDotW0 = lineDir.dot(w0);

    const denom = a * c - b * b;
    if (Math.abs(denom) < 0.0001) return null;

    const s = (a * lineDotW0 - b * d) / denom;

    return s; // Distance along axis
  }, [camera, gl, direction, position]);

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    console.log('[TriadManipulator] pointerDown on axis:', axis);
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();
    setIsDragging(true);
    onDragStart(axis);

    // Create infinite line along axis for dragging
    dragLineRef.current = new THREE.Line3(
      position.clone().sub(direction.clone().multiplyScalar(10000)),
      position.clone().add(direction.clone().multiplyScalar(10000))
    );

    const s = getProjectedPoint(e);
    if (s !== null) {
      lastPointRef.current = position.clone().add(direction.clone().multiplyScalar(s));
    }

    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!isDragging || !lastPointRef.current) return;

    const s = getProjectedPoint(e);
    if (s !== null) {
      const currentPoint = position.clone().add(direction.clone().multiplyScalar(s));
      const delta = currentPoint.clone().sub(lastPointRef.current);
      const axisDelta = delta.dot(direction);

      console.log('[TriadManipulator] drag axis:', axis, 'delta:', axisDelta);
      onDrag(axis, axisDelta);
      lastPointRef.current = currentPoint;
    }
  };

  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();
    if (isDragging) {
      setIsDragging(false);
      onDragEnd();
      lastPointRef.current = null;
      dragLineRef.current = null;
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    }
  };

  // Don't render if another axis is being dragged
  if (isDraggingOther && !isDragging) {
    return null;
  }

  const opacity = isDragging ? 1 : hovered ? 0.9 : 0.7;

  // Line mid-point and rotation
  const lineMid = lineStart.clone().add(lineEnd).multiplyScalar(0.5);
  const lineQuaternion = new THREE.Quaternion();
  lineQuaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);

  // Block click from propagating to elements behind
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();
  };

  // Common event handlers for all interactive parts
  const pointerHandlers = {
    onPointerDown: handlePointerDown,
    onPointerMove: handlePointerMove,
    onPointerUp: handlePointerUp,
    onClick: handleClick,
    onPointerOver: () => {
      setHovered(true);
      document.body.style.cursor = 'grab';
    },
    onPointerOut: () => {
      if (!isDragging) {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }
    },
  };

  return (
    <group renderOrder={1000}>
      {/* Axis line as thin cylinder */}
      <mesh
        position={lineMid}
        quaternion={lineQuaternion}
        renderOrder={1000}
        {...pointerHandlers}
      >
        <cylinderGeometry args={[1.5 * scale, 1.5 * scale, handleLength, 6]} />
        <meshStandardMaterial
          color={color}
          transparent
          opacity={opacity}
          roughness={0.5}
          metalness={0.3}
          depthTest={false}
        />
      </mesh>

      {/* Arrow cone */}
      <mesh
        position={conePosition}
        quaternion={quaternion}
        renderOrder={1001}
        {...pointerHandlers}
      >
        <coneGeometry args={[5 * scale, coneLength, 12]} />
        <meshStandardMaterial
          color={color}
          transparent
          opacity={opacity}
          roughness={0.3}
          metalness={0.5}
          depthTest={false}
        />
      </mesh>

      {/* Larger hitbox for easier grabbing - starts from node center */}
      <mesh
        position={position.clone().add(direction.clone().multiplyScalar(40))}
        quaternion={lineQuaternion}
        renderOrder={999}
        {...pointerHandlers}
      >
        <cylinderGeometry args={[20, 20, 80, 8]} />
        <meshBasicMaterial transparent opacity={0} depthTest={false} depthWrite={false} />
      </mesh>
    </group>
  );
}

export function TriadManipulator() {
  const [draggingAxis, setDraggingAxis] = useState<AxisType | null>(null);
  const nodePositionRef = useRef<THREE.Vector3>(new THREE.Vector3());

  const { camera } = useThree();

  const selection = useUIStore((s) => s.selection);
  const activeTool = useUIStore((s) => s.activeTool);
  const activeModule = useUIStore((s) => s.activeModule);
  const gridSnap = useUIStore((s) => s.gridSnap);
  const setManipulatorHovered = useUIStore((s) => s.setManipulatorHovered);

  const nodes = useProjectStore((s) => s.nodes);
  const moveNode = useProjectStore((s) => s.moveNode);

  // Only show for selected nodes in frame mode with select tool
  // In builder mode, we don't allow node manipulation
  if (
    !selection ||
    selection.type !== 'node' ||
    activeTool !== 'select' ||
    activeModule !== 'frame'
  ) {
    return null;
  }

  const selectedNode = nodes[selection.id];
  if (!selectedNode) return null;

  const nodePosition = new THREE.Vector3(...selectedNode.position);

  // Scale based on camera distance for consistent screen size
  const cameraDistance = camera.position.distanceTo(nodePosition);
  const scale = Math.max(0.5, Math.min(2.0, cameraDistance / 150));
  console.log('[TriadManipulator] cameraDistance:', cameraDistance, 'scale:', scale);

  const handleDragStart = (axis: AxisType) => {
    setDraggingAxis(axis);
    nodePositionRef.current.copy(nodePosition);
  };

  const handleDrag = (axis: AxisType, delta: number) => {
    if (Math.abs(delta) < 0.001) return;

    // Update raw position along axis (accumulate delta)
    const newPosition = nodePositionRef.current.clone();
    switch (axis) {
      case 'X':
        newPosition.x += delta;
        break;
      case 'Y':
        newPosition.y += delta;
        break;
      case 'Z':
        newPosition.z += delta;
        break;
    }
    nodePositionRef.current.copy(newPosition);

    // Apply grid snap to displayed position
    const displayPosition: [number, number, number] = gridSnap > 0
      ? [
          Math.round(newPosition.x / gridSnap) * gridSnap,
          Math.round(newPosition.y / gridSnap) * gridSnap,
          Math.round(newPosition.z / gridSnap) * gridSnap,
        ]
      : [newPosition.x, newPosition.y, newPosition.z];

    console.log('[TriadManipulator] moving node to:', displayPosition);
    moveNode(selection.id, displayPosition);
  };

  const handleDragEnd = () => {
    setDraggingAxis(null);
  };

  return (
    <group
      renderOrder={1000}
      onPointerOver={() => setManipulatorHovered(true)}
      onPointerOut={() => setManipulatorHovered(false)}
    >
      {AXES.map(({ axis, direction, color }) => (
        <AxisHandle
          key={axis}
          position={nodePosition}
          direction={direction}
          color={color}
          axis={axis}
          onDragStart={handleDragStart}
          onDrag={handleDrag}
          onDragEnd={handleDragEnd}
          isDraggingOther={draggingAxis !== null && draggingAxis !== axis}
          scale={scale}
        />
      ))}
    </group>
  );
}

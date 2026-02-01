/**
 * EdgeMesh
 *
 * 3D representation of an edge (rod) in the frame.
 * - Frame mode: thin blue wireframe lines
 * - Builder/Studio mode: 3D cylinders with profile diameter
 *
 * Uses context hooks for dependency injection.
 */

import { useState, useMemo, useRef } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { useEngineUI, useEngineProject } from '../../context';
import type { Node, Edge } from '@nodeprint/types';
import type { RodProfile } from '../../stores/slices/profilesSlice';

// Shared Y-axis unit vector for quaternion calculations (never mutated)
const Y_AXIS = new THREE.Vector3(0, 1, 0);

// Layer colors for skeleton visualization
type FrameLayer = 'skeleton' | 'bridge' | 'shell';
const LAYER_COLORS: Record<FrameLayer, string> = {
  skeleton: '#ff6b6b',  // Red for spine
  bridge: '#ffd93d',    // Yellow for ribs
  shell: '#6bcbff',     // Blue for shell
};

// Constants for calculating visual rod length
const DEFAULT_PORT_LENGTH = 15;
const CHAMFER_HEIGHT = 3;
const CHAMFER_RATIO = 1.3;
const MIN_CORE_SIZE = 8;

interface EdgeMeshProps {
  edge: Edge;
  fromNode: Node;
  toNode: Node;
  profile?: RodProfile;
}

export function EdgeMesh({ edge, fromNode, toNode, profile }: EdgeMeshProps) {
  const [hovered, setHovered] = useState(false);

  // Reusable Vector3 refs to avoid allocations
  const tmpFrom = useRef(new THREE.Vector3());
  const tmpTo = useRef(new THREE.Vector3());
  const tmpDirection = useRef(new THREE.Vector3());
  const tmpMidpoint = useRef(new THREE.Vector3());
  const tmpRodStart = useRef(new THREE.Vector3());
  const tmpRodEnd = useRef(new THREE.Vector3());

  // UI state from context
  const selection = useEngineUI((s) => s.selection);
  const setSelection = useEngineUI((s) => s.setSelection);
  const clearSelection = useEngineUI((s) => s.clearSelection);
  const activeTool = useEngineUI((s) => s.activeTool);
  const activeModule = useEngineUI((s) => s.activeModule);

  // Fillet tool state
  const filletFirstEdgeId = useEngineUI((s) => s.filletFirstEdgeId);
  const setFilletFirstEdge = useEngineUI((s) => s.setFilletFirstEdge);
  const setFilletSecondEdge = useEngineUI((s) => s.setFilletSecondEdge);

  // Project state from context
  const deleteEdge = useEngineProject((s) => s.deleteEdge);
  const connectorConfig = useEngineProject((s) => s.connectorConfig);
  const edges = useEngineProject((s) => s.edges);

  const isSelected = selection?.type === 'edge' && selection.id === edge.id;
  const isFrameMode = activeModule === 'frame';

  // Fillet mode state
  const isFilletMode = activeTool === 'fillet';
  const isFilletFirstEdge = filletFirstEdgeId === edge.id;

  // Reinforce mode state
  const isReinforceMode = activeTool === 'reinforce';

  // Check if this edge can be a valid second edge for fillet
  const isValidFilletSecondEdge = useMemo(() => {
    if (!isFilletMode || !filletFirstEdgeId || filletFirstEdgeId === edge.id) return false;
    const firstEdge = edges[filletFirstEdgeId];
    if (!firstEdge) return false;
    const firstEdgeNodes = [firstEdge.fromNode, firstEdge.toNode];
    return firstEdgeNodes.includes(edge.fromNode) || firstEdgeNodes.includes(edge.toNode);
  }, [isFilletMode, filletFirstEdgeId, edges, edge.id, edge.fromNode, edge.toNode]);

  // Line points
  const points: [[number, number, number], [number, number, number]] = [
    [fromNode.position[0], fromNode.position[1], fromNode.position[2]],
    [toNode.position[0], toNode.position[1], toNode.position[2]],
  ];

  // Calculate hitbox cylinder geometry
  const hitboxGeometry = useMemo(() => {
    const from = tmpFrom.current.set(fromNode.position[0], fromNode.position[1], fromNode.position[2]);
    const to = tmpTo.current.set(toNode.position[0], toNode.position[1], toNode.position[2]);
    const midpoint = tmpMidpoint.current.addVectors(from, to).multiplyScalar(0.5);
    const length = from.distanceTo(to);
    const direction = tmpDirection.current.subVectors(to, from).normalize();
    const quaternion = new THREE.Quaternion();
    quaternion.setFromUnitVectors(Y_AXIS, direction);
    return { midpoint: midpoint.clone(), length, quaternion };
  }, [fromNode.position, toNode.position]);

  // Profile properties
  const profileColor = profile?.color || '#8B4513';
  const profileDiameter = profile?.outer_diameter || 6;
  const edgeLayer = ((edge as any).layer || 'shell') as FrameLayer;
  const layerColor = LAYER_COLORS[edgeLayer];

  // Color based on state
  const getColor = () => {
    if (isReinforceMode) {
      if (hovered) return '#22c55e';
      return '#86efac';
    }
    if (isFilletMode) {
      if (isFilletFirstEdge) return '#3b82f6';
      if (isValidFilletSecondEdge && hovered) return '#22c55e';
      if (isValidFilletSecondEdge) return '#86efac';
      if (hovered) return '#60a5fa';
    }
    if (activeTool === 'delete' && hovered) return '#ef4444';
    if (isSelected) return '#22c55e';
    if (hovered) return '#60a5fa';
    if (edgeLayer !== 'shell') return layerColor;
    if (!isFrameMode) return profileColor;
    return '#5b9bd5';
  };

  // Line width
  const baseWidth = isFrameMode ? 6 : 2;
  const lineWidth = isSelected ? baseWidth * 1.5 : hovered ? baseWidth * 1.25 : baseWidth;
  const opacity = isFrameMode ? 0.3 : 1;

  // Profile shape parameters
  const profileShape = profile?.shape || 'round';
  const profileForm = profile?.form || 'solid';
  const wallThickness = profile?.wall_thickness || 0;
  const sides = profile?.sides || 6;

  // Count edges connected to each node
  const edgeCounts = useMemo(() => {
    const allEdges = Object.values(edges);
    const fromCount = allEdges.filter(e => e.fromNode === fromNode.id || e.toNode === fromNode.id).length;
    const toCount = allEdges.filter(e => e.fromNode === toNode.id || e.toNode === toNode.id).length;
    return { from: fromCount, to: toCount };
  }, [edges, fromNode.id, toNode.id]);

  // Calculate port insertion offsets
  const portInsertionOffsets = useMemo(() => {
    const isTube = profileForm === 'tube' && wallThickness > 0;
    const chamferTopSize = profileDiameter;
    const chamferBaseSize = chamferTopSize * CHAMFER_RATIO;
    const chamferBaseRadius = chamferBaseSize / 2;

    const calculateOffset = (edgeCount: number) => {
      let estimatedCoreSize = chamferBaseSize * 1.2;
      if (edgeCount >= 3) {
        estimatedCoreSize = Math.max(estimatedCoreSize, (edgeCount * chamferBaseSize * 1.3) / Math.PI);
      }
      if (edgeCount >= 4) {
        estimatedCoreSize = Math.max(estimatedCoreSize, chamferBaseSize * Math.sqrt(edgeCount) * 1.1);
      }
      estimatedCoreSize = Math.max(estimatedCoreSize, MIN_CORE_SIZE);

      const coreRadius = connectorConfig.coreConfig.size > 0
        ? connectorConfig.coreConfig.size / 2
        : estimatedCoreSize / 2;

      let chamferBaseOffset: number;
      if (chamferBaseRadius < coreRadius) {
        chamferBaseOffset = Math.sqrt(coreRadius * coreRadius - chamferBaseRadius * chamferBaseRadius);
      } else {
        chamferBaseOffset = coreRadius * 0.7;
      }

      const shoulderOffset = chamferBaseOffset + CHAMFER_HEIGHT;
      const insertionDepth = connectorConfig.insertionDepth > 0
        ? connectorConfig.insertionDepth
        : Math.max(profileDiameter * 1.5, DEFAULT_PORT_LENGTH);

      return isTube ? shoulderOffset : shoulderOffset + insertionDepth;
    };

    return {
      from: calculateOffset(edgeCounts.from),
      to: calculateOffset(edgeCounts.to)
    };
  }, [profileForm, wallThickness, profileDiameter, connectorConfig, edgeCounts]);

  // 3D rod geometry
  const rodGeometry = useMemo(() => {
    const from = tmpFrom.current.set(fromNode.position[0], fromNode.position[1], fromNode.position[2]);
    const to = tmpTo.current.set(toNode.position[0], toNode.position[1], toNode.position[2]);
    const fullLength = from.distanceTo(to);
    const direction = tmpDirection.current.subVectors(to, from).normalize();
    const visibleLength = Math.max(fullLength - portInsertionOffsets.from - portInsertionOffsets.to, 1);
    const rodStart = tmpRodStart.current.copy(from).addScaledVector(direction, portInsertionOffsets.from);
    const rodEnd = tmpRodEnd.current.copy(to).addScaledVector(direction, -portInsertionOffsets.to);
    const midpoint = tmpMidpoint.current.addVectors(rodStart, rodEnd).multiplyScalar(0.5);
    const quaternion = new THREE.Quaternion();
    quaternion.setFromUnitVectors(Y_AXIS, direction);
    const extraRotation = new THREE.Quaternion();
    if (profileShape === 'square') {
      extraRotation.setFromAxisAngle(Y_AXIS, Math.PI / 4);
    }
    return {
      midpoint: midpoint.clone(),
      length: visibleLength,
      quaternion,
      extraRotation,
      radius: profileDiameter / 2,
      innerRadius: profileForm === 'tube' ? (profileDiameter / 2 - wallThickness) : 0
    };
  }, [fromNode.position, toNode.position, profileDiameter, profileShape, profileForm, wallThickness, portInsertionOffsets]);

  // Handle click
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();

    if (isFrameMode) {
      const clickPoint = e.point;
      const fromPos = new THREE.Vector3(...fromNode.position);
      const toPos = new THREE.Vector3(...toNode.position);
      const nodeClickRadius = 8;
      if (clickPoint.distanceTo(fromPos) < nodeClickRadius ||
          clickPoint.distanceTo(toPos) < nodeClickRadius) {
        return;
      }
    }

    switch (activeTool) {
      case 'select':
      case 'dimension':
      case 'constraint':
        setSelection({ type: 'edge', id: edge.id });
        break;
      case 'delete':
        deleteEdge(edge.id);
        clearSelection();
        break;
      case 'fillet':
        if (!filletFirstEdgeId) {
          setFilletFirstEdge(edge.id, null);
        } else if (isValidFilletSecondEdge) {
          setFilletSecondEdge(edge.id);
        }
        break;
      case 'reinforce':
        setSelection({ type: 'edge', id: edge.id });
        break;
    }
  };

  const handleDoubleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
  };

  // Frame mode: wireframe lines
  if (isFrameMode) {
    return (
      <group>
        <Line
          points={points}
          color={getColor()}
          lineWidth={lineWidth}
          transparent
          opacity={opacity}
        />
        <mesh
          position={hitboxGeometry.midpoint}
          quaternion={hitboxGeometry.quaternion}
          onClick={handleClick}
          onDoubleClick={handleDoubleClick}
          onPointerOver={() => setHovered(true)}
          onPointerOut={() => setHovered(false)}
        >
          <cylinderGeometry args={[5, 5, hitboxGeometry.length, 8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
    );
  }

  const getRadialSegments = () => {
    switch (profileShape) {
      case 'polygon': return sides;
      case 'square': return 4;
      default: return 16;
    }
  };

  const renderRodGeometry = () => {
    const radialSegments = getRadialSegments();
    if (profileShape === 'square') {
      const sideLength = profileDiameter;
      return <boxGeometry args={[sideLength, rodGeometry.length, sideLength]} />;
    }
    return <cylinderGeometry args={[rodGeometry.radius, rodGeometry.radius, rodGeometry.length, radialSegments]} />;
  };

  const renderSelectionGeometry = () => {
    const radialSegments = getRadialSegments();
    if (profileShape === 'square') {
      const sideLength = profileDiameter + 1;
      return <boxGeometry args={[sideLength, rodGeometry.length + 1, sideLength]} />;
    }
    return <cylinderGeometry args={[rodGeometry.radius + 0.5, rodGeometry.radius + 0.5, rodGeometry.length + 1, radialSegments]} />;
  };

  // Builder/Studio mode: 3D rods
  return (
    <group>
      <mesh
        position={rodGeometry.midpoint}
        quaternion={rodGeometry.quaternion}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
        renderOrder={1}
      >
        {renderRodGeometry()}
        <meshPhysicalMaterial
          color={getColor()}
          roughness={0.1}
          metalness={0}
          transparent
          opacity={0.25}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      <lineSegments
        position={rodGeometry.midpoint}
        quaternion={rodGeometry.quaternion}
      >
        {profileShape === 'square' ? (
          <edgesGeometry args={[new THREE.BoxGeometry(profileDiameter, rodGeometry.length, profileDiameter)]} />
        ) : (
          <edgesGeometry args={[new THREE.CylinderGeometry(rodGeometry.radius, rodGeometry.radius, rodGeometry.length, getRadialSegments())]} />
        )}
        <lineBasicMaterial color={getColor()} transparent opacity={0.4} />
      </lineSegments>

      {isSelected && (
        <mesh
          position={rodGeometry.midpoint}
          quaternion={rodGeometry.quaternion}
        >
          {renderSelectionGeometry()}
          <meshBasicMaterial color="#22c55e" transparent opacity={0.3} />
        </mesh>
      )}
    </group>
  );
}

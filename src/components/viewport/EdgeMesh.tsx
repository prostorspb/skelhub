/**
 * EdgeMesh
 *
 * 3D representation of an edge (rod) in the frame.
 * - Frame mode: thin blue wireframe lines
 * - Builder/Studio mode: 3D cylinders with profile diameter
 */

import { useState, useMemo, useRef } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { useShallow } from 'zustand/react/shallow';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import type { Node, Edge, RodProfile, FrameLayer } from '../../types';

// Shared Y-axis unit vector for quaternion calculations (never mutated)
const Y_AXIS = new THREE.Vector3(0, 1, 0);

// Layer colors for skeleton visualization
const LAYER_COLORS: Record<FrameLayer, string> = {
  skeleton: '#ff6b6b',  // Red for spine
  bridge: '#ffd93d',    // Yellow for ribs
  shell: '#6bcbff',     // Blue for shell
};

// Constants for calculating visual rod length
const DEFAULT_PORT_LENGTH = 15;  // Default insertion depth (mm)
const CHAMFER_HEIGHT = 3;        // Chamfer transition height (mm)
const CHAMFER_RATIO = 1.3;       // Chamfer base = chamferTop * 1.3
const MIN_CORE_SIZE = 8;         // Minimum core size (mm)

interface EdgeMeshProps {
  edge: Edge;
  fromNode: Node;
  toNode: Node;
  profile?: RodProfile;
}

export function EdgeMesh({ edge, fromNode, toNode, profile }: EdgeMeshProps) {
  const [hovered, setHovered] = useState(false);

  // Reusable Vector3 refs to avoid allocations in useMemo
  const tmpFrom = useRef(new THREE.Vector3());
  const tmpTo = useRef(new THREE.Vector3());
  const tmpDirection = useRef(new THREE.Vector3());
  const tmpMidpoint = useRef(new THREE.Vector3());
  const tmpRodStart = useRef(new THREE.Vector3());
  const tmpRodEnd = useRef(new THREE.Vector3());

  // Combined UI store selector with shallow comparison
  const {
    selection,
    setSelection,
    clearSelection,
    activeTool,
    activeModule,
    filletFirstEdgeId,
    setFilletFirstEdge,
    setFilletSecondEdge,
  } = useUIStore(
    useShallow((s) => ({
      selection: s.selection,
      setSelection: s.setSelection,
      clearSelection: s.clearSelection,
      activeTool: s.activeTool,
      activeModule: s.activeModule,
      filletFirstEdgeId: s.filletFirstEdgeId,
      setFilletFirstEdge: s.setFilletFirstEdge,
      setFilletSecondEdge: s.setFilletSecondEdge,
    }))
  );

  // Combined project store selector with shallow comparison
  const { deleteEdge, connectorConfig, edges } = useProjectStore(
    useShallow((s) => ({
      deleteEdge: s.deleteEdge,
      connectorConfig: s.connectorConfig,
      edges: s.edges,
    }))
  );

  const isSelected = selection?.type === 'edge' && selection.id === edge.id;
  const isFrameMode = activeModule === 'frame';

  // Fillet mode state
  const isFilletMode = activeTool === 'fillet';
  const isFilletFirstEdge = filletFirstEdgeId === edge.id;

  // Reinforce mode state
  const isReinforceMode = activeTool === 'reinforce';

  // Check if this edge can be a valid second edge for fillet (shares a node with first edge)
  const isValidFilletSecondEdge = useMemo(() => {
    if (!isFilletMode || !filletFirstEdgeId || filletFirstEdgeId === edge.id) return false;
    const firstEdge = edges[filletFirstEdgeId];
    if (!firstEdge) return false;
    // Check if edges share a common node
    const firstEdgeNodes = [firstEdge.fromNode, firstEdge.toNode];
    return firstEdgeNodes.includes(edge.fromNode) || firstEdgeNodes.includes(edge.toNode);
  }, [isFilletMode, filletFirstEdgeId, edges, edge.id, edge.fromNode, edge.toNode]);

  // Line points - use direct values instead of useMemo to ensure updates
  const points: [[number, number, number], [number, number, number]] = [
    [fromNode.position[0], fromNode.position[1], fromNode.position[2]],
    [toNode.position[0], toNode.position[1], toNode.position[2]],
  ];

  // Calculate hitbox cylinder geometry
  const hitboxGeometry = useMemo(() => {
    // Reuse refs - no allocations
    const from = tmpFrom.current.set(fromNode.position[0], fromNode.position[1], fromNode.position[2]);
    const to = tmpTo.current.set(toNode.position[0], toNode.position[1], toNode.position[2]);

    // midpoint = (from + to) / 2 - use tmpMidpoint to store result
    const midpoint = tmpMidpoint.current.addVectors(from, to).multiplyScalar(0.5);
    const length = from.distanceTo(to);

    // direction = normalize(to - from)
    const direction = tmpDirection.current.subVectors(to, from).normalize();

    // Quaternion to rotate cylinder to align with edge
    const quaternion = new THREE.Quaternion();
    quaternion.setFromUnitVectors(Y_AXIS, direction);

    // Clone midpoint for return since ref will be reused
    return { midpoint: midpoint.clone(), length, quaternion };
  }, [fromNode.position, toNode.position]);

  // Profile color and diameter
  const profileColor = profile?.color || '#8B4513'; // Default brown (wood color)
  const profileDiameter = profile?.outer_diameter || 6; // Default 6mm

  // Get layer-specific base color
  const edgeLayer = edge.layer || 'shell';
  const layerColor = LAYER_COLORS[edgeLayer];

  // Color based on state - wireframe blue style for frame, profile color for builder
  const getColor = () => {
    // Reinforce mode special colors
    if (isReinforceMode) {
      if (hovered) return '#22c55e'; // Green on hover - ready to reinforce
      return '#86efac'; // Light green - all edges can be reinforced
    }

    // Fillet mode special colors
    if (isFilletMode) {
      if (isFilletFirstEdge) return '#3b82f6'; // Blue - first selected edge
      if (isValidFilletSecondEdge && hovered) return '#22c55e'; // Green - valid second edge on hover
      if (isValidFilletSecondEdge) return '#86efac'; // Light green - valid second edge
      if (hovered) return '#60a5fa'; // Blue hover for potential first edge
    }
    if (activeTool === 'delete' && hovered) return '#ef4444'; // Red for delete
    if (isSelected) return '#22c55e'; // Green when selected
    if (hovered) return '#60a5fa'; // Lighter blue on hover

    // Layer-based coloring for skeleton/bridge edges
    if (edgeLayer !== 'shell') {
      return layerColor;
    }

    if (!isFrameMode) return profileColor; // Profile color in builder mode
    return '#5b9bd5'; // Steel blue default (like in the image)
  };

  // Line width - 3x thicker in frame mode
  const baseWidth = isFrameMode ? 6 : 2;
  const lineWidth = isSelected ? baseWidth * 1.5 : hovered ? baseWidth * 1.25 : baseWidth;

  // Opacity - 70% transparent (0.3 opacity) in frame mode
  const opacity = isFrameMode ? 0.3 : 1;

  // Profile shape parameters
  const profileShape = profile?.shape || 'round';
  const profileForm = profile?.form || 'solid';
  const wallThickness = profile?.wall_thickness || 0;
  const sides = profile?.sides || 6; // For polygon profiles

  // Count edges connected to each node (affects core size)
  const edgeCounts = useMemo(() => {
    const allEdges = Object.values(edges);
    const fromCount = allEdges.filter(e => e.fromNode === fromNode.id || e.toNode === fromNode.id).length;
    const toCount = allEdges.filter(e => e.fromNode === toNode.id || e.toNode === toNode.id).length;
    return { from: fromCount, to: toCount };
  }, [edges, fromNode.id, toNode.id]);

  // Calculate how much to shorten rod at each end (so it doesn't go through connectors)
  const portInsertionOffsets = useMemo(() => {
    // Port structure: Core → Chamfer (with shoulder ring for tubes) → Port body
    const isTube = profileForm === 'tube' && wallThickness > 0;

    // Calculate chamfer sizes based on profile
    const chamferTopSize = profileDiameter;
    const chamferBaseSize = chamferTopSize * CHAMFER_RATIO;
    const chamferBaseRadius = chamferBaseSize / 2;

    // Calculate offset for a node given its edge count
    const calculateOffset = (edgeCount: number) => {
      // Estimate core radius based on edge count
      // For multi-port nodes, core is bigger
      let estimatedCoreSize = chamferBaseSize * 1.2;
      if (edgeCount >= 3) {
        // circumference needed / PI
        estimatedCoreSize = Math.max(estimatedCoreSize, (edgeCount * chamferBaseSize * 1.3) / Math.PI);
      }
      if (edgeCount >= 4) {
        // sqrt(N) scaling
        estimatedCoreSize = Math.max(estimatedCoreSize, chamferBaseSize * Math.sqrt(edgeCount) * 1.1);
      }
      estimatedCoreSize = Math.max(estimatedCoreSize, MIN_CORE_SIZE);

      const coreRadius = connectorConfig.coreConfig.size > 0
        ? connectorConfig.coreConfig.size / 2
        : estimatedCoreSize / 2;

      // For sphere core: chamfer starts at sqrt(R² - r²)
      let chamferBaseOffset: number;
      if (chamferBaseRadius < coreRadius) {
        chamferBaseOffset = Math.sqrt(coreRadius * coreRadius - chamferBaseRadius * chamferBaseRadius);
      } else {
        chamferBaseOffset = coreRadius * 0.7;
      }

      // Shoulder (tube stop) is at top of chamfer
      const shoulderOffset = chamferBaseOffset + CHAMFER_HEIGHT;

      // Get insertion depth
      const insertionDepth = connectorConfig.insertionDepth > 0
        ? connectorConfig.insertionDepth
        : Math.max(profileDiameter * 1.5, DEFAULT_PORT_LENGTH);

      if (isTube) {
        return shoulderOffset;
      } else {
        return shoulderOffset + insertionDepth;
      }
    };

    return {
      from: calculateOffset(edgeCounts.from),
      to: calculateOffset(edgeCounts.to)
    };
  }, [profileForm, wallThickness, profileDiameter, connectorConfig, edgeCounts]);

  // 3D rod geometry for Builder/Studio mode
  const rodGeometry = useMemo(() => {
    // Reuse refs - no allocations for intermediate calculations
    const from = tmpFrom.current.set(fromNode.position[0], fromNode.position[1], fromNode.position[2]);
    const to = tmpTo.current.set(toNode.position[0], toNode.position[1], toNode.position[2]);
    const fullLength = from.distanceTo(to);

    // direction = normalize(to - from)
    const direction = tmpDirection.current.subVectors(to, from).normalize();

    // Shorten rod at both ends (different offsets for each node)
    const visibleLength = Math.max(fullLength - portInsertionOffsets.from - portInsertionOffsets.to, 1);

    // Calculate midpoint - shifted if offsets are different
    // rodStart = from + direction * offsets.from
    const rodStart = tmpRodStart.current.copy(from).addScaledVector(direction, portInsertionOffsets.from);
    // rodEnd = to - direction * offsets.to (subtract = add with negative scalar)
    const rodEnd = tmpRodEnd.current.copy(to).addScaledVector(direction, -portInsertionOffsets.to);
    // midpoint = (rodStart + rodEnd) / 2
    const midpoint = tmpMidpoint.current.addVectors(rodStart, rodEnd).multiplyScalar(0.5);

    // Quaternion to rotate cylinder to align with edge
    const quaternion = new THREE.Quaternion();
    quaternion.setFromUnitVectors(Y_AXIS, direction);

    // For square profiles, also need rotation around Y axis for proper alignment
    const extraRotation = new THREE.Quaternion();
    if (profileShape === 'square') {
      extraRotation.setFromAxisAngle(Y_AXIS, Math.PI / 4);
    }

    // Clone midpoint for return since ref will be reused
    return {
      midpoint: midpoint.clone(),
      length: visibleLength,
      quaternion,
      extraRotation,
      radius: profileDiameter / 2,
      innerRadius: profileForm === 'tube' ? (profileDiameter / 2 - wallThickness) : 0
    };
  }, [fromNode.position, toNode.position, profileDiameter, profileShape, profileForm, wallThickness, portInsertionOffsets]);

  // Handle click based on active tool
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();

    // In frame mode, ignore clicks near node endpoints to let nodes handle them
    if (isFrameMode) {
      const clickPoint = e.point;
      const fromPos = new THREE.Vector3(...fromNode.position);
      const toPos = new THREE.Vector3(...toNode.position);
      const nodeClickRadius = 8; // Radius around nodes where edge click is ignored

      if (clickPoint.distanceTo(fromPos) < nodeClickRadius ||
          clickPoint.distanceTo(toPos) < nodeClickRadius) {
        // Don't handle click - let the node handle it
        return;
      }
    }

    switch (activeTool) {
      case 'select':
      case 'dimension':
      case 'constraint':
        // Select edge for these tools
        setSelection({ type: 'edge', id: edge.id });
        break;

      case 'delete':
        deleteEdge(edge.id);
        clearSelection();
        break;

      case 'fillet':
        if (!filletFirstEdgeId) {
          // Select first edge - find common node with adjacent edges for UI hint
          setFilletFirstEdge(edge.id, null);
        } else if (isValidFilletSecondEdge) {
          // Select second edge - will trigger fillet preview in FilletTool
          setFilletSecondEdge(edge.id);
        }
        break;

      case 'reinforce':
        // Select edge to show reinforcement controls overlay
        setSelection({ type: 'edge', id: edge.id });
        break;
    }
  };

  // Handle double-click to open editor
  // Temporarily disabled due to crash - TODO: investigate
  const handleDoubleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    // Disabled for now
    // if (activeTool === 'select') {
    //   setFocusTarget({ type: 'edge', id: edge.id });
    // }
  };

  // Frame mode: wireframe lines
  if (isFrameMode) {
    return (
      <group>
        {/* Visual line */}
        <Line
          points={points}
          color={getColor()}
          lineWidth={lineWidth}
          transparent
          opacity={opacity}
        />
        {/* Invisible hitbox cylinder for reliable selection */}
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

  // Get radial segments based on profile shape
  const getRadialSegments = () => {
    switch (profileShape) {
      case 'polygon':
        return sides; // Hexagon = 6 sides
      case 'square':
        return 4;
      case 'round':
      default:
        return 16;
    }
  };

  // Render geometry based on profile shape
  const renderRodGeometry = () => {
    const radialSegments = getRadialSegments();

    if (profileShape === 'square') {
      // Square profile - use BoxGeometry
      // For square tube, outer_diameter is the side length
      const sideLength = profileDiameter;
      return (
        <boxGeometry args={[sideLength, rodGeometry.length, sideLength]} />
      );
    }

    // Round and polygon profiles - use CylinderGeometry
    return (
      <cylinderGeometry args={[rodGeometry.radius, rodGeometry.radius, rodGeometry.length, radialSegments]} />
    );
  };

  // Render selection outline geometry
  const renderSelectionGeometry = () => {
    const radialSegments = getRadialSegments();

    if (profileShape === 'square') {
      const sideLength = profileDiameter + 1;
      return (
        <boxGeometry args={[sideLength, rodGeometry.length + 1, sideLength]} />
      );
    }

    return (
      <cylinderGeometry args={[rodGeometry.radius + 0.5, rodGeometry.radius + 0.5, rodGeometry.length + 1, radialSegments]} />
    );
  };

  // Builder/Studio mode: 3D rods with profile-specific geometry
  return (
    <group>
      {/* 3D rod with profile shape - semi-transparent */}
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

      {/* Wireframe overlay for better visibility */}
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

      {/* Selection outline when selected */}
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

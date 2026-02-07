/**
 * ArcEdgeMesh
 *
 * 3D representation of an arc edge (fillet/curved segment) in the frame.
 * - Frame mode: dashed purple/magenta line following the curve
 * - Builder/Studio mode: 3D tube geometry along the curve
 */

import { useState, useMemo } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import type { Node, ArcEdge } from '../../types';

interface ArcEdgeMeshProps {
  arc: ArcEdge;
  fromNode: Node;
  toNode: Node;
}

// Number of segments for smooth curve rendering
const CURVE_SEGMENTS = 32;
const TUBE_RADIAL_SEGMENTS = 16;

export function ArcEdgeMesh({ arc, fromNode, toNode }: ArcEdgeMeshProps) {
  const [hovered, setHovered] = useState(false);

  const selection = useUIStore((s) => s.selection);
  const setSelection = useUIStore((s) => s.setSelection);
  const clearSelection = useUIStore((s) => s.clearSelection);
  const activeTool = useUIStore((s) => s.activeTool);
  const activeModule = useUIStore((s) => s.activeModule);

  const removeArcEdge = useProjectStore((s) => s.removeArcEdge);

  const isSelected = selection?.type === 'edge' && selection.id === `arc:${arc.id}`;
  const isFrameMode = activeModule === 'frame';

  // Build the curve from fromNode through controlPoint to toNode
  const curveData = useMemo(() => {
    const from = new THREE.Vector3(...fromNode.position);
    const to = new THREE.Vector3(...toNode.position);

    // Use QuadraticBezierCurve3 for bezier, or CatmullRom for fillet
    let curve: THREE.Curve<THREE.Vector3>;

    if (arc.curveType === 'bezier') {
      // Control point for bezier curve
      const control = arc.controlPoint
        ? new THREE.Vector3(...arc.controlPoint)
        : from.clone().add(to).multiplyScalar(0.5);
      curve = new THREE.QuadraticBezierCurve3(from, control, to);
    } else {
      // For fillet, controlPoint IS the arc peak (calculated in applyFillet)
      // Use it directly as the middle point for CatmullRomCurve3
      const arcPeak = arc.controlPoint
        ? new THREE.Vector3(...arc.controlPoint)
        : from.clone().add(to).multiplyScalar(0.5);

      curve = new THREE.CatmullRomCurve3(
        [from, arcPeak, to],
        false,
        'catmullrom',
        0.5
      );
    }

    // Generate points along the curve
    const points = curve.getPoints(CURVE_SEGMENTS);

    // Calculate total arc length
    const arcLength = curve.getLength();

    return { curve, points, arcLength };
  }, [fromNode.position, toNode.position, arc.controlPoint, arc.curveType]);

  // Color based on state - matches connector port colors in builder mode
  const getColor = () => {
    if (activeTool === 'delete' && hovered) return '#ef4444'; // Red for delete
    if (isSelected) return '#3b82f6'; // Blue when selected (matches connector selection)
    if (hovered) return '#818cf8'; // Lighter indigo on hover
    if (!isFrameMode) return '#6366f1'; // Indigo in builder mode (matches connector ports)
    return '#a855f7'; // Purple in frame mode (distinguishes from straight edges)
  };

  // Line width - 3x thicker in frame mode
  const baseWidth = isFrameMode ? 5 : 2;
  const lineWidth = isSelected ? baseWidth * 1.5 : hovered ? baseWidth * 1.25 : baseWidth;

  // Handle click based on active tool
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();

    switch (activeTool) {
      case 'select':
        setSelection({ type: 'edge', id: `arc:${arc.id}` });
        break;

      case 'delete':
        removeArcEdge(arc.id);
        clearSelection();
        break;
    }
  };

  // Hitbox mesh for interaction
  const hitboxGeometry = useMemo(() => {
    // Create a tube geometry for hit detection
    const tubeGeom = new THREE.TubeGeometry(
      curveData.curve,
      CURVE_SEGMENTS,
      5, // Hitbox radius (larger than visual for easy clicking)
      8,
      false
    );
    return tubeGeom;
  }, [curveData.curve]);

  // Visual tube geometry for builder mode
  const tubeGeometry = useMemo(() => {
    const radius = arc.printDiameter / 2;
    return new THREE.TubeGeometry(
      curveData.curve,
      CURVE_SEGMENTS,
      radius,
      TUBE_RADIAL_SEGMENTS,
      false
    );
  }, [curveData.curve, arc.printDiameter]);

  // Convert points to format for Line component
  const linePoints = useMemo(() => {
    return curveData.points.map(p => [p.x, p.y, p.z] as [number, number, number]);
  }, [curveData.points]);

  // Frame mode: dashed line along curve
  if (isFrameMode) {
    return (
      <group>
        {/* Visual dashed line */}
        <Line
          points={linePoints}
          color={getColor()}
          lineWidth={lineWidth}
          dashed
          dashSize={3}
          gapSize={2}
          transparent
          opacity={0.5}
        />

        {/* Invisible hitbox for selection */}
        <mesh
          geometry={hitboxGeometry}
          onClick={handleClick}
          onPointerOver={() => setHovered(true)}
          onPointerOut={() => setHovered(false)}
        >
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {/* Small spheres at tangent points */}
        <mesh position={new THREE.Vector3(...fromNode.position)}>
          <sphereGeometry args={[2, 12, 12]} />
          <meshBasicMaterial color={getColor()} transparent opacity={0.5} />
        </mesh>
        <mesh position={new THREE.Vector3(...toNode.position)}>
          <sphereGeometry args={[2, 12, 12]} />
          <meshBasicMaterial color={getColor()} transparent opacity={0.5} />
        </mesh>
      </group>
    );
  }

  // Builder/Studio mode: 3D tube along curve (styled like connector ports)
  return (
    <group>
      {/* 3D tube - styled like connector ports */}
      <mesh
        geometry={tubeGeometry}
        onClick={handleClick}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
        renderOrder={1}
      >
        <meshPhysicalMaterial
          color={getColor()}
          roughness={0.3}
          metalness={0.1}
          transparent
          opacity={0.6}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Wireframe overlay for better visibility */}
      <lineSegments>
        <edgesGeometry args={[tubeGeometry]} />
        <lineBasicMaterial color={getColor()} transparent opacity={0.4} />
      </lineSegments>

      {/* Selection outline */}
      {isSelected && (
        <mesh geometry={tubeGeometry}>
          <meshBasicMaterial
            color="#22c55e"
            transparent
            opacity={0.3}
            wireframe
          />
        </mesh>
      )}

      {/* Tangent point caps - styled like port ends */}
      <mesh position={new THREE.Vector3(...fromNode.position)}>
        <sphereGeometry args={[arc.printDiameter / 2, 16, 16]} />
        <meshPhysicalMaterial
          color={getColor()}
          roughness={0.3}
          metalness={0.1}
          transparent
          opacity={0.6}
          depthWrite={false}
        />
      </mesh>
      <mesh position={new THREE.Vector3(...toNode.position)}>
        <sphereGeometry args={[arc.printDiameter / 2, 16, 16]} />
        <meshPhysicalMaterial
          color={getColor()}
          roughness={0.3}
          metalness={0.1}
          transparent
          opacity={0.6}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

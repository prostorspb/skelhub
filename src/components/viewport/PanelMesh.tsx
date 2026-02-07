/**
 * PanelMesh
 *
 * 3D visualization of a panel (flat surface between nodes).
 * Creates a polygon mesh from ordered node positions.
 */

import { useMemo } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { Line } from '@react-three/drei';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import type { Panel } from '../../types';

interface PanelMeshProps {
  panel: Panel;
}

export function PanelMesh({ panel }: PanelMeshProps) {
  const selection = useUIStore((s) => s.selection);
  const setSelection = useUIStore((s) => s.setSelection);
  const setFocusTarget = useUIStore((s) => s.setFocusTarget);
  const activeTool = useUIStore((s) => s.activeTool);
  const nodes = useProjectStore((s) => s.nodes);

  const isSelected = selection?.type === 'panel' && selection.id === panel.id;

  // Get node positions in order
  const positions = useMemo(() => {
    return panel.nodeIds
      .map((id) => nodes[id])
      .filter(Boolean)
      .map((node) => new THREE.Vector3(...node.position));
  }, [panel.nodeIds, nodes]);

  // Calculate panel geometry
  const geometry = useMemo(() => {
    if (positions.length < 3) return null;

    // Calculate centroid
    const centroid = new THREE.Vector3();
    positions.forEach((p) => centroid.add(p));
    centroid.divideScalar(positions.length);

    // Calculate normal from first 3 points
    const v1 = new THREE.Vector3().subVectors(positions[1], positions[0]);
    const v2 = new THREE.Vector3().subVectors(positions[2], positions[0]);
    const normal = new THREE.Vector3().crossVectors(v1, v2).normalize();

    // Create basis vectors for 2D projection
    const basisX = v1.clone().normalize();
    const basisY = new THREE.Vector3().crossVectors(normal, basisX).normalize();

    // Project points to 2D
    const points2D: THREE.Vector2[] = positions.map((p) => {
      const relative = new THREE.Vector3().subVectors(p, centroid);
      return new THREE.Vector2(relative.dot(basisX), relative.dot(basisY));
    });

    // Create shape from 2D points
    const shape = new THREE.Shape();
    shape.moveTo(points2D[0].x, points2D[0].y);
    for (let i = 1; i < points2D.length; i++) {
      shape.lineTo(points2D[i].x, points2D[i].y);
    }
    shape.closePath();

    // Create extruded geometry for thickness
    const extrudeSettings = {
      depth: panel.thickness,
      bevelEnabled: false,
    };

    const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);

    // Rotate geometry to align with panel normal
    const quaternion = new THREE.Quaternion();
    quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    geo.applyQuaternion(quaternion);

    // Translate to centroid with offset
    const offsetVector = normal.clone().multiplyScalar(panel.offset);
    geo.translate(
      centroid.x + offsetVector.x,
      centroid.y + offsetVector.y,
      centroid.z + offsetVector.z
    );

    return geo;
  }, [positions, panel.thickness, panel.offset]);

  // Color based on material and state
  const color = useMemo(() => {
    if (isSelected) return '#3b82f6';
    return panel.material.color || '#64748b';
  }, [isSelected, panel.material.color]);

  const opacity = useMemo(() => {
    switch (panel.material.type) {
      case 'printed':
        return 0.85;
      case 'laser_cut':
        return 0.9;
      case 'sheet':
        return 0.7;
      default:
        return 0.8;
    }
  }, [panel.material.type]);

  // Need at least 3 points for a polygon
  if (positions.length < 3 || !geometry) {
    return null;
  }

  // Handle click to select
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (activeTool === 'select') {
      setSelection({ type: 'panel', id: panel.id });
    }
  };

  // Handle double-click to open editor
  const handleDoubleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (activeTool === 'select') {
      setFocusTarget({ type: 'panel', id: panel.id });
    }
  };

  return (
    <group onClick={handleClick} onDoubleClick={handleDoubleClick}>
      {/* Panel mesh */}
      <mesh geometry={geometry}>
        <meshStandardMaterial
          color={color}
          roughness={0.6}
          metalness={0.1}
          transparent
          opacity={opacity}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Wireframe outline when selected */}
      {isSelected && (
        <mesh geometry={geometry}>
          <meshBasicMaterial
            color="#60a5fa"
            wireframe
            transparent
            opacity={0.5}
          />
        </mesh>
      )}

      {/* Edge indicators */}
      <PanelEdges positions={positions} color={color} isSelected={isSelected} />
    </group>
  );
}

// Panel edge lines component
interface PanelEdgesProps {
  positions: THREE.Vector3[];
  color: string;
  isSelected: boolean;
}

function PanelEdges({ positions, color, isSelected }: PanelEdgesProps) {
  const points = useMemo(() => {
    // Close the loop
    return [...positions, positions[0]].map((p) => p.toArray() as [number, number, number]);
  }, [positions]);

  return (
    <Line
      points={points}
      color={isSelected ? '#3b82f6' : color}
      lineWidth={isSelected ? 2 : 1}
      transparent
      opacity={isSelected ? 1 : 0.6}
    />
  );
}

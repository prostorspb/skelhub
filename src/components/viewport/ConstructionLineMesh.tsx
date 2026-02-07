/**
 * ConstructionLineMesh
 *
 * Renders a construction line (осевая линия) as a dashed line.
 * Construction lines are visual aids that don't become physical edges/rods.
 * Visual: dashed orange line with different style from regular edges.
 */

import { useMemo, useState } from 'react';
import { Line, Html } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import type { ConstructionLine } from '../../types/construction';

interface ConstructionLineMeshProps {
  line: ConstructionLine;
}

// Orange color for construction lines (like Fusion 360)
const CONSTRUCTION_COLOR = '#f97316';
const CONSTRUCTION_COLOR_HOVER = '#fb923c';
const CONSTRUCTION_COLOR_SELECTED = '#ea580c';

export function ConstructionLineMesh({ line }: ConstructionLineMeshProps) {
  const [hovered, setHovered] = useState(false);

  const selection = useUIStore((s) => s.selection);
  const setSelection = useUIStore((s) => s.setSelection);
  const activeTool = useUIStore((s) => s.activeTool);
  const deleteConstructionLine = useProjectStore((s) => s.deleteConstructionLine);
  const convertConstructionLineToEdge = useProjectStore((s) => s.convertConstructionLineToEdge);
  const activeProfileId = useUIStore((s) => s.activeProfileId);

  const isSelected = selection?.type === 'edge' && selection.id === `construction:${line.id}`;

  // Calculate line geometry
  const { points, midpoint, length } = useMemo(() => {
    const from = new THREE.Vector3(...line.fromPoint);
    const to = new THREE.Vector3(...line.toPoint);
    const mid = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
    const len = from.distanceTo(to);

    return {
      points: [line.fromPoint, line.toPoint] as [[number, number, number], [number, number, number]],
      midpoint: mid,
      length: len,
    };
  }, [line.fromPoint, line.toPoint]);

  // Calculate hitbox geometry (invisible cylinder for click detection)
  const hitboxGeometry = useMemo(() => {
    const from = new THREE.Vector3(...line.fromPoint);
    const to = new THREE.Vector3(...line.toPoint);
    const direction = new THREE.Vector3().subVectors(to, from);
    const quaternion = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      direction.clone().normalize()
    );

    return {
      midpoint,
      quaternion,
      length,
    };
  }, [line.fromPoint, line.toPoint, midpoint, length]);

  const color = isSelected
    ? CONSTRUCTION_COLOR_SELECTED
    : hovered
      ? CONSTRUCTION_COLOR_HOVER
      : CONSTRUCTION_COLOR;

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();

    if (activeTool === 'delete') {
      deleteConstructionLine(line.id);
      return;
    }

    if (activeTool === 'select') {
      // Use 'construction:' prefix to distinguish from regular edges
      setSelection({ type: 'edge', id: `construction:${line.id}` });
    }

    // Double-click to convert to regular edge
    // (This could be handled separately with a dedicated action)
  };

  const handleDoubleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();

    // Convert to regular edge when double-clicked
    if (activeProfileId) {
      convertConstructionLineToEdge(line.id, activeProfileId);
    }
  };

  return (
    <group>
      {/* Dashed line visualization */}
      <Line
        points={points}
        color={color}
        lineWidth={hovered || isSelected ? 3 : 2}
        dashed
        dashSize={6}
        gapSize={4}
      />

      {/* Invisible cylinder hitbox for click detection */}
      <mesh
        position={hitboxGeometry.midpoint}
        quaternion={hitboxGeometry.quaternion}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        onPointerOver={() => {
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        <cylinderGeometry args={[6, 6, hitboxGeometry.length, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Endpoint markers (small circles) */}
      <mesh position={line.fromPoint}>
        <sphereGeometry args={[2, 8, 8]} />
        <meshBasicMaterial color={color} transparent opacity={0.7} />
      </mesh>
      <mesh position={line.toPoint}>
        <sphereGeometry args={[2, 8, 8]} />
        <meshBasicMaterial color={color} transparent opacity={0.7} />
      </mesh>

      {/* Label showing "Construction" when hovered or selected */}
      {(hovered || isSelected) && (
        <Html position={midpoint} center style={{ pointerEvents: 'none' }}>
          <div
            style={{
              background: CONSTRUCTION_COLOR,
              color: 'white',
              padding: '2px 6px',
              borderRadius: '4px',
              fontSize: '9px',
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.3px',
              boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
              whiteSpace: 'nowrap',
            }}
          >
            {length.toFixed(1)} mm
          </div>
        </Html>
      )}
    </group>
  );
}

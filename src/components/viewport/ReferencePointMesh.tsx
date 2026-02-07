/**
 * ReferencePointMesh
 *
 * Renders a reference point (опорная точка) as a distinctive marker.
 * Reference points are visual aids that don't become physical nodes/connectors.
 * Visual: cross or diamond shape in orange color, different from regular nodes.
 */

import { useMemo, useState, useRef } from 'react';
import { Html } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import type { ReferencePoint } from '../../types/construction';

interface ReferencePointMeshProps {
  point: ReferencePoint;
}

// Orange color for reference points (matching construction lines)
const REFERENCE_COLOR = '#f97316';
const REFERENCE_COLOR_HOVER = '#fb923c';
const REFERENCE_COLOR_SELECTED = '#ea580c';

export function ReferencePointMesh({ point }: ReferencePointMeshProps) {
  const [hovered, setHovered] = useState(false);
  const meshRef = useRef<THREE.Group>(null);

  const selection = useUIStore((s) => s.selection);
  const setSelection = useUIStore((s) => s.setSelection);
  const activeTool = useUIStore((s) => s.activeTool);
  const deleteReferencePoint = useProjectStore((s) => s.deleteReferencePoint);
  const convertReferencePointToNode = useProjectStore((s) => s.convertReferencePointToNode);

  const isSelected = selection?.type === 'node' && selection.id === `reference:${point.id}`;

  const color = isSelected
    ? REFERENCE_COLOR_SELECTED
    : hovered
      ? REFERENCE_COLOR_HOVER
      : REFERENCE_COLOR;

  // Size based on state
  const baseSize = 4;
  const size = hovered || isSelected ? baseSize * 1.3 : baseSize;

  // Create cross shape geometry for distinctive look
  const crossGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    const s = 1; // normalized, scaled later
    const t = 0.25; // thickness of cross arms

    // Draw cross shape
    shape.moveTo(-s, t);
    shape.lineTo(-t, t);
    shape.lineTo(-t, s);
    shape.lineTo(t, s);
    shape.lineTo(t, t);
    shape.lineTo(s, t);
    shape.lineTo(s, -t);
    shape.lineTo(t, -t);
    shape.lineTo(t, -s);
    shape.lineTo(-t, -s);
    shape.lineTo(-t, -t);
    shape.lineTo(-s, -t);
    shape.closePath();

    return new THREE.ShapeGeometry(shape);
  }, []);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();

    if (activeTool === 'delete') {
      deleteReferencePoint(point.id);
      return;
    }

    if (activeTool === 'select') {
      // Use 'reference:' prefix to distinguish from regular nodes
      setSelection({ type: 'node', id: `reference:${point.id}` });
    }
  };

  const handleDoubleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();

    // Convert to regular node when double-clicked
    convertReferencePointToNode(point.id);
  };

  // Get source type label
  const sourceLabel = useMemo(() => {
    switch (point.sourceType) {
      case 'intersection':
        return 'Intersection';
      case 'center':
        return 'Center';
      case 'manual':
      default:
        return 'Reference';
    }
  }, [point.sourceType]);

  return (
    <group ref={meshRef} position={point.position}>
      {/* Cross shape (billboarded toward camera would be better, but simple version here) */}
      <mesh
        geometry={crossGeometry}
        scale={[size, size, 1]}
        rotation={[Math.PI / 2, 0, 0]} // Flat on XZ plane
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
        <meshBasicMaterial color={color} side={THREE.DoubleSide} />
      </mesh>

      {/* Second cross rotated 45 degrees for diamond-like appearance */}
      <mesh
        geometry={crossGeometry}
        scale={[size * 0.7, size * 0.7, 1]}
        rotation={[Math.PI / 2, 0, Math.PI / 4]}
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
        <meshBasicMaterial color={color} side={THREE.DoubleSide} transparent opacity={0.6} />
      </mesh>

      {/* Invisible sphere for better click detection */}
      <mesh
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
        <sphereGeometry args={[size * 1.5, 8, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Label when hovered or selected */}
      {(hovered || isSelected) && (
        <Html center style={{ pointerEvents: 'none' }}>
          <div
            style={{
              background: REFERENCE_COLOR,
              color: 'white',
              padding: '2px 6px',
              borderRadius: '4px',
              fontSize: '9px',
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.3px',
              boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
              whiteSpace: 'nowrap',
              transform: 'translateY(-20px)',
            }}
          >
            {sourceLabel}
          </div>
        </Html>
      )}
    </group>
  );
}

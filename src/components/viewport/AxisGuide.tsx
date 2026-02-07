/**
 * AxisGuide
 *
 * Visual guide line showing axis snap alignment.
 * Displays a dashed line from origin to snapped position with axis label.
 */

import { useMemo } from 'react';
import { Line, Html } from '@react-three/drei';
import * as THREE from 'three';
import { useUIStore } from '../../stores/uiStore';
import { getAxisColor, getAxisLabel } from '../../utils/axisSnap';

export function AxisGuide() {
  const currentSnapAxis = useUIStore((s) => s.currentSnapAxis);
  const snapGuideStart = useUIStore((s) => s.snapGuideStart);
  const snapGuideEnd = useUIStore((s) => s.snapGuideEnd);
  const language = useUIStore((s) => s.language);

  // All hooks must be called before any conditional return
  const color = useMemo(
    () => (currentSnapAxis ? getAxisColor(currentSnapAxis) : '#888'),
    [currentSnapAxis]
  );
  const label = useMemo(
    () => (currentSnapAxis ? getAxisLabel(currentSnapAxis, language) : ''),
    [currentSnapAxis, language]
  );

  const midpoint = useMemo(() => {
    if (!snapGuideStart || !snapGuideEnd) return new THREE.Vector3();
    return new THREE.Vector3(
      (snapGuideStart[0] + snapGuideEnd[0]) / 2,
      (snapGuideStart[1] + snapGuideEnd[1]) / 2,
      (snapGuideStart[2] + snapGuideEnd[2]) / 2
    );
  }, [snapGuideStart, snapGuideEnd]);

  const points = useMemo(
    () =>
      snapGuideStart && snapGuideEnd
        ? ([snapGuideStart, snapGuideEnd] as [[number, number, number], [number, number, number]])
        : ([[0, 0, 0], [0, 0, 0]] as [[number, number, number], [number, number, number]]),
    [snapGuideStart, snapGuideEnd]
  );

  // Don't render if no active snap
  if (!currentSnapAxis || !snapGuideStart || !snapGuideEnd) {
    return null;
  }

  return (
    <>
      {/* Dashed guide line */}
      <Line
        points={points}
        color={color}
        lineWidth={2}
        dashed
        dashSize={4}
        gapSize={2}
      />

      {/* Axis label at midpoint */}
      <Html position={midpoint} center style={{ pointerEvents: 'none' }}>
        <div
          style={{
            background: color,
            color: 'white',
            padding: '2px 8px',
            borderRadius: '4px',
            fontSize: '10px',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </div>
      </Html>

      {/* End point indicator */}
      <mesh position={snapGuideEnd}>
        <sphereGeometry args={[1.5, 8, 8]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </>
  );
}

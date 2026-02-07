/**
 * PlaneIndicator
 *
 * Visual indicator showing current drawing plane near the cursor.
 * Inspired by SolidWorks Space Handle - shows mini 3D axes with active plane highlighted.
 * Only visible when draw tool is active.
 */

import { useRef, useEffect, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useUIStore, type DrawPlane } from '../../stores/uiStore';

// Reusable objects to avoid GC pressure
const _raycaster = new THREE.Raycaster();
const _mouse = new THREE.Vector2();

// Axis colors (RGB standard)
const AXIS_COLORS = {
  X: '#ef4444', // Red
  Y: '#22c55e', // Green
  Z: '#3b82f6', // Blue
};

// Which axes are active for each plane
const PLANE_AXES: Record<DrawPlane, { primary: ('X' | 'Y' | 'Z')[]; inactive: 'X' | 'Y' | 'Z' }> = {
  XZ: { primary: ['X', 'Z'], inactive: 'Y' },
  XY: { primary: ['X', 'Y'], inactive: 'Z' },
  YZ: { primary: ['Y', 'Z'], inactive: 'X' },
};

// Plane display names
const PLANE_LABELS: Record<DrawPlane, Record<string, string>> = {
  XZ: { en: 'Ground', ru: 'Земля' },
  XY: { en: 'Front', ru: 'Фронт' },
  YZ: { en: 'Side', ru: 'Бок' },
};

export function PlaneIndicator() {
  const groupRef = useRef<THREE.Group>(null);
  const [cursorPos, setCursorPos] = useState<THREE.Vector3>(new THREE.Vector3(0, 0, 0));

  const { camera, gl } = useThree();

  const activeTool = useUIStore((s) => s.activeTool);
  const drawPlane = useUIStore((s) => s.drawPlane);
  const language = useUIStore((s) => s.language);

  // Only show in draw mode
  const isVisible = activeTool === 'draw';

  // Track mouse position and update indicator position
  useEffect(() => {
    if (!isVisible) return;

    const handleMouseMove = (e: MouseEvent) => {
      // Convert mouse to NDC
      const rect = gl.domElement.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      // Reuse raycaster and mouse vector
      _mouse.set(x, y);
      _raycaster.setFromCamera(_mouse, camera);

      // Get point at fixed distance from camera
      const point = _raycaster.ray.origin.clone().add(
        _raycaster.ray.direction.clone().multiplyScalar(100)
      );

      setCursorPos(point);
    };

    gl.domElement.addEventListener('mousemove', handleMouseMove);
    return () => gl.domElement.removeEventListener('mousemove', handleMouseMove);
  }, [isVisible, camera, gl]);

  // Keep indicator facing camera
  useFrame(() => {
    if (groupRef.current && isVisible) {
      groupRef.current.lookAt(camera.position);
    }
  });

  if (!isVisible) return null;

  const planeConfig = PLANE_AXES[drawPlane];
  const label = PLANE_LABELS[drawPlane][language] || PLANE_LABELS[drawPlane].en;

  return (
    <group ref={groupRef} position={cursorPos}>
      <Html
        center
        style={{
          pointerEvents: 'none',
          userSelect: 'none',
        }}
      >
        <div className="plane-indicator">
          {/* Mini axes display */}
          <div className="axes-container">
            {/* X axis */}
            <div
              className={`axis axis-x ${planeConfig.inactive === 'X' ? 'inactive' : 'active'}`}
              style={{
                backgroundColor: AXIS_COLORS.X,
                opacity: planeConfig.inactive === 'X' ? 0.3 : 1,
              }}
            >
              <span>X</span>
            </div>

            {/* Y axis */}
            <div
              className={`axis axis-y ${planeConfig.inactive === 'Y' ? 'inactive' : 'active'}`}
              style={{
                backgroundColor: AXIS_COLORS.Y,
                opacity: planeConfig.inactive === 'Y' ? 0.3 : 1,
              }}
            >
              <span>Y</span>
            </div>

            {/* Z axis */}
            <div
              className={`axis axis-z ${planeConfig.inactive === 'Z' ? 'inactive' : 'active'}`}
              style={{
                backgroundColor: AXIS_COLORS.Z,
                opacity: planeConfig.inactive === 'Z' ? 0.3 : 1,
              }}
            >
              <span>Z</span>
            </div>
          </div>

          {/* Plane label */}
          <div className="plane-label">
            <span className="plane-name">{drawPlane}</span>
            <span className="plane-desc">{label}</span>
          </div>

          {/* Hint */}
          <div className="plane-hint">
            Tab
          </div>
        </div>

        <style>{`
          .plane-indicator {
            display: flex;
            flex-direction: row;
            align-items: center;
            gap: 6px;
            padding: 4px 8px;
            background: rgba(255, 255, 255, 0.9);
            backdrop-filter: blur(8px);
            border-radius: 8px;
            border: 1px solid rgba(226, 232, 240, 0.8);
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
            transform: translate(40px, -40px);
          }

          .axes-container {
            display: flex;
            gap: 2px;
          }

          .axis {
            width: 16px;
            height: 16px;
            border-radius: 4px;
            display: flex;
            align-items: center;
            justify-content: center;
          }

          .axis span {
            color: white;
            font-size: 9px;
            font-weight: 800;
            text-shadow: 0 1px 1px rgba(0, 0, 0, 0.3);
          }

          .axis.inactive {
            opacity: 0.3;
          }

          .plane-label {
            display: flex;
            align-items: center;
            gap: 4px;
          }

          .plane-name {
            font-size: 11px;
            font-weight: 700;
            color: #1e293b;
          }

          .plane-desc {
            display: none;
          }

          .plane-hint {
            font-size: 8px;
            font-weight: 600;
            color: #94a3b8;
            background: #f1f5f9;
            padding: 1px 4px;
            border-radius: 3px;
          }
        `}</style>
      </Html>
    </group>
  );
}

/**
 * StudioMode
 *
 * Beautiful showcase view with orthographic camera, scattered parts visualization,
 * and export functionality. The user sees their creation "in all its glory".
 */

import { useMemo } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Html, Float, OrthographicCamera } from '@react-three/drei';
import * as THREE from 'three';
import { useProjectStore, useUIStore } from '../../stores';
import { StudioOverlay } from './StudioOverlay';

// Sketch-style material for parts
function SketchMaterial({ color = '#94a3b8' }: { color?: string }) {
  return <meshStandardMaterial color={color} roughness={0.9} metalness={0.1} />;
}

// Connector visual representation
function ConnectorSketch({
  valence,
  position,
  rotation,
  scale = 1,
}: {
  valence: number;
  position: [number, number, number];
  rotation: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Center hub */}
      <mesh>
        <sphereGeometry args={[8, 16, 16]} />
        <SketchMaterial color="#64748b" />
      </mesh>
      {/* Spokes based on valence */}
      {Array.from({ length: valence }).map((_, i) => {
        const angle = (i / valence) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(angle) * 12, 0, Math.sin(angle) * 12]}
            rotation={[0, -angle + Math.PI / 2, Math.PI / 2]}
          >
            <cylinderGeometry args={[3, 3, 16]} />
            <SketchMaterial color="#94a3b8" />
          </mesh>
        );
      })}
    </group>
  );
}

// Rod visual representation
function RodSketch({
  length,
  position,
  rotation,
  scale = 1,
  color = '#94a3b8',
}: {
  length: number;
  position: [number, number, number];
  rotation: [number, number, number];
  scale?: number;
  color?: string;
}) {
  const visualLength = Math.min(length, 80);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[3, 3, visualLength, 8]} />
        <SketchMaterial color={color} />
      </mesh>
      {/* End caps */}
      <mesh position={[visualLength / 2, 0, 0]}>
        <sphereGeometry args={[4, 8, 8]} />
        <SketchMaterial color="#64748b" />
      </mesh>
      <mesh position={[-visualLength / 2, 0, 0]}>
        <sphereGeometry args={[4, 8, 8]} />
        <SketchMaterial color="#64748b" />
      </mesh>
    </group>
  );
}

// Random position generator
function randomPos(center: [number, number], radius: number): [number, number, number] {
  const r = Math.sqrt(Math.random()) * radius;
  const theta = Math.random() * Math.PI * 2;
  return [center[0] + r * Math.cos(theta), -20, center[1] + r * Math.sin(theta)];
}

// Responsive camera that adjusts zoom based on viewport size
function ResponsiveCamera() {
  const { size, camera } = useThree();

  useMemo(() => {
    if (camera.type === 'OrthographicCamera') {
      const desiredWidth = 800;
      const newZoom = size.width / desiredWidth;
      camera.zoom = Math.max(newZoom, 0.5);
      camera.updateProjectionMatrix();
    }
  }, [size, camera]);

  return null;
}

// Main studio scene content
function StudioContent() {
  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const profiles = useProjectStore((s) => s.profiles);
  const language = useUIStore((s) => s.language);

  // Calculate connector stats (group by valence)
  const connectorStats = useMemo(() => {
    const counts: Record<number, number> = {};
    const items: Array<{ valence: number; id: string }> = [];

    Object.keys(nodes).forEach((nodeId) => {
      const valence = Object.values(edges).filter(
        (e) => e.fromNode === nodeId || e.toNode === nodeId
      ).length;
      if (valence > 0) {
        items.push({ valence, id: nodeId });
        counts[valence] = (counts[valence] || 0) + 1;
      }
    });

    return { items, counts };
  }, [nodes, edges]);

  // Calculate rod stats (group by length)
  const rodStats = useMemo(() => {
    const counts: Record<number, { count: number; color: string }> = {};
    const items: Array<{ length: number; id: string; color: string }> = [];

    Object.values(edges).forEach((edge) => {
      const n1 = nodes[edge.fromNode];
      const n2 = nodes[edge.toNode];
      if (n1 && n2) {
        const p1 = new THREE.Vector3(...n1.position);
        const p2 = new THREE.Vector3(...n2.position);
        const len = Math.round(p1.distanceTo(p2));
        const profile = profiles[edge.profileId];
        const color = profile?.color || '#94a3b8';

        items.push({ length: len, id: edge.id, color });

        if (!counts[len]) {
          counts[len] = { count: 0, color };
        }
        counts[len].count++;
      }
    });

    return { items, counts };
  }, [nodes, edges, profiles]);

  // Generate scattered connector visuals (left side)
  const connectorVisuals = useMemo(() => {
    const minCount = 8;
    let visuals = connectorStats.items.map((c) => ({
      valence: c.valence,
      pos: randomPos([-180, 0], 120),
      rot: [0, Math.random() * Math.PI, 0] as [number, number, number],
      scale: 0.6 + Math.random() * 0.4,
    }));

    // Ensure minimum visual count for aesthetic
    while (visuals.length > 0 && visuals.length < minCount) {
      const src = visuals[Math.floor(Math.random() * visuals.length)];
      visuals.push({
        valence: src.valence,
        pos: randomPos([-180, 0], 120),
        rot: [0, Math.random() * Math.PI, 0] as [number, number, number],
        scale: 0.6 + Math.random() * 0.4,
      });
    }

    return visuals;
  }, [connectorStats.items]);

  // Generate scattered rod visuals (right side)
  const rodVisuals = useMemo(() => {
    const minCount = 8;
    let visuals = rodStats.items.map((r) => ({
      length: r.length,
      color: r.color,
      pos: randomPos([180, 0], 120),
      rot: [0, Math.random() * Math.PI, Math.random() * 0.2] as [number, number, number],
      scale: 0.6 + Math.random() * 0.4,
    }));

    while (visuals.length > 0 && visuals.length < minCount) {
      const src = visuals[Math.floor(Math.random() * visuals.length)];
      visuals.push({
        length: src.length,
        color: src.color,
        pos: randomPos([180, 0], 120),
        rot: [0, Math.random() * Math.PI, Math.random() * 0.2] as [number, number, number],
        scale: 0.6 + Math.random() * 0.4,
      });
    }

    return visuals;
  }, [rodStats.items]);

  return (
    <>
      <ambientLight intensity={1.2} />
      <directionalLight position={[50, 100, 50]} intensity={0.8} />

      {/* Grid floor */}
      <gridHelper args={[1000, 20, '#e2e8f0', '#f1f5f9']} position={[0, -25, 0]} />

      {/* Scattered connectors on left */}
      {connectorVisuals.map((item, i) => (
        <Float key={`c-${i}`} speed={1.5} rotationIntensity={0.1} floatIntensity={3}>
          <ConnectorSketch
            valence={item.valence}
            position={item.pos}
            rotation={item.rot}
            scale={item.scale}
          />
        </Float>
      ))}

      {/* Connectors stats table */}
      <Html position={[-320, 20, 0]} center style={{ pointerEvents: 'none' }}>
        <div className="text-slate-700 w-48" style={{ fontFamily: 'system-ui' }}>
          <h2 className="text-2xl font-black mb-3 uppercase tracking-wide">
            {language === 'ru' ? 'Коннекторы' : 'Connectors'}
          </h2>
          <div className="text-xs font-bold text-slate-400 flex justify-between border-b border-slate-300 pb-1 mb-2">
            <span>{language === 'ru' ? 'Тип' : 'Type'}</span>
            <span>{language === 'ru' ? 'Шт' : 'Qty'}</span>
          </div>
          {Object.entries(connectorStats.counts)
            .sort(([a], [b]) => Number(a) - Number(b))
            .map(([valence, count]) => (
              <div
                key={valence}
                className="flex justify-between text-lg font-bold border-b border-dashed border-slate-200 py-1"
              >
                <span>
                  {valence}-{language === 'ru' ? 'луч' : 'way'}
                </span>
                <span className="text-blue-600">{count}</span>
              </div>
            ))}
          <div className="mt-3 text-sm font-black text-slate-500">
            {language === 'ru' ? 'Всего:' : 'Total:'}{' '}
            <span className="text-blue-600">{connectorStats.items.length}</span>
          </div>
        </div>
      </Html>

      {/* Scattered rods on right */}
      {rodVisuals.map((item, i) => (
        <Float key={`r-${i}`} speed={1.2} rotationIntensity={0.05} floatIntensity={2}>
          <RodSketch
            length={item.length}
            color={item.color}
            position={item.pos}
            rotation={item.rot}
            scale={item.scale}
          />
        </Float>
      ))}

      {/* Rods stats table */}
      <Html position={[320, 20, 0]} center style={{ pointerEvents: 'none' }}>
        <div className="text-slate-700 w-48" style={{ fontFamily: 'system-ui' }}>
          <h2 className="text-2xl font-black mb-3 uppercase tracking-wide">
            {language === 'ru' ? 'Стержни' : 'Rods'}
          </h2>
          <div className="text-xs font-bold text-slate-400 flex justify-between border-b border-slate-300 pb-1 mb-2">
            <span>{language === 'ru' ? 'Длина' : 'Length'}</span>
            <span>{language === 'ru' ? 'Шт' : 'Qty'}</span>
          </div>
          {Object.entries(rodStats.counts)
            .sort(([a], [b]) => Number(a) - Number(b))
            .map(([length, data]) => (
              <div
                key={length}
                className="flex justify-between text-lg font-bold border-b border-dashed border-slate-200 py-1"
              >
                <span>{length} mm</span>
                <span className="text-blue-600">{data.count}</span>
              </div>
            ))}
          <div className="mt-3 text-sm font-black text-slate-500">
            {language === 'ru' ? 'Всего:' : 'Total:'}{' '}
            <span className="text-blue-600">{rodStats.items.length}</span>
          </div>
        </div>
      </Html>
    </>
  );
}

export function StudioMode() {
  return (
    <div className="absolute inset-0 bg-gradient-to-b from-slate-50 to-slate-100">
      {/* 3D Canvas with orthographic camera */}
      <Canvas shadows={false}>
        <OrthographicCamera makeDefault position={[0, 100, 0]} zoom={1} near={0.1} far={1000} />
        <ResponsiveCamera />
        <StudioContent />
      </Canvas>

      {/* Export overlay */}
      <StudioOverlay />
    </div>
  );
}

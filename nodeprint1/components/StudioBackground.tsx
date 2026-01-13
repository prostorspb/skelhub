import React, { useMemo } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { useStore } from '../store';
import { Node, Edge } from '../types';
import * as THREE from 'three';
import { Html } from '@react-three/drei';

// --- HELPERS ---

// Random position in a specific quadrant/area
const randomPos = (center: [number, number], radius: number): [number, number, number] => {
    const r = Math.sqrt(Math.random()) * radius;
    const theta = Math.random() * 2 * Math.PI;
    // y is -50 to be "on the floor" relative to a theoretical camera
    return [center[0] + r * Math.cos(theta), -30, center[1] + r * Math.sin(theta)];
};

// Material for the "sketch" look (dark grey for visibility against white)
const SketchMaterial = () => (
    <meshStandardMaterial
        color="#94a3b8"
        roughness={1}
        metalness={0}
    />
);

// --- COMPONENT PARTS ---

const ConnectorSketch = ({ type, position, rotation, scale = 1 }: { type: number, position: [number, number, number], rotation: [number, number, number], scale?: number }) => {
    // Simple "Star" shape for connector from top-down
    return (
        <group position={position} rotation={rotation} scale={scale}>
            {/* Center Hub */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[6, 6, 4]} />
                <SketchMaterial />
            </mesh>
            {/* Spokes based on type/valence */}
            {Array.from({ length: type }).map((_, i) => {
                const angle = (i / type) * Math.PI * 2;
                return (
                    <mesh key={i} position={[Math.cos(angle) * 10, 0, Math.sin(angle) * 10]} rotation={[0, -angle, Math.PI / 2]}>
                        <cylinderGeometry args={[3, 3, 20]} />
                        <SketchMaterial />
                    </mesh>
                )
            })}
        </group>
    );
};

const EdgeSketch = ({ length, position, rotation, scale = 1 }: { length: number, position: [number, number, number], rotation: [number, number, number], scale?: number }) => {
    // Map real length to visual length for the icon (scale down)
    const visualLength = Math.min(length, 100);

    return (
        <group position={position} rotation={rotation} scale={scale}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
                <cylinderGeometry args={[2, 2, visualLength, 8]} />
                <SketchMaterial />
            </mesh>
            {/* Caps */}
            <mesh position={[visualLength / 2, 0, 0]}>
                <sphereGeometry args={[3]} />
                <SketchMaterial />
            </mesh>
            <mesh position={[-visualLength / 2, 0, 0]}>
                <sphereGeometry args={[3]} />
                <SketchMaterial />
            </mesh>
        </group>
    );
};

// --- SCENE CONTENT ---

const BackgroundContent = () => {
    const nodes = useStore(state => state.nodes);
    const edges = useStore(state => state.edges);

    // 1. Analyze Connectors
    const connectorStats = useMemo(() => {
        const counts: Record<string, number> = {};
        const items: { type: number, id: string }[] = [];

        Object.keys(nodes).forEach(nodeId => {
            const valence = Object.values(edges).filter(e => e.fromNode === nodeId || e.toNode === nodeId).length;
            if (valence > 0) {
                items.push({ type: valence, id: nodeId });
                const key = valence.toString();
                counts[key] = (counts[key] || 0) + 1;
            }
        });
        return { items, counts };
    }, [nodes, edges]);

    // 2. Analyze Rods
    const rodStats = useMemo(() => {
        const counts: Record<string, number> = {};
        const items: { length: number, id: string }[] = [];

        Object.values(edges).forEach(edge => {
            const n1 = nodes[edge.fromNode];
            const n2 = nodes[edge.toNode];
            if (n1 && n2) {
                const p1 = new THREE.Vector3(...n1.position);
                const p2 = new THREE.Vector3(...n2.position);
                const len = Math.round(p1.distanceTo(p2));
                items.push({ length: len, id: edge.id });

                const key = len.toString();
                counts[key] = (counts[key] || 0) + 1;
            }
        });
        return { items, counts };
    }, [nodes, edges]);

    // 3. "Crowd" Logic: Ensure min 10 visuals per side
    const leftVisuals = useMemo(() => {
        const minCount = 10;
        let visuals = connectorStats.items.map(c => ({
            type: c.type,
            pos: randomPos([-150, 0], 100), // Center closer to 0
            rot: [0, Math.random() * Math.PI, 0] as [number, number, number],
            scale: 0.8 + Math.random() * 0.4
        }));

        // If fewer than minCount, duplicate random existing ones
        if (visuals.length > 0 && visuals.length < minCount) {
            while (visuals.length < minCount) {
                const src = visuals[Math.floor(Math.random() * visuals.length)];
                visuals.push({
                    type: src.type,
                    pos: randomPos([-150, 0], 100),
                    rot: [0, Math.random() * Math.PI, 0] as [number, number, number],
                    scale: 0.8 + Math.random() * 0.4
                });
            }
        }
        return visuals;
    }, [connectorStats.items]);

    const rightVisuals = useMemo(() => {
        const minCount = 10;
        let visuals = rodStats.items.map(r => ({
            length: r.length,
            pos: randomPos([150, 0], 100), // Center closer to 0
            rot: [0, Math.random() * Math.PI, Math.random() * 0.1] as [number, number, number],
            scale: 0.8 + Math.random() * 0.4
        }));

        if (visuals.length > 0 && visuals.length < minCount) {
            while (visuals.length < minCount) {
                const src = visuals[Math.floor(Math.random() * visuals.length)];
                visuals.push({
                    length: src.length,
                    pos: randomPos([150, 0], 100),
                    rot: [0, Math.random() * Math.PI, Math.random() * 0.1] as [number, number, number],
                    scale: 0.8 + Math.random() * 0.4
                });
            }
        }
        return visuals;
    }, [rodStats.items]);

    return (
        <>
            <ambientLight intensity={1.5} />
            <directionalLight position={[0, 100, 0]} intensity={1} />

            {/* Grid Pattern */}
            <gridHelper args={[2000, 40, '#cbd5e1', '#f1f5f9']} position={[0, -5, 0]} />

            <group position={[0, 0, 0]}>
                {/* LEFT COMPONENT: Connectors + Table */}
                <group>
                    {leftVisuals.map((item, i) => (
                        <ConnectorSketch key={`c-${i}`} type={item.type} position={[item.pos[0], 0, item.pos[2]]} rotation={item.rot} scale={item.scale} />
                    ))}

                    {/* Embedded HTML Table - LEFT */}
                    <Html position={[-300, 0, 0]} center transform={false} zIndexRange={[0, 0]} style={{ pointerEvents: 'none' }}>
                        <div className="font-sketch text-slate-700 w-64" style={{ transform: 'scale(1.5)' }}>
                            <h2 className="text-4xl font-bold mb-4">Коннекторы</h2>
                            <div className="flex justify-between text-xl opacity-60 font-bold border-b-2 border-slate-400 pb-1 mb-2">
                                <span>Тип</span><span>Шт.</span>
                            </div>
                            {Object.entries(connectorStats.counts).map(([type, count]) => (
                                <div key={type} className="flex justify-between text-3xl items-center border-b border-dashed border-slate-300 py-1">
                                    <span>{type}-лучевой</span>
                                    <span className="font-bold">{count}</span>
                                </div>
                            ))}
                        </div>
                    </Html>
                </group>

                {/* RIGHT COMPONENT: Rods + Table */}
                <group>
                    {rightVisuals.map((item, i) => (
                        <EdgeSketch key={`r-${i}`} length={item.length} position={[item.pos[0], 0, item.pos[2]]} rotation={item.rot} scale={item.scale} />
                    ))}

                    {/* Embedded HTML Table - RIGHT */}
                    <Html position={[300, 0, 0]} center transform={false} zIndexRange={[0, 0]} style={{ pointerEvents: 'none' }}>
                        <div className="font-sketch text-slate-700 w-64" style={{ transform: 'scale(1.5)' }}>
                            <h2 className="text-4xl font-bold mb-4">Стержни</h2>
                            <div className="flex justify-between text-xl opacity-60 font-bold border-b-2 border-slate-400 pb-1 mb-2">
                                <span>Длина</span><span>Шт.</span>
                            </div>
                            {Object.entries(rodStats.counts).map(([length, count]) => (
                                <div key={length} className="flex justify-between text-3xl items-center border-b border-dashed border-slate-300 py-1">
                                    <span>{length} мм</span>
                                    <span className="font-bold">{count}</span>
                                </div>
                            ))}
                        </div>
                    </Html>
                </group>
            </group>
        </>
    );
};

// Adjust camera zoom based on screen width to keep the "drawing" visible (responsive)
const ResponsiveCamera = () => {
    const { size, camera } = useThree();

    React.useEffect(() => {
        // We want to ensure a certain world width is always visible.
        // Let's say we want to see roughly 800 units wide (-400 to +400).
        // Orthographic camera zoom = pixels / world_units
        // zoom = size.width / 800
        if (camera.type === 'OrthographicCamera') {
            const desiredVisibleWidth = 900;
            const newZoom = size.width / desiredVisibleWidth;
            camera.zoom = Math.max(newZoom, 0.4); // Don't let it get TOO small
            camera.updateProjectionMatrix();
        }
    }, [size, camera]);

    return null;
};

const StudioBackground = () => {
    return (
        <div className="absolute inset-0 z-0 bg-white pointer-events-none">
            {/* Use a separate canvas that creates the 'drawing' background */}
            <Canvas orthographic camera={{ zoom: 1, position: [0, 100, 0], near: 0.1, far: 1000 }} shadows={false}>
                <ResponsiveCamera />
                <BackgroundContent />
            </Canvas>
        </div>
    );
};

export default StudioBackground;

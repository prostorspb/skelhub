import React, { useMemo } from 'react';
import { useStore } from '../store';
import { Node, Edge } from '../types';
import * as THREE from 'three';
import { Text, Float } from '@react-three/drei';

// Helper to get random position within a range
const randomPos = (center: [number, number], radius: number): [number, number, number] => {
  const r = Math.sqrt(Math.random()) * radius;
  const theta = Math.random() * 2 * Math.PI;
  return [center[0] + r * Math.cos(theta), -100, center[1] + r * Math.sin(theta)];
};

const SketchMaterial = () => (
  <meshStandardMaterial
    color="#ffffff"
    roughness={1}
    metalness={0}
    polygonOffset
    polygonOffsetFactor={1}
  />
);

const ConnectorSketch = ({ type, count, position, rotation }: { type: number, count: number, position: [number, number, number], rotation: [number, number, number] }) => {
  return (
    <group position={position} rotation={rotation}>
      {/* Visual representation of connector based on valence (number of connections) */}
      <mesh castShadow receiveShadow>
        {/* Simple representation: Sphere with n protruding stubs */}
        <sphereGeometry args={[8, 16, 16]} />
        <SketchMaterial />
        {/* Removed Outlines for stability */}
      </mesh>

      {/* Stubs to indicate type (valence) */}
      {Array.from({ length: type }).map((_, i) => (
        <mesh key={i} rotation={[Math.random() * Math.PI, Math.random() * Math.PI, 0]} position={[0, 0, 0]}>
          <cylinderGeometry args={[3, 3, 12]} />
          <SketchMaterial />
        </mesh>
      ))}

      {/* Label for count */}
      <Text
        position={[0, 20, 0]}
        fontSize={12}
        color="black"
        anchorX="center"
        anchorY="middle"
      // Removed custom font for stability
      >
        {`${type}-way`}
      </Text>
      <Text
        position={[0, -20, 0]}
        fontSize={10}
        color="#666"
      >
        {`x${count}`}
      </Text>
    </group>
  );
};

const EdgeSketch = ({ length, count, position, rotation }: { length: number, count: number, position: [number, number, number], rotation: [number, number, number] }) => {
  return (
    <group position={position} rotation={rotation}>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[3, 3, length, 8]} />
        <SketchMaterial />
      </mesh>

      <Text
        position={[0, 15, 0]}
        fontSize={12}
        color="black"
        anchorX="center"
        anchorY="middle"
      >
        {`Rod ${Math.round(length)}mm`}
      </Text>
      <Text
        position={[0, -15, 0]}
        fontSize={10}
        color="#666"
      >
        {`x${count}`}
      </Text>
    </group>
  );
};


const StudioScene = () => {
  const nodes = useStore(state => state.nodes);
  const edges = useStore(state => state.edges);

  // Analyze Connectors
  const connectorStats = useMemo(() => {
    const stats: Record<number, number> = {};
    const nodeIds = Object.keys(nodes);

    nodeIds.forEach(nodeId => {
      const valence = Object.values(edges).filter(e => e.fromNode === nodeId || e.toNode === nodeId).length;
      if (valence > 0) {
        stats[valence] = (stats[valence] || 0) + 1;
      }
    });

    return Object.entries(stats).map(([valence, count]) => ({
      valence: parseInt(valence),
      count
    }));
  }, [nodes, edges]);

  // Analyze Edges (Rods)
  const edgeStats = useMemo(() => {
    const stats: Record<string, { length: number, count: number }> = {};

    Object.values(edges).forEach(edge => {
      const n1 = nodes[edge.fromNode];
      const n2 = nodes[edge.toNode];
      if (n1 && n2) {
        const p1 = new THREE.Vector3(...n1.position);
        const p2 = new THREE.Vector3(...n2.position);
        const len = Math.round(p1.distanceTo(p2)); // Round to nearest mm for grouping
        const key = `len-${len}`;

        if (!stats[key]) {
          stats[key] = { length: len, count: 0 };
        }
        stats[key].count++;
      }
    });

    return Object.values(stats);
  }, [nodes, edges]);

  // Generate scattering positions
  const leftScatter = useMemo(() => {
    // Connectors on the left
    return connectorStats.map((stat, i) => ({
      ...stat,
      pos: randomPos([-300, 0], 150),
      rot: [Math.random(), Math.random(), Math.random()] as [number, number, number]
    }));
  }, [connectorStats]);

  const rightScatter = useMemo(() => {
    // Rods on the right
    return edgeStats.map((stat, i) => ({
      ...stat,
      pos: randomPos([300, 0], 150),
      rot: [0, Math.random() * Math.PI, 0] as [number, number, number] // Lay flat-ish
    }));
  }, [edgeStats]);

  return (
    <group>
      {/* Floor to catch shadows */}
      <mesh position={[0, -105, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[2000, 2000]} />
        <meshBasicMaterial color="#f8fafc" />
      </mesh>

      {/* Scattered Connectors */}
      {leftScatter.map((item, i) => (
        <Float key={`c-${i}`} speed={1} rotationIntensity={0.2} floatIntensity={5}>
          <ConnectorSketch
            type={item.valence}
            count={item.count}
            position={item.pos as any}
            rotation={item.rot}
          />
        </Float>
      ))}

      {/* Scattered Rods */}
      {rightScatter.map((item, i) => (
        <Float key={`e-${i}`} speed={1} rotationIntensity={0.1} floatIntensity={2}>
          <EdgeSketch
            length={item.length}
            count={item.count}
            position={item.pos as any}
            rotation={item.rot}
          />
        </Float>
      ))}

      {/* Decorative Pencil/Drafting lines could go here */}
    </group>
  );
};

export default StudioScene;

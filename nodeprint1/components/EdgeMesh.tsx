
import React, { useState, useMemo } from 'react';
import * as THREE from 'three';
import { useStore } from '../store';
import { Edge } from '../types';
import { Cylinder, Html, Edges } from '@react-three/drei';

interface EdgeMeshProps {
  edge: Edge;
}

const EdgeMesh: React.FC<EdgeMeshProps> = ({ edge }) => {
  const nodes = useStore(state => state.nodes);
  const materials = useStore(state => state.materials);
  const setSelection = useStore(state => state.setSelection);
  const setFocusTarget = useStore(state => state.setFocusTarget);
  const selection = useStore(state => state.selection);
  const activeTool = useStore(state => state.activeTool);
  const activeModule = useStore(state => state.activeModule);
  const deleteEdge = useStore(state => state.deleteEdge);

  const [hovered, setHovered] = useState(false);

  // New 3-module system: frame, builder, studio
  const isBuilderModule = activeModule === 'builder';
  const isStudioModule = activeModule === 'studio';

  const from = nodes[edge.fromNode];
  const to = nodes[edge.toNode];
  const material = materials[edge.materialId];

  if (!from || !to || !material) return null;

  const start = new THREE.Vector3(...from.position);
  const end = new THREE.Vector3(...to.position);
  const dist = start.distanceTo(end);
  const center = start.clone().lerp(end, 0.5);
  const dir = end.clone().sub(start).normalize();

  // Base Quaternion (Y-up alignment)
  const quaternion = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir
  );

  const isSelected = selection?.type === 'edge' && selection.id === edge.id;

  const handleClick = (e: any) => {
    e.stopPropagation();
    if (activeModule === 'frame' && activeTool === 'delete') {
      deleteEdge(edge.id);
    } else {
      setSelection({ type: 'edge', id: edge.id });
    }
  };

  // Double-click opens focus mode with floating editor
  const handleDoubleClick = (e: any) => {
    e.stopPropagation();
    setFocusTarget({ type: 'edge', id: edge.id });
  };

  const isInvalid = dist < material.insertionDepth * 2;

  // --- VISUAL LENGTH CALCULATION ---
  // In Frame mode: Show schematic line (Center to Center)
  // In Builder/Studio mode: Show REAL physical rod (Cut Length).
  let visualLength = dist;
  if (activeModule !== 'frame') {
      // Calculate Cut Length: Distance - (Depth * 2)
      visualLength = Math.max(1, dist - (material.insertionDepth * 2));
  }

  // --- PROFILE LOGIC ---
  let radius = material.outerDimension / 2;
  let radialSegments = 16;
  let rotationY = 0;

  if (activeModule !== 'frame') {
      if (material.shape === 'square') {
          radius = (material.outerDimension / 2) * Math.sqrt(2);
          radialSegments = 4;
          rotationY = Math.PI / 4;
      } else if (material.shape === 'polygon') {
          radius = material.outerDimension / 2;
          radialSegments = material.sides || 6;
      }
  }

  // --- VISUAL CONTEXT ---
  let opacity = 1;
  let transparent = false;
  let color = material.color;
  let showLabel = false;
  let roughness = 0.7;
  let metalness = 0;
  let wireframe = false;

  if (activeModule === 'frame') {
    // SCHEMATIC VIEW: Thin blue semi-transparent lines
    radius = 0.75;
    radialSegments = 6;
    rotationY = 0;
    transparent = true;
    opacity = 0.6;
    color = isSelected ? "#ef4444" : "#3b82f6";
    if (hovered) color = "#60a5fa";
  } else if (isBuilderModule) {
    // BUILDER VIEW: Shows real materials with transparency
    color = isSelected ? "#ef4444" : hovered ? "#60a5fa" : material.color;
    showLabel = hovered || isSelected;
    if (isInvalid) { color = "#b91c1c"; }
    roughness = 0.4;
    transparent = true;
    opacity = 0.7;
    if (isSelected) {
        opacity = 0.9;
    }
  } else if (isStudioModule) {
    // STUDIO VIEW: Sketch/blueprint-like appearance (light with dark edges)
    color = isSelected ? "#93c5fd" : "#cbd5e1"; // Light sketch color
    transparent = false;
    opacity = 1;
    roughness = 0.3;
    metalness = 0.1;
    showLabel = false; // Labels shown in panels, not on model
  }

  return (
    <group position={center} quaternion={quaternion} renderOrder={isBuilderModule ? 20 : 10}>
      <group rotation={[0, rotationY, 0]}>
        <Cylinder
          args={[radius, radius, visualLength, radialSegments]}
          onClick={handleClick}
          onDoubleClick={handleDoubleClick}
          onPointerOver={(e) => { e.stopPropagation(); setHovered(true); }}
          onPointerOut={(e) => { e.stopPropagation(); setHovered(false); }}
        >
          <meshStandardMaterial
            color={color}
            transparent={transparent}
            opacity={opacity}
            roughness={roughness}
            metalness={metalness}
            flatShading={material.shape !== 'round' && activeModule !== 'frame'}
            wireframe={wireframe}
            depthWrite={!transparent}
          />
          {/* Sketch edges for studio mode */}
          {isStudioModule && <Edges color="#475569" threshold={15} />}
        </Cylinder>

        {/* Wireframe overlay for builder mode to see edges clearly while keeping transparency */}
        {isBuilderModule && (
             <Cylinder args={[radius, radius, visualLength, radialSegments]}>
                <meshBasicMaterial color={material.color} wireframe transparent opacity={0.1} />
             </Cylinder>
        )}
      </group>

      {showLabel && (
        <Html distanceFactor={15} center>
          <div className={`px-2 py-1 rounded-[6px] text-[9px] font-black border-2 border-white/40 shadow-xl pointer-events-none whitespace-nowrap ${
            isSelected ? 'bg-red-600 text-white' : isStudioModule ? 'bg-slate-700 text-white' : 'bg-slate-900 text-white opacity-80'
          }`}>
            {Math.round(dist)} mm
          </div>
        </Html>
      )}
    </group>
  );
};

export default EdgeMesh;

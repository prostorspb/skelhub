
import React, { useState, useRef, useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { useStore } from '../store';
import { Node, Edge, Material, AIVisualParams } from '../types';
import { Sphere, Box, Cylinder, Html, Edges } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { Sparkles } from 'lucide-react';

interface NodeMeshProps {
  node: Node;
}

interface ConnectorExtensionProps {
  node: Node;
  edge: Edge;
  nodes: Record<string, Node>;
  materials: Record<string, Material>;
  color: string;
  opacity: number;
  transparent: boolean;
  roughness: number;
  metalness: number;
  isActiveModule: boolean;
  emissive?: string;
  isConnectorsModule: boolean;
}

const ProceduralLeg: React.FC<{
  legLength: number;
  startRadius: number;
  endRadius: number;
  hasShoulder: boolean;
  shoulderRadius: number;
  pegLength: number;
  pegRadius: number;
  color: string;
  opacity: number;
  transparent: boolean;
  roughness: number;
  metalness: number;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  emissive?: string;
  startOffset: number;
  isConnectorsModule: boolean;
}> = ({ 
    legLength, startRadius, endRadius, hasShoulder, shoulderRadius, pegLength, pegRadius,
    color, opacity, transparent, roughness, metalness, position, quaternion, emissive, startOffset,
    isConnectorsModule
}) => {
    const legCenterY = startOffset + (legLength / 2);
    const pegCenterY = startOffset + legLength + (pegLength / 2);
    const edgeColor = emissive ? "#ffffff" : "#60a5fa";
    return (
        <group position={position} quaternion={quaternion}>
            <mesh position={[0, legCenterY, 0]}>
                <cylinderGeometry args={[endRadius, startRadius, legLength, 16]} />
                <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} transparent={transparent} opacity={opacity} depthWrite={true} emissive={emissive || "black"} emissiveIntensity={emissive ? 0.5 : 0} />
                {isConnectorsModule && <Edges color={edgeColor} threshold={15} />}
            </mesh>
            {hasShoulder && (
                <>
                     <mesh position={[0, pegCenterY, 0]}>
                        <cylinderGeometry args={[pegRadius, pegRadius, pegLength, 16]} />
                         <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} transparent={transparent} opacity={opacity} wireframe={false} depthWrite={true} emissive={emissive || "black"} emissiveIntensity={emissive ? 0.5 : 0} />
                        {isConnectorsModule && <Edges color={edgeColor} threshold={15} />}
                    </mesh>
                    <mesh position={[0, pegCenterY + pegLength/2 + 0.5, 0]}>
                        <coneGeometry args={[pegRadius, 1, 16]} />
                        <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} transparent={transparent} opacity={opacity} emissive={emissive || "black"} emissiveIntensity={emissive ? 0.5 : 0} />
                    </mesh>
                </>
            )}
        </group>
    );
};

const ConnectorExtension: React.FC<ConnectorExtensionProps> = ({ 
  node, edge, nodes, materials, color, opacity, transparent, roughness, metalness, emissive, isConnectorsModule
}) => {
  const { connectorConfig } = useStore();
  const otherNodeId = edge.fromNode === node.id ? edge.toNode : edge.fromNode;
  const otherNode = nodes[otherNodeId], material = materials[edge.materialId];
  if (!otherNode || !material) return null;
  const start = new THREE.Vector3(...node.position), end = new THREE.Vector3(...otherNode.position), dist = start.distanceTo(end), dir = end.clone().sub(start).normalize(), quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const isPeg = material.connectionType === 'peg' && material.form === 'tube', minWall = 0.5, centerRadius = connectorConfig.baseSize / 2, gripLength = Math.max(material.insertionDepth, material.outerDimension), maxAllowedNeck = Math.max(0, (dist / 2) - centerRadius - (isPeg ? 0 : gripLength)), effectiveNeck = Math.min(connectorConfig.neckLength, maxAllowedNeck);
  let endRadius = 0, pegRadius = 0, hasShoulder = false, legLength = 0, pegLength = 0;
  if (isPeg) { legLength = centerRadius + Math.max(1, effectiveNeck); endRadius = material.outerDimension / 2; hasShoulder = true; pegLength = material.insertionDepth; pegRadius = (material.innerDiameter / 2) - 0.1; }
  else { legLength = centerRadius + effectiveNeck + gripLength; const r = material.outerDimension / 2 * (1 + connectorConfig.thickening); endRadius = Math.max(r, material.outerDimension/2 + minWall); hasShoulder = false; }
  return <ProceduralLeg legLength={legLength} startRadius={centerRadius * (1 - connectorConfig.taper * 0.5)} endRadius={endRadius} hasShoulder={hasShoulder} shoulderRadius={endRadius} pegLength={pegLength} pegRadius={pegRadius} color={color} opacity={opacity} transparent={transparent} roughness={roughness} metalness={metalness} position={new THREE.Vector3(0,0,0)} quaternion={quaternion} emissive={emissive} startOffset={0} isConnectorsModule={isConnectorsModule} />;
};

// --- NEW: AI PROCEDURAL MESH COMPONENT ---
// Now accepts connected directions to stretch the mesh
const AIProceduralMesh = ({ params, radius, isSelected, onClick, onHover, onOut, connectedVectors }: { 
    params: AIVisualParams, 
    radius: number, 
    isSelected: boolean,
    onClick: (e: any) => void,
    onHover: (e: any) => void,
    onOut: (e: any) => void,
    connectedVectors: THREE.Vector3[]
}) => {
    const meshRef = useRef<THREE.Mesh>(null);
    const geometryRef = useRef<THREE.BufferGeometry>(null);

    // Initial Geometry - High detail for smooth stretching
    const { initialPositions } = useMemo(() => {
        const geo = new THREE.IcosahedronGeometry(radius, 16); 
        const posAttribute = geo.attributes.position;
        const positions: THREE.Vector3[] = [];
        for (let i = 0; i < posAttribute.count; i++) {
            positions.push(new THREE.Vector3().fromBufferAttribute(posAttribute, i));
        }
        return { initialPositions: positions };
    }, [radius]);

    // Apply Deformations based on params AND connections
    useEffect(() => {
        if (!geometryRef.current) return;
        
        const positions = geometryRef.current.attributes.position;
        const { shapeType, distortion } = params;
        const seed = Math.random() * 100;
        
        // Stretch length depends on base radius. We want legs to stick out about 15-20mm usually.
        // Let's approximate leg length based on distortion factor.
        const legExtensionLength = radius * 2.5; 

        for (let i = 0; i < initialPositions.length; i++) {
            const v = initialPositions[i].clone();
            const originalLen = v.length();
            const dir = v.clone().normalize();
            
            // 1. Calculate Leg Extension (Metaball-like influence)
            let legInfluence = 0;
            
            if (connectedVectors.length > 0) {
                let maxDot = 0;
                for (const connDir of connectedVectors) {
                    const dot = dir.dot(connDir);
                    if (dot > maxDot) maxDot = dot;
                }
                
                // If vertex aligns with a leg, stretch it.
                // Power function controls the "sharpness" or thickness of the leg.
                // Higher power = thinner leg. Lower power = fatter blend.
                if (maxDot > 0) {
                    // Start stretching only if alignment is significant (>0.5) to keep core somewhat round
                    const thicknessFactor = 12; // Controls how "conical" the leg is
                    legInfluence = Math.pow(maxDot, thicknessFactor);
                }
            }

            // 2. Calculate Noise (Texture/Organic feel)
            let noise = 0;
            if (shapeType === 'organic') {
                const freq = 1.2;
                noise = (Math.sin(v.x * freq + seed) + Math.cos(v.y * freq + seed) + Math.sin(v.z * freq + seed));
                noise *= (radius * 0.15 * distortion);
            } else if (shapeType === 'crystalline') {
                const n = Math.random() - 0.5;
                noise = (n > 0.2 ? n * 2 : n * 0.5) * (radius * 0.3 * distortion);
            } else if (shapeType === 'architectural') {
                const step = 2;
                noise = (Math.round(v.x/step) + Math.round(v.y/step) + Math.round(v.z/step)) % 2 === 0 ? 1 : -1;
                noise *= (radius * 0.1 * distortion);
            }

            // Combine: Base Radius + Leg Extension + Noise
            const totalDisplacement = originalLen + (legInfluence * legExtensionLength) + noise;
            
            const newPos = dir.multiplyScalar(totalDisplacement);
            positions.setXYZ(i, newPos.x, newPos.y, newPos.z);
        }
        
        geometryRef.current.computeVertexNormals();
        positions.needsUpdate = true;

    }, [params, initialPositions, radius, connectedVectors]);

    return (
        <mesh 
            ref={meshRef} 
            onClick={onClick} 
            onPointerOver={onHover} 
            onPointerOut={onOut}
        >
            <bufferGeometry ref={geometryRef}>
                <bufferAttribute
                    attach="attributes-position"
                    count={initialPositions.length}
                    array={new Float32Array(initialPositions.length * 3)}
                    itemSize={3}
                />
            </bufferGeometry>
            <meshStandardMaterial 
                color={isSelected ? "#f97316" : params.color || "#3b82f6"} 
                roughness={params.roughness ?? 0.2} 
                metalness={params.metalness ?? 0.6}
                flatShading={params.shapeType === 'crystalline' || params.shapeType === 'architectural'}
                emissive={isSelected ? "#c2410c" : "#000000"}
                emissiveIntensity={0.2}
            />
        </mesh>
    );
};

const NodeMesh: React.FC<NodeMeshProps> = ({ node }) => {
  const { setSelection, selection, activeTool, activeModule, deleteNode, edges, nodes, materials, connectorConfig, highlightedNodeIds, setFocusTarget } = useStore();
  const [hovered, setHovered] = useState(false);
  const isSelected = selection?.type === 'node' && selection.id === node.id;
  const isHighlighted = highlightedNodeIds.includes(node.id);
  const hasCustom = !!node.customScad;
  const isAiNode = hasCustom && !!node.aiParams;
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (groupRef.current) {
        const targetScale = isHighlighted || isSelected ? 1.15 : 1;
        groupRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.2);
    }
  });

  const handleClick = (e: any) => {
    e.stopPropagation();
    if (activeModule === 'frame') {
      if (activeTool === 'delete') { deleteNode(node.id); return; }
    }
    setSelection({ type: 'node', id: node.id });
  };

  // Double-click opens focus mode with floating editor
  const handleDoubleClick = (e: any) => {
    e.stopPropagation();
    setFocusTarget({ type: 'node', id: node.id });
  };

  const handleHover = (e: any) => { e.stopPropagation(); setHovered(true); };
  const handleOut = (e: any) => { e.stopPropagation(); setHovered(false); };

  const { baseSize, primitiveShape } = connectorConfig;
  let GeometryComponent: any = Sphere;
  let args: any[] = [baseSize/2, 32, 32];
  let color = isSelected ? "#ef4444" : hovered ? "#f87171" : "#1e293b";
  let opacity = 1;
  let transparent = false;
  let roughness = 0.5;
  let metalness = 0.5;
  let emissive = undefined;

  // In new 3-module system: frame, builder, studio
  // Builder mode combines rods, connectors, panels functionality
  const isBuilderModule = activeModule === 'builder';
  const isStudioModule = activeModule === 'studio';

  // Calculate connected vectors for AI Mesh stretching
  const connectedVectors = useMemo(() => {
      if (!isAiNode) return [];
      const vectors: THREE.Vector3[] = [];
      const myPos = new THREE.Vector3(...node.position);
      
      (Object.values(edges) as Edge[]).forEach(edge => {
          let otherId: string | null = null;
          if (edge.fromNode === node.id) otherId = edge.toNode;
          else if (edge.toNode === node.id) otherId = edge.fromNode;
          
          if (otherId && nodes[otherId]) {
              const otherPos = new THREE.Vector3(...nodes[otherId].position);
              vectors.push(otherPos.sub(myPos).normalize());
          }
      });
      return vectors;
  }, [edges, node.position, nodes, isAiNode]);


  if (activeModule === 'frame') {
      args = [1.5, 16, 16];
      color = isSelected ? "#fbbf24" : hovered ? "#f87171" : "#ef4444";
      metalness = 0.1;
      roughness = 0.8;
  } else if (isBuilderModule || isStudioModule) {
      color = "#1e293b";
      roughness = 0.2;
      metalness = 0.5;
      const r = baseSize / 2;

      // STANDARD GEOMETRY LOGIC (Non-AI)
      if (primitiveShape === 'cube') { GeometryComponent = Box; args = [baseSize, baseSize, baseSize]; }
      else if (primitiveShape === 'polygon') { GeometryComponent = Cylinder; args = [r, r, baseSize/2, 6]; }

      // Builder mode styling
      if (isBuilderModule) {
          transparent = true;
          opacity = 0.6;
          color = "#3b82f6";

          if (isSelected) {
              color = "#f97316";
              opacity = 0.9;
              emissive = "#c2410c";
          }
          if (isHighlighted) {
              color = "#ef4444";
              emissive = "#ef4444";
              opacity = 0.85;
          }
      }

      // Studio mode: sketch/blueprint-like appearance (light with dark edges)
      if (isStudioModule) {
          transparent = false;
          opacity = 1;
          color = isSelected ? "#93c5fd" : "#e2e8f0"; // Light sketch color
          roughness = 0.3;
          metalness = 0.1;
      }
  }

  const edgeColor = isStudioModule ? "#475569" : (emissive ? "#ffffff" : "#60a5fa");

  return (
    <group position={node.position} ref={groupRef} renderOrder={isBuilderModule ? (isSelected ? 100 : 0) : (transparent ? 10 : 0)}>

      {/* RENDER LOGIC: AI MESH vs STANDARD MESH */}
      {isBuilderModule && isAiNode && node.aiParams ? (
          <AIProceduralMesh
            params={node.aiParams}
            radius={baseSize/2}
            isSelected={isSelected}
            onClick={handleClick}
            onHover={handleHover}
            onOut={handleOut}
            connectedVectors={connectedVectors}
          />
      ) : (
          <GeometryComponent
            args={args}
            onClick={handleClick}
            onDoubleClick={handleDoubleClick}
            onPointerOver={handleHover}
            onPointerOut={handleOut}
          >
            <meshStandardMaterial
                color={color}
                roughness={roughness}
                metalness={metalness}
                transparent={transparent}
                opacity={opacity}
                depthWrite={!transparent || isSelected}
                side={transparent ? THREE.DoubleSide : THREE.FrontSide}
                emissive={emissive}
                emissiveIntensity={emissive ? 0.4 : 0}
            />
            {(isBuilderModule || isStudioModule) && !hasCustom && <Edges color={edgeColor} threshold={15} />}
          </GeometryComponent>
      )}

      {/*
        CONNECTOR LEGS:
        If using AI Node, we SKIP rendering standard legs because the AI mesh now stretches to cover them.
        This creates the "One Object" look the user requested.
      */}
      {activeModule !== 'frame' && (!isBuilderModule || !isAiNode) && (Object.values(edges) as Edge[]).filter(e => e.fromNode === node.id || e.toNode === node.id).map(edge => (
         <ConnectorExtension key={edge.id} edge={edge} node={node} nodes={nodes} materials={materials} color={color} opacity={opacity} transparent={transparent} roughness={roughness} metalness={metalness} isActiveModule={true} emissive={emissive} isConnectorsModule={isBuilderModule} />
      ))}

      {isSelected && isBuilderModule && (
        <Html distanceFactor={15} style={{ pointerEvents: 'none' }}>
          <div className="bg-orange-600 text-white text-[8px] font-black px-2 py-1 rounded shadow-xl border border-white/20 uppercase tracking-tighter -translate-y-10 whitespace-nowrap z-50 flex items-center gap-2">
             {hasCustom && <Sparkles size={10}/>}
             {hasCustom ? `AI ${node.aiParams?.shapeType || 'CUSTOM'}` : "PROCEDURAL CORE"}
          </div>
        </Html>
      )}
    </group>
  );
};
export default NodeMesh;

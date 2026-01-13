
import React, { useMemo, useState } from 'react';
import * as THREE from 'three';
import { useStore } from '../store';
import { Panel, Edge, Material } from '../types';
import { Extrude } from '@react-three/drei';

interface PanelMeshProps {
  nodeIds: string[];
  panelData?: Panel; // If null, it's a ghost panel
  isGhost?: boolean;
  ghostId?: string;
}

const PanelMesh: React.FC<PanelMeshProps> = ({ nodeIds, panelData, isGhost, ghostId }) => {
  const nodes = useStore(state => state.nodes);
  const edges = useStore(state => state.edges);
  const materials = useStore(state => state.materials);
  const connectorConfig = useStore(state => state.connectorConfig);
  const setSelection = useStore(state => state.setSelection);
  const selection = useStore(state => state.selection);
  const activeModule = useStore(state => state.activeModule);
  
  const [hovered, setHovered] = useState(false);

  // Helper to find edge between two nodes
  const findEdge = (id1: string, id2: string): Edge | undefined => {
      return (Object.values(edges) as Edge[]).find(e =>
          (e.fromNode === id1 && e.toNode === id2) || (e.fromNode === id2 && e.toNode === id1)
      );
  };

  // Get rod radius accounting for profile shape (square/polygon)
  const getRodProfileRadius = (materialId: string): number => {
      const mat = materials[materialId];
      if (!mat) return 3;

      if (mat.shape === 'square') {
          // Square profile rotated 45° - effective radius is outerDimension/2 * sqrt(2)
          return (mat.outerDimension / 2) * Math.sqrt(2);
      }
      return mat.outerDimension / 2;
  };

  // Calculate connector leg end radius (the thick end that touches the rod)
  const getConnectorLegEndRadius = (nodeId: string, targetNodeId: string): number => {
      const edge = findEdge(nodeId, targetNodeId);
      if (!edge) return connectorConfig.baseSize / 2;

      const mat = materials[edge.materialId];
      if (!mat) return connectorConfig.baseSize / 2;

      const isPeg = mat.connectionType === 'peg' && mat.form === 'tube';

      if (isPeg) {
          return mat.outerDimension / 2;
      } else {
          // Sleeve: endRadius = outerDimension/2 * (1 + thickening)
          const minWall = 0.5;
          const r = (mat.outerDimension / 2) * (1 + connectorConfig.thickening);
          return Math.max(r, mat.outerDimension / 2 + minWall);
      }
  };

  // Calculate connector leg length (determines exclusion zone radius at corner)
  const getConnectorLegLength = (nodeId: string, targetNodeId: string): number => {
      const edge = findEdge(nodeId, targetNodeId);
      if (!edge) return connectorConfig.baseSize / 2;

      const mat = materials[edge.materialId];
      if (!mat) return connectorConfig.baseSize / 2;

      const centerRadius = connectorConfig.baseSize / 2;
      const isPeg = mat.connectionType === 'peg' && mat.form === 'tube';
      const gripLength = Math.max(mat.insertionDepth, mat.outerDimension);

      // Calculate effective neck length
      const effectiveNeck = Math.min(connectorConfig.neckLength, connectorConfig.neckLength);

      if (isPeg) {
          return centerRadius + Math.max(1, effectiveNeck);
      } else {
          return centerRadius + effectiveNeck + gripLength;
      }
  };

  const { geometry, position, quaternion } = useMemo(() => {
    // 1. Get Node Positions
    const points3D = nodeIds.map(id => {
        const n = nodes[id];
        return n ? new THREE.Vector3(...n.position) : null;
    }).filter(Boolean) as THREE.Vector3[];

    if (points3D.length < 3) return { geometry: null, position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };

    // 2. Calculate Centroid
    const centroid = new THREE.Vector3();
    points3D.forEach(p => centroid.add(p));
    centroid.divideScalar(points3D.length);

    // 3. Calculate Normal
    const v1 = new THREE.Vector3().subVectors(points3D[1], points3D[0]);
    const v2 = new THREE.Vector3().subVectors(points3D[2], points3D[1]);
    const normal = new THREE.Vector3().crossVectors(v1, v2).normalize();

    // 4. Local Coordinate System
    const up = new THREE.Vector3(0, 0, 1);
    const quaternion = new THREE.Quaternion().setFromUnitVectors(up, normal);
    const inverseRot = quaternion.clone().invert();

    // 5. Project to 2D
    let points2D = points3D.map(p => {
        const local = p.clone().sub(centroid).applyQuaternion(inverseRot);
        return new THREE.Vector2(local.x, local.y);
    });

    // 6. Enforce Counter-Clockwise (CCW) Winding
    // CRITICAL: We must sync the geometric points order with the Node ID lookup order
    // to ensure we get the correct rod thicknesses for each edge.
    const isCW = THREE.ShapeUtils.isClockWise(points2D);
    if (isCW) {
        points2D.reverse();
    }
    const orderedNodeIds = isCW ? [...nodeIds].reverse() : [...nodeIds];

    // 7. Generate Shape
    const shape = new THREE.Shape();
    
    if (isGhost) {
        shape.moveTo(points2D[0].x, points2D[0].y);
        for(let i=1; i<points2D.length; i++) shape.lineTo(points2D[i].x, points2D[i].y);
        shape.closePath();
    } else {
        const gap = panelData?.offset ?? 0;
        const count = points2D.length;

        for (let i = 0; i < count; i++) {
            const prevIdx = (i - 1 + count) % count;
            const currIdx = i;
            const nextIdx = (i + 1) % count;

            const prev = points2D[prevIdx];
            const curr = points2D[currIdx];
            const next = points2D[nextIdx];

            const currNodeId = orderedNodeIds[currIdx];
            const prevNodeId = orderedNodeIds[prevIdx];
            const nextNodeId = orderedNodeIds[nextIdx];

            // Get connector leg radii in direction of adjacent nodes
            const legRadiusToPrev = getConnectorLegEndRadius(currNodeId, prevNodeId);
            const legRadiusToNext = getConnectorLegEndRadius(currNodeId, nextNodeId);

            // Get rod radii with profile shape consideration
            const edgeIn = findEdge(prevNodeId, currNodeId);
            const edgeOut = findEdge(currNodeId, nextNodeId);
            const rodRadiusIn = edgeIn ? getRodProfileRadius(edgeIn.materialId) : 3;
            const rodRadiusOut = edgeOut ? getRodProfileRadius(edgeOut.materialId) : 3;

            // Use maximum of leg radius and rod radius for offset
            const offsetIn = Math.max(legRadiusToPrev, rodRadiusIn) + gap;
            const offsetOut = Math.max(legRadiusToNext, rodRadiusOut) + gap;

            // Calculate connector exclusion zone radius at corner
            // Use connector body radius (centerRadius) as base, not leg length
            const centerRadius = connectorConfig.baseSize / 2;
            // R should be just large enough to clear the connector body at the corner
            const R = Math.max(centerRadius, legRadiusToPrev, legRadiusToNext) + gap;

            // Edge direction vectors
            const vIn = new THREE.Vector2().subVectors(curr, prev).normalize();
            const vOut = new THREE.Vector2().subVectors(next, curr).normalize();

            // Normals (CCW 90deg: -y, x) -> Points INWARD for CCW polygon
            const nIn = new THREE.Vector2(-vIn.y, vIn.x);
            const nOut = new THREE.Vector2(-vOut.y, vOut.x);

            // Points on offset lines
            const p1 = curr.clone().add(nIn.clone().multiplyScalar(offsetIn));
            const p2 = curr.clone().add(nOut.clone().multiplyScalar(offsetOut));

            // Find intersection of offset lines
            const det = vIn.x * vOut.y - vIn.y * vOut.x;
            let sharpCorner: THREE.Vector2;

            if (Math.abs(det) < 0.0001) {
                sharpCorner = p1.clone().add(p2).multiplyScalar(0.5);
            } else {
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const t = (dx * vOut.y - dy * vOut.x) / det;
                sharpCorner = new THREE.Vector2(p1.x + t * vIn.x, p1.y + t * vIn.y);
            }

            // When gap=0, use sharp corners to maximize panel coverage
            // Only use arcs when gap > 0 to create visible space around connectors
            if (gap === 0 || sharpCorner.distanceTo(curr) > R) {
                // Use sharp corner - panel extends to maximum coverage
                if (i === 0) shape.moveTo(sharpCorner.x, sharpCorner.y);
                else shape.lineTo(sharpCorner.x, sharpCorner.y);
            } else {
                // Gap > 0 and corner is inside exclusion zone - cut with arc
                const distBack = Math.sqrt(Math.max(0, R * R - offsetIn * offsetIn));
                const h1 = p1.clone().sub(vIn.clone().multiplyScalar(distBack));

                const distFwd = Math.sqrt(Math.max(0, R * R - offsetOut * offsetOut));
                const h2 = p2.clone().add(vOut.clone().multiplyScalar(distFwd));

                if (i === 0) shape.moveTo(h1.x, h1.y);
                else shape.lineTo(h1.x, h1.y);

                const ang1 = Math.atan2(h1.y - curr.y, h1.x - curr.x);
                const ang2 = Math.atan2(h2.y - curr.y, h2.x - curr.x);

                // Draw arc CLOCKWISE to cut around connector
                shape.absarc(curr.x, curr.y, R, ang1, ang2, true);
            }
        }
        shape.closePath();
    }

    return { geometry: shape, position: centroid, quaternion };

  }, [nodeIds, nodes, edges, materials, connectorConfig.baseSize, connectorConfig.thickening, connectorConfig.neckLength, panelData?.offset, isGhost]);

  if (!geometry) return null;

  const handleClick = (e: any) => {
    // Panels can be clicked in builder mode (which combines rods, connectors, panels)
    if (activeModule !== 'builder') return;
    e.stopPropagation();

    if (isGhost && ghostId) {
        setSelection({ type: 'ghost', id: ghostId, data: nodeIds });
    } else if (panelData) {
        setSelection({ type: 'panel', id: panelData.id });
    }
  };

  const isSelected = panelData ? (selection?.type === 'panel' && selection.id === panelData.id) 
                               : (selection?.type === 'ghost' && selection.id === ghostId);
  
  let color = panelData?.color || '#ffffff';
  let opacity = panelData?.opacity || 0.5;
  let thickness = panelData?.thickness || 2;

  if (isGhost) {
      if (isSelected) {
          color = '#22c55e';
          opacity = 0.4;
          thickness = 1;
      } else {
          color = hovered ? '#3b82f6' : '#94a3b8';
          opacity = hovered ? 0.2 : 0.05;
          thickness = 0.5;
      }
  } else if (isSelected) {
      color = '#3b82f6';
      opacity = 0.8;
  }

  return (
    <group position={position} quaternion={quaternion} renderOrder={isGhost ? 5 : 20}>
      <Extrude
        args={[geometry, { depth: thickness, bevelEnabled: false, curveSegments: 64 }]}
        onClick={handleClick}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(true); }}
        onPointerOut={(e) => { e.stopPropagation(); setHovered(false); }}
        position={[0, 0, -thickness / 2]}
      >
         <meshStandardMaterial 
            color={color} 
            transparent 
            opacity={opacity} 
            side={THREE.DoubleSide}
            depthWrite={!isGhost}
            emissive={isGhost && isSelected ? "#4ade80" : "#000000"}
            emissiveIntensity={isGhost && isSelected ? 0.5 : 0}
         />
      </Extrude>
      
       {isSelected && (
          <lineSegments>
             <edgesGeometry args={[new THREE.ExtrudeGeometry(geometry, { depth: thickness, bevelEnabled: false })]} />
             <meshBasicMaterial color="white" />
          </lineSegments>
      )}
    </group>
  );
};

export default PanelMesh;

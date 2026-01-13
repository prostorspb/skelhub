
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { OrbitControls, PivotControls, Line, Html, Plane, Environment, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../store';
import NodeMesh from './NodeMesh';
import EdgeMesh from './EdgeMesh';
import PanelMesh from './PanelMesh';
import StudioScene from './StudioScene';
import FloatingEditor from './FloatingEditor';
import { Node, Edge, DrawingAxis, Vector3Tuple, Panel } from '../types';

// --- CAMERA CONTROLLER WITH FOCUS MODE ---
const CameraController = () => {
  const { camera } = useThree(state => state);
  const controlsRef = useRef<any>(null);
  const nodes = useStore(state => state.nodes);
  const edges = useStore(state => state.edges);
  const panels = useStore(state => state.panels);
  const requestedView = useStore(state => state.requestedView);
  const requestView = useStore(state => state.requestView);
  const focusTarget = useStore(state => state.focusTarget);

  const modelCenter = useMemo(() => {
    const nodeArray = Object.values(nodes) as Node[];
    if (nodeArray.length === 0) return new THREE.Vector3(0, 0, 0);

    const box = new THREE.Box3();
    nodeArray.forEach(n => box.expandByPoint(new THREE.Vector3(...n.position)));
    const center = new THREE.Vector3();
    box.getCenter(center);
    return center;
  }, [nodes]);

  // Calculate focus target position
  const focusPosition = useMemo(() => {
    if (!focusTarget) return null;

    if (focusTarget.type === 'node') {
      const node = nodes[focusTarget.id];
      if (node) return new THREE.Vector3(...node.position);
    }

    if (focusTarget.type === 'edge') {
      const edge = edges[focusTarget.id];
      if (edge) {
        const n1 = nodes[edge.fromNode];
        const n2 = nodes[edge.toNode];
        if (n1 && n2) {
          return new THREE.Vector3(
            (n1.position[0] + n2.position[0]) / 2,
            (n1.position[1] + n2.position[1]) / 2,
            (n1.position[2] + n2.position[2]) / 2
          );
        }
      }
    }

    if (focusTarget.type === 'panel') {
      const panel = panels[focusTarget.id];
      if (panel && panel.nodeIds.length > 0) {
        const positions = panel.nodeIds
          .map(id => nodes[id])
          .filter(Boolean)
          .map(n => new THREE.Vector3(...n.position));
        if (positions.length > 0) {
          const center = new THREE.Vector3();
          positions.forEach(p => center.add(p));
          center.divideScalar(positions.length);
          return center;
        }
      }
    }

    return null;
  }, [focusTarget, nodes, edges, panels]);

  // Smooth camera zoom to focus target
  useFrame(() => {
    if (controlsRef.current) {
      const targetPosition = focusPosition || modelCenter;
      controlsRef.current.target.lerp(targetPosition, 0.1);

      // If focusing, zoom camera closer
      if (focusPosition) {
        const idealDistance = 150;
        const currentDistance = camera.position.distanceTo(focusPosition);
        if (currentDistance > idealDistance * 1.5) {
          const direction = camera.position.clone().sub(focusPosition).normalize();
          const targetCameraPos = focusPosition.clone().add(direction.multiplyScalar(idealDistance));
          camera.position.lerp(targetCameraPos, 0.05);
        }
      }

      controlsRef.current.update();
    }
  });

  useEffect(() => {
    if (!requestedView) return;
    const distance = 600;
    const cameraPos = new THREE.Vector3();

    switch (requestedView) {
      case 'top': cameraPos.set(modelCenter.x, modelCenter.y + distance, modelCenter.z); break;
      case 'front': cameraPos.set(modelCenter.x, modelCenter.y, modelCenter.z + distance); break;
      case 'right': cameraPos.set(modelCenter.x + distance, modelCenter.y, modelCenter.z); break;
      case 'iso': cameraPos.set(modelCenter.x + distance, modelCenter.y + distance, modelCenter.z + distance); break;
    }

    camera.position.copy(cameraPos);
    camera.lookAt(modelCenter);
    if (controlsRef.current) {
      controlsRef.current.target.copy(modelCenter);
      controlsRef.current.update();
    }
    requestView(null);
  }, [requestedView, camera, requestView, modelCenter]);

  return <OrbitControls ref={controlsRef} makeDefault minDistance={2} maxDistance={5000} />;
};

const PointAxes = ({ position, size = 20, thickness = 2 }: { position: Vector3Tuple, size?: number, thickness?: number }) => {
  return (
    <group position={position} renderOrder={100}>
      <Line points={[[0, 0, 0], [size, 0, 0]]} color="#ff3333" lineWidth={thickness} transparent opacity={1} depthTest={false} />
      <Line points={[[0, 0, 0], [0, size, 0]]} color="#33ff33" lineWidth={thickness} transparent opacity={1} depthTest={false} />
      <Line points={[[0, 0, 0], [0, 0, size]]} color="#3333ff" lineWidth={thickness} transparent opacity={1} depthTest={false} />
    </group>
  );
};

const GhostEdge = () => {
  const { selection, nodes, edges, activeTool, gridSnap, addNode, addEdge, setSelection, lockedAxis, setLockedAxis, t, activeModule } = useStore(state => state);
  const T = t().editor;
  const { raycaster, mouse, camera } = useThree(state => state);
  const [targetPos, setTargetPos] = useState<Vector3Tuple | null>(null);
  const [isSnapping, setIsSnapping] = useState(false);
  const [snapType, setSnapType] = useState<'node' | 'edge' | null>(null);

  const planeConfigs = {
    xy: { planeColor: '#22c55e', lineColor: '#16a34a', label: 'XY', normal: new THREE.Vector3(0, 0, 1), rot: [0, 0, 0] },
    yz: { planeColor: '#ef4444', lineColor: '#dc2626', label: 'YZ', normal: new THREE.Vector3(1, 0, 0), rot: [0, Math.PI / 2, 0] },
    zx: { planeColor: '#3b82f6', lineColor: '#2563eb', label: 'ZX', normal: new THREE.Vector3(0, 1, 0), rot: [-Math.PI / 2, 0, 0] },
  };

  useEffect(() => {
    if (activeTool === 'draw' && !lockedAxis) setLockedAxis('xy');
  }, [activeTool, lockedAxis, setLockedAxis]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelection(null);
      if (e.key === 'Tab' && activeTool === 'draw') {
        e.preventDefault();
        const modes: DrawingAxis[] = ['xy', 'yz', 'zx'];
        const currentIndex = modes.indexOf(lockedAxis as any);
        const nextIndex = (currentIndex + 1) % modes.length;
        setLockedAxis(modes[nextIndex]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTool, lockedAxis, setLockedAxis, setSelection]);

  useFrame(() => {
    // Only allow drawing in FRAME module
    if (activeModule !== 'frame' || activeTool !== 'draw') {
      if (targetPos) setTargetPos(null);
      return;
    }

    raycaster.setFromCamera(mouse, camera);
    const ray = raycaster.ray;

    // 1. Check Node Snap (Priority 1)
    let closestNode: Node | null = null;
    let minDistance = 15;

    (Object.values(nodes) as Node[]).forEach((node) => {
      if (selection?.type === 'node' && selection.id === node.id) return;
      const nodePos = new THREE.Vector3(...node.position);
      const distToRay = ray.distanceToPoint(nodePos);
      if (distToRay < minDistance) {
        minDistance = distToRay;
        closestNode = node;
      }
    });

    if (closestNode) {
      setTargetPos(closestNode.position);
      setIsSnapping(true);
      setSnapType('node');
      return;
    }

    // 2. Check Edge Snap (Priority 2)
    let closestEdgePoint: THREE.Vector3 | null = null;
    let minEdgeDist = 10;

    (Object.values(edges) as Edge[]).forEach(edge => {
      const n1 = nodes[edge.fromNode];
      const n2 = nodes[edge.toNode];
      if (!n1 || !n2) return;
      const start = new THREE.Vector3(...n1.position);
      const end = new THREE.Vector3(...n2.position);

      // Find distance between Ray and Segment
      const segment = new THREE.Line3(start, end);
      const pointOnSegment = new THREE.Vector3();
      const pointOnRay = new THREE.Vector3();
      ray.distanceSqToSegment(start, end, pointOnRay, pointOnSegment);

      // This is distance in 3D world space, we need screen space feel or just robust 3D dist
      // Using 3D distance is fine if threshold is adequate
      const dist = pointOnRay.distanceTo(pointOnSegment);

      if (dist < minEdgeDist) {
        minEdgeDist = dist;
        closestEdgePoint = pointOnSegment;
      }
    });

    if (closestEdgePoint) {
      setTargetPos(closestEdgePoint.toArray() as Vector3Tuple);
      setIsSnapping(true);
      setSnapType('edge');
      return;
    }

    // 3. Grid Snap (Fallback)
    setIsSnapping(false);
    setSnapType(null);
    const intersection = new THREE.Vector3();
    if (selection?.type === 'node') {
      const startNode = nodes[selection.id];
      if (!startNode) return;
      const startVec = new THREE.Vector3(...startNode.position);
      const config = planeConfigs[lockedAxis as keyof typeof planeConfigs] || planeConfigs.xy;
      const plane = new THREE.Plane(config.normal, -config.normal.dot(startVec));
      raycaster.ray.intersectPlane(plane, intersection);

      let snappedPos: Vector3Tuple = [
        Math.round(intersection.x / gridSnap) * gridSnap,
        Math.round(intersection.y / gridSnap) * gridSnap,
        Math.round(intersection.z / gridSnap) * gridSnap
      ];
      if (lockedAxis === 'xy') snappedPos[2] = startVec.z;
      else if (lockedAxis === 'yz') snappedPos[0] = startVec.x;
      else if (lockedAxis === 'zx') snappedPos[1] = startVec.y;
      setTargetPos(snappedPos);
    } else {
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      raycaster.ray.intersectPlane(plane, intersection);
      setTargetPos([Math.round(intersection.x / gridSnap) * gridSnap, 0, Math.round(intersection.z / gridSnap) * gridSnap]);
    }
  });

  const handlePointerDown = (e: any) => {
    if (activeModule !== 'frame' || activeTool !== 'draw' || !targetPos) return;
    e.stopPropagation();

    // Check if clicking existing node
    const existingNode = (Object.values(nodes) as Node[]).find(n =>
      n.position[0] === targetPos[0] &&
      n.position[1] === targetPos[1] &&
      n.position[2] === targetPos[2]
    );

    if (existingNode) {
      if (selection?.type === 'node') addEdge(selection.id, existingNode.id);
      setSelection({ type: 'node', id: existingNode.id });
    } else {
      // Create new node (This will trigger splitEdge logic in store if targetPos is on an edge)
      const newNodeId = addNode(targetPos);
      if (selection?.type === 'node') addEdge(selection.id, newNodeId);
      setSelection({ type: 'node', id: newNodeId });
    }
  };

  if (activeModule !== 'frame' || activeTool !== 'draw' || !targetPos) return null;

  const startNode = selection?.type === 'node' ? nodes[selection.id] : null;
  const startPos = startNode?.position;
  const currentConfig = (lockedAxis && planeConfigs[lockedAxis as keyof typeof planeConfigs]) || { planeColor: '#94a3b8', lineColor: '#334155', label: T.auto, rot: [0, 0, 0] };

  let snapLabel = currentConfig.label;
  if (isSnapping) {
    snapLabel = snapType === 'node' ? "NODE" : "EDGE";
  }

  return (
    <group>
      {startPos && lockedAxis && !isSnapping && (
        <group position={startPos} rotation={currentConfig.rot as any} renderOrder={0}>
          <Plane args={[1000, 1000]}>
            <meshBasicMaterial
              color={currentConfig.planeColor}
              transparent
              opacity={0.05}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </Plane>
          <gridHelper
            args={[1000, 50, currentConfig.lineColor, currentConfig.lineColor]}
            rotation={[Math.PI / 2, 0, 0]}
            onUpdate={(self) => {
              if (self.material instanceof THREE.Material) {
                self.material.transparent = true;
                self.material.opacity = 0.2;
              }
            }}
          />
        </group>
      )}

      {startPos && (
        <Line
          points={[startPos, targetPos]}
          color={isSnapping ? "#ef4444" : currentConfig.lineColor}
          lineWidth={5}
          transparent
          opacity={1}
          renderOrder={5}
          depthTest={false}
        />
      )}

      <group position={targetPos} onClick={handlePointerDown} renderOrder={100}>
        <mesh>
          <sphereGeometry args={[isSnapping ? 6 : 4, 16, 16]} />
          <meshBasicMaterial color={isSnapping ? "#ef4444" : currentConfig.lineColor} depthTest={false} />
        </mesh>
        <Html position={[20, 20, 0]} center style={{ pointerEvents: 'none' }}>
          <div className={`flex items-center gap-1.5 px-2 py-1 rounded font-black text-[10px] border border-white/20 uppercase shadow-2xl transition-colors ${isSnapping ? 'bg-red-600 text-white' : 'bg-slate-900 text-white'}`}>
            {snapLabel}
          </div>
        </Html>
      </group>
    </group>
  );
};

const TransformOverlay = () => {
  const { selection, nodes, moveNode, gridSnap, activeTool, saveHistory, activeModule } = useStore(state => state);

  // Disable move transform if not in Frame module or not selecting a node
  if (activeModule !== 'frame' || selection?.type !== 'node' || activeTool !== 'select') return null;

  const node = nodes[selection.id];
  if (!node) return null;

  return (
    <PivotControls
      anchor={[0, 0, 0]}
      depthTest={false}
      fixed={false}
      scale={25}
      activeAxes={[true, true, true]}
      onDragStart={saveHistory}
      onDrag={(l) => {
        const position = new THREE.Vector3();
        position.setFromMatrixPosition(l);
        const snapped: Vector3Tuple = [
          Math.round(position.x / gridSnap) * gridSnap,
          Math.round(position.y / gridSnap) * gridSnap,
          Math.round(position.z / gridSnap) * gridSnap
        ];
        moveNode(selection.id, snapped);
      }}
    />
  );
};

// --- BLUEPRINT GRID FOR STUDIO MODE ---
const BlueprintGrid = () => {
  const gridSize = 2000;
  const gridDivisions = 100;
  const smallGridDivisions = 500;

  return (
    <group rotation={[-Math.PI / 2, 0, 0]} position={[0, -50, 0]}>
      {/* Main grid */}
      <gridHelper
        args={[gridSize, gridDivisions, '#94a3b8', '#cbd5e1']}
        rotation={[Math.PI / 2, 0, 0]}
      />
      {/* Fine grid */}
      <gridHelper
        args={[gridSize, smallGridDivisions, '#e2e8f0', '#e2e8f0']}
        rotation={[Math.PI / 2, 0, 0]}
      />
      {/* Background plane */}
      <mesh position={[0, 0, -1]}>
        <planeGeometry args={[gridSize, gridSize]} />
        <meshBasicMaterial color="#f8fafc" transparent opacity={0.95} />
      </mesh>
    </group>
  );
};

// --- FOCUS OVERLAY (dims background when focusing) ---
const FocusOverlay = () => {
  const focusTarget = useStore(state => state.focusTarget);
  const setFocusTarget = useStore(state => state.setFocusTarget);

  if (!focusTarget) return null;

  return (
    <mesh
      position={[0, 0, 0]}
      renderOrder={-1}
      onClick={(e) => {
        e.stopPropagation();
        setFocusTarget(null);
      }}
    >
      <planeGeometry args={[10000, 10000]} />
      <meshBasicMaterial
        color="#000000"
        transparent
        opacity={0.3}
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
};

const Scene = () => {
  const nodes = useStore(state => state.nodes);
  const edges = useStore(state => state.edges);
  const panels = useStore(state => state.panels);
  const activeModule = useStore(state => state.activeModule);
  const focusTarget = useStore(state => state.focusTarget);

  // Background color based on module (now 3 modules: frame, builder, studio)
  // Studio mode uses blueprint-style light background
  const bgColor = activeModule === 'frame' ? '#f8fafc' :
    activeModule === 'builder' ? '#f1f5f9' :
      activeModule === 'studio' ? '#f8fafc' : '#f8fafc';

  // --- GHOST FACE DETECTION ALGORITHM ---
  // Calculates potential panels based on graph cycles
  // Now available in builder mode instead of dedicated panels mode
  const ghostCycles = useMemo(() => {
    if (activeModule !== 'builder') return [];

    const adj: Record<string, string[]> = {};
    const edgesList = Object.values(edges) as Edge[];

    edgesList.forEach(e => {
      if (!adj[e.fromNode]) adj[e.fromNode] = [];
      if (!adj[e.toNode]) adj[e.toNode] = [];
      if (!adj[e.fromNode].includes(e.toNode)) adj[e.fromNode].push(e.toNode);
      if (!adj[e.toNode].includes(e.fromNode)) adj[e.toNode].push(e.fromNode);
    });

    const cycles: { id: string, path: string[] }[] = [];
    const visitedSignatures = new Set<string>();

    // 1. Helper to validate if a cycle is a valid panel candidate
    const isValidCandidate = (path: string[]) => {
      if (new Set(path).size !== path.length) return false; // Contains duplicates

      // A. CHORDLESS CHECK:
      // Ensure the cycle doesn't contain any internal edges (chords)
      // If an edge exists between two non-adjacent nodes in the path, this path is a super-cycle of smaller ones.
      for (let i = 0; i < path.length; i++) {
        for (let j = i + 2; j < path.length; j++) {
          // Check if connecting edge exists in graph (except for the loop closing edge)
          if (i === 0 && j === path.length - 1) continue;

          const u = path[i];
          const v = path[j];

          // Check if an edge exists between u and v
          const hasInternalEdge = edgesList.some(e =>
            (e.fromNode === u && e.toNode === v) || (e.fromNode === v && e.toNode === u)
          );

          if (hasInternalEdge) return false; // Cycle is split by a chord, invalid as a primitive face
        }
      }

      // B. PLANARITY CHECK:
      // 3 points are always planar. >3 must be checked.
      if (path.length > 3) {
        const pts = path.map(id => nodes[id]).filter(Boolean).map(n => new THREE.Vector3(...n.position));
        if (pts.length < 4) return true;

        // Plane defined by first 3 points
        const plane = new THREE.Plane().setFromCoplanarPoints(pts[0], pts[1], pts[2]);

        // Check remaining points
        for (let k = 3; k < pts.length; k++) {
          if (Math.abs(plane.distanceToPoint(pts[k])) > 0.1) return false; // Not coplanar
        }
      }

      return true;
    };

    // 2. DFS for Cycle Finding
    const findCycles = (start: string, current: string, path: string[], depth: number) => {
      if (depth > 5) return; // Limit face complexity to pentagons/hexagons for now
      const neighbors = adj[current] || [];

      for (const next of neighbors) {
        if (next === start && path.length >= 3) {
          // Found a cycle
          const sortedIds = [...path].sort();
          const sortedKey = sortedIds.join('|');

          if (!visitedSignatures.has(sortedKey)) {
            // Check rigorous validity before adding
            if (isValidCandidate(path)) {
              visitedSignatures.add(sortedKey);
              cycles.push({
                id: `ghost-${sortedIds.join('-')}`,
                path: [...path]
              });
            }
          }
          continue;
        }

        if (!path.includes(next)) {
          findCycles(start, next, [...path, next], depth + 1);
        }
      }
    };

    Object.keys(nodes).forEach(nodeId => {
      findCycles(nodeId, nodeId, [nodeId], 1);
    });

    // 3. Final Filter: Exclude cycles that already have a real panel
    const existingSignatures = new Set((Object.values(panels) as Panel[]).map(p => [...p.nodeIds].sort().join('|')));

    return cycles.filter(c => {
      const sig = [...c.path].sort().join('|');
      return !existingSignatures.has(sig);
    });

  }, [nodes, edges, panels, activeModule]);


  return (
    <>
      {/* Studio mode: Transparent background for Editor3D (shows separate background layer) */}
      {/* Studio mode: Transparent background for Editor3D (shows separate background layer) */}
      {activeModule === 'studio' ? (
        null /* do not attach background color */
      ) : (
        <>
          <color attach="background" args={[bgColor]} />
          <ambientLight intensity={1.5} />
          <pointLight position={[1000, 1000, 1000]} intensity={2} />
        </>
      )}

      {/* Focus overlay (dims background when focusing on element) */}
      <FocusOverlay />

      <GhostEdge />

      <group>
        {(Object.values(nodes) as Node[]).map(node => (
          <NodeMesh key={node.id} node={node} />
        ))}
        {(Object.values(edges) as Edge[]).map(edge => (
          <EdgeMesh key={edge.id} edge={edge} />
        ))}
      </group>

      {/* Render Real Panels */}
      <group>
        {
          (Object.values(panels) as Panel[]).map(panel => (
            <PanelMesh key={panel.id} nodeIds={panel.nodeIds} panelData={panel} />
          ))
        }
      </group >

      {/* Render Ghost Panels (Potential Faces) - now in builder mode */}
      {
        activeModule === 'builder' && (
          <group>
            {ghostCycles.map((cycle) => (
              <PanelMesh
                key={cycle.id}
                nodeIds={cycle.path}
                isGhost={true}
                ghostId={cycle.id}
              />
            ))}
          </group>
        )
      }

      <TransformOverlay />

      {/* Floating Editor for focus mode */}
      <FloatingEditor />

      <CameraController />
    </>
  );
};

const Editor3D = () => {
  const activeModule = useStore(state => state.activeModule);
  const setSelection = useStore(state => state.setSelection);

  return (
    <div className={`w-full h-full relative overflow-hidden ${activeModule === 'studio' ? 'bg-transparent' : 'bg-white'}`}>
      <Canvas
        shadows
        camera={{ position: [600, 600, 600], fov: 40, near: 0.1, far: 10000 }}
        gl={{ antialias: true, alpha: true, stencil: false }}
        onPointerMissed={(e) => {
          // Only deselect on actual clicks (type='click'), ignoring drags
          if (e.type === 'click') {
            setSelection(null);
          }
        }}
      >
        <Scene />
      </Canvas>
    </div>
  );
};

export default Editor3D;

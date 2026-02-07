/**
 * StudioViewport
 *
 * 3D viewport for Studio mode with two display modes:
 * - Preview: Opaque connectors and rods
 * - Assembly: Transparent connectors with numbered labels
 */

import { useRef, useMemo, useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, Html, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import { useProjectStore } from '../../stores/projectStore';
import { useUIStore } from '../../stores/uiStore';
import {
  generateConnectorGeometry,
  createCoreGeometry,
  getPortQuaternion,
  type ConnectorInfo,
  type PortGeometry,
} from '../../services';

// ============================================
// Types
// ============================================

interface StudioViewportProps {
  connectors: ConnectorInfo[];
  isAssemblyMode: boolean;
  onReady?: (controls: { focusOnConnector: (index: number) => void }) => void;
}

// ============================================
// Connector Mesh for Studio
// ============================================

interface StudioConnectorProps {
  connector: ConnectorInfo;
  isAssemblyMode: boolean;
  isHovered: boolean;
  isFocused: boolean;
}

function StudioConnector({ connector, isAssemblyMode, isHovered, isFocused }: StudioConnectorProps) {
  const edges = useProjectStore((s) => s.edges);
  const nodes = useProjectStore((s) => s.nodes);
  const profiles = useProjectStore((s) => s.profiles);
  const connectorConfig = useProjectStore((s) => s.connectorConfig);

  const node = nodes[connector.nodeId];

  // Get connected edges
  const connectedEdges = useMemo(() => {
    if (!node) return [];

    return Object.values(edges).filter(
      (e) => e.fromNode === node.id || e.toNode === node.id
    );
  }, [edges, node]);

  // Generate geometry
  const geometry = useMemo(() => {
    if (!node) return null;

    return generateConnectorGeometry({
      node,
      connectedEdges,
      nodes,
      profiles,
      coreConfig: connectorConfig.coreConfig,
      globalTolerance: connectorConfig.tolerance,
      globalWallThickness: connectorConfig.wallThickness > 0 ? connectorConfig.wallThickness : undefined,
      globalInsertionDepth: connectorConfig.insertionDepth > 0 ? connectorConfig.insertionDepth : undefined,
      globalGripLength: connectorConfig.gripLength > 0 ? connectorConfig.gripLength : undefined,
    });
  }, [node, connectedEdges, nodes, profiles, connectorConfig]);

  const coreGeometry = useMemo(() => {
    if (!geometry) return null;
    return createCoreGeometry(geometry);
  }, [geometry]);

  if (!node || !geometry || !coreGeometry) return null;

  // Colors
  const color = isFocused ? '#3b82f6' : isHovered ? '#22c55e' : '#6366f1';
  const opacity = isAssemblyMode ? 0.3 : 1.0;

  const coreRadius = geometry.coreSize / 2;

  return (
    <group position={node.position}>
      {/* Core */}
      <mesh geometry={coreGeometry}>
        <meshPhysicalMaterial
          color={color}
          roughness={0.3}
          metalness={0.1}
          transparent={isAssemblyMode}
          opacity={opacity}
          depthWrite={!isAssemblyMode}
        />
      </mesh>

      {/* Wireframe - only in Assembly mode */}
      {isAssemblyMode && (
        <lineSegments>
          <edgesGeometry args={[coreGeometry]} />
          <lineBasicMaterial color={color} transparent opacity={0.6} />
        </lineSegments>
      )}

      {/* Ports */}
      {geometry.ports.map((port) => (
        <StudioPort
          key={port.id}
          port={port}
          coreRadius={coreRadius}
          coreType={geometry.coreType}
          color={color}
          opacity={opacity}
          isAssemblyMode={isAssemblyMode}
        />
      ))}

      {/* Number label (assembly mode) */}
      {isAssemblyMode && (
        <Html
          position={[0, coreRadius + 10, 0]}
          center
          style={{ pointerEvents: 'none' }}
        >
          <div
            className={`
              px-2 py-1 rounded-lg font-black text-sm
              ${isFocused
                ? 'bg-blue-600 text-white shadow-lg'
                : isHovered
                  ? 'bg-green-500 text-white'
                  : 'bg-white/90 text-slate-700 border border-slate-200'
              }
            `}
          >
            {connector.index}
          </div>
        </Html>
      )}

      {/* Focused indicator */}
      {isFocused && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -coreRadius - 2, 0]}>
          <ringGeometry args={[coreRadius + 5, coreRadius + 8, 32]} />
          <meshBasicMaterial color="#3b82f6" transparent opacity={0.5} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}

// ============================================
// Port Mesh for Studio
// ============================================

interface StudioPortProps {
  port: PortGeometry;
  coreRadius: number;
  coreType: 'sphere' | 'cube' | 'polygon';
  color: string;
  opacity: number;
  isAssemblyMode: boolean;
}

function StudioPort({ port, coreRadius, coreType, color, opacity, isAssemblyMode }: StudioPortProps) {
  const quaternion = useMemo(() => {
    return getPortQuaternion(port.direction);
  }, [port.direction]);

  const outerRadius = port.outerDiameter / 2;
  const innerRadius = port.innerDiameter / 2;
  const chamferBaseRadius = port.chamferBaseSize / 2;
  const chamferTopRadius = port.chamferTopSize / 2;
  const isSquare = port.profileShape === 'square';
  const rotation = isSquare ? Math.PI / 4 : 0;

  // Calculate positions
  const chamferBaseOffset = useMemo(() => {
    if (coreType === 'sphere') {
      const r = chamferBaseRadius;
      const R = coreRadius;
      if (r < R) {
        return Math.sqrt(R * R - r * r);
      }
      return R * 0.7;
    }
    return coreRadius;
  }, [coreType, coreRadius, chamferBaseRadius]);

  const chamferCenter = chamferBaseOffset + port.chamferHeight / 2;
  const shoulderPosition = chamferBaseOffset + port.chamferHeight;
  const portBodyStart = chamferBaseOffset + port.chamferHeight;
  const portBodyCenter = portBodyStart + port.length / 2;

  const chamferPos = useMemo(() => {
    return new THREE.Vector3(
      port.direction[0] * chamferCenter,
      port.direction[1] * chamferCenter,
      port.direction[2] * chamferCenter
    );
  }, [port.direction, chamferCenter]);

  const shoulderPos = useMemo(() => {
    return new THREE.Vector3(
      port.direction[0] * shoulderPosition,
      port.direction[1] * shoulderPosition,
      port.direction[2] * shoulderPosition
    );
  }, [port.direction, shoulderPosition]);

  const portPos = useMemo(() => {
    return new THREE.Vector3(
      port.direction[0] * portBodyCenter,
      port.direction[1] * portBodyCenter,
      port.direction[2] * portBodyCenter
    );
  }, [port.direction, portBodyCenter]);

  return (
    <group>
      {/* Chamfer */}
      <group position={chamferPos} quaternion={quaternion}>
        <mesh rotation={[0, rotation, 0]}>
          <cylinderGeometry args={[
            chamferTopRadius,
            chamferBaseRadius,
            port.chamferHeight,
            port.sides
          ]} />
          <meshPhysicalMaterial
            color={color}
            roughness={0.3}
            metalness={0.1}
            transparent={isAssemblyMode}
            opacity={isAssemblyMode ? opacity * 0.9 : 1.0}
            depthWrite={!isAssemblyMode}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Shoulder (for tubes) */}
      {port.shoulderHeight > 0 && (
        <group position={shoulderPos} quaternion={quaternion}>
          <mesh rotation={[-Math.PI / 2, rotation, 0]}>
            <ringGeometry args={[
              outerRadius,
              port.shoulderDiameter / 2,
              port.sides,
              1
            ]} />
            <meshPhysicalMaterial
              color={color}
              roughness={0.3}
              metalness={0.1}
              transparent={isAssemblyMode}
              opacity={isAssemblyMode ? opacity : 1.0}
              depthWrite={!isAssemblyMode}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}

      {/* Port body */}
      <group position={portPos} quaternion={quaternion}>
        <mesh rotation={[0, rotation, 0]}>
          <cylinderGeometry args={[outerRadius, outerRadius, port.length, port.sides]} />
          <meshPhysicalMaterial
            color={color}
            roughness={0.3}
            metalness={0.1}
            transparent={isAssemblyMode}
            opacity={isAssemblyMode ? opacity * 0.8 : 1.0}
            depthWrite={!isAssemblyMode}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Hole (for sleeve) */}
        {innerRadius > 0 && !isAssemblyMode && (
          <mesh rotation={[0, rotation, 0]}>
            <cylinderGeometry args={[innerRadius, innerRadius, port.length + 1, port.sides]} />
            <meshStandardMaterial color="#1a1a2e" roughness={0.8} />
          </mesh>
        )}
      </group>
    </group>
  );
}

// ============================================
// Arc Mesh for Studio (fillets, curves)
// ============================================

interface StudioArcProps {
  arcId: string;
  isAssemblyMode: boolean;
}

function StudioArc({ arcId, isAssemblyMode }: StudioArcProps) {
  const arcEdges = useProjectStore((s) => s.arcEdges);
  const nodes = useProjectStore((s) => s.nodes);

  const arc = arcEdges[arcId];
  const fromNode = arc ? nodes[arc.fromNode] : undefined;
  const toNode = arc ? nodes[arc.toNode] : undefined;

  // Build curve
  const curveGeometry = useMemo(() => {
    if (!arc || !fromNode || !toNode) return null;

    const from = new THREE.Vector3(...fromNode.position);
    const to = new THREE.Vector3(...toNode.position);

    const arcPeak = arc.controlPoint
      ? new THREE.Vector3(...arc.controlPoint)
      : from.clone().add(to).multiplyScalar(0.5);

    const curve = new THREE.CatmullRomCurve3(
      [from, arcPeak, to],
      false,
      'catmullrom',
      0.5
    );

    // Create tube geometry along the curve
    const radius = arc.printDiameter / 2;
    return new THREE.TubeGeometry(curve, 32, radius, 16, false);
  }, [arc, fromNode, toNode]);

  if (!arc || !fromNode || !toNode || !curveGeometry) return null;

  const color = '#6366f1'; // Indigo - same as connectors
  const opacity = isAssemblyMode ? 0.3 : 1.0;

  return (
    <group>
      <mesh geometry={curveGeometry}>
        <meshPhysicalMaterial
          color={color}
          roughness={0.3}
          metalness={0.1}
          transparent={isAssemblyMode}
          opacity={opacity}
          depthWrite={!isAssemblyMode}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Wireframe in assembly mode */}
      {isAssemblyMode && (
        <lineSegments>
          <edgesGeometry args={[curveGeometry]} />
          <lineBasicMaterial color={color} transparent opacity={0.4} />
        </lineSegments>
      )}
    </group>
  );
}

// ============================================
// Edge Mesh for Studio
// ============================================

interface StudioEdgeProps {
  edgeId: string;
  isAssemblyMode: boolean;
  isHovered: boolean;
}

function StudioEdge({ edgeId, isAssemblyMode, isHovered }: StudioEdgeProps) {
  const edges = useProjectStore((s) => s.edges);
  const nodes = useProjectStore((s) => s.nodes);
  const profiles = useProjectStore((s) => s.profiles);

  const edge = edges[edgeId];
  if (!edge) return null;

  const n1 = nodes[edge.fromNode];
  const n2 = nodes[edge.toNode];
  if (!n1 || !n2) return null;

  const profile = profiles[edge.profileId];
  const color = isHovered ? '#22c55e' : (profile?.color || '#94a3b8');
  const radius = (profile?.outer_diameter || 8) / 2;

  // Calculate line geometry
  const start = new THREE.Vector3(...n1.position);
  const end = new THREE.Vector3(...n2.position);
  const direction = end.clone().sub(start);
  const length = direction.length();
  const center = start.clone().add(end).multiplyScalar(0.5);

  // Rotation to align with edge direction
  const quaternion = new THREE.Quaternion();
  quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());

  const opacity = isAssemblyMode ? 0.2 : 1.0;

  return (
    <group position={center} quaternion={quaternion}>
      <mesh>
        <cylinderGeometry args={[radius, radius, length, 8]} />
        <meshStandardMaterial
          color={color}
          transparent={isAssemblyMode}
          opacity={opacity}
          depthWrite={!isAssemblyMode}
        />
      </mesh>
    </group>
  );
}

// ============================================
// Scene Content
// ============================================

interface SceneContentProps {
  connectors: ConnectorInfo[];
  controlsRef: React.MutableRefObject<any>;
  isAssemblyMode: boolean;
}

function SceneContent({ connectors, controlsRef, isAssemblyMode }: SceneContentProps) {
  const edges = useProjectStore((s) => s.edges);
  const arcEdges = useProjectStore((s) => s.arcEdges);
  const focusedConnector = useUIStore((s) => s.studioFocusedConnector);
  const hoveredConnector = useUIStore((s) => s.studioHoveredConnector);
  const hoveredRod = useUIStore((s) => s.studioHoveredRod);

  // Edge IDs to render
  const edgeIds = useMemo(() => Object.keys(edges), [edges]);

  // Arc IDs to render
  const arcIds = useMemo(() => Object.keys(arcEdges), [arcEdges]);

  // Find hovered edge (rod index matches edge order)
  const hoveredEdgeId = useMemo(() => {
    if (hoveredRod === null) return null;
    const edgeArray = Object.values(edges);
    // Rod indices are 1-based
    return edgeArray[hoveredRod - 1]?.id || null;
  }, [edges, hoveredRod]);

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.8} />
      <directionalLight position={[50, 100, 50]} intensity={0.6} />
      <directionalLight position={[-50, 50, -50]} intensity={0.3} />

      {/* Grid - only in Assembly mode */}
      {isAssemblyMode && (
        <gridHelper args={[500, 50, '#e2e8f0', '#f1f5f9']} position={[0, -1, 0]} />
      )}

      {/* Edges (rods) */}
      {edgeIds.map((edgeId) => (
        <StudioEdge
          key={edgeId}
          edgeId={edgeId}
          isAssemblyMode={isAssemblyMode}
          isHovered={edgeId === hoveredEdgeId}
        />
      ))}

      {/* Arc Edges (fillets, curves) */}
      {arcIds.map((arcId) => (
        <StudioArc
          key={arcId}
          arcId={arcId}
          isAssemblyMode={isAssemblyMode}
        />
      ))}

      {/* Connectors */}
      {connectors.map((connector) => (
        <StudioConnector
          key={connector.nodeId}
          connector={connector}
          isAssemblyMode={isAssemblyMode}
          isHovered={hoveredConnector === connector.index}
          isFocused={focusedConnector === connector.index}
        />
      ))}

      {/* OrbitControls */}
      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.1}
        minDistance={50}
        maxDistance={500}
      />
    </>
  );
}

// ============================================
// Camera Controller
// ============================================

interface CameraControllerProps {
  connectors: ConnectorInfo[];
  controlsRef: React.MutableRefObject<any>;
}

function CameraController({ connectors, controlsRef }: CameraControllerProps) {
  const { camera } = useThree();
  const nodes = useProjectStore((s) => s.nodes);
  const focusedConnector = useUIStore((s) => s.studioFocusedConnector);

  // Auto-fit camera to scene on mount
  useEffect(() => {
    if (connectors.length === 0) return;

    // Calculate bounding box
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;

    for (const connector of connectors) {
      const node = nodes[connector.nodeId];
      if (!node) continue;
      const [x, y, z] = node.position;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const centerZ = (minZ + maxZ) / 2;

    // Set initial camera position
    const size = Math.max(maxX - minX, maxY - minY, maxZ - minZ);
    const distance = Math.max(size * 1.5, 100);

    camera.position.set(centerX + distance * 0.7, centerY + distance * 0.5, centerZ + distance * 0.7);

    if (controlsRef.current) {
      controlsRef.current.target.set(centerX, centerY, centerZ);
      controlsRef.current.update();
    }
  }, [connectors.length]); // Only on initial load

  // Focus on connector when focusedConnector changes
  useEffect(() => {
    if (focusedConnector === null || !controlsRef.current) return;

    const connector = connectors.find(c => c.index === focusedConnector);
    if (!connector) return;

    const node = nodes[connector.nodeId];
    if (!node) return;

    const [x, y, z] = node.position;

    // Animate target to connector position
    const controls = controlsRef.current;
    const startTarget = controls.target.clone();
    const endTarget = new THREE.Vector3(x, y, z);
    const startTime = Date.now();
    const duration = 500; // ms

    const animate = () => {
      const elapsed = Date.now() - startTime;
      const t = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3); // Ease out cubic

      controls.target.lerpVectors(startTarget, endTarget, eased);
      controls.update();

      if (t < 1) {
        requestAnimationFrame(animate);
      }
    };

    animate();
  }, [focusedConnector, connectors, nodes]);

  return null;
}

// ============================================
// Main Component
// ============================================

export function StudioViewport({ connectors, isAssemblyMode, onReady }: StudioViewportProps) {
  const controlsRef = useRef<any>(null);
  const setFocusedConnector = useUIStore((s) => s.setStudioFocusedConnector);

  // Provide focus function to parent
  useEffect(() => {
    if (onReady) {
      onReady({
        focusOnConnector: (index: number) => {
          setFocusedConnector(index);
        },
      });
    }
  }, [onReady, setFocusedConnector]);

  return (
    <Canvas shadows={false} className="w-full h-full">
      <PerspectiveCamera makeDefault position={[100, 100, 100]} fov={50} />
      <SceneContent connectors={connectors} controlsRef={controlsRef} isAssemblyMode={isAssemblyMode} />
      <CameraController connectors={connectors} controlsRef={controlsRef} />
    </Canvas>
  );
}

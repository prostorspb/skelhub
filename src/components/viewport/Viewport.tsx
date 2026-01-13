/**
 * Viewport
 *
 * 3D canvas with Three.js via React Three Fiber.
 * Interactive frame editing: create nodes, edges, delete, select.
 */

import { useRef, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Grid, GizmoHelper, GizmoViewport } from '@react-three/drei';
import * as THREE from 'three';
import { useUIStore, useProjectStore } from '../../stores';
import { DraggableNode } from './DraggableNode';
import { EdgeMesh } from './EdgeMesh';
import { ConnectorMesh } from './ConnectorMesh';
import { PanelMesh } from './PanelMesh';
import { GroundPlane } from './GroundPlane';
import { KeyboardHandler } from './KeyboardHandler';
import { FloatingEditor } from '../editor';

export function Viewport() {
  const controlsRef = useRef<any>(null);

  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const profiles = useProjectStore((s) => s.profiles);
  const connectors = useProjectStore((s) => s.connectors);
  const panels = useProjectStore((s) => s.panels);

  const activeModule = useUIStore((s) => s.activeModule);
  const activeTool = useUIStore((s) => s.activeTool);
  const showConnectorPreview = activeModule === 'studio';

  const requestedView = useUIStore((s) => s.requestedView);
  const clearViewRequest = useUIStore((s) => s.clearViewRequest);
  const zoomRequest = useUIStore((s) => s.zoomRequest);
  const clearZoomRequest = useUIStore((s) => s.clearZoomRequest);
  const focusRequest = useUIStore((s) => s.focusRequest);
  const clearFocusRequest = useUIStore((s) => s.clearFocusRequest);
  const selection = useUIStore((s) => s.selection);
  const showGrid = useUIStore((s) => s.showGrid);

  // Handle view requests
  useEffect(() => {
    if (!requestedView || !controlsRef.current) return;

    const controls = controlsRef.current;
    const camera = controls.object;
    const distance = 300;

    const positions: Record<string, THREE.Vector3> = {
      top: new THREE.Vector3(0, distance, 0),
      front: new THREE.Vector3(0, 0, distance),
      right: new THREE.Vector3(distance, 0, 0),
      iso: new THREE.Vector3(distance * 0.7, distance * 0.7, distance * 0.7),
    };

    const targetPos = positions[requestedView];
    if (targetPos) {
      camera.position.copy(targetPos);
      controls.target.set(0, 0, 0);
      controls.update();
    }

    clearViewRequest();
  }, [requestedView, clearViewRequest]);

  // Handle zoom requests
  useEffect(() => {
    if (!zoomRequest || !controlsRef.current) return;

    const controls = controlsRef.current;
    const camera = controls.object;
    const zoomFactor = 1.3;

    if (zoomRequest === 'reset') {
      camera.position.set(150, 150, 150);
      controls.target.set(0, 0, 0);
    } else {
      // Calculate current distance to target
      const currentDistance = camera.position.distanceTo(controls.target);
      const newDistance = zoomRequest === 'in'
        ? currentDistance / zoomFactor
        : currentDistance * zoomFactor;

      // Move camera along the line from target to camera
      const direction = camera.position.clone().sub(controls.target).normalize();
      camera.position.copy(controls.target).add(direction.multiplyScalar(newDistance));
    }

    controls.update();
    clearZoomRequest();
  }, [zoomRequest, clearZoomRequest]);

  // Handle focus on selection
  useEffect(() => {
    if (!focusRequest || !controlsRef.current || !selection) return;

    const controls = controlsRef.current;
    let targetPosition: THREE.Vector3 | null = null;

    if (selection.type === 'node') {
      const node = nodes[selection.id];
      if (node) {
        targetPosition = new THREE.Vector3(...node.position);
      }
    } else if (selection.type === 'edge') {
      const edge = edges[selection.id];
      if (edge) {
        const fromNode = nodes[edge.fromNode];
        const toNode = nodes[edge.toNode];
        if (fromNode && toNode) {
          targetPosition = new THREE.Vector3(
            (fromNode.position[0] + toNode.position[0]) / 2,
            (fromNode.position[1] + toNode.position[1]) / 2,
            (fromNode.position[2] + toNode.position[2]) / 2
          );
        }
      }
    }

    if (targetPosition) {
      controls.target.copy(targetPosition);
      controls.update();
    }

    clearFocusRequest();
  }, [focusRequest, clearFocusRequest, selection, nodes, edges]);

  // Cursor style based on active tool
  const cursorStyle = activeTool === 'delete' ? 'crosshair' : 'default';

  return (
    <div className="w-full h-full canvas-container" style={{ cursor: cursorStyle }}>
      <KeyboardHandler />
      <Canvas
        camera={{ position: [150, 150, 150], fov: 50, near: 0.1, far: 10000 }}
        gl={{ antialias: true, alpha: true }}
        style={{ background: 'linear-gradient(180deg, #f8fafc 0%, #e2e8f0 100%)' }}
      >
        {/* Lighting */}
        <ambientLight intensity={0.4} />
        <directionalLight position={[100, 200, 100]} intensity={0.8} />
        <directionalLight position={[-100, -50, -100]} intensity={0.3} />

        {/* Ground plane for click interactions */}
        <GroundPlane />

        {/* Grid */}
        {showGrid && (
          <Grid
            args={[500, 500]}
            cellSize={10}
            cellThickness={0.5}
            cellColor="#cbd5e1"
            sectionSize={50}
            sectionThickness={1}
            sectionColor="#94a3b8"
            fadeDistance={400}
            fadeStrength={1}
            followCamera={false}
            infiniteGrid={true}
          />
        )}

        {/* Floating Editor */}
        <FloatingEditor />

        {/* Nodes */}
        {Object.values(nodes).map((node) => (
          <DraggableNode key={node.id} node={node} />
        ))}

        {/* Connectors (preview in studio mode) */}
        {showConnectorPreview &&
          Object.values(nodes).map((node) => {
            // Find connector for this node
            const connector = Object.values(connectors).find((c) =>
              c.nodeIds.includes(node.id)
            );
            // Only show for nodes with edges
            const hasEdges = Object.values(edges).some(
              (e) => e.fromNode === node.id || e.toNode === node.id
            );
            if (!hasEdges) return null;

            return (
              <ConnectorMesh
                key={`connector-${node.id}`}
                node={node}
                connector={connector}
              />
            );
          })}

        {/* Edges */}
        {Object.values(edges).map((edge) => {
          const fromNode = nodes[edge.fromNode];
          const toNode = nodes[edge.toNode];
          const profile = profiles[edge.profileId];

          if (!fromNode || !toNode) return null;

          return (
            <EdgeMesh
              key={edge.id}
              edge={edge}
              fromNode={fromNode}
              toNode={toNode}
              profile={profile}
            />
          );
        })}

        {/* Panels */}
        {Object.values(panels).map((panel) => (
          <PanelMesh key={panel.id} panel={panel} />
        ))}

        {/* Controls */}
        <OrbitControls
          ref={controlsRef}
          makeDefault
          enableDamping
          dampingFactor={0.1}
          minDistance={10}
          maxDistance={1000}
        />

        {/* Gizmo */}
        <GizmoHelper alignment="bottom-left" margin={[80, 80]}>
          <GizmoViewport
            axisColors={['#ef4444', '#22c55e', '#3b82f6']}
            labelColor="white"
          />
        </GizmoHelper>
      </Canvas>
    </div>
  );
}

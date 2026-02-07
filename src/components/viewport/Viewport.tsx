/**
 * Viewport
 *
 * 3D canvas with Three.js via React Three Fiber.
 * Interactive frame editing: create nodes, edges, delete, select.
 */

import { useRef, useEffect, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Grid, GizmoHelper, GizmoViewport } from '@react-three/drei';
import * as THREE from 'three';
import { useShallow } from 'zustand/react/shallow';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import { useConstraintStore } from '../../stores/constraintStore';
import { DraggableNode } from './DraggableNode';
import { EdgeMesh } from './EdgeMesh';
import { ArcEdgeMesh } from './ArcEdgeMesh';
import { ConnectorMesh } from './ConnectorMesh';
import { PanelMesh } from './PanelMesh';
import { GroundPlane } from './GroundPlane';
import { KeyboardHandler } from './KeyboardHandler';
import { PlaneIndicator } from './PlaneIndicator';
import { ActivePlaneGrid } from './ActivePlaneGrid';
import { AxisGuide } from './AxisGuide';
import { ConstraintIndicator } from './ConstraintIndicator';
import { TriadManipulator } from './TriadManipulator';
import { ConstructionLineMesh } from './ConstructionLineMesh';
import { ReferencePointMesh } from './ReferencePointMesh';
import { ShapeTool } from './ShapeTool';
import { FilletTool } from './FilletTool';
import { ClusterIndicator } from './ClusterIndicator';
import { GridSystem } from './GridSystem';
import { CurrentSnapIndicator } from './SnapIndicator3D';
import { FloatingEditor } from '../editor';
import { DimensionTool } from './DimensionTool';
import { ReinforcementTool } from './ReinforcementTool';
import { ViewportBridge } from './ViewportBridge';
import type { Connector } from '../../types';

export function Viewport() {
  const controlsRef = useRef<any>(null);

  // Combined project store selector with shallow comparison
  const {
    nodes,
    edges,
    arcEdges,
    profiles,
    connectors,
    panels,
    constructionLines,
    referencePoints,
    getClusters,
    connectorConfig,
  } = useProjectStore(
    useShallow((s) => ({
      nodes: s.nodes,
      edges: s.edges,
      arcEdges: s.arcEdges,
      profiles: s.profiles,
      connectors: s.connectors,
      panels: s.panels,
      constructionLines: s.constructionLines,
      referencePoints: s.referencePoints,
      getClusters: s.getClusters,
      connectorConfig: s.connectorConfig,
    }))
  );

  // Combined UI store selector with shallow comparison
  const {
    activeModule,
    activeTool,
    requestedView,
    clearViewRequest,
    zoomRequest,
    clearZoomRequest,
    focusRequest,
    clearFocusRequest,
    selection,
    showGrid,
    isManipulatorHovered,
  } = useUIStore(
    useShallow((s) => ({
      activeModule: s.activeModule,
      activeTool: s.activeTool,
      requestedView: s.requestedView,
      clearViewRequest: s.clearViewRequest,
      zoomRequest: s.zoomRequest,
      clearZoomRequest: s.clearZoomRequest,
      focusRequest: s.focusRequest,
      clearFocusRequest: s.clearFocusRequest,
      selection: s.selection,
      showGrid: s.showGrid,
      isManipulatorHovered: s.isManipulatorHovered,
    }))
  );

  // Show connectors in Builder mode (Assembly/Preview use StudioMode)
  const showConnectorPreview = activeModule === 'builder';

  // Calculate clusters for super-connector visualization
  const clusters = useMemo(() => {
    if (!showConnectorPreview || !connectorConfig.enableClustering) return [];
    return getClusters();
  }, [showConnectorPreview, connectorConfig.enableClustering, getClusters]);

  // Find multi-node clusters (super-connectors)
  const superConnectorClusters = useMemo(() => {
    return clusters.filter((c) => c.length > 1);
  }, [clusters]);

  // Constraint store
  const showConstraintGrid = useConstraintStore((s) => s.showGrid);

  // Pre-compute node-to-connector map for O(1) lookup instead of O(n²)
  const nodeConnectorMap = useMemo(() => {
    const map = new Map<string, Connector>();
    Object.values(connectors).forEach((c) => {
      c.nodeIds.forEach((nodeId) => map.set(nodeId, c));
    });
    return map;
  }, [connectors]);

  // Pre-compute which nodes have edges for O(1) lookup
  const nodesWithEdges = useMemo(() => {
    const set = new Set<string>();
    Object.values(edges).forEach((e) => {
      set.add(e.fromNode);
      set.add(e.toNode);
    });
    return set;
  }, [edges]);

  // Handle view requests
  useEffect(() => {
    if (!requestedView || !controlsRef.current) return;

    const controls = controlsRef.current;
    const camera = controls.object;
    const distance = 3000;

    const positions: Record<string, THREE.Vector3> = {
      top: new THREE.Vector3(0, distance, 0),
      front: new THREE.Vector3(0, 500, distance),
      right: new THREE.Vector3(distance, 500, 0),
      iso: new THREE.Vector3(distance * 0.7, distance * 0.7, distance * 0.7),
    };

    const targetPos = positions[requestedView];
    if (targetPos) {
      camera.position.copy(targetPos);
      controls.target.set(0, 500, 0);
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
      camera.position.set(2000, 2000, 2000);
      controls.target.set(0, 500, 0);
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
  const getCursorStyle = () => {
    switch (activeTool) {
      case 'delete':
        return 'crosshair';
      case 'reinforce':
        return 'cell'; // Plus cursor
      default:
        return 'default';
    }
  };
  const cursorStyle = getCursorStyle();

  return (
    <div className="w-full h-full canvas-container" style={{ cursor: cursorStyle }}>
      <KeyboardHandler />
      <Canvas
        camera={{ position: [2000, 2000, 2000], fov: 50, near: 1, far: 50000 }}
        gl={{ antialias: true, alpha: true }}
        style={{ background: 'linear-gradient(180deg, #f8fafc 0%, #e2e8f0 100%)' }}
      >
        {/* Lighting */}
        <ambientLight intensity={0.4} />
        <directionalLight position={[5000, 10000, 5000]} intensity={0.8} />
        <directionalLight position={[-5000, -2500, -5000]} intensity={0.3} />

        {/* Ground plane for click interactions */}
        <GroundPlane />

        {/* Active plane grid (shows on non-XZ planes) */}
        <ActivePlaneGrid />

        {/* Plane indicator near cursor */}
        <PlaneIndicator />

        {/* Axis snap guide line */}
        <AxisGuide />

        {/* Current snap indicator (shows active snap point) */}
        <CurrentSnapIndicator />

        {/* Constraint indicators on edges */}
        <ConstraintIndicator />

        {/* Grid - raycast disabled to not interfere with other interactions */}
        {showGrid && (
          <group raycast={() => null}>
            <Grid
              args={[20000, 20000]}
              cellSize={100}
              cellThickness={0.5}
              cellColor="#cbd5e1"
              sectionSize={1000}
              sectionThickness={1}
              sectionColor="#94a3b8"
              fadeDistance={15000}
              fadeStrength={1}
              followCamera={false}
              infiniteGrid={true}
            />
          </group>
        )}

        {/* Custom Grid System (constraint-aware, follows draw plane) */}
        {showConstraintGrid && <GridSystem />}

        {/* Nodes */}
        {Object.values(nodes).map((node) => (
          <DraggableNode key={node.id} node={node} />
        ))}

        {/* Triad Manipulator (axis gizmo for selected node) - rendered after grid for proper z-order */}
        <TriadManipulator />

        {/* Floating Editor */}
        <FloatingEditor />

        {/* Cluster indicators (super-connector visualization) */}
        {showConnectorPreview &&
          superConnectorClusters.map((cluster, i) => {
            const isSelected = selection?.type === 'node' && cluster.includes(selection.id);
            return (
              <ClusterIndicator
                key={`cluster-${i}`}
                cluster={cluster}
                nodes={nodes}
                isSelected={isSelected}
              />
            );
          })}

        {/* Connectors (preview in studio mode) */}
        {showConnectorPreview &&
          Object.values(nodes).map((node) => {
            // O(1) lookup using pre-computed map instead of O(n) find
            const connector = nodeConnectorMap.get(node.id);
            // O(1) lookup using pre-computed set instead of O(n) some
            if (!nodesWithEdges.has(node.id)) return null;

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

        {/* Arc Edges (fillets, curves) */}
        {Object.values(arcEdges).map((arc) => {
          const fromNode = nodes[arc.fromNode];
          const toNode = nodes[arc.toNode];

          if (!fromNode || !toNode) return null;

          return (
            <ArcEdgeMesh
              key={arc.id}
              arc={arc}
              fromNode={fromNode}
              toNode={toNode}
            />
          );
        })}

        {/* Panels */}
        {Object.values(panels).map((panel) => (
          <PanelMesh key={panel.id} panel={panel} />
        ))}

        {/* Construction Lines (visual aids, dashed orange lines) */}
        {Object.values(constructionLines).map((line) => (
          <ConstructionLineMesh key={line.id} line={line} />
        ))}

        {/* Reference Points (visual aids, cross markers) */}
        {Object.values(referencePoints).map((point) => (
          <ReferencePointMesh key={point.id} point={point} />
        ))}

        {/* Shape Tool (rectangle/polygon) */}
        <ShapeTool />

        {/* Fillet Tool (arc creation) */}
        <FilletTool />

        {/* Dimension Tool (shows dimension for selected edge) */}
        <DimensionTool />

        {/* Reinforcement Tool (shows controls for edge reinforcement) */}
        <ReinforcementTool />

        {/* Controls - disable rotation when node selected (to allow manipulator dragging) */}
        <OrbitControls
          ref={controlsRef}
          makeDefault
          enableDamping
          dampingFactor={0.1}
          minDistance={10}
          maxDistance={25000}
          enableRotate={!(selection?.type === 'node') && !isManipulatorHovered}
          enablePan={!isManipulatorHovered}
        />

        {/* Test Bridge - registers Three.js objects for automated testing */}
        <ViewportBridge controlsRef={controlsRef} />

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

/**
 * GroundPlane
 *
 * Invisible plane for capturing clicks to create nodes.
 * Supports dynamic plane switching (XZ, XY, YZ) for 3D sketching.
 * Includes axis snap for precise alignment.
 * Only active when draw tool is selected.
 */

import { useRef, useMemo, useCallback } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useUIStore, type DrawPlane } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import { useConstraintStore } from '../../stores/constraintStore';
import type { Vector3 } from '../../types';
import { detectAxisSnap } from '../../utils/axisSnap';
import { findBestSnap, DEFAULT_SNAP_CONFIG, type SnapConfig } from '../../services/snapService';

// Plane configurations for each draw plane
const PLANE_CONFIG: Record<DrawPlane, {
  rotation: [number, number, number];
  normal: THREE.Vector3;
  snapAxes: [number, number, number]; // Which axes to snap (1=snap, 0=ignore)
}> = {
  XZ: {
    rotation: [-Math.PI / 2, 0, 0],
    normal: new THREE.Vector3(0, 1, 0),
    snapAxes: [1, 0, 1], // Snap X and Z, Y comes from intersection
  },
  XY: {
    rotation: [0, 0, 0],
    normal: new THREE.Vector3(0, 0, 1),
    snapAxes: [1, 1, 0], // Snap X and Y, Z comes from intersection
  },
  YZ: {
    rotation: [0, Math.PI / 2, 0],
    normal: new THREE.Vector3(1, 0, 0),
    snapAxes: [0, 1, 1], // Snap Y and Z, X comes from intersection
  },
};

export function GroundPlane() {
  const meshRef = useRef<THREE.Mesh>(null);

  const activeTool = useUIStore((s) => s.activeTool);
  const activeModule = useUIStore((s) => s.activeModule);
  const gridSnap = useUIStore((s) => s.gridSnap);
  const selection = useUIStore((s) => s.selection);
  const setSelection = useUIStore((s) => s.setSelection);
  const clearSelection = useUIStore((s) => s.clearSelection);
  const isManipulatorHovered = useUIStore((s) => s.isManipulatorHovered);
  const activeProfileId = useUIStore((s) => s.activeProfileId);
  const drawPlane = useUIStore((s) => s.drawPlane);
  const axisSnapEnabled = useUIStore((s) => s.axisSnapEnabled);
  const setAxisSnapState = useUIStore((s) => s.setAxisSnapState);
  const clearAxisSnap = useUIStore((s) => s.clearAxisSnap);
  const setCursor3DPosition = useUIStore((s) => s.setCursor3DPosition);
  const constructionMode = useUIStore((s) => s.constructionMode);

  const nodes = useProjectStore((s) => s.nodes);
  const addNode = useProjectStore((s) => s.addNode);
  const addEdge = useProjectStore((s) => s.addEdge);
  const addConstraint = useProjectStore((s) => s.addConstraint);
  const profiles = useProjectStore((s) => s.profiles);
  const addConstructionLine = useProjectStore((s) => s.addConstructionLine);
  const addReferencePoint = useProjectStore((s) => s.addReferencePoint);
  const referencePoints = useProjectStore((s) => s.referencePoints);
  const edges = useProjectStore((s) => s.edges);

  // Constraint store (new snap system)
  const snapEnabled = useConstraintStore((s) => s.snapEnabled);
  const gridSnapEnabled = useConstraintStore((s) => s.gridSnapEnabled);
  const constraintGridSize = useConstraintStore((s) => s.gridSize);
  const setCurrentSnap = useConstraintStore((s) => s.setCurrentSnap);

  // Polar snap settings from constraint store
  const polarSnapEnabled = useConstraintStore((s) => s.polarSnapEnabled);
  const polarSnapAngles = useConstraintStore((s) => s.polarSnapAngles);

  // Build snap config from constraint store settings
  const snapConfig = useMemo<SnapConfig>(() => ({
    ...DEFAULT_SNAP_CONFIG,
    enabled: snapEnabled,
    gridSnapEnabled: gridSnapEnabled,
    gridSize: constraintGridSize,
    axisSnapEnabled: axisSnapEnabled,
    polarSnapEnabled: polarSnapEnabled,
    polarSnapAngles: polarSnapAngles,
  }), [snapEnabled, gridSnapEnabled, constraintGridSize, axisSnapEnabled, polarSnapEnabled, polarSnapAngles]);

  // Get current plane configuration
  const planeConfig = useMemo(() => PLANE_CONFIG[drawPlane], [drawPlane]);

  // Node snap threshold (distance in units to consider "on" a node)
  const NODE_SNAP_THRESHOLD = 12;

  // Find nearest existing node within snap threshold
  const findNearestNode = useCallback(
    (pos: Vector3): { nodeId: string; distance: number } | null => {
      const clickPos = new THREE.Vector3(...pos);
      let nearest: { nodeId: string; distance: number } | null = null;

      for (const [nodeId, node] of Object.entries(nodes)) {
        const nodePos = new THREE.Vector3(...node.position);
        const distance = clickPos.distanceTo(nodePos);

        if (distance < NODE_SNAP_THRESHOLD) {
          if (!nearest || distance < nearest.distance) {
            nearest = { nodeId, distance };
          }
        }
      }

      return nearest;
    },
    [nodes]
  );

  // Get origin node position for axis snap
  const originNode = useMemo(() => {
    if (selection?.type === 'node' && nodes[selection.id]) {
      return nodes[selection.id];
    }
    return null;
  }, [selection, nodes]);

  // Snap position to grid (only on active plane axes)
  const snapToGrid = (pos: THREE.Vector3): Vector3 => {
    if (gridSnap <= 0) {
      return [pos.x, pos.y, pos.z];
    }

    const [snapX, snapY, snapZ] = planeConfig.snapAxes;
    return [
      snapX ? Math.round(pos.x / gridSnap) * gridSnap : pos.x,
      snapY ? Math.round(pos.y / gridSnap) * gridSnap : pos.y,
      snapZ ? Math.round(pos.z / gridSnap) * gridSnap : pos.z,
    ];
  };

  // Get profile ID (active or first available)
  const getProfileId = (): string => {
    if (activeProfileId && profiles[activeProfileId]) {
      return activeProfileId;
    }
    const profileList = Object.values(profiles);
    return profileList.length > 0 ? profileList[0].id : 'default';
  };

  // Apply axis snap to position
  const applyAxisSnap = useCallback(
    (pos: Vector3): Vector3 => {
      if (!axisSnapEnabled || !originNode) {
        return pos;
      }

      const snapResult = detectAxisSnap(pos, originNode.position);

      // Update snap state for visual guide
      if (snapResult.snappedAxis) {
        setAxisSnapState(
          snapResult.snappedAxis,
          snapResult.guideStart,
          snapResult.guideEnd
        );
      } else {
        clearAxisSnap();
      }

      return snapResult.position;
    },
    [axisSnapEnabled, originNode, setAxisSnapState, clearAxisSnap]
  );

  // Handle pointer move for axis snap preview and cursor tracking
  const handlePointerMove = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      const point = e.point;
      const gridSnappedPos = snapToGrid(point);

      // Always update cursor position for status bar
      setCursor3DPosition(gridSnappedPos);

      // Apply snap system in draw mode
      if (activeTool === 'draw') {
        // Use new comprehensive snap service
        const snapResult = findBestSnap(
          {
            cursor: gridSnappedPos,
            nodes,
            edges,
            origin: originNode?.position,
            excludeNodeIds: selection?.type === 'node' ? [selection.id] : [],
          },
          snapConfig
        );

        // Update current snap for visual indicator
        setCurrentSnap(snapResult);

        // Also use legacy axis snap for visual guide line (until fully migrated)
        if (originNode) {
          applyAxisSnap(gridSnappedPos);
        }
      } else {
        setCurrentSnap(null);
      }
    },
    [activeTool, originNode, applyAxisSnap, setCursor3DPosition, nodes, edges, snapConfig, setCurrentSnap, selection]
  );

  // Handle pointer leave - clear axis snap and cursor position
  const handlePointerLeave = useCallback(() => {
    clearAxisSnap();
    setCursor3DPosition(null);
    setCurrentSnap(null);
  }, [clearAxisSnap, setCursor3DPosition, setCurrentSnap]);

  // Handle click on ground plane
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();

    // Ignore clicks when shape tools are active (ShapeTool handles them)
    if (activeTool === 'rectangle' || activeTool === 'polygon') {
      return;
    }

    // Ignore clicks if cursor is over manipulator (prevents deselection)
    if (isManipulatorHovered) {
      return;
    }

    // If a node is selected, check if click is near it (in manipulator zone)
    // Don't deselect if clicking near the selected node's manipulator area
    if (selection?.type === 'node' && activeTool === 'select') {
      const selectedNode = nodes[selection.id];
      if (selectedNode) {
        const clickPoint = e.point;
        const nodePos = new THREE.Vector3(...selectedNode.position);
        const distance = clickPoint.distanceTo(nodePos);
        // Manipulator extends ~80 units from node center, add margin
        if (distance < 120) {
          return; // Don't deselect - click is in manipulator zone
        }
      }
    }

    // Only handle drawing in frame mode
    if (activeModule !== 'frame') {
      return;
    }

    if (activeTool !== 'draw') {
      // In select mode, clicking on ground clears selection
      if (activeTool === 'select') {
        clearSelection();
      }
      return;
    }

    // Get intersection point and apply snaps
    const point = e.point;
    let snappedPos = snapToGrid(point);
    let snappedAxis: 'X' | 'Y' | 'Z' | null = null;
    let snappedToNodeId: string | null = null;

    // Use comprehensive snap service
    const snapResult = findBestSnap(
      {
        cursor: snappedPos,
        nodes,
        edges,
        origin: originNode?.position,
        excludeNodeIds: selection?.type === 'node' ? [selection.id] : [],
      },
      snapConfig
    );

    if (snapResult) {
      snappedPos = snapResult.position;

      // Check if snapped to a node
      if (snapResult.type === 'node' && snapResult.entityId) {
        snappedToNodeId = snapResult.entityId;
      }

      // Check if axis snap was applied
      if (snapResult.type === 'axis' && snapResult.metadata?.axis) {
        snappedAxis = snapResult.metadata.axis as 'X' | 'Y' | 'Z';
      }
    }

    // Also apply legacy axis snap if enabled (for constraint creation)
    if (!snappedAxis && axisSnapEnabled && originNode) {
      const legacySnapResult = detectAxisSnap(snappedPos, originNode.position);
      if (legacySnapResult.snappedAxis) {
        snappedPos = legacySnapResult.position;
        snappedAxis = legacySnapResult.snappedAxis;
      }
    }

    // Clear snap states after click
    clearAxisSnap();
    setCurrentSnap(null);

    // Construction mode: create construction lines and reference points
    if (constructionMode) {
      if (selection?.type === 'node' && selection.id.startsWith('reference:')) {
        // Continuing from a reference point
        const refPointId = selection.id.replace('reference:', '');
        const refPoint = referencePoints[refPointId];
        if (refPoint) {
          addConstructionLine(refPoint.position, snappedPos);
        }
        const pointId = addReferencePoint(snappedPos, 'manual');
        setSelection({ type: 'node', id: `reference:${pointId}` });
      } else if (selection?.type === 'node') {
        // Create construction line from selected regular node to new point
        const fromNode = nodes[selection.id];
        if (fromNode) {
          addConstructionLine(fromNode.position, snappedPos, selection.id);
        }
        // Add reference point at destination
        const pointId = addReferencePoint(snappedPos, 'manual');
        // Select the new reference point to continue drawing
        setSelection({ type: 'node', id: `reference:${pointId}` });
      } else {
        // Create new reference point (no selection)
        const pointId = addReferencePoint(snappedPos, 'manual');
        setSelection({ type: 'node', id: `reference:${pointId}` });
      }
      return;
    }

    // Regular mode: create edges and nodes
    // Check if click is near an existing node (use snap result or legacy finder)
    const nearestNode = snappedToNodeId ? { nodeId: snappedToNodeId, distance: 0 } : findNearestNode(snappedPos);

    // If we have a node selected, create edge to target node
    if (selection?.type === 'node') {
      const fromNodeId = selection.id;

      // Use existing node if snapped to one, otherwise create new
      let targetNodeId: string;
      if (nearestNode && nearestNode.nodeId !== fromNodeId) {
        // Snap to existing node (don't create duplicate at same position)
        targetNodeId = nearestNode.nodeId;
      } else if (nearestNode && nearestNode.nodeId === fromNodeId) {
        // Clicked on the same node we're drawing from - ignore
        return;
      } else {
        // Create new node at click position
        targetNodeId = addNode(snappedPos);
      }

      const profileId = getProfileId();
      const edgeId = addEdge(fromNodeId, targetNodeId, profileId);

      // Add constraint if axis snap was used
      if (snappedAxis && edgeId) {
        const constraintType = `ALONG_${snappedAxis}` as 'ALONG_X' | 'ALONG_Y' | 'ALONG_Z';
        addConstraint(constraintType, [edgeId], true);
      }

      // Select the target node to continue drawing
      setSelection({ type: 'node', id: targetNodeId });
    } else {
      // No selection - start drawing from a node
      if (nearestNode) {
        // Start from existing node
        setSelection({ type: 'node', id: nearestNode.nodeId });
      } else {
        // Create new node to start from
        const nodeId = addNode(snappedPos);
        setSelection({ type: 'node', id: nodeId });
      }
    }
  };

  // Only enable raycast in frame mode - don't interfere with builder/studio
  // Also disable when shape tools are active (ShapeTool handles those)
  const isFrameMode = activeModule === 'frame';
  const isShapeTool = activeTool === 'rectangle' || activeTool === 'polygon';
  const enableRaycast = isFrameMode && !isShapeTool;

  return (
    <mesh
      ref={meshRef}
      rotation={planeConfig.rotation}
      position={[0, 0, 0]}
      onClick={handleClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      visible={false}
      raycast={enableRaycast ? undefined : () => null}
    >
      <planeGeometry args={[2000, 2000]} />
      <meshBasicMaterial transparent opacity={0} side={THREE.DoubleSide} />
    </mesh>
  );
}

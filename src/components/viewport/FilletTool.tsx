/**
 * FilletTool
 *
 * Interactive tool for applying fillets between two edges.
 * NEW: Works with edge-pair selection, supports multi-port nodes.
 *
 * Workflow:
 * 1. Hover over edge → highlight as potential first edge
 * 2. Click edge → select as first edge, show possible second edges
 * 3. Hover over second edge at same node → show fillet preview
 * 4. Click second edge → apply fillet
 */

import { useMemo, useCallback } from 'react';
import { Line, Html } from '@react-three/drei';
import * as THREE from 'three';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import type { Vector3, Edge } from '../../types';

// Constants
const PREVIEW_SEGMENTS = 24;
const MIN_RADIUS = 1;
const MAX_RADIUS = 100;

interface FilletPreviewData {
  curve: THREE.CatmullRomCurve3 | null;
  points: [number, number, number][];
  tangent1: Vector3;
  tangent2: Vector3;
  maxRadius: number;
  angle: number;
  isValid: boolean;
  errorMessage: string | null;
  commonNodePosition: Vector3 | null;
}

export function FilletTool() {
  const activeTool = useUIStore((s) => s.activeTool);
  const filletRadius = useUIStore((s) => s.filletRadius);
  const setFilletRadius = useUIStore((s) => s.setFilletRadius);

  // Legacy node-based preview (for 2-edge nodes)
  const filletPreviewNodeId = useUIStore((s) => s.filletPreviewNodeId);
  const clearFilletPreview = useUIStore((s) => s.clearFilletPreview);

  // New edge-pair based selection
  const filletFirstEdgeId = useUIStore((s) => s.filletFirstEdgeId);
  const filletSecondEdgeId = useUIStore((s) => s.filletSecondEdgeId);
  const clearFilletEdgeSelection = useUIStore((s) => s.clearFilletEdgeSelection);

  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const applyFillet = useProjectStore((s) => s.applyFillet);
  const applyFilletBetweenEdges = useProjectStore((s) => s.applyFilletBetweenEdges);

  // Calculate fillet preview based on selected edges or node
  const previewData = useMemo((): FilletPreviewData | null => {
    if (activeTool !== 'fillet') return null;

    // Edge-pair mode: both edges selected
    if (filletFirstEdgeId && filletSecondEdgeId) {
      const edge1 = edges[filletFirstEdgeId];
      const edge2 = edges[filletSecondEdgeId];
      if (!edge1 || !edge2) return null;

      // Find common node
      const edge1Nodes = [edge1.fromNode, edge1.toNode];
      const edge2Nodes = [edge2.fromNode, edge2.toNode];
      const commonNodeId = edge1Nodes.find(n => edge2Nodes.includes(n));
      if (!commonNodeId) return null;

      const node = nodes[commonNodeId];
      if (!node) return null;

      return calculateFilletPreview(node, edge1, edge2, nodes, filletRadius);
    }

    // Legacy mode: node with exactly 2 edges
    if (filletPreviewNodeId) {
      const node = nodes[filletPreviewNodeId];
      if (!node) return null;

      const adjacentEdges = Object.values(edges).filter(
        (e) => e.fromNode === filletPreviewNodeId || e.toNode === filletPreviewNodeId
      );

      if (adjacentEdges.length !== 2) {
        return {
          curve: null,
          points: [],
          tangent1: [0, 0, 0],
          tangent2: [0, 0, 0],
          maxRadius: 0,
          angle: 0,
          isValid: false,
          errorMessage: adjacentEdges.length > 2
            ? 'Select 2 edges (click first edge)'
            : 'Fillet requires at least 2 edges',
          commonNodePosition: node.position,
        };
      }

      return calculateFilletPreview(node, adjacentEdges[0], adjacentEdges[1], nodes, filletRadius);
    }

    return null;
  }, [activeTool, filletFirstEdgeId, filletSecondEdgeId, filletPreviewNodeId, nodes, edges, filletRadius]);

  // Handle applying fillet
  const handleApplyFillet = useCallback(() => {
    if (filletFirstEdgeId && filletSecondEdgeId && previewData?.isValid) {
      // Edge-pair mode
      const effectiveRadius = Math.min(filletRadius, previewData.maxRadius);
      applyFilletBetweenEdges(filletFirstEdgeId, filletSecondEdgeId, effectiveRadius);
      clearFilletEdgeSelection();
    } else if (filletPreviewNodeId && previewData?.isValid) {
      // Legacy node mode
      const effectiveRadius = Math.min(filletRadius, previewData.maxRadius);
      applyFillet(filletPreviewNodeId, effectiveRadius);
      clearFilletPreview();
    }
  }, [filletFirstEdgeId, filletSecondEdgeId, filletPreviewNodeId, previewData, filletRadius, applyFilletBetweenEdges, applyFillet, clearFilletEdgeSelection, clearFilletPreview]);

  // Only active in fillet mode
  if (activeTool !== 'fillet') {
    return null;
  }

  // Render preview
  if (!previewData) return null;

  // Get position for UI panel
  const panelPosition = previewData.commonNodePosition
    ? new THREE.Vector3(...previewData.commonNodePosition)
    : filletPreviewNodeId && nodes[filletPreviewNodeId]
      ? new THREE.Vector3(...nodes[filletPreviewNodeId].position)
      : null;

  if (!panelPosition) return null;

  const effectiveRadius = previewData.isValid
    ? Math.min(filletRadius, previewData.maxRadius)
    : filletRadius;

  // Show helper text based on selection state
  const helperText = filletFirstEdgeId && !filletSecondEdgeId
    ? 'Click second edge to complete fillet'
    : filletFirstEdgeId && filletSecondEdgeId
      ? 'Click or Enter to apply'
      : 'Click an edge to start fillet';

  return (
    <group>
      {/* Preview arc */}
      {previewData.isValid && previewData.points.length > 0 && (
        <>
          {/* Arc line */}
          <Line
            points={previewData.points}
            color="#22c55e"
            lineWidth={4}
            dashed
            dashSize={2}
            gapSize={1}
          />

          {/* Tangent points */}
          <mesh position={new THREE.Vector3(...previewData.tangent1)}>
            <sphereGeometry args={[2, 12, 12]} />
            <meshBasicMaterial color="#22c55e" />
          </mesh>
          <mesh position={new THREE.Vector3(...previewData.tangent2)}>
            <sphereGeometry args={[2, 12, 12]} />
            <meshBasicMaterial color="#22c55e" />
          </mesh>

          {/* Click area */}
          <mesh
            position={panelPosition}
            onClick={(e) => {
              e.stopPropagation();
              handleApplyFillet();
            }}
          >
            <sphereGeometry args={[8, 16, 16]} />
            <meshBasicMaterial transparent opacity={0} />
          </mesh>
        </>
      )}

      {/* Radius control UI */}
      <Html
        position={panelPosition}
        style={{
          pointerEvents: 'auto',
          userSelect: 'none',
        }}
        center
        distanceFactor={10}
      >
        <div
          className="bg-white/95 backdrop-blur-xl rounded-xl shadow-lg border border-slate-200 p-2 min-w-[140px]"
          style={{ transform: 'translateY(-60px)' }}
        >
          {previewData.isValid ? (
            <>
              <div className="text-xs text-slate-500 mb-1">Fillet Radius</div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={MIN_RADIUS}
                  max={Math.min(MAX_RADIUS, previewData.maxRadius)}
                  value={effectiveRadius}
                  onChange={(e) => setFilletRadius(Number(e.target.value))}
                  className="w-16 h-1"
                />
                <span className="text-sm font-mono font-bold text-slate-700">
                  {effectiveRadius.toFixed(1)}mm
                </span>
              </div>
              <div className="text-xs text-slate-400 mt-1">
                {helperText}
              </div>
            </>
          ) : (
            <div className="text-xs text-red-500">
              {previewData.errorMessage}
            </div>
          )}
        </div>
      </Html>

      {/* First edge selection indicator */}
      {filletFirstEdgeId && !filletSecondEdgeId && (
        <Html
          position={panelPosition}
          style={{ pointerEvents: 'none' }}
          center
          distanceFactor={10}
        >
          <div
            className="bg-blue-500/90 text-white text-xs px-2 py-1 rounded-lg shadow-lg"
            style={{ transform: 'translateY(30px)' }}
          >
            First edge selected
          </div>
        </Html>
      )}
    </group>
  );
}

// ============================================
// Helper Functions
// ============================================

function calculateFilletPreview(
  node: { id: string; position: Vector3 },
  edge1: Edge,
  edge2: Edge,
  nodes: Record<string, { id: string; position: Vector3 }>,
  filletRadius: number
): FilletPreviewData {
  const nodeId = node.id;

  // Get the other nodes
  const other1Id = edge1.fromNode === nodeId ? edge1.toNode : edge1.fromNode;
  const other2Id = edge2.fromNode === nodeId ? edge2.toNode : edge2.fromNode;
  const other1 = nodes[other1Id];
  const other2 = nodes[other2Id];

  if (!other1 || !other2) {
    return {
      curve: null,
      points: [],
      tangent1: [0, 0, 0],
      tangent2: [0, 0, 0],
      maxRadius: 0,
      angle: 0,
      isValid: false,
      errorMessage: 'Missing adjacent nodes',
      commonNodePosition: node.position,
    };
  }

  // Calculate vectors
  const v1: Vector3 = [
    other1.position[0] - node.position[0],
    other1.position[1] - node.position[1],
    other1.position[2] - node.position[2],
  ];
  const v2: Vector3 = [
    other2.position[0] - node.position[0],
    other2.position[1] - node.position[1],
    other2.position[2] - node.position[2],
  ];

  const len1 = Math.sqrt(v1[0] * v1[0] + v1[1] * v1[1] + v1[2] * v1[2]);
  const len2 = Math.sqrt(v2[0] * v2[0] + v2[1] * v2[1] + v2[2] * v2[2]);

  const d1: Vector3 = [v1[0] / len1, v1[1] / len1, v1[2] / len1];
  const d2: Vector3 = [v2[0] / len2, v2[1] / len2, v2[2] / len2];

  // Calculate angle
  const dot = d1[0] * d2[0] + d1[1] * d2[1] + d1[2] * d2[2];
  const angle = Math.acos(Math.max(-1, Math.min(1, dot)));

  if (angle < 0.1 || angle > Math.PI - 0.1) {
    return {
      curve: null,
      points: [],
      tangent1: [0, 0, 0],
      tangent2: [0, 0, 0],
      maxRadius: 0,
      angle,
      isValid: false,
      errorMessage: 'Angle too small or edges nearly parallel',
      commonNodePosition: node.position,
    };
  }

  // Calculate max radius based on edge lengths
  const halfAngle = (Math.PI - angle) / 2;
  const maxTangentLength = Math.min(len1, len2) * 0.9;
  const maxRadius = maxTangentLength * Math.tan(halfAngle);

  const effectiveRadius = Math.min(filletRadius, maxRadius);
  const tangentLength = effectiveRadius / Math.tan(halfAngle);

  // Calculate tangent points
  const tangent1Pos: Vector3 = [
    node.position[0] + d1[0] * tangentLength,
    node.position[1] + d1[1] * tangentLength,
    node.position[2] + d1[2] * tangentLength,
  ];
  const tangent2Pos: Vector3 = [
    node.position[0] + d2[0] * tangentLength,
    node.position[1] + d2[1] * tangentLength,
    node.position[2] + d2[2] * tangentLength,
  ];

  // Calculate arc peak point (on the bisector)
  const bisector: Vector3 = [
    (d1[0] + d2[0]) / 2,
    (d1[1] + d2[1]) / 2,
    (d1[2] + d2[2]) / 2,
  ];
  const bisectorLen = Math.sqrt(
    bisector[0] * bisector[0] + bisector[1] * bisector[1] + bisector[2] * bisector[2]
  );

  if (bisectorLen < 0.001) {
    return {
      curve: null,
      points: [],
      tangent1: tangent1Pos,
      tangent2: tangent2Pos,
      maxRadius,
      angle,
      isValid: false,
      errorMessage: 'Cannot calculate bisector',
      commonNodePosition: node.position,
    };
  }

  const bisectorNorm: Vector3 = [
    bisector[0] / bisectorLen,
    bisector[1] / bisectorLen,
    bisector[2] / bisectorLen,
  ];

  // Arc peak - where the arc is furthest from the corner
  const arcPeakDist = effectiveRadius / Math.sin(halfAngle);
  const arcPeakPos: Vector3 = [
    node.position[0] + bisectorNorm[0] * (arcPeakDist - effectiveRadius),
    node.position[1] + bisectorNorm[1] * (arcPeakDist - effectiveRadius),
    node.position[2] + bisectorNorm[2] * (arcPeakDist - effectiveRadius),
  ];

  // Create curve
  const from = new THREE.Vector3(...tangent1Pos);
  const peak = new THREE.Vector3(...arcPeakPos);
  const to = new THREE.Vector3(...tangent2Pos);

  const curve = new THREE.CatmullRomCurve3(
    [from, peak, to],
    false,
    'catmullrom',
    0.5
  );

  // Generate points
  const curvePoints = curve.getPoints(PREVIEW_SEGMENTS);
  const points = curvePoints.map((p) => [p.x, p.y, p.z] as [number, number, number]);

  return {
    curve,
    points,
    tangent1: tangent1Pos,
    tangent2: tangent2Pos,
    maxRadius,
    angle,
    isValid: true,
    errorMessage: null,
    commonNodePosition: node.position,
  };
}

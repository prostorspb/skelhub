/**
 * ReinforcementTool
 *
 * E-Rail style controls for edge reinforcement:
 * - Rail parallel to edge with controls spatially mapped
 * - D1 at start, D2 at end, count in center
 * - Ring indicators show diameters visually
 */

import { useMemo, useCallback, useState, useEffect, useRef } from 'react';
import { Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import { useProjectStore } from '../../stores/projectStore';
import { useUIStore } from '../../stores/uiStore';

interface EdgeControlsProps {
  fromPosition: [number, number, number];
  toPosition: [number, number, number];
  count: number;
  diameterStart: number;
  diameterEnd: number;
  connectRings: boolean;
  onCountChange: (delta: number) => void;
  onDiameterStartChange: (value: number) => void;
  onDiameterEndChange: (value: number) => void;
  onConnectRingsChange: (connect: boolean) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

function EdgeControls({
  fromPosition,
  toPosition,
  count,
  diameterStart,
  diameterEnd,
  connectRings,
  onCountChange,
  onDiameterStartChange,
  onDiameterEndChange,
  onConnectRingsChange,
  onConfirm,
  onCancel,
}: EdgeControlsProps) {
  // Calculate positions - Rail spans full edge length, close to edge
  const positions = useMemo(() => {
    const start = new THREE.Vector3(...fromPosition);
    const end = new THREE.Vector3(...toPosition);
    const center = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const direction = new THREE.Vector3().subVectors(end, start).normalize();
    const edgeLength = start.distanceTo(end);

    // Calculate rotation for rings to align with edge direction
    const torusRotation = new THREE.Euler();
    const quaternion = new THREE.Quaternion();
    quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction);
    torusRotation.setFromQuaternion(quaternion);

    // Rail offset - close to edge
    const railOffset = new THREE.Vector3(0, 18, 0);

    // Extend rail beyond controls so D1 and D2 are on green background
    const railExtend = 20;

    return {
      // D1 near start node, D2 near end node
      d1: start.clone().add(railOffset),
      d2: end.clone().add(railOffset),
      // Rail extends beyond D1 and D2
      railStart: start.clone().add(railOffset).sub(direction.clone().multiplyScalar(railExtend)),
      railEnd: end.clone().add(railOffset).add(direction.clone().multiplyScalar(railExtend)),
      // Center controls
      center: center.clone().add(railOffset),
      // Edge positions
      originalStart: start,
      originalEnd: end,
      originalCenter: center,
      torusRotation,
      edgeLength,
    };
  }, [fromPosition, toPosition]);

  // Generate dashed circle points for ring indicators
  const generateDashedCircle = useCallback((radius: number, segments: number = 24) => {
    const points: [number, number, number][] = [];
    for (let i = 0; i <= segments; i++) {
      const angle = (i / segments) * Math.PI * 2;
      points.push([Math.cos(angle) * radius, Math.sin(angle) * radius, 0]);
    }
    return points;
  }, []);

  return (
    <>
      {/* Green rail background - full edge length */}
      <Line
        points={[
          [positions.railStart.x, positions.railStart.y, positions.railStart.z],
          [positions.railEnd.x, positions.railEnd.y, positions.railEnd.z],
        ]}
        color="#4ade80"
        lineWidth={14}
        transparent
        opacity={0.3}
      />

      {/* Dashed line from D1 to start ring */}
      <Line
        points={[
          [positions.d1.x, positions.d1.y - 6, positions.d1.z],
          [positions.originalStart.x, positions.originalStart.y, positions.originalStart.z],
        ]}
        color="#a855f7"
        lineWidth={1}
        dashed
        dashSize={2}
        gapSize={2}
      />

      {/* Dashed line from D2 to end ring */}
      <Line
        points={[
          [positions.d2.x, positions.d2.y - 6, positions.d2.z],
          [positions.originalEnd.x, positions.originalEnd.y, positions.originalEnd.z],
        ]}
        color="#a855f7"
        lineWidth={1}
        dashed
        dashSize={2}
        gapSize={2}
      />

      {/* Dashed ring at start */}
      <group position={positions.originalStart} rotation={positions.torusRotation}>
        <Line
          points={generateDashedCircle(Math.max(diameterStart / 2, 6))}
          color="#a855f7"
          lineWidth={1.5}
          dashed
          dashSize={3}
          gapSize={2}
        />
      </group>

      {/* Dashed ring at end */}
      <group position={positions.originalEnd} rotation={positions.torusRotation}>
        <Line
          points={generateDashedCircle(Math.max(diameterEnd / 2, 6))}
          color="#a855f7"
          lineWidth={1.5}
          dashed
          dashSize={3}
          gapSize={2}
        />
      </group>

      {/* D1 Control - at start, on the rail */}
      <Html position={positions.d1} center style={{ pointerEvents: 'auto' }}>
        <div
          style={{
            display: 'flex', alignItems: 'center', gap: '2px',
            background: 'rgba(139, 92, 246, 0.9)', padding: '4px 8px', borderRadius: '8px',
            cursor: 'ew-resize', color: 'white', fontSize: '11px', fontWeight: 600,
          }}
          onWheel={(e) => {
            e.stopPropagation();
            onDiameterStartChange(Math.max(1, diameterStart + (e.deltaY > 0 ? -1 : 1)));
          }}
          onClick={(e) => e.stopPropagation()}
          title="Scroll: start diameter"
        >
          <span style={{ opacity: 0.7 }}>⌀</span>
          <span>{diameterStart.toFixed(0)}</span>
        </div>
      </Html>

      {/* Center controls - count, ring, OK, cancel */}
      <Html position={positions.center} center style={{ pointerEvents: 'auto' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            background: 'rgba(0, 0, 0, 0.25)',
            padding: '4px 8px',
            borderRadius: '12px',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={(e) => { e.stopPropagation(); onCountChange(-1); }}
            style={{
              width: '20px', height: '20px', background: 'rgba(0,0,0,0.4)',
              border: 'none', borderRadius: '5px', color: 'white',
              cursor: 'pointer', fontSize: '13px', fontWeight: 'bold',
            }}
          >−</button>
          <span style={{
            color: 'white', fontSize: '13px', fontWeight: 700,
            minWidth: '26px', textAlign: 'center',
            textShadow: '0 1px 2px rgba(0,0,0,0.5)',
          }}>{count}×</span>
          <button
            onClick={(e) => { e.stopPropagation(); onCountChange(1); }}
            style={{
              width: '20px', height: '20px', background: 'rgba(0,0,0,0.4)',
              border: 'none', borderRadius: '5px', color: 'white',
              cursor: 'pointer', fontSize: '13px', fontWeight: 'bold',
            }}
          >+</button>

          <button
            onClick={(e) => { e.stopPropagation(); onConnectRingsChange(!connectRings); }}
            style={{
              width: '22px', height: '22px',
              background: connectRings ? 'rgba(249, 115, 22, 0.9)' : 'rgba(0,0,0,0.4)',
              border: 'none', borderRadius: '11px', color: 'white',
              cursor: 'pointer', fontSize: '11px', marginLeft: '4px',
            }}
            title={connectRings ? 'Rings ON' : 'Rings OFF'}
          >◯</button>

          <button
            onClick={(e) => { e.stopPropagation(); onConfirm(); }}
            style={{
              padding: '4px 10px', background: 'rgba(34, 197, 94, 0.9)',
              border: 'none', borderRadius: '8px', color: 'white',
              cursor: 'pointer', fontSize: '11px', fontWeight: 600,
            }}
          >OK</button>

          <button
            onClick={(e) => { e.stopPropagation(); onCancel(); }}
            style={{
              width: '22px', height: '22px', background: 'rgba(239, 68, 68, 0.9)',
              border: 'none', borderRadius: '11px', color: 'white',
              cursor: 'pointer', fontSize: '11px',
            }}
          >✕</button>
        </div>
      </Html>

      {/* D2 Control - at end, on the rail */}
      <Html position={positions.d2} center style={{ pointerEvents: 'auto' }}>
        <div
          style={{
            display: 'flex', alignItems: 'center', gap: '2px',
            background: 'rgba(139, 92, 246, 0.9)', padding: '4px 8px', borderRadius: '8px',
            cursor: 'ew-resize', color: 'white', fontSize: '11px', fontWeight: 600,
          }}
          onWheel={(e) => {
            e.stopPropagation();
            onDiameterEndChange(Math.max(1, diameterEnd + (e.deltaY > 0 ? -1 : 1)));
          }}
          onClick={(e) => e.stopPropagation()}
          title="Scroll: end diameter"
        >
          <span style={{ opacity: 0.7 }}>⌀</span>
          <span>{diameterEnd.toFixed(0)}</span>
        </div>
      </Html>
    </>
  );
}

export function ReinforcementTool() {
  const activeTool = useUIStore((s) => s.activeTool);
  const selection = useUIStore((s) => s.selection);
  const reinforceCount = useUIStore((s) => s.reinforceCount);
  const reinforceDiameterStart = useUIStore((s) => s.reinforceDiameterStart);
  const reinforceDiameterEnd = useUIStore((s) => s.reinforceDiameterEnd);
  const reinforceConnectRings = useUIStore((s) => s.reinforceConnectRings);
  const updateReinforceCount = useUIStore((s) => s.updateReinforceCount);
  const updateReinforceDiameters = useUIStore((s) => s.updateReinforceDiameters);
  const setReinforceConnectRings = useUIStore((s) => s.setReinforceConnectRings);
  const clearSelection = useUIStore((s) => s.clearSelection);

  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const reinforcements = useProjectStore((s) => s.reinforcements);
  const reinforceEdge = useProjectStore((s) => s.reinforceEdge);
  const updateReinforcement = useProjectStore((s) => s.updateReinforcement);
  const deleteReinforcement = useProjectStore((s) => s.deleteReinforcement);
  const getReinforceDiameterDefault = useProjectStore((s) => s.getReinforceDiameterDefault);

  // Track created reinforcement for real-time updates
  const [activeReinforcementId, setActiveReinforcementId] = useState<string | null>(null);
  const [originalEdgePositions, setOriginalEdgePositions] = useState<{
    from: [number, number, number];
    to: [number, number, number];
  } | null>(null);

  // Local state for parameters
  const [localCount, setLocalCount] = useState(reinforceCount);
  const [localDiameterStart, setLocalDiameterStart] = useState(reinforceDiameterStart);
  const [localDiameterEnd, setLocalDiameterEnd] = useState(reinforceDiameterEnd);
  const [localConnectRings, setLocalConnectRings] = useState(reinforceConnectRings);

  // Track if we're currently editing (to prevent re-initialization)
  const isInitializedRef = useRef(false);
  const lastSelectionIdRef = useRef<string | null>(null);

  // Get selected edge info
  const selectedEdgeInfo = useMemo(() => {
    if (activeTool !== 'reinforce') return null;
    if (!selection || selection.type !== 'edge') return null;

    const edge = edges[selection.id];
    if (!edge) return null;

    // Check if this edge is part of an existing reinforcement
    if (edge.reinforcementId) {
      const reinforcement = reinforcements[edge.reinforcementId];
      if (reinforcement) {
        return {
          type: 'existing' as const,
          reinforcementId: edge.reinforcementId,
          fromPosition: reinforcement.originalEdge.fromPosition,
          toPosition: reinforcement.originalEdge.toPosition,
          count: reinforcement.count,
          diameterStart: reinforcement.diameterStart,
          diameterEnd: reinforcement.diameterEnd,
          connectRings: reinforcement.connectRings,
        };
      }
    }

    // New edge - check if nodes exist
    const fromNode = nodes[edge.fromNode];
    const toNode = nodes[edge.toNode];
    if (!fromNode || !toNode) return null;

    return {
      type: 'new' as const,
      edgeId: edge.id,
      fromPosition: fromNode.position,
      toPosition: toNode.position,
    };
  }, [activeTool, selection, edges, nodes, reinforcements]);

  // Reset when selection is cleared or tool changes
  useEffect(() => {
    // Only reset when selection is actually cleared (not when edge is deleted)
    if (!selection || selection.type !== 'edge' || activeTool !== 'reinforce') {
      // But don't reset if we have an active reinforcement (edge was just deleted as part of creation)
      if (!activeReinforcementId) {
        isInitializedRef.current = false;
        lastSelectionIdRef.current = null;
        setActiveReinforcementId(null);
        setOriginalEdgePositions(null);
      }
    }
  }, [selection, activeTool, activeReinforcementId]);

  // Initialize when selecting a new edge
  useEffect(() => {
    // Skip if no valid edge selection
    if (!selectedEdgeInfo) return;

    const selectionId = selection?.id || null;

    // Skip if same selection or already initialized
    if (selectionId === lastSelectionIdRef.current && isInitializedRef.current) {
      return;
    }

    lastSelectionIdRef.current = selectionId;
    isInitializedRef.current = true;

    if (selectedEdgeInfo.type === 'existing') {
      // Editing existing reinforcement
      setActiveReinforcementId(selectedEdgeInfo.reinforcementId);
      setOriginalEdgePositions({
        from: selectedEdgeInfo.fromPosition,
        to: selectedEdgeInfo.toPosition,
      });
      setLocalCount(selectedEdgeInfo.count);
      setLocalDiameterStart(selectedEdgeInfo.diameterStart);
      setLocalDiameterEnd(selectedEdgeInfo.diameterEnd);
      setLocalConnectRings(selectedEdgeInfo.connectRings);
    } else {
      // New edge - immediately create reinforcement with saved parameters
      const diameterStart = reinforceDiameterStart > 0 ? reinforceDiameterStart : getReinforceDiameterDefault(selectedEdgeInfo.edgeId);
      const diameterEnd = reinforceDiameterEnd > 0 ? reinforceDiameterEnd : getReinforceDiameterDefault(selectedEdgeInfo.edgeId);
      const count = reinforceCount;
      const connectRings = reinforceConnectRings;

      setOriginalEdgePositions({
        from: selectedEdgeInfo.fromPosition,
        to: selectedEdgeInfo.toPosition,
      });
      setLocalCount(count);
      setLocalDiameterStart(diameterStart);
      setLocalDiameterEnd(diameterEnd);
      setLocalConnectRings(connectRings);

      // Create reinforcement immediately
      const result = reinforceEdge(
        selectedEdgeInfo.edgeId,
        count,
        diameterStart,
        diameterEnd,
        connectRings
      );

      if (result && result.edges.length > 0) {
        if (result.reinforcementId) {
          setActiveReinforcementId(result.reinforcementId);
        }
      }
    }
  }, [selectedEdgeInfo, selection?.id, reinforceCount, reinforceDiameterStart, reinforceDiameterEnd, reinforceConnectRings, getReinforceDiameterDefault, reinforceEdge, reinforcements]);

  // Real-time update when parameters change
  useEffect(() => {
    if (!activeReinforcementId || !isInitializedRef.current) return;

    // Debounce updates slightly for performance
    const timeout = setTimeout(() => {
      updateReinforcement(
        activeReinforcementId,
        localCount,
        localDiameterStart,
        localDiameterEnd,
        localConnectRings
      );
    }, 50);

    return () => clearTimeout(timeout);
  }, [activeReinforcementId, localCount, localDiameterStart, localDiameterEnd, localConnectRings, updateReinforcement]);

  // Handle count change
  const handleCountChange = useCallback((delta: number) => {
    setLocalCount((prev) => Math.max(2, Math.min(12, prev + delta)));
  }, []);

  // Handle diameter changes
  const handleDiameterStartChange = useCallback((value: number) => {
    setLocalDiameterStart(Math.max(1, Math.min(100, value)));
  }, []);

  const handleDiameterEndChange = useCallback((value: number) => {
    setLocalDiameterEnd(Math.max(1, Math.min(100, value)));
  }, []);

  // Handle connect rings change
  const handleConnectRingsChange = useCallback((connect: boolean) => {
    setLocalConnectRings(connect);
  }, []);

  // Confirm - save settings and close
  const handleConfirm = useCallback(() => {
    // Save settings for next use
    updateReinforceCount(localCount);
    updateReinforceDiameters(localDiameterStart, localDiameterEnd);
    setReinforceConnectRings(localConnectRings);
    // Close the controls
    setActiveReinforcementId(null);
    setOriginalEdgePositions(null);
    isInitializedRef.current = false;
    lastSelectionIdRef.current = null;
    clearSelection();
  }, [localCount, localDiameterStart, localDiameterEnd, localConnectRings,
      updateReinforceCount, updateReinforceDiameters, setReinforceConnectRings, clearSelection]);

  // Cancel - restore original edge
  const handleCancel = useCallback(() => {
    if (activeReinforcementId) {
      deleteReinforcement(activeReinforcementId);
    }
    setActiveReinforcementId(null);
    setOriginalEdgePositions(null);
    clearSelection();
  }, [activeReinforcementId, deleteReinforcement, clearSelection]);

  // Get positions - either from local state or from active reinforcement
  // Must be before early returns (React hooks rules)
  const displayPositions = useMemo(() => {
    if (originalEdgePositions) return originalEdgePositions;
    // Fallback: get from reinforcement if state hasn't updated yet
    if (activeReinforcementId && reinforcements[activeReinforcementId]) {
      const r = reinforcements[activeReinforcementId];
      return { from: r.originalEdge.fromPosition, to: r.originalEdge.toPosition };
    }
    return null;
  }, [originalEdgePositions, activeReinforcementId, reinforcements]);

  // Don't render if not in reinforce mode
  if (activeTool !== 'reinforce') return null;

  // Show controls if we have positions
  if (!displayPositions) return null;

  return (
    <EdgeControls
      fromPosition={displayPositions.from}
      toPosition={displayPositions.to}
      count={localCount}
      diameterStart={localDiameterStart}
      diameterEnd={localDiameterEnd}
      connectRings={localConnectRings}
      onCountChange={handleCountChange}
      onDiameterStartChange={handleDiameterStartChange}
      onDiameterEndChange={handleDiameterEndChange}
      onConnectRingsChange={handleConnectRingsChange}
      onConfirm={handleConfirm}
      onCancel={handleCancel}
    />
  );
}

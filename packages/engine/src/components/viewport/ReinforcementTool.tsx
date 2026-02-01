/**
 * ReinforcementTool
 *
 * E-Rail style controls for edge reinforcement:
 * - Rail parallel to edge with controls spatially mapped
 * - D1 at start, D2 at end, count in center
 * - Ring indicators show diameters visually
 *
 * Uses context hooks for dependency injection.
 */

import { useMemo, useCallback, useState, useEffect, useRef } from 'react';
import { Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import { useEngineProject, useEngineUI } from '../../context';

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
  // Use context hooks instead of direct store imports
  const activeTool = useEngineUI((s) => s.activeTool);
  const selection = useEngineUI((s) => s.selection);
  const reinforceCount = useEngineUI((s) => s.reinforceCount);
  const reinforceDiameterStart = useEngineUI((s) => s.reinforceDiameterStart);
  const reinforceDiameterEnd = useEngineUI((s) => s.reinforceDiameterEnd);
  const reinforceConnectRings = useEngineUI((s) => s.reinforceConnectRings);
  const updateReinforceCount = useEngineUI((s) => s.updateReinforceCount);
  const updateReinforceDiameters = useEngineUI((s) => s.updateReinforceDiameters);
  const setReinforceConnectRings = useEngineUI((s) => s.setReinforceConnectRings);
  const setSelection = useEngineUI((s) => s.setSelection);

  const nodes = useEngineProject((s) => s.nodes);
  const edges = useEngineProject((s) => s.edges);
  const reinforcements = useEngineProject((s) => s.reinforcements);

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
  }, [activeTool, selection, edges, nodes]);

  // Reset when selection is cleared or tool changes
  useEffect(() => {
    if (!selection || selection.type !== 'edge' || activeTool !== 'reinforce') {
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
    if (!selectedEdgeInfo) return;

    const selectionId = selection?.id || null;

    if (selectionId === lastSelectionIdRef.current && isInitializedRef.current) {
      return;
    }

    lastSelectionIdRef.current = selectionId;
    isInitializedRef.current = true;

    // New edge - initialize with defaults
    const diameterStart = reinforceDiameterStart > 0 ? reinforceDiameterStart : 50;
    const diameterEnd = reinforceDiameterEnd > 0 ? reinforceDiameterEnd : 50;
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

    // Note: In the full implementation, you would call reinforceEdge here
    // For now, just set up the UI controls
  }, [selectedEdgeInfo, selection?.id, reinforceCount, reinforceDiameterStart, reinforceDiameterEnd, reinforceConnectRings]);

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
    updateReinforceCount(localCount);
    updateReinforceDiameters(localDiameterStart, localDiameterEnd);
    setReinforceConnectRings(localConnectRings);
    setActiveReinforcementId(null);
    setOriginalEdgePositions(null);
    isInitializedRef.current = false;
    lastSelectionIdRef.current = null;
    setSelection(null);
  }, [localCount, localDiameterStart, localDiameterEnd, localConnectRings,
      updateReinforceCount, updateReinforceDiameters, setReinforceConnectRings, setSelection]);

  // Cancel - restore original edge
  const handleCancel = useCallback(() => {
    setActiveReinforcementId(null);
    setOriginalEdgePositions(null);
    setSelection(null);
  }, [setSelection]);

  // Get positions
  const displayPositions = useMemo(() => {
    if (originalEdgePositions) return originalEdgePositions;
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

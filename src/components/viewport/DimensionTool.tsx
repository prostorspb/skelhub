/**
 * DimensionTool
 *
 * Smart Dimension tool that automatically determines dimension type based on selection:
 * - Single edge → Length dimension
 * - Two edges → Angle dimension
 * - Two nodes → Distance dimension
 *
 * Features:
 * - Tab cycles through measurement types (Direct, Along X, Along Y, Along Z)
 * - Click to place dimension
 * - Dynamic input for entering values
 */

import { useCallback, useMemo, useState, useEffect, useRef } from 'react';
import { Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import { useProjectStore } from '../../stores/projectStore';
import { useUIStore } from '../../stores/uiStore';
import { useConstraintStore } from '../../stores/constraintStore';
import type { DimensionalConstraintType, DimensionMeasureType } from '../../types';

type ResizeMode = 'end' | 'start' | 'symmetric';

interface DimensionDisplayProps {
  type: 'length' | 'distance' | 'angle';
  value: number;
  unit: string;
  position: THREE.Vector3;
  startPoint?: THREE.Vector3;
  endPoint?: THREE.Vector3;
  measureType: DimensionMeasureType;
  onValueChange?: (value: number, mode: ResizeMode) => void;
  isEditing?: boolean;
  showArrows?: boolean;
}

function DimensionDisplay({
  type,
  value,
  unit,
  position,
  startPoint,
  endPoint,
  measureType,
  onValueChange,
  isEditing = false,
  showArrows = false,
}: DimensionDisplayProps) {
  const [inputValue, setInputValue] = useState(value.toFixed(2));
  const [editing, setEditing] = useState(false);
  const [resizeMode, setResizeMode] = useState<ResizeMode>('end');
  const inputRef = useRef<HTMLInputElement>(null);

  // Callback ref to focus input immediately when mounted
  const setInputRef = useCallback((node: HTMLInputElement | null) => {
    inputRef.current = node;
    if (node) {
      // Focus immediately when input is mounted
      node.focus();
      node.select();
    }
  }, []);

  // Cycle through resize modes with Tab
  const cycleResizeMode = useCallback(() => {
    setResizeMode((current) => {
      switch (current) {
        case 'end': return 'start';
        case 'start': return 'symmetric';
        case 'symmetric': return 'end';
      }
    });
  }, []);

  const getResizeModeLabel = () => {
    switch (resizeMode) {
      case 'end': return '→●'; // Move end
      case 'start': return '●←'; // Move start
      case 'symmetric': return '←●→'; // Move both
    }
  };

  // Sync input value when external value changes
  useEffect(() => {
    if (!editing) {
      setInputValue(value.toFixed(2));
    }
  }, [value, editing]);

  // Block keyboard events from canvas while editing (not from input)
  useEffect(() => {
    if (!editing) return;

    const blockKeyboard = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isFromInput = target.tagName === 'INPUT';

      // Only block events NOT from input (e.g., from canvas)
      // Events from input will be handled by KeyboardHandler's built-in check
      if (!isFromInput && e.key !== 'Escape') {
        e.stopPropagation();
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', blockKeyboard, true);

    return () => {
      window.removeEventListener('keydown', blockKeyboard, true);
    };
  }, [editing]);

  // Focus input when editing starts
  useEffect(() => {
    if (editing && inputRef.current) {
      // Multiple attempts to ensure focus
      const focusInput = () => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
        }
      };

      // Immediate
      focusInput();
      // After paint
      requestAnimationFrame(focusInput);
      // After a delay
      const timer = setTimeout(focusInput, 100);

      return () => clearTimeout(timer);
    }
  }, [editing]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      // Stop all propagation to prevent keyboard shortcuts
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();

      if (e.key === 'Enter') {
        const newValue = parseFloat(inputValue);
        if (!isNaN(newValue) && newValue > 0 && onValueChange) {
          onValueChange(newValue, resizeMode);
        }
        setEditing(false);
      } else if (e.key === 'Escape') {
        setInputValue(value.toFixed(2));
        setEditing(false);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        cycleResizeMode();
      }
    },
    [inputValue, value, onValueChange, resizeMode, cycleResizeMode]
  );

  // Also handle keyup to prevent any leakage
  const handleKeyUp = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();
  }, []);

  const getLabel = () => {
    if (type === 'angle') return '∠';
    switch (measureType) {
      case 'along_x':
        return 'Δx';
      case 'along_y':
        return 'Δy';
      case 'along_z':
        return 'Δz';
      default:
        return '';
    }
  };

  const getColor = () => {
    switch (measureType) {
      case 'along_x':
        return '#ef4444';
      case 'along_y':
        return '#22c55e';
      case 'along_z':
        return '#3b82f6';
      default:
        return '#0ea5e9';
    }
  };

  // Calculate arrow directions
  const arrowData = useMemo(() => {
    if (!startPoint || !endPoint) return null;

    const direction = new THREE.Vector3().subVectors(endPoint, startPoint).normalize();

    // Quaternion to rotate cone (default points up +Y) to point along edge direction
    const startArrowQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      direction.clone().negate() // Point outward from start
    );
    const endArrowQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      direction // Point outward from end
    );

    // Arrow positions (slightly outside the endpoints)
    const arrowOffset = 8;
    const startArrowPos = startPoint.clone().add(direction.clone().multiplyScalar(-arrowOffset));
    const endArrowPos = endPoint.clone().add(direction.clone().multiplyScalar(arrowOffset));

    return {
      startPos: startArrowPos,
      endPos: endArrowPos,
      startQuat: startArrowQuat,
      endQuat: endArrowQuat,
    };
  }, [startPoint, endPoint]);

  // Determine which arrows to show based on editing state and resize mode
  const showStartArrow = editing && showArrows && (resizeMode === 'start' || resizeMode === 'symmetric');
  const showEndArrow = editing && showArrows && (resizeMode === 'end' || resizeMode === 'symmetric');

  return (
    <>
      {/* Dimension line */}
      {startPoint && endPoint && type !== 'angle' && (
        <>
          <Line
            points={[startPoint, endPoint]}
            color={getColor()}
            lineWidth={1.5}
            dashed
            dashSize={3}
            gapSize={2}
          />
          {/* Tick marks at ends (when not editing) */}
          {!editing && (
            <>
              <mesh position={startPoint}>
                <sphereGeometry args={[1, 8, 8]} />
                <meshBasicMaterial color={getColor()} />
              </mesh>
              <mesh position={endPoint}>
                <sphereGeometry args={[1, 8, 8]} />
                <meshBasicMaterial color={getColor()} />
              </mesh>
            </>
          )}

          {/* Direction arrows when editing */}
          {arrowData && showStartArrow && (
            <mesh position={arrowData.startPos} quaternion={arrowData.startQuat}>
              <coneGeometry args={[3, 8, 8]} />
              <meshBasicMaterial color="#22c55e" transparent opacity={0.9} />
            </mesh>
          )}
          {arrowData && showEndArrow && (
            <mesh position={arrowData.endPos} quaternion={arrowData.endQuat}>
              <coneGeometry args={[3, 8, 8]} />
              <meshBasicMaterial color="#22c55e" transparent opacity={0.9} />
            </mesh>
          )}

          {/* Show anchor indicator (ring around non-moving node) */}
          {editing && showArrows && resizeMode === 'end' && (
            <mesh position={startPoint} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[6, 1.5, 8, 24]} />
              <meshBasicMaterial color="#f59e0b" transparent opacity={0.9} />
            </mesh>
          )}
          {editing && showArrows && resizeMode === 'start' && (
            <mesh position={endPoint} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[6, 1.5, 8, 24]} />
              <meshBasicMaterial color="#f59e0b" transparent opacity={0.9} />
            </mesh>
          )}
        </>
      )}

      {/* Value display - pointerEvents always auto when dimension tool active */}
      <Html position={position} center style={{ pointerEvents: isEditing ? 'auto' : 'none' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            background: 'rgba(255, 255, 255, 0.95)',
            backdropFilter: 'blur(8px)',
            padding: '4px 10px',
            borderRadius: '8px',
            border: `2px solid ${getColor()}`,
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            cursor: 'pointer',
          }}
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            setEditing(true);
            // Focus input if already editing
            if (editing && inputRef.current) {
              inputRef.current.focus();
            }
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            // Focus input on mousedown for faster response
            if (editing && inputRef.current) {
              inputRef.current.focus();
            }
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
          }}
        >
          {getLabel() && (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                color: getColor(),
              }}
            >
              {getLabel()}
            </span>
          )}
          {editing ? (
            <input
              ref={setInputRef}
              type="text"
              tabIndex={0}
              autoComplete="off"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              onKeyUp={handleKeyUp}
              onKeyPress={(e) => {
                e.stopPropagation();
                e.nativeEvent.stopImmediatePropagation();
              }}
              onBlur={() => {
                // Delay closing to allow click events to process
                setTimeout(() => setEditing(false), 150);
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
              }}
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
              }}
              onFocus={(e) => e.target.select()}
              style={{
                width: '70px',
                padding: '2px 4px',
                border: `1px solid ${getColor()}`,
                borderRadius: '4px',
                background: '#fff',
                fontSize: '13px',
                fontWeight: 600,
                textAlign: 'center',
                outline: 'none',
                color: '#1e293b',
                caretColor: '#1e293b',
              }}
            />
          ) : (
            <span
              style={{
                fontSize: '13px',
                fontWeight: 600,
                color: '#1e293b',
              }}
            >
              {value.toFixed(type === 'angle' ? 1 : 2)}
            </span>
          )}
          <span
            style={{
              fontSize: '10px',
              fontWeight: 500,
              color: '#64748b',
            }}
          >
            {unit}
          </span>
          {/* Resize mode hint - only show when editing */}
          {editing && (
            <span
              style={{
                marginLeft: '6px',
                padding: '2px 6px',
                background: 'rgba(100, 116, 139, 0.1)',
                borderRadius: '4px',
                fontSize: '9px',
                fontWeight: 500,
                color: '#64748b',
                whiteSpace: 'nowrap',
              }}
            >
              Tab: {getResizeModeLabel()}
            </span>
          )}
        </div>
      </Html>
    </>
  );
}

export function DimensionTool() {
  const activeTool = useUIStore((s) => s.activeTool);
  const selection = useUIStore((s) => s.selection);
  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const updateNode = useProjectStore((s) => s.updateNode);
  const addDimensionalConstraint = useProjectStore((s) => s.addDimensionalConstraint);
  const measureType = useConstraintStore((s) => s.activeDimensionType);
  const showDimensions = useConstraintStore((s) => s.showDimensions);

  // Only show when dimension tool is active or dimensions are toggled on
  const isDimensionToolActive = activeTool === 'dimension';

  // Calculate dimensions for selected elements
  const dimensionData = useMemo(() => {
    if (!selection) return null;

    if (selection.type === 'edge') {
      const edge = edges[selection.id];
      if (!edge) return null;

      const fromNode = nodes[edge.fromNode];
      const toNode = nodes[edge.toNode];
      if (!fromNode || !toNode) return null;

      const dx = toNode.position[0] - fromNode.position[0];
      const dy = toNode.position[1] - fromNode.position[1];
      const dz = toNode.position[2] - fromNode.position[2];

      let value: number;
      switch (measureType) {
        case 'along_x':
          value = Math.abs(dx);
          break;
        case 'along_y':
          value = Math.abs(dy);
          break;
        case 'along_z':
          value = Math.abs(dz);
          break;
        default:
          value = Math.sqrt(dx * dx + dy * dy + dz * dz);
      }

      const startPoint = new THREE.Vector3(...fromNode.position);
      const endPoint = new THREE.Vector3(...toNode.position);
      const midpoint = new THREE.Vector3()
        .addVectors(startPoint, endPoint)
        .multiplyScalar(0.5);

      // Offset position slightly above the line
      const offset = new THREE.Vector3(0, 10, 0);
      const position = midpoint.clone().add(offset);

      return {
        type: 'length' as const,
        value,
        unit: 'mm',
        position,
        startPoint,
        endPoint,
        edgeId: edge.id,
      };
    }

    if (selection.type === 'node') {
      const node = nodes[selection.id];
      if (!node) return null;

      const position = new THREE.Vector3(...node.position);
      position.y += 15;

      return {
        type: 'distance' as const,
        value: 0,
        unit: 'mm',
        position,
        nodeId: selection.id,
      };
    }

    return null;
  }, [selection, edges, nodes, measureType]);

  // Handle value change - resize edge based on mode
  const handleValueChange = useCallback(
    (newValue: number, mode: ResizeMode) => {
      if (!dimensionData || !selection || selection.type !== 'edge') return;

      const edge = edges[selection.id];
      if (!edge) return;

      const fromNode = nodes[edge.fromNode];
      const toNode = nodes[edge.toNode];
      if (!fromNode || !toNode) return;

      // Calculate direction vector (from -> to)
      const dx = toNode.position[0] - fromNode.position[0];
      const dy = toNode.position[1] - fromNode.position[1];
      const dz = toNode.position[2] - fromNode.position[2];
      const currentLength = Math.sqrt(dx * dx + dy * dy + dz * dz);

      if (currentLength === 0) return;

      // Normalize direction
      const dirX = dx / currentLength;
      const dirY = dy / currentLength;
      const dirZ = dz / currentLength;

      // Calculate center point for symmetric mode
      const centerX = (fromNode.position[0] + toNode.position[0]) / 2;
      const centerY = (fromNode.position[1] + toNode.position[1]) / 2;
      const centerZ = (fromNode.position[2] + toNode.position[2]) / 2;

      // Calculate new positions based on mode and measure type
      if (mode === 'symmetric') {
        // Move both nodes equally from center
        const halfLength = newValue / 2;
        const newFromPos: [number, number, number] = [
          centerX - dirX * halfLength,
          centerY - dirY * halfLength,
          centerZ - dirZ * halfLength,
        ];
        const newToPos: [number, number, number] = [
          centerX + dirX * halfLength,
          centerY + dirY * halfLength,
          centerZ + dirZ * halfLength,
        ];
        updateNode(edge.fromNode, { position: newFromPos });
        updateNode(edge.toNode, { position: newToPos });
      } else {
        // Move either start or end node
        const anchorNode = mode === 'end' ? fromNode : toNode;
        const movingNodeId = mode === 'end' ? edge.toNode : edge.fromNode;
        const direction = mode === 'end' ? 1 : -1;

        let newPosition: [number, number, number];

        switch (measureType) {
          case 'along_x':
            newPosition = [
              anchorNode.position[0] + direction * (dx >= 0 ? newValue : -newValue),
              mode === 'end' ? toNode.position[1] : fromNode.position[1],
              mode === 'end' ? toNode.position[2] : fromNode.position[2],
            ];
            break;
          case 'along_y':
            newPosition = [
              mode === 'end' ? toNode.position[0] : fromNode.position[0],
              anchorNode.position[1] + direction * (dy >= 0 ? newValue : -newValue),
              mode === 'end' ? toNode.position[2] : fromNode.position[2],
            ];
            break;
          case 'along_z':
            newPosition = [
              mode === 'end' ? toNode.position[0] : fromNode.position[0],
              mode === 'end' ? toNode.position[1] : fromNode.position[1],
              anchorNode.position[2] + direction * (dz >= 0 ? newValue : -newValue),
            ];
            break;
          default:
            // Change total length along direction
            newPosition = [
              anchorNode.position[0] + direction * dirX * newValue,
              anchorNode.position[1] + direction * dirY * newValue,
              anchorNode.position[2] + direction * dirZ * newValue,
            ];
        }

        updateNode(movingNodeId, { position: newPosition });
      }

      // Create a dimensional constraint for reference
      let constraintType: DimensionalConstraintType;
      switch (measureType) {
        case 'along_x':
          constraintType = 'DISTANCE_X';
          break;
        case 'along_y':
          constraintType = 'DISTANCE_Y';
          break;
        case 'along_z':
          constraintType = 'DISTANCE_Z';
          break;
        default:
          constraintType = 'LENGTH';
      }
      addDimensionalConstraint(constraintType, [selection.id], newValue, false);
    },
    [dimensionData, selection, edges, nodes, measureType, updateNode, addDimensionalConstraint]
  );

  // Don't render if not active and dimensions are hidden
  if (!isDimensionToolActive && !showDimensions) return null;
  if (!dimensionData) return null;

  return (
    <DimensionDisplay
      type={dimensionData.type}
      value={dimensionData.value}
      unit={dimensionData.unit}
      position={dimensionData.position}
      startPoint={dimensionData.startPoint}
      endPoint={dimensionData.endPoint}
      measureType={measureType}
      onValueChange={handleValueChange}
      isEditing={isDimensionToolActive}
      showArrows={true}
    />
  );
}

/**
 * EdgeDimensions - Shows dimensions for all edges (when showDimensions is true)
 */
export function EdgeDimensions() {
  const showDimensions = useConstraintStore((s) => s.showDimensions);
  const measureType = useConstraintStore((s) => s.activeDimensionType);
  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);

  const dimensions = useMemo(() => {
    if (!showDimensions) return [];

    return Object.values(edges)
      .map((edge) => {
        const fromNode = nodes[edge.fromNode];
        const toNode = nodes[edge.toNode];
        if (!fromNode || !toNode) return null;

        const dx = toNode.position[0] - fromNode.position[0];
        const dy = toNode.position[1] - fromNode.position[1];
        const dz = toNode.position[2] - fromNode.position[2];

        let value: number;
        switch (measureType) {
          case 'along_x':
            value = Math.abs(dx);
            break;
          case 'along_y':
            value = Math.abs(dy);
            break;
          case 'along_z':
            value = Math.abs(dz);
            break;
          default:
            value = Math.sqrt(dx * dx + dy * dy + dz * dz);
        }

        const startPoint = new THREE.Vector3(...fromNode.position);
        const endPoint = new THREE.Vector3(...toNode.position);
        const midpoint = new THREE.Vector3()
          .addVectors(startPoint, endPoint)
          .multiplyScalar(0.5);

        // Offset slightly to avoid overlap
        const direction = new THREE.Vector3().subVectors(endPoint, startPoint).normalize();
        const up = new THREE.Vector3(0, 1, 0);
        const offset = new THREE.Vector3().crossVectors(direction, up).normalize().multiplyScalar(8);
        if (offset.length() < 0.1) {
          offset.set(8, 0, 0);
        }
        offset.y += 5;

        return {
          id: edge.id,
          value,
          position: midpoint.clone().add(offset),
        };
      })
      .filter(Boolean) as Array<{ id: string; value: number; position: THREE.Vector3 }>;
  }, [showDimensions, edges, nodes, measureType]);

  if (!showDimensions || dimensions.length === 0) return null;

  return (
    <>
      {dimensions.map((dim) => (
        <Html key={dim.id} position={dim.position} center style={{ pointerEvents: 'none' }}>
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.85)',
              backdropFilter: 'blur(4px)',
              padding: '2px 6px',
              borderRadius: '4px',
              border: '1px solid rgba(14, 165, 233, 0.5)',
              fontSize: '10px',
              fontWeight: 600,
              color: '#0369a1',
              whiteSpace: 'nowrap',
            }}
          >
            {dim.value.toFixed(1)}
          </div>
        </Html>
      ))}
    </>
  );
}

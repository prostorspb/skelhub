/**
 * DynamicInput
 *
 * Input fields that appear near the cursor during drawing operations.
 * Inspired by AutoCAD's Dynamic Input feature.
 *
 * Features:
 * - Shows current length/angle values during drawing
 * - Tab cycles between fields
 * - Enter applies values
 * - Escape cancels
 *
 * Usage:
 * - During edge drawing: shows length and angle
 * - During node placement: shows X, Y, Z coordinates
 */

import { useCallback, useState, useEffect, useRef } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useConstraintStore } from '../../stores/constraintStore';
import { useUIStore } from '../../stores/uiStore';
import { formatLength } from '../../utils/units';
import type { Vector3 } from '../../types';

interface DynamicInputProps {
  // Current cursor position in 3D
  position: Vector3;

  // Start point (for edge drawing) - if provided, shows length/angle
  startPoint?: Vector3;

  // Active field index (0 = length/X, 1 = angle/Y, 2 = type/Z)
  activeField?: number;

  // Callbacks
  onValueChange?: (field: 'length' | 'angle' | 'x' | 'y' | 'z', value: number) => void;
  onConfirm?: () => void;
  onCancel?: () => void;
  onTabCycle?: () => void;

  // Mode
  mode: 'drawing' | 'placement' | 'dimension';

  // Whether input is active (focused)
  isActive?: boolean;
}

export function DynamicInput({
  position,
  startPoint,
  activeField = 0,
  onValueChange,
  onConfirm,
  onCancel,
  onTabCycle,
  mode,
  isActive = false,
}: DynamicInputProps) {
  const measureType = useConstraintStore((s) => s.activeDimensionType);
  const cycleDimensionType = useConstraintStore((s) => s.cycleDimensionType);
  const unitSystem = useUIStore((s) => s.unitSystem);

  // Calculate values
  const [values, setValues] = useState({
    length: 0,
    angle: 0,
    x: position[0],
    y: position[1],
    z: position[2],
  });

  const [editingField, setEditingField] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Update values when position changes
  useEffect(() => {
    if (startPoint) {
      const dx = position[0] - startPoint[0];
      const dy = position[1] - startPoint[1];
      const dz = position[2] - startPoint[2];

      const length = Math.sqrt(dx * dx + dy * dy + dz * dz);

      // Calculate angle in XZ plane (horizontal angle)
      const angleRad = Math.atan2(dz, dx);
      const angleDeg = angleRad * (180 / Math.PI);

      setValues({
        length,
        angle: angleDeg,
        x: position[0],
        y: position[1],
        z: position[2],
      });
    } else {
      setValues({
        length: 0,
        angle: 0,
        x: position[0],
        y: position[1],
        z: position[2],
      });
    }
  }, [position, startPoint]);

  // Focus input when editing starts
  useEffect(() => {
    if (editingField && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingField]);

  const handleFieldClick = useCallback((field: string) => {
    setEditingField(field);
    setInputValue(
      field === 'length'
        ? values.length.toFixed(2)
        : field === 'angle'
          ? values.angle.toFixed(1)
          : values[field as keyof typeof values].toFixed(2)
    );
  }, [values]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        const newValue = parseFloat(inputValue);
        if (!isNaN(newValue) && editingField) {
          if (onValueChange) {
            onValueChange(editingField as any, newValue);
          }
        }
        setEditingField(null);
        if (onConfirm) onConfirm();
      } else if (e.key === 'Escape') {
        setEditingField(null);
        if (onCancel) onCancel();
      } else if (e.key === 'Tab') {
        e.preventDefault();
        if (onTabCycle) {
          onTabCycle();
        }
        cycleDimensionType();
      }
    },
    [inputValue, editingField, onValueChange, onConfirm, onCancel, onTabCycle, cycleDimensionType]
  );

  // Don't render if not active
  if (!isActive) return null;

  // Convert position to Vector3 for Html component
  const pos3 = new THREE.Vector3(position[0], position[1] + 20, position[2]);

  const getMeasureTypeLabel = () => {
    switch (measureType) {
      case 'along_x':
        return 'Δx';
      case 'along_y':
        return 'Δy';
      case 'along_z':
        return 'Δz';
      default:
        return 'L';
    }
  };

  const getMeasureTypeColor = () => {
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

  return (
    <Html position={pos3} center style={{ pointerEvents: 'auto' }}>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          background: 'rgba(255, 255, 255, 0.98)',
          backdropFilter: 'blur(12px)',
          padding: '8px 12px',
          borderRadius: '10px',
          border: '1px solid rgba(226, 232, 240, 1)',
          boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
          minWidth: '140px',
        }}
      >
        {/* Length field (for drawing mode) */}
        {mode === 'drawing' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                color: getMeasureTypeColor(),
                width: '24px',
              }}
            >
              {getMeasureTypeLabel()}:
            </span>
            {editingField === 'length' ? (
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                onBlur={() => setEditingField(null)}
                style={{
                  width: '70px',
                  padding: '2px 6px',
                  border: '1px solid #3b82f6',
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontWeight: 600,
                  outline: 'none',
                }}
              />
            ) : (
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  color: '#1e293b',
                  cursor: 'pointer',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  background: activeField === 0 ? '#e2e8f0' : 'transparent',
                }}
                onClick={() => handleFieldClick('length')}
              >
                {formatLength(values.length, unitSystem, 2)}
              </span>
            )}
          </div>
        )}

        {/* Angle field (for drawing mode) */}
        {mode === 'drawing' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                color: '#f97316',
                width: '24px',
              }}
            >
              ∠:
            </span>
            {editingField === 'angle' ? (
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                onBlur={() => setEditingField(null)}
                style={{
                  width: '70px',
                  padding: '2px 6px',
                  border: '1px solid #f97316',
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontWeight: 600,
                  outline: 'none',
                }}
              />
            ) : (
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 600,
                  color: '#1e293b',
                  cursor: 'pointer',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  background: activeField === 1 ? '#e2e8f0' : 'transparent',
                }}
                onClick={() => handleFieldClick('angle')}
              >
                {values.angle.toFixed(1)}°
              </span>
            )}
          </div>
        )}

        {/* Coordinate fields (for placement mode) */}
        {mode === 'placement' && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#ef4444', width: '16px' }}>
                X:
              </span>
              <span style={{ fontSize: '12px', fontWeight: 600, color: '#1e293b' }}>
                {values.x.toFixed(1)}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#22c55e', width: '16px' }}>
                Y:
              </span>
              <span style={{ fontSize: '12px', fontWeight: 600, color: '#1e293b' }}>
                {values.y.toFixed(1)}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#3b82f6', width: '16px' }}>
                Z:
              </span>
              <span style={{ fontSize: '12px', fontWeight: 600, color: '#1e293b' }}>
                {values.z.toFixed(1)}
              </span>
            </div>
          </>
        )}

        {/* Help text */}
        <div
          style={{
            fontSize: '9px',
            color: '#94a3b8',
            marginTop: '4px',
            borderTop: '1px solid #e2e8f0',
            paddingTop: '4px',
          }}
        >
          Tab: switch mode · Enter: confirm · Esc: cancel
        </div>
      </div>
    </Html>
  );
}

/**
 * SnapIndicator - Shows snap point indicator
 */
interface SnapIndicatorProps {
  position: Vector3;
  type: string;
  visible?: boolean;
}

export function SnapIndicator({ position, type, visible = true }: SnapIndicatorProps) {
  if (!visible) return null;

  const color =
    type === 'node'
      ? '#8b5cf6'
      : type === 'midpoint'
        ? '#06b6d4'
        : type === 'grid'
          ? '#64748b'
          : '#3b82f6';

  const pos3 = new THREE.Vector3(...position);

  return (
    <>
      {/* Snap point marker */}
      <mesh position={pos3}>
        <ringGeometry args={[3, 5, 16]} />
        <meshBasicMaterial color={color} transparent opacity={0.8} />
      </mesh>

      {/* Crosshair */}
      <group position={pos3}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10, 1]} />
          <meshBasicMaterial color={color} transparent opacity={0.5} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, Math.PI / 2]}>
          <planeGeometry args={[10, 1]} />
          <meshBasicMaterial color={color} transparent opacity={0.5} />
        </mesh>
      </group>

      {/* Label */}
      <Html position={[pos3.x, pos3.y + 10, pos3.z]} center style={{ pointerEvents: 'none' }}>
        <div
          style={{
            background: color,
            color: 'white',
            fontSize: '9px',
            fontWeight: 700,
            padding: '1px 4px',
            borderRadius: '3px',
            textTransform: 'uppercase',
          }}
        >
          {type}
        </div>
      </Html>
    </>
  );
}

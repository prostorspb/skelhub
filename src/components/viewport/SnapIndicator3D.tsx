/**
 * SnapIndicator3D
 *
 * 3D visual indicator for snap points in the viewport.
 * Shows different visuals for different snap types:
 * - Node: Circle
 * - Midpoint: Triangle
 * - Edge: Square
 * - Grid: Cross
 * - Axis: Arrow with guide line
 */

import { useMemo } from 'react';
import * as THREE from 'three';
import { Html, Line } from '@react-three/drei';
import { useConstraintStore } from '../../stores/constraintStore';
import { getSnapTypeColor, getSnapTypeIcon, getSnapTypeName } from '../../services/snapService';
import type { SnapResult, SnapType } from '../../types/constraints';
import type { Vector3 } from '../../types';

// ============================================
// Configuration
// ============================================

const INDICATOR_CONFIG = {
  // Size of the indicator
  size: 8,

  // Animation
  pulseSpeed: 2,  // Hz

  // Guide line settings
  guideLineWidth: 1,
  guideDashSize: 5,
  guideGapSize: 3,
};

// ============================================
// Snap Marker Component
// ============================================

interface SnapMarkerProps {
  type: SnapType;
  position: Vector3;
  color: string;
  size?: number;
}

function SnapMarker({ type, position, color, size = INDICATOR_CONFIG.size }: SnapMarkerProps) {
  const geometry = useMemo(() => {
    switch (type) {
      case 'node':
      case 'endpoint':
        // Circle (ring)
        return new THREE.RingGeometry(size * 0.6, size, 32);

      case 'midpoint':
        { // Triangle
        const triShape = new THREE.Shape();
        triShape.moveTo(0, size);
        triShape.lineTo(-size * 0.866, -size * 0.5);
        triShape.lineTo(size * 0.866, -size * 0.5);
        triShape.closePath();
        return new THREE.ShapeGeometry(triShape);
        }

      case 'on_edge':
      case 'intersection':
        // Square
        return new THREE.PlaneGeometry(size * 1.5, size * 1.5);

      case 'perpendicular':
        { // Right angle symbol
        const perpShape = new THREE.Shape();
        perpShape.moveTo(-size * 0.5, 0);
        perpShape.lineTo(-size * 0.5, -size);
        perpShape.lineTo(size * 0.5, -size);
        return new THREE.ShapeGeometry(perpShape);
        }

      case 'axis':
        { // Diamond
        const diamondShape = new THREE.Shape();
        diamondShape.moveTo(0, size);
        diamondShape.lineTo(size * 0.7, 0);
        diamondShape.lineTo(0, -size);
        diamondShape.lineTo(-size * 0.7, 0);
        diamondShape.closePath();
        return new THREE.ShapeGeometry(diamondShape);
        }

      case 'grid':
        { // Cross (plus sign)
        const crossShape = new THREE.Shape();
        const t = size * 0.2;
        const l = size;
        crossShape.moveTo(-t, l);
        crossShape.lineTo(t, l);
        crossShape.lineTo(t, t);
        crossShape.lineTo(l, t);
        crossShape.lineTo(l, -t);
        crossShape.lineTo(t, -t);
        crossShape.lineTo(t, -l);
        crossShape.lineTo(-t, -l);
        crossShape.lineTo(-t, -t);
        crossShape.lineTo(-l, -t);
        crossShape.lineTo(-l, t);
        crossShape.lineTo(-t, t);
        crossShape.closePath();
        return new THREE.ShapeGeometry(crossShape);
        }

      default:
        return new THREE.CircleGeometry(size, 32);
    }
  }, [type, size]);

  return (
    <mesh position={position} geometry={geometry}>
      <meshBasicMaterial
        color={color}
        transparent
        opacity={0.9}
        side={THREE.DoubleSide}
        depthTest={false}
      />
    </mesh>
  );
}

// ============================================
// Snap Guide Line Component
// ============================================

interface SnapGuideLineProps {
  start: Vector3;
  end: Vector3;
  color: string;
  dashed?: boolean;
}

function SnapGuideLine({
  start,
  end,
  color,
  dashed = true,
}: SnapGuideLineProps) {
  return (
    <Line
      points={[start, end]}
      color={color}
      lineWidth={INDICATOR_CONFIG.guideLineWidth}
      dashed={dashed}
      dashSize={INDICATOR_CONFIG.guideDashSize}
      gapSize={INDICATOR_CONFIG.guideGapSize}
      transparent
      opacity={0.7}
    />
  );
}

// ============================================
// Snap Tooltip Component
// ============================================

interface SnapTooltipProps {
  position: Vector3;
  type: SnapType;
  distance?: number;
  metadata?: Record<string, any>;
}

function SnapTooltip({ position, type, metadata }: SnapTooltipProps) {
  const color = getSnapTypeColor(type);
  const icon = getSnapTypeIcon(type);
  const name = getSnapTypeName(type);

  // Build tooltip text
  let tooltipText = `${icon} ${name}`;
  if (metadata?.axis) {
    tooltipText = `${icon} Along ${metadata.axis}`;
  }
  if (metadata?.angle !== undefined) {
    tooltipText = `${icon} ${metadata.angle}°`;
  }

  return (
    <Html
      position={position}
      center
      style={{
        pointerEvents: 'none',
        transform: 'translateY(-25px)',
      }}
    >
      <div
        style={{
          background: 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(4px)',
          padding: '4px 8px',
          borderRadius: '4px',
          border: `2px solid ${color}`,
          fontSize: '11px',
          fontWeight: 600,
          color: color,
          whiteSpace: 'nowrap',
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
        }}
      >
        {tooltipText}
      </div>
    </Html>
  );
}

// ============================================
// Main SnapIndicator3D Component
// ============================================

interface SnapIndicator3DProps {
  snap: SnapResult;
  showTooltip?: boolean;
  showGuideLine?: boolean;
}

export function SnapIndicator3D({
  snap,
  showTooltip = true,
  showGuideLine = true,
}: SnapIndicator3DProps) {
  const color = getSnapTypeColor(snap.type);

  // Check if snap has guide line info
  const hasGuideLine =
    showGuideLine &&
    snap.metadata?.guideStart &&
    snap.metadata?.guideEnd;

  return (
    <group>
      {/* Snap marker at position */}
      <SnapMarker
        type={snap.type}
        position={snap.position}
        color={color}
      />

      {/* Guide line (for axis snaps) */}
      {hasGuideLine && snap.metadata?.guideStart && snap.metadata?.guideEnd && (
        <SnapGuideLine
          start={snap.metadata.guideStart}
          end={snap.metadata.guideEnd}
          color={color}
        />
      )}

      {/* Tooltip */}
      {showTooltip && (
        <SnapTooltip
          position={snap.position}
          type={snap.type}
          distance={snap.distance}
          metadata={snap.metadata}
        />
      )}
    </group>
  );
}

// ============================================
// Current Snap Indicator (uses store)
// ============================================

export function CurrentSnapIndicator() {
  const currentSnap = useConstraintStore((s) => s.currentSnap);
  const snapEnabled = useConstraintStore((s) => s.snapEnabled);

  if (!snapEnabled || !currentSnap) {
    return null;
  }

  return <SnapIndicator3D snap={currentSnap} />;
}

// ============================================
// Multiple Snaps Indicator
// ============================================

interface MultipleSnapsIndicatorProps {
  snaps: SnapResult[];
  highlightBest?: boolean;
}

export function MultipleSnapsIndicator({
  snaps,
  highlightBest = true,
}: MultipleSnapsIndicatorProps) {
  if (snaps.length === 0) return null;

  return (
    <group>
      {snaps.map((snap, index) => (
        <SnapIndicator3D
          key={`snap-${index}`}
          snap={snap}
          showTooltip={highlightBest && index === 0}
          showGuideLine={true}
        />
      ))}
    </group>
  );
}

export default SnapIndicator3D;

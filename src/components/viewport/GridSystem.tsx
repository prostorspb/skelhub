/**
 * GridSystem
 *
 * Visual grid overlay for the viewport.
 * Supports:
 * - Configurable grid size
 * - Different draw planes (XZ, XY, YZ)
 * - Toggle visibility with 'G' key
 * - Minor/major grid lines
 * - Origin axes highlight
 */

import { useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { useUIStore, type DrawPlane } from '../../stores/uiStore';
import { useConstraintStore } from '../../stores/constraintStore';

// Grid visual configuration
const GRID_CONFIG = {
  // Total grid extent (one side from center)
  extent: 500,

  // Colors
  minorLineColor: 0xcccccc,
  majorLineColor: 0x888888,
  originColor: 0x444444,
  xAxisColor: 0xef4444,  // Red
  yAxisColor: 0x22c55e,  // Green
  zAxisColor: 0x3b82f6,  // Blue

  // Opacity
  minorLineOpacity: 0.3,
  majorLineOpacity: 0.5,
  axisOpacity: 0.8,

  // Major line interval (every N minor lines)
  majorInterval: 5,
};

// Plane-specific configurations
const PLANE_ORIENTATIONS: Record<DrawPlane, {
  rotation: [number, number, number];
  axisColors: [number, number];  // [horizontal, vertical] axis colors
  axisLabels: [string, string];  // [horizontal, vertical] axis labels
}> = {
  XZ: {
    rotation: [-Math.PI / 2, 0, 0],
    axisColors: [GRID_CONFIG.xAxisColor, GRID_CONFIG.zAxisColor],
    axisLabels: ['X', 'Z'],
  },
  XY: {
    rotation: [0, 0, 0],
    axisColors: [GRID_CONFIG.xAxisColor, GRID_CONFIG.yAxisColor],
    axisLabels: ['X', 'Y'],
  },
  YZ: {
    rotation: [0, Math.PI / 2, 0],
    axisColors: [GRID_CONFIG.yAxisColor, GRID_CONFIG.zAxisColor],
    axisLabels: ['Y', 'Z'],
  },
};

interface GridLinesProps {
  gridSize: number;
  extent: number;
  majorInterval: number;
  planeConfig: typeof PLANE_ORIENTATIONS.XZ;
}

/**
 * Create grid line geometry
 */
function createGridGeometry(
  gridSize: number,
  extent: number,
  majorInterval: number,
  includeOrigin: boolean = false
): { minor: THREE.BufferGeometry; major: THREE.BufferGeometry; origin: THREE.BufferGeometry } {
  const minorPoints: number[] = [];
  const majorPoints: number[] = [];
  const originPoints: number[] = [];

  const halfExtent = extent;
  const lineCount = Math.floor(halfExtent / gridSize);

  // Create grid lines in local XY space (will be rotated for different planes)
  for (let i = -lineCount; i <= lineCount; i++) {
    const pos = i * gridSize;
    const isMajor = i % majorInterval === 0;
    const isOrigin = i === 0;

    // Horizontal lines (along X, at various Y positions)
    const hPoints = isOrigin && includeOrigin ? originPoints : isMajor ? majorPoints : minorPoints;
    hPoints.push(-halfExtent, pos, 0);
    hPoints.push(halfExtent, pos, 0);

    // Vertical lines (along Y, at various X positions)
    const vPoints = isOrigin && includeOrigin ? originPoints : isMajor ? majorPoints : minorPoints;
    vPoints.push(pos, -halfExtent, 0);
    vPoints.push(pos, halfExtent, 0);
  }

  const createGeometry = (points: number[]): THREE.BufferGeometry => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    return geometry;
  };

  return {
    minor: createGeometry(minorPoints),
    major: createGeometry(majorPoints),
    origin: createGeometry(originPoints),
  };
}

/**
 * Create axis line geometry (highlighted origin axes)
 */
function createAxisGeometry(
  extent: number
): { horizontal: THREE.BufferGeometry; vertical: THREE.BufferGeometry } {
  const horizontal = new THREE.BufferGeometry();
  horizontal.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-extent, 0, 0, extent, 0, 0], 3)
  );

  const vertical = new THREE.BufferGeometry();
  vertical.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0, -extent, 0, 0, extent, 0], 3)
  );

  return { horizontal, vertical };
}

/**
 * GridLines component - renders the actual grid lines
 */
function GridLines({ gridSize, extent, majorInterval, planeConfig }: GridLinesProps) {
  const geometries = useMemo(() => {
    return createGridGeometry(gridSize, extent, majorInterval, false);
  }, [gridSize, extent, majorInterval]);

  const axisGeometries = useMemo(() => {
    return createAxisGeometry(extent);
  }, [extent]);

  // Dispose grid geometries when dependencies change or component unmounts
  useEffect(() => {
    return () => {
      geometries.minor?.dispose();
      geometries.major?.dispose();
      geometries.origin?.dispose();
    };
  }, [geometries]);

  // Dispose axis geometries when dependencies change or component unmounts
  useEffect(() => {
    return () => {
      axisGeometries.horizontal?.dispose();
      axisGeometries.vertical?.dispose();
    };
  }, [axisGeometries]);

  return (
    <group rotation={planeConfig.rotation}>
      {/* Minor grid lines */}
      <lineSegments geometry={geometries.minor}>
        <lineBasicMaterial
          color={GRID_CONFIG.minorLineColor}
          transparent
          opacity={GRID_CONFIG.minorLineOpacity}
          depthWrite={false}
        />
      </lineSegments>

      {/* Major grid lines */}
      <lineSegments geometry={geometries.major}>
        <lineBasicMaterial
          color={GRID_CONFIG.majorLineColor}
          transparent
          opacity={GRID_CONFIG.majorLineOpacity}
          depthWrite={false}
        />
      </lineSegments>

      {/* Origin line (at 0) - highlighted */}
      <lineSegments geometry={geometries.origin}>
        <lineBasicMaterial
          color={GRID_CONFIG.originColor}
          transparent
          opacity={GRID_CONFIG.majorLineOpacity}
          depthWrite={false}
        />
      </lineSegments>

      {/* Horizontal axis (colored) */}
      <lineSegments geometry={axisGeometries.horizontal}>
        <lineBasicMaterial
          color={planeConfig.axisColors[0]}
          transparent
          opacity={GRID_CONFIG.axisOpacity}
          depthWrite={false}
          linewidth={2}
        />
      </lineSegments>

      {/* Vertical axis (colored) */}
      <lineSegments geometry={axisGeometries.vertical}>
        <lineBasicMaterial
          color={planeConfig.axisColors[1]}
          transparent
          opacity={GRID_CONFIG.axisOpacity}
          depthWrite={false}
          linewidth={2}
        />
      </lineSegments>
    </group>
  );
}

/**
 * GridSystem - Main grid component
 */
export function GridSystem() {
  const drawPlane = useUIStore((s) => s.drawPlane);
  const gridSize = useConstraintStore((s) => s.gridSize);
  const showGrid = useConstraintStore((s) => s.showGrid);

  // Get plane configuration
  const planeConfig = useMemo(() => PLANE_ORIENTATIONS[drawPlane], [drawPlane]);

  // Don't render if grid is not visible
  if (!showGrid) {
    return null;
  }

  return (
    <group name="grid-system">
      <GridLines
        gridSize={gridSize}
        extent={GRID_CONFIG.extent}
        majorInterval={GRID_CONFIG.majorInterval}
        planeConfig={planeConfig}
      />
    </group>
  );
}

/**
 * InfiniteGrid - Alternative grid using Three.js GridHelper
 * Simpler but less customizable
 */
export function SimpleGrid() {
  const drawPlane = useUIStore((s) => s.drawPlane);
  const gridSize = useConstraintStore((s) => s.gridSize);
  const showGrid = useConstraintStore((s) => s.showGrid);

  const planeConfig = useMemo(() => PLANE_ORIENTATIONS[drawPlane], [drawPlane]);

  if (!showGrid) {
    return null;
  }

  const size = GRID_CONFIG.extent * 2;
  const divisions = Math.floor(size / gridSize);

  return (
    <group rotation={planeConfig.rotation}>
      <gridHelper
        args={[size, divisions, GRID_CONFIG.majorLineColor, GRID_CONFIG.minorLineColor]}
        rotation={[Math.PI / 2, 0, 0]}  // GridHelper is in XZ by default, rotate to XY
      />
    </group>
  );
}

export default GridSystem;

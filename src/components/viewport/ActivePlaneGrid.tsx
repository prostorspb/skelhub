/**
 * ActivePlaneGrid
 *
 * Shows a semi-transparent colored grid on the current drawing plane.
 * Helps visualize which plane is active for drawing.
 * Only visible when draw tool is active.
 */

import { useMemo } from 'react';
import { Grid } from '@react-three/drei';
import { useUIStore, type DrawPlane } from '../../stores/uiStore';

// Plane colors for grid
const PLANE_COLORS: Record<DrawPlane, string> = {
  XZ: '#22c55e', // Green (ground)
  XY: '#3b82f6', // Blue (front wall)
  YZ: '#ef4444', // Red (side wall)
};

// Grid rotations for each plane
const PLANE_ROTATIONS: Record<DrawPlane, [number, number, number]> = {
  XZ: [0, 0, 0],                    // Default - horizontal
  XY: [Math.PI / 2, 0, 0],          // Vertical - facing Z
  YZ: [0, 0, Math.PI / 2],          // Vertical - facing X
};

export function ActivePlaneGrid() {
  const activeTool = useUIStore((s) => s.activeTool);
  const drawPlane = useUIStore((s) => s.drawPlane);
  const showGrid = useUIStore((s) => s.showGrid);

  // Only show in draw mode when grid is enabled
  const isVisible = activeTool === 'draw' && showGrid;

  const color = useMemo(() => PLANE_COLORS[drawPlane], [drawPlane]);
  const rotation = useMemo(() => PLANE_ROTATIONS[drawPlane], [drawPlane]);

  if (!isVisible) return null;

  // Don't show for XZ plane since the main grid is already there
  if (drawPlane === 'XZ') return null;

  return (
    <group raycast={() => null}>
      <Grid
        rotation={rotation}
        args={[300, 300]}
        cellSize={10}
        cellThickness={0.6}
        cellColor={color}
        sectionSize={50}
        sectionThickness={1}
        sectionColor={color}
        fadeDistance={200}
        fadeStrength={1.5}
        followCamera={false}
        infiniteGrid={false}
      />
    </group>
  );
}

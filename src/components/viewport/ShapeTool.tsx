/**
 * ShapeTool
 *
 * Interactive tool for drawing rectangles and polygons.
 * - First click sets center point
 * - Drag/move to define size
 * - Second click confirms and creates geometry
 */

import { useState, useCallback, useMemo, useEffect } from 'react';
import { ThreeEvent, useThree } from '@react-three/fiber';
import { Line, Html } from '@react-three/drei';
import * as THREE from 'three';
import { useUIStore, type DrawPlane } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import type { Vector3 } from '../../types';
import {
  generateRectangle,
  generateRectangleFromCorners,
  generateRectangleWithDiagonals,
  generatePolygon,
  getRectangleDimensions,
  getRectangleDimensionsFromCorners,
  getPolygonRadius,
} from '../../utils/shapeGeometry';

// Plane configurations
const PLANE_CONFIG: Record<DrawPlane, {
  rotation: [number, number, number];
  snapAxes: [number, number, number];
}> = {
  XZ: {
    rotation: [-Math.PI / 2, 0, 0],
    snapAxes: [1, 0, 1],
  },
  XY: {
    rotation: [0, 0, 0],
    snapAxes: [1, 1, 0],
  },
  YZ: {
    rotation: [0, Math.PI / 2, 0],
    snapAxes: [0, 1, 1],
  },
};

export function ShapeTool() {
  const [center, setCenter] = useState<Vector3 | null>(null);
  const [currentPoint, setCurrentPoint] = useState<Vector3 | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  const activeTool = useUIStore((s) => s.activeTool);
  const activeModule = useUIStore((s) => s.activeModule);
  const drawPlane = useUIStore((s) => s.drawPlane);
  const gridSnap = useUIStore((s) => s.gridSnap);
  const constructionMode = useUIStore((s) => s.constructionMode);
  const polygonSides = useUIStore((s) => s.polygonSides);
  const rectangleIncludeDiagonals = useUIStore((s) => s.rectangleIncludeDiagonals);
  const rectangleIncludeCenter = useUIStore((s) => s.rectangleIncludeCenter);
  const shapeFromCenter = useUIStore((s) => s.shapeFromCenter);
  const language = useUIStore((s) => s.language);
  const cursor3DPosition = useUIStore((s) => s.cursor3DPosition);
  const activeProfileId = useUIStore((s) => s.activeProfileId);

  const nodes = useProjectStore((s) => s.nodes);
  const addNode = useProjectStore((s) => s.addNode);
  const addEdge = useProjectStore((s) => s.addEdge);
  const addConstructionLine = useProjectStore((s) => s.addConstructionLine);
  const addReferencePoint = useProjectStore((s) => s.addReferencePoint);
  const profiles = useProjectStore((s) => s.profiles);

  // Node snap threshold (distance in units to consider "on" a node)
  const NODE_SNAP_THRESHOLD = 12;

  // Find nearest existing node within snap threshold
  const findNearestNode = useCallback(
    (pos: Vector3): string | null => {
      const targetPos = new THREE.Vector3(...pos);
      let nearestId: string | null = null;
      let nearestDistance = NODE_SNAP_THRESHOLD;

      for (const [nodeId, node] of Object.entries(nodes)) {
        const nodePos = new THREE.Vector3(...node.position);
        const distance = targetPos.distanceTo(nodePos);

        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestId = nodeId;
        }
      }

      return nearestId;
    },
    [nodes]
  );

  useThree(); // Used to ensure component updates with Three.js state

  const isShapeTool = activeTool === 'rectangle' || activeTool === 'polygon';
  const isActive = activeModule === 'frame' && isShapeTool;

  // Get profile ID
  const getProfileId = useCallback((): string => {
    if (activeProfileId && profiles[activeProfileId]) {
      return activeProfileId;
    }
    const profileList = Object.values(profiles);
    return profileList.length > 0 ? profileList[0].id : 'default';
  }, [activeProfileId, profiles]);

  // Snap position to grid
  const snapToGrid = useCallback((pos: THREE.Vector3): Vector3 => {
    if (gridSnap <= 0) {
      return [pos.x, pos.y, pos.z];
    }

    const [snapX, snapY, snapZ] = PLANE_CONFIG[drawPlane].snapAxes;
    return [
      snapX ? Math.round(pos.x / gridSnap) * gridSnap : pos.x,
      snapY ? Math.round(pos.y / gridSnap) * gridSnap : pos.y,
      snapZ ? Math.round(pos.z / gridSnap) * gridSnap : pos.z,
    ];
  }, [gridSnap, drawPlane]);

  // Get intersection with drawing plane
  const getPlaneIntersection = useCallback((event: ThreeEvent<PointerEvent | MouseEvent>): Vector3 | null => {
    const point = event.point;
    return snapToGrid(point);
  }, [snapToGrid]);

  // Generate preview geometry
  const previewGeometry = useMemo(() => {
    if (!center || !currentPoint) return null;

    if (activeTool === 'rectangle') {
      // Use different function based on mode
      if (shapeFromCenter) {
        const rect = generateRectangle(center, currentPoint, drawPlane);
        const dims = getRectangleDimensions(center, currentPoint, drawPlane);
        return {
          points: rect.points.map((p) => p.position),
          edges: rect.edges,
          center: rect.center,
          info: `${dims.width.toFixed(0)} × ${dims.height.toFixed(0)} mm`,
        };
      } else {
        // From corner mode: center is first corner, currentPoint is opposite corner
        const rect = generateRectangleFromCorners(center, currentPoint, drawPlane);
        const dims = getRectangleDimensionsFromCorners(center, currentPoint, drawPlane);
        return {
          points: rect.points.map((p) => p.position),
          edges: rect.edges,
          center: rect.center,
          info: `${dims.width.toFixed(0)} × ${dims.height.toFixed(0)} mm`,
        };
      }
    } else if (activeTool === 'polygon') {
      const poly = generatePolygon(center, currentPoint, polygonSides, drawPlane);
      const radius = getPolygonRadius(center, currentPoint, drawPlane);
      return {
        points: poly.points.map((p) => p.position),
        edges: poly.edges,
        center: poly.center,
        info: `R${radius.toFixed(0)} mm • ${polygonSides} sides`,
      };
    }

    return null;
  }, [center, currentPoint, activeTool, drawPlane, polygonSides, shapeFromCenter]);

  // Create shape geometry
  const createShape = useCallback(() => {
    if (!center || !currentPoint || !previewGeometry) return;

    const profileId = getProfileId();
    const nodeIds: string[] = [];

    // Create nodes (or reuse existing ones if close enough)
    for (const pos of previewGeometry.points) {
      if (constructionMode) {
        const pointId = addReferencePoint(pos, 'manual');
        nodeIds.push(`reference:${pointId}`);
      } else {
        // Check if there's an existing node at this position
        const existingNodeId = findNearestNode(pos);
        if (existingNodeId) {
          // Reuse existing node
          nodeIds.push(existingNodeId);
        } else {
          // Create new node
          const nodeId = addNode(pos);
          nodeIds.push(nodeId);
        }
      }
    }

    // Create edges
    for (const edge of previewGeometry.edges) {
      const fromId = nodeIds[edge.fromIndex];
      const toId = nodeIds[edge.toIndex];

      if (constructionMode) {
        const fromPos = previewGeometry.points[edge.fromIndex];
        const toPos = previewGeometry.points[edge.toIndex];
        addConstructionLine(fromPos, toPos);
      } else {
        // Extract real node IDs (not reference: prefix)
        addEdge(fromId, toId, profileId);
      }
    }

    // Add diagonals for rectangle (as construction lines)
    if (activeTool === 'rectangle' && rectangleIncludeDiagonals && !constructionMode) {
      const rectWithDiag = generateRectangleWithDiagonals(center, currentPoint, drawPlane);
      for (const diag of rectWithDiag.diagonals) {
        const fromPos = previewGeometry.points[diag.fromIndex];
        const toPos = previewGeometry.points[diag.toIndex];
        addConstructionLine(fromPos, toPos, nodeIds[diag.fromIndex], nodeIds[diag.toIndex]);
      }
    }

    // Add center point for rectangle (as reference point)
    if (activeTool === 'rectangle' && rectangleIncludeCenter) {
      addReferencePoint(center, 'center');
    }

    // Reset state
    setCenter(null);
    setCurrentPoint(null);
    setIsDrawing(false);
  }, [
    center,
    currentPoint,
    previewGeometry,
    constructionMode,
    activeTool,
    drawPlane,
    rectangleIncludeDiagonals,
    rectangleIncludeCenter,
    addNode,
    addEdge,
    addConstructionLine,
    addReferencePoint,
    getProfileId,
    findNearestNode,
  ]);

  // Handle click on plane
  const handleClick = useCallback((event: ThreeEvent<MouseEvent>) => {
    if (!isActive) return;

    event.stopPropagation();
    const point = getPlaneIntersection(event);
    if (!point) return;

    if (!isDrawing) {
      // First click - set center
      setCenter(point);
      setCurrentPoint(point);
      setIsDrawing(true);
    } else {
      // Second click - create shape
      createShape();
    }
  }, [isActive, isDrawing, getPlaneIntersection, createShape]);

  // Handle pointer move
  const handlePointerMove = useCallback((event: ThreeEvent<PointerEvent>) => {
    if (!isActive || !isDrawing) return;

    const point = getPlaneIntersection(event);
    if (point) {
      setCurrentPoint(point);
    }
  }, [isActive, isDrawing, getPlaneIntersection]);

  // Cancel on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isDrawing) {
        setCenter(null);
        setCurrentPoint(null);
        setIsDrawing(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDrawing]);

  // Don't render if not active
  if (!isActive) return null;

  const previewColor = constructionMode ? '#f97316' : '#3b82f6';

  return (
    <group>
      {/* Invisible plane for capturing clicks - must NOT use visible={false} to receive raycast */}
      <mesh
        rotation={PLANE_CONFIG[drawPlane].rotation}
        position={[0, 0, 0]}
        onClick={handleClick}
        onPointerMove={handlePointerMove}
        renderOrder={100}
      >
        <planeGeometry args={[2000, 2000]} />
        <meshBasicMaterial transparent opacity={0} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>

      {/* Center point marker */}
      {center && isDrawing && (
        <mesh position={center}>
          <sphereGeometry args={[3, 16, 16]} />
          <meshBasicMaterial color={previewColor} />
        </mesh>
      )}

      {/* Preview shape */}
      {previewGeometry && isDrawing && (
        <>
          {/* Preview lines */}
          {previewGeometry.edges.map((edge, i) => {
            const from = previewGeometry.points[edge.fromIndex];
            const to = previewGeometry.points[edge.toIndex];
            return (
              <Line
                key={i}
                points={[from, to]}
                color={previewColor}
                lineWidth={2}
                dashed={constructionMode}
                dashSize={6}
                gapSize={4}
              />
            );
          })}

          {/* Preview points */}
          {previewGeometry.points.map((pos, i) => (
            <mesh key={i} position={pos}>
              <sphereGeometry args={[2, 8, 8]} />
              <meshBasicMaterial color={previewColor} transparent opacity={0.7} />
            </mesh>
          ))}

          {/* Info label */}
          {currentPoint && (
            <Html position={currentPoint} center style={{ pointerEvents: 'none' }}>
              <div
                style={{
                  background: previewColor,
                  color: 'white',
                  padding: '4px 8px',
                  borderRadius: '4px',
                  fontSize: '11px',
                  fontWeight: 600,
                  boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                  whiteSpace: 'nowrap',
                  transform: 'translateY(-30px)',
                }}
              >
                {previewGeometry.info}
              </div>
            </Html>
          )}
        </>
      )}

      {/* Instructions */}
      {!isDrawing && (
        <Html position={[0, 50, 0]} center style={{ pointerEvents: 'none' }}>
          <div
            style={{
              background: 'rgba(0,0,0,0.7)',
              color: 'white',
              padding: '8px 16px',
              borderRadius: '8px',
              fontSize: '12px',
              textAlign: 'center',
              whiteSpace: 'nowrap',
            }}
          >
            {activeTool === 'rectangle'
              ? (shapeFromCenter
                  ? (language === 'ru' ? 'Кликните чтобы задать центр прямоугольника' : 'Click to set rectangle center')
                  : (language === 'ru' ? 'Кликните чтобы задать угол прямоугольника' : 'Click to set rectangle corner'))
              : (language === 'ru' ? `Кликните чтобы задать центр ${polygonSides}-угольника` : `Click to set ${polygonSides}-gon center`)
            }
          </div>
        </Html>
      )}

      {/* Cursor indicator - shows shape icon near cursor */}
      {cursor3DPosition && (
        <Html
          position={cursor3DPosition}
          center
          style={{ pointerEvents: 'none' }}
        >
          <div
            style={{
              transform: 'translate(20px, -20px)',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              background: constructionMode ? '#f97316' : '#3b82f6',
              color: 'white',
              padding: '4px 8px',
              borderRadius: '6px',
              fontSize: '11px',
              fontWeight: 600,
              boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
              whiteSpace: 'nowrap',
            }}
          >
            {/* Shape icon */}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              {activeTool === 'rectangle' ? (
                <rect x="3" y="3" width="18" height="18" rx="2" />
              ) : (
                <polygon points="12,2 22,8.5 22,15.5 12,22 2,15.5 2,8.5" />
              )}
            </svg>
            {/* Mode indicator */}
            <span>
              {activeTool === 'rectangle'
                ? (shapeFromCenter ? '⊕' : '⌜')
                : polygonSides
              }
            </span>
          </div>
        </Html>
      )}
    </group>
  );
}

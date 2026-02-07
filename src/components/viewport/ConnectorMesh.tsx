/**
 * ConnectorMesh
 *
 * Визуализация коннектора в узле.
 * Supports unified connector types: rigid, arc, hinge, ball.
 *
 * Структура порта (от ядра наружу):
 * 1. Фаска (chamfer) - переход от ядра к порту
 * 2. Упор (shoulder) - только для труб, стенка трубы упирается сюда
 * 3. Тело порта - посадочное место для стержня
 */

import { useMemo } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import {
  generateConnectorGeometry,
  createCoreGeometry,
  getPortQuaternion,
  type PortGeometry,
} from '../../services';
import type { Node, Connector } from '../../types';

// ============================================
// Main Component
// ============================================

interface ConnectorMeshProps {
  node: Node;
  connector?: Connector;
}

/**
 * Main connector mesh component.
 * Renders different geometries based on connector type:
 * - rigid: Core + ports (existing behavior)
 * - arc: Handled by ArcEdgeMesh (separate component)
 * - hinge: Fork + barrel + pin (multi-part)
 * - ball: Ball + socket (multi-part)
 */
export function ConnectorMesh({ node, connector }: ConnectorMeshProps) {
  const selection = useUIStore((s) => s.selection);
  const setSelection = useUIStore((s) => s.setSelection);
  const highlightedNodeIds = useUIStore((s) => s.highlightedNodeIds);

  const edges = useProjectStore((s) => s.edges);
  const nodes = useProjectStore((s) => s.nodes);
  const profiles = useProjectStore((s) => s.profiles);
  const connectorConfig = useProjectStore((s) => s.connectorConfig);

  const isSelected =
    (selection?.type === 'node' && selection.id === node.id) ||
    (selection?.type === 'connector' && connector && selection.id === connector.id);
  const isHighlighted = highlightedNodeIds.includes(node.id);

  // Рёбра подключённые к этому узлу
  const connectedEdges = useMemo(() => {
    return Object.values(edges).filter(
      (e) => e.fromNode === node.id || e.toNode === node.id
    );
  }, [edges, node.id]);

  // Генерируем геометрию коннектора
  // Dependencies use primitive values to avoid re-computation when object references change
  const geometry = useMemo(() => {
    return generateConnectorGeometry({
      node,
      connectedEdges,
      nodes,
      profiles,
      coreConfig: connectorConfig.coreConfig,
      globalTolerance: connectorConfig.tolerance,
      globalWallThickness: connectorConfig.wallThickness > 0 ? connectorConfig.wallThickness : undefined,
      globalInsertionDepth: connectorConfig.insertionDepth > 0 ? connectorConfig.insertionDepth : undefined,
      globalGripLength: connectorConfig.gripLength > 0 ? connectorConfig.gripLength : undefined,
    });
  }, [
    // Node primitives
    node.id,
    node.position[0],
    node.position[1],
    node.position[2],
    // Already memoized
    connectedEdges,
    // Object references (needed for edge endpoint lookups and profile data)
    nodes,
    profiles,
    // ConnectorConfig primitives
    connectorConfig.coreConfig.type,
    connectorConfig.coreConfig.size,
    connectorConfig.tolerance,
    connectorConfig.wallThickness,
    connectorConfig.insertionDepth,
    connectorConfig.gripLength,
  ]);

  // Геометрия ядра
  const coreGeometry = useMemo(() => {
    return createCoreGeometry(geometry);
  }, [geometry]);

  // Цвет
  const color = useMemo(() => {
    if (isSelected) return '#3b82f6';      // Синий при выделении
    if (isHighlighted) return '#22c55e';   // Зелёный при подсветке
    return '#6366f1';                       // Индиго по умолчанию
  }, [isSelected, isHighlighted]);

  // Клик - выделение узла
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    setSelection({ type: 'node', id: node.id });
  };

  // Не рендерим если нет рёбер
  if (connectedEdges.length === 0) {
    return null;
  }

  const coreRadius = geometry.coreSize / 2;

  return (
    <group position={node.position} onClick={handleClick}>
      {/* Ядро */}
      <mesh geometry={coreGeometry}>
        <meshPhysicalMaterial
          color={color}
          roughness={0.3}
          metalness={0.1}
          transparent
          opacity={0.7}
          depthWrite={false}
        />
      </mesh>

      {/* Wireframe ядра */}
      <lineSegments>
        <edgesGeometry args={[coreGeometry]} />
        <lineBasicMaterial color={color} transparent opacity={0.6} />
      </lineSegments>

      {/* Порты */}
      {geometry.ports.map((port) => (
        <PortMesh
          key={port.id}
          port={port}
          coreRadius={coreRadius}
          coreType={geometry.coreType}
          color={color}
          isSelected={isSelected ?? false}
        />
      ))}

      {/* Индикатор выделения */}
      {isSelected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -coreRadius - 2, 0]}>
          <ringGeometry args={[coreRadius + 3, coreRadius + 5, 32]} />
          <meshBasicMaterial color="#22c55e" transparent opacity={0.5} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
}

// ============================================
// Port Component
// ============================================

interface PortMeshProps {
  port: PortGeometry;
  coreRadius: number;
  coreType: 'sphere' | 'cube' | 'polygon';
  color: string;
  isSelected: boolean;
}

/**
 * Структура порта (от ядра наружу):
 *
 *   ЯДРО ─┬─ Фаска ─┬─ [Упор] ─┬─ Тело порта
 *         │         │          │
 *    coreRadius  chamfer   shoulder   port body
 *                height     (tubes)
 */
function PortMesh({ port, coreRadius, coreType, color, isSelected }: PortMeshProps) {
  // Ориентация
  const quaternion = useMemo(() => {
    return getPortQuaternion(port.direction);
  }, [port.direction]);

  // Цвет порта
  const portColor = useMemo(() => {
    if (isSelected) return '#60a5fa';
    if (port.portType === 'peg') return '#818cf8';
    return color;
  }, [isSelected, port.portType, color]);

  // Параметры геометрии
  const outerRadius = port.outerDiameter / 2;
  const innerRadius = port.innerDiameter / 2;
  const chamferBaseRadius = port.chamferBaseSize / 2;
  const chamferTopRadius = port.chamferTopSize / 2;  // Для труб = shoulderDiameter/2
  const isSquare = port.profileShape === 'square';
  const rotation = isSquare ? Math.PI / 4 : 0;

  // Расчёт позиций элементов порта

  // 1. Offset фаски от центра ядра
  // Для сферы: основание фаски лежит на поверхности сферы
  // Для куба: основание фаски на грани
  const chamferBaseOffset = useMemo(() => {
    if (coreType === 'sphere') {
      const r = chamferBaseRadius;
      const R = coreRadius;
      if (r < R) {
        return Math.sqrt(R * R - r * r);
      }
      return R * 0.7;
    }
    return coreRadius;
  }, [coreType, coreRadius, chamferBaseRadius]);

  // 2. Позиция центра фаски
  const chamferCenter = chamferBaseOffset + port.chamferHeight / 2;

  // 3. Позиция упора (плоское кольцо на вершине фаски)
  const shoulderPosition = chamferBaseOffset + port.chamferHeight;

  // 4. Позиция тела порта (штырь начинается от вершины фаски)
  const portBodyStart = chamferBaseOffset + port.chamferHeight;
  const portBodyCenter = portBodyStart + port.length / 2;

  // Создание позиций
  const chamferPos = useMemo(() => {
    return new THREE.Vector3(
      port.direction[0] * chamferCenter,
      port.direction[1] * chamferCenter,
      port.direction[2] * chamferCenter
    );
  }, [port.direction, chamferCenter]);

  const shoulderPos = useMemo(() => {
    return new THREE.Vector3(
      port.direction[0] * shoulderPosition,
      port.direction[1] * shoulderPosition,
      port.direction[2] * shoulderPosition
    );
  }, [port.direction, shoulderPosition]);

  const portPos = useMemo(() => {
    return new THREE.Vector3(
      port.direction[0] * portBodyCenter,
      port.direction[1] * portBodyCenter,
      port.direction[2] * portBodyCenter
    );
  }, [port.direction, portBodyCenter]);

  return (
    <group>
      {/* 1. Фаска (конус от ядра к упору/порту) */}
      <group position={chamferPos} quaternion={quaternion}>
        <mesh rotation={[0, rotation, 0]}>
          <cylinderGeometry args={[
            chamferTopRadius,      // top (узкий конец - к упору/порту)
            chamferBaseRadius,     // bottom (широкий конец - к ядру)
            port.chamferHeight,
            port.sides
          ]} />
          <meshPhysicalMaterial
            color={portColor}
            roughness={0.3}
            metalness={0.1}
            transparent
            opacity={0.6}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <lineSegments rotation={[0, rotation, 0]}>
          <edgesGeometry args={[new THREE.CylinderGeometry(
            chamferTopRadius, chamferBaseRadius, port.chamferHeight, port.sides
          )]} />
          <lineBasicMaterial color={portColor} transparent opacity={0.4} />
        </lineSegments>
      </group>

      {/* 2. Упор для стенки трубы (плоское кольцо на вершине фаски) */}
      {port.shoulderHeight > 0 && (
        <group position={shoulderPos} quaternion={quaternion}>
          {/* Плоское кольцо: внутренний радиус = штырь, внешний = труба */}
          <mesh rotation={[-Math.PI / 2, rotation, 0]}>
            <ringGeometry args={[
              outerRadius,              // inner radius (штырь)
              port.shoulderDiameter / 2, // outer radius (труба)
              port.sides,
              1
            ]} />
            <meshPhysicalMaterial
              color={portColor}
              roughness={0.3}
              metalness={0.1}
              transparent
              opacity={0.8}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}

      {/* 3. Тело порта (посадочное место для стержня) */}
      <group position={portPos} quaternion={quaternion}>
        {/* Внешняя часть */}
        <mesh rotation={[0, rotation, 0]}>
          <cylinderGeometry args={[outerRadius, outerRadius, port.length, port.sides]} />
          <meshPhysicalMaterial
            color={portColor}
            roughness={0.3}
            metalness={0.1}
            transparent
            opacity={0.6}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Отверстие (для sleeve) */}
        {innerRadius > 0 && (
          <mesh rotation={[0, rotation, 0]}>
            <cylinderGeometry args={[innerRadius, innerRadius, port.length + 1, port.sides]} />
            <meshStandardMaterial color="#1a1a2e" roughness={0.8} />
          </mesh>
        )}

        {/* Wireframe */}
        <lineSegments rotation={[0, rotation, 0]}>
          <edgesGeometry args={[new THREE.CylinderGeometry(outerRadius, outerRadius, port.length, port.sides)]} />
          <lineBasicMaterial color={portColor} transparent opacity={0.5} />
        </lineSegments>
      </group>
    </group>
  );
}

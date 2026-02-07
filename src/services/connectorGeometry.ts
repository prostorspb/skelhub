/**
 * Connector Geometry Service
 *
 * Расчёт геометрии коннектора для превью.
 * Основано на docs/CONNECTOR_GEOMETRY.md
 *
 * Структура коннектора:
 * - Ядро (Core) - центральная часть
 * - Порты (Ports) - отростки для стержней
 *
 * Каждый порт состоит из:
 * - Основание (прилегает к ядру)
 * - Тело порта (цилиндр/призма)
 */

import * as THREE from 'three';
import type { Node, Edge, RodProfile, CoreConfig, Vector3 } from '../types';

// ============================================
// Types
// ============================================

export interface ConnectorGeometryParams {
  node: Node;
  connectedEdges: Edge[];
  nodes: Record<string, Node>;
  profiles: Record<string, RodProfile>;
  coreConfig: CoreConfig;
  globalTolerance: number;
  globalWallThickness?: number;
  globalInsertionDepth?: number;
  globalGripLength?: number;
  portLengthByEdge?: Record<string, number>; // Per-edge port length overrides
}

export interface PortGeometry {
  id: string;
  edgeId: string;
  direction: Vector3;

  // Тип порта
  portType: 'sleeve' | 'peg';
  profileShape: 'round' | 'square' | 'polygon';
  sides: number;  // Количество сторон (4 для square, 6 для hex, 16+ для round)

  // Размеры (мм)
  outerDiameter: number;  // Внешний размер порта
  innerDiameter: number;  // Внутренний размер (отверстие для sleeve, 0 для peg)
  length: number;         // Длина порта (посадочное место для стержня)

  // Фаска (переход от ядра к порту/упору)
  chamferHeight: number;  // Высота фаски
  chamferBaseSize: number; // Размер основания фаски (у ядра, широкая часть)
  chamferTopSize: number;  // Размер верха фаски (узкая часть, к порту или упору)

  // Для труб: упор для стенки (shoulder)
  shoulderHeight: number; // Высота упора (0 если не нужен)
  shoulderDiameter: number; // Внешний диаметр упора

  // Для отладки
  profileId: string;
  profileName: string;
}

export interface ConnectorGeometry {
  coreType: 'sphere' | 'cube' | 'polygon';
  coreSize: number;
  coreSides?: number;
  ports: PortGeometry[];
}

// ============================================
// Constants
// ============================================

const MIN_CORE_SIZE = 8;           // Минимальный размер ядра (мм)
const MIN_WALL_THICKNESS = 1.5;    // Минимальная толщина стенки (мм)
const DEFAULT_TOLERANCE = 0.2;     // Зазор по умолчанию (мм)
const DEFAULT_PORT_LENGTH = 15;    // Длина порта по умолчанию (мм)
const WALL_RATIO = 0.25;           // Толщина стенки = 1/4 диаметра
const CHAMFER_RATIO = 1.3;         // Основание фаски = 1.3× размер порта
const CHAMFER_HEIGHT = 3;          // Высота фаски (мм)
const SHOULDER_HEIGHT = 2;         // Высота упора для труб (мм)

// ============================================
// Main Function
// ============================================

/**
 * Генерирует геометрию коннектора для узла.
 */
export function generateConnectorGeometry(
  params: ConnectorGeometryParams
): ConnectorGeometry {
  const {
    node,
    connectedEdges,
    nodes,
    profiles,
    coreConfig,
    globalTolerance = DEFAULT_TOLERANCE,
    globalWallThickness,
    globalInsertionDepth,
    globalGripLength,
    portLengthByEdge,
  } = params;

  // 1. Генерируем порты
  const ports: PortGeometry[] = [];

  for (let i = 0; i < connectedEdges.length; i++) {
    const edge = connectedEdges[i];
    // Use per-edge port length if available, otherwise fall back to global
    const edgePortLength = portLengthByEdge?.[edge.id];
    const portLength = edgePortLength ?? globalInsertionDepth ?? globalGripLength;

    const port = createPort(
      `port_${i}`,
      node,
      edge,
      nodes,
      profiles,
      globalTolerance,
      globalWallThickness,
      portLength
    );
    if (port) {
      ports.push(port);
    }
  }

  // 2. Определяем тип ядра
  const hasSquare = ports.some(p => p.profileShape === 'square');
  const hasPolygon = ports.some(p => p.profileShape === 'polygon');

  let coreType: 'sphere' | 'cube' | 'polygon' = coreConfig.type === 'sphere' ? 'sphere' :
    coreConfig.type === 'cube' ? 'cube' : 'sphere';

  // Автовыбор типа ядра если sphere (по умолчанию)
  if (coreConfig.type === 'sphere' || coreConfig.type === 'bionic' || coreConfig.type === 'hull') {
    if (hasSquare) {
      coreType = 'cube';
    } else if (hasPolygon) {
      coreType = 'polygon';
    }
  }

  // 3. Рассчитываем размер ядра
  const coreSize = calculateCoreSize(ports, coreConfig);

  return {
    coreType,
    coreSize,
    coreSides: coreConfig.sides ?? 6,
    ports,
  };
}

// ============================================
// Port Creation
// ============================================

/**
 * Создаёт геометрию одного порта.
 */
function createPort(
  id: string,
  node: Node,
  edge: Edge,
  nodes: Record<string, Node>,
  profiles: Record<string, RodProfile>,
  tolerance: number,
  wallThicknessOverride?: number,
  portLengthOverride?: number
): PortGeometry | null {
  // Находим другой узел
  const otherId = edge.fromNode === node.id ? edge.toNode : edge.fromNode;
  const otherNode = nodes[otherId];
  if (!otherNode) {
    return null;
  }

  // Направление порта
  const direction = normalize(subtract(otherNode.position, node.position));
  if (!direction) return null;

  // Профиль стержня (с fallback на первый доступный профиль)
  let profile = profiles[edge.profileId];
  if (!profile) {
    // Try to find any available profile as fallback
    const availableProfiles = Object.values(profiles);
    if (availableProfiles.length > 0) {
      profile = availableProfiles[0];
      console.warn(`[Port] Profile "${edge.profileId}" not found, using fallback: ${profile.id}`);
    } else {
      console.warn(`[Port] No profiles available, cannot create port`);
      return null;
    }
  }

  // Определяем тип порта
  const isTube = profile.form === 'tube' && profile.wall_thickness && profile.wall_thickness > 0;
  const portType: 'sleeve' | 'peg' = isTube ? 'peg' : 'sleeve';

  // Форма профиля
  const profileShape = profile.shape || 'round';
  const sides = profileShape === 'square' ? 4 :
                profileShape === 'polygon' ? (profile.sides || 6) : 16;

  // Размеры
  const rodSize = profile.outer_diameter;
  const tubeWallThickness = profile.wall_thickness ?? 0;
  let outerDiameter: number;
  let innerDiameter: number;
  let shoulderHeight = 0;
  let shoulderDiameter = 0;

  if (portType === 'sleeve') {
    // Гильза обхватывает стержень снаружи
    const wallThickness = wallThicknessOverride ?? Math.max(rodSize * WALL_RATIO, MIN_WALL_THICKNESS);
    innerDiameter = rodSize + tolerance * 2;
    outerDiameter = innerDiameter + wallThickness * 2;
  } else {
    // Штырь вставляется внутрь трубы
    const tubeInner = rodSize - tubeWallThickness * 2;
    outerDiameter = Math.max(tubeInner - tolerance * 2, 2);
    innerDiameter = 0;

    // Упор для стенки трубы (shoulder)
    // Внешний диаметр упора = внешний диаметр трубы + зазор
    shoulderHeight = SHOULDER_HEIGHT;
    shoulderDiameter = rodSize + tolerance * 2;
  }

  // Длина порта (посадочное место)
  const length = portLengthOverride ?? Math.max(rodSize * 1.5, DEFAULT_PORT_LENGTH);

  // Фаска
  // Для труб: фаска переходит от ядра к упору (shoulder)
  // Для сплошных: фаска переходит от ядра к порту (sleeve)
  const chamferHeight = CHAMFER_HEIGHT;
  const chamferTopSize = portType === 'peg' ? shoulderDiameter : outerDiameter;
  const chamferBaseSize = chamferTopSize * CHAMFER_RATIO;

  return {
    id,
    edgeId: edge.id,
    direction,
    portType,
    profileShape,
    sides,
    outerDiameter,
    innerDiameter,
    length,
    chamferHeight,
    chamferBaseSize,
    chamferTopSize,
    shoulderHeight,
    shoulderDiameter,
    profileId: profile.id,
    profileName: profile.name,
  };
}

// ============================================
// Core Size Calculation
// ============================================

/**
 * Рассчитывает размер ядра.
 *
 * Ядро должно быть достаточно большим чтобы:
 * 1. Все основания фасок помещались на поверхности
 * 2. Порты не пересекались друг с другом
 */
function calculateCoreSize(ports: PortGeometry[], coreConfig: CoreConfig): number {
  if (ports.length === 0) {
    return MIN_CORE_SIZE;
  }

  // Находим максимальный размер основания фаски (chamfer base)
  const maxChamferBase = Math.max(...ports.map(p => p.chamferBaseSize));

  // Для квадратных портов учитываем диагональ
  const hasSquare = ports.some(p => p.profileShape === 'square');
  const effectiveMaxSize = hasSquare ? maxChamferBase * Math.SQRT2 : maxChamferBase;

  // Минимальный размер = 1.2× максимального основания фаски
  let minSize = effectiveMaxSize * 1.2;

  // Для множества портов увеличиваем
  if (ports.length >= 3) {
    // Порты должны помещаться по периметру
    const circumferenceNeeded = ports.length * maxChamferBase * 1.3;
    const diameterForPorts = circumferenceNeeded / Math.PI;
    minSize = Math.max(minSize, diameterForPorts);
  }

  if (ports.length >= 4) {
    // Для 4+ портов используем sqrt(N) масштабирование
    const multiPortSize = maxChamferBase * Math.sqrt(ports.length) * 1.1;
    minSize = Math.max(minSize, multiPortSize);
  }

  // Учитываем ручную настройку
  if (coreConfig.size > 0) {
    // Ручной размер, но не меньше минимального
    return Math.max(coreConfig.size, minSize, MIN_CORE_SIZE);
  }

  return Math.max(minSize, MIN_CORE_SIZE);
}

// ============================================
// Three.js Geometry Builders
// ============================================

/**
 * Создаёт Three.js геометрию ядра.
 */
export function createCoreGeometry(config: ConnectorGeometry): THREE.BufferGeometry {
  const { coreType, coreSize, coreSides } = config;
  const radius = coreSize / 2;

  switch (coreType) {
    case 'cube':
      return new THREE.BoxGeometry(coreSize, coreSize, coreSize);

    case 'polygon':
      return new THREE.CylinderGeometry(radius, radius, coreSize * 0.8, coreSides ?? 6);

    case 'sphere':
    default:
      return new THREE.SphereGeometry(radius, 24, 24);
  }
}

/**
 * Создаёт Three.js геометрию порта (внешний цилиндр).
 */
export function createPortGeometry(port: PortGeometry): THREE.BufferGeometry {
  const radius = port.outerDiameter / 2;
  return new THREE.CylinderGeometry(radius, radius, port.length, port.sides);
}

/**
 * Создаёт Three.js геометрию отверстия порта (для sleeve).
 */
export function createPortHoleGeometry(port: PortGeometry): THREE.BufferGeometry | null {
  if (port.innerDiameter <= 0) return null;
  const radius = port.innerDiameter / 2;
  return new THREE.CylinderGeometry(radius, radius, port.length + 2, port.sides);
}

/**
 * Рассчитывает quaternion для ориентации порта вдоль направления.
 */
export function getPortQuaternion(direction: Vector3): THREE.Quaternion {
  const dir = new THREE.Vector3(direction[0], direction[1], direction[2]);
  const up = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion();
  quat.setFromUnitVectors(up, dir);
  return quat;
}

/**
 * Рассчитывает позицию центра порта.
 */
export function getPortPosition(direction: Vector3, coreRadius: number, portLength: number): THREE.Vector3 {
  // Порт начинается от поверхности ядра
  const offset = coreRadius + portLength / 2;
  return new THREE.Vector3(
    direction[0] * offset,
    direction[1] * offset,
    direction[2] * offset
  );
}

// ============================================
// Vector Utilities
// ============================================

function subtract(a: Vector3, b: Vector3): Vector3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function normalize(v: Vector3): Vector3 | null {
  const len = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  if (len < 0.001) return null;
  return [v[0] / len, v[1] / len, v[2] / len];
}

// ============================================
// Exports for Profile Defaults (legacy compatibility)
// ============================================

export interface ResolvedPortDefaults {
  type: 'sleeve' | 'peg';
  wallThickness: number;
  insertionDepth: number;
  gripLength: number;
  clearance: number;
  chamferEntry: number;
}

/**
 * Получает дефолтные параметры порта из профиля.
 */
export function getPortDefaultsFromProfile(profile: RodProfile): ResolvedPortDefaults {
  const diameter = profile.outer_diameter;
  const isTube = profile.form === 'tube' && profile.wall_thickness && profile.wall_thickness > 0;

  const autoWallThickness = Math.max(diameter * WALL_RATIO, MIN_WALL_THICKNESS);
  const autoInsertionDepth = Math.max(diameter * 1.5, DEFAULT_PORT_LENGTH);

  if (profile.portDefaults) {
    return profile.portDefaults;
  }

  return {
    type: isTube ? 'peg' : 'sleeve',
    wallThickness: autoWallThickness,
    insertionDepth: autoInsertionDepth,
    gripLength: autoInsertionDepth,
    clearance: DEFAULT_TOLERANCE,
    chamferEntry: 1,
  };
}

// Legacy export
export const CHAMFER_BASE_RATIO = 1.0; // Упрощено - без chamfer расширения

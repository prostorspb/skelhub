# NodePrint Connector System Reference

Полная справочная документация по системе коннекторов NodePrint.
Используется для создания AI-агента генерации коннекторов на каркасах.

---

## Оглавление

1. [Архитектура](#архитектура)
2. [Типы коннекторов](#типы-коннекторов)
3. [Типы данных](#типы-данных)
4. [CSG-сервисы](#csg-сервисы)
5. [Экспорт](#экспорт)
6. [Тестирование](#тестирование)
7. [Примеры использования](#примеры-использования)

---

## Архитектура

### Unified Connector Architecture

Система использует **дискриминированные объединения** (discriminated unions) для представления всех типов коннекторов через единый интерфейс:

```typescript
type ConnectorType = 'rigid' | 'arc' | 'hinge' | 'ball';

interface Connector {
  id: string;
  type: ConnectorType;
  nodeIds: string[];
  ports: Port[];
  geometry: ConnectorGeometry;
  style: ConnectorStyle;
}

type ConnectorGeometry =
  | RigidConnectorGeometry   // kind: 'rigid'
  | ArcConnectorGeometry     // kind: 'arc'
  | HingeConnectorGeometry   // kind: 'hinge'
  | BallJointGeometry;       // kind: 'ball'
```

### Дискриминация по полю `kind`

Каждая геометрия имеет поле `kind` для type narrowing:

```typescript
function processGeometry(geometry: ConnectorGeometry) {
  switch (geometry.kind) {
    case 'rigid':  // → RigidConnectorGeometry
    case 'arc':    // → ArcConnectorGeometry
    case 'hinge':  // → HingeConnectorGeometry
    case 'ball':   // → BallJointGeometry
  }
}
```

### Файловая структура

```
src/
├── types/
│   └── index.ts           # Все типы коннекторов
├── services/
│   ├── connectorCSG.ts    # CSG для rigid-коннекторов
│   ├── hingeCSG.ts        # CSG для шарниров
│   ├── ballJointCSG.ts    # CSG для шаровых шарниров
│   ├── arcGeometry.ts     # Геометрия дуг
│   ├── unifiedConnectorService.ts  # Фасад для всех типов
│   └── jointExportService.ts       # Экспорт многочастных соединений
└── components/viewport/
    └── ConnectorMesh.tsx  # React-компонент визуализации
```

---

## Типы коннекторов

### 1. Rigid Connector (Жёсткий)

**Назначение:** Стандартное соединение нескольких стержней в узле.

**Подтипы:**
- **Single** — один узел (nodeIds.length === 1)
- **SuperConnector** — несколько близких узлов объединены (nodeIds.length > 1)

#### Параметры геометрии

```typescript
interface RigidConnectorGeometry {
  kind: 'rigid';
  core: CoreConfig;
  clusterMode?: ClusterMode;    // 'auto' | 'manual' | 'none'
  internalEdges?: string[];     // Рёбра внутри кластера (не печатаются)
}

interface CoreConfig {
  type: 'sphere' | 'cube' | 'polygon' | 'hull' | 'bionic';
  size: number;                 // Диаметр ядра в мм
  sides?: number;               // Для polygon
  hullPadding?: number;         // Отступ hull от узлов (мм)
  hullSmoothing?: number;       // Сглаживание hull (0-1)
  bionicParams?: BionicParams;  // Параметры органической формы
}
```

#### Типичные значения

| Параметр | Типичное значение | Диапазон |
|----------|------------------|----------|
| core.type | 'sphere' | - |
| core.size | 15 | 10-40 мм |
| clusterThreshold | 5 | 3-10 мм |

#### Порты (соединения со стержнями)

```typescript
interface Port {
  id: string;
  direction: Vector3;           // Направление порта
  portType: PortType;
  transition: TransitionConfig;
  connectedEdgeId?: string;
}

// Типы портов для стержней
type RodPort = ExternalSleeve | InternalPeg | PassThrough;

interface ExternalSleeve extends RodPortBase {
  type: 'external_sleeve';      // Стержень входит внутрь
}

interface InternalPeg extends RodPortBase {
  type: 'internal_peg';         // Штырь входит в трубку
}

interface PassThrough extends RodPortBase {
  type: 'pass_through';         // Сквозное отверстие
  boreLength: number;
  canSlide: boolean;
}
```

#### Параметры порта

```typescript
interface RodPortBase {
  kind: 'rod';
  rodProfileId: string;
  connectedEdgeId: string;
  insertionDepth: number;   // Глубина вставки (мм)
  gripLength: number;       // Длина зажима (мм)
  neckLength: number;       // Длина шейки (мм)
  clearance: number;        // Зазор (мм)
  chamferEntry: number;     // Фаска на входе (мм)
}
```

---

### 2. Arc Connector (Дуговой)

**Назначение:** Скруглённое соединение двух рёбер (fillet, bezier).

```typescript
interface ArcConnectorGeometry {
  kind: 'arc';
  curveType: 'fillet' | 'bezier' | 'spline';
  radius: number;               // Радиус скругления (мм)
  controlPoints?: Vector3[];    // Для bezier/spline
  tubeProfile: TubeProfile;
  startCap: CapConfig;
  endCap: CapConfig;
  originalNodeId?: string;      // ID удалённого угла
  adjacentEdgeIds?: [string, string];
}

interface TubeProfile {
  shape: 'round' | 'square';
  outerDiameter: number;        // = max диаметр смежных рёбер
  wallThickness?: number;
}

interface CapConfig {
  type: 'integrated' | 'separate' | 'none';
  insertionDepth: number;       // Глубина интеграции (мм)
  chamfer: number;              // Фаска (мм)
}
```

#### Типичные значения Arc

| Параметр | Типичное значение | Диапазон |
|----------|------------------|----------|
| radius | 20 | 10-100 мм |
| tubeProfile.outerDiameter | 8 | по профилю стержня |
| startCap.insertionDepth | 10 | 5-20 мм |
| startCap.chamfer | 1 | 0.5-2 мм |

---

### 3. Hinge Connector (Шарнир)

**Назначение:** Вращательное соединение с 1 DOF (degree of freedom).

**Подтипы:**
- **Pin** — вилка + бочка + ось
- **Barrel** — чередующиеся сегменты на общей оси
- **Living** — цельная деталь с тонкой гибкой секцией (TPU)

```typescript
interface HingeConnectorGeometry {
  kind: 'hinge';
  hingeType: 'pin' | 'barrel' | 'living';
  axis: Vector3;                // Ось вращения

  // Pin hinge
  pinDiameter: number;          // Диаметр оси (мм)
  pinLength?: number;           // Длина оси (мм)
  pinClearance: number;         // Зазор (мм)

  // Barrel hinge
  barrelDiameter?: number;      // Внешний диаметр сегмента
  barrelSegments?: number;      // Количество сегментов

  // Living hinge
  livingThickness?: number;     // Толщина гибкой секции (мм)
  livingWidth?: number;         // Ширина шарнира (мм)

  // Motion limits
  minAngle: number;             // Минимальный угол (градусы)
  maxAngle: number;             // Максимальный угол (градусы)

  // Parts
  malePart: HingePartConfig;
  femalePart: HingePartConfig;
}

interface HingePartConfig {
  nodeId: string;
  portIntegration: 'sleeve' | 'peg' | 'direct';
  wallThickness: number;        // Толщина стенки (мм)
}
```

#### Типичные значения Hinge

| Параметр | Pin | Barrel | Living |
|----------|-----|--------|--------|
| pinDiameter | 4 | 4 | 0 |
| pinLength | 20 | - | - |
| pinClearance | 0.3 | 0.3 | 0 |
| barrelDiameter | - | 10 | - |
| barrelSegments | - | 3-5 | - |
| livingThickness | - | - | 0.4 |
| livingWidth | - | - | 20 |
| wallThickness | 2 | (barrel-pin)/2 | 3 |

#### Экспортируемые части

| Тип шарнира | Файлы |
|-------------|-------|
| pin | male.stl, female.stl, pin.stl |
| barrel | male.stl, female.stl, pin.stl, segments[] |
| living | single.stl (materialHint: 'TPU') |

---

### 4. Ball Joint (Шаровой шарнир)

**Назначение:** Вращательное соединение с 3 DOF.

**Подтипы:**
- **Enclosed** — сокет покрывает 70-85% шара (надёжно, ограниченный угол)
- **Open** — сокет покрывает 50-65% шара (легко собрать, широкий угол)
- **Snap** — сокет с прорезями для защёлкивающейся сборки

```typescript
interface BallJointGeometry {
  kind: 'ball';
  ballType: 'enclosed' | 'open' | 'snap';

  // Ball
  ballDiameter: number;         // Диаметр шара (мм)
  ballClearance: number;        // Зазор (мм)

  // Socket
  socketCoverage: number;       // Покрытие шара (0.5-0.85)
  socketWallThickness: number;  // Толщина стенки сокета (мм)
  socketSlitWidth?: number;     // Ширина прорезей для snap (мм)

  // Motion
  coneAngle: number;            // Угол конуса свободы (градусы)
  extendedDOF?: ExtendedDOF;    // Расширенная подвижность по оси

  // Parts
  ballPart: BallPartConfig;
  socketPart: SocketPartConfig;
}

interface BallPartConfig {
  nodeId: string;
  stemLength: number;           // Длина ножки (мм)
  stemDiameter: number;         // Диаметр ножки (мм)
  portType: 'sleeve' | 'peg';
}

interface SocketPartConfig {
  nodeId: string;
  mountType: 'flush' | 'offset';
  offsetDistance?: number;      // Смещение (мм)
  portType: 'sleeve' | 'peg';
}
```

#### Типичные значения Ball Joint

| Параметр | Enclosed | Open | Snap |
|----------|----------|------|------|
| ballDiameter | 12-16 | 12-16 | 12-16 |
| ballClearance | 0.4-0.5 | 0.3-0.4 | 0.4 |
| socketCoverage | 0.70-0.85 | 0.50-0.65 | 0.60-0.70 |
| socketWallThickness | 2-3 | 2 | 2 |
| socketSlitWidth | - | - | 1.5 |
| coneAngle | 15-30 | 45-90 | 30-60 |

#### Формулы расчёта

```typescript
// Максимальный угол конуса для заданного покрытия
function calculateMaxConeAngle(coverage: number): number {
  const openingAngle = 2 * Math.acos(2 * coverage - 1);
  return (openingAngle / 2) * (180 / Math.PI);
}

// Необходимое покрытие для заданного угла
function calculateCoverageForAngle(coneAngleDeg: number): number {
  const coneAngleRad = (coneAngleDeg / 180) * Math.PI;
  return (Math.cos(coneAngleRad) + 1) / 2;
}
```

| Покрытие | Макс. угол конуса |
|----------|-------------------|
| 0.50 | 90° |
| 0.55 | ~78° |
| 0.65 | ~54° |
| 0.70 | ~44° |
| 0.80 | ~28° |
| 0.85 | ~20° |

#### Экспортируемые части

| Файл | Описание |
|------|----------|
| ball_{n}_ball.stl | Шар с ножкой |
| ball_{n}_socket.stl | Сокет |

---

## Типы данных

### Type Guards (Защитники типов)

```typescript
// Файл: src/types/index.ts

function isRigidConnector(c: Connector): c is Connector & { geometry: RigidConnectorGeometry }
function isArcConnector(c: Connector): c is Connector & { geometry: ArcConnectorGeometry }
function isHingeConnector(c: Connector): c is Connector & { geometry: HingeConnectorGeometry }
function isBallJointConnector(c: Connector): c is Connector & { geometry: BallJointGeometry }
function isSuperConnector(c: Connector): boolean  // nodeIds.length > 1
```

### Factory Functions (Фабричные функции)

```typescript
// Создание геометрии rigid-коннектора
function createRigidConnectorGeometry(
  core: CoreConfig,
  options?: { clusterMode?: ClusterMode; internalEdges?: string[] }
): RigidConnectorGeometry;

// Создание геометрии arc-коннектора
function createArcConnectorGeometry(
  curveType: ArcCurveType,
  radius: number,
  printDiameter: number,
  options?: {
    controlPoints?: Vector3[];
    originalNodeId?: string;
    adjacentEdgeIds?: [string, string];
    insertionDepth?: number;
    chamfer?: number;
  }
): ArcConnectorGeometry;

// Создание геометрии шарнира
function createHingeConnectorGeometry(
  hingeType: 'pin' | 'barrel' | 'living',
  axis: Vector3,
  malePart: HingePartConfig,
  femalePart: HingePartConfig,
  options?: {
    pinDiameter?: number;
    pinClearance?: number;
    minAngle?: number;
    maxAngle?: number;
  }
): HingeConnectorGeometry;

// Создание геометрии шарового шарнира
function createBallJointGeometry(
  ballType: 'enclosed' | 'open' | 'snap',
  ballPart: BallPartConfig,
  socketPart: SocketPartConfig,
  options?: {
    ballDiameter?: number;
    ballClearance?: number;
    socketCoverage?: number;
    socketWallThickness?: number;
    coneAngle?: number;
  }
): BallJointGeometry;
```

### Примеры создания коннекторов

```typescript
// Rigid connector
const rigidGeometry = createRigidConnectorGeometry({
  type: 'sphere',
  size: 15,
});

const rigidConnector: Connector = {
  id: 'c1',
  type: 'rigid',
  nodeIds: ['n1'],
  ports: [],
  geometry: rigidGeometry,
  style: 'simple',
};

// Hinge connector
const hingeGeometry = createHingeConnectorGeometry(
  'pin',
  [0, 0, 1],
  { nodeId: 'n1', portIntegration: 'sleeve', wallThickness: 2 },
  { nodeId: 'n2', portIntegration: 'sleeve', wallThickness: 2 },
  { pinDiameter: 4, pinClearance: 0.3, minAngle: -90, maxAngle: 90 }
);

const hingeConnector: Connector = {
  id: 'c2',
  type: 'hinge',
  nodeIds: ['n1', 'n2'],
  ports: [],
  geometry: hingeGeometry,
  style: 'simple',
};

// Ball joint connector
const ballGeometry = createBallJointGeometry(
  'snap',
  { nodeId: 'n1', stemLength: 10, stemDiameter: 6, portType: 'sleeve' },
  { nodeId: 'n2', mountType: 'flush', portType: 'sleeve' },
  { ballDiameter: 12, socketCoverage: 0.65 }
);

const ballConnector: Connector = {
  id: 'c3',
  type: 'ball',
  nodeIds: ['n1', 'n2'],
  ports: [],
  geometry: ballGeometry,
  style: 'simple',
};
```

---

## CSG-сервисы

### Библиотека CSG

Используется `three-bvh-csg` — быстрая библиотека CSG на основе BVH:

```typescript
import { Brush, Evaluator, ADDITION, SUBTRACTION } from 'three-bvh-csg';

const evaluator = new Evaluator();

// Объединение
result = evaluator.evaluate(brush1, brush2, ADDITION);

// Вычитание
result = evaluator.evaluate(brush1, brush2, SUBTRACTION);
```

### connectorCSG.ts

**Назначение:** CSG-генерация rigid-коннекторов.

```typescript
function buildConnectorMesh(params: BuildConnectorParams): THREE.BufferGeometry;
```

**Алгоритм:**
1. Создать ядро (sphere/cube/polygon/hull)
2. Для каждого порта:
   - Создать фаску (конус от ядра к порту)
   - Создать плечо для peg (кольцо для стенки трубки)
   - Создать тело порта (цилиндр)
   - UNION с ядром
3. Для каждого sleeve-порта:
   - Создать отверстие (цилиндр)
   - SUBTRACT из результата
4. Вернуть BufferGeometry

### hingeCSG.ts

**Назначение:** CSG-генерация шарнирных соединений.

```typescript
// Pin hinge — вилка + бочка + ось
function buildPinHinge(config: PinHingeConfig): HingeGeometryResult;

// Barrel hinge — чередующиеся сегменты
function buildBarrelHinge(config: BarrelHingeConfig): HingeGeometryResult;

// Living hinge — цельная деталь с тонкой секцией
function buildLivingHinge(config: LivingHingeConfig): HingeGeometryResult;

// Универсальная функция из HingeConnectorGeometry
function buildHingeFromConfig(config: HingeConnectorGeometry): HingeGeometryResult;

interface HingeGeometryResult {
  malePart: THREE.BufferGeometry;
  femalePart: THREE.BufferGeometry;
  pin?: THREE.BufferGeometry;
  segments?: THREE.BufferGeometry[];  // Для barrel
  materialHint?: string;              // 'TPU' для living
}
```

**Структура Pin Hinge:**

```
   ┌───┐                 ┌───┐
   │   ├──[  ]──[  ]─────┤   │
   └───┘    ↑      ↑     └───┘
        fork plates  barrel
```

**Структура Barrel Hinge:**

```
   ┌─┐ ┌─┐ ┌─┐
   │A│ │B│ │A│  ← Alternating segments
   └─┘ └─┘ └─┘
     ╲   │   ╱
      ═══●═══   ← Shared axis/pin
```

**Структура Living Hinge:**

```
   ┌────────────────────┐
   │▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│
   │░░░░░░░░░░░░░░░░░░░░│ ← Thin section (flexible)
   │▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│
   └────────────────────┘
```

### ballJointCSG.ts

**Назначение:** CSG-генерация шаровых шарниров.

```typescript
// Шар с ножкой
function buildBallPart(config: BallPartConfig): THREE.BufferGeometry;

// Сокет (полая сфера)
function buildSocketPart(config: SocketPartConfig): THREE.BufferGeometry;

// Snap-сокет с прорезями
function buildSnapSocket(config: SocketPartConfig): THREE.BufferGeometry;

// Полный шаровой шарнир
function buildBallJoint(config: BallJointGeometry): BallJointGeometryResult;

interface BallJointGeometryResult {
  ballPart: THREE.BufferGeometry;
  socketPart: THREE.BufferGeometry;
}
```

**Структура Ball Part:**

```
         ●────────┼── Rod port
        / \       │
       (   )      │  Ball
        \ /       │
         │        │  Neck
         │        │  Stem
         ■────────┴── Base
```

**Структура Socket Part:**

```
    ┌─────────────┐
    │  ╭───────╮  │
    │ (         ) │  Outer shell
    │  ╰───────╯  │
    └──────●──────┘
           ↑
      Opening for ball
```

**Структура Snap Socket:**

```
   ┌───────────────┐
   │   ╱───────╲   │ ← Slits for flexibility
   │  (    ●    )  │
   │   ╲───────╱   │
   └───────────────┘
```

### unifiedConnectorService.ts

**Назначение:** Фасад для генерации геометрии всех типов коннекторов.

```typescript
interface GenerationContext {
  nodes: Record<string, Node>;
  edges: Record<string, Edge>;
  profiles: Record<string, RodProfile>;
  globalTolerance: number;
  globalWallThickness?: number;
  globalInsertionDepth?: number;
  globalGripLength?: number;
}

interface GeneratedConnector {
  geometry?: THREE.BufferGeometry;     // Для single-part
  parts?: GeneratedPart[];             // Для multi-part
  warnings: string[];
}

interface GeneratedPart {
  name: string;
  role: 'male' | 'female' | 'pin' | 'ball' | 'socket' | 'single';
  geometry: THREE.BufferGeometry;
  materialHint?: string;               // 'TPU' для living hinge
}

function generateConnectorGeometry(
  connector: Connector,
  context: GenerationContext
): GeneratedConnector;
```

---

## Экспорт

### jointExportService.ts

**Назначение:** Экспорт многочастных соединений (hinge, ball).

```typescript
interface JointExportResult {
  connectorId: string;
  type: 'hinge' | 'ball';
  parts: JointPartExport[];
  recommendations: string[];
}

interface JointPartExport {
  name: string;
  role: 'male' | 'female' | 'pin' | 'ball' | 'socket';
  blob: Blob;                          // STL данные
  filename: string;
  materialHint?: string;
}

// Экспорт отдельного шарнира
function exportHingeConnector(connector: Connector, index: number): JointExportResult;

// Экспорт отдельного шарового шарнира
function exportBallJointConnector(connector: Connector, index: number): JointExportResult;

// Экспорт любого joint-коннектора
function exportJointConnector(connector: Connector, index: number): JointExportResult | null;

// Экспорт всех joint-коннекторов в ZIP
async function exportAllJoints(
  connectors: Record<string, Connector>,
  onProgress?: (current: number, total: number, message: string) => void
): Promise<Blob>;
```

### Структура ZIP-архива

```
joints_export.zip
├── hinges/
│   ├── hinge_1_male.stl
│   ├── hinge_1_female.stl
│   └── hinge_1_pin.stl
├── ball_joints/
│   ├── ball_1_ball.stl
│   └── ball_1_socket.stl
└── README.txt
```

### BOM для соединений

```typescript
interface JointBOMEntry {
  jointId: string;
  jointType: 'hinge' | 'ball';
  parts: JointPartBOM[];
  hardware?: HardwareItem[];
}

interface JointPartBOM {
  name: string;
  stlFile: string;
  volumeCm3: number;
  estimatedPrintTimeMin: number;
  materialHint?: string;
}

interface HardwareItem {
  item: string;
  specification?: string;           // "4mm × 24mm"
  quantity: number;
}

function generateJointBOM(connectors: Record<string, Connector>): JointBOMEntry[];
```

### Рекомендации по печати

**Hinge - Pin:**
- Print male and female parts with opening facing up
- Pin can be printed horizontally
- Use metal pin for heavy-duty applications

**Hinge - Barrel:**
- Print all segments with axis holes facing same direction
- Consider metal axis rod for better durability

**Hinge - Living:**
- Print in TPU or flexible filament
- Orient thin hinge section perpendicular to print direction
- Limited cycle life - avoid repeated bending

**Ball Joint:**
- Ball: Print with stem down for best surface quality (0.1mm layer)
- Socket enclosed: May require support material inside cavity
- Socket open: Can be printed without supports, opening facing up
- Socket snap: May need to flex slits after printing to break bridging

**Общие параметры печати:**
- Layer height: 0.15-0.2mm
- Infill: 30-50%
- Walls: 3-4 perimeters
- Ball parts: Consider 100% infill for strength

---

## Тестирование

### Структура тестов

```
tests/
├── types/
│   └── connector-types.test.ts    # Type guards и factories
├── geometry/
│   ├── ball-joint.test.ts         # Ball joint CSG
│   ├── hinge.test.ts              # Hinge CSG
│   └── snapshot.test.ts           # Snapshot сравнения
├── mesh-quality/
│   ├── manifold.test.ts           # Manifold проверки
│   └── volume.test.ts             # Объём и площадь
├── assembly/
│   └── collision.test.ts          # Коллизии и зазоры
└── utils/
    ├── index.ts                   # Экспорты
    ├── mesh-validator.ts          # Валидатор мешей
    ├── collision-detector.ts      # Детектор коллизий
    ├── geometry-snapshot.ts       # Snapshot утилиты
    └── types.ts                   # Типы для тестов
```

### Утилиты тестирования

#### MeshValidator

```typescript
class MeshValidator {
  // Проверка manifold (каждое ребро принадлежит ровно 2 треугольникам)
  checkManifold(geometry: BufferGeometry): ManifoldResult;

  // Проверка watertight (нет открытых рёбер)
  checkWatertight(geometry: BufferGeometry): WatertightResult;

  // Расчёт объёма и площади поверхности
  calculateVolume(geometry: BufferGeometry): VolumeResult;

  // Bounding box
  getBoundingBox(geometry: BufferGeometry): BoundingBoxResult;
}

interface ManifoldResult {
  isManifold: boolean;
  nonManifoldEdges: Edge[];
}

interface WatertightResult {
  isWatertight: boolean;
  openEdges: Edge[];
  holeCount: number;
}

interface VolumeResult {
  isValid: boolean;
  volume: number;           // мм³
  surfaceArea: number;      // мм²
}
```

#### CollisionDetector

```typescript
class CollisionDetector {
  // Обнаружение коллизии между мешами
  detectCollision(mesh1: Mesh, mesh2: Mesh): CollisionResult;

  // Простая проверка пересечения
  intersects(mesh1: Mesh, mesh2: Mesh): boolean;

  // Измерение зазора между мешами
  measureClearance(inner: Mesh, outer: Mesh, rayCount: number): ClearanceResult;

  // Измерение зазора между параллельными поверхностями
  measureGap(mesh1: Mesh, mesh2: Mesh, rayCount: number): number;

  // Тест вращения ball joint (нет коллизий при повороте)
  testBallJointRotation(
    ball: Mesh,
    socket: Mesh,
    axis: Vector3,
    angle: number
  ): boolean;

  // Поиск максимального угла поворота до коллизии
  findMaxRotationAngle(
    pivot: Mesh,
    stop: Mesh,
    axis: Vector3,
    stepDeg: number,
    maxIterations: number
  ): number;
}
```

#### GeometrySnapshot

```typescript
interface GeometrySnapshot {
  vertexCount: number;
  triangleCount: number;
  boundingBox: {
    min: [number, number, number];
    max: [number, number, number];
    size: [number, number, number];
  };
  volume: number;
  surfaceArea: number;
  vertexHash: string;
  indexHash: string | null;
  timestamp: string;
}

// Создание snapshot
function createSnapshot(geometry: BufferGeometry): GeometrySnapshot;

// Сравнение snapshots
function compareSnapshots(
  current: GeometrySnapshot,
  expected: GeometrySnapshot,
  options?: { tolerance?: number; strictHash?: boolean }
): SnapshotComparison;

// Assertion для snapshot
function assertSnapshotMatch(
  geometry: BufferGeometry,
  expected: GeometrySnapshot,
  options?: { tolerance?: number; strictHash?: boolean }
): void;

// Проверка границ геометрии
function assertGeometryBounds(
  geometry: BufferGeometry,
  expected: {
    minVertices?: number;
    maxVertices?: number;
    minVolume?: number;
    maxVolume?: number;
    minSize?: [number, number, number];
    maxSize?: [number, number, number];
  }
): void;

// Измерение диаметра (для цилиндрических форм)
function measureDiameter(
  geometry: BufferGeometry,
  axis: 'x' | 'y' | 'z'
): number;

// Измерение длины вдоль оси
function measureLength(
  geometry: BufferGeometry,
  axis: 'x' | 'y' | 'z'
): number;

// Измерение внутреннего диаметра (отверстия)
function measureInnerDiameter(
  geometry: BufferGeometry,
  axis?: Vector3,
  samples?: number
): number | null;
```

### Тесты Ball Joint

```typescript
describe('Ball Part Generation', () => {
  // buildBallPart генерирует валидную геометрию
  it('generates valid geometry');

  // Диаметр шара соответствует конфигурации
  it('ball has correct diameter');

  // Больший диаметр создаёт большую геометрию
  it('larger ball diameter creates larger geometry');

  // Длинная ножка увеличивает общую высоту
  it('longer stem increases overall height');
});

describe('Socket Part Generation', () => {
  // buildSocketPart генерирует валидную геометрию
  it('generates valid geometry');

  // Сокет больше шара (включает толщину стенки)
  it('socket is larger than ball');

  // Большее покрытие создаёт более закрытый сокет
  it('higher coverage creates more enclosed socket');

  // buildSnapSocket создаёт геометрию с прорезями
  it('generates valid geometry with slits');
});

describe('Angle Calculations', () => {
  // coverage 0.5 даёт угол 90°
  it('hemisphere (0.5 coverage) allows 90 degree cone angle');

  // Большее покрытие ограничивает угол
  it('higher coverage limits cone angle');

  // calculateCoverageForAngle — обратная функция
  it('inverse of calculateMaxConeAngle');
});

describe('Assembly Validation', () => {
  // Snap-fit всегда можно собрать
  it('snap-fit always returns true');

  // Open socket можно собрать
  it('open socket can be assembled');
});

describe('Print Recommendations', () => {
  // Возвращает массив рекомендаций
  it('returns array of recommendations');

  // Включает рекомендации для ball part
  it('includes ball-specific recommendations');

  // Предупреждает о малом зазоре
  it('warns about tight clearance');
});
```

### Тесты Hinge

```typescript
describe('Pin Hinge Generation', () => {
  // Генерирует все три части (male, female, pin)
  it('generates all three parts');

  // Male part имеет валидную геометрию
  it('male part has valid geometry');

  // Female part имеет валидную геометрию
  it('female part has valid geometry');

  // Pin имеет корректные размеры
  it('pin has correct dimensions');

  // Больший диаметр пина создаёт большую геометрию
  it('larger pin diameter creates larger geometry');
});

describe('Barrel Hinge Generation', () => {
  // Генерирует male, female и pin
  it('generates male, female, and pin parts');

  // Генерирует корректное количество сегментов
  it('generates correct number of segments');

  // Сегмент имеет корректный внешний диаметр
  it('segment has correct outer diameter');

  // Больше сегментов — длиннее сборка
  it('more segments create longer assembly');
});

describe('Living Hinge Generation', () => {
  // Генерирует единую деталь
  it('generates single piece');

  // Имеет подсказку материала TPU
  it('has TPU material hint');

  // Имеет корректные общие размеры
  it('has correct overall dimensions');

  // Прорези увеличивают сложность геометрии
  it('slits increase geometry complexity');
});

describe('buildHingeFromConfig', () => {
  // Строит pin hinge из конфигурации
  it('builds pin hinge from connector geometry');

  // Строит barrel hinge из конфигурации
  it('builds barrel hinge from connector geometry');

  // Строит living hinge из конфигурации
  it('builds living hinge from connector geometry');

  // Бросает ошибку для неизвестного типа
  it('throws for unknown hinge type');
});
```

### Тесты Type Guards

```typescript
describe('Connector Type Guards', () => {
  // isRigidConnector возвращает true для rigid
  it('returns true for rigid connector');

  // isRigidConnector возвращает false для других типов
  it('returns false for non-rigid connectors');

  // isArcConnector возвращает true для arc
  it('returns true for arc connector');

  // isHingeConnector возвращает true для hinge
  it('returns true for hinge connector');

  // isBallJointConnector возвращает true для ball
  it('returns true for ball joint connector');

  // isSuperConnector возвращает true для multi-node rigid
  it('returns true for multi-node rigid connector');
});

describe('Discriminated Union Exhaustiveness', () => {
  // Switch по geometry.kind обрабатывает все случаи
  it('handles all geometry kinds');
});
```

### Тесты качества меша

```typescript
describe('MeshValidator: Manifold', () => {
  // Сфера manifold
  it('sphere is manifold');

  // Куб manifold
  it('box is manifold');

  // Цилиндр manifold
  it('cylinder is manifold');

  // Обнаруживает non-manifold рёбра
  it('detects non-manifold edges in broken geometry');
});

describe('MeshValidator: Watertight', () => {
  // Сфера watertight
  it('sphere is watertight');

  // Плоскость не watertight (открытые рёбра)
  it('plane is not watertight');

  // Кольцо не watertight (дыра)
  it('ring is not watertight');
});

describe('MeshValidator: Volume', () => {
  // Корректный объём сферы
  it('calculates sphere volume correctly');

  // Корректный объём куба
  it('calculates box volume correctly');

  // Корректный объём цилиндра
  it('calculates cylinder volume correctly');

  // Корректная площадь поверхности
  it('calculates surface area');
});
```

### Запуск тестов

```bash
# Все тесты
pnpm test:run

# Тесты с watch
pnpm test

# Конкретный файл
pnpm test:run tests/geometry/ball-joint.test.ts

# С покрытием
pnpm test:coverage
```

---

## Примеры использования

### Создание проекта с шарнирным соединением

```typescript
import { createHingeConnectorGeometry } from './types';
import { buildHingeFromConfig } from './services/hingeCSG';

// 1. Создать геометрию
const hingeGeometry = createHingeConnectorGeometry(
  'pin',
  [0, 0, 1],                   // Ось вращения Z
  { nodeId: 'n1', portIntegration: 'sleeve', wallThickness: 2 },
  { nodeId: 'n2', portIntegration: 'sleeve', wallThickness: 2 },
  {
    pinDiameter: 4,
    pinClearance: 0.3,
    minAngle: -90,
    maxAngle: 90,
  }
);

// 2. Создать коннектор
const hingeConnector: Connector = {
  id: nanoid(),
  type: 'hinge',
  nodeIds: ['n1', 'n2'],
  ports: [],
  geometry: hingeGeometry,
  style: 'simple',
};

// 3. Генерировать геометрию для печати
const result = buildHingeFromConfig(hingeGeometry);

// result.malePart   — BufferGeometry для male.stl
// result.femalePart — BufferGeometry для female.stl
// result.pin        — BufferGeometry для pin.stl
```

### Создание проекта с шаровым шарниром

```typescript
import { createBallJointGeometry } from './types';
import { buildBallJoint } from './services/ballJointCSG';

// 1. Определить параметры
const ballGeometry = createBallJointGeometry(
  'snap',                       // Тип с защёлкой
  {
    nodeId: 'n1',
    stemLength: 10,
    stemDiameter: 6,
    portType: 'sleeve',
  },
  {
    nodeId: 'n2',
    mountType: 'flush',
    portType: 'sleeve',
  },
  {
    ballDiameter: 12,
    ballClearance: 0.4,
    socketCoverage: 0.65,        // 65% покрытия
    socketWallThickness: 2,
    coneAngle: 45,
  }
);

// 2. Создать коннектор
const ballConnector: Connector = {
  id: nanoid(),
  type: 'ball',
  nodeIds: ['n1', 'n2'],
  ports: [],
  geometry: ballGeometry,
  style: 'simple',
};

// 3. Генерировать геометрию
const result = buildBallJoint(ballGeometry);

// result.ballPart   — BufferGeometry для ball.stl
// result.socketPart — BufferGeometry для socket.stl
```

### Экспорт всех joint-коннекторов

```typescript
import { exportAllJoints } from './services/jointExportService';

const connectors = projectStore.getState().connectors;

const zipBlob = await exportAllJoints(connectors, (current, total, message) => {
  console.log(`${current}/${total}: ${message}`);
});

// Скачать ZIP
const link = document.createElement('a');
link.href = URL.createObjectURL(zipBlob);
link.download = 'joints_export.zip';
link.click();
```

### Валидация геометрии

```typescript
import { MeshValidator } from './tests/utils';

const validator = new MeshValidator();

// Проверить manifold
const manifoldResult = validator.checkManifold(geometry);
if (!manifoldResult.isManifold) {
  console.error('Non-manifold edges:', manifoldResult.nonManifoldEdges);
}

// Проверить watertight
const watertightResult = validator.checkWatertight(geometry);
if (!watertightResult.isWatertight) {
  console.error('Open edges:', watertightResult.openEdges);
}

// Рассчитать объём
const volumeResult = validator.calculateVolume(geometry);
console.log(`Volume: ${volumeResult.volume / 1000} cm³`);
console.log(`Surface area: ${volumeResult.surfaceArea} mm²`);
```

---

## Краткая справка

### Выбор типа коннектора

| Требование | Тип коннектора |
|------------|----------------|
| Жёсткое соединение стержней | `rigid` |
| Скруглённый угол | `arc` (fillet) |
| Вращение вокруг оси | `hinge` (pin/barrel) |
| Гибкое соединение (TPU) | `hinge` (living) |
| Вращение в любом направлении | `ball` |

### Выбор типа шарнира

| Требование | Тип шарнира |
|------------|-------------|
| Разборное соединение | pin |
| Много точек вращения | barrel |
| Цельная деталь | living (TPU) |

### Выбор типа ball joint

| Требование | Тип ball joint |
|------------|----------------|
| Надёжная фиксация | enclosed |
| Широкий угол поворота | open |
| Простая сборка | snap |

### Типичные параметры по применению

| Применение | ballDiameter | socketCoverage | coneAngle |
|------------|--------------|----------------|-----------|
| Фигурка (плечо) | 8-10 | 0.55-0.60 | 60-90° |
| Фигурка (бедро) | 10-12 | 0.60-0.65 | 45-60° |
| Механизм | 12-16 | 0.65-0.75 | 30-45° |
| Лампа | 16-20 | 0.70-0.80 | 20-30° |

---

## Changelog

- **v2.0** — Unified Connector Architecture (discriminated unions)
- **v1.x** — Отдельные типы для каждого коннектора

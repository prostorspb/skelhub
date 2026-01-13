# REQ-002: Генерация коннекторов по узлам

**Статус:** `resolved`
**Реализовано:** 2026-01-12
**Файлы:** `services/geometry/src/connectors/` (generator.rs, params.rs, mesh.rs, mod.rs)
**Приоритет:** `blocking`
**Дата создания:** 2026-01-12
**Последнее обновление:** 2026-01-12

---

## 1. Контекст (Зачем это NodePrint)

NodePrint автоматически генерирует 3D-printable коннекторы для каждого узла каркаса. Пользователь **не моделирует коннекторы вручную** — система создаёт их автоматически на основе:
- Позиции узла
- Входящих стержней (направления, диаметры)
- Параметров соединения (sleeve/peg, insertion depth)

**User story:**
> Как пользователь, я рисую каркас (узлы + рёбра),
> выбираю материалы для стержней,
> и система автоматически генерирует printable коннекторы.

---

## 2. Текущее состояние

**Workaround в nodeprint1:**
- Генерируем OpenSCAD код локально (`exportService.ts`)
- Коннектор = сфера/куб (core) + цилиндры (ports) + holes
- Код ~400 строк, сложный в поддержке

**Проблемы workaround:**
- Нет настоящего B-Rep, только CSG через SCAD
- Сложно добавлять новые типы портов
- Нет валидации геометрии
- Биотические формы практически невозможны

---

## 3. Требуемое поведение

Генерация B-Rep геометрии коннектора по описанию узла.

**Input:**
```typescript
interface GenerateConnectorRequest {
  node_id: string;                    // ID узла в snapshot
  snapshot_id: string;                // Текущий snapshot

  // Core configuration
  core_config: CoreConfig;

  // Ports (автоматически из рёбер или явно)
  ports?: Port[];                     // Если не указано — вычислить из рёбер

  // Global settings
  tolerance: number;                  // Зазор для печати (0.1-0.5mm)
}

interface CoreConfig {
  type: 'sphere' | 'cube' | 'polygon' | 'hull' | 'bionic';
  size: number;                       // Характерный размер (5-100mm)
  sides?: number;                     // Для polygon: 4-12
  bionic_params?: BionicParams;       // Для bionic
}

interface Port {
  direction: [number, number, number]; // Normalized vector
  port_type: RodPortConfig | ExternalPortConfig;
  transition: TransitionConfig;
}

interface RodPortConfig {
  kind: 'rod';
  type: 'external_sleeve' | 'internal_peg' | 'pass_through';
  rod_profile_id: string;             // Ссылка на профиль стержня
  insertion_depth: number;            // 10-50mm
  grip_length: number;                // Обычно = insertion_depth
  neck_length: number;                // 0-100mm
  clearance: number;                  // 0.1-0.5mm
  chamfer_entry: number;              // 0-3mm
}

interface ExternalPortConfig {
  kind: 'external';
  type: 'wall_mount' | 'foot_pad' | 'threaded_bolt' | 'threaded_nut';
  mount_diameter: number;
  thread_spec?: string;               // M3, M4, M5...
}

interface TransitionConfig {
  type: 'sharp' | 'chamfer' | 'fillet' | 'bionic_blend';
  radius?: number;                    // Для fillet/chamfer
}
```

**Output:**
```typescript
interface GenerateConnectorResponse {
  connector_id: string;               // ID созданного коннектора
  geometry_id: string;                // ID геометрии в Geometry Service
  warnings: Warning[];                // Предупреждения (thin walls, etc.)

  // Computed data
  bounding_box: BoundingBox;
  estimated_volume: number;           // см³
  estimated_print_time: number;       // минуты (грубая оценка)
}
```

**Поведение:**
- При нормальном выполнении: создаёт Connector entity, возвращает ID
- При невалидных углах (< 15° между портами): ошибка `PORTS_TOO_CLOSE`
- При слишком тонких стенках: warning `THIN_WALL` с указанием где
- При пересечении портов: ошибка `PORTS_INTERSECT`

---

## 4. Предлагаемое API

```protobuf
// connector_service.proto

message GenerateConnectorRequest {
  string snapshot_id = 1;
  string node_id = 2;
  CoreConfig core_config = 3;
  repeated Port ports = 4;            // Empty = auto-compute from edges
  double tolerance = 5;               // Default 0.2mm
}

message CoreConfig {
  CoreType type = 1;
  double size = 2;
  uint32 sides = 3;                   // For polygon
  BionicParams bionic_params = 4;     // For bionic
}

enum CoreType {
  CORE_TYPE_UNSPECIFIED = 0;
  CORE_TYPE_SPHERE = 1;
  CORE_TYPE_CUBE = 2;
  CORE_TYPE_POLYGON = 3;
  CORE_TYPE_HULL = 4;
  CORE_TYPE_BIONIC = 5;
}

message Port {
  Vec3 direction = 1;
  oneof port_config {
    RodPortConfig rod = 2;
    ExternalPortConfig external = 3;
  }
  TransitionConfig transition = 4;
}

message RodPortConfig {
  RodPortType type = 1;
  string rod_profile_id = 2;
  double insertion_depth = 3;
  double grip_length = 4;
  double neck_length = 5;
  double clearance = 6;
  double chamfer_entry = 7;
}

enum RodPortType {
  ROD_PORT_TYPE_UNSPECIFIED = 0;
  ROD_PORT_TYPE_EXTERNAL_SLEEVE = 1;
  ROD_PORT_TYPE_INTERNAL_PEG = 2;
  ROD_PORT_TYPE_PASS_THROUGH = 3;
}

message GenerateConnectorResponse {
  string connector_id = 1;
  string geometry_id = 2;
  repeated Warning warnings = 3;
  BoundingBox bounding_box = 4;
  double estimated_volume_cm3 = 5;
}

service ConnectorService {
  rpc GenerateConnector(GenerateConnectorRequest) returns (GenerateConnectorResponse);
  rpc GenerateAllConnectors(GenerateAllRequest) returns (stream GenerateConnectorResponse);
}
```

---

## 5. Примеры использования

**Пример 1: Простой коннектор (auto ports)**
```typescript
// NodePrint: генерация коннектора для выбранного узла
const result = await engine.generateConnector({
  snapshot_id: currentSnapshot.id,
  node_id: selectedNode.id,
  core_config: {
    type: 'sphere',
    size: 12
  },
  tolerance: 0.2
  // ports не указаны — вычислить автоматически из рёбер
});

console.log(`Created connector ${result.connector_id}`);
console.log(`Volume: ${result.estimated_volume_cm3} cm³`);
```

**Пример 2: Коннектор с ножкой (foot_pad)**
```typescript
// Коннектор с внешним портом для опоры на пол
const result = await engine.generateConnector({
  snapshot_id: currentSnapshot.id,
  node_id: floorNode.id,
  core_config: { type: 'sphere', size: 15 },
  ports: [
    // Автоматические порты для рёбер + явный foot_pad
    {
      direction: [0, -1, 0],  // Вниз
      external: {
        type: 'foot_pad',
        mount_diameter: 20
      },
      transition: { type: 'fillet', radius: 3 }
    }
  ],
  tolerance: 0.2
});
```

**Пример 3: Batch генерация всех коннекторов**
```typescript
// Генерация всех коннекторов проекта
const allNodes = Object.values(project.nodes);
const connectorConfig = { type: 'sphere', size: 12 };

for await (const result of engine.generateAllConnectors({
  snapshot_id: currentSnapshot.id,
  node_ids: allNodes.map(n => n.id),
  core_config: connectorConfig,
  tolerance: 0.2
})) {
  if (result.warnings.length > 0) {
    console.warn(`Node ${result.connector_id}: ${result.warnings}`);
  }
}
```

---

## 6. Constraints и Edge Cases

- [x] Минимальный угол между портами: 15° (иначе пересечение)
- [x] Максимальное количество портов: 12 (практический предел)
- [x] Минимальный core_size: 5mm
- [x] Минимальная толщина стенок: 0.5mm (FDM printability)
- [ ] Что если node не имеет рёбер: ошибка `NO_EDGES`
- [ ] Что если все рёбра коллинеарны: предложить pass_through
- [ ] Super-connector: если узлы ближе threshold — объединить

---

## 7. Зависимости

- **Требует:**
  - Geometry Service (B-Rep operations)
  - Rod Profiles (REQ-004)
- **Блокирует в NodePrint:**
  - Автоматическая генерация коннекторов
  - Preview коннекторов в 3D
  - Экспорт для печати (вместе с REQ-001)

---

## 8. Acceptance Criteria

- [ ] API endpoint доступен
- [ ] Генерирует валидный B-Rep (watertight mesh)
- [ ] Поддерживает все типы core (sphere, cube, polygon)
- [ ] Поддерживает sleeve и peg ports
- [ ] Возвращает warnings для проблемных случаев
- [ ] Время генерации одного коннектора < 500ms
- [ ] Документация с примерами

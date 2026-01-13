# Connector System Specification

> **Status:** Draft v1.0
> **Author:** SKELCAD Team
> **Date:** 2025-01-10
> **Based on:** nodeprint1 analysis + new requirements

## 1. Overview

Коннектор — это узловой элемент каркасной конструкции, соединяющий стержни (rods) между собой и с внешними элементами. В SKELCAD коннекторы являются **первоклассными сущностями** с собственными ID, параметрами и историей изменений.

### 1.1 Ключевые отличия от nodeprint1

| Аспект | nodeprint1 | SKELCAD |
|--------|-----------|---------|
| Модель данных | Коннектор = свойство Node | Connector = отдельная сущность |
| Порты | Неявные, вычисляемые | Явные Port-объекты с типами |
| Хранение | Только локально | Event-sourcing + PostgreSQL |
| Генерация | OpenSCAD strings | B-Rep через Geometry Service |
| Печать | SCAD export | STEP/STL/3MF + slicer profiles |

### 1.2 Философия

```
Коннектор = Ядро + Порты + Переходы
```

- **Ядро (Core):** центральная часть, объединяющая все порты
- **Порты (Ports):** точки присоединения стержней или внешних элементов
- **Переходы (Transitions):** фаски/скругления между ядром и портами

---

## 2. Анатомия коннектора

```
                    ┌─────────────────────────────────────┐
                    │            CONNECTOR                │
                    │                                     │
    Rod A ──────────┤ Port A ←── Core ──→ Port B         ├────────── Rod B
                    │              │                      │
                    │              ↓                      │
                    │           Port C (external)        │
                    │              │                      │
                    │         [Wall Mount]                │
                    └─────────────────────────────────────┘
```

### 2.1 Ядро (Core)

Центральная часть коннектора, к которой крепятся все порты.

**Параметры ядра:**
| Параметр | Тип | Диапазон | Описание |
|----------|-----|----------|----------|
| `core_type` | enum | sphere, cube, polygon, hull, bionic | Базовая форма |
| `core_size` | f64 | 5.0 - 100.0 mm | Характерный размер |
| `core_sides` | u32 | 4 - 12 | Для polygon: кол-во граней |
| `bionic_params` | BionicParams | - | Параметры органической формы |

**Типы ядра:**
- `sphere` — сферическое (по умолчанию для 2-4 портов)
- `cube` — кубическое (для ортогональных соединений)
- `polygon` — призматическое (hex, oct)
- `hull` — выпуклая оболочка портов (для суперконнекторов)
- `bionic` — органическая форма, обтекающая стержни

### 2.2 Порты (Ports)

Порт — точка присоединения с направлением, размером и типом.

**Классификация портов:**

```
Port
├── RodPort (для стержней)
│   ├── ExternalSleeve  — внешний обхват стержня (rod вставляется в порт)
│   ├── InternalPeg     — внутренний штырь (порт вставляется в трубу)
│   ├── ThreadedSocket  — резьбовое соединение
│   └── PassThrough     — проходное отверстие (стержень проходит насквозь)
│
└── ExternalPort (для внешних элементов)
    ├── WallMount       — крепление к поверхности (плоское основание)
    ├── SuctionCup      — присоска (с отверстием под вакуум)
    ├── FootPad         — ножка/опора (с антискольжением)
    ├── ThreadedBolt    — резьбовой болт (выступающий)
    ├── ThreadedNut     — резьбовая гайка (утопленная)
    └── CustomMount     — пользовательское крепление
```

### 2.3 Проходные коннекторы (Pass-Through)

Особый тип коннектора, где стержень проходит насквозь без разрезания.

**Применение:**
- Крепление панели к стержню (панель "надета" на стержень)
- Соосные стержни (не нужно резать — просто продеть)
- Промежуточные узлы на длинном стержне

```
       Panel attachment          Coaxial pass-through
       ───────────────           ───────────────────
            │
       ─────●─────               ══════●══════
            │                          │
         [panel]                   [other port]
```

**Параметры PassThrough порта:**
| Параметр | Описание |
|----------|----------|
| `bore_diameter` | Диаметр отверстия (= rod OD + clearance) |
| `bore_length` | Длина проходного канала |
| `clearance` | Зазор для свободного прохода |
| `can_slide` | Может ли скользить по стержню (true) или фиксирован |

**Правила:**
1. PassThrough порт занимает 2 направления (вход + выход)
2. Может комбинироваться с другими портами (external, rod)
3. При соосных стержнях — авто-предложение PassThrough вместо 2 отдельных портов

**Параметры RodPort:**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `direction` | Vec3 | Нормализованный вектор направления |
| `port_type` | enum | external_sleeve, internal_peg, threaded |
| `rod_profile` | ProfileRef | Ссылка на профиль стержня |
| `insertion_depth` | f64 | Глубина вставки стержня (10-50mm) |
| `grip_length` | f64 | Длина захвата (обычно = insertion_depth) |
| `neck_length` | f64 | Длина шейки от ядра до захвата (0-100mm) |
| `clearance` | f64 | Зазор для печати (0.1-0.5mm) |
| `chamfer_entry` | f64 | Фаска на входе для лёгкой вставки (0-3mm) |
| `chamfer_transition` | f64 | Фаска перехода ядро→порт (0-5mm) |

**Параметры ExternalPort:**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `direction` | Vec3 | Направление (обычно перпендикулярно поверхности) |
| `port_type` | enum | wall_mount, suction_cup, foot_pad, threaded_bolt, threaded_nut, custom |
| `mount_diameter` | f64 | Диаметр монтажной площадки |
| `thread_spec` | ThreadSpec? | M3, M4, M5... (для резьбовых) |
| `custom_geometry` | GeometryRef? | Для custom mount |

### 2.3 Переходы (Transitions)

Плавные переходы между элементами для прочности и эстетики.

**Типы переходов:**
- `chamfer` — фаска (линейный переход)
- `fillet` — скругление (радиусный переход)
- `bionic_blend` — органическое слияние

**Где применяются:**
1. **Core → Port neck** — переход от ядра к шейке порта
2. **Port neck → Grip** — переход от шейки к захвату
3. **Grip entry** — фаска на входе захвата для вставки стержня
4. **Port → Port (bionic)** — слияние соседних портов в органической форме

---

## 3. Типы коннекторов

### 3.1 По способу генерации

| Тип | Описание | Применение |
|-----|----------|------------|
| `simple` | Базовая геометрия без излишеств | Прототипирование |
| `primitive` | Геометрические примитивы (сфера, куб) | Стандартные узлы |
| `parametric` | Процедурная генерация по параметрам | Кастомизация |
| `bionic` | Органические формы, обтекающие стержни | Эстетика, эргономика |
| `ai_generated` | Генерация через AI | Сложные/уникальные формы |

### 3.2 По конструкции

| Тип | Описание |
|-----|----------|
| `monolithic` | Цельный коннектор (один элемент) |
| `modular` | Разборный из стандартных модулей |
| `snap_fit` | С защёлками (без клея/резьбы) |
| `threaded_assembly` | Сборка на резьбе |

### 3.3 Суперконнекторы

Когда узлы расположены близко друг к другу (< threshold), они автоматически объединяются в **суперконнектор**.

```
Условия объединения:
1. distance(node_a, node_b) < merge_threshold (по умолчанию 25mm)
2. Или: edge_length < min_rod_length (стержень был бы слишком коротким)

Реализация:
- Порты удлиняются через neck_length
- Ядро = hull всех позиций узлов
- Сохраняется как один Connector с multiple source nodes
```

---

## 4. Система шаблонов и умолчаний

### 4.1 Default Connector per Rod Type

Каждый тип стержня имеет **рекомендуемый шаблон коннектора по умолчанию:**

```yaml
rod_defaults:
  plastic_straw_6mm:
    connector_template: "straw_sleeve"
    core_type: sphere
    core_size_factor: 2.0  # core_size = rod_diameter * factor
    port_type: internal_peg  # пег вставляется в полую трубку
    insertion_depth: 15mm

  wooden_skewer_4mm:
    connector_template: "skewer_grip"
    core_type: sphere
    core_size_factor: 3.0
    port_type: external_sleeve  # стержень вставляется в захват
    insertion_depth: 10mm

  hex_pencil_7mm:
    connector_template: "pencil_hex"
    core_type: polygon
    core_sides: 6
    core_size_factor: 2.5
    port_type: external_sleeve
    insertion_depth: 20mm

  threaded_rod_M6:
    connector_template: "threaded_nut"
    core_type: cube
    port_type: threaded_socket
    thread_spec: M6
```

### 4.2 Connector Templates

Предустановленные шаблоны для типичных соединений:

| Template | Core | Ports | Use Case |
|----------|------|-------|----------|
| `t_joint` | sphere | 3 × 90° | T-образное соединение |
| `angle_90` | cube | 2 × 90° | Угловое соединение |
| `cross` | sphere | 4 × 90° planar | Крестовое соединение |
| `star` | sphere | 6+ radial | Многолучевой узел |
| `end_cap` | sphere | 1 + wall_mount | Торцевая заглушка с креплением |
| `foot` | sphere | 1 + foot_pad | Ножка |
| `tripod_base` | hull | 3 + foot_pad | Основание треноги |

### 4.3 Автоматический выбор шаблона

```python
def select_default_template(node: Node, edges: List[Edge]) -> ConnectorTemplate:
    port_count = len(edges)
    angles = compute_angles_between_edges(edges)

    if port_count == 2:
        if is_collinear(angles):
            return "inline_splice"  # прямой стык
        elif is_orthogonal(angles):
            return "angle_90"
        else:
            return "angle_custom"

    elif port_count == 3:
        if is_planar(edges) and has_90_degree(angles):
            return "t_joint"
        else:
            return "tripod"

    elif port_count == 4:
        if is_planar(edges) and all_90_degrees(angles):
            return "cross"
        else:
            return "tetrahedral"

    else:
        return "star"  # generic multi-port
```

---

## 5. Ограничения и правила

### 5.1 Минимальные размеры (для 3D печати)

| Параметр | Минимум | Причина |
|----------|---------|---------|
| Wall thickness | 0.5 mm | Прочность FDM печати |
| Core size | 5.0 mm | Минимальный размер детали |
| Port clearance | 0.1 mm | Зазор для сборки |
| Chamfer entry | 0.5 mm | Облегчение вставки |
| Neck length | 0.0 mm | Может быть нулевой |

### 5.2 Пропорциональные ограничения

```
Правило прочности: connector_strength ∝ rod_strength

core_size_min = rod_diameter * 1.5
core_size_recommended = rod_diameter * 2.0 - 3.0
grip_wall_thickness_min = rod_wall_thickness * 1.2

Для толстых стержней:
  if rod_diameter > 15mm:
    core_size_min = rod_diameter * 1.8
    grip_wall_thickness_min = 2.0mm
```

### 5.3 Геометрические ограничения

```
1. Минимальный угол между портами: 15°
   (иначе порты пересекаются)

2. Максимальное количество портов: 12
   (практический предел для стандартных коннекторов)

3. Neck length ограничение:
   neck_length < edge_length / 2 - insertion_depth
   (шейка не должна превышать половину стержня)

4. Super-connector ограничение:
   merged_nodes.count <= 4
   (иначе слишком сложная геометрия)
```

---

## 6. Биотические коннекторы

### 6.1 Концепция

Биотические (bionic) коннекторы имитируют органические формы — плавно обтекают стержни, создавая эстетичные и эргономичные соединения.

```
Вдохновение:
- Кости и суставы (оптимизированы эволюцией)
- Корни деревьев (распределение нагрузки)
- Морские раковины (прочность при минимуме материала)
```

### 6.2 Параметры биотической генерации

```typescript
interface BionicParams {
  // Базовая деформация
  influence_radius: f64;    // Радиус влияния порта на форму (10-50mm)
  blend_factor: f64;        // Степень слияния портов (0-1)

  // Текстура поверхности
  surface_noise: f64;       // Шум поверхности (0-1)
  noise_scale: f64;         // Масштаб шума
  noise_octaves: u32;       // Детализация шума (1-4)

  // Стиль формы
  shape_style: enum {
    organic,      // Плавные кривые, как кость
    crystalline,  // Угловатые, как кристалл
    voronoi,      // Ячеистая структура
    minimal,      // Минимальная поверхность (мыльный пузырь)
  };

  // Оптимизация
  material_distribution: enum {
    uniform,      // Равномерное распределение
    stress_based, // По линиям напряжений
    lightweight,  // Минимум материала
  };
}
```

### 6.3 Алгоритм генерации

```
1. Создать базовую форму (сфера/icosahedron с subdivisions)
2. Для каждой вершины:
   a. Вычислить влияние каждого порта (metaball-like falloff)
   b. Растянуть вершину в направлении портов
   c. Применить noise-деформацию по стилю
3. Вырезать отверстия/полости для портов
4. Применить сглаживание (Catmull-Clark или Loop)
5. Добавить переходные фаски
```

---

## 7. 3D Печать

### 7.1 Рекомендуемые материалы (филаменты)

| Материал | Прочность | Гибкость | Применение |
|----------|-----------|----------|------------|
| PLA | Средняя | Низкая | Прототипы, декор |
| PETG | Высокая | Средняя | Функциональные детали |
| ABS | Высокая | Средняя | Ударопрочные соединения |
| TPU | Низкая | Высокая | Амортизирующие элементы |
| Nylon | Очень высокая | Высокая | Нагруженные узлы |
| CF-PETG | Очень высокая | Низкая | Максимальная жёсткость |

### 7.2 Параметры печати

```yaml
print_profiles:
  standard:
    layer_height: 0.2mm
    infill: 20%
    walls: 3
    supports: auto

  strong:
    layer_height: 0.15mm
    infill: 40%
    walls: 4
    supports: tree

  quick:
    layer_height: 0.3mm
    infill: 15%
    walls: 2
    supports: minimal
```

### 7.3 Экспорт

**Форматы:**
- **STL** — универсальный для слайсеров
- **3MF** — с метаданными (материал, цвет)
- **STEP** — для дальнейшей обработки в CAD
- **OpenSCAD** — параметрический исходник

**BOM (Bill of Materials):**
```
Connector_001 | Nodes: [A, B, C] | Material: PETG | Est. weight: 5.2g
Connector_002 | Nodes: [D]       | Material: PETG | Est. weight: 3.1g
...
Total connectors: 15 | Total weight: 68g | Print time: ~4h
```

---

## 8. API Design (Proto)

### 8.1 Core Messages

```protobuf
message Connector {
  string id = 1;
  string project_id = 2;

  // Topology
  repeated string node_ids = 3;  // Source nodes (1 or more for super-connector)

  // Core
  CoreConfig core = 4;

  // Ports
  repeated Port ports = 5;

  // Metadata
  string template_id = 6;
  ConnectorStyle style = 7;

  // Generated geometry (cached)
  bytes geometry_brep = 10;
  string geometry_hash = 11;
}

message CoreConfig {
  CoreType type = 1;
  double size = 2;
  uint32 sides = 3;  // for polygon
  BionicParams bionic = 4;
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
  string id = 1;
  Vec3 direction = 2;

  oneof port_type {
    RodPort rod = 3;
    ExternalPort external = 4;
  }

  TransitionConfig transition = 5;
}

message RodPort {
  RodPortType type = 1;
  string rod_profile_id = 2;
  string connected_edge_id = 3;

  double insertion_depth = 4;
  double grip_length = 5;
  double neck_length = 6;
  double clearance = 7;
  double chamfer_entry = 8;
}

enum RodPortType {
  ROD_PORT_TYPE_UNSPECIFIED = 0;
  ROD_PORT_TYPE_EXTERNAL_SLEEVE = 1;
  ROD_PORT_TYPE_INTERNAL_PEG = 2;
  ROD_PORT_TYPE_THREADED = 3;
}

message ExternalPort {
  ExternalPortType type = 1;
  double mount_diameter = 2;
  ThreadSpec thread = 3;
  string custom_geometry_id = 4;
}

enum ExternalPortType {
  EXTERNAL_PORT_TYPE_UNSPECIFIED = 0;
  EXTERNAL_PORT_TYPE_WALL_MOUNT = 1;
  EXTERNAL_PORT_TYPE_SUCTION_CUP = 2;
  EXTERNAL_PORT_TYPE_FOOT_PAD = 3;
  EXTERNAL_PORT_TYPE_THREADED_BOLT = 4;
  EXTERNAL_PORT_TYPE_THREADED_NUT = 5;
  EXTERNAL_PORT_TYPE_CUSTOM = 6;
}

message TransitionConfig {
  TransitionType type = 1;
  double radius = 2;  // for fillet
  double length = 3;  // for chamfer
}

enum TransitionType {
  TRANSITION_TYPE_UNSPECIFIED = 0;
  TRANSITION_TYPE_SHARP = 1;
  TRANSITION_TYPE_CHAMFER = 2;
  TRANSITION_TYPE_FILLET = 3;
  TRANSITION_TYPE_BIONIC_BLEND = 4;
}
```

### 8.2 Service Methods

```protobuf
service ConnectorService {
  // CRUD
  rpc CreateConnector(CreateConnectorRequest) returns (Connector);
  rpc GetConnector(GetConnectorRequest) returns (Connector);
  rpc UpdateConnector(UpdateConnectorRequest) returns (Connector);
  rpc DeleteConnector(DeleteConnectorRequest) returns (Empty);

  // Generation
  rpc GenerateFromNodes(GenerateFromNodesRequest) returns (Connector);
  rpc ApplyTemplate(ApplyTemplateRequest) returns (Connector);
  rpc GenerateBionic(GenerateBionicRequest) returns (Connector);

  // Geometry
  rpc ComputeGeometry(ComputeGeometryRequest) returns (ComputeGeometryResponse);
  rpc ExportConnector(ExportConnectorRequest) returns (ExportConnectorResponse);

  // Batch
  rpc GenerateAllConnectors(GenerateAllRequest) returns (stream Connector);
  rpc ExportAllConnectors(ExportAllRequest) returns (ExportBundle);

  // Templates
  rpc ListTemplates(ListTemplatesRequest) returns (ListTemplatesResponse);
  rpc GetDefaultTemplate(GetDefaultTemplateRequest) returns (ConnectorTemplate);
}
```

---

## 9. UI/UX Requirements

### 9.1 Connector Editor Panel

```
┌─────────────────────────────────────┐
│ Connector: Node_A_B_C               │
├─────────────────────────────────────┤
│ Style: [Simple ▼] [Bionic] [AI]     │
│                                     │
│ Core                                │
│ ├─ Type: [Sphere ▼]                 │
│ ├─ Size: [====●====] 15mm          │
│ └─ [Advanced...]                    │
│                                     │
│ Ports (3)                           │
│ ├─ → Edge_A: Sleeve, 15mm insert    │
│ ├─ → Edge_B: Sleeve, 15mm insert    │
│ └─ → Edge_C: Peg, 12mm insert       │
│                                     │
│ Transitions                         │
│ ├─ Core→Port: [Fillet ▼] 2mm       │
│ └─ Entry chamfer: [====●==] 1mm    │
│                                     │
│ [Reset to Default] [Apply Template] │
└─────────────────────────────────────┘
```

### 9.2 3D Preview

- Интерактивный 3D просмотр коннектора
- Полупрозрачное отображение вставленных стержней
- Highlight текущего редактируемого порта
- Измерения on-hover

### 9.3 Batch Operations

- "Apply to all similar" — применить настройки ко всем коннекторам с таким же количеством портов
- "Reset all to defaults" — сбросить все коннекторы к умолчаниям
- "Generate all bionic" — перегенерировать все в биотическом стиле

---

## 10. Implementation Phases

### Phase 1: Core Infrastructure
- [ ] Proto definitions (connector.proto)
- [ ] Rust domain types (skel_connector crate)
- [ ] Basic geometry generation (sphere + cylinder ports)
- [ ] Database schema (connectors table)

### Phase 2: Template System
- [ ] Template definitions (YAML/JSON)
- [ ] Default template selection algorithm
- [ ] Template application logic
- [ ] UI for template selection

### Phase 3: Advanced Ports
- [ ] External port types (wall mount, foot, etc.)
- [ ] Threaded connections
- [ ] Port-specific parameters UI

### Phase 4: Bionic Generation
- [ ] Metaball-based influence
- [ ] Surface noise/deformation
- [ ] Stress-based optimization
- [ ] AI-assisted generation

### Phase 5: 3D Print Pipeline
- [ ] STL/3MF export
- [ ] Print profiles integration
- [ ] BOM generation
- [ ] Slicer recommendations

### Phase 6: Super-Connectors
- [ ] Auto-merge detection
- [ ] Hull generation
- [ ] Port extension logic
- [ ] Manual merge/split UI

---

## 11. Решённые вопросы (Design Decisions)

| Вопрос | Решение | Обоснование |
|--------|---------|-------------|
| **Modular vs Monolithic** | Только monolithic в v1.0 | Разборные коннекторы — усложнение, отложено |
| **AI Generation** | Локальная модель | Независимость от внешних API |
| **Material Library** | В KB | Единый источник знаний о материалах |
| **Tolerances** | Пробный коннектор + настройки пользователя | Профили принтеров — в v2.0 |
| **Validation** | Не валидировать прочность | Слишком много переменных (филамент, принтер, мастерство) |

### 11.1 Стратегия зазоров (Tolerances)

```
v1.0:
1. Печатать тестовый коннектор для калибровки
2. Пользователь подбирает clearance (0.1-0.5mm)
3. Сохранять настройки в профиле пользователя

v2.0:
- Профили принтеров (Ender 3, Prusa MK3, etc.)
- Автоматический подбор clearance по профилю
```

### 11.2 Ориентация при печати (Print Orientation)

> **Важно для прочности:** FDM печать создаёт слоистую структуру.
> Прочность на разрыв между слоями (Z) значительно ниже, чем вдоль слоёв (XY).

**Правила ориентации (v2.0):**
1. Самые нагруженные порты ориентировать так, чтобы слои были **перпендикулярны** направлению нагрузки
2. Порты, работающие на растяжение — слои вдоль порта
3. Порты, работающие на изгиб — оптимизация по cross-section

```
ПЛОХО:                    ХОРОШО:
═══════                   ═══════
║     ║  ← Слои           ═════════  ← Слои
║  ↓  ║    поперёк        ═════════    вдоль
║ нагр║    порта          ═══↓═══════  порта
═══════                   ═══нагр═══
```

**Для v1.0:** Предупреждение пользователю о важности ориентации + рекомендация ориентировать самый важный порт вертикально.

---

## 12. References

- nodeprint1 source: `C:\Users\prost\Works\skelengine\apps\nodeprint1`
- SKELCAD Architecture: `docs/01_architecture.md`
- Project Model Spec: `docs/07_project_model_spec.md`
- Geometry Service: `docs/11_geometry_service.md`

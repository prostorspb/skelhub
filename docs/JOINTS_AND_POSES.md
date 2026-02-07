# Joints & Poses — Подвижные соединения и позы

**Статус:** Планируемая функция
**Приоритет:** Средний
**Зависимости:** projectStore, constraintSolver

---

## Обзор

Система подвижных соединений (joints) — это **расширенная группировка** узлов с правилами движения.

### Три уровня группировки

```
┌─────────────────────────────────────────────────────────────────┐
│ 1. УЗЕЛ (Node)                                                  │
│    Одна точка. Двигается свободно.                              │
│    Связанные рёбра растягиваются/сжимаются.                     │
├─────────────────────────────────────────────────────────────────┤
│ 2. RIGID GROUP (Жёсткая группа)                                 │
│    Несколько узлов как единое целое.                            │
│    Двигаются вместе, сохраняя форму.                            │
│    Пример: "голова" = 20 узлов черепа                           │
├─────────────────────────────────────────────────────────────────┤
│ 3. KINEMATIC GROUP (Кинематическая группа)                      │
│    Узлы связаны через joints.                                   │
│    Двигаются относительно друг друга по правилам.               │
│    Пример: "рука" = плечо → локоть → кисть (3 joint'а)          │
└─────────────────────────────────────────────────────────────────┘
```

### Пример: схватить за голеностоп

```
Пользователь тянет n_talus (голеностоп) вверх
                    ↓
Система определяет: это часть kinematic chain "left_leg"
                    ↓
IK рассчитывает: колено сгибается на 45°, бедро на 30°
                    ↓
Все узлы ноги обновляются, таз остаётся на месте
```

**Результат:** Тянешь за один узел — двигается вся связанная структура с учётом суставов.

---

Система подвижных соединений позволяет создавать каркасы с движущимися частями:
- Скелет человека с позами
- Мебель с дверцами и ящиками
- Механизмы с шарнирами
- Роботы с сочленениями

---

## Концепция

### Текущее состояние

```
Node ←── Edge ──→ Node
         │
      profileId (статичное соединение)
```

### С joints

```
Node ←── Edge ──→ Node
         │
      profileId
      joint: {
        type: "hinge",
        axis: [0, 1, 0],
        limits: [-90, 90],
        currentAngle: 0
      }
```

**Ключевая идея:** Joint — это метаданные на ребре, определяющие как один узел может двигаться относительно другого.

---

## Типы соединений (Joint Types)

### 1. Hinge (Шарнир)

Вращение вокруг одной оси. Одна степень свободы.

**Примеры:**
- Дверь шкафа
- Локоть
- Колено
- Крышка ящика

```typescript
{
  type: "hinge",
  axis: [0, 1, 0],        // Ось вращения (Y — вертикальная)
  limits: [0, 120],       // Мин/макс угол в градусах
  currentAngle: 0,        // Текущий угол
  defaultAngle: 0         // Угол по умолчанию
}
```

### 2. Pivot (Поворот)

Вращение вокруг оси, проходящей через узел. Одна степень свободы.

**Примеры:**
- Поворотный столик
- Шея (поворот головы)
- Вращающееся кресло

```typescript
{
  type: "pivot",
  axis: [0, 1, 0],
  limits: [-180, 180],    // Полный оборот или ограниченный
  currentAngle: 0
}
```

### 3. Ball Socket (Шаровой)

Вращение по двум/трём осям. 2-3 степени свободы.

**Примеры:**
- Плечо
- Тазобедренный сустав
- Джойстик

```typescript
{
  type: "ball_socket",
  axes: {
    primary: "x",         // Основная ось (flexion/extension)
    secondary: "z"        // Вторичная ось (abduction/adduction)
  },
  limits: {
    flexion: [0, 180],
    extension: [-45, 0],
    abduction: [0, 90],
    rotation: [-90, 90]
  },
  currentAngles: {
    flexion: 0,
    abduction: 0,
    rotation: 0
  }
}
```

### 4. Slider (Ползун)

Линейное перемещение вдоль оси. Одна степень свободы.

**Примеры:**
- Выдвижной ящик
- Телескопическая труба
- Линейный актуатор

```typescript
{
  type: "slider",
  axis: [0, 0, 1],        // Направление движения
  limits: [0, 300],       // Мин/макс позиция в мм
  currentPosition: 0
}
```

### 5. Planar (Плоское)

Ограниченное движение в плоскости. Скольжение + небольшое вращение.

**Примеры:**
- Позвонки
- Запястье
- Ключица

```typescript
{
  type: "planar",
  plane: "XZ",
  limits: {
    translation: [-5, 5],  // Смещение в мм
    rotation: [-15, 15]    // Небольшое вращение
  },
  currentState: { tx: 0, tz: 0, rotation: 0 }
}
```

### 6. Fixed (Фиксированное)

Неподвижное соединение. Ноль степеней свободы.

**Примеры:**
- Сварной шов
- Склеенные части
- Кости черепа

```typescript
{
  type: "fixed"
  // Нет параметров движения
}
```

---

## Иерархия и кинематические цепочки

### Parent-Child отношения

При вращении сустава все **дочерние** узлы должны двигаться вместе с ним.

```
Плечо (parent)
  └── Локоть
        └── Запястье
              └── Пальцы (children)

Поворот плеча → двигается вся рука
Поворот локтя → двигается предплечье + кисть
```

### Определение цепочки

```typescript
interface KinematicChain {
  id: string;
  name: string;
  rootNode: string;           // Начало цепочки (неподвижный узел)
  joints: string[];           // ID рёбер с joints в порядке от root
  endEffector?: string;       // Конечный узел (для IK)
}

// Пример: левая рука
{
  id: "left_arm",
  name: "Left Arm",
  rootNode: "n_clavicle_l",
  joints: ["e_shoulder", "e_elbow", "e_wrist"],
  endEffector: "n_hand_tip"
}
```

---

## Forward Kinematics (FK)

Расчёт позиций узлов по заданным углам суставов.

### Алгоритм

```
1. Начать с root узла (позиция фиксирована)
2. Для каждого joint в цепочке:
   a. Получить текущий угол
   b. Построить матрицу поворота
   c. Применить к вектору до следующего узла
   d. Рассчитать новую позицию
3. Обновить позиции всех затронутых узлов
```

### Псевдокод

```typescript
function applyForwardKinematics(chain: KinematicChain): void {
  let currentTransform = new THREE.Matrix4();
  let currentPosition = getNodePosition(chain.rootNode);

  for (const jointId of chain.joints) {
    const joint = getJoint(jointId);
    const edge = getEdge(jointId);

    // Построить матрицу поворота
    const rotation = buildRotationMatrix(joint);
    currentTransform.multiply(rotation);

    // Вычислить вектор ребра
    const edgeVector = getEdgeVector(edge);
    edgeVector.applyMatrix4(currentTransform);

    // Новая позиция дочернего узла
    currentPosition = currentPosition.clone().add(edgeVector);
    updateNodePosition(edge.toNode, currentPosition);
  }
}
```

---

## Inverse Kinematics (IK) — Опционально

Расчёт углов суставов по желаемой позиции конечного узла.

**Применение:**
- Поставить руку в точку
- Ногу на поверхность
- Автоматическое позиционирование

### Алгоритмы

1. **CCD (Cyclic Coordinate Descent)** — итеративный, простой
2. **FABRIK (Forward And Backward Reaching IK)** — быстрый, плавный
3. **Jacobian** — точный, вычислительно сложный

**Рекомендация:** Начать с CCD, он проще для реализации.

---

## Система поз (Poses)

### Определение позы

Поза — это набор значений углов для всех суставов.

```typescript
interface Pose {
  id: string;
  name: string;
  description?: string;
  isDefault?: boolean;
  joints: Record<string, JointAngles>;  // jointId → angles
}

// Пример: "Сидя"
{
  id: "sitting",
  name: "Sitting",
  joints: {
    "left_hip": { flexion: 90 },
    "right_hip": { flexion: 90 },
    "left_knee": { flexion: 90 },
    "right_knee": { flexion: 90 },
    "left_shoulder": { flexion: 0, abduction: 10 },
    "right_shoulder": { flexion: 0, abduction: 10 }
  }
}
```

### Операции с позами

```typescript
// Применить позу
applyPose(poseId: string): void

// Сохранить текущее состояние как позу
savePose(name: string): Pose

// Интерполяция между позами (анимация)
interpolatePoses(from: Pose, to: Pose, t: number): Pose

// Сброс к позе по умолчанию
resetToDefaultPose(): void
```

---

## Примеры применения

### 1. Скелет человека

```
Joints: 24 основных (плечи, локти, бёдра, колени...)
Poses: neutral, standing, sitting, walking_frame_1...
Chains: spine, left_arm, right_arm, left_leg, right_leg
```

### 2. Тумбочка с дверцей

```
Nodes:
  - n_body (корпус)
  - n_door_hinge_top
  - n_door_hinge_bottom
  - n_door_handle

Edges:
  - e_door_hinge: {
      joint: { type: "hinge", axis: [0, 1, 0], limits: [0, 110] }
    }

Poses:
  - closed: { e_door_hinge: 0 }
  - open: { e_door_hinge: 110 }
  - ajar: { e_door_hinge: 15 }
```

### 3. Выдвижной ящик

```
Edges:
  - e_drawer_slide: {
      joint: { type: "slider", axis: [0, 0, 1], limits: [0, 400] }
    }

Poses:
  - closed: { e_drawer_slide: 0 }
  - open: { e_drawer_slide: 400 }
  - half_open: { e_drawer_slide: 200 }
```

### 4. Настольная лампа

```
Joints:
  - e_base_pivot: { type: "pivot", axis: [0, 1, 0], limits: [-180, 180] }
  - e_arm1_hinge: { type: "hinge", axis: [1, 0, 0], limits: [0, 90] }
  - e_arm2_hinge: { type: "hinge", axis: [1, 0, 0], limits: [-90, 90] }
  - e_head_tilt: { type: "hinge", axis: [1, 0, 0], limits: [-45, 45] }

Poses:
  - folded: все углы = 0
  - extended: arm1=45, arm2=30, head=-15
  - reading: arm1=60, arm2=45, head=-30, base=45
```

---

## UI компоненты

### JointPanel — Панель управления суставами

```
┌─────────────────────────────────────────────┐
│ 🔧 Joints                            [−][×] │
├─────────────────────────────────────────────┤
│                                             │
│ ▼ Left Arm                                  │
│   ┌─────────────────────────────────────┐   │
│   │ Shoulder                            │   │
│   │   Flexion    [====●=====] 45°       │   │
│   │   Abduction  [=●========] 10°       │   │
│   │   Rotation   [=====●====]  0°       │   │
│   ├─────────────────────────────────────┤   │
│   │ Elbow                               │   │
│   │   Flexion    [=======●==] 90°       │   │
│   └─────────────────────────────────────┘   │
│                                             │
│ ▶ Right Arm                                 │
│ ▶ Left Leg                                  │
│ ▶ Right Leg                                 │
│ ▶ Spine                                     │
│                                             │
└─────────────────────────────────────────────┘
```

### PoseSelector — Выбор позы

```
┌─────────────────────────────────────────────┐
│ 📐 Poses                                    │
├─────────────────────────────────────────────┤
│ [Neutral] [Standing] [Sitting] [Custom...] │
│                                             │
│ [💾 Save Current] [↺ Reset]                │
└─────────────────────────────────────────────┘
```

### Viewport интеграция

- Клик на joint → подсветка и выбор
- Drag на узле → интерактивное изменение угла (с IK)
- Gizmo для вращения выбранного joint

---

## Изменения в типах

### Edge с joint

```typescript
interface Edge {
  id: string;
  fromNode: string;
  toNode: string;
  profileId: string;

  // NEW: Joint metadata
  joint?: JointMetadata;
}

interface JointMetadata {
  type: JointType;
  name?: string;              // "Left Shoulder", "Door Hinge"
  axis?: [number, number, number];
  axes?: { primary: string; secondary?: string };
  limits: Record<string, [number, number]>;
  currentAngles?: Record<string, number>;
  currentPosition?: number;   // Для slider
  defaultState?: Record<string, number>;
}

type JointType = 'hinge' | 'pivot' | 'ball_socket' | 'slider' | 'planar' | 'fixed';
```

### ProjectState расширение

```typescript
interface ProjectState {
  // Existing...
  nodes: Record<string, Node>;
  edges: Record<string, Edge>;

  // NEW: Pose system
  poses?: Record<string, Pose>;
  currentPoseId?: string;
  kinematicChains?: Record<string, KinematicChain>;
}
```

---

## Интеграция с существующими системами

### Constraints

Joints должны учитывать ограничения:
- `ALONG_AXIS` — slider двигается по оси
- `ANGLE` — hinge ограничен углом
- `FIX_POSITION` — root узлы цепочки неподвижны

### Export

При экспорте STL:
- Генерировать коннекторы для **текущей позы**
- Опция: экспорт для нескольких поз (например, "открыто" и "закрыто")

### BOM

Учитывать, что joint-рёбра могут требовать особые детали:
- Петли для hinge
- Направляющие для slider
- Шаровые опоры для ball_socket

---

## План реализации

### Фаза 1: Базовая поддержка (MVP)

- [ ] Добавить `joint` поле в тип Edge
- [ ] Реализовать hinge и slider типы
- [ ] FK для одиночных joints (без цепочек)
- [ ] Простой UI: слайдер угла для выбранного joint

### Фаза 2: Цепочки и позы

- [ ] Kinematic chains определение
- [ ] FK для цепочек (каскадное обновление)
- [ ] Система поз (сохранение/загрузка/применение)
- [ ] PosePanel UI компонент

### Фаза 3: Продвинутые функции

- [ ] Ball_socket и planar joints
- [ ] IK (CCD алгоритм)
- [ ] Интерполяция поз (анимация)
- [ ] Интерактивное редактирование в viewport

### Фаза 4: Интеграция

- [ ] Constraints для joints
- [ ] Export с учётом позы
- [ ] BOM для joint-деталей
- [ ] Prefab библиотека (дверь, ящик, рука...)

---

## Группировка и режимы перетаскивания

### Типы групп

```typescript
interface NodeGroup {
  id: string;
  name: string;
  type: 'rigid' | 'kinematic';
  nodeIds: string[];

  // Для rigid групп
  pivot?: string;              // Узел-центр вращения

  // Для kinematic групп
  rootNode?: string;           // Неподвижный узел (якорь)
  chainId?: string;            // Ссылка на kinematic chain
}
```

### Режимы перетаскивания узла

При перетаскивании узла система определяет режим:

```
┌────────────────────────────────────────────────────────────────┐
│ РЕЖИМ          │ УСЛОВИЕ              │ ПОВЕДЕНИЕ             │
├────────────────────────────────────────────────────────────────┤
│ FREE           │ Узел не в группе     │ Двигается один узел,  │
│                │                      │ рёбра растягиваются   │
├────────────────────────────────────────────────────────────────┤
│ RIGID          │ Узел в rigid group   │ Вся группа двигается  │
│                │                      │ как единое целое      │
├────────────────────────────────────────────────────────────────┤
│ IK             │ Узел в kinematic     │ IK рассчитывает углы, │
│                │ chain + не root      │ цепочка изгибается    │
├────────────────────────────────────────────────────────────────┤
│ FK             │ Узел = joint +       │ Поворот вокруг оси    │
│                │ Alt зажат            │ joint'а               │
└────────────────────────────────────────────────────────────────┘
```

### Примеры

#### 1. Rigid Group: Голова

```
Группа "skull" содержит 22 узла черепа.
Тип: rigid
Pivot: n_foramen_magnum (основание черепа)

Перетаскивание любого узла черепа:
→ Вся голова двигается/вращается как единое целое
→ Шея (joint к позвоночнику) может изгибаться
```

#### 2. Kinematic: Рука

```
Chain "left_arm":
  root: n_clavicle (ключица, неподвижна)
  joints: shoulder → elbow → wrist
  end: n_fingertips

Перетаскивание n_fingertips (кончики пальцев):
→ IK рассчитывает углы плеча, локтя, запястья
→ Рука "дотягивается" до целевой точки
→ Ключица остаётся на месте
```

#### 3. Мебель: Дверца

```
Группа "door":
  nodes: [n_door_top, n_door_bottom, n_handle]
  type: kinematic (один hinge joint)
  root: n_hinge_axis

Перетаскивание n_handle:
→ Дверь поворачивается вокруг петли
→ Угол ограничен limits [0, 110°]
```

### Автоматическое определение групп

При загрузке проекта с joints система может автоматически создать группы:

```typescript
function autoDetectGroups(nodes, edges): NodeGroup[] {
  const groups: NodeGroup[] = [];

  // 1. Найти все rigid компоненты (узлы без joints между ними)
  const rigidComponents = findRigidComponents(nodes, edges);

  // 2. Найти kinematic chains (последовательности joints)
  const chains = findKinematicChains(edges);

  // 3. Создать группы
  for (const component of rigidComponents) {
    if (component.nodes.length > 1) {
      groups.push({
        type: 'rigid',
        nodeIds: component.nodes,
        pivot: findCentroid(component.nodes)
      });
    }
  }

  for (const chain of chains) {
    groups.push({
      type: 'kinematic',
      nodeIds: chain.allNodes,
      rootNode: chain.root,
      chainId: chain.id
    });
  }

  return groups;
}
```

### UI для групп

```
┌─────────────────────────────────────────────┐
│ 📁 Groups                            [+][−] │
├─────────────────────────────────────────────┤
│                                             │
│ ▼ Kinematic Chains                          │
│   ├─ 🦴 Left Arm (4 joints)                 │
│   ├─ 🦴 Right Arm (4 joints)                │
│   ├─ 🦴 Left Leg (3 joints)                 │
│   ├─ 🦴 Right Leg (3 joints)                │
│   └─ 🦴 Spine (5 joints)                    │
│                                             │
│ ▼ Rigid Groups                              │
│   ├─ 💀 Skull (22 nodes)                    │
│   ├─ 🦴 Pelvis (8 nodes)                    │
│   └─ 🖐️ Left Hand (27 nodes)                │
│                                             │
│ ▶ Ungrouped (15 nodes)                      │
│                                             │
│ [🔗 Auto-detect] [📦 Create Group]          │
└─────────────────────────────────────────────┘
```

### Горячие клавиши

| Клавиша | Действие |
|---------|----------|
| `G` | Создать rigid group из выбранных узлов |
| `Shift+G` | Разгруппировать |
| `Alt+Drag` | FK режим (поворот вокруг joint) |
| `Ctrl+Drag` | Игнорировать группы, двигать один узел |

---

## Открытые вопросы

1. **Хранение поз** — в проекте или отдельно?
2. **Анимация** — нужна ли timeline для последовательности поз?
3. **Физика** — учитывать ли гравитацию и коллизии?
4. **Печать** — как генерировать шарниры для 3D-печати?
5. **Вложенные группы** — может ли rigid group быть частью kinematic chain?

---

## Ссылки

- `src/services/poseService.ts` — начальная реализация (только для скелета)
- `src/types/skeleton.ts` — типы для joints
- `projects/human-skeleton-poseable/` — пример проекта с joints
- `SKEL.md` — документация агента с pose commands

---

*Последнее обновление: 2026-01-18*

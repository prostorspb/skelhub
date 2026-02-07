# Формирование геометрии коннектора

Этот документ описывает как NodePrint генерирует превью-геометрию коннекторов на клиентской стороне.

## Общая структура коннектора

Коннектор состоит из двух основных частей:

1. **Ядро (Core)** — центральная часть, к которой крепятся все порты
2. **Порты (Ports)** — отростки, в которые вставляются стержни

```
                    Порт 1
                      │
                      ▼
              ┌───────────────┐
              │   Chamfer     │  ← Переход (chamfer transition)
              │   Transition  │
    Порт 2 ──►├───────────────┤◄── Порт 3
              │               │
              │     ЯДРО      │
              │     (Core)    │
              │               │
              └───────┬───────┘
                      │
                      ▼
                    Порт 4
```

## Иерархия параметров

### Откуда берутся параметры порта

Каждый порт — это свойство стержня (профиля). Параметры порта определяются в следующем порядке приоритета:

```
1. profile.portDefaults     ← Явные настройки в профиле (высший приоритет)
         ↓
2. profile.printability     ← Рекомендации из базы знаний (KB)
         ↓
3. Авто-расчёт              ← Вычисляется из геометрии профиля
```

### Глобальные настройки коннектора

Пользователь может переопределить параметры глобально через `connectorConfig`:

- Если глобальное значение = 0 → используется значение из профиля (авто)
- Если глобальное значение > 0 → используется глобальное (переопределение)

```
Параметр           | 0 означает        | Авто-значение
-------------------|-------------------|---------------------------
wallThickness      | Из профиля        | max(diameter/5, 1mm)
insertionDepth     | Из профиля        | max(diameter*1.5, 15mm)
gripLength         | Из профиля        | = insertionDepth
chamferEntry       | Из профиля        | 1mm
neckLength         | Ручное значение   | 0mm (нет neck по умолчанию)
chamferTransition  | Ручное значение   | 2mm
```

## Типы портов

### Sleeve (Гильза)

Используется для **сплошных** стержней. Коннектор охватывает стержень снаружи.

```
      ┌─────────────┐
      │ ░░░░░░░░░░░ │  ← Стенка порта (wallThickness)
      │ ░┌───────┐░ │
      │ ░│       │░ │  ← Отверстие (innerDiameter)
      │ ░│ СТЕРЖЕНЬ │░ │     = rodSize + clearance*2
      │ ░│       │░ │
      │ ░└───────┘░ │
      │ ░░░░░░░░░░░ │
      └─────────────┘
            │
    outerDiameter = innerDiameter + wallThickness*2
```

### Peg (Штырь)

Используется для **трубчатых** профилей. Коннектор вставляется внутрь трубы.

```
      ┌─────────────────┐
      │   Т Р У Б А     │
      │ ┌─────────────┐ │
      │ │             │ │
      │ │  ┌───────┐  │ │  ← Штырь коннектора
      │ │  │  PEG  │  │ │     outerDiameter = tubeInner - clearance*2
      │ │  │       │  │ │
      │ │  └───────┘  │ │
      │ │             │ │
      │ └─────────────┘ │
      └─────────────────┘
```

## Структура порта

Порт состоит из нескольких секций (от ядра наружу):

```
    ЯДРО ──► Chamfer ──► Neck ──► Grip ──► Entry Chamfer
             Transition          Section    (вход для стержня)

    ├────────┼─────────┼────────┼─────────┤
    │        │         │        │         │
    │ CORE   │ chamfer │  neck  │  grip   │ ← Entry
    │        │Transition│ Length │ Length  │   Chamfer
    │        │         │        │         │
    └────────┴─────────┴────────┴─────────┘

    Общая длина порта = neckLength + gripLength
```

### Параметры секций

| Параметр | Описание | Типичное значение |
|----------|----------|-------------------|
| `chamferTransition` | Высота перехода от ядра к порту | 2mm |
| `neckLength` | Расстояние от ядра до grip-секции | 0mm |
| `gripLength` | Длина секции захвата стержня | 15mm (= insertionDepth) |
| `chamferEntry` | Фаска на входе для лёгкой вставки | 1mm |

## Расчёт размеров порта

### Для Sleeve (гильза)

```
rodSize = profile.outer_diameter           // Внешний размер стержня
clearance = connectorConfig.tolerance      // Зазор для печати (0.2mm)

innerDiameter = rodSize + clearance * 2    // Диаметр отверстия
outerDiameter = innerDiameter + wallThickness * 2
```

### Для Peg (штырь)

```
rodSize = profile.outer_diameter
tubeWall = profile.wall_thickness
tubeInnerSize = rodSize - tubeWall * 2     // Внутренний размер трубы

outerDiameter = tubeInnerSize - clearance * 2  // Диаметр штыря
innerDiameter = 0                              // Штырь сплошной
```

## Расчёт размера ядра

### Chamfer Base Ratio

Переход от порта к ядру (chamfer) расширяется. Коэффициент расширения:

```
CHAMFER_BASE_RATIO = 1.3

chamferBaseSize = outerDiameter * 1.3
```

Это означает, что основание chamfer на 30% шире чем сам порт.

### Effective Port Size

Для расчёта ядра используется "эффективный размер" порта:

```
Для круглого профиля:
  effectiveSize = chamferBaseSize

Для квадратного профиля:
  effectiveSize = chamferBaseSize * √2   // Диагональ квадрата
```

Квадратные порты занимают больше места из-за диагонали.

### Минимальный размер ядра

Ядро должно быть достаточно большим чтобы:
1. Вместить все chamfer bases
2. Порты не пересекались друг с другом

```
minSizeForChamfer = maxChamferBase * 1.2   // 20% запас

Для 3+ портов:
  minCircumference = portCount * maxChamferBase * 1.4
  minDiameterForPorts = minCircumference / π

Для 4+ портов:
  multiPortSize = maxChamferBase * √portCount * 1.1
```

### Итоговый размер ядра

```
Если coreConfig.size = 0 (авто):
  coreSize = max(
    effectiveSize * 1.3,
    minRequiredSize,
    MIN_CORE_SIZE (8mm)
  )

Если coreConfig.size > 0 (ручной):
  coreSize = max(
    coreConfig.size,        // Ручное значение
    minRequiredSize,        // Минимум для портов (НОВОЕ!)
    MIN_CORE_SIZE
  )
```

**Важно:** Даже при ручном размере ядро автоматически увеличивается если указанный размер недостаточен для портов.

## Тип ядра

Тип ядра определяется автоматически на основе профилей:

```
Если все порты круглые → sphere (сфера)
Если есть квадратный порт → cube (куб)
Если есть polygon порт → polygon (многогранник)
```

Пользователь может переопределить тип ядра вручную через `coreConfig.type`.

## Позиционирование порта

### Chamfer Base Offset

Расстояние от центра ядра до основания chamfer:

```
Для сферического ядра:
  Если chamferBaseRadius < coreRadius:
    offset = √(coreRadius² - chamferBaseRadius²)
  Иначе:
    offset = coreRadius * 0.7

Для кубического ядра:
  offset = coreRadius  // Плоская грань
```

### Позиция порта

```
portBaseOffset = chamferBaseOffset + chamferTransition
portCenterOffset = portBaseOffset + totalLength / 2

position = direction * portCenterOffset
```

## Пример расчёта

Дано:
- Профиль: `alu_square_20` (квадратная труба 20mm, стенка 1.5mm)
- Tolerance: 0.2mm
- Wall thickness: авто

Расчёт:
```
1. Тип порта: peg (труба → внутренний штырь)

2. Размер штыря:
   tubeInner = 20 - 1.5*2 = 17mm
   outerDiameter = 17 - 0.2*2 = 16.6mm

3. Chamfer base:
   chamferBase = 16.6 * 1.3 = 21.58mm

4. Effective size (квадрат):
   effectiveSize = 21.58 * 1.414 = 30.5mm

5. Минимум для ядра:
   minSize = 21.58 * 1.2 = 25.9mm

6. Авто-размер ядра:
   autoSize = 30.5 * 1.3 = 39.7mm

7. Итоговый размер:
   coreSize = max(39.7, 25.9, 8) = 39.7mm
```

## Визуализация

### Материалы

Коннектор отображается полупрозрачным для лучшей видимости:

```
Ядро:
  opacity: 0.7
  color: синий (выделено) / индиго (обычно)

Порты:
  opacity: 0.6-0.75
  color: светлее чем ядро
```

### Wireframe

Для лучшего понимания геометрии добавлены контурные линии (edges).

## Файлы

| Файл | Назначение |
|------|------------|
| `connectorGeometry.ts` | Расчёт параметров геометрии |
| `ConnectorMesh.tsx` | Three.js визуализация |
| `connectorService.ts` | Вызов Engine API для генерации STL |
| `profileService.ts` | Загрузка профилей стержней |

## Константы

```typescript
const DEFAULT_INSERTION_DEPTH = 15;   // mm
const DEFAULT_CHAMFER = 1.0;          // mm
const DEFAULT_NECK_LENGTH = 0;        // mm
const DEFAULT_CLEARANCE = 0.2;        // mm
const MIN_CORE_SIZE = 8;              // mm
const MIN_WALL_THICKNESS = 1.0;       // mm
const WALL_THICKNESS_RATIO = 0.2;     // 1/5 диаметра
const CHAMFER_BASE_RATIO = 1.3;       // Расширение к ядру
```

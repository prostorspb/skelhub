# Модули для выделения в npm-пакеты

Анализ codebase NodePrint выявил модули, которые можно изолировать в отдельные проекты.

## Уже выделено

| Проект | Расположение | Описание |
|--------|--------------|----------|
| **@nodeprint/types** | `packages/types` | TypeScript типы |
| **@nodeprint/geometry** | `packages/geometry` | 3D математика (vector, edge, plane) |
| **skel-engine** | Отдельный репо | Минимальный движок редактора каркасов |

---

## Кандидаты для выделения

### 1. @nodeprint/types ⭐⭐⭐⭐⭐

**Что включает:**
- `src/types/index.ts` — Node, Edge, Connector, Profile
- `src/types/project.ts` — ProjectData, ProjectMetadata
- `src/types/constraints.ts` — 24 типа ограничений

**Зависимости:** Нет (только TypeScript)

**Потенциал:** База для всех других пакетов и внешних проектов

---

### 2. @nodeprint/geometry ⭐⭐⭐⭐⭐

**Что включает:**
- `src/services/constraintService.ts` — векторная алгебра (distance, normalize, cross, dot, angleBetween)
- `src/services/arcGeometry.ts` — кривые Безье, дуги, филе
- `src/utils/shapeGeometry.ts` — примитивные геометрии

**Зависимости:** @nodeprint/types, Three.js (опционально)

**Потенциал:** Универсальные 3D алгоритмы для CAD/game engines

---

### 3. @nodeprint/connectors ⭐⭐⭐⭐

**Что включает:**
- `src/services/connectorCSG.ts` — CSG генерация rigid коннекторов
- `src/services/hingeCSG.ts` — шарниры (pin, barrel, living)
- `src/services/ballJointCSG.ts` — шаровые соединения
- `src/services/unifiedConnectorService.ts` — единый интерфейс

**Зависимости:** @nodeprint/types, @nodeprint/geometry, Three.js, three-bvh-csg

**Потенциал:** 3D печать, механический дизайн, робототехника

---

### 4. @nodeprint/nprint ⭐⭐⭐⭐

**Что включает:**
- `src/types/nprint.ts` — спецификация формата
- `src/services/nprintContainerService.ts` — создание/загрузка ZIP

**Зависимости:** @nodeprint/types, jszip

**Потенциал:** Стандартный формат обмена каркасными структурами

---

### 5. @nodeprint/snap ⭐⭐⭐

**Что включает:**
- `src/services/snapService.ts` — 7 типов привязок
- `src/utils/axisSnap.ts` — привязка к осям

**Зависимости:** @nodeprint/types, @nodeprint/geometry

**Потенциал:** Любое 3D приложение с привязками

---

### 6. @nodeprint/constraints ⭐⭐⭐

**Что включает:**
- `src/services/constraintSolver.ts` — итеративный решатель
- `src/types/constraints.ts` — типы ограничений

**Зависимости:** @nodeprint/types, @nodeprint/geometry

**Потенциал:** CAD системы, параметрический дизайн

---

### 7. @nodeprint/patterns ⭐⭐

**Что включает:**
- `src/services/patternService.ts` — массивы, зеркало, сетка

**Зависимости:** @nodeprint/types, @nodeprint/geometry

**Потенциал:** Параметрические паттерны

---

### 8. @nodeprint/export ⭐⭐

**Что включает:**
- `src/services/localExportService.ts` — STL экспорт
- `src/services/localBomService.ts` — BOM расчёт
- `src/services/stockLengthService.ts` — оптимизация раскроя

**Зависимости:** Все выше

**Потенциал:** Manufacturing, ERP интеграции

---

## Матрица зависимостей

```
@nodeprint/types (base)
    ↓
├── @nodeprint/geometry
├── @nodeprint/nprint
└── (profiles - hardcoded)

@nodeprint/geometry
    ↓
├── @nodeprint/constraints
├── @nodeprint/snap
├── @nodeprint/patterns
└── @nodeprint/connectors

@nodeprint/connectors
    ↓
└── @nodeprint/export
```

---

## План миграции

| Фаза | Пакеты | Сложность |
|------|--------|-----------|
| 1 | @nodeprint/types | LOW |
| 2 | @nodeprint/geometry, @nodeprint/nprint | MEDIUM |
| 3 | @nodeprint/constraints, @nodeprint/snap, @nodeprint/patterns | MEDIUM |
| 4 | @nodeprint/connectors | HIGH |
| 5 | @nodeprint/export | HIGH |

---

## Что НЕ выделять

- **React компоненты** — специфичны для NodePrint UI
- **Zustand stores** — приложение-специфичны
- **Supabase интеграции** — зависят от конкретного бэкенда
- **Admin/Auth** — специфичны для NodePrint

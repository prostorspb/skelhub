# CLAUDE.md

## Проект

**@nodeprint/types** — TypeScript типы для NodePrint и связанных проектов.

Часть monorepo NodePrint (`packages/types`).

**Стек:** TypeScript (только типы, без runtime кода)

---

## Команды

```bash
# Из root монорепо:
pnpm --filter @nodeprint/types build    # Сборка
pnpm --filter @nodeprint/types typecheck # Проверка типов

# Или из packages/types:
pnpm build
pnpm typecheck
```

---

## Структура

```
src/
├── index.ts          # Main barrel export
├── geometry.ts       # Vector3, Quaternion, BoundingBox, Matrix
├── entities.ts       # Node, Edge, Panel, RodProfile
├── connectors.ts     # Connector, Port, all geometry types
├── constraints.ts    # 24 constraint types
├── project.ts        # ProjectData, ProjectMetadata, ConnectorConfig
├── guards.ts         # Type guards (isRigidConnector, etc.)
└── factories.ts      # Factory helpers (createHingeConnectorGeometry, etc.)
```

---

## Модули

| Модуль | Описание | Основные типы |
|--------|----------|---------------|
| `geometry` | Геометрические примитивы | Vector3, Quaternion, BoundingBox |
| `entities` | Сущности графа | Node, Edge, Panel, RodProfile |
| `connectors` | Коннекторы (4 типа) | Connector, Port, ConnectorGeometry |
| `constraints` | Ограничения (24 типа) | Constraint, ConstraintType |
| `project` | Проект | ProjectData, ProjectMetadata |
| `guards` | Type guards | isHingeConnector, isBallJointConnector |
| `factories` | Factory helpers | createRigidConnectorGeometry |

---

## Импорт

```typescript
// Всё из одного места
import { Node, Edge, Connector, Vector3 } from '@nodeprint/types';

// Или конкретный модуль
import { Vector3, BoundingBox } from '@nodeprint/types/geometry';
import { Connector, Port } from '@nodeprint/types/connectors';
```

---

## Принципы

1. **Только типы** — никакого runtime кода (кроме type guards и factories)
2. **Strict TypeScript** — максимальная строгость
3. **Документация** — JSDoc для всех публичных типов
4. **Backward compatible** — минор версии не ломают API

---

## Связанные проекты

| Проект | Путь | Использует |
|--------|------|------------|
| **nodeprint** | `C:\Users\prost\works\nodeprint` | Полный набор типов |
| **skel-engine** | `C:\Users\prost\works\skel-engine` | Node, Edge, Profile, Connector |

---

## Версионирование

- **MAJOR** (2.0.0) — breaking changes в существующих типах
- **MINOR** (1.1.0) — новые типы, расширение существующих
- **PATCH** (1.0.1) — исправление документации, баги в guards/factories

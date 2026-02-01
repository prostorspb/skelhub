# CLAUDE.md

## Проект

**@nodeprint/geometry** — 3D геометрические утилиты для NodePrint.

Часть monorepo NodePrint (`packages/geometry`).

**Стек:** TypeScript (чистые функции без side effects)

---

## Команды

```bash
# Из root монорепо:
pnpm --filter @nodeprint/geometry build
pnpm --filter @nodeprint/geometry typecheck

# Или из packages/geometry:
pnpm build
pnpm typecheck
```

---

## Структура

```
src/
├── index.ts     # Main barrel export
├── vector.ts    # Vector3 операции (distance, dot, cross, normalize)
├── edge.ts      # Edge операции (edgeDirection, edgeLength)
└── plane.ts     # Plane операции (projection, intersection)
```

---

## Модули

| Модуль | Описание | Основные функции |
|--------|----------|------------------|
| `vector` | Операции с Vector3 | distance, dot, cross, normalize, lerp |
| `edge` | Операции с Edge | edgeDirection, edgeLength, closestPointOnEdge |
| `plane` | Операции с Plane | projectOntoPlane, linePlaneIntersection |

---

## Импорт

```typescript
// Всё из одного места
import { distance, normalize, edgeDirection } from '@nodeprint/geometry';

// Или конкретный модуль
import * as vec from '@nodeprint/geometry/vector';
```

---

## Принципы

1. **Чистые функции** — никаких side effects
2. **Без зависимостей** — только @nodeprint/types
3. **Производительность** — избегаем лишних аллокаций
4. **Документация** — JSDoc для всех публичных функций

---

## Зависимости

- `@nodeprint/types` — базовые типы (Vector3, Node, Edge)

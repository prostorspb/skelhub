# Type Policy - Single Source of Truth

## Принцип

**`@nodeprint/types`** (packages/types/) — единственный источник истины для всех базовых типов проекта.

## Каноническая структура

```
packages/types/src/
├── index.ts          # Public API (barrel export)
├── geometry.ts       # Vector3, Quaternion, BoundingBox, Matrix
├── entities.ts       # Node, Edge, Panel, RodProfile
├── connectors.ts     # Connector, Port, ConnectorGeometry
├── constraints.ts    # Constraint types (24 типа)
├── project.ts        # ProjectData, ProjectMetadata, ConnectorConfig
├── guards.ts         # Type guards (isRigidConnector, etc.)
└── factories.ts      # Factory helpers
```

## Правила импорта

### ✅ ПРАВИЛЬНО

```typescript
// Базовые типы — всегда из @nodeprint/types
import { Node, Edge, RodProfile, Vector3 } from '@nodeprint/types';
import { Connector, ConnectorType, Port } from '@nodeprint/types';
import { isRigidConnector, createRigidConnectorGeometry } from '@nodeprint/types';

// App-специфичные типы — из src/types/
import { FrameLayer, SkeletonConfig } from '@/types';
import { ReinforcementGroup } from '@/types';
```

### ❌ ЗАПРЕЩЕНО

```typescript
// Локальные переопределения базовых типов
interface Node { /* ... */ }  // ❌ Уже есть в @nodeprint/types

// Импорт базовых типов из src/types
import { Node } from '../types';  // ❌ Должно быть @nodeprint/types

// Дублирование type guards
function isRigidConnector(c: Connector) { /* ... */ }  // ❌ Уже есть в @nodeprint/types
```

## Категории типов

### 1. Канонические (packages/types/)

| Категория | Типы |
|-----------|------|
| **Geometry** | Vector3, Quaternion, BoundingBox, Matrix4x4 |
| **Entities** | Node, Edge, ArcEdge, Panel, RodProfile |
| **Connectors** | Connector, ConnectorType, ConnectorGeometry, Port |
| **Constraints** | Constraint, ConstraintType, 24+ constraint interfaces |
| **Project** | ProjectData, ProjectMetadata, ConnectorConfig |

### 2. App-специфичные (src/types/)

| Категория | Типы | Причина |
|-----------|------|---------|
| **Frames** | FrameLayer, FrameType | UI-специфичная концепция |
| **Skeleton** | SkeletonConfig | Параметры генерации |
| **Reinforcement** | ReinforcementGroup | Расширение edge-мультипликации |
| **Auth** | User, Session, AuthState | Supabase-специфичные |
| **Materials** | MaterialsCatalog | Admin-специфичные |

## Миграционный период

### Compat Layer (src/types/compat.ts)

На время миграции используется слой совместимости:

```typescript
// src/types/compat.ts
export {
  // Re-export from canonical source
  Node,
  Edge,
  RodProfile,
  // ... все базовые типы
} from '@nodeprint/types';

// @deprecated - will be removed in v3.0
/** @deprecated Use import from '@nodeprint/types' directly */
export type { Node as NodeCompat } from '@nodeprint/types';
```

### Этапы миграции

1. **Phase 1:** Создать compat.ts с @deprecated алиасами
2. **Phase 2:** Обновить imports в services/ → @nodeprint/types
3. **Phase 3:** Обновить imports в stores/ → @nodeprint/types
4. **Phase 4:** Обновить imports в components/ → @nodeprint/types
5. **Phase 5:** Удалить дубликаты из src/types/index.ts
6. **Phase 6:** Удалить compat.ts

## Разрешение конфликтов

### Shape vs Type Conflict

**Проблема:** Неконсистентное именование дискриминаторов:
- `TubeProfile.shape` — геометрическая форма
- `RodPort.type` — тип порта
- `CapConfig.type` — тип крышки (конфликт с RodPort.type)

**Решение:**

```typescript
// Geometry shape — используем 'shape'
interface TubeProfile {
  shape: 'round' | 'square';
}

// Port kind — используем 'portType' для disambiguation
interface RodPort {
  kind: 'rod';
  portType: 'external_sleeve' | 'internal_peg' | 'pass_through';
}

// Cap style — используем 'capStyle'
interface CapConfig {
  capStyle: 'integrated' | 'separate' | 'none';
}
```

## ESLint Enforcement

```javascript
// eslint.config.js
{
  rules: {
    'no-restricted-imports': ['error', {
      patterns: [{
        group: ['../types'],
        importNames: ['Node', 'Edge', 'RodProfile', 'Connector', 'Vector3'],
        message: 'Import base types from @nodeprint/types instead.'
      }]
    }]
  }
}
```

## Checklist для новых типов

При добавлении нового типа:

1. [ ] Это базовый/переиспользуемый тип? → packages/types/
2. [ ] Это app-специфичный тип? → src/types/
3. [ ] Тип экспортирован из index.ts?
4. [ ] Добавлен type guard (если discriminated union)?
5. [ ] Добавлена factory function (если complex object)?
6. [ ] Обновлена документация?

## История изменений

| Дата | Изменение |
|------|-----------|
| 2026-02-06 | Создан TYPE_POLICY.md (EP03) |

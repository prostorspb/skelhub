# ADR-0003: Engine Adoption Strategy

**Status:** Proposed
**Date:** 2026-02-06
**Decision Makers:** @alex, @claude

## Context

`@nodeprint/engine` есть в dependencies, но не используется:
- Дублирование: `src/components/viewport/NodeMesh.tsx` vs `packages/engine/src/components/NodeMesh.tsx`
- Аналогично: EdgeMesh, ReinforcementTool
- Ручной sync скрипт (`scripts/sync-from-engine.ps1`) — симптом проблемы

Engine уже имеет:
- Slice-based store architecture
- EngineProvider context
- Viewport компоненты

## Decision

Постепенно переключить app на использование `@nodeprint/engine`:

### Phase 1: EngineProvider Integration

```tsx
// src/main.tsx
import { EngineProvider } from '@nodeprint/engine';
import { useProjectStore } from './stores/projectStore';
import { useUIStore } from './stores/uiStore';

function App() {
  return (
    <EngineProvider
      externalProjectStore={useProjectStore}
      externalUIStore={useUIStore}
    >
      <AppContent />
    </EngineProvider>
  );
}
```

### Phase 2: Component Migration

```tsx
// src/components/viewport/NodeMesh.tsx
// BEFORE
export function NodeMesh({ node, selected }) { ... }

// AFTER
export { NodeMesh } from '@nodeprint/engine';
// или thin wrapper если нужна app-specific логика
import { NodeMesh as EngineNodeMesh } from '@nodeprint/engine';
export function NodeMesh(props) {
  return <EngineNodeMesh {...props} onCustomAction={...} />;
}
```

### Phase 3: Deprecate Duplicates

После миграции:
1. Удалить дублированные компоненты из `src/components/viewport/`
2. Удалить `scripts/sync-from-engine.ps1`
3. Обновить документацию

## Feature Flags

Для безопасного rollout:

```typescript
// src/config/featureFlags.ts
export const FEATURE_FLAGS = {
  USE_ENGINE_NODE_MESH: true,
  USE_ENGINE_EDGE_MESH: true,
  USE_ENGINE_VIEWPORT: false, // включить позже
} as const;
```

## Consequences

### Positive
- Single source of truth для shared компонентов
- skel-engine автоматически получает улучшения
- Нет ручного копирования

### Negative
- Временная сложность с двумя paths
- Нужно синхронизировать API

### Risks
- Визуальные регрессии
- Mitigation: visual regression tests (Playwright)

## Related

- ADR-0001: Layered Architecture
- ADR-0002: Store Slices Architecture

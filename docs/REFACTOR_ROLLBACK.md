# Refactoring Rollback Strategy

**Version:** 1.0
**Date:** 2026-02-06

## Overview

Каждый этап рефакторинга должен быть обратим. Этот документ описывает стратегию отката и feature flags для безопасной миграции.

## Git Strategy

### Branch Naming

```
refactor/ep01-guardrails
refactor/ep02-safety-net
refactor/ep03-canonical-types
refactor/ep04-services-decomposition
refactor/ep05-project-store-slices
refactor/ep06-ui-store-slices
refactor/ep07-constraints
refactor/ep08-admin-materials
refactor/ep09-engine-adoption
refactor/ep10-boundaries
refactor/ep11-performance
```

### Commit Convention

```
refactor(ep01): add ADR documents
refactor(ep05): extract nodesSlice from projectStore
refactor(ep09): switch NodeMesh to engine implementation
```

### Rollback Points

Каждый merge commit в main — это rollback point:

```bash
# Откат до состояния перед EP05
git log --oneline --grep="refactor(ep05)" | tail -1
git revert <first-ep05-commit>..HEAD
```

## Feature Flags

### Configuration

```typescript
// src/config/featureFlags.ts
export const FEATURE_FLAGS = {
  // EP05: Project Store Slices
  USE_SLICED_PROJECT_STORE: false,

  // EP06: UI Store Slices
  USE_SLICED_UI_STORE: false,

  // EP09: Engine Adoption
  USE_ENGINE_NODE_MESH: false,
  USE_ENGINE_EDGE_MESH: false,
  USE_ENGINE_REINFORCEMENT_TOOL: false,
  USE_ENGINE_VIEWPORT: false,

  // EP08: Admin Materials
  USE_NEW_MATERIALS_TAB: false,
} as const;

// Environment override
export function getFlag(flag: keyof typeof FEATURE_FLAGS): boolean {
  const envKey = `VITE_FF_${flag}`;
  const envValue = import.meta.env[envKey];
  if (envValue !== undefined) {
    return envValue === 'true';
  }
  return FEATURE_FLAGS[flag];
}
```

### Usage Pattern

```tsx
// src/components/viewport/NodeMesh.tsx
import { getFlag } from '@/config/featureFlags';
import { NodeMesh as EngineNodeMesh } from '@nodeprint/engine';
import { NodeMeshLegacy } from './NodeMeshLegacy';

export function NodeMesh(props: NodeMeshProps) {
  if (getFlag('USE_ENGINE_NODE_MESH')) {
    return <EngineNodeMesh {...props} />;
  }
  return <NodeMeshLegacy {...props} />;
}
```

### Gradual Rollout

1. **Dev only** — флаг включен только локально
2. **Preview** — флаг включен на preview URL
3. **Production canary** — включен для 10% пользователей
4. **Full rollout** — включен для всех
5. **Cleanup** — удалить legacy код и флаг

## Rollback Checklist per Epic

### EP05: Project Store Slices

| Step | Rollback Action |
|------|-----------------|
| 1. Scaffold created | Delete `src/stores/project/` dir |
| 2. nodesSlice extracted | Revert commit, rebuild |
| 3. Facade connected | Set `USE_SLICED_PROJECT_STORE=false` |
| 4. Legacy removed | ⚠️ No easy rollback, needs revert |

### EP09: Engine Adoption

| Step | Rollback Action |
|------|-----------------|
| 1. EngineProvider added | Remove from App.tsx |
| 2. NodeMesh switched | Set `USE_ENGINE_NODE_MESH=false` |
| 3. EdgeMesh switched | Set `USE_ENGINE_EDGE_MESH=false` |
| 4. Legacy deleted | ⚠️ Restore from git history |

## Emergency Rollback

Если production broken:

```bash
# 1. Немедленно — отключить все новые флаги
export VITE_FF_USE_ENGINE_NODE_MESH=false
export VITE_FF_USE_SLICED_PROJECT_STORE=false
pnpm build && pnpm deploy

# 2. Исследовать и фиксить
git bisect start
git bisect bad HEAD
git bisect good <last-known-good>

# 3. После фикса — включить флаги постепенно
```

## Monitoring

После каждого включения флага мониторить:
- Console errors rate
- E2E smoke test results
- User-reported issues

## Risk Matrix

| Epic | Risk Level | Mitigation |
|------|------------|------------|
| EP01-02 | Low | Только docs/tests |
| EP03 | Medium | Type compatibility |
| EP04 | Medium | Service behavior |
| EP05-06 | High | Core state management |
| EP07 | Medium | Constraint solver |
| EP08 | Medium | Admin UI |
| EP09 | High | Visual rendering |
| EP10-11 | Low | Cleanup |

---

*Document maintained by refactoring team*

# Dependency Map

**Version:** 1.0
**Date:** 2026-02-06
**ADR:** ADR-0001 Layered Architecture

## Layer Hierarchy

```
┌─────────────────────────────────────────────────────────┐
│                    COMPONENTS (L4)                       │
│  React UI: viewport, panels, layout, admin, studio      │
└────────────────────────┬────────────────────────────────┘
                         │ imports
┌────────────────────────▼────────────────────────────────┐
│              HOOKS (L3)  ←→  STORES (L3)                │
│  useProfileAdapter      │    projectStore, uiStore      │
│  useProjectAutoPersist  │    authStore, constraintStore │
└────────────────────────┬────────────────────────────────┘
                         │ imports
┌────────────────────────▼────────────────────────────────┐
│                    SERVICES (L2)                         │
│  constraintService, connectorService, skelcadClient     │
│  materialsService, projectStorage, snapService          │
└────────────────────────┬────────────────────────────────┘
                         │ imports
┌────────────────────────▼────────────────────────────────┐
│         UTILS (L1)  │  CONFIG (L1)                      │
│  axisSnap, units    │  featureFlags                     │
└────────────────────────┬────────────────────────────────┘
                         │ imports
┌────────────────────────▼────────────────────────────────┐
│   TYPES (L0)  │  CONSTANTS (L0)  │  LOCALES (L0)        │
│   Node, Edge  │  i18n keys       │  translations        │
└─────────────────────────────────────────────────────────┘
```

## Allowed Dependencies

| From ↓ \ To → | components | hooks | stores | services | utils | types | config | constants |
|---------------|:----------:|:-----:|:------:|:--------:|:-----:|:-----:|:------:|:---------:|
| **components** | ⚪ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **hooks** | ❌ | ⚪ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **stores** | ❌ | ❌ | ⚪ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **services** | ❌ | ❌ | ❌ | ⚪ | ✅ | ✅ | ✅ | ✅ |
| **utils** | ❌ | ❌ | ❌ | ❌ | ⚪ | ✅ | ❌ | ✅ |
| **types** | ❌ | ❌ | ❌ | ❌ | ❌ | ⚪ | ❌ | ❌ |
| **config** | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ⚪ | ❌ |
| **constants** | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ⚪ |

Legend:
- ✅ Allowed
- ❌ Prohibited
- ⚪ Same layer (allowed within constraints)

## Critical Rules

### 1. Services CANNOT Import Stores

```typescript
// ❌ PROHIBITED
import { useProjectStore } from '../stores/projectStore';

// ✅ Use dependency injection
export type AuthContextProvider = () => { userId: string | null };
let authContext: AuthContextProvider = () => ({ userId: null });

export function configureAuthContext(provider: AuthContextProvider) {
  authContext = provider;
}
```

### 2. Components Must Use Hooks for Complex State

```typescript
// ❌ Avoid direct store manipulation in components
const store = useProjectStore.getState();
store.addNode([0, 0, 0]);

// ✅ Use store hooks with selectors
const addNode = useProjectStore((s) => s.addNode);
addNode([0, 0, 0]);
```

### 3. Stores Can Call Services (One-Way)

```typescript
// ✅ Store calling service
const loadProfiles = async () => {
  const profiles = await profileService.fetchProfiles();
  set({ profiles, profilesLoaded: true });
};
```

### 4. Cross-Component Imports Prohibited

```typescript
// ❌ Component importing another component's internal
import { NodeMesh } from '../viewport/NodeMesh';

// ✅ Import from barrel export
import { NodeMesh } from '../viewport';
```

## Directory Structure

```
src/
├── components/           # L4 - React UI
│   ├── viewport/         # 3D rendering components
│   ├── panels/           # Side panel components
│   ├── layout/           # App layout components
│   ├── studio/           # Studio mode components
│   ├── admin/            # Admin panel
│   ├── auth/             # Authentication UI
│   ├── materials/        # Materials catalog UI
│   └── ui/               # Shared UI primitives
│
├── hooks/                # L3 - React hooks
│   ├── useProjectAutoPersist.ts
│   ├── useProfileAdapter.ts
│   └── useTranslation.ts
│
├── stores/               # L3 - Zustand stores
│   ├── projectStore.ts   # Main project state
│   ├── uiStore.ts        # UI preferences
│   ├── authStore.ts      # Authentication
│   ├── constraintStore.ts
│   └── project/
│       └── slices/       # Slice-based architecture
│
├── services/             # L2 - Business logic
│   ├── skelcadClient.ts  # Engine API
│   ├── constraintService.ts
│   ├── connectorService.ts
│   ├── materialsService.ts
│   └── [50+ services]
│
├── utils/                # L1 - Pure utilities
│   ├── axisSnap.ts
│   ├── units.ts
│   └── testBridge.ts
│
├── config/               # L1 - Configuration
│   └── featureFlags.ts
│
├── types/                # L0 - TypeScript types
│   ├── index.ts          # Node, Edge, Connector
│   ├── constraints.ts
│   ├── materials.ts
│   └── project.ts
│
├── constants/            # L0 - Constants
│   └── i18n.ts
│
└── locales/              # L0 - i18n data
    └── index.ts
```

## Enforcement

### CI Check

```bash
# Run in CI pipeline
node scripts/dependency-graph.mjs --check

# Exit code:
# 0 = No violations
# 1 = Violations found
```

### ESLint Rule

```javascript
// eslint.config.js
{
  rules: {
    'import/no-restricted-paths': ['error', {
      zones: [
        // Services cannot import stores
        {
          target: './src/services',
          from: './src/stores',
          message: 'Services cannot import stores (ADR-0001)'
        },
        // Utils cannot import services
        {
          target: './src/utils',
          from: './src/services',
          message: 'Utils cannot import services'
        }
      ]
    }]
  }
}
```

### Pre-commit Hook

```bash
# .husky/pre-commit
node scripts/dependency-graph.mjs --check || exit 1
```

## Metrics Baseline

| Metric | Value | Threshold |
|--------|-------|-----------|
| Layer violations | 0 | 0 |
| Circular dependencies | 0 | 0 |
| getState() calls in components | 3 | ≤10 |
| Total files | 268 | — |
| Cross-layer imports | 720 | — |

### Layer Distribution (as of EP11)

| Layer | Files |
|-------|-------|
| components | 133 |
| services | 61 |
| stores | 47 |
| types | 8 |
| utils | 6 |
| hooks | 4 |
| constants | 2 |
| config | 1 |
| locales | 1 |
| data | 1 |

### Performance Optimizations (EP11)

- **Temporal equality**: Shallow reference comparison (13,000x faster than JSON.stringify)
- **Auto-persist**: Reference equality change detection
- **Viewport subscriptions**: Combined selectors with `useShallow`

## Related Documents

- `docs/adr/0001-layered-architecture.md` — Architecture Decision Record
- `docs/adr/0002-store-slices.md` — Slice-based store architecture
- `docs/REFACTOR_ROLLBACK.md` — Feature flag rollout strategy
- `arch-baseline.json` — CI metrics baseline

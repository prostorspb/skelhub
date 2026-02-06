# ADR-0002: Store Slices Architecture

**Status:** Proposed
**Date:** 2026-02-06
**Decision Makers:** @alex, @claude

## Context

`projectStore.ts` (2787 строк) содержит:
- CRUD для nodes, edges, arcs, connectors, panels
- Геометрические операции (fillet, reinforcement)
- File I/O (import, export, nprint)
- Undo/redo, temporal state
- Debug API (window.nodeprintDebug)

Это нарушает Single Responsibility и делает тестирование сложным.

## Decision

Разбить store на слайсы по доменной ответственности:

```
src/stores/project/
├── types.ts           # ProjectState, Actions interfaces
├── initialState.ts    # Начальное состояние
├── slices/
│   ├── nodesSlice.ts       # addNode, deleteNode, moveNode
│   ├── edgesSlice.ts       # addEdge, deleteEdge, splitEdge
│   ├── arcsSlice.ts        # addArc, deleteArc, updateArc
│   ├── connectorsSlice.ts  # connector CRUD
│   ├── panelsSlice.ts      # panel operations
│   ├── constraintsSlice.ts # constraints management
│   ├── profilesSlice.ts    # rod profiles
│   ├── patternsSlice.ts    # pattern operations
│   ├── skeletonSlice.ts    # skeleton/mesh
│   └── reinforcementsSlice.ts
├── effects/
│   ├── fileIoEffects.ts    # import/export side effects
│   ├── nprintEffects.ts    # nprint format operations
│   └── persistEffects.ts   # auto-save logic
├── selectors.ts       # Мемоизированные селекторы
├── hooks.ts           # useNodes, useEdges, etc.
└── index.ts           # Facade для обратной совместимости
```

### Slice Contract

Каждый slice экспортирует:
```typescript
export interface NodesSlice {
  nodes: Node[];
  addNode: (pos: Vec3) => string;
  deleteNode: (id: string) => void;
  moveNode: (id: string, pos: Vec3) => void;
}

export const createNodesSlice: StateCreator<
  ProjectState,
  [],
  [],
  NodesSlice
> = (set, get) => ({...});
```

### Facade Pattern

Старый API сохраняется через facade:
```typescript
// src/stores/projectStore.ts (facade)
export const useProjectStore = create<ProjectState>()(
  temporal(
    persist(
      (...args) => ({
        ...createNodesSlice(...args),
        ...createEdgesSlice(...args),
        // ... остальные slices
      }),
      { name: 'nodeprint-project' }
    )
  )
);
```

## Reference Implementation

`packages/engine/src/stores/slices/` уже содержит рабочую slice-архитектуру:
- nodesSlice.ts (2219 строк → образец)
- edgesSlice.ts
- connectorsSlice.ts
- profilesSlice.ts
- reinforcementsSlice.ts

## Consequences

### Positive
- Каждый slice тестируется изолированно
- Легче понять и поддерживать
- Проще интегрировать с engine

### Negative
- Больше файлов
- Cross-slice операции требуют координации

## Migration Strategy

1. Создать scaffolding без изменения поведения
2. Вынести slice с тестами
3. Проверить characterization tests
4. Повторить для следующего slice

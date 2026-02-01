# CLAUDE.md

## Проект

**@nodeprint/engine** — ядро редактора каркасных 3D-структур для NodePrint.

Часть monorepo NodePrint (`packages/engine`).

**Стек:** React + TypeScript + Three.js (R3F) + Zustand

---

## Команды

```bash
# Из root монорепо:
pnpm --filter @nodeprint/engine build    # Сборка
pnpm --filter @nodeprint/engine dev      # Watch режим
pnpm --filter @nodeprint/engine typecheck # Проверка типов

# Или из packages/engine:
pnpm build
pnpm dev
```

---

## Структура

```
src/
├── index.ts                # Main entry point
├── context/
│   ├── EngineProvider.tsx  # React context provider + hooks
│   └── index.ts
├── stores/
│   ├── slices/
│   │   ├── nodesSlice.ts       # Node CRUD
│   │   ├── edgesSlice.ts       # Edge CRUD
│   │   ├── reinforcementsSlice.ts  # Reinforcement groups
│   │   ├── uiSlice.ts          # UI state (tool, selection, grid)
│   │   └── index.ts
│   ├── createProjectStore.ts   # Factory for project store
│   ├── createUIStore.ts        # Factory for UI store
│   └── index.ts
├── components/
│   ├── viewport/
│   │   ├── ReinforcementTool.tsx  # E-Rail edge reinforcement controls
│   │   └── index.ts
│   └── index.ts
├── hooks/
│   └── index.ts               # Re-exports context hooks
└── services/
    └── index.ts               # Pure services (no store deps)
```

---

## Ключевые паттерны

### 1. Vanilla Store + Factory

```typescript
// Создание изолированного store
const store = createProjectStore({
  nodes: { ... },
  edges: { ... },
});

// Использование вне React
store.getState().addNode([0, 0, 0]);
store.subscribe((state) => console.log(state));
```

### 2. Context Provider (Dependency Injection)

```tsx
// Оборачиваем приложение в провайдер
<EngineProvider initialProject={...} initialUI={...}>
  <YourEditor />
</EngineProvider>

// Компоненты используют hooks из контекста
function YourEditor() {
  const nodes = useEngineProject((s) => s.nodes);
  const activeTool = useEngineUI((s) => s.activeTool);
}
```

### 3. Slices (модульное состояние)

```typescript
// Каждый slice — независимый модуль
type ProjectState = NodesSlice & EdgesSlice & ReinforcementsSlice;

// Слайсы можно комбинировать
export function createProjectStore() {
  return createStore<ProjectState>()((...args) => ({
    ...createNodesSlice(...args),
    ...createEdgesSlice(...args),
    ...createReinforcementsSlice(...args),
  }));
}
```

---

## Hooks

| Hook | Описание |
|------|----------|
| `useEngine()` | Возвращает оба store напрямую |
| `useEngineProject(selector)` | Селектор для project state |
| `useEngineUI(selector)` | Селектор для UI state |
| `useProjectStore()` | Сырой vanilla store |
| `useUIStoreRaw()` | Сырой vanilla UI store |

---

## Компоненты

### Viewport Components

| Компонент | Описание |
|-----------|----------|
| `NodeMesh` | 3D узел (вершина) с выделением и взаимодействием |
| `EdgeMesh` | 3D ребро (стержень) с wireframe и 3D режимами |
| `ReinforcementTool` | E-Rail controls для усиления рёбер |

### Panel Components

| Компонент | Описание |
|-----------|----------|
| `ReinforcementPanel` | Панель управления режимом усиления рёбер |

---

## Зависимости

**Peer Dependencies:**
- react >= 18.0.0
- react-dom >= 18.0.0
- three >= 0.150.0
- @react-three/fiber >= 8.0.0
- @react-three/drei >= 9.0.0
- zustand >= 4.0.0

**Dependencies:**
- @nodeprint/types
- @nodeprint/geometry

---

## Принципы

1. **Изоляция** — компоненты не импортируют stores напрямую
2. **Чистые сервисы** — функции без store зависимостей
3. **Композиция** — slices можно комбинировать и расширять
4. **Типобезопасность** — строгий TypeScript

---

## Связанные проекты

| Проект | Путь | Описание |
|--------|------|----------|
| **nodeprint** | `C:\Users\prost\works\nodeprint` | Полное приложение |
| **skel-engine** | `C:\Users\prost\works\skel-engine` | Минимальный редактор |

---

## Миграция компонентов

При переносе компонента из nodeprint в engine:

1. Замени прямые импорты stores на context hooks:
   ```typescript
   // До
   import { useProjectStore } from '../../stores/projectStore';
   const nodes = useProjectStore((s) => s.nodes);

   // После
   import { useEngineProject } from '../../context';
   const nodes = useEngineProject((s) => s.nodes);
   ```

2. Удали зависимости от app-specific кода (auth, materials, etc.)

3. Экспортируй из `components/index.ts`

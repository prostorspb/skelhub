# Архитектура переиспользования кода между skel-engine и NodePrint

## Текущая проблема

Компоненты skel-engine жёстко связаны со stores через прямой импорт:

```typescript
// ❌ Текущий подход - жёсткая связь
import { useProjectStore } from '../../stores/projectStore';
import { useUIStore } from '../../stores/uiStore';

export function ReinforcementTool() {
  const nodes = useProjectStore((s) => s.nodes);  // Всегда skel-engine store!
  // ...
}
```

При импорте компонента в NodePrint, он использует stores из skel-engine, а не из NodePrint.

---

## Предлагаемая архитектура

### Структура пакетов

```
works/
├── nodeprint/
│   ├── packages/
│   │   ├── types/        # @nodeprint/types (базовые типы)
│   │   ├── geometry/     # @nodeprint/geometry (3D математика)
│   │   └── engine/       # @nodeprint/engine (НОВЫЙ - ядро редактора)
│   ├── src/              # NodePrint app (auth, admin, materials, cloud)
│   └── pnpm-workspace.yaml
│
└── skel-engine/          # Минимальное приложение (использует @nodeprint/engine)
```

### Пакет @nodeprint/engine

```
packages/engine/
├── src/
│   ├── stores/
│   │   ├── slices/
│   │   │   ├── nodesSlice.ts       # Логика узлов
│   │   │   ├── edgesSlice.ts       # Логика рёбер
│   │   │   ├── connectorsSlice.ts  # Логика коннекторов
│   │   │   ├── constraintsSlice.ts # Логика ограничений
│   │   │   └── uiSlice.ts          # UI состояние
│   │   ├── createProjectStore.ts   # Factory для project store
│   │   ├── createUIStore.ts        # Factory для UI store
│   │   └── index.ts
│   │
│   ├── context/
│   │   ├── EngineProvider.tsx      # Главный провайдер
│   │   ├── ProjectContext.tsx      # Контекст проекта
│   │   ├── UIContext.tsx           # Контекст UI
│   │   └── hooks.ts                # useEngine, useEngineProject, useEngineUI
│   │
│   ├── components/
│   │   ├── Frame/                  # Compound components
│   │   │   ├── Root.tsx
│   │   │   ├── Viewport.tsx
│   │   │   ├── Toolbar.tsx
│   │   │   └── index.ts
│   │   ├── viewport/               # 3D компоненты
│   │   │   ├── NodeMesh.tsx
│   │   │   ├── EdgeMesh.tsx
│   │   │   ├── ReinforcementTool.tsx
│   │   │   └── ...
│   │   └── panels/
│   │       ├── SkeletonPanel.tsx
│   │       ├── RodsPanel.tsx
│   │       └── ...
│   │
│   ├── hooks/
│   │   ├── useFrameEditor.ts       # Headless hook для редактора
│   │   ├── useSnapSystem.ts        # Система привязок
│   │   ├── useConstraints.ts       # Система ограничений
│   │   └── useReinforcement.ts     # Усиление рёбер
│   │
│   ├── services/                   # Чистые сервисы (без store зависимостей)
│   │   ├── reinforceEdgeService.ts
│   │   ├── snapService.ts
│   │   ├── patternService.ts
│   │   └── ...
│   │
│   └── index.ts                    # Public API
│
├── package.json
└── tsconfig.json
```

---

## Ключевые паттерны

### 1. Vanilla Store + Factory Pattern

```typescript
// packages/engine/src/stores/createProjectStore.ts
import { createStore } from 'zustand/vanilla';
import { createNodesSlice, type NodesSlice } from './slices/nodesSlice';
import { createEdgesSlice, type EdgesSlice } from './slices/edgesSlice';

export type ProjectState = NodesSlice & EdgesSlice;

export const createProjectStore = (initialState?: Partial<ProjectState>) =>
  createStore<ProjectState>()((...args) => ({
    ...createNodesSlice(...args),
    ...createEdgesSlice(...args),
    ...initialState,
  }));

export type ProjectStore = ReturnType<typeof createProjectStore>;
```

### 2. Context Provider

```typescript
// packages/engine/src/context/EngineProvider.tsx
import { createContext, useContext, useRef, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { createProjectStore, type ProjectStore, type ProjectState } from '../stores';
import { createUIStore, type UIStore, type UIState } from '../stores';

interface EngineContextValue {
  projectStore: ProjectStore;
  uiStore: UIStore;
}

const EngineContext = createContext<EngineContextValue | null>(null);

interface EngineProviderProps {
  children: ReactNode;
  initialProject?: Partial<ProjectState>;
  initialUI?: Partial<UIState>;
}

export function EngineProvider({ children, initialProject, initialUI }: EngineProviderProps) {
  const storesRef = useRef<EngineContextValue>();

  if (!storesRef.current) {
    storesRef.current = {
      projectStore: createProjectStore(initialProject),
      uiStore: createUIStore(initialUI),
    };
  }

  return (
    <EngineContext.Provider value={storesRef.current}>
      {children}
    </EngineContext.Provider>
  );
}

// Хуки для доступа
export function useEngine() {
  const ctx = useContext(EngineContext);
  if (!ctx) throw new Error('useEngine must be within EngineProvider');
  return ctx;
}

export function useEngineProject<T>(selector: (s: ProjectState) => T): T {
  const { projectStore } = useEngine();
  return useStore(projectStore, selector);
}

export function useEngineUI<T>(selector: (s: UIState) => T): T {
  const { uiStore } = useEngine();
  return useStore(uiStore, selector);
}
```

### 3. Компоненты используют context hooks

```typescript
// packages/engine/src/components/viewport/ReinforcementTool.tsx
import { useEngineProject, useEngineUI } from '../../context';

export function ReinforcementTool() {
  // ✅ Использует stores из контекста, а не импортированные
  const nodes = useEngineProject((s) => s.nodes);
  const edges = useEngineProject((s) => s.edges);
  const activeTool = useEngineUI((s) => s.activeTool);
  const reinforceEdge = useEngineProject((s) => s.reinforceEdge);

  // ... остальная логика
}
```

### 4. Compound Components (по образцу Radix UI)

```typescript
// packages/engine/src/components/Frame/index.tsx
import { Root } from './Root';
import { Viewport } from './Viewport';
import { Toolbar } from './Toolbar';
import { Panel } from './Panel';

export const Frame = {
  Root,      // Оборачивает в EngineProvider
  Viewport,  // 3D Canvas
  Toolbar,   // Панель инструментов
  Panel,     // Боковая панель
};
```

---

## Использование в приложениях

### skel-engine (минимальная версия)

```typescript
// skel-engine/src/App.tsx
import { Frame } from '@nodeprint/engine';
import { SkeletonPanel, RodsPanel } from '@nodeprint/engine/components';

function App() {
  return (
    <Frame.Root>
      <div className="layout">
        <Frame.Toolbar />
        <Frame.Viewport />
        <Frame.Panel>
          <SkeletonPanel />
          <RodsPanel />
        </Frame.Panel>
      </div>
    </Frame.Root>
  );
}
```

### NodePrint (полная версия с расширениями)

```typescript
// nodeprint/src/App.tsx
import { EngineProvider, Frame } from '@nodeprint/engine';
import { AuthProvider } from './providers/AuthProvider';
import { MaterialsProvider } from './providers/MaterialsProvider';
import { AdminPanel } from './components/admin/AdminPanel';
import { CloudSync } from './components/cloud/CloudSync';

function App() {
  return (
    <AuthProvider>
      <MaterialsProvider>
        {/* Можно передать расширенный initial state */}
        <EngineProvider initialProject={loadedProject}>
          <Frame.Root>
            <Layout>
              <Frame.Toolbar>
                <CloudSync />  {/* NodePrint-specific */}
              </Frame.Toolbar>
              <Frame.Viewport />
              <Sidebar>
                <AdminPanel />  {/* NodePrint-specific */}
              </Sidebar>
            </Layout>
          </Frame.Root>
        </EngineProvider>
      </MaterialsProvider>
    </AuthProvider>
  );
}
```

### NodePrint расширяет stores

```typescript
// nodeprint/src/stores/extendedProjectStore.ts
import { createProjectStore, type ProjectState } from '@nodeprint/engine';

// Расширяем базовый state
interface ExtendedProjectState extends ProjectState {
  // NodePrint-specific
  cloudSyncStatus: 'synced' | 'pending' | 'error';
  lastSyncedAt: number | null;
}

// Создаём расширенный store
export const createExtendedProjectStore = (initial?: Partial<ExtendedProjectState>) => {
  const baseStore = createProjectStore(initial);

  // Добавляем дополнительные методы
  return {
    ...baseStore,
    getState: () => ({
      ...baseStore.getState(),
      cloudSyncStatus: 'synced' as const,
      lastSyncedAt: null,
    }),
    syncToCloud: async () => {
      // NodePrint-specific logic
    },
  };
};
```

---

## План миграции

### Фаза 1: Подготовка (1-2 дня)

1. Создать `packages/engine/` в nodeprint monorepo
2. Настроить `package.json` и `tsconfig.json`
3. Добавить в `pnpm-workspace.yaml`

### Фаза 2: Stores (2-3 дня)

1. Выделить slices из `projectStore.ts`:
   - `nodesSlice.ts`
   - `edgesSlice.ts`
   - `connectorsSlice.ts`
   - `constraintsSlice.ts`
   - `reinforcementsSlice.ts`

2. Создать `createProjectStore` factory
3. Создать `createUIStore` factory
4. Создать `EngineProvider` с context hooks

### Фаза 3: Компоненты (3-5 дней)

1. Перенести viewport компоненты в engine:
   - `NodeMesh`, `EdgeMesh`, `ConnectorMesh`
   - `ReinforcementTool`, `DimensionTool`
   - `GroundPlane`, `GridSystem`

2. Заменить прямые импорты stores на context hooks:
   ```typescript
   // До
   import { useProjectStore } from '../../stores/projectStore';

   // После
   import { useEngineProject } from '../../context';
   ```

3. Перенести панели: `SkeletonPanel`, `RodsPanel`, `ExportPanel`

### Фаза 4: Сервисы (1-2 дня)

1. Перенести чистые сервисы (они уже без store зависимостей):
   - `reinforceEdgeService.ts`
   - `snapService.ts`
   - `patternService.ts`
   - `constraintService.ts`

### Фаза 5: Интеграция (2-3 дня)

1. Обновить skel-engine для использования `@nodeprint/engine`
2. Обновить nodeprint для использования `@nodeprint/engine`
3. Удалить дублирующийся код
4. Тестирование обоих приложений

### Фаза 6: Документация (1 день)

1. Обновить CLAUDE.md в обоих проектах
2. Написать README для @nodeprint/engine
3. Примеры использования

---

## Преимущества новой архитектуры

| Аспект | Было | Стало |
|--------|------|-------|
| **Переиспользование** | Копирование файлов | npm пакет |
| **Синхронизация** | Ручная | Автоматическая через pnpm |
| **Stores** | Жёсткая связь | Dependency Injection |
| **Тестирование** | Сложно изолировать | Каждый тест — свой store |
| **Расширяемость** | Форк и модификация | Композиция и провайдеры |

---

## Примерный timeline

| Фаза | Описание | Дней |
|------|----------|------|
| 1 | Подготовка пакета | 1-2 |
| 2 | Миграция stores | 2-3 |
| 3 | Миграция компонентов | 3-5 |
| 4 | Миграция сервисов | 1-2 |
| 5 | Интеграция | 2-3 |
| 6 | Документация | 1 |
| **Итого** | | **10-16 дней** |

---

## Альтернативы (если не делать полную миграцию)

### Вариант A: Простой sync скрипт (текущее решение)

```bash
pnpm sync:engine  # Копирует файлы из skel-engine
```

**Плюсы:** Быстро, не требует рефакторинга
**Минусы:** Ручная синхронизация, возможны конфликты

### Вариант B: Git submodule

```bash
git submodule add ../skel-engine packages/skel-engine
```

**Плюсы:** Версионирование, атомарные обновления
**Минусы:** Сложность Git workflow, та же проблема со stores

### Вариант C: Полная архитектура (рекомендуется)

Описана выше. Требует времени, но решает проблему правильно.

---

## Рекомендация

Начать с **Варианта A** (sync скрипт) для быстрого решения текущих задач, параллельно планировать **Вариант C** (полная архитектура) как стратегическую цель.

---

## Статус реализации (2026-02-01)

### Выполнено (Фаза 1-3)

1. **Создан пакет `@nodeprint/engine`** в `packages/engine/`:
   - `package.json` с peer dependencies
   - `tsconfig.json` с поддержкой JSX
   - Экспорты: `/stores`, `/context`, `/components`, `/hooks`, `/services`

2. **Store Slices**:
   - `nodesSlice.ts` — CRUD операции для узлов
   - `edgesSlice.ts` — CRUD операции для рёбер
   - `connectorsSlice.ts` — коннекторы и конфигурация
   - `profilesSlice.ts` — профили стержней
   - `reinforcementsSlice.ts` — группы усиления рёбер
   - `uiSlice.ts` — состояние UI (module, tool, selection, fillet, reinforce)

3. **Store Factories**:
   - `createProjectStore()` — vanilla store для проекта
   - `createUIStore()` — vanilla store для UI

4. **EngineProvider**:
   - React context с dependency injection
   - `useEngineProject(selector)` — селектор для project state
   - `useEngineUI(selector)` — селектор для UI state
   - `useProjectStore()` / `useUIStoreRaw()` — raw store access

5. **Viewport Components** (мигрированы с context hooks):
   - `NodeMesh` — 3D узел
   - `EdgeMesh` — 3D ребро (wireframe + 3D режимы)
   - `ReinforcementTool` — E-Rail controls

6. **Panel Components**:
   - `ReinforcementPanel` — панель режима усиления

### Следующие шаги

- Мигрировать сервисы (snapService, constraintService)
- Обновить skel-engine для использования @nodeprint/engine
- Добавить GroundPlane после упрощения зависимостей

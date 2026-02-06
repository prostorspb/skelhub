# NodePrint - Project State

## Описание проекта

NodePrint — веб-приложение для проектирования каркасных 3D-структур из стержней и 3D-печатных коннекторов. React + TypeScript + Three.js + Zustand.

## Текущее состояние

**Статус:** Рефакторинг завершён (EP01-EP10)
**Последнее обновление:** 2026-02-06

### Результаты рефакторинга

| Metric | Before | After | Change |
|--------|--------|-------|--------|
| Total monolith lines | 11,469 | 807 | **-93%** |
| projectStore.ts | 2,788 | 256 | -91% |
| uiStore.ts | 1,005 | 132 | -87% |
| MaterialsTab.tsx | 5,932 | 397 | -93% |
| materialsService.ts | 1,744 | 22 | -99% |
| Arch violations | 1 | 0 | ✅ |
| getState() in UI | 8 | 4 | -50% |
| TypeScript errors | 6 | 0 | ✅ |

### Созданные структуры

- **14 slices** в projectStore (nodes, edges, arcs, connectors, panels, constraints, etc.)
- **18 slices** в uiStore (navigation, tool, selection, preferences, etc.)
- **22 компонента** в materials admin
- **11 модулей** в materialsService
- **useMaterialsAdminController** - централизованный controller hook
- **importExportService** - reusable import/export функции

### Завершённые эпики

- EP01: Guardrails (ADR, lint rules, CI)
- EP02: Safety Net (characterization tests)
- EP03: Canonical Types (type policy, compat layer)
- EP04: Services Decomposition (skelcadClient, materialsService)
- EP05: Project Store Slices
- EP06: UI Store Slices
- EP07: MaterialsTab Decomposition
- EP08: Controller & Services (useMaterialsAdminController)
- EP09: Fix TypeScript Errors
- EP10: Commit & Cleanup

## Особенности взаимодействия

### Правила рефакторинга (НЕПЕРЕГОВОРНЫЕ)

1. **Инкрементально** — никакого Big Bang
2. **Сначала тесты** — characterization tests перед переносом
3. **Facade/adapter** — сохранять публичный API
4. **services ≠→ stores** — строгое направление зависимостей
5. **Один source of truth** — типы из packages/types
6. **Обратимость** — каждый шаг rollback-friendly

### Workflow (каждый шаг)

1. Baseline — `pnpm arch:metrics`
2. Safety Net — тесты текущего поведения
3. Refactor — минимальный атомарный перенос
4. Verify — `pnpm lint && pnpm test:run`
5. Report — что изменил, риски, следующий шаг

## Ключевые решения

### ADR Documents

- `docs/adr/0001-layered-architecture.md` — слоёная архитектура
- `docs/adr/0002-store-slices.md` — slice-based stores
- `docs/adr/0003-engine-adoption.md` — переход на @nodeprint/engine

### Feature Flags

`src/config/featureFlags.ts` — для безопасного rollout:
- `USE_SLICED_PROJECT_STORE`
- `USE_ENGINE_NODE_MESH`
- и др.

## Ключевые файлы

| Файл | Описание |
|------|----------|
| `refactoring.md` | Мастер-план рефакторинга |
| `docs/ARCH_BASELINE.md` | Зафиксированные метрики |
| `docs/REFACTOR_ROLLBACK.md` | Стратегия отката |
| `.cli-manager/todo.md` | Задачи по эпикам |
| `arch-baseline.json` | JSON метрики для CI |

## История изменений

- 2026-02-06: EP09 Engine Adoption начат
  - NPREF-901: EngineProvider интегрирован в App.tsx
  - NPREF-902: EngineSwitcher создан для NodeMesh/EdgeMesh/ReinforcementTool
  - Feature flags: USE_ENGINE_PROVIDER, USE_ENGINE_NODE_MESH, etc.
  - Engine package обновлён с экспортами компонентов
- 2026-02-06: EP07 Constraint Refactor завершён
  - constraintOrchestrator.ts создан (unified API)
  - constraintSolver.ts декомпозирован (182→60 lines)
  - docs/CONSTRAINT_API.md создан
  - 13 benchmark тестов добавлено
  - UI компоненты мигрированы на orchestrator
  - 218 unit tests passing
- 2026-02-06: Рефакторинг завершён (EP01-EP06)
  - Commit 6a8d67d: EP08-EP09 изменения
  - 93% сокращение монолитного кода
  - 0 TypeScript errors
  - 0 architectural violations
  - 205 unit tests passing
- 2026-02-06: Подготовка к рефакторингу
  - Созданы ADR документы
  - Зафиксирован baseline
  - Создан arch-metrics.mjs
  - Добавлены featureFlags
  - Обновлён eslint.config.js с правилами границ
- 2026-01-22: Проект добавлен в систему управления

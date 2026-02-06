# NodePrint Refactoring Tasks

## EP01 - Guardrails (Sprint 1)

- [x] @claude ADR-пакет по слоям и миграции #priority:high
  - [x] docs/adr/0001-layered-architecture.md
  - [x] docs/adr/0002-store-slices.md
  - [x] docs/adr/0003-engine-adoption.md

- [x] @claude Скрипт архитектурных метрик #priority:high
  - [x] scripts/arch-metrics.mjs создан
  - [x] Добавлена команда `pnpm arch:metrics`
  - [x] Добавлена команда `pnpm arch:check`

- [x] @claude Lint-правила на границы слоев #priority:high
  - [x] eslint.config.js создан (flat config)
  - [x] Правило services → stores (ERROR) ✅ ловит skelcadClient
  - [x] Правило getState() в components (WARNING)
  - [x] Правила complexity, max-lines-per-function
  - [ ] import/no-cycle (отложено — нужен eslint-plugin-import)

- [x] @claude CI quality gate для архитектуры #priority:medium
  - [x] .github/workflows/quality-gate.yml создан
  - [x] Jobs: arch-check, lint, typecheck, unit-tests, build
  - [x] PR comments с метриками

- [x] @claude Baseline-отчет до рефакторинга #priority:high
  - [x] docs/ARCH_BASELINE.md обновлён
  - [x] arch-baseline.json сгенерирован
  - [x] Метрики: 11,469 строк, 1 violation, 8 getState()

- [x] @claude Rollback/feature-flag политика #priority:medium
  - [x] docs/REFACTOR_ROLLBACK.md создан
  - [x] src/config/featureFlags.ts создан
  - [x] Стратегия отката документирована

- [ ] @claude Установить ESLint зависимости #priority:high #completed:2026-02-06
  - [x] eslint, @eslint/js, @typescript-eslint/* установлены
  - [x] eslint-plugin-react, eslint-plugin-react-hooks установлены

## EP01 Status: 90% Complete

**Оставшиеся задачи:**
- [ ] Исправить существующие ESLint errors (25 errors)
  - 1 архитектурное нарушение (skelcadClient → authStore) → EP04
  - ~10 react-hooks/rules-of-hooks
  - ~14 no-case-declarations

## EP02 - Safety Net (Sprint 2-3)

- [x] @claude Characterization tests для graph-операций #priority:critical #completed:2026-02-06
  - [x] tests/unit/stores/projectStore.graph.test.ts (25 tests)
  - [x] Покрыть add/delete/move node/edge
  - [x] Проверить инварианты целостности графа

- [x] @claude Characterization tests для fillet/reinforcement #priority:critical #completed:2026-02-06
  - [x] tests/unit/stores/projectStore.geometry.test.ts (13 tests)
  - [x] Покрыть applyFillet, applyFilletBetweenEdges
  - [x] Golden-снимки количества сущностей до/после
  - [x] Зафиксировано: L-corner создаёт 2 arcs (не 1)

- [x] @claude Contract tests import/export/NPrint #priority:high #completed:2026-02-06
  - [x] tests/unit/services/nprint.contract.test.ts (19 tests)
  - [x] Round-trip .nprint не теряет обязательные поля
  - [x] JSON import/export обратно совместим

- [ ] @claude Test harness для packages/engine #priority:medium
  - [ ] packages/engine/vitest.config.ts
  - [ ] Smoke-тесты store/context

- [x] @claude Coverage rules расширены на stores #priority:medium #completed:2026-02-06
  - [x] Обновить vitest.config.ts — добавить stores/**

## EP02 Status: 80% Complete

**Результаты:**
- 57 новых characterization tests (38 stores + 19 nprint)
- Зафиксировано реальное поведение fillet
- Mock для sharp/@xenova/transformers добавлен

## EP03 - Canonical Types (Sprint 3-4)

- [ ] @claude Политика "single source of truth" для типов #priority:high
  - [ ] Документ TYPE_POLICY.md
  - [ ] Канонический источник: packages/types

- [ ] @claude Compat-слой типов для мягкой миграции #priority:high
  - [ ] src/types/compat.ts
  - [ ] @deprecated алиасы

- [ ] @claude Унификация CoreConfig модели #priority:high
  - [ ] Убрать конфликт shape/type в connectors

- [ ] @claude Миграция src/services на @nodeprint/types #priority:medium

- [ ] @claude Миграция store/components на канонические типы #priority:medium

## EP04 - Services Decomposition (Sprint 5-6)

- [ ] @claude Разделение materialsService на модули #priority:high
  - [ ] src/services/materials/profilesApi.ts
  - [ ] src/services/materials/productsApi.ts
  - [ ] src/services/materials/domainsApi.ts
  - [ ] src/services/materials/client.ts
  - [ ] src/services/materials/mappers.ts

- [ ] @claude MaterialsRepository интерфейс #priority:high

- [ ] @claude Decouple SkelcadClient от useAuthStore #priority:critical
  - [ ] Auth context через provider/interceptor

## EP05 - Project Store Slices (Sprint 7-8)

- [ ] @claude Scaffolding src/stores/project/* #priority:high
  - [ ] src/stores/project/types.ts
  - [ ] src/stores/project/initialState.ts
  - [ ] src/stores/project/slices/

- [ ] @claude Вынос nodes/edges/arcs/connectors slice #priority:high

- [ ] @claude Вынос file I/O и import/export в effects #priority:medium

- [ ] @claude Legacy facade useProjectStore #priority:high

## EP06-EP11 - (Later Sprints)

Детальные задачи будут добавлены после завершения EP01-EP05.

---

## Completed

<!-- Выполненные задачи переносятся сюда -->

---

## Notes

- Каждый этап начинается только после завершения предыдущего
- Definition of Done: build green, tests green, no new violations
- Rollback точки после каждого атомарного изменения

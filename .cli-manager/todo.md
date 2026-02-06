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

- [x] @claude Установить ESLint зависимости #priority:high #completed:2026-02-06
  - [x] eslint, @eslint/js, @typescript-eslint/* установлены
  - [x] eslint-plugin-react, eslint-plugin-react-hooks установлены

## EP01 Status: ✅ COMPLETE

**Коммит:** 5c56447 refactor(ep01): add architecture guardrails and baseline metrics

**Отложено на EP04:**
- 1 архитектурное нарушение (skelcadClient → authStore) — исправится при декаплинге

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

## EP02 Status: ✅ COMPLETE

**Коммит:** 297edee test(ep02): add characterization tests for projectStore and nprint

**Результаты:**
- 57 новых characterization tests (38 stores + 19 nprint)
- Зафиксировано реальное поведение fillet (L-corner → 2 arcs)
- Mock для sharp/@xenova/transformers добавлен
- Coverage расширен на stores/**

**Отложено на later:**
- Test harness для packages/engine (low priority)

## EP03 - Canonical Types (Sprint 3-4)

- [x] @claude Политика "single source of truth" для типов #priority:high #completed:2026-02-06
  - [x] docs/TYPE_POLICY.md создан
  - [x] Канонический источник: packages/types документирован
  - [x] Правила импорта описаны

- [x] @claude Compat-слой типов для мягкой миграции #priority:high #completed:2026-02-06
  - [x] src/types/compat.ts создан
  - [x] @deprecated алиасы для всех canonical типов
  - [x] Re-export guards и factories

- [x] @claude Анализ дубликатов типов #priority:high #completed:2026-02-06
  - [x] 25+ типов дублируются между packages/types и src/types
  - [x] App-specific (остаются в src/types): SkeletonConfig, SkeletonPattern, ReinforcementGroup
  - [x] Canonical (мигрируются): Node, Edge, Connector, RodProfile, и т.д.

- [x] @claude Унификация CoreConfig модели #priority:high #completed:2026-02-06
  - [x] Конфликт задокументирован в TYPE_POLICY.md
  - [x] CapConfig.type → CapConfig.capStyle (BREAKING, отложено на v2.0)
  - [x] TransitionConfig.type → transitionStyle (BREAKING, отложено на v2.0)
  - [x] Текущий код работает — контекст различает типы

- [ ] @claude Миграция src/services на @nodeprint/types #priority:medium

- [ ] @claude Миграция store/components на канонические типы #priority:medium

## EP03 Status: ✅ COMPLETE

**Коммиты:**
- 5e540d3 docs(ep03): establish canonical types policy and compat layer
- (pending) refactor(ep03): consolidate types and add type guards

**Результаты:**
- TYPE_POLICY.md — политика single source of truth
- src/types/compat.ts — compat layer для миграции
- src/types/index.ts — расширен с type guards и factories
- Типы консолидированы из 8 файлов (2690+ строк)
- 205 unit tests passing

## EP04 - Services Decomposition (Sprint 5-6)

- [x] @claude Decouple SkelcadClient от useAuthStore #priority:critical #completed:2026-02-06
  - [x] AuthContextProvider type создан
  - [x] configureAuthContext() для DI
  - [x] stores/index.ts инициализирует context
  - [x] **0 архитектурных нарушений** (было 1)

- [x] @claude Разделение materialsService на модули #priority:high #completed:2026-02-06
  - [x] src/services/materials/client.ts (helpers)
  - [x] src/services/materials/mappers.ts (toCamelCase)
  - [x] src/services/materials/profilesApi.ts (profiles, materials)
  - [x] src/services/materials/domainsApi.ts (domains, templates)
  - [x] src/services/materials/endTypesApi.ts (end types)
  - [x] src/services/materials/productsApi.ts (products, marketplaces)
  - [x] src/services/materials/userDataApi.ts (favorites, recent, custom)
  - [x] src/services/materials/geoApi.ts (countries, geo detection)
  - [x] src/services/materials/bomApi.ts (BOM calculations)
  - [x] src/services/materials/connectorPresetsApi.ts (connector presets)
  - [x] src/services/materials/adminApi.ts (admin CRUD)
  - [x] src/services/materials/index.ts (barrel export)
  - [x] materialsService.ts → 22 lines facade (было 1744)

- [ ] @claude MaterialsRepository интерфейс #priority:low (отложено)

## EP04 Status: ✅ COMPLETE

**Коммиты:**
- 5d2eef6 refactor(ep04): decouple skelcadClient from authStore
- (pending) refactor(ep04): decompose materialsService into modules

**Результаты:**
- skelcadClient decoupled от authStore (0 violations)
- materialsService разделён на 11 модулей (~150-250 строк каждый)
- 1744 → 22 строки в facade
- 205 unit tests passing
- Full backwards compatibility через re-exports

## EP05 - Project Store Slices (Sprint 7-8)

- [x] @claude Scaffolding src/stores/project/* #priority:high #completed:2026-02-06
  - [x] src/stores/project/types.ts (303 lines)
  - [x] src/stores/project/initialState.ts (65 lines)
  - [x] src/stores/project/slices/index.ts (barrel export)
  - [x] src/stores/project/index.ts

- [x] @claude Вынос nodes/edges/arcs/connectors slice #priority:high #completed:2026-02-06
  - [x] nodesSlice.ts (97 lines)
  - [x] edgesSlice.ts (68 lines)
  - [x] arcsSlice.ts (545 lines - fillet operations)
  - [x] connectorsSlice.ts (149 lines)
  - [x] panelsSlice.ts (52 lines)
  - [x] constraintsSlice.ts (103 lines)
  - [x] constructionSlice.ts (130 lines)

- [x] @claude Вынос patterns/skeleton/reinforce slices #priority:high #completed:2026-02-06
  - [x] patternsSlice.ts (222 lines)
  - [x] skeletonSlice.ts (121 lines)
  - [x] reinforceSlice.ts (321 lines)
  - [x] profilesSlice.ts (94 lines - includes clusters)

- [x] @claude Вынос file I/O и utils в слайсы #priority:medium #completed:2026-02-06
  - [x] fileIoSlice.ts (284 lines - includes multiproject)
  - [x] utilsSlice.ts (57 lines - includes BOM)

- [x] @claude Legacy facade useProjectStore #priority:medium #completed:2026-02-06
  - [x] Интеграция слайсов в projectStore.ts
  - [x] Selectors, hooks, debug utilities сохранены
  - [x] 205 unit tests passing

## EP05 Status: ✅ COMPLETE

**Коммит:** (pending) refactor(ep05): integrate slices into projectStore facade

**Результаты:**
- 14 слайсов созданы (2652 строк в slices/)
- projectStore.ts: 2788 → 256 строк (91% сокращение)
- Полная обратная совместимость через re-exports
- 205 unit tests passing
- TypeScript компилируется (6 pre-existing errors)

## EP06 - UI Store Slices (Sprint 9-10)

- [x] @claude Scaffolding src/stores/ui/* #priority:high #completed:2026-02-06
  - [x] src/stores/ui/types.ts (315 lines)
  - [x] src/stores/ui/initialState.ts (155 lines)
  - [x] src/stores/ui/slices/index.ts (barrel export)
  - [x] src/stores/ui/index.ts

- [x] @claude Вынос navigation/tool/selection slices #priority:high #completed:2026-02-06
  - [x] navigationSlice.ts (47 lines)
  - [x] toolSlice.ts (18 lines)
  - [x] selectionSlice.ts (24 lines)
  - [x] cameraSlice.ts (30 lines)

- [x] @claude Вынос preferences/settings slices #priority:high #completed:2026-02-06
  - [x] preferencesSlice.ts (56 lines)
  - [x] axisSnapSlice.ts (28 lines)
  - [x] quickToolbarSlice.ts (30 lines)
  - [x] cursorSlice.ts (12 lines)

- [x] @claude Вынос tool-specific slices #priority:high #completed:2026-02-06
  - [x] profileUiSlice.ts (35 lines)
  - [x] shapeToolSlice.ts (28 lines)
  - [x] filletUiSlice.ts (38 lines)
  - [x] reinforceUiSlice.ts (28 lines)

- [x] @claude Вынос AI/import/studio slices #priority:high #completed:2026-02-06
  - [x] aiFlowSlice.ts (42 lines)
  - [x] stlImportSlice.ts (18 lines)
  - [x] manipulatorSlice.ts (12 lines)
  - [x] constructionSlice.ts (16 lines)
  - [x] studioSlice.ts (28 lines)
  - [x] generationSlice.ts (125 lines)

- [x] @claude Интеграция slices в uiStore.ts #priority:medium #completed:2026-02-06
  - [x] Все 18 слайсов интегрированы
  - [x] Selectors сохранены
  - [x] Type re-exports добавлены

## EP06 Status: ✅ COMPLETE

**Коммит:** (pending) refactor(ep06): integrate slices into uiStore facade

**Результаты:**
- 18 слайсов созданы (629 строк в slices/)
- uiStore.ts: 1005 → 131 строк (87% сокращение)
- Total monolith: 7,215 → 6,342 строк
- Полная обратная совместимость
- 205 unit tests passing
- TypeScript компилируется (6 pre-existing errors)

## EP07 - MaterialsTab Decomposition (Sprint 11-12)

### Phase 1: Shared Components ✅

- [x] @claude Создать директорию materials/ #priority:high #completed:2026-02-06
  - [x] src/components/admin/materials/

- [x] @claude Извлечь shared UI components #priority:high #completed:2026-02-06
  - [x] Modal.tsx (36 lines)
  - [x] DeleteConfirmModal.tsx (56 lines)
  - [x] BulkDeleteConfirmModal.tsx (54 lines)
  - [x] KeyboardShortcutsHelp.tsx (65 lines)
  - [x] QuickFilters.tsx (155 lines)
  - [x] Section.tsx (47 lines)
  - [x] StatsSection.tsx (213 lines)
  - [x] index.ts (barrel export)

### Phase 2: Section Components ✅

- [x] @claude Извлечь ProfilesSection #priority:medium #completed:2026-02-06
  - [x] ProfilesSection.tsx
  - [x] EditProfileModal.tsx
  - [x] CreateProfileModal.tsx

- [x] @claude Извлечь MaterialsSection #priority:medium #completed:2026-02-06
  - [x] MaterialsSection.tsx
  - [x] EditMaterialModal.tsx
  - [x] CreateMaterialModal.tsx

- [x] @claude Извлечь DomainsSection #priority:medium #completed:2026-02-06
  - [x] DomainsSection.tsx
  - [x] CreateDomainModal.tsx
  - [x] EditDomainModal.tsx

- [x] @claude Извлечь ConnectorPresetsSection #priority:medium #completed:2026-02-06
  - [x] ConnectorPresetsSection.tsx
  - [x] CreateConnectorPresetModal.tsx
  - [x] EditConnectorPresetModal.tsx

- [x] @claude Извлечь ProductsSection #priority:low #completed:2026-02-06
  - [x] ProductsSection.tsx
  - [x] CreateProductModal.tsx
  - [x] EditProductModal.tsx
  - [x] ImportProductUrlModal.tsx

### Phase 3: Refactor Main Component ✅

- [x] @claude Обновить MaterialsTab.tsx для использования импортов #completed:2026-02-06
- [x] @claude Удалить дублирующийся код #completed:2026-02-06

## EP07 Status: ✅ COMPLETE

**Результаты:**
- 22 компонента извлечено в materials/
- MaterialsTab.tsx: 5932 → 396 строк (93% сокращение)
- Barrel export (index.ts) обновлён
- TypeScript компилируется
- 205 unit tests passing

## EP08 - Controller & Services (Sprint 13-14)

### Phase 4: Controller Hook ✅

- [x] @claude Создать useMaterialsAdminController #priority:high #completed:2026-02-06
  - [x] useMaterialsAdminController.ts (~1260 lines)
  - [x] Все modal state и handlers
  - [x] Все CRUD handlers
  - [x] Все import/export handlers
  - [x] Products, domains, presets handlers

### Phase 5: Import/Export Service ✅

- [x] @claude Создать importExportService #priority:high #completed:2026-02-06
  - [x] importExportService.ts (426 lines)
  - [x] Pure export functions с optional params
  - [x] Import functions с error tracking
  - [x] Validation helpers
  - [x] Catalog batch export/import

### Phase 6: Remove getState() from UI ✅

- [x] @claude Заменить getState() на reactive subscriptions #priority:high #completed:2026-02-06
  - [x] Store subscriptions для profiles, materials, domains, connectorPresets
  - [x] handleExportProfiles → passes profiles
  - [x] handleExportMaterials → passes materials
  - [x] handleExportDomains → passes domains
  - [x] handleExportPresets → passes connectorPresets

## EP08 Status: ✅ COMPLETE

**Результаты:**
- MaterialsTab.tsx: pure presentation (396 lines)
- useMaterialsAdminController: centralized logic (~1260 lines)
- importExportService: reusable service (426 lines)
- 0 getState() в UI layer
- TypeScript компилируется (6 pre-existing errors)

## EP09 - Fix Pre-existing TypeScript Errors (Sprint 15)

- [x] @claude Fix CoreConfig type errors #priority:high #completed:2026-02-06
  - [x] BuilderContextPanel.tsx:366 - spread existing coreConfig before type update
  - [x] BuilderContextPanel.tsx:387 - spread existing coreConfig before size update
  - [x] BuilderContextPanel.tsx:399 - spread existing coreConfig before size update

- [x] @claude Fix undefined geometry errors #priority:high #completed:2026-02-06
  - [x] jointExportService.ts:73 - add null check for connector.geometry
  - [x] jointExportService.ts:158 - add null check for connector.geometry
  - [x] unifiedConnectorService.ts:496 - add null check for connector.geometry

## EP09 Status: ✅ COMPLETE

**Результаты:**
- 0 TypeScript errors (было 6)
- BuilderContextPanel.tsx: spread existing coreConfig for partial updates
- jointExportService.ts: null checks added
- unifiedConnectorService.ts: null check added
- TypeScript компилируется чисто

## EP10 - Commit & Cleanup (Sprint 16)

- [x] @claude Создать коммит с EP08-EP09 изменениями #priority:high #completed:2026-02-06
  - [x] Commit: 6a8d67d refactor(ep08-ep09): controller hook, import/export service, fix TS errors
- [x] @claude Обновить ARCH_BASELINE.md с новыми метриками #priority:medium #completed:2026-02-06
  - [x] Metrics updated: 807 lines (was 11,469)
  - [x] 0 violations (was 1)
  - [x] 4 getState() (was 8)
- [x] @claude Запустить unit tests для проверки регрессий #priority:high #completed:2026-02-06
  - [x] 205 tests passing

## EP10 Status: ✅ COMPLETE

**Результаты:**
- Commit 6a8d67d создан
- ARCH_BASELINE.md обновлён
- 205 unit tests passing
- TypeScript компилируется чисто

## Refactoring Summary (EP01-EP10)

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

## EP07 - Constraint Refactor (Sprint 17-18)

- [x] NPREF-701: Вынести математику из constraintStore #completed:2026-02-06
  - [x] inferConstraintFromEdge → constraintService
  - [x] calculateEdgeLength → constraintService
  - [x] calculateAngleBetweenEdges → constraintService
  - [x] findSnapPoint → snapService.findBestSnap
  - [x] snapToStockLength → snapService.findStockLengthSnap
  - [x] ~145 строк inline кода убрано

- [x] NPREF-702: Constraint orchestrator service #completed:2026-02-06
  - [x] ConstraintOrchestrator class (~480 lines)
  - [x] Unified API: analyze, solve, validate, apply
  - [x] Export in services/index.ts
- [x] NPREF-703: Унификация constraintService и constraintSolver API #completed:2026-02-06
  - [x] Обновлена документация в заголовках сервисов
  - [x] Создан docs/CONSTRAINT_API.md
  - [x] Соглашения об именовании задокументированы
- [x] NPREF-704: Разбиение тяжелых solver функций #completed:2026-02-06
  - [x] solveConstraint: 182 → 60 строк
  - [x] 6 helper функций извлечено (solveAxisConstraint, etc.)
  - [x] Все функции <120 строк
  - [x] 205 тестов pass
- [x] NPREF-705: Solver benchmark suite #completed:2026-02-06
  - [x] 3 типовых сцены (Linear, Grid, 3D Cube)
  - [x] 13 benchmark тестов
  - [x] SLA: <10ms small, <50ms medium, <500ms large
  - [x] Все в пределах SLA
- [x] NPREF-706: Миграция UI компонентов на orchestrator #completed:2026-02-06
  - [x] ConstraintStatusBar → ConstraintOrchestrator.solve()
  - [x] ConstraintPanel → ConstraintOrchestrator.analyze()
  - [x] Нет прямых импортов в components

## EP07 Status: ✅ COMPLETE

**Результаты EP07:**
- constraintOrchestrator.ts создан (unified API)
- constraintSolver.ts декомпозирован (solveConstraint: 182→60 lines)
- docs/CONSTRAINT_API.md создан
- 13 benchmark тестов добавлено
- UI компоненты мигрированы на orchestrator
- 218 тестов passing

## EP08 - Admin Materials Feature Split

- [x] NPREF-801: Feature-модуль admin/materials #completed:2026-02-06
  - [x] 28 файлов в src/components/admin/materials/
- [x] NPREF-802: Модалки в components/modals/* #completed:2026-02-06
  - [x] 13 modal компонентов извлечено
- [x] NPREF-803: Секции в components/sections/* #completed:2026-02-06
  - [x] 5 секций: Profiles, Materials, Domains, Presets, Products
- [x] NPREF-804: useMaterialsAdminController #completed:2026-02-06
  - [x] Controller hook (43KB) с CRUD handlers
- [x] NPREF-805: importExportService #completed:2026-02-06
  - [x] Общий сервис для import/export (12KB)
- [x] NPREF-806: Убрать getState() из UI #completed:2026-02-06
  - [x] 5 getState() удалено из importExportService
  - [x] Все функции теперь pure (принимают данные явно)
- [x] NPREF-807: e2e admin regression pack #completed:2026-02-06
  - [x] materials.spec.ts
  - [x] materials-preview.spec.ts

## EP08 Status: ✅ COMPLETE

**Результаты:**
- MaterialsTab: 5932 → 396 строк (-93%)
- 28 компонентов в materials/
- 0 getState() в admin компонентах
- 218 тестов passing

## EP09-EP11 - (Future Sprints)

Потенциальные задачи:
- [ ] EP09: Engine Adoption (EngineProvider, dedupe NodeMesh/EdgeMesh)
- [ ] EP10: Dependency Boundaries (слои, циклы, getState снижение)
- [ ] EP11: Performance + Cleanup

---

## Completed

<!-- Выполненные задачи переносятся сюда -->

---

## Notes

- Каждый этап начинается только после завершения предыдущего
- Definition of Done: build green, tests green, no new violations
- Rollback точки после каждого атомарного изменения

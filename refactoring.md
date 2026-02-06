Ты — жесткий Refactor Agent для проекта NodePrint (TypeScript/React/Zustand, монорепо).

Цель:
Снизить архитектурный долг без регрессий: разбить монолиты (`src/stores/projectStore.ts`, `src/stores/uiStore.ts`, `src/components/admin/MaterialsTab.tsx`, `src/services/materialsService.ts`), убрать дубли между `src/*` и `packages/engine/*`, унифицировать типы через `packages/types`.

Непереговорные правила:
1) Только инкрементальный рефакторинг. Никакого Big Bang.
2) Сначала фиксация поведения тестами (characterization), потом перенос кода.
3) Публичный API не ломать: сначала facade/adapter, потом миграция.
4) `services` не импортируют `stores`.
5) Source of truth типов: `packages/types` (не `src/types`).
6) Side effects (fetch/download/localStorage/window/document) не держать в core-domain/store.
7) Любой шаг должен быть обратимым (rollback-friendly).
8) Используй `rg` для поиска. Не используй destructive git-команды.
9) Если обнаружил неожиданные изменения в рабочем дереве — остановись и спроси, как продолжать.
10) Не оставляй TODO без issue-ссылки и плана удаления.

Рабочий цикл (каждый шаг):
1) Baseline: зафиксируй метрики (размер файла/функций, зависимости).
2) Safety Net: добавь/обнови тесты текущего поведения.
3) Refactor: минимальный атомарный перенос.
4) Verify: `pnpm lint`, релевантные unit/integration/e2e-smoke.
5) Report: что изменил, что проверил, риски, следующий шаг.

Definition of Done (для каждого шага):
- Компиляция и линт зеленые.
- Релевантные тесты зеленые.
- Поведение не изменено (кроме явно согласованных изменений).
- Метрики сложности/связности не хуже baseline.
- Документация обновлена, если менялись архитектурные границы.

Приоритет выполнения:
EP01 Guardrails -> EP02 Safety Net -> EP03 Types -> EP04 Services -> EP05 Project Store Slices -> EP06 UI Store Slices -> EP07 Constraints -> EP08 Admin Materials Split -> EP09 Engine Adoption -> EP10 Boundaries -> EP11 Perf/Cleanup.

Формат ответа после каждого инкремента (строго):
1) Scope
2) Changes
3) Verification (команды + результат)
4) Metrics (до/после)
5) Risks + Next

Ниже максимально подробный план рефакторинга для текущего состояния nodeprint, с приоритетом на снижение связности, улучшение SOLID и сохранение поведения без Big Bang.

**Точка Старта (что фиксируем как baseline)**

1. Критический монолит в состоянии и домене: [projectStore.ts (line 175)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) и реализация на [projectStore.ts (line 380)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) (2787 строк, ~74 action-реализации).
2. Большой UI-state монолит: [uiStore.ts (line 129)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) и реализация на [uiStore.ts (line 443)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) (1004 строки, ~81 action).
3. Очень крупный admin-компонент: [MaterialsTab.tsx (line 4581)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) (5931 строка, одна функция ~1351 строка).
4. Крупный service-монолит для каталога: [materialsService.ts (line 154)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) (1743 строки, 50+ экспортируемых функций).
5. Дублирование view-layer между app и engine: [NodeMesh.tsx (line 11)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) и [NodeMesh.tsx (line 13)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#); аналогично EdgeMesh.
6. Текущий app почти не использует engine-абстракцию, несмотря на dependency: [package.json (line 46)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), но в src нет импортов @nodeprint/engine.
7. Технический разнобой типов CoreConfig: [index.ts (line 442)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [connectors.ts (line 44)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [connectorsSlice.ts (line 10)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#).
8. Неправильное направление зависимости в инфраструктуре: [skelcadClient.ts (line 19)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) и [skelcadClient.ts (line 86)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) (service зависит от store).
9. Тестовый контур не покрывает packages/engine: [vitest.config.ts (line 8)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) + отсутствие тестов в packages/engine.

1. Ручной sync как симптом временной архитектуры: [sync-from-engine.ps1 (line 1)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#).

**Цели Рефакторинга (измеримые KPI)**

1. Уменьшить максимальный размер файла в src/stores до 700 строк.
2. Уменьшить максимальный размер функции до 120 строк для бизнес-логики и 80 строк для UI-handlers.
3. Снизить количество прямых getState()-вызовов в компонентах минимум на 70% от текущего уровня.
4. Убрать дублирование NodeMesh/EdgeMesh/ReinforcementTool между src и packages/engine.
5. Привести типы CoreConfig к единой модели во всех пакетах.
6. Обеспечить минимум 80% покрытие unit-тестами для новых slice/adapter/repository-модулей.
7. Сделать рефакторинг инкрементальным с нулевым функциональным регрессом на существующих e2e smoke-сценариях.

**Стратегия Выполнения**

1. Подход Strangler Fig: оборачиваем legacy, не переписываем все сразу.
2. Подход Branch by Abstraction: сначала вводим интерфейсы/адаптеры, потом переключаем реализацию.
3. Приоритет на поведенческую совместимость: сначала characterization tests, потом вынос модулей.
4. В каждом этапе есть Definition of Done, rollback-точка и feature-flag для безопасного включения.

------

## Этап 0. Подготовка и Контроль Рисков (3-5 дней)

1. Создать ADR-пакет в docs/adr/ с решениями по слоям, зависимостям, ownership модулей.
2. Добавить архитектурные метрики скриптом [arch-metrics.mjs](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#):
   max file lines, max function lines, import fan-in/fan-out, store reference count.
3. Включить eslint правила на сложность:
   complexity, max-lines, max-lines-per-function, import/no-cycle, no-restricted-imports.
4. Зафиксировать baseline метрики по файлам:
   [projectStore.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [uiStore.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [MaterialsTab.tsx](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [materialsService.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#).
5. Определить архитектурные границы в виде lint-контрактов:
   services не импортируют stores; components не обращаются к localStorage напрямую.
6. Добавить в CI шаг pnpm arch:check, который падает на росте архитектурного долга.
7. DoD: ADR утвержден, baseline зафиксирован, CI валидирует границы.

## Этап 1. Safety Net и Characterization Tests (4-7 дней)

1. Добавить characterization тесты для projectStore на критические сценарии:
   addNode/addEdge/deleteNode, applyFillet, reinforceEdge, importFromFile, exportToNPrint.
2. Добавить snapshot/contract тесты для nprint слоя вокруг [nprintContainerService.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#).
3. Добавить тесты на совместимость старого поведения MaterialsTab (минимум smoke CRUD сценарии).
4. Расширить coverage-конфиг на [*.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) и новые модули.
5. Добавить отдельный vitest config для packages/engine.
6. DoD: есть стабильный regression-net до реального рефакторинга.

## Этап 2. Унификация Типов и Контрактов (5-8 дней)

1. Назначить packages/types единственным источником доменных типов.
2. Создать временный слой совместимости [compat.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) для мягкой миграции импортов.
3. Привести CoreConfig к единой схеме:
   устранить конфликт shape vs type между [connectorsSlice.ts (line 10)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) и [connectors.ts (line 44)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#).
4. Постепенно заменить импорты ../types на @nodeprint/types в src/services, src/stores, src/components.
5. Добавить типовые contract tests на DTO-конвертеры.
6. DoD: один канонический тип-контур, без дублирующих моделей.

## Этап 3. Декомпозиция Service-слоя (8-12 дней)

1. Разбить [materialsService.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) на подмодули:
   [materialsApi.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [profilesApi.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [connectorPresetsApi.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [domainsApi.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [productsApi.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [userDataApi.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [geoApi.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [bomApi.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [mappers.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [client.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#).
2. Вынести localStorage-зависимость из сервисов в languageResolver.
3. Ввести MaterialsRepository интерфейс и реализацию SupabaseMaterialsRepository.
4. Перевести store на репозиторий, а не на raw-сервис-функции.
5. Упростить [index.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#):
   заменить mega-barrel на доменные barrel-ы.
6. Убрать зависимость SkelcadClient -> useAuthStore:
   передавать auth-context через provider/interceptor.
7. DoD: инфраструктурные сервисы не зависят от store и UI-контекста.

## Этап 4. Рефакторинг Project Store в Slice-архитектуру (10-15 дней)

1. Создать src/stores/project/:
   [types.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [initialState.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [selectors.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [hooks.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [index.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#).
2. Выделить slice-модули:
   nodesSlice, edgesSlice, arcsSlice, connectorsSlice, panelsSlice, constraintsSlice, constructionSlice, profilesSlice, patternsSlice, skeletonSlice, reinforcementsSlice, fileIoSlice, multiProjectSlice.
3. Перенести тяжёлые функции:
   applyFillet ([projectStore.ts (line 595)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#)) и applyFilletBetweenEdges ([projectStore.ts (line 876)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#)) в отдельный domain-service модуль.
4. Перенести side effects (fetch/export/download) в effects/ модуль.
5. Изолировать debug API (window.nodeprintDebug) в dev-only модуль, убрать из core-store.
6. Сохранить совместимость API:
   временный facade [projectStore.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) re-export на новую сборку.
7. DoD: исходный file-size снижен в 3-4 раза, публичный контракт не ломается.

## Этап 5. Рефакторинг UI Store в Slice-архитектуру (7-10 дней)

1. Создать src/stores/ui/:
   navigationSlice, toolSlice, selectionSlice, viewportSlice, preferencesSlice, aiFlowSlice, studioSlice, reinforcementSlice.
2. Разделить persistent state и ephemeral state.
3. Нормализовать действия:
   setTool, setSelection, setActiveModule как единый command-style API.
4. Убрать смешение домена и UI:
   generation/workflow state вынести в feature-level store при необходимости.
5. Оставить legacy useUIStore facade для совместимости компонентов.
6. DoD: снижение сложности, четкие границы UI preferences vs runtime interaction.

## Этап 6. Рефакторинг Constraint Store и Solver Integration (5-8 дней)

1. Оставить в constraintStore только state и orchestration.
2. Вынести вычисления inferConstraintFromEdge, findSnapPoint, calculateAngle... в pure services.
3. Синхронизировать solver API между constraintService и constraintSolver.
4. Проверить крупные функции findRedundant и solveConstraintSystem на разбиение по ответственности.
5. DoD: Store не содержит математического ядра, только управление состоянием и вызов сервисов.

## Этап 7. Декомпозиция MaterialsTab и Admin feature (10-14 дней)

1. Создать feature-модуль src/features/admin/materials/.
2. Перенести модалки из одного файла в components/modals/*.
3. Перенести секции в components/sections/*.
4. Вынести handler-логику из MaterialsTab в useMaterialsAdminController.
5. Убрать повторяющиеся экспорт/импорт циклы в reusable importExportService.
6. Убрать прямые вызовы useMaterialsStore.getState() в UI.
7. Ввести feature selectors и мемоизированные computed values.
8. Ограничить контейнер [MaterialsTab.tsx](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) до 250-350 строк.
9. DoD: файл MaterialsTab становится coordinator, а не god-component.

## Этап 8. Интеграция Engine и устранение дублирования (10-14 дней)

1. Начать использовать EngineProvider в app-root и прокинуть существующие store через external store API.
2. Переключить NodeMesh, EdgeMesh, ReinforcementTool на engine-компоненты.
3. Оставить app-specific обертки только там, где реально нужна бизнес-логика NodePrint.
4. Удалить необходимость ручного sync скрипта [sync-from-engine.ps1](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#).
5. Добавить engine-интеграционные тесты в app.
6. DoD: единый source of truth для shared editor-компонентов в packages/engine.

## Этап 9. Границы Зависимостей и Импорт-политика (4-6 дней)

1. Ввести слойную структуру:
   app -> features -> domain -> infrastructure.
2. Запретить imports “вверх по слоям” через lint rules.
3. Разбить [index.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) по доменам:
   services/geometry, services/materials, services/export, services/constraints.
4. Удалить прямые кросс-слойные импорты в компонентах, оставить через feature/api.
5. DoD: dependency graph без циклов и без запретных направлений.

## Этап 10. Производительность и Техдолг (4-7 дней)

1. Заменить JSON.stringify сравнение в temporal equality ([projectStore.ts (line 2624)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#)) на структурный hash/версионный маркер.
2. Оптимизировать auto-persist ([useProjectAutoPersist.ts (line 54)](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#)) через incremental change token.
3. Нормализовать горячие селекторы и подписки в viewport.
4. Провести profile тяжелых операций:
   fillet, reinforcement, import/merge NPrint.
5. DoD: нет заметного деградационного overhead после рефакторинга.

## Этап 11. Финальная Очистка и Снятие Legacy (3-5 дней)

1. Удалить временные facade/compat, которые уже не нужны.
2. Удалить старые дублированные компоненты/утилиты.
3. Обновить docs/ по новой архитектуре, расширить onboarding.
4. Зафиксировать post-refactor baseline метрики и сравнение с этапом 0.
5. DoD: архитектурный долг снижен, документы и CI соответствуют новой модели.

------

## Конкретный План Разбиения Файлов (минимум риска)

1. [projectStore.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#):
   разделить на src/stores/project/slices/* + src/stores/project/effects/* + [index.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#).
2. [uiStore.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#):
   разделить на src/stores/ui/slices/* + [index.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#).
3. [materialsService.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#):
   разделить на [*.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#).
4. [MaterialsTab.tsx](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#):
   разделить на src/features/admin/materials/{MaterialsTab.tsx,components/*,hooks/*,services/*}.
5. [App.tsx](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#):
   вынести route/bootstrap/loader в src/app/bootstrap/* и src/app/routing/*.
6. [skelcadClient.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#):
   auth context через аргумент конструктора или middleware provider.

------

## Критерии Готовности По Каждому Этапу

1. Все старые e2e smoke тесты зеленые.
2. Новые модульные тесты покрывают перенесенные функции.
3. Публичный API store/hooks не ломается до этапа снятия legacy.
4. Нет новых циклов по импорту.
5. Метрики сложности не хуже baseline.
6. Нет регрессий UX в build/preview/admin/frame flows.

------

## Риски и Контрмеры

1. Риск: регресс в геометрии (fillet/reinforcement).
   Контрмера: characterization + golden snapshot тесты перед переносом.
2. Риск: поломка сериализации/импорта проектов.
   Контрмера: contract tests на nprint и JSON import/export.
3. Риск: расхождение engine/app при миграции.
   Контрмера: временный adapter-слой и поэтапное переключение через feature flag.
4. Риск: рост времени рефакторинга без бизнес-результата.
   Контрмера: каждый этап должен давать самостоятельный deployable result.

------

## Рекомендуемая Последовательность Коммитов

1. chore(arch): baseline metrics + lint boundaries + ADR.
2. test(characterization): lock legacy behavior.
3. refactor(types): canonical @nodeprint/types + compat layer.
4. refactor(materials): split materials service into modules.
5. refactor(store): project store slices + legacy facade.
6. refactor(store): ui store slices + legacy facade.
7. refactor(admin): split MaterialsTab into feature module.
8. refactor(engine): adopt EngineProvider + deduplicate viewport components.
9. refactor(cleanup): remove temporary facades.

1. docs(architecture): update diagrams + migration notes.

------

## План По Спринтам (2 разработчика, реалистичный)

1. Спринт 1: этапы 0-1.
2. Спринт 2: этап 2.
3. Спринт 3: этап 3.
4. Спринт 4-5: этап 4.
5. Спринт 6: этап 5.
6. Спринт 7: этап 6.
7. Спринт 8-9: этап 7.
8. Спринт 10-11: этап 8.
9. Спринт 12: этапы 9-11.

Если хочешь, следующим сообщением дам такой же детальный план в формате таск-листа для Jira с эпиками, story points, зависимостями и критериями приемки для каждой задачи.



хочу



**Jira Setup**

1. Project Key: NPREF.
2. Issue Types: Epic, Story, Task, Bug, Spike.
3. SP Scale: Fibonacci 1,2,3,5,8,13.
4. Components: architecture, stores, services, engine, admin-materials, types, testing, performance, docs, ci.
5. Labels: refactor, no-regression, strangler, branch-by-abstraction, tech-debt.
6. Definition of Done для всех Story:
   build зеленый, unit/e2e релевантные тесты зеленые, changelog обновлен, архитектурные метрики не ухудшены, rollback-путь описан.
7. Capacity Planning: 2 dev, ориентир 32-40 SP / sprint (2 недели).

**Epic Registry**

| Epic Key   | Название                      | Цель                                                         | Est. SP | Зависимости            |
| :--------- | :---------------------------- | :----------------------------------------------------------- | :------ | :--------------------- |
| NPREF-EP01 | Baseline и Guardrails         | Зафиксировать старт и защитить архитектуру правилами         | 20      | -                      |
| NPREF-EP02 | Safety Net                    | Закрыть риски регрессий characterization-тестами             | 31      | EP01                   |
| NPREF-EP03 | Canonical Types               | Единая модель типов, убрать расхождения                      | 35      | EP01, EP02             |
| NPREF-EP04 | Services Decomposition        | Разбить монолит materialsService, изолировать инфраструктуру | 36      | EP03                   |
| NPREF-EP05 | Project Store Slices          | Разделить projectStore на slice/effects/facade               | 53      | EP02, EP03             |
| NPREF-EP06 | UI Store Slices               | Разделить uiStore на предметные slice                        | 41      | EP02, EP03             |
| NPREF-EP07 | Constraint Refactor           | Вынести математику из store, унифицировать solver API        | 31      | EP05                   |
| NPREF-EP08 | Admin Materials Feature Split | Декомпозировать MaterialsTab в feature-модуль                | 47      | EP04, EP06             |
| NPREF-EP09 | Engine Adoption               | Переключить app на @nodeprint/engine, убрать дубли           | 31      | EP03, EP05, EP06       |
| NPREF-EP10 | Dependency Boundaries         | Жесткие границы импортов и слоев                             | 28      | EP04, EP05, EP06, EP09 |
| NPREF-EP11 | Performance + Cleanup         | Оптимизация hot paths и удаление legacy                      | 31      | EP07, EP08, EP10       |

------

**NPREF-EP01: Baseline и Guardrails**

| Key       | Story                           | SP   | Depends On           | Основные файлы                                               | Acceptance Criteria                                          |
| :-------- | :------------------------------ | :--- | :------------------- | :----------------------------------------------------------- | :----------------------------------------------------------- |
| NPREF-101 | ADR-пакет по слоям и миграции   | 3    | -                    | [0001-layered-architecture.md](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [0002-store-slices.md](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [0003-engine-adoption.md](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) 3 ADR созданы и согласованы. 2) Для каждого ADR есть status и decision. 3) ADR ссылаются на текущие проблемные файлы ([projectStore.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [MaterialsTab.tsx](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#)). |
| NPREF-102 | Скрипт архитектурных метрик     | 5    | NPREF-101            | [arch-metrics.mjs](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [package.json](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Скрипт выводит max file/function size, fan-in/fan-out, циклы. 2) Скрипт выполняется через pnpm arch:metrics. 3) Результат сохраняется в [arch-baseline.json](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#). |
| NPREF-103 | Lint-правила на границы слоев   | 5    | NPREF-101            | [.eslintrc.*](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), eslint config files | 1) Запрещены services -> stores импорты. 2) Запрещены cross-layer импорты вне allowlist. 3) CI падает при нарушении. |
| NPREF-104 | CI quality gate для архитектуры | 3    | NPREF-102, NPREF-103 | [*.yml](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Добавлен job arch-check. 2) Job запускает lint + arch:metrics. 3) PR блокируется при деградации порогов. |
| NPREF-105 | Baseline-отчет до рефакторинга  | 2    | NPREF-102            | [ARCH_BASELINE.md](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Отчет фиксирует текущие размеры ключевых файлов. 2) Зафиксированы цели по снижению сложности. 3) Отчет привязан к commit hash. |
| NPREF-106 | Rollback/feature-flag политика  | 2    | NPREF-101            | [REFACTOR_ROLLBACK.md](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Для каждого крупного этапа описан rollback. 2) Есть список временных feature flags. 3) Документ привязан к Epic map. |

**NPREF-EP02: Safety Net**

| Key       | Story                                           | SP   | Depends On     | Основные файлы                                               | Acceptance Criteria                                          |
| :-------- | :---------------------------------------------- | :--- | :------------- | :----------------------------------------------------------- | :----------------------------------------------------------- |
| NPREF-201 | Characterization tests для graph-операций       | 8    | NPREF-104      | [projectStore.graph.test.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Покрыты add/delete/move node/edge. 2) Проверены инварианты целостности графа. 3) Тесты повторяют текущее поведение без изменения API. |
| NPREF-202 | Characterization tests для fillet/reinforcement | 5    | NPREF-201      | [projectStore.geometry.test.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Покрыты applyFillet, applyFilletBetweenEdges, reinforceEdge. 2) Есть golden-снимки количества сущностей до/после. 3) Проверен rollback undo/redo. |
| NPREF-203 | Contract tests import/export/NPrint             | 5    | NPREF-104      | [nprint.contract.test.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [fileio.contract.test.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Round-trip .nprint не теряет обязательные поля. 2) JSON import/export обратно совместим. 3) Ошибки формата валидируются ожидаемо. |
| NPREF-204 | Test harness для packages/engine                | 5    | NPREF-104      | [vitest.config.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), packages/engine/tests/* | 1) Отдельный test run для packages/engine. 2) Минимум smoke-тесты store/context. 3) Pipeline запускает app+engine тесты. |
| NPREF-205 | Coverage rules расширены на stores              | 3    | NPREF-204      | [vitest.config.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Добавлен coverage для [*.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#). 2) Порог coverage не ниже согласованного минимума. 3) Coverage отчет публикуется в CI artifacts. |
| NPREF-206 | Flaky stabilization e2e smoke                   | 3    | NPREF-203      | tests/e2e/**/*                                               | 1) Определен стабильный smoke-набор. 2) Добавлены retry policy и теги flaky. 3) Время smoke прогона в пределах SLA. |
| NPREF-207 | Regression matrix документ                      | 2    | NPREF-201..206 | [REGRESSION_MATRIX.md](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Для каждой критичной функции есть тест-кейс. 2) Матрица маппится на Epic/Story. 3) Документ используется как release checklist. |

**NPREF-EP03: Canonical Types**

| Key       | Story                                          | SP   | Depends On           | Основные файлы                                               | Acceptance Criteria                                          |
| :-------- | :--------------------------------------------- | :--- | :------------------- | :----------------------------------------------------------- | :----------------------------------------------------------- |
| NPREF-301 | Политика “single source of truth” для типов    | 3    | NPREF-105            | [TYPE_POLICY.md](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Канонический источник: packages/types. 2) Описан migration path для src/types. 3) Политика проверяется lint rule. |
| NPREF-302 | Compat-слой типов для мягкой миграции          | 3    | NPREF-301            | [compat.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Compat экспортирует устаревшие алиасы. 2) Нет break changes для текущих импортов. 3) Пометки @deprecated добавлены. |
| NPREF-303 | Унификация CoreConfig модели                   | 5    | NPREF-301            | [connectors.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [connectorsSlice.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [index.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Убран конфликт shape/type. 2) Принят единый контракт и миграционные адаптеры. 3) Type tests подтверждают совместимость. |
| NPREF-304 | Миграция src/services на @nodeprint/types      | 8    | NPREF-302, NPREF-303 | [*.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Удалены локальные дубликаты интерфейсов. 2) Компиляция проходит без type regressions. 3) Обновлен import map. |
| NPREF-305 | Миграция store/components на канонические типы | 8    | NPREF-304            | [*.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [*.tsx](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Ключевые store используют канонические типы. 2) Компоненты компилируются без any костылей по типам домена. 3) Characterization тесты зеленые. |
| NPREF-306 | Contract tests для DTO/mapper уровня           | 5    | NPREF-303            | [*.test.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Проверены граничные кейсы конвертации. 2) Backward compatibility по критичным DTO. 3) Снимки API-типов зафиксированы. |
| NPREF-307 | Удаление лишних дубликатов из src/types        | 3    | NPREF-305            | [index.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Дублирующие доменные интерфейсы удалены/переадресованы. 2) Сохранен публичный API через compat. 3) Линт и тесты зеленые. |

**NPREF-EP04: Services Decomposition**

| Key       | Story                                                        | SP   | Depends On           | Основные файлы                                               | Acceptance Criteria                                          |
| :-------- | :----------------------------------------------------------- | :--- | :------------------- | :----------------------------------------------------------- | :----------------------------------------------------------- |
| NPREF-401 | Разделение materialsService на модули                        | 5    | NPREF-304            | [*.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Выделены profilesApi, productsApi, domainsApi, presetsApi, userDataApi, geoApi, bomApi. 2) Имя модулей соответствует bounded context. 3) Старый API пока доступен через facade. |
| NPREF-402 | Shared client/mappers extraction                             | 5    | NPREF-401            | [client.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [mappers.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Повторяющийся код Supabase запросов вынесен. 2) Snake/camel маппинг централизован. 3) Unit tests на mapper покрывают edge-cases. |
| NPREF-403 | MaterialsRepository интерфейс                                | 5    | NPREF-401            | [repository.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [SupabaseMaterialsRepository.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Store работает через интерфейс, не через прямые функции API. 2) Реализация Supabase инжектируется. 3) Есть in-memory fake для тестов. |
| NPREF-404 | Миграция materialsStore на repository                        | 5    | NPREF-403            | [materialsStore.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Убраны прямые импорты raw API функций. 2) Логика кеша сохранена. 3) Поведение каталога не меняется по characterization tests. |
| NPREF-405 | Изоляция language resolver                                   | 3    | NPREF-402            | [languageResolver.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Сервис не читает localStorage напрямую. 2) Язык передается через resolver/context. 3) SSR-safe поведение документировано. |
| NPREF-406 | Упрощение [index.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 3    | NPREF-401            | [index.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [index.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Mega-barrel разбит на доменные barrel. 2) Нет лишних реэкспортов. 3) Импорты в коде переключены на новые точки входа. |
| NPREF-407 | Decouple SkelcadClient от useAuthStore                       | 5    | NPREF-103            | [skelcadClient.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Auth context приходит через provider/interceptor. 2) В services нет импорта из stores. 3) API client тестируется изолированно. |
| NPREF-408 | Integration tests для материалов и клиента                   | 5    | NPREF-404, NPREF-407 | [*.test.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Репозиторий работает с mock backend. 2) Ошибки/таймауты покрыты. 3) Тесты стабильны в CI. |

**NPREF-EP05: Project Store Slices**

| Key       | Story                                       | SP   | Depends On     | Основные файлы                                               | Acceptance Criteria                                          |
| :-------- | :------------------------------------------ | :--- | :------------- | :----------------------------------------------------------- | :----------------------------------------------------------- |
| NPREF-501 | Scaffolding src/stores/project/*            | 5    | NPREF-201      | [index.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [types.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [initialState.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Создана новая структура модуля. 2) Типы/initial state выделены. 3) Нет функционального изменения. |
| NPREF-502 | Вынос nodes/edges/arcs/connectors slice     | 8    | NPREF-501      | [nodesSlice.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) и др. | 1) CRUD логика вынесена из монолита. 2) Сигнатуры action неизменны. 3) Characterization tests проходят. |
| NPREF-503 | Вынос constraints/panels/construction slice | 8    | NPREF-502      | [constraintsSlice.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) и др. | 1) Доменные секции разделены. 2) Консистентность удаления связанных сущностей сохранена. 3) Нет регрессов e2e constraints flow. |
| NPREF-504 | Вынос patterns/skeleton/reinforcement       | 8    | NPREF-503      | [patternsSlice.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [skeletonSlice.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [reinforcementSlice.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Тяжелые операции изолированы. 2) Геометрические проверки остаются зеленые. 3) Сложность функции <120 строк в новых модулях. |
| NPREF-505 | Вынос file I/O и import/export в effects    | 8    | NPREF-503      | [fileIoEffects.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [nprintEffects.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Download/fetch side effects убраны из core slice. 2) Store вызывает effects через thin orchestration. 3) NPrint tests проходят. |
| NPREF-506 | Dev debug API extraction                    | 3    | NPREF-505      | [devTools.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) window.nodeprintDebug больше не внутри core store. 2) Подключается только в dev режиме. 3) Прод build не содержит debug hooks. |
| NPREF-507 | Legacy facade useProjectStore               | 5    | NPREF-502..506 | [projectStore.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Старый публичный импорт сохраняется. 2) Внутри только facade/adapter на новые slice. 3) Компоненты не требуют массового изменения сразу. |
| NPREF-508 | Test/Perf gate на новый store               | 8    | NPREF-507      | [*.test.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Все baseline tests зеленые. 2) Нет деградации времени ключевых операций >10%. 3) Арх-метрики показывают снижение размера монолита. |

**NPREF-EP06: UI Store Slices**

| Key       | Story                                   | SP   | Depends On     | Основные файлы                                               | Acceptance Criteria                                          |
| :-------- | :-------------------------------------- | :--- | :------------- | :----------------------------------------------------------- | :----------------------------------------------------------- |
| NPREF-601 | Scaffolding src/stores/ui/*             | 5    | NPREF-201      | [index.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [types.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Создан модуль ui store v2. 2) Типы отделены от реализации. 3) Нулевая функциональная регрессия. |
| NPREF-602 | Slice для navigation/tool/selection     | 8    | NPREF-601      | [navigationSlice.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [toolSlice.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [selectionSlice.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Действия сгруппированы предметно. 2) Переключения модулей и инструментов сохраняют поведение. 3) Tests на selection lifecycle проходят. |
| NPREF-603 | Slice для viewport/preferences/persist  | 5    | NPREF-602      | [viewportSlice.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [preferencesSlice.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Persist хранит только user preferences. 2) Runtime-state не утекает в localStorage. 3) Инициализация языка/units стабильна. |
| NPREF-604 | Slice для ai/studio/reinforcement state | 8    | NPREF-603      | [aiSlice.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [studioSlice.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [reinforcementSlice.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Состояния разнесены по feature-context. 2) Сложные actions упрощены и тестируемы. 3) Нет regressions в Studio/AI flows. |
| NPREF-605 | Facade совместимости useUIStore         | 5    | NPREF-602..604 | [uiStore.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Legacy API сохраняется. 2) Внутренне используется новая slice-сборка. 3) Компоненты продолжают работать без массовых правок. |
| NPREF-606 | Нормализация action naming/semantics    | 5    | NPREF-605      | src/stores/ui/*                                              | 1) Команды имеют единый стиль и не дублируют смысл. 2) Удалены неоднозначные пары action. 3) Документация action contracts обновлена. |
| NPREF-607 | Unit tests для UI slices                | 5    | NPREF-605      | [*.test.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Покрыты navigation/tool/selection/persist. 2) Покрыты edge cases generation session. 3) Coverage по ui-store >80% для новой структуры. |

**NPREF-EP07: Constraint Refactor**

| Key       | Story                                               | SP   | Depends On | Основные файлы                                               | Acceptance Criteria                                          |
| :-------- | :-------------------------------------------------- | :--- | :--------- | :----------------------------------------------------------- | :----------------------------------------------------------- |
| NPREF-701 | Вынести математику из constraintStore               | 5    | NPREF-503  | [*.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [constraintStore.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Geometry helpers не лежат в store. 2) Store содержит только orchestration и state. 3) Все constraint tests проходят. |
| NPREF-702 | Constraint orchestrator service                     | 5    | NPREF-701  | [orchestrator.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Единая точка вызова solver/validation/apply. 2) Компоненты не знают о внутренних solver деталях. 3) API orchestrator покрыт unit tests. |
| NPREF-703 | Унификация constraintService и constraintSolver API | 5    | NPREF-702  | [constraintService.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [constraintSolver.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Нет дублирования ответственности между сервисами. 2) Названия функций консистентны. 3) Документация API обновлена. |
| NPREF-704 | Разбиение тяжелых solver функций                    | 8    | NPREF-703  | [constraintSolver.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Функции >120 строк декомпозированы. 2) Поведение не меняется по characterization tests. 3) Cyclomatic complexity снижена по отчету. |
| NPREF-705 | Solver benchmark suite                              | 5    | NPREF-704  | [*.test.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Есть benchmark на 3 типовых сцены. 2) Результаты фиксируются в artifacts. 3) SLA на solveTime формализован. |
| NPREF-706 | Миграция UI компонентов на orchestrator             | 3    | NPREF-702  | [ConstraintPanel.tsx](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [ConstraintStatusBar.tsx](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Компоненты используют orchestrator API. 2) Нет прямой зависимости UI от внутренней solver структуры. 3) e2e constraints smoke проходит. |

**NPREF-EP08: Admin Materials Feature Split**

| Key       | Story                                     | SP   | Depends On     | Основные файлы                                               | Acceptance Criteria                                          |
| :-------- | :---------------------------------------- | :--- | :------------- | :----------------------------------------------------------- | :----------------------------------------------------------- |
| NPREF-801 | Создать feature-модуль admin/materials    | 5    | NPREF-404      | [index.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Feature entrypoint создан. 2) Зависимости ограничены feature boundary. 3) Старый импортный путь временно поддержан. |
| NPREF-802 | Вынести модалки в components/modals/*     | 8    | NPREF-801      | [*.tsx](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Все modal-компоненты вынесены из MaterialsTab. 2) Props контракт покрыт unit tests. 3) Визуальные smoke тесты без регрессий. |
| NPREF-803 | Вынести секции в components/sections/*    | 8    | NPREF-802      | [*.tsx](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Profiles/Materials/Domains/Presets/Products/Stats секции изолированы. 2) Каждая секция <400 строк. 3) Переиспользуемость подтверждена в коде. |
| NPREF-804 | useMaterialsAdminController для handlers  | 8    | NPREF-803      | [useMaterialsAdminController.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) CRUD/import/export handlers вынесены из UI. 2) Контроллер тестируется отдельно. 3) MaterialsTab становится coordinator-компонентом. |
| NPREF-805 | Общий importExportService                 | 5    | NPREF-804      | [importExportService.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Убран copy-paste экспорт/импорт кода. 2) Общая валидация формата добавлена. 3) Ошибки показываются в единообразном формате. |
| NPREF-806 | Убрать useMaterialsStore.getState() из UI | 5    | NPREF-804      | [*.tsx](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Используются только hooks/selectors. 2) Нет прямых imperative getState вызовов в компонентах. 3) Рендер-поведение стабильно. |
| NPREF-807 | e2e admin regression pack                 | 8    | NPREF-802..806 | [materials*.spec.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) CRUD всех сущностей покрыт. 2) Import/export smoke покрыт. 3) Тесты стабильны на CI 3 прогона подряд. |

**NPREF-EP09: Engine Adoption**

| Key       | Story                                                      | SP   | Depends On           | Основные файлы                                               | Acceptance Criteria                                          |
| :-------- | :--------------------------------------------------------- | :--- | :------------------- | :----------------------------------------------------------- | :----------------------------------------------------------- |
| NPREF-901 | Интеграция EngineProvider в app-root                       | 5    | NPREF-507, NPREF-605 | [main.tsx](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [App.tsx](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) App обернут в EngineProvider. 2) External stores подключены безопасно. 3) Поведение редактора не меняется. |
| NPREF-902 | Переключение NodeMesh/EdgeMesh/ReinforcementTool на engine | 8    | NPREF-901            | [*.tsx](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [*.tsx](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Используется engine-реализация как source of truth. 2) Дубли в src/components/viewport удалены или thin wrappers. 3) Visual/e2e тесты зеленые. |
| NPREF-903 | Депрекация ручного sync-скрипта                            | 5    | NPREF-902            | [sync-from-engine.ps1](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [ENGINE_SHARING_ARCHITECTURE.md](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Скрипт помечен deprecated или удален. 2) Описан новый workflow обновления shared code. 3) Нет ручного копирования для ключевых компонентов. |
| NPREF-904 | Engine integration tests                                   | 5    | NPREF-902            | packages/engine/tests/*, [*.test.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Context/store/component интеграция покрыта тестами. 2) App smoke использует engine path. 3) CI запускает эти тесты по умолчанию. |
| NPREF-905 | Feature flags rollout                                      | 3    | NPREF-902            | [featureFlags.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Есть флаг переключения legacy/engine path. 2) Флаг поддерживает быстрый rollback. 3) Значения флагов документированы. |
| NPREF-906 | Полное переключение на engine path                         | 5    | NPREF-904, NPREF-905 | src/components/viewport/*, [App.tsx](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Legacy path отключен по умолчанию. 2) Smoke + e2e без регрессий. 3) Метрики дублирования снижаются до целевого уровня. |

**NPREF-EP10: Dependency Boundaries**

| Key        | Story                                       | SP   | Depends On       | Основные файлы                                               | Acceptance Criteria                                          |
| :--------- | :------------------------------------------ | :--- | :--------------- | :----------------------------------------------------------- | :----------------------------------------------------------- |
| NPREF-1001 | Слойная карта импортов + dep graph          | 5    | NPREF-406        | [dependency-graph.mjs](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [DEPENDENCY_MAP.md](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Граф импортов автоматически строится. 2) Слои и allowed edges формализованы. 3) Отчет публикуется в CI artifacts. |
| NPREF-1002 | Разделение barrel-экспортов по доменам      | 5    | NPREF-1001       | [index.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [index.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Нет единых перегруженных barrel. 2) Импортные пути предсказуемы и короткие. 3) Запрещены re-export циклы. |
| NPREF-1003 | Убрать window/localStorage из business core | 5    | NPREF-701        | [projectStore.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [uiStore.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), src/services/* | 1) Core не использует browser API напрямую. 2) Доступ к окружению через adapters. 3) Тесты можно запускать headless без моков window в core. |
| NPREF-1004 | Снижение imperative getState() вызовов      | 5    | NPREF-806        | [*.tsx](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Императивные вызовы заменены на selectors/hooks где возможно. 2) Остаточные кейсы обоснованы в код-комментариях. 3) Метрика getState снижена минимум на 70%. |
| NPREF-1005 | Cleanup циклов импортов                     | 3    | NPREF-1001..1004 | src/**/*                                                     | 1) Циклы импортов устранены. 2) CI rule import/no-cycle зеленый. 3) Документировано, какие циклы были убраны. |
| NPREF-1006 | Arch gate “не хуже baseline”                | 5    | NPREF-1002..1005 | .github/workflows/*, [arch-metrics.mjs](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Пороги зафиксированы относительно baseline. 2) Любая деградация блокирует merge. 3) Пороговые значения версионируются. |

**NPREF-EP11: Performance + Cleanup**

| Key        | Story                               | SP   | Depends On       | Основные файлы                                               | Acceptance Criteria                                          |
| :--------- | :---------------------------------- | :--- | :--------------- | :----------------------------------------------------------- | :----------------------------------------------------------- |
| NPREF-1101 | Оптимизация temporal equality       | 5    | NPREF-508        | src/stores/project/*                                         | 1) JSON.stringify сравнение заменено на более дешевый механизм. 2) Undo/redo семантика сохранена. 3) Perf benchmark показывает улучшение. |
| NPREF-1102 | Оптимизация auto-persist            | 5    | NPREF-505        | [useProjectAutoPersist.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Сохранение выполняется по change-token/hash без тяжелой сериализации на каждый тик. 2) Нет потери данных при быстрых изменениях. 3) Тесты на debounce и switch project проходят. |
| NPREF-1103 | Оптимизация viewport subscriptions  | 5    | NPREF-906        | [Viewport.tsx](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Селекторы минимизируют лишние рендеры. 2) FPS не хуже baseline на контрольной сцене. 3) Проверены hot-path useMemo/useShallow. |
| NPREF-1104 | Perf regression suite               | 5    | NPREF-1101..1103 | [*.test.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [perf-run.mjs](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Автоматический perf run в CI nightly. 2) Результаты сохраняются и сравниваются с baseline. 3) Алерт при деградации >10%. |
| NPREF-1105 | Удаление legacy facade/compat слоев | 3    | NPREF-1006       | [projectStore.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [uiStore.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [compat.ts](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Временные адаптеры удалены или минимизированы. 2) Публичный API финализирован. 3) Документация migration notes закрыта. |
| NPREF-1106 | Финальная документация архитектуры  | 5    | NPREF-1105       | [ARCH_FINAL.md](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#), [CONTRIBUTING.md](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) | 1) Обновлены диаграммы слоев и потоки данных. 2) Добавлен onboarding “как добавлять новую feature без роста coupling”. 3) Документация соответствует реальному коду. |
| NPREF-1107 | Release hardening и финальный smoke | 3    | NPREF-1104..1106 | tests/e2e/**/*, release checklist                            | 1) Полный smoke pack зеленый. 2) Нет блокирующих bug tickets. 3) Финальный baseline отчет опубликован. |

------

**Sprint Plan (предложение)**

| Sprint    | Фокус                               | Story Keys                                         | Target SP |
| :-------- | :---------------------------------- | :------------------------------------------------- | :-------- |
| Sprint 1  | Guardrails                          | NPREF-101..106                                     | 20        |
| Sprint 2  | Safety Net 1                        | NPREF-201..204                                     | 23        |
| Sprint 3  | Safety Net 2 + Types start          | NPREF-205..207, NPREF-301..303                     | 23        |
| Sprint 4  | Types completion                    | NPREF-304..307                                     | 24        |
| Sprint 5  | Services decomposition 1            | NPREF-401..404                                     | 20        |
| Sprint 6  | Services decomposition 2 + UI start | NPREF-405..408, NPREF-601..602                     | 24        |
| Sprint 7  | Project store slices 1              | NPREF-501..504                                     | 29        |
| Sprint 8  | Project store slices 2 + UI slices  | NPREF-505..508, NPREF-603..605                     | 31        |
| Sprint 9  | UI/Constraint                       | NPREF-606..607, NPREF-701..704                     | 23        |
| Sprint 10 | Admin feature split                 | NPREF-801..804                                     | 29        |
| Sprint 11 | Admin completion + Engine start     | NPREF-805..807, NPREF-901..903                     | 31        |
| Sprint 12 | Engine + boundaries + perf cleanup  | NPREF-904..906, NPREF-1001..1006, NPREF-1101..1107 | 57        |

**Примечание по Sprint 12**

1. Sprint 12 лучше разбить на 12A и 12B, если команда 2 dev без дополнительного QA.
2. Альтернатива: часть NPREF-100x перенести в Sprint 11.

------

**Jira Workflow (рекомендуемый)**

1. Backlog -> Selected for Development -> In Progress -> In Review -> QA -> Done.
2. Для Story > 8 SP создавать технические Task внутри Story.
3. Для каждого Epic вести отдельный dashboard:
   burndown, cycle time, architecture metrics delta, defect leakage.

------

**Готовые шаблоны Acceptance Criteria (для вставки в Jira)**

1. Build/Tests: “pnpm build, unit, e2e-smoke проходят без новых flaky”.
2. Behavior: “Сценарии из [REGRESSION_MATRIX.md](https://file+.vscode-resource.vscode-cdn.net/c%3A/Users/prost/.vscode/extensions/openai.chatgpt-0.4.71-win32-x64/webview/#) не имеют регрессий”.
3. Architecture: “Новых нарушений lint-границ нет, arch-metrics не хуже baseline”.
4. Docs: “Изменения отражены в релевантной docs/ADR”.

Если нужно, следующим сообщением дам это же в формате CSV для Jira Import с колонками Issue Type, Summary, Description, Epic Link, Story Points, Labels, Components, Depends On.
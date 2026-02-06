# NodePrint - Project State

## Описание проекта

NodePrint — веб-приложение для проектирования каркасных 3D-структур из стержней и 3D-печатных коннекторов. React + TypeScript + Three.js + Zustand.

## Текущее состояние

**Статус:** Подготовка к масштабному рефакторингу
**Последнее обновление:** 2026-02-06

### Активный рефакторинг

План рефакторинга: `refactoring.md`

**Baseline зафиксирован:**
- projectStore.ts: 2788 строк (цель: <700)
- uiStore.ts: 1005 строк (цель: <700)
- MaterialsTab.tsx: 5932 строки (цель: <350)
- materialsService.ts: 1744 строки (цель: <400)
- **Всего в монолитах: 11,469 строк**

**Архитектурные нарушения:**
- 1 нарушение services→stores (skelcadClient.ts)
- 8 getState() вызовов в компонентах

### Приоритеты выполнения

```
EP01 Guardrails ← ТЕКУЩИЙ
  └─ EP02 Safety Net
      └─ EP03 Types
          └─ EP04 Services
              └─ EP05 Project Store Slices
                  └─ EP06 UI Store Slices
                      └─ EP07-EP11...
```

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

- 2026-02-06: Подготовка к рефакторингу
  - Созданы ADR документы
  - Зафиксирован baseline
  - Создан arch-metrics.mjs
  - Добавлены featureFlags
  - Обновлён eslint.config.js с правилами границ
- 2026-01-22: Проект добавлен в систему управления

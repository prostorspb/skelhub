# ADR-0001: Layered Architecture

**Status:** Proposed
**Date:** 2026-02-06
**Decision Makers:** @alex, @claude

## Context

Проект NodePrint имеет архитектурный долг в виде монолитных файлов:
- `projectStore.ts` (2787 строк, 74 actions)
- `uiStore.ts` (1004 строки, 81 actions)
- `MaterialsTab.tsx` (5931 строка)
- `materialsService.ts` (1743 строки)

Текущие проблемы:
1. Services импортируют stores (`skelcadClient.ts` → `authStore`)
2. Side effects (fetch/localStorage) внутри stores
3. Дублирование компонентов между `src/` и `packages/engine/`
4. Типы дублируются между `src/types` и `packages/types`

## Decision

Принимаем слоёную архитектуру с чёткими границами:

```
┌─────────────────────────────────────────────────┐
│                  app (UI Layer)                 │
│  components, pages, layouts                     │
├─────────────────────────────────────────────────┤
│                features (Use Cases)             │
│  admin/materials, studio, frame                 │
├─────────────────────────────────────────────────┤
│                 domain (State)                  │
│  stores/slices, selectors, hooks                │
├─────────────────────────────────────────────────┤
│              infrastructure (I/O)               │
│  services/api, repositories, adapters           │
└─────────────────────────────────────────────────┘
```

### Правила импортов

| From | Can Import |
|------|------------|
| app | features, domain, infrastructure |
| features | domain, infrastructure |
| domain | infrastructure (только через interfaces) |
| infrastructure | ничего из проекта |

### Запрещено

1. `services` → `stores` (инвертировать через DI)
2. `components` → `localStorage/window` напрямую
3. Прямые `getState()` вызовы в render-path компонентов

## Consequences

### Positive
- Тестируемость: stores и services изолированы
- Предсказуемость: dependency graph без циклов
- Переиспользование: @nodeprint/engine можно шарить

### Negative
- Больше boilerplate (interfaces, adapters)
- Временная сложность миграции

### Risks
- Регресс поведения при переносе кода
- Mitigation: characterization tests перед каждым переносом

## Related

- ADR-0002: Store Slices Architecture
- ADR-0003: Engine Adoption Strategy

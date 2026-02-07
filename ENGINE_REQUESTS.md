# ENGINE_REQUESTS.md

Запросы к движку SKELCAD из проекта NodePrint.

> Этот файл — **оглавление**. Детали каждого запроса в папке `engine_requests/`.
>
> Claude должен активно работать с этими файлами:
> - Добавлять новые запросы при разработке (используй `_TEMPLATE.md`)
> - Отмечать resolved когда движок обновлён
> - Приоритизировать по важности для продукта

---

## Приоритеты

| Приоритет | Значение | Действие |
|-----------|----------|----------|
| `blocking` | Без этого продукт не работает | Ждать или искать workaround |
| `high` | Критично для MVP | Реализовать в ближайшее время |
| `medium` | Улучшит UX, можно обойтись | Следующая итерация |
| `low` | Nice to have | Бэклог |

---

## Summary

| REQ | Название | Статус | Приоритет | Реализация в SKELCAD |
|-----|----------|--------|-----------|----------------------|
| [001](engine_requests/REQ-001-stl-export.md) | STL Export | `resolved` | `blocking` | `services/export/src/exporters/stl.rs` |
| [002](engine_requests/REQ-002-connector-generation.md) | Connector Generation | `resolved` | `blocking` | `services/geometry/src/connectors/` |
| [003](engine_requests/REQ-003-bom-rod-lengths.md) | BOM with rod lengths | `resolved` | `high` | `services/export/src/exporters/bom.rs` |
| [004](engine_requests/REQ-004-rod-profiles-library.md) | Rod Profiles Library | `resolved` | `high` | `services/gateway/src/routes/kb.ts` + `services/kb/seed/profiles.json` |
| [005](engine_requests/REQ-005-printability-validation.md) | Printability Validation | `resolved` | `medium` | `services/geometry/src/connectors/printability.rs` |
| [010](engine_requests/REQ-010-delete-project.md) | Delete Project | `pending` | `medium` | — |
| [011](engine_requests/REQ-011-kb-service.md) | KB Service в Docker | `pending` | `medium` | — |
| [012](engine_requests/REQ-012-connector-generation.md) | Connector Generation REST API | `pending` | `blocking` | — |
| [013](engine_requests/REQ-013-constraint-solver.md) | Geometric Constraint Solver | `pending` | `medium` | — |

---

## Quick Links

### Pending Requests
- [REQ-010: Delete Project](engine_requests/REQ-010-delete-project.md) — для личного кабинета
- [REQ-011: KB Service](engine_requests/REQ-011-kb-service.md) — для полной библиотеки профилей
- [REQ-012: Connector Generation REST API](engine_requests/REQ-012-connector-generation.md) — **BLOCKING** для экспорта коннекторов
- [REQ-013: Constraint Solver](engine_requests/REQ-013-constraint-solver.md) — для параметрического редактирования

### Resolved
- [REQ-001: STL Export](engine_requests/REQ-001-stl-export.md)
- [REQ-002: Connector Generation](engine_requests/REQ-002-connector-generation.md)
- [REQ-003: BOM with rod lengths](engine_requests/REQ-003-bom-rod-lengths.md)
- [REQ-004: Rod Profiles Library](engine_requests/REQ-004-rod-profiles-library.md)
- [REQ-005: Printability Validation](engine_requests/REQ-005-printability-validation.md)

---

## Создание нового запроса

1. Скопируй шаблон: `engine_requests/_TEMPLATE.md`
2. Переименуй: `REQ-XXX-short-name.md`
3. Заполни все секции
4. Добавь строку в таблицу Summary выше
5. Добавь ссылку в секцию Pending Requests

---

## Связь с SKELCAD

При обновлении движка:
1. Проверь этот файл на `pending` запросы
2. Если запрос реализован → измени статус на `resolved`
3. Добавь путь к реализации в колонку "Реализация в SKELCAD"
4. Обнови NodePrint код: удали workaround, интегрируй Engine API

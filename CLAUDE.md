# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**NodePrint** — web service for designing printable frame structures using rods, 3D-printed connectors, and panels.

**Vision:**
> Design a frame → Get printable STL files for connectors + rod cut list + assembly instructions

**Target users:** Makers, hobbyists, educators who want to build physical structures from simple materials.

**Built on:** [SKELCAD Engine](../skelcad/) — the backend CAD engine

---

## Relationship with SKELCAD Engine

NodePrint is a **product** built on SKELCAD **engine**.

```
NodePrint (Product)     ←── Uses ───→     SKELCAD (Engine)
├── User-facing UI                         ├── Project Service
├── 3D viewport                            ├── Geometry Service
├── Connector generator                    ├── Export Service
└── User workflows                         └── KB, FEM, etc.
```

### Engine is NOT immutable!

SKELCAD is actively developed. When working on NodePrint:
- If you find missing features in the engine → **add to ENGINE_REQUESTS.md**
- If API is awkward for NodePrint use case → **add to ENGINE_REQUESTS.md**
- If you need new export formats → **add to ENGINE_REQUESTS.md**

**Files:**
- `ENGINE_REQUESTS.md` — оглавление запросов
- `engine_requests/` — папка с детальными ТЗ для каждого запроса
- `engine_requests/_TEMPLATE.md` — шаблон для новых запросов

---

## Core Concepts

### Rods (Стержни)
Any cylindrical object as structural element: pencils, dowels, straws, carbon rods.
- Parameters: diameter, material, available stock lengths

### Connectors (Коннекторы)
3D-printed joints connecting rods at nodes.
- Auto-generated based on angles and rod count
- Exported as STL for printing
- Parameters: hole tolerance, wall thickness, fillet radius

### Panels (Панели)
Flat surfaces filling spaces between rods.
- 3D printed, laser cut, or sheet material
- Parameters: material, thickness, attachment method

### Frame (Каркас)
Complete structure: nodes + members + connectors + panels.

---

## User Workflow

```
1. Create/Import Frame
   ├── Manual: Add nodes, connect with members
   ├── Import: Load from STL → convert to frame
   └── Generate: Describe to LLM → get frame

2. Configure Parameters
   ├── Rod: diameter, material, stock lengths
   ├── Connector: tolerances, wall thickness
   └── Panel: material, attachment

3. Preview & Validate
   ├── 3D visualization
   ├── Structural check (optional FEM)
   └── Printability check

4. Export
   ├── Connectors: STL files
   ├── Rod Cut List: lengths to cut
   ├── Panels: DXF or STL
   └── Assembly Instructions
```

---

## UI Design Philosophy

### Core Principle: "Blueprint Studio"

Визуальная метафора: **3D модель парит над 2D чертежом**.
Контраст между объёмом (модель) и плоскостью (параметры как таблицы на чертеже).

```
┌─────────────────────────────────────────────────────────────┐
│                    VISUAL METAPHOR                          │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│     ┌─────────────┐                                         │
│     │  3D MODEL   │  ← Floating, interactive                │
│     │   (Volume)  │                                         │
│     └─────────────┘                                         │
│            │                                                 │
│            ▼                                                 │
│   ═══════════════════════════════════════                   │
│   │  BLUEPRINT BACKGROUND  │  ← Grid, stats tables          │
│   │  (Flat 2D drawing)     │     like engineering drawing   │
│   ═══════════════════════════════════════                   │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Key UI Principles

#### 1. No Permanent Side Panels
- **Чистый viewport** — модель занимает всё пространство
- Панели появляются **только по запросу** (клик на элемент)
- Никаких постоянных sidebar'ов

#### 2. Almost Automatic Mode
- Умные defaults — всё работает "из коробки"
- AI генерирует frame по описанию
- Коннекторы генерируются автоматически
- Минимум ручных настроек для базового сценария

#### 3. Click-to-Configure (Floating Editor)
- Клик на ноду → появляется FloatingEditor рядом с ней
- Клик на ребро → редактор профиля/материала
- Клик на панель → толщина, материал
- "Apply to This" vs "Apply to All" паттерн

#### 4. Context Ribbon (Templates)
- Горизонтальная лента шаблонов появляется при выделении
- Быстрый выбор пресетов для коннекторов/материалов/панелей
- Скрывается когда ничего не выбрано

#### 5. Command Bar (Bottom Center)
- Единая точка входа для AI и импорта
- Text prompt → AI генерация
- Drag & drop STL → импорт с упрощением
- Минималистичный, не мешает работе

### Module System

```
┌─────────────────────────────────────────────────────────────┐
│  FRAME          │  BUILDER        │  STUDIO                 │
│  (Edit)         │  (Preview)      │  (Export)               │
├─────────────────┼─────────────────┼─────────────────────────┤
│  • Draw nodes   │  • Ghost panels │  • Blueprint background │
│  • Connect      │  • Connectors   │  • Stats tables         │
│  • Delete       │    preview      │  • Export controls      │
│  • AI generate  │  • Validation   │  • Parts breakdown      │
│  • STL import   │                 │                         │
└─────────────────┴─────────────────┴─────────────────────────┘
```

### Visual Style: Glassmorphism

```css
/* Floating panels */
background: rgba(255, 255, 255, 0.95);
backdrop-filter: blur(20px);
border-radius: 24px;
border: 1px solid rgba(226, 232, 240, 1);
box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
```

- Белые/полупрозрачные панели
- backdrop-blur эффект
- Большие скругления (24px)
- Мягкие тени

### Reference Implementation

См. `nodeprint1/` для референсной реализации:
- `Layout.tsx` — основная структура без sidebar
- `CommandBar.tsx` — AI + STL импорт
- `FloatingEditor.tsx` — редактор привязанный к 3D элементу
- `ContextRibbon.tsx` — лента шаблонов
- `StudioBackground.tsx` — blueprint фон с таблицами статистики

---

## Development Philosophy

### Same as SKELCAD

These rules apply to NodePrint development:

#### 1. Contracts First
```
SKELCAD API defines the contract → NodePrint implements against it
```
If SKELCAD API doesn't support what you need → add request to ENGINE_REQUESTS.md

#### 2. No Hidden State
- State in Zustand stores (explicit)
- No global singletons
- No implicit caches

#### 3. Determinism Where Possible
- Same frame config → same connector STL
- Reproducible exports

#### 4. User-Facing Product Rules
- UX over technical purity
- "It just works" for end users
- Hide complexity, expose simplicity

---

## Session Startup

**При старте сессии:**

1. **Прочитай состояние проекта:**
   - Изучи существующий код
   - Проверь `ENGINE_REQUESTS.md` на pending запросы

2. **При работе над фичей:**
   - Если требуется что-то от движка — сначала проверь, есть ли это в SKELCAD
   - Если нет — добавь в `ENGINE_REQUESTS.md`
   - Реализуй workaround если возможно, или отметь как blocked

3. **После работы:**
   - Обнови `ENGINE_REQUESTS.md` если появились новые запросы
   - Отметь resolved запросы если движок был обновлён

---

## Commands

```bash
# Development
pnpm install          # Install dependencies
pnpm dev              # Start dev server

# Build
pnpm build            # Production build
pnpm preview          # Preview production build

# Quality
pnpm lint             # Lint code
pnpm format           # Format code
pnpm test             # Run tests

# SKELCAD Engine (run in ../skelcad/)
cd ../skelcad && docker compose -f infra/docker/docker-compose.yml up -d
```

---

## SKELCAD Integration

### API Client

```typescript
// Use SKELCAD client for all backend operations
const response = await fetch('/api/v1/projects', {
  method: 'POST',
  body: JSON.stringify({ name: 'My Frame' })
});
```

### Key SKELCAD Endpoints Used

| Endpoint | Usage |
|----------|-------|
| `POST /projects` | Create new frame project |
| `POST /projects/{id}/branches/{id}/ops` | Add nodes, members |
| `GET /projects/{id}/branches/{id}/snapshot` | Get current state |
| `POST /geometry/rebuild` | Generate mesh |
| `POST /export` | Export STL, DXF, BOM |

### When SKELCAD Doesn't Have What You Need

1. Check if feature exists in SKELCAD docs: `../skelcad/docs/engine/`
2. If not → add to `ENGINE_REQUESTS.md` as **full specification** (see below)

---

## Parallel Development with SKELCAD Engine

### Reality Check

NodePrint и SKELCAD разрабатываются **параллельно**. Это значит:

1. **Engine ещё не готов** — многие функции отсутствуют
2. **API может меняться** — нужно быть готовым к адаптации
3. **Feedback loop важен** — NodePrint влияет на приоритеты Engine

### Режимы работы

```
┌─────────────────────────────────────────────────────────────┐
│                    DEVELOPMENT MODES                         │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  MODE 1: Engine Ready                                        │
│  ─────────────────                                          │
│  Engine имеет нужную функцию → используем напрямую          │
│                                                              │
│  MODE 2: Workaround                                          │
│  ─────────────────                                          │
│  Engine НЕ имеет функцию, но можно реализовать локально    │
│  → Реализуем workaround + добавляем запрос в Engine         │
│  → Помечаем код как "// WORKAROUND: REQ-XXX"                │
│                                                              │
│  MODE 3: Blocked                                             │
│  ─────────────────                                          │
│  Функция критична и НЕ может быть реализована локально      │
│  → Добавляем запрос как BLOCKING                            │
│  → Ждём реализации в Engine                                  │
│  → Работаем над другими частями                              │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Коммуникация с SKELCAD Team

**КРИТИЧНО:** Запрос к Engine — это НЕ просто "хочу фичу X".

Запрос должен быть **полноценным ТЗ**, которое:
1. Объясняет контекст использования в NodePrint
2. Описывает ожидаемое поведение детально
3. Предлагает конкретное API (proto messages, endpoints)
4. Содержит примеры использования
5. Указывает edge cases и constraints

### Формат ENGINE_REQUESTS.md

```markdown
### REQ-XXX: [Название]

**Статус:** `pending` | `in-progress` | `resolved` | `blocked`
**Приоритет:** `blocking` | `high` | `medium` | `low`
**Дата создания:** YYYY-MM-DD
**Последнее обновление:** YYYY-MM-DD

#### 1. Контекст (Зачем это NodePrint)

[Описание use case в NodePrint. Какой пользовательский сценарий требует эту функцию.]

#### 2. Текущее состояние

[Как сейчас обходится отсутствие (workaround) или почему невозможно обойти (blocking)]

#### 3. Требуемое поведение

[Детальное описание что должно происходить]

**Input:**
- Параметр 1: тип, описание, constraints
- Параметр 2: ...

**Output:**
- Что возвращается
- Формат данных

**Поведение:**
- При нормальном выполнении: ...
- При ошибке валидации: ...
- При отсутствии данных: ...

#### 4. Предлагаемое API

\`\`\`protobuf
// Proto message definitions
message MyRequest {
  string id = 1;
  // ...
}

message MyResponse {
  // ...
}

// Service method
rpc MyMethod(MyRequest) returns (MyResponse);
\`\`\`

**REST mapping (если нужен):**
\`\`\`
POST /api/v1/my-endpoint
Content-Type: application/json

{ "id": "...", ... }
\`\`\`

#### 5. Примеры использования

**Пример 1: Базовый случай**
\`\`\`typescript
// Как NodePrint будет вызывать
const result = await engine.myMethod({
  id: 'abc123',
  // ...
});
// Ожидаемый результат
expect(result.status).toBe('success');
\`\`\`

**Пример 2: Edge case**
\`\`\`typescript
// Когда параметр невалиден
await expect(engine.myMethod({ id: '' }))
  .rejects.toThrow('INVALID_ID');
\`\`\`

#### 6. Constraints и Edge Cases

- [ ] Максимальный размер: ...
- [ ] Минимальные значения: ...
- [ ] Что если пустой input: ...
- [ ] Что если конфликт с существующими данными: ...

#### 7. Зависимости

- Требует: REQ-YYY (если есть)
- Блокирует: [что в NodePrint заблокировано этим]

#### 8. Acceptance Criteria

- [ ] API endpoint доступен
- [ ] Возвращает корректный формат
- [ ] Обрабатывает ошибки как описано
- [ ] Документация обновлена

---
```

### Процесс работы с запросами

```
1. Обнаружил потребность в Engine
   ↓
2. Проверь: есть ли уже запрос в ENGINE_REQUESTS.md?
   ↓
   ├── Да → Обнови если нужно (добавь use case, примеры)
   └── Нет → Создай новый запрос по шаблону выше
   ↓
3. Определи приоритет:
   ├── blocking → Нельзя продолжать без этого
   ├── high → Критично для MVP
   ├── medium → Улучшит UX
   └── low → Nice to have
   ↓
4. Реши: workaround возможен?
   ├── Да → Реализуй, пометь код "// WORKAROUND: REQ-XXX"
   └── Нет → Работай над другими задачами
   ↓
5. После реализации в Engine:
   ├── Обнови статус запроса → resolved
   ├── Удали workaround код
   └── Интегрируй Engine API
```

### Синхронизация с SKELCAD

При работе над NodePrint:
1. **Перед началом сессии:** Проверь `../skelcad/CHANGELOG.md` на новые фичи
2. **Во время работы:** Если Engine обновился — проверь resolved запросы
3. **В конце сессии:** Обнови ENGINE_REQUESTS.md если появились новые потребности

### Workaround Guidelines

Когда реализуешь workaround:

```typescript
// ✅ ПРАВИЛЬНО: Явная пометка + изоляция
// WORKAROUND: REQ-001 (STL Export)
// TODO: Remove when Engine supports ExportSTL
function generateSTLLocally(geometry: Geometry): Blob {
  // ... local implementation
}

// ❌ НЕПРАВИЛЬНО: Скрытый workaround
function exportGeometry(geometry: Geometry): Blob {
  // непонятно что это workaround
}
```

**Правила workaround:**
1. Всегда помечай `// WORKAROUND: REQ-XXX`
2. Изолируй в отдельный файл/функцию
3. Не оптимизируй workaround код — он временный
4. Пиши TODO с условием удаления

---

## Agent Constraints

### ALLOWED:
- Create/modify NodePrint frontend code
- Add engine requests to `ENGINE_REQUESTS.md`
- Implement workarounds for missing engine features
- Suggest engine improvements

### FORBIDDEN:
- Modify SKELCAD code directly from NodePrint context
- Implement backend logic that should be in engine
- Skip adding engine requests when features are missing
- Assume engine limitations are permanent

### NO WORKAROUNDS (CRITICAL):
Same rules as SKELCAD:
- **Never do anything "quickly" or "temporarily"**
- **Never skip steps when something fails** — STOP and ask
- **Never continue with degraded functionality**
- If SKELCAD API doesn't work → STOP, report, add to ENGINE_REQUESTS.md

---

## Error Handling

```typescript
// Always handle SKELCAD API errors gracefully
try {
  const result = await skelcadApi.createProject(data);
} catch (error) {
  if (error.code === 'VALIDATION_ERROR') {
    // Show user-friendly message
  } else if (error.code === 'UNAVAILABLE') {
    // SKELCAD not running - show connection error
  }
}
```

---

## File Structure

```
nodeprint/
├── src/
│   ├── components/
│   │   ├── layout/           # Layout, TopToolbar, Sidebar, StatusBar, ViewControls
│   │   ├── panels/           # ConnectorsPanel, RodsPanel, ExportPanel
│   │   └── viewport/         # Viewport, NodeMesh, EdgeMesh
│   ├── services/             # SKELCAD Engine API clients
│   │   ├── skelcadClient.ts  # Core API client with typed methods
│   │   ├── connectorService.ts
│   │   ├── exportService.ts
│   │   ├── bomService.ts
│   │   └── profileService.ts
│   ├── stores/               # Zustand state management
│   │   ├── projectStore.ts   # Project data (nodes, edges, connectors, panels)
│   │   └── uiStore.ts        # UI state (tool, module, selection, language)
│   ├── types/                # TypeScript interfaces
│   └── locales/              # i18n (ru/en)
├── docs/
│   └── 30_connector_system_spec.md  # Connector system specification
├── engine_requests/          # Detailed SKELCAD feature request specs
├── nodeprint1/               # Legacy prototype (reference only)
├── ENGINE_REQUESTS.md        # Summary of pending/resolved engine requests
└── DEVELOPMENT_PLAN.md       # Development roadmap with phases
```

---

## Architecture

### Data Flow

```
User Action → Zustand Store → SKELCAD Engine API → Store Update → React Re-render
```

1. **projectStore** manages project state (nodes, edges, connectors, panels)
2. **uiStore** manages UI state (active tool, selection, language)
3. **services/** wrap SKELCAD Engine API with TypeScript types
4. **Viewport** renders Three.js scene via React Three Fiber

### Key Patterns

- **Engine-first:** All geometry operations (STL export, connector generation, BOM) go through SKELCAD Engine API
- **Explicit state:** No hidden state; all data in Zustand stores with localStorage persistence
- **Profile library:** Rod profiles loaded from Engine KB at startup, cached in `profilesLoaded` state
- **Cluster detection:** Super-connectors merge nearby nodes automatically via `detectClusters()`

### SKELCAD Engine API

Base URL configured via `VITE_SKELCAD_URL` env var (default: `http://localhost:8080`).

| Service | Endpoint | Purpose |
|---------|----------|---------|
| Projects | `POST /api/v1/projects` | Create project |
| Connectors | `POST /api/v1/connectors/generate` | Generate connector geometry |
| Export | `POST /api/v1/geometry/export-stl` | Export STL files |
| BOM | `POST /api/v1/export/bom` | Generate cut list |
| Profiles | `GET /api/v1/kb/profiles` | List rod profiles from KB |

---

## Related Documentation

### SKELCAD Engine
- [Engine Overview](../skelcad/docs/engine/README.md)
- [API Reference](../skelcad/docs/engine/api-reference/overview.md)
- [3D Printing Guide](../skelcad/docs/engine/getting-started/domains/3d-printing.md)
- [Data Model](../skelcad/docs/engine/reference/data-model.md)

### SKELCAD Development
- [SKELCAD CLAUDE.md](../skelcad/CLAUDE.md) — development rules

### Shared Tools (skel-ops)
- [Shared Tools](../skel-ops/docs/SHARED_TOOLS.md) — Code RAG search, Telegram bot, infrastructure
- **Code RAG**: `python ../skelcad/tools/code_rag/search.py "query"` — search across all projects
- **Web UI**: `python ../skelcad/tools/code_rag/web_ui.py` — http://localhost:8888

---

## Main Rules

> 1. **NodePrint = User Product, SKELCAD = Engine**
>    Keep this separation clear.
>
> 2. **Engine is evolvable**
>    Missing features go to ENGINE_REQUESTS.md, not hacky workarounds.
>
> 3. **UX First**
>    For users, simplicity > technical elegance.
>
> 4. **Same quality standards as SKELCAD**
>    No quick hacks, proper error handling, deterministic where possible.

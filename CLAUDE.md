# CLAUDE.md

## Проект

**NodePrint** — веб-приложение для проектирования каркасных 3D-структур из стержней и 3D-печатных коннекторов.

**Стек:** React + TypeScript + Three.js (R3F) + Zustand

---

## Команды

```bash
pnpm install          # Установка зависимостей
pnpm dev              # Dev сервер
pnpm build            # Продакшн сборка
pnpm lint             # Линтинг
```

---

## Структура (Monorepo)

```
nodeprint/
├── src/                        # Приложение
│   ├── components/             # UI (viewport, layout, panels)
│   ├── services/               # Бизнес-логика (CSG, snap, export)
│   ├── stores/                 # Zustand (project, ui, auth)
│   └── types/                  # App-specific типы (auth, materials)
├── packages/
│   ├── types/                  # @nodeprint/types — базовые типы
│   └── geometry/               # @nodeprint/geometry — 3D математика
└── pnpm-workspace.yaml
```

---

## Ключевые типы

```typescript
interface Node { id: string; position: [x, y, z]; }
interface Edge { id: string; fromNode: string; toNode: string; profileId: string; }
interface RodProfile { id: string; shape: 'round'|'square'; form: 'tube'|'solid'; outer_diameter: number; }
interface Connector { id: string; type: 'rigid'|'arc'|'hinge'|'ball'; ports: Port[]; }
```

---

## Принципы

1. **Client-first** — всё работает в браузере без бэкенда
2. **Offline-ready** — core функции работают без интернета
3. **Explicit state** — состояние только в Zustand stores
4. **Локализация обязательна** — через `T.ключ`, никакого хардкода

---

## Правила

- Не добавлять backend зависимости для core функций
- Обрабатывать ошибки везде
- Не делать "быстрых" или "временных" решений
- UX важнее технической чистоты

### Локализация (строгое правило)

```typescript
// ❌ ЗАПРЕЩЕНО
{language === 'ru' ? 'Сохранить' : 'Save'}

// ✅ ПРАВИЛЬНО
const T = useUIStore((s) => s.t)();
{T.file.save}
```

---

## Installed Skills

Скиллы в `.claude/skills/` автоматически применяются:

| Скилл | Описание |
|-------|----------|
| `react-best-practices` | React/Next.js оптимизация |
| `threejs-fundamentals` | Three.js: сцена, камера, рендерер |
| `threejs-geometry` | BufferGeometry, InstancedMesh |
| `threejs-interaction` | Raycaster, drag&drop |
| `frontend-design` | UI дизайн, типографика |
| `webapp-testing` | E2E тестирование |

---

## Agent Commands

| Команда | Триггер | Описание |
|---------|---------|----------|
| `/skel` | "создай куб/стол/скелет" | Создание проектов |
| `/hub` | "коннектор/шарнир/ball joint" | Специалист по коннекторам |
| `/admin` | "пользователи/роли/аудит" | Администрирование |
| `/mats` | "профили/материалы/каталог" | Каталог материалов |
| `/test` | "тесты/E2E/сценарии" | UI тестирование |

---

## Детальный контекст

Загружай по необходимости (экономия токенов):

| Файл | Когда нужен |
|------|-------------|
| `.claude/context/architecture.md` | Структура проекта, типы, stores, сервисы |
| `.claude/context/i18n.md` | Работа с локализацией |
| `.claude/context/supabase.md` | База данных, миграции, роли |
| `.claude/context/nprint.md` | Формат файлов, модульные проекты |
| `.claude/context/modules.md` | Выделение npm-пакетов |

---

## Пакеты (packages/)

| Пакет | Описание |
|-------|----------|
| `@nodeprint/engine` | Ядро редактора — stores, context, viewport компоненты |
| `@nodeprint/types` | Node, Edge, Connector, Constraint — базовые типы |
| `@nodeprint/geometry` | distance, normalize, edgeDirection — 3D математика |

### @nodeprint/engine (главный пакет)

Расположение: `packages/engine/`

**Архитектура:**
- Vanilla Zustand stores с factory pattern
- Context-based dependency injection (EngineProvider)
- Компоненты используют `useEngineProject()` / `useEngineUI()` вместо прямого импорта stores

**Содержимое:**
```
packages/engine/
├── src/
│   ├── stores/slices/     # nodesSlice, edgesSlice, uiSlice, etc.
│   ├── context/           # EngineProvider, useEngineProject, useEngineUI
│   ├── components/        # NodeMesh, EdgeMesh, ReinforcementTool
│   └── index.ts           # Public API
```

**Использование в skel-engine:**
```tsx
import { EngineProvider } from '@nodeprint/engine';
import { useEngineProject } from '@nodeprint/engine';

// skel-engine ссылается через file: dependency
// "@nodeprint/engine": "file:../nodeprint/packages/engine"
```

**Редактирование движка:**
- Исходники только в `nodeprint/packages/engine/`
- skel-engine использует симлинк через file: — изменения видны сразу в обоих проектах
- Hot reload работает в обоих dev серверах

```bash
pnpm -r build                            # Собрать все
pnpm --filter @nodeprint/types build     # Только types
```

---

## Связанные проекты

| Проект | Путь | Описание |
|--------|------|----------|
| **skel-engine** | `C:\Users\prost\works\skel-engine` | Минимальный движок (без cloud/admin) |

skel-engine — отдельный репозиторий, выделен из NodePrint для переиспользования.
Подробности: `C:\Users\prost\works\skel-engine\CLAUDE.md`

---

## Быстрые ссылки

| Документ | Описание |
|----------|----------|
| `docs/CONNECTOR_REFERENCE.md` | Справочник коннекторов |
| `docs/CONSTRAINTS_MANUAL.md` | Система ограничений |
| `docs/NPRINT_FORMAT_MANUAL.md` | Формат NPrint |
| `docs/MODULAR_PROJECTS.md` | Модульные проекты |
| `docs/AI_INDEX_STANDARD.md` | Индексация больших файлов |

---

## Supabase (кратко)

```
URL: https://sozjrhdclneprpjzryja.supabase.co
```

**Миграции:**
```bash
node scripts/supabase-migrate.mjs --check
node scripts/supabase-migrate.mjs docs/supabase_schema_v5_materials.sql
```

**Подробности:** `.claude/context/supabase.md`

---

## Тестирование (кратко)

```bash
pnpm test:e2e              # Все тесты
pnpm test:e2e:ui           # Интерактивный UI
```

**Test Bridge:** `window.__NODEPRINT_TEST__` в dev-режиме

**Подробности:** `/test` skill или `docs/TESTING_MANUAL.md`

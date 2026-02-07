# Архитектура NodePrint

## Структура проекта

```
src/
├── components/
│   ├── layout/       # Layout, TopToolbar, Sidebar, StatusBar, CommandBar
│   ├── panels/       # RodsPanel, ExportPanel, ConnectorsPanel, PanelsPanel
│   ├── viewport/     # Viewport, NodeMesh, EdgeMesh, ConnectorMesh, DraggableNode
│   ├── studio/       # StudioMode, StudioOverlay, ConnectorCarousel
│   ├── editor/       # FloatingEditor
│   ├── ribbon/       # ContextRibbon
│   ├── admin/        # AdminPanel, UserList, AuditLog
│   ├── auth/         # Login, Register, AuthGuard
│   ├── materials/    # ProfileBrowser, MaterialEditor
│   └── ui/           # Button, Modal, Input, I18nTextInput
├── services/
│   ├── connectorCSG.ts       # CSG генерация коннекторов
│   ├── hingeCSG.ts           # Генерация шарниров
│   ├── ballJointCSG.ts       # Генерация шаровых соединений
│   ├── localExportService.ts # STL экспорт
│   ├── localBomService.ts    # Расчёт BOM
│   ├── profileService.ts     # Профили стержней
│   ├── snapService.ts        # Система привязок
│   ├── constraintService.ts  # Геометрические ограничения
│   ├── constraintSolver.ts   # Решатель ограничений
│   ├── patternService.ts     # Паттерны (массивы, зеркало)
│   ├── stockLengthService.ts # Оптимизация раскроя
│   ├── nprintContainerService.ts # NPrint формат
│   └── materialsService.ts   # Каталог материалов (Supabase)
├── stores/
│   ├── projectStore.ts   # Состояние проекта (nodes, edges, connectors)
│   ├── uiStore.ts        # UI состояние (tool, selection, language)
│   ├── authStore.ts      # Авторизация + облако
│   ├── constraintStore.ts # Настройки ограничений
│   ├── materialsStore.ts # Кэш материалов
│   └── adminStore.ts     # Админ-панель
├── types/
│   ├── index.ts          # Node, Edge, Connector, Profile
│   ├── constraints.ts    # Типы ограничений (24 типа)
│   ├── project.ts        # ProjectData, ProjectMetadata
│   ├── nprint.ts         # NPrint формат
│   └── materials.ts      # Каталог материалов, I18nText
├── hooks/                # React хуки
├── utils/                # Утилиты (axisSnap, shapeGeometry)
├── constants/            # Константы (i18n, colors)
└── locales/              # i18n (ru/en)
```

---

## Ключевые типы

```typescript
interface Node {
  id: string;
  position: [number, number, number];
  connectorId?: string;
}

interface Edge {
  id: string;
  fromNode: string;
  toNode: string;
  profileId: string;
}

interface RodProfile {
  id: string;
  name: string;
  shape: 'round' | 'square' | 'polygon';
  form: 'tube' | 'solid';
  outer_diameter: number;
  wall_thickness?: number;
}

interface Connector {
  id: string;
  nodeIds: string[];
  type: 'rigid' | 'arc' | 'hinge' | 'ball';
  coreConfig: { type: 'sphere' | 'cube'; size: number };
  ports: Port[];
  geometry?: ConnectorGeometry;
}

interface Port {
  direction: [number, number, number];
  rodDiameter: number;
  insertionDepth: number;
  edgeId?: string;
}
```

---

## Архитектура данных

```
User Action → Zustand Store → Service → Store Update → React Re-render
```

### Stores

| Store | Назначение |
|-------|------------|
| `projectStore` | Геометрия проекта: nodes, edges, connectors, panels, constraints |
| `uiStore` | UI: активный инструмент, выбор, язык, view mode |
| `authStore` | Авторизация, профиль пользователя, cloud sync |
| `constraintStore` | Настройки решателя ограничений |
| `materialsStore` | Кэш каталога материалов |
| `adminStore` | Список пользователей, audit log |

### Потоки данных

**Редактирование узла:**
```
Click on Node → uiStore.setSelection()
             → Drag → projectStore.updateNodePosition()
             → constraintSolver.solve()
             → projectStore.updateConnectors()
             → React re-render
```

**Экспорт STL:**
```
Click Export → localExportService.exportConnectorSTL()
            → connectorCSG.buildConnectorGeometry()
            → STLExporter.parse()
            → Download Blob
```

---

## Сервисы

| Сервис | Назначение | Зависимости |
|--------|------------|-------------|
| `connectorCSG.ts` | CSG генерация rigid коннекторов | Three.js, three-bvh-csg |
| `hingeCSG.ts` | Генерация шарниров (pin, barrel, living) | Three.js, three-bvh-csg |
| `ballJointCSG.ts` | Генерация шаровых соединений | Three.js, three-bvh-csg |
| `localExportService.ts` | STL экспорт через STLExporter | Three.js |
| `localBomService.ts` | Расчёт BOM (Bill of Materials) | — |
| `snapService.ts` | Привязки: node, midpoint, edge, grid, axis, polar | — |
| `constraintService.ts` | Валидация и применение ограничений | — |
| `constraintSolver.ts` | Итеративный решатель, DOF расчёт | — |
| `patternService.ts` | Массивы, зеркало, сетка | — |
| `stockLengthService.ts` | Оптимизация раскроя стержней | — |
| `nprintContainerService.ts` | Создание/загрузка .nprint файлов | jszip |
| `profileService.ts` | Загрузка профилей (hardcoded или API) | — |
| `materialsService.ts` | CRUD каталога материалов | Supabase |

---

## Режимы работы

| Режим | Описание |
|-------|----------|
| `frame` | Редактирование каркаса (nodes, edges) |
| `studio` | Просмотр и экспорт коннекторов |
| `assembly` | Сборка модульных проектов |

---

## Инструменты (Tools)

| Tool | Описание |
|------|----------|
| `select` | Выбор узлов и рёбер |
| `draw` | Рисование рёбер |
| `move` | Перемещение узлов |
| `dimension` | Добавление размеров |
| `constraint` | Добавление ограничений |
| `pattern` | Создание массивов/зеркал |

---

## AI-Index

Большие файлы (>200 строк) содержат оглавление с номерами строк:

```typescript
/**
 * @ai-index
 * @generated 2026-01-18T10:00:00Z
 * @total-lines 2260
 *
 * | Section              | Line | End  | Size |
 * |--------------------- |------|------|------|
 * | types/state          |   68 |  244 |  177 |
 * | store/nodes          |  363 |  454 |   92 |
 */
```

**Индексированные файлы:**
- `src/stores/projectStore.ts` — 25 секций

**Команды:**
```bash
node scripts/ai-index.mjs src/stores/projectStore.ts
node scripts/ai-index.mjs src/stores/projectStore.ts --verify
```

Подробности: `docs/AI_INDEX_STANDARD.md`

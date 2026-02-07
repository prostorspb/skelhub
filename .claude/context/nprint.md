# NPrint — Формат файла проекта

NodePrint поддерживает два формата файлов:

| Формат | Расширение | Описание |
|--------|------------|----------|
| **NPrint** | `.nprint` | Модульный ZIP-контейнер (рекомендуется) |
| **JSON** | `.json` | Простой JSON (legacy, для совместимости) |

---

## Интерфейс

**Экспорт/Импорт через меню "Файл":**
- TopToolbar → кнопка "Файл" → выпадающее меню
- Export .nprint — модульный формат
- Export .json — совместимый формат
- Open File... — открыть .nprint или .json

**Drag & Drop:**
- Перетащить файл на CommandBar (внизу экрана)
- Поддерживаются: `.nprint`, `.json`, `.stl`

---

## Структура .nprint

```
project.nprint (ZIP)
├── [Content_Types].xml       # OPC стандарт
├── _rels/.rels
├── meta/
│   ├── manifest.json         # Метаданные
│   └── thumbnail.png         # Превью
├── skeleton/
│   └── skeleton.json         # Универсальные nodes/edges
└── extensions/
    └── nodeprint/
        └── extension.json    # Коннекторы, панели, constraints
```

---

## Ключевые типы

```typescript
// Skeleton — универсальный слой (читается любым приложением)
interface SkeletonData {
  schemaVersion: '1.0';
  units: 'mm' | 'cm' | 'm' | 'in';
  nodes: Record<string, { id: string; position: [x, y, z] }>;
  edges: Record<string, { id: string; fromNode: string; toNode: string; profileId: string }>;
  customProfiles: Record<string, SkeletonProfile>;
}

// Extension — app-specific данные
interface NodePrintExtension {
  extensionType: 'nodeprint';
  schemaVersion: '1.0';
  connectorConfig: ConnectorConfig;
  connectors: Record<string, Connector>;
  arcEdges: Record<string, ArcEdge>;
  panels: Record<string, Panel>;
  constraints: Record<string, Constraint>;
  construction: { lines, referencePoints };
}
```

---

## API

```typescript
// Экспорт
const blob = await createNPrintZip(projectData, connectors, options);

// Импорт
const loaded = await loadNPrintZip(file);
const projectData = nprintToProjectData(loaded);

// Определение типа файла
const fileType = detectFileType(file); // 'nprint' | 'json' | 'unknown'

// Извлечение skeleton (для других приложений)
const skeleton = await extractSkeleton(file);
```

---

## Файлы

| Файл | Описание |
|------|----------|
| `src/types/nprint.ts` | TypeScript типы |
| `src/services/nprintContainerService.ts` | Создание/загрузка ZIP |
| `docs/NPRINT_FORMAT_MANUAL.md` | Полный мануал |

---

## Модульные проекты

Для сложных структур (скелет, здание, механизм) используй **модульную архитектуру**.

### Иерархия

```
Assembly → Domain → Module → Component → Element → Node/Edge
Сборка   → Домен  → Модуль → Компонент → Элемент → Узел/Ребро
```

### Структура папок

```
projects/{name}/
├── manifest.json         # Главный файл
├── _build/
│   └── assembled.json    # Собранный проект
├── {domain}/
│   ├── _domain.json
│   └── {module}/
│       ├── _module.json
│       └── {component}.json
```

### Адресация

```
{domain}/{module}/{component}:{port}

Примеры:
  axial/spine/cervical:c1_superior
  floor1/room-a/wall-north:door_frame
```

### Команды

```bash
# Показать структуру
/skel tree human-skeleton

# Редактировать компонент
/skel edit axial/spine/cervical

# Собрать проект
node scripts/assemble.mjs projects/human-skeleton

# Валидация
node scripts/assemble.mjs projects/human-skeleton --validate
```

### Workflow

1. **Простые проекты** (<50 узлов) → один JSON файл
2. **Сложные проекты** (>50 узлов) → модульная структура

**Подробности:** `docs/MODULAR_PROJECTS.md`

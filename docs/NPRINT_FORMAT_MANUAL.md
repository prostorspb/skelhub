# NPrint Format Manual

Руководство по модульному формату файлов проекта NodePrint (.nprint).

## Обзор

NPrint — это новый модульный формат файла проекта с двухслойной архитектурой:

```
┌─────────────────────────────────────────────┐
│             .nprint (ZIP)                    │
│  ┌───────────────────────────────────────┐  │
│  │  extensions/nodeprint/extension.json  │  │ ← Коннекторы, панели, ограничения
│  ├───────────────────────────────────────┤  │
│  │  skeleton/skeleton.json               │  │ ← Nodes, Edges (универсально)
│  ├───────────────────────────────────────┤  │
│  │  meta/manifest.json + thumbnail.png   │  │ ← Метаданные, превью
│  └───────────────────────────────────────┘  │
└─────────────────────────────────────────────┘
```

### Преимущества

| Особенность | Описание |
|-------------|----------|
| **Портируемость** | Skeleton-слой читается любым приложением |
| **Модульность** | Расширения можно добавлять/игнорировать |
| **OPC-совместимость** | Стандартный формат упаковки |
| **Обратная совместимость** | Импорт старых JSON файлов |

---

## Использование в интерфейсе

### Экспорт проекта

1. Нажмите кнопку **"Файл"** в верхней панели
2. Выберите формат:
   - **Export .nprint** — модульный формат (рекомендуется)
   - **Export .json** — для совместимости со старыми версиями

### Импорт проекта

**Способ 1: Меню "Файл"**
1. Нажмите **"Файл"** → **"Открыть файл..."**
2. Выберите файл `.nprint` или `.json`

**Способ 2: Drag & Drop**
1. Перетащите файл на CommandBar (внизу экрана)
2. Поддерживаются: `.nprint`, `.json`, `.stl`

**Способ 3: Кнопка 📎**
1. Нажмите кнопку скрепки в CommandBar
2. Выберите файл

---

## Структура файла .nprint

```
project.nprint
├── [Content_Types].xml       # MIME типы (OPC стандарт)
├── _rels/.rels               # Корневые связи
├── meta/
│   ├── manifest.json         # Манифест проекта
│   └── thumbnail.png         # Превью 256x256
├── skeleton/
│   └── skeleton.json         # Универсальный каркас
└── extensions/
    └── nodeprint/
        └── extension.json    # NodePrint-специфичные данные
```

### manifest.json

```json
{
  "formatVersion": "1.0",
  "meta": {
    "id": "uuid-проекта",
    "name": "Название проекта",
    "createdAt": "2026-01-25T12:00:00Z",
    "modifiedAt": "2026-01-25T12:00:00Z",
    "createdBy": "NodePrint",
    "appVersion": "2.0",
    "stats": {
      "nodeCount": 8,
      "edgeCount": 12,
      "connectorCount": 8
    }
  },
  "skeleton": { ... },
  "extensions": {
    "nodeprint": {
      "type": "nodeprint",
      "path": "extensions/nodeprint/extension.json",
      "schemaVersion": "1.0"
    }
  }
}
```

### skeleton.json (Универсальный слой)

```json
{
  "schemaVersion": "1.0",
  "units": "mm",
  "nodes": {
    "n0": { "id": "n0", "position": [0, 0, 0] },
    "n1": { "id": "n1", "position": [100, 0, 0] }
  },
  "edges": {
    "e0": {
      "id": "e0",
      "fromNode": "n0",
      "toNode": "n1",
      "profileId": "skewer_4"
    }
  },
  "customProfiles": {}
}
```

### extension.json (NodePrint-специфичные данные)

```json
{
  "extensionType": "nodeprint",
  "schemaVersion": "1.0",
  "connectorConfig": {
    "coreConfig": { "type": "sphere", "size": 15 },
    "tolerance": 0.2,
    "insertionDepth": 10,
    ...
  },
  "connectors": { ... },
  "arcEdges": { ... },
  "panels": { ... },
  "constraints": { ... },
  "construction": {
    "lines": { ... },
    "referencePoints": { ... }
  }
}
```

---

## Использование другими приложениями

### Чтение skeleton (универсальный способ)

```typescript
import JSZip from 'jszip';

async function readSkeleton(file: File) {
  const zip = await JSZip.loadAsync(file);
  const skeletonFile = zip.file('skeleton/skeleton.json');
  const json = await skeletonFile.async('string');
  return JSON.parse(json);
}

// Использование
const skeleton = await readSkeleton(nprintFile);
console.log(skeleton.nodes); // Узлы
console.log(skeleton.edges); // Рёбра
```

### Добавление своего расширения

```typescript
import { addExtension } from '@nodeprint/core';

// Добавляем расширение "animation"
const newFile = await addExtension(nprintFile, 'animation', {
  extensionType: 'animation',
  schemaVersion: '1.0',
  keyframes: [...],
  timeline: {...}
});
```

### Создание skeleton-only файла

```typescript
import { createSkeletonOnlyNPrint } from '@nodeprint/core';

const skeleton = {
  schemaVersion: '1.0',
  units: 'mm',
  nodes: { ... },
  edges: { ... },
  customProfiles: {}
};

const blob = await createSkeletonOnlyNPrint(skeleton, {
  name: 'My Skeleton'
});
```

---

## API Reference

### Основные функции

| Функция | Описание |
|---------|----------|
| `createNPrintZip(project, connectors, options)` | Создать .nprint файл |
| `loadNPrintZip(file)` | Загрузить .nprint файл |
| `projectDataToNPrint(project)` | Конвертировать в NPrint формат |
| `nprintToProjectData(loaded)` | Конвертировать из NPrint |
| `validateNPrintContainer(container)` | Валидация контейнера |
| `detectFileType(file)` | Определить тип файла |
| `extractSkeleton(file)` | Извлечь только skeleton |
| `addExtension(file, type, data)` | Добавить расширение |

### Опции экспорта

```typescript
interface NPrintExportOptions {
  includeThumbnail?: boolean;    // Включить превью
  compressionLevel?: number;     // 0-9, по умолчанию 6
  includeNodePrintExtension?: boolean;  // Включить расширение
  skeletonOnly?: boolean;        // Только skeleton
}
```

### Опции импорта

```typescript
interface NPrintImportOptions {
  skeletonOnly?: boolean;  // Игнорировать расширения
  merge?: boolean;         // Объединить с текущим проектом
  mergeOffset?: Vector3;   // Смещение при объединении
}
```

---

## Миграция со старого формата

### Автоматическая

NodePrint автоматически определяет формат файла:
- `.nprint` → загружается как NPrint
- `.json` → загружается как legacy JSON

### Ручная конвертация

```bash
# Открыть старый JSON
# Меню "Файл" → "Открыть файл..." → выбрать .json

# Сохранить как NPrint
# Меню "Файл" → "Export .nprint"
```

---

## Валидация

### Проверка структуры

```typescript
import { validateNPrintContainer } from '@nodeprint/core';

const result = validateNPrintContainer(container);

if (!result.valid) {
  console.error('Errors:', result.errors);
}

if (result.warnings.length > 0) {
  console.warn('Warnings:', result.warnings);
}
```

### Коды ошибок

| Код | Описание |
|-----|----------|
| `MISSING_VERSION` | Отсутствует версия формата |
| `MISSING_META` | Отсутствует секция meta |
| `MISSING_SKELETON` | Отсутствует skeleton |
| `INVALID_NODES` | Некорректные узлы |
| `INVALID_EDGES` | Некорректные рёбра |
| `INVALID_REF` | Ссылка на несуществующий элемент |

---

## Тестирование

### Unit тесты

```bash
pnpm test:run tests/unit/services/nprintContainerService.test.ts
```

### E2E тесты

```bash
pnpm test:e2e tests/e2e/nprint/
```

---

## Совместимость

| Версия | Формат | Статус |
|--------|--------|--------|
| 1.x | .json | Legacy (поддерживается) |
| 2.0+ | .nprint | Рекомендуется |

---

## FAQ

### Чем .nprint лучше .json?

1. **Модульность** — skeleton отделён от app-specific данных
2. **Расширяемость** — легко добавлять новые расширения
3. **Портируемость** — skeleton читается любым приложением
4. **Стандарт** — OPC формат, как .docx, .xlsx

### Можно ли редактировать .nprint вручную?

Да, это ZIP-архив. Можно открыть архиватором и редактировать JSON файлы.

### Будет ли поддержка .json в будущем?

Да, обратная совместимость сохраняется. Но рекомендуется использовать .nprint.

### Как добавить свой формат расширения?

1. Создайте JSON с `extensionType` и `schemaVersion`
2. Используйте `addExtension()` для добавления в существующий файл
3. Зарегистрируйте обработчик в своём приложении

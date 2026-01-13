# ZIP-архив для batch-экспорта

## 1. Назначение

Создание ZIP-архива с отдельными файлами SCAD для каждого коннектора или панели.

## 2. Формат архива

```
archive.zip
├── connector_001.scad
├── connector_002.scad
├── connector_003.scad
└── panel_001.scad
```

## 3. Именование файлов

| Тип | Формат | Пример |
|-----|--------|--------|
| Коннектор | connector_{nodeId}.scad | connector_7f9a.scad |
| Super Connector | super_connector_{clusterId}.scad | super_connector_1.scad |
| Панель | panel_{panelId}.scad | panel_b3c2.scad |

## 4. Формат данных архива

```json
{
  "files": [
    {
      "name": "connector_7f9a.scad",
      "content": "module connector_7f9a() { ... }"
    },
    {
      "name": "connector_3d2f.scad",
      "content": "module connector_3d2f() { ... }"
    }
  ]
}
```

## 5. Использование

ZIP-архив используется для:
- Batch-печати на нескольких принтерах
- Передачи файлов в производство
- Архивирования результатов

## 6. Преимущества

| Преимущество | Описание |
|--------------|----------|
| Один файл | Удобство передачи |
| Раздельные файлы | Гибкость печати |
| Структурированные имена | Лёгкая идентификация |

## 7. Связанные файлы

- [Обзор экспорта](./export-overview.md)
- [Экспорт коннекторов](./openscad-connectors.md)
- [Экспорт панелей](./openscad-panels.md)

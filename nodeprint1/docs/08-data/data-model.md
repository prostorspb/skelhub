# Модели данных

## 1. Назначение

Модели данных определяют структуру хранения информации о конструкции.

## 2. Узел (Node)

```json
{
  "id": "node-uuid",
  "position": [x, y, z],
  "connector": {
    "type": "simple | primitive | bionic | ai_strict | ai_organic",
    "aiPrompt": "optional prompt",
    "aiCode": "optional generated SCAD"
  }
}
```

## 3. Ребро (Edge)

```json
{
  "id": "edge-uuid",
  "from": "node-id",
  "to": "node-id",
  "material": "material-id"
}
```

## 4. Панель (Panel)

```json
{
  "id": "panel-uuid",
  "nodeIds": ["node-1", "node-2", "node-3"],
  "thickness": 5,
  "gap": 2,
  "color": "#ffffff",
  "opacity": 0.5
}
```

## 5. Материал (Material)

```json
{
  "id": "material-uuid",
  "name": "Название",
  "profile": "round | square | polygon",
  "construction": "tube | solid",
  "connectionType": "sleeve | peg",
  "outerDiameter": 21.3,
  "wallThickness": 2.7,
  "sides": 6,
  "insertionDepth": 15,
  "maxLength": 2000,
  "color": "#ef4444"
}
```

## 6. Проект (Project)

```json
{
  "id": "project-uuid",
  "name": "Название",
  "created": "ISO timestamp",
  "modified": "ISO timestamp",
  "nodes": {
    "node-id": {...}
  },
  "edges": {
    "edge-id": {...}
  },
  "panels": {
    "panel-id": {...}
  },
  "materials": {
    "material-id": {...}
  },
  "settings": {
    "language": "ru",
    "gridSnap": 10
  }
}
```

## 7. Связанные файлы

- [Управление состоянием](./state-management.md)
- [Модуль Frame](../../02-modules/frame/frame-module.md)
- [Модуль Rods](../../02-modules/rods/rods-module.md)

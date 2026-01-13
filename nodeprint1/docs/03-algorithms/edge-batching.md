# Группировка рёбер

## 1. Назначение

Алгоритм группирует рёбра с одинаковой длиной реза для формирования карты раскроя.

## 2. Входные данные

```json
{
  "edges": [
    {"id": "e1", "length": 150, "material": "mat-1", "insertionDepth": 15},
    {"id": "e2", "length": 150, "material": "mat-1", "insertionDepth": 15},
    {"id": "e3", "length": 120, "material": "mat-1", "insertionDepth": 15},
    {"id": "e4", "length": 87, "material": "mat-2", "insertionDepth": 12}
  ]
}
```

## 3. Выходные данные

```json
{
  "groups": [
    {
      "material": "mat-1",
      "cutLength": 120,
      "quantity": 2,
      "edgeIds": ["e1", "e2"],
      "totalLength": 240
    },
    {
      "material": "mat-1",
      "cutLength": 90,
      "quantity": 1,
      "edgeIds": ["e3"],
      "totalLength": 90
    },
    {
      "material": "mat-2",
      "cutLength": 63,
      "quantity": 1,
      "edgeIds": ["e4"],
      "totalLength": 63
    }
  ]
}
```

## 4. Алгоритм

### Шаг 1: Расчёт длины реза

Для каждого ребра:

```
cutLength = length − 2 × insertionDepth
```

### Шаг 2: Группировка по материалу

Отделить рёбра по идентификатору материала.

### Шаг 3: Группировка по длине

Внутри каждого материала:
1. Отсортировать по cutLength
2. Сгруппировать с одинаковой длиной
3. Объединить с допуском (если требуется)

### Шаг 4: Подсчёт

Для каждой группы:
- quantity = количество рёбер
- totalLength = quantity × cutLength

## 5. Допуск группировки

По умолчанию допуск = 0 (только точные совпадения).

Опционально можно включить допуск:
```
if |cut1 − cut2| ≤ tolerance: объединить
```

## 6. Валидация

Проверить превышение maxLength:

```json
{
  "validation": {
    "exceeded": [
      {
        "edgeId": "e5",
        "length": 2500,
        "maxLength": 2000,
        "suggestion": "split"
      }
    ]
  }
}
```

## Связанные файлы

- [Карта раскроя](../02-modules/rods/cut-list.md)
- [Редактор материалов](../02-modules/rods/material-editor.md)

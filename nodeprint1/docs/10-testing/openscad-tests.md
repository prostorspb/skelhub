# Тесты OpenSCAD

## 1. Назначение

Тесты OpenSCAD проверяют корректность сгенерированного кода для коннекторов и панелей.

## 2. Тесты коннекторов

| Тест | Описание |
|------|----------|
| Модуль определён | Файл содержит module |
| Примитивы | sphere, cylinder присутствуют |
| Баланс скобок | Открыто = закрыто |

### Структура коннектора

```json
{
  "connector": {
    "hasModule": true,
    "hasSphere": true,
    "hasCylinder": true,
    "balancedBraces": true
  }
}
```

## 3. Тесты панелей

| Тест | Описание |
|------|----------|
| polygon | Присутствует polygon |
| linear_extrude | Присутствует extrude |
| Минимум вершин | ≥3 вершины |
| Единый полигон | Один paths |

### Структура панели

```json
{
  "panel": {
    "hasPolygon": true,
    "hasExtrude": true,
    "minVertices": 3,
    "singlePath": true
  }
}
```

## 4. Метод проверки

| Этап | Действие |
|------|----------|
| 1 | Парсинг строки |
| 2 | Поиск паттернов |
| 3 | Подсчёт элементов |
| 4 | Сравнение с ожидаемым |

## 5. Выходные файлы

| Файл | Тестируется |
|------|-------------|
| connector_apex.scad | Коннектор |
| panel_triangle_gap0.scad | Панель |
| panel_triangle_gap2.scad | Панель с gap |
| panel_triangle_gap5.scad | Панель с gap |

## 6. Связанные файлы

- [Обзор тестов](./test-suite.md)
- [Тесты геометрии](./geometry-tests.md)
- [Экспорт коннекторов](../../05-export/openscad-connectors.md)

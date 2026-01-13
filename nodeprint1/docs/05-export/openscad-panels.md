# Экспорт панелей в OpenSCAD

## 1. Назначение

Экспорт панелей в формат OpenSCAD для изготовления (лазерная резка, фрезеровка).

## 2. Структура файла SCAD

```openscad
// Параметры
thickness = 5;
gap = 2;

// Модуль панели
module panel_PANELID() {
  linear_extrude(height = thickness) {
    polygon(
      points = [
        [x1, y1], [x2, y2], [x3, y3], ...
      ],
      paths = [
        [0, 1, 2, 3, 0]
      ]
    );
  }
}

// Вызов
panel_001();
```

## 3. Формат данных

```json
{
  "thickness": 5,
  "contour": {
    "vertices": [[x, y], [x, y], ...],
    "edges": ["line", "arc", "line", ...],
    "arcCenters": [[cx, cy], ...]
  }
}
```

## 4. Элементы

| Элемент | Описание |
|---------|----------|
| linear_extrude | Экструзия на толщину |
| polygon | 2D-контур |
| points | Вершины контура |
| paths | Порядок обхода |

## 5. Генерация дуг

Дуги в контуре:

```openscad
intersection() {
  polygon(points = [...]);
  circle(r = radius);
}
```

## 6. Связанные файлы

- [Обзор экспорта](./export-overview.md)
- [Модуль Panels](../02-modules/panels/panels-module.md)
- [Теневая проекция](../03-algorithms/shadow-projection.md)

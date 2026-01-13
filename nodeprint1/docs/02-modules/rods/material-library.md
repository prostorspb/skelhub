# Библиотека материалов

## 1. Назначение

Библиотека материалов содержит предустановленные и пользовательские материалы с различными профилями и параметрами соединений.

## 2. Представление материалов

Материалы отображаются в виде карточек. Каждая карточка содержит:

| Элемент | Описание |
|---------|----------|
| Цветовой индикатор | Точка цвета материала |
| Название | Редактируемое имя материала |
| Бейдж формы | Round / Square / Polygon |
| Бейдж конструкции | Tube / Solid |
| Бейдж соединения | Sleeve / Peg |
| Размеры | Наружный диаметр/сторона, толщина стенки |
| Счётчик использования | xN — количество рёбер с этим материалом |

## 3. Предустановленные материалы

```json
{
  "presets": [
    {
      "name": "PVC Pipe 1/2\"",
      "profile": "round",
      "construction": "tube",
      "outerDiameter": 21.3,
      "wallThickness": 2.7
    },
    {
      "name": "Aluminum Square 20x20",
      "profile": "square",
      "construction": "tube",
      "outerDimension": 20,
      "wallThickness": 1.5
    },
    {
      "name": "Wooden Dowel 10mm",
      "profile": "round",
      "construction": "solid",
      "outerDiameter": 10
    },
    {
      "name": "Carbon Rod 6mm",
      "profile": "round",
      "construction": "solid",
      "outerDiameter": 6
    },
    {
      "name": "Cocktail Straw",
      "profile": "round",
      "construction": "tube",
      "outerDiameter": 6,
      "wallThickness": 0.5
    },
    {
      "name": "Hex Pencil 7mm",
      "profile": "polygon",
      "construction": "solid",
      "outerDiameter": 7,
      "sides": 6
    },
    {
      "name": "Wooden Skewer 4mm",
      "profile": "round",
      "construction": "solid",
      "outerDiameter": 4
    }
  ]
}
```

## 4. Добавление материала

Кнопка «Add Preset» открывает выпадающий список с предустановленными материалами. При выборе:
- Материал добавляется в библиотеку
- Счётчик использования равен 0
- Материал готов к назначению

## Связанные файлы

- [Модуль Rods](./rods-module.md)
- [Редактор материалов](./material-editor.md)

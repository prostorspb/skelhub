# Экспорт коннекторов в OpenSCAD

## 1. Назначение

Экспорт коннекторов в формат OpenSCAD для 3D-печати.

## 2. Форматы экспорта

| Формат | Описание | Применение |
|--------|----------|------------|
| Single | Один выбранный коннектор | Печать отдельной детали |
| Condensed | Все коннекторы в одном файле | Batch-печать |
| ZIP | Отдельные файлы в архиве | Многофайловая печать |

## 3. Структура файла SCAD

```openscad
// Параметры
baseSize = 25;
neckRatio = 0.5;
taper = 0.3;
tolerance = 0.3;

// Материалы
materials = {
  "mat-1": { "profile": "round", "outerDiameter": 21.3, "wallThickness": 2.7 },
  "mat-2": { "profile": "square", "outerDimension": 20, "wallThickness": 1.5 }
};

// Модуль коннектора
module connector_NODEID(position, rotation, material) {
  translate(position)
  rotate(rotation)
  {
    // Центральная часть
    sphere(r = baseSize / 2, $fn = 32);

    // Ножки
    for (i = connections) {
      // Геометрия ножки
    }

    // Отверстия
    for (i = connections) {
      // Отверстие под стержень
    }
  }
}

// Вызов модулей
connector_001([0, 0, 0], [0, 0, 0], "mat-1");
connector_002([100, 0, 0], [0, 90, 0], "mat-1");
```

## 4. Параметры в файле

| Параметр | Источник |
|----------|----------|
| baseSize | Параметр коннектора |
| neckRatio | Параметр коннектора |
| taper | Параметр коннектора |
| tolerance | Параметр коннектора |
| material | Назначенный материал |

## 5. Элементы геометрии

| Элемент | Описание |
|---------|----------|
| sphere | Центральная часть |
| cylinder | Ножка (прямая) |
| hull | Ножка (коническая через hull) |
| rotate | Поворот ножки |
| translate | Позиционирование |

## 6. Связанные файлы

- [Обзор экспорта](./export-overview.md)
- [Модуль Connectors](../02-modules/connectors/connectors-module.md)
- [ZIP-архив](./zip-archive.md)

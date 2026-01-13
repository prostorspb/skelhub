# Обзор тестов

## 1. Назначение

Тестовый набор проверяет корректность работы системы: геометрии, экспорта, ИИ-генерации.

## 2. Типы тестов

| Тип | Файл | Описание |
|-----|------|----------|
| Геометрия | devTest.ts | Проверка расчётов |
| OpenSCAD | devTest.ts | Валидация SCAD |
| AI | testAI.ts | Проверка генерации |

## 3. Выполнение тестов

| Команда | Тесты |
|---------|-------|
| npm run dev:test | Геометрия + SCAD |
| npm run dev:test-ai | AI-генерация |

## 4. Выходные файлы

Директория dev-output/:

| Файл | Содержание |
|------|------------|
| connector_apex.scad | Пример коннектора |
| panel_triangle_gap0.scad | Панель без зазора |
| panel_triangle_gap2.scad | Панель с зазором 2 мм |
| panel_triangle_gap5.scad | Панель с зазором 5 мм |
| geometry_analysis.txt | Анализ геометрии |
| test_report.json | Результаты тестов |

## 5. Формат отчёта

```json
{
  "timestamp": "ISO date",
  "tests": [
    {
      "name": "test name",
      "passed": true,
      "expected": "value",
      "actual": "value"
    }
  ],
  "summary": {
    "total": 10,
    "passed": 10,
    "failed": 0
  }
}
```

## 6. Связанные файлы

- [Тесты геометрии](./geometry-tests.md)
- [Тесты OpenSCAD](./openscad-tests.md)
- [Тесты AI](./ai-tests.md)

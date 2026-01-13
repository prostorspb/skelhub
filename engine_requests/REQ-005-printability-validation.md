# REQ-005: Валидация printability

**Статус:** `resolved`
**Реализовано:** 2026-01-12
**Файлы:** `services/geometry/src/connectors/printability.rs` (PrintabilityValidator, PrinterConstraints)
**Приоритет:** `medium`
**Дата создания:** 2026-01-12
**Последнее обновление:** 2026-01-12

---

## 1. Контекст

Пользователь не должен тратить время на печать коннектора, который:
- Имеет слишком тонкие стенки (< 0.5mm)
- Имеет нависания > 45° без supports
- Имеет недоступные для support removal полости

---

## 2. Требуемое поведение

Анализ B-Rep геометрии на printability issues.

**Output:**
```typescript
interface PrintabilityReport {
  is_printable: boolean;
  issues: PrintabilityIssue[];
  suggestions: string[];
}

interface PrintabilityIssue {
  type: 'thin_wall' | 'overhang' | 'inaccessible_cavity' | 'small_feature';
  severity: 'error' | 'warning';
  location?: BoundingBox;
  description: string;
}
```

---

## 3. Acceptance Criteria

- [ ] Детекция thin walls < threshold
- [ ] Детекция overhangs > angle
- [ ] Визуализация проблемных мест
- [ ] Suggestions для исправления

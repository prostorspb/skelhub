# REQ-003: BOM с длинами стержней

**Статус:** `resolved`
**Реализовано:** 2026-01-12
**Файлы:** `services/export/src/exporters/bom.rs` (RodCut, RodCutList, generate_rod_cut_list)
**Приоритет:** `high`
**Дата создания:** 2026-01-12
**Последнее обновление:** 2026-01-12

---

## 1. Контекст (Зачем это NodePrint)

Пользователю нужен **список нарезки стержней** — какие длины и сколько штук нарезать из stock материала.

**User story:**
> Как пользователь, я хочу получить список: "Нарежьте 4 карандаша по 150мм, 2 по 200мм",
> чтобы подготовить материалы для сборки.

---

## 2. Текущее состояние

**Workaround в nodeprint1:**
```typescript
// Локальный расчёт в exportService.ts
function generateBOM(state: GraphState): string {
  // Для каждого edge: length = distance - (insertionDepth * 2)
  // Группировка по материалам
  // CSV export
}
```

**Проблемы:**
- Не учитывает реальную геометрию коннекторов
- Не оптимизирует раскрой stock material
- Нет валидации (max length check)

---

## 3. Требуемое поведение

**Input:**
```typescript
interface GenerateBOMRequest {
  snapshot_id: string;
  options?: BOMOptions;
}

interface BOMOptions {
  include_optimization?: boolean;     // Оптимизация раскроя
  stock_lengths?: Record<string, number[]>;  // Доступные длины stock по материалу
}
```

**Output:**
```typescript
interface BOMResponse {
  rod_cuts: RodCut[];
  summary: BOMSummary;
  optimization?: CuttingOptimization;
}

interface RodCut {
  edge_id: string;
  profile_id: string;
  profile_name: string;
  cut_length: number;                 // Длина после учёта insertion
  raw_length: number;                 // Полная длина ребра
  quantity: number;
}

interface BOMSummary {
  total_cuts: number;
  by_profile: Record<string, { count: number; total_length: number }>;
}
```

---

## 4. Предлагаемое API

```protobuf
message GenerateBOMRequest {
  string snapshot_id = 1;
  BOMOptions options = 2;
}

message BOMResponse {
  repeated RodCut rod_cuts = 1;
  BOMSummary summary = 2;
}

message RodCut {
  string edge_id = 1;
  string profile_id = 2;
  string profile_name = 3;
  double cut_length_mm = 4;
  double raw_length_mm = 5;
  int32 quantity = 6;
}
```

---

## 5. Примеры использования

```typescript
const bom = await engine.generateBOM({
  snapshot_id: currentSnapshot.id
});

// Экспорт в CSV
const csv = bom.rod_cuts
  .map(r => `${r.profile_name},${r.quantity},${r.cut_length_mm}`)
  .join('\n');
downloadFile(csv, 'cut_list.csv', 'text/csv');
```

---

## 6. Constraints и Edge Cases

- [ ] Что если edge длиннее max_length профиля: предупреждение + предложение split
- [ ] Округление длин: до 0.1mm
- [ ] Internal edges (внутри super-connector): исключить из BOM

---

## 7. Зависимости

- Требует: Rod Profiles (REQ-004)
- Блокирует: Cut list экспорт

---

## 8. Acceptance Criteria

- [ ] Возвращает корректные длины с учётом insertion depth
- [ ] Группировка по профилям
- [ ] CSV export работает
- [ ] Предупреждения для длинных рёбер

# REQ-001: STL Export для геометрии

**Статус:** `resolved`
**Реализовано:** 2026-01-12
**Файлы:** `services/export/src/exporters/stl.rs`, `services/export/src/artifacts/types.rs`
**Приоритет:** `blocking`
**Дата создания:** 2026-01-12
**Последнее обновление:** 2026-01-12

---

## 1. Контекст (Зачем это NodePrint)

NodePrint генерирует 3D-printable коннекторы для каркасных конструкций. Основной выход продукта — **STL файлы для печати на 3D-принтере**.

**User story:**
> Как пользователь, я хочу нажать "Export" и получить STL файл коннектора,
> чтобы загрузить его в слайсер и напечатать на 3D-принтере.

Без STL экспорта продукт **не выполняет свою основную функцию**.

---

## 2. Текущее состояние

**Workaround в nodeprint1:**
- Генерируем OpenSCAD (.scad) файл
- Пользователь должен установить OpenSCAD
- Пользователь вручную конвертирует SCAD → STL

**Проблемы workaround:**
- Требует установки стороннего ПО
- Лишний шаг для пользователя
- Нет batch-обработки
- Разный результат на разных версиях OpenSCAD

---

## 3. Требуемое поведение

Экспорт B-Rep геометрии в формат STL (mesh).

**Input:**
- `entity_ids: string[]` — ID сущностей для экспорта (connectors, panels)
- `snapshot_id: string` — ID snapshot с геометрией
- `format: 'ascii' | 'binary'` — формат STL (binary по умолчанию, меньше размер)
- `options: ExportOptions` — опциональные параметры меша

**ExportOptions:**
```typescript
interface STLExportOptions {
  // Качество триангуляции
  linear_deflection?: number;   // макс. отклонение от поверхности (мм), default 0.1
  angular_deflection?: number;  // макс. угловое отклонение (рад), default 0.5

  // Трансформация
  transform?: Matrix4x4;        // позиционирование в пространстве

  // Batch options
  merge_all?: boolean;          // объединить все сущности в один меш
}
```

**Output:**
- При `merge_all=false`: `Record<entity_id, Blob>` — отдельный STL для каждой сущности
- При `merge_all=true`: `Blob` — один STL со всеми сущностями

**Поведение:**
- При нормальном выполнении: возвращает STL blob(s)
- При пустом `entity_ids`: ошибка `EMPTY_SELECTION`
- При отсутствии геометрии у entity: ошибка `NO_GEOMETRY` с указанием какой entity
- При невалидной геометрии: ошибка `INVALID_GEOMETRY` с описанием проблемы

---

## 4. Предлагаемое API

```protobuf
// geometry_service.proto

message ExportSTLRequest {
  string snapshot_id = 1;
  repeated string entity_ids = 2;
  STLFormat format = 3;
  STLExportOptions options = 4;
}

enum STLFormat {
  STL_FORMAT_UNSPECIFIED = 0;
  STL_FORMAT_BINARY = 1;      // default, smaller size
  STL_FORMAT_ASCII = 2;       // human-readable, larger
}

message STLExportOptions {
  double linear_deflection = 1;   // default 0.1mm
  double angular_deflection = 2;  // default 0.5 rad
  bool merge_all = 3;             // default false
}

message ExportSTLResponse {
  oneof result {
    STLBundle bundle = 1;         // when merge_all=false
    bytes merged_stl = 2;         // when merge_all=true
  }
}

message STLBundle {
  map<string, bytes> stl_by_entity = 1;  // entity_id -> STL bytes
}

// Service method
service GeometryService {
  rpc ExportSTL(ExportSTLRequest) returns (ExportSTLResponse);
}
```

**REST mapping:**
```
POST /api/v1/geometry/export-stl
Content-Type: application/json

{
  "snapshot_id": "snap_abc123",
  "entity_ids": ["conn_1", "conn_2"],
  "format": "binary",
  "options": {
    "linear_deflection": 0.1,
    "merge_all": false
  }
}

Response (merge_all=false):
{
  "bundle": {
    "stl_by_entity": {
      "conn_1": "<base64 STL bytes>",
      "conn_2": "<base64 STL bytes>"
    }
  }
}

Response (merge_all=true):
{
  "merged_stl": "<base64 STL bytes>"
}
```

---

## 5. Примеры использования

**Пример 1: Экспорт одного коннектора**
```typescript
// NodePrint вызывает после генерации коннектора
const result = await engine.exportSTL({
  snapshot_id: currentSnapshot.id,
  entity_ids: [selectedConnector.id],
  format: 'binary',
  options: { linear_deflection: 0.05 }  // высокое качество
});

// Скачивание файла
const blob = new Blob([result.bundle.stl_by_entity[selectedConnector.id]]);
saveAs(blob, `connector_${selectedConnector.id}.stl`);
```

**Пример 2: Batch export всех коннекторов**
```typescript
// Экспорт всех коннекторов проекта в ZIP
const allConnectorIds = Object.keys(project.connectors);
const result = await engine.exportSTL({
  snapshot_id: currentSnapshot.id,
  entity_ids: allConnectorIds,
  format: 'binary',
  options: { merge_all: false }
});

// Создание ZIP архива
const zip = new JSZip();
for (const [id, stlBytes] of Object.entries(result.bundle.stl_by_entity)) {
  zip.file(`connector_${id}.stl`, stlBytes);
}
const zipBlob = await zip.generateAsync({ type: 'blob' });
saveAs(zipBlob, 'connectors.zip');
```

**Пример 3: Экспорт для preview (низкое качество)**
```typescript
// Быстрый экспорт для 3D preview в браузере
const result = await engine.exportSTL({
  snapshot_id: currentSnapshot.id,
  entity_ids: [connector.id],
  format: 'binary',
  options: {
    linear_deflection: 0.5,  // грубый меш для скорости
    angular_deflection: 1.0
  }
});
```

---

## 6. Constraints и Edge Cases

- [x] Минимальный linear_deflection: 0.001mm (меньше — слишком много полигонов)
- [x] Максимальный linear_deflection: 10mm (больше — слишком грубый меш)
- [ ] Что если entity не имеет геометрии: вернуть ошибку `NO_GEOMETRY` с entity_id
- [ ] Что если геометрия имеет self-intersections: вернуть warning, но экспортировать
- [ ] Максимальный размер результата: учитывать лимиты gRPC (4MB default)
- [ ] Для больших моделей: streaming или presigned URL

---

## 7. Зависимости

- **Требует:** Geometry Service с B-Rep представлением
- **Блокирует в NodePrint:**
  - Экспорт коннекторов для печати
  - Экспорт панелей для печати
  - Batch export в ZIP
  - Preview в 3D viewer (WebGL)

---

## 8. Acceptance Criteria

- [ ] Endpoint `POST /api/v1/geometry/export-stl` доступен
- [ ] Возвращает валидный STL (проверка в MeshLab)
- [ ] Binary формат корректно парсится слайсерами (Cura, PrusaSlicer)
- [ ] Ошибки возвращаются с понятными сообщениями
- [ ] Документация API обновлена
- [ ] Время экспорта одного коннектора < 1 секунда

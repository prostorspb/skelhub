# REQ-004: Библиотека профилей стержней

**Статус:** `resolved`
**Реализовано:** 2026-01-12
**Файлы:** `services/kb/seed/profiles.json` (15+ профилей с формулами), `contracts/jsonschema/kb/section_profile.json`
**Приоритет:** `high`
**Дата создания:** 2026-01-12
**Последнее обновление:** 2026-01-12

---

## 1. Контекст (Зачем это NodePrint)

Пользователи работают с **реальными материалами**: карандаши, шпажки, трубочки. Им нужно выбрать материал из списка, а не вводить диаметр вручную.

---

## 2. Текущее состояние

**Workaround в nodeprint1:**
```typescript
// constants.ts — захардкоженные пресеты
const INITIAL_MATERIALS = {
  straw: { name: 'Cocktail Straw', outerDimension: 6, ... },
  pencil: { name: 'Hex Pencil', outerDimension: 7, shape: 'polygon', ... },
  // ...
};
```

---

## 3. Требуемое поведение

Хранить библиотеку профилей в KB (Knowledge Base) движка.

**Profile definition:**
```typescript
interface RodProfile {
  id: string;
  name: string;
  name_ru?: string;                   // Локализация

  // Геометрия
  shape: 'round' | 'square' | 'polygon';
  form: 'tube' | 'solid';
  outer_diameter: number;             // мм
  wall_thickness?: number;            // для tube
  sides?: number;                     // для polygon

  // Материал
  material_type?: string;             // wood, plastic, metal, carbon
  color: string;                      // hex цвет для UI

  // Manufacturing constraints
  max_stock_length: number;           // макс. длина в продаже
  typical_stock_lengths?: number[];   // типичные длины

  // Connection defaults
  default_insertion_depth: number;
  default_connection_type: 'sleeve' | 'peg';
}
```

---

## 4. Предлагаемое API

```protobuf
service ProfileService {
  rpc ListProfiles(ListProfilesRequest) returns (ListProfilesResponse);
  rpc GetProfile(GetProfileRequest) returns (RodProfile);
  rpc CreateCustomProfile(CreateProfileRequest) returns (RodProfile);
}
```

---

## 5. Примеры использования

```typescript
// Получить все профили
const profiles = await engine.listProfiles({});

// UI: показать выпадающий список
profiles.forEach(p => {
  addOption(p.id, `${p.name} (${p.outer_diameter}mm)`);
});
```

---

## 6. Предустановленные профили

| ID | Name | Shape | Form | OD (mm) | Wall | Material |
|----|------|-------|------|---------|------|----------|
| straw_6 | Cocktail Straw | round | tube | 6 | 0.3 | plastic |
| pencil_hex_7 | Hex Pencil | polygon(6) | solid | 7 | - | wood |
| skewer_4 | Wooden Skewer | round | solid | 4 | - | wood |
| dowel_10 | Wooden Dowel | round | solid | 10 | - | wood |
| carbon_6 | Carbon Rod | round | solid | 6 | - | carbon |
| pvc_half | PVC Pipe 1/2" | round | tube | 21.3 | 2.8 | plastic |
| alu_square_20 | Aluminum Square | square | tube | 20 | 1.5 | metal |

---

## 7. Acceptance Criteria

- [ ] API для CRUD профилей
- [ ] Предустановленные профили доступны
- [ ] Локализация (ru/en)
- [ ] Custom профили сохраняются

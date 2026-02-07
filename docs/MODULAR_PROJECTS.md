# NodePrint Modular Projects (NPM)

Спецификация модульной архитектуры для сложных проектов NodePrint.

**Версия:** 1.0
**Статус:** Draft

---

## Философия

```
"Сложное = много простого, соединённого правильно"
```

**Принципы:**
1. **Атомарность** — каждая часть самодостаточна и понятна отдельно
2. **Именованность** — всё имеет человекочитаемое имя и путь
3. **Связанность** — части соединяются через явные точки (порты)
4. **Прогрессивность** — можно начать с грубой модели и детализировать
5. **Контекстная экономия** — редактирование части не требует загрузки целого

---

## Иерархия терминов

```
Assembly (Сборка)
└── Domain (Домен)
    └── Module (Модуль)
        └── Component (Компонент)
            └── Element (Элемент)
                └── Node/Edge (Узел/Ребро)
```

### Определения

| Уровень | Что это | Пример (скелет) | Пример (дом) | Файл |
|---------|---------|-----------------|--------------|------|
| **Assembly** | Полный проект | Скелет человека | Жилой дом | `manifest.json` |
| **Domain** | Крупный раздел | Осевой скелет | Этаж 1 | папка |
| **Module** | Функциональный блок | Позвоночник | Комната | папка |
| **Component** | Составная часть | Шейный отдел | Стена | `.json` файл |
| **Element** | Отдельная единица | Позвонок C3 | Оконный проём | объект в JSON |
| **Node/Edge** | Геометрия | Точка, ребро | Точка, ребро | поля в JSON |

---

## Структура проекта

```
projects/{assembly-name}/
│
├── manifest.json            # Главный файл сборки
├── _build/                  # Сгенерированные файлы
│   └── assembled.json       # Собранный проект для импорта
│
├── {domain-1}/              # Домен
│   ├── _domain.json         # Метаданные домена
│   │
│   ├── {module-1}/          # Модуль
│   │   ├── _module.json     # Метаданные модуля
│   │   ├── {component}.json # Компоненты
│   │   └── {component}.json
│   │
│   └── {module-2}/
│       └── ...
│
└── {domain-2}/
    └── ...
```

### Пример: Скелет человека

```
projects/human-skeleton/
├── manifest.json
├── _build/
│   └── assembled.json
│
├── axial/                      # Осевой скелет
│   ├── _domain.json
│   ├── skull/                  # Череп
│   │   ├── _module.json
│   │   ├── cranium.json        # Мозговой отдел
│   │   └── facial.json         # Лицевой отдел
│   ├── spine/                  # Позвоночник
│   │   ├── _module.json
│   │   ├── cervical.json       # Шейный (C1-C7)
│   │   ├── thoracic.json       # Грудной (T1-T12)
│   │   ├── lumbar.json         # Поясничный (L1-L5)
│   │   └── sacral.json         # Крестец + копчик
│   └── thorax/                 # Грудная клетка
│       ├── _module.json
│       ├── sternum.json        # Грудина
│       └── ribs.json           # Рёбра
│
└── appendicular/               # Добавочный скелет
    ├── _domain.json
    ├── upper-left/             # Левая рука
    │   ├── _module.json
    │   ├── shoulder.json       # Плечевой пояс
    │   ├── arm.json            # Плечо + предплечье
    │   └── hand.json           # Кисть
    ├── upper-right/            # Правая рука
    │   └── ...
    ├── lower-left/             # Левая нога
    │   ├── _module.json
    │   ├── pelvis.json         # Таз (половина)
    │   ├── leg.json            # Бедро + голень
    │   └── foot.json           # Стопа
    └── lower-right/            # Правая нога
        └── ...
```

---

## Форматы файлов

### manifest.json — Главный файл сборки

```json
{
  "$schema": "https://nodeprint.app/schemas/manifest.v1.json",
  "npm_version": "1.0",

  "assembly": {
    "id": "human-skeleton",
    "name": "Скелет человека",
    "name_en": "Human Skeleton",
    "description": "Полный скелет человека (206 костей)",
    "version": "1.0.0",
    "author": "Skel AI",
    "created": "2026-01-18",
    "tags": ["anatomy", "skeleton", "human", "educational"]
  },

  "defaults": {
    "profileId": "skewer_4",
    "units": "mm",
    "scale": 1.0
  },

  "profiles": {
    "bone_large": "dowel_10",
    "bone_medium": "dowel_6",
    "bone_small": "skewer_4",
    "cartilage": "straw_6"
  },

  "domains": {
    "axial": {
      "path": "axial/_domain.json",
      "name": "Осевой скелет",
      "bones": 80
    },
    "appendicular": {
      "path": "appendicular/_domain.json",
      "name": "Добавочный скелет",
      "bones": 126
    }
  },

  "connections": [
    {
      "id": "skull-to-spine",
      "from": "axial/skull/cranium:foramen_magnum",
      "to": "axial/spine/cervical:c1_superior",
      "type": "joint",
      "joint_name": "atlantooccipital"
    },
    {
      "id": "spine-to-pelvis",
      "from": "axial/spine/sacral:s1_lateral_left",
      "to": "appendicular/lower-left/pelvis:sacroiliac",
      "type": "joint",
      "joint_name": "sacroiliac_left"
    }
  ],

  "lod": {
    "current": "detailed",
    "available": ["simplified", "standard", "detailed", "anatomical"]
  }
}
```

### _domain.json — Метаданные домена

```json
{
  "domain": {
    "id": "axial",
    "name": "Осевой скелет",
    "name_en": "Axial Skeleton",
    "description": "Череп, позвоночник, грудная клетка"
  },

  "modules": {
    "skull": {
      "path": "skull/_module.json",
      "name": "Череп",
      "elements": 22
    },
    "spine": {
      "path": "spine/_module.json",
      "name": "Позвоночник",
      "elements": 33
    },
    "thorax": {
      "path": "thorax/_module.json",
      "name": "Грудная клетка",
      "elements": 25
    }
  },

  "internal_connections": [
    {
      "from": "skull/cranium:foramen_magnum",
      "to": "spine/cervical:c1_superior"
    },
    {
      "from": "spine/thoracic:t1_transverse_left",
      "to": "thorax/ribs:rib1_left_head"
    }
  ]
}
```

### _module.json — Метаданные модуля

```json
{
  "module": {
    "id": "spine",
    "name": "Позвоночник",
    "name_en": "Vertebral Column",
    "description": "33 позвонка: 7 шейных, 12 грудных, 5 поясничных, 5 крестцовых, 4 копчиковых"
  },

  "components": {
    "cervical": {
      "path": "cervical.json",
      "name": "Шейный отдел",
      "elements": 7,
      "range": "C1-C7"
    },
    "thoracic": {
      "path": "thoracic.json",
      "name": "Грудной отдел",
      "elements": 12,
      "range": "T1-T12"
    },
    "lumbar": {
      "path": "lumbar.json",
      "name": "Поясничный отдел",
      "elements": 5,
      "range": "L1-L5"
    },
    "sacral": {
      "path": "sacral.json",
      "name": "Крестец и копчик",
      "elements": 9,
      "range": "S1-S5, Co1-Co4"
    }
  },

  "ports": {
    "superior": "cervical:c1_superior",
    "inferior": "sacral:coccyx_inferior"
  }
}
```

### {component}.json — Компонент с геометрией

```json
{
  "$schema": "https://nodeprint.app/schemas/component.v1.json",

  "component": {
    "id": "cervical",
    "name": "Шейный отдел позвоночника",
    "name_en": "Cervical Spine",
    "path": "axial/spine/cervical",
    "version": "1.0.0"
  },

  "ports": {
    "c1_superior": {
      "node": "n_c1_sup",
      "direction": [0, 1, 0],
      "type": "socket",
      "accepts": ["ball"],
      "description": "Соединение с черепом"
    },
    "c7_inferior": {
      "node": "n_c7_inf",
      "direction": [0, -1, 0],
      "type": "ball",
      "accepts": ["socket"],
      "description": "Соединение с грудным отделом"
    }
  },

  "elements": {
    "C1_atlas": {
      "name": "Атлант (C1)",
      "name_en": "Atlas",
      "type": "vertebra",
      "nodes": ["n_c1_sup", "n_c1_ant", "n_c1_post", "n_c1_lat_l", "n_c1_lat_r"],
      "edges": ["e_c1_ring_ant", "e_c1_ring_post", "e_c1_lat_l", "e_c1_lat_r"],
      "metadata": {
        "unique": true,
        "note": "Не имеет тела, кольцевидный"
      }
    },
    "C2_axis": {
      "name": "Осевой позвонок (C2)",
      "name_en": "Axis",
      "type": "vertebra",
      "nodes": ["n_c2_dens", "n_c2_body", "n_c2_inf"],
      "edges": ["e_c2_dens", "e_c2_body"],
      "metadata": {
        "unique": true,
        "note": "Имеет зубовидный отросток (dens)"
      }
    },
    "C3": {
      "name": "Позвонок C3",
      "type": "vertebra",
      "template": "typical_cervical",
      "nodes": ["n_c3_sup", "n_c3_body", "n_c3_inf", "n_c3_sp"],
      "edges": ["e_c3_body", "e_c3_sp"]
    }
  },

  "nodes": {
    "n_c1_sup": {
      "id": "n_c1_sup",
      "position": [0, 1700, 0],
      "element": "C1_atlas",
      "anatomical": "superior articular facet"
    },
    "n_c1_ant": {
      "id": "n_c1_ant",
      "position": [0, 1695, 15],
      "element": "C1_atlas",
      "anatomical": "anterior arch"
    },
    "n_c1_post": {
      "id": "n_c1_post",
      "position": [0, 1695, -15],
      "element": "C1_atlas",
      "anatomical": "posterior arch"
    },
    "n_c2_dens": {
      "id": "n_c2_dens",
      "position": [0, 1690, 5],
      "element": "C2_axis",
      "anatomical": "dens (odontoid process)"
    },
    "n_c2_body": {
      "id": "n_c2_body",
      "position": [0, 1670, 0],
      "element": "C2_axis",
      "anatomical": "vertebral body"
    }
  },

  "edges": {
    "e_c1_ring_ant": {
      "id": "e_c1_ring_ant",
      "fromNode": "n_c1_sup",
      "toNode": "n_c1_ant",
      "profileId": "bone_medium",
      "element": "C1_atlas"
    },
    "e_c1_c2_joint": {
      "id": "e_c1_c2_joint",
      "fromNode": "n_c1_ant",
      "toNode": "n_c2_dens",
      "profileId": "cartilage",
      "type": "joint",
      "joint_name": "atlantoaxial"
    }
  },

  "templates": {
    "typical_cervical": {
      "description": "Типичный шейный позвонок (C3-C6)",
      "node_pattern": [
        { "suffix": "_sup", "offset": [0, 0, 0] },
        { "suffix": "_body", "offset": [0, -15, 0] },
        { "suffix": "_inf", "offset": [0, -30, 0] },
        { "suffix": "_sp", "offset": [0, -15, -20] }
      ],
      "edge_pattern": [
        { "from": "_sup", "to": "_body", "profile": "bone_medium" },
        { "from": "_body", "to": "_inf", "profile": "bone_medium" },
        { "from": "_body", "to": "_sp", "profile": "bone_small" }
      ]
    }
  },

  "metadata": {
    "bones_count": 7,
    "joints_count": 6,
    "lod": "detailed",
    "last_modified": "2026-01-18",
    "notes": "Шейный отдел обеспечивает максимальную подвижность головы"
  }
}
```

---

## Система портов (Ports)

Порты — точки соединения между компонентами.

### Типы портов

| Тип | Описание | Совместимость |
|-----|----------|---------------|
| `ball` | Шаровой (выступ) | socket |
| `socket` | Впадина | ball |
| `pin` | Штифт | hole |
| `hole` | Отверстие | pin |
| `flat` | Плоское соединение | flat |
| `universal` | Универсальный | любой |

### Формат порта

```json
{
  "port_name": {
    "node": "node_id",           // К какому узлу привязан
    "direction": [0, 1, 0],      // Направление (нормаль)
    "type": "ball",              // Тип порта
    "accepts": ["socket"],       // Какие типы принимает
    "required": true,            // Обязательное соединение?
    "description": "..."         // Человекочитаемое описание
  }
}
```

### Адресация портов

```
{domain}/{module}/{component}:{port_name}

Примеры:
  axial/spine/cervical:c1_superior
  appendicular/upper-left/hand:wrist_proximal
  floor1/room-a/wall-north:door_frame
```

---

## Система именования

### Правила для ID

```
Формат: {category}_{name}_{qualifier}

Узлы (nodes):     n_{element}_{location}
Рёбра (edges):    e_{element}_{connection}
Элементы:         {code}_{name}
Порты:            {location}_{type}

Примеры:
  n_c1_sup          — узел, C1, superior
  e_c1_ring_ant     — ребро, C1, передняя дуга
  C1_atlas          — элемент, первый шейный позвонок
  c1_superior       — порт, верх C1
```

### Соглашения

| Категория | Префикс | Пример |
|-----------|---------|--------|
| Узел | `n_` | `n_c1_sup` |
| Ребро | `e_` | `e_c1_body` |
| Порт | без префикса | `wrist_proximal` |
| Элемент | код | `C1`, `T5`, `rib_3_left` |

### Анатомические термины (для скелета)

| Термин | Значение | Аббревиатура |
|--------|----------|--------------|
| superior | верхний | `sup` |
| inferior | нижний | `inf` |
| anterior | передний | `ant` |
| posterior | задний | `post` |
| lateral | боковой | `lat` |
| medial | срединный | `med` |
| proximal | ближний | `prox` |
| distal | дальний | `dist` |
| left | левый | `l` |
| right | правый | `r` |

---

## Уровни детализации (LOD)

```json
{
  "lod": {
    "current": "standard",
    "available": ["simplified", "standard", "detailed", "anatomical"]
  }
}
```

| Уровень | Описание | Узлов на позвонок |
|---------|----------|-------------------|
| `simplified` | Только ключевые точки | 2 |
| `standard` | Основная структура | 4-6 |
| `detailed` | Все отростки | 8-12 |
| `anatomical` | Анатомически точный | 15-20 |

Компонент может содержать несколько LOD:

```json
{
  "nodes_lod": {
    "simplified": { ... },
    "standard": { ... },
    "detailed": { ... }
  }
}
```

---

## Примеры для разных доменов

### Архитектура (дом)

```
projects/house-2floor/
├── manifest.json
├── foundation/
│   └── base.json
├── floor1/
│   ├── _domain.json
│   ├── room-living/
│   │   ├── wall-north.json
│   │   ├── wall-south.json
│   │   └── floor.json
│   └── room-kitchen/
│       └── ...
├── floor2/
│   └── ...
└── roof/
    └── truss.json
```

### Мебель (стул)

```
projects/chair-dining/
├── manifest.json
├── frame/
│   ├── legs.json           # 4 ножки
│   ├── seat-frame.json     # Рама сиденья
│   └── stretchers.json     # Царги
└── back/
    ├── uprights.json       # Вертикали спинки
    └── slats.json          # Горизонтали спинки
```

### Механизм (велосипед)

```
projects/bicycle/
├── manifest.json
├── frame/
│   ├── main-triangle.json
│   └── rear-triangle.json
├── wheels/
│   ├── front.json
│   └── rear.json
├── drivetrain/
│   ├── crankset.json
│   └── chain-stays.json
└── controls/
    ├── handlebar.json
    └── fork.json
```

---

## Команды агента

### Навигация

```
/skel tree {assembly}                    — Показать дерево проекта
/skel info {path}                        — Информация о компоненте
/skel list {domain/module}               — Список элементов
/skel find {query}                       — Поиск по имени/тегу
```

### Редактирование

```
/skel edit {path}                        — Открыть компонент для редактирования
/skel add {path} {element}               — Добавить элемент
/skel remove {path}                      — Удалить элемент
/skel move {element} {new_position}      — Переместить
/skel rename {old} {new}                 — Переименовать
```

### Соединения

```
/skel connect {port1} {port2}            — Соединить порты
/skel disconnect {connection_id}         — Разъединить
/skel ports {component}                  — Показать порты
```

### Сборка

```
/skel build {assembly}                   — Собрать в assembled.json
/skel validate {assembly}                — Проверить целостность
/skel export {assembly} --format=stl     — Экспорт
```

### Примеры диалогов

```
User: покажи структуру скелета
Agent: /skel tree human-skeleton

User: открой шейный отдел
Agent: /skel edit axial/spine/cervical

User: добавь позвонок C4
Agent: /skel add axial/spine/cervical C4 --template=typical_cervical --after=C3

User: соедини череп с позвоночником
Agent: /skel connect axial/skull/cranium:foramen_magnum axial/spine/cervical:c1_superior

User: собери проект
Agent: /skel build human-skeleton
```

---

## Workflow

### Создание нового проекта

```
1. /skel init {name} --template={template}
2. Создаётся структура папок и manifest.json
3. Добавляются домены: /skel add-domain {name}
4. Добавляются модули: /skel add-module {domain} {name}
5. Создаются компоненты: /skel add-component {module} {name}
6. Сборка: /skel build
```

### Редактирование существующего

```
1. /skel tree {assembly}                 — Понять структуру
2. /skel edit {path/to/component}        — Открыть нужный файл
3. Внести изменения (только в один файл)
4. /skel validate                        — Проверить
5. /skel build                           — Пересобрать
```

### Детализация (увеличение LOD)

```
1. /skel info {component} --lod          — Текущий уровень
2. /skel upgrade-lod {component} detailed
3. Добавляются дополнительные узлы/рёбра
4. /skel build
```

---

## Валидация

### Проверки при сборке

1. **Все порты соединены** (или помечены как optional)
2. **Нет висячих узлов** (узел без рёбер)
3. **ID уникальны** в пределах сборки
4. **Профили существуют** в manifest.profiles
5. **Пути файлов валидны**

### Отчёт валидации

```json
{
  "valid": false,
  "errors": [
    {
      "type": "unconnected_port",
      "path": "axial/spine/thoracic:t12_inferior",
      "message": "Port not connected"
    }
  ],
  "warnings": [
    {
      "type": "unused_element",
      "path": "axial/thorax/ribs:rib_13_left",
      "message": "Element defined but not connected"
    }
  ],
  "stats": {
    "domains": 2,
    "modules": 8,
    "components": 24,
    "elements": 206,
    "nodes": 1847,
    "edges": 2103,
    "connections": 45
  }
}
```

---

## Расширения (будущее)

### Анимация

```json
{
  "animations": {
    "walk": {
      "keyframes": [...],
      "joints": ["hip_left", "knee_left", ...]
    }
  }
}
```

### Параметризация

```json
{
  "parameters": {
    "height": { "default": 1800, "min": 1500, "max": 2100 },
    "scale": { "default": 1.0 }
  }
}
```

### Варианты

```json
{
  "variants": {
    "male": { "pelvis": "pelvis-male.json" },
    "female": { "pelvis": "pelvis-female.json" }
  }
}
```

### Симметрия

```json
{
  "symmetry": {
    "axis": "YZ",
    "pairs": [
      ["upper-left", "upper-right"],
      ["lower-left", "lower-right"]
    ]
  }
}
```

---

## Примечания

- Файлы `_domain.json`, `_module.json` — опциональны, но рекомендуются
- Имя файла компонента = ID компонента
- Все пути относительны к папке сборки
- JSON комментарии не поддерживаются, используйте поле `"_comment"`

---

## См. также

- `SKEL.md` — Документация агента Skel
- `CLAUDE.md` — Общая документация проекта
- `scripts/assemble.mjs` — Скрипт сборки

---

*NPM v1.0 — NodePrint Modular Projects Specification*

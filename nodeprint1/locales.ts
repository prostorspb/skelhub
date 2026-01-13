
export type Language = 'ru' | 'en';

export const translations = {
  ru: {
    app: {
      title: "SKEL_CAD",
      engine: "3D КОНСТРУКТОР КАРКАСОВ",
      docs: "СПРАВКА (.md)",
      tip_ai: "ИИ Генератор",
      tip_plane: "Плоскость",
      tip_undo: "Отмена"
    },
    modules: {
      frame: "КАРКАС",
      builder: "КОНСТРУКТОР",
      studio: "СТУДИЯ",
      rods: "СТЕРЖНИ",
      connectors: "КОННЕКТОРЫ",
      panels: "ПАНЕЛИ",
      render: "СТУДИЯ"
    },
    toolbar: {
      select: "Выбор (V)",
      draw: "Рисование (L)",
      ai: "ИИ Генератор (K)",
      delete: "Удаление (X)",
      undo: "Отмена (Ctrl+Z)"
    },
    inspector: {
      title: "ИНСПЕКТОР",
      geometry: "Геометрия",
      current_len: "Длина",
      input_placeholder: "Размер...",
      adjust: "Изменить",
      adjust_desc: "Выделенный",
      scale: "Масштаб",
      scale_desc: "Весь проект",
      materials: "Материалы",
      mat_inner: "Ø ВНУТР",
      mat_depth: "ГЛУБИНА",
      grid_settings: "Сетка и Статистика",
      nodes: "Узлы",
      edges: "Ребра",
      save_project: "СОХРАНИТЬ",
      open_project: "ОТКРЫТЬ",
      export_print: "ПЕЧАТЬ"
    },
    rods_panel: {
      title: "МАТЕРИАЛЫ И РАСКРОЙ",
      placeholder: "Управление профилями и генерация списка резки...",
      library: "БИБЛИОТЕКА МАТЕРИАЛОВ",
      add_preset: "ДОБАВИТЬ",
      bom_title: "СПИСОК РЕЗКИ (CUT LIST)",
      total_len: "ВСЕГО",
      segments: "ОТРЕЗКОВ",
      export_csv: "СКАЧАТЬ CSV",
      assign_hint: "Кликните для применения к выделению",
      col_mat: "МАТЕРИАЛ",
      col_len: "ДЛИНА",
      col_qty: "ШТ",
      empty_bom: "Нет стержней",
      used_by: "Используется"
    },
    connectors_panel: {
      title: "НАСТРОЙКИ 3D ПЕЧАТИ",
      placeholder: "Параметры генерации моделей и допуски...",
      anatomy: "АНАТОМИЯ УЗЛА",
      center_size: "РАЗМЕР ЦЕНТРА",
      neck_ratio: "ДЛИНА НОЖКИ",
      grip_thickening: "УТОЛЩЕНИЕ СТЕНКИ",
      leg_taper: "СУЖЕНИЕ (КОНУС)",
      tolerance: "ДОПУСК ПЕЧАТИ (ЗАЗОР)",
      connection_settings: "ПАРАМЕТРЫ СОЕДИНЕНИЯ",
      material_override_hint: "Настройка глубины и типа для активных материалов",
      depth: "ГЛУБИНА",
      type: "ТИП",
      type_sleeve: "МУФТА",
      type_peg: "ШТЫРЬ",
      style: "СТИЛЬ ГЕОМЕТРИИ",
      style_simple: "ПРОЦЕДУРНЫЙ",
      style_primitive: "ПРИМИТИВЫ",
      style_bionic: "БИОНИКА",
      shape: "ФОРМА ЦЕНТРА",
      download_all: "СКАЧАТЬ ВСЕ",
      download_batch: "СКАЧАТЬ",
      production_opts: "ПРОИЗВОДСТВО",
      id_tags: "ID ТЕГИ",
      tree_mode: "ДЕРЕВО (SUPPORT TREE)",
      download_node: "СКАЧАТЬ УЗЕЛ",
      types: {
        organic: "БИОНИКА"
      }
    },
    render_panel: {
      title: "ВИЗУАЛИЗАЦИЯ",
      placeholder: "Настройки окружения и рендера..."
    },
    ai_panel: {
      placeholder: "Опишите конструкцию (напр: 'табуретка')...",
      create: "СОЗДАТЬ",
      generating: "ГЕНЕРАЦИЯ...",
      error: "Ошибка. Попробуйте снова."
    },
    docs_modal: {
      title: "Справка",
      edit: "Ред.",
      done: "Готово",
      import: "Загрузить",
      export: "Скачать"
    },
    editor: {
      snap: "ПРИВЯЗКА",
      auto: "АВТО"
    }
  },
  en: {
    app: {
      title: "SKEL_CAD",
      engine: "3D FRAME ENGINE",
      docs: "DOCS (.md)",
      tip_ai: "AI Generator",
      tip_plane: "Plane",
      tip_undo: "Undo"
    },
    modules: {
      frame: "FRAME",
      builder: "BUILDER",
      studio: "STUDIO",
      rods: "RODS",
      connectors: "CONNECTORS",
      panels: "PANELS",
      render: "RENDER"
    },
    toolbar: {
      select: "Select (V)",
      draw: "3D Drawing (L)",
      ai: "AI Generator (K)",
      delete: "Delete (X)",
      undo: "Undo (Ctrl+Z)"
    },
    inspector: {
      title: "INSPECTOR",
      geometry: "Geometry",
      current_len: "Current Length",
      input_placeholder: "Enter size...",
      adjust: "Adjust",
      adjust_desc: "Single rod",
      scale: "Global",
      scale_desc: "Full frame",
      materials: "Materials",
      mat_inner: "Ø INNER (mm)",
      mat_depth: "DEPTH (mm)",
      grid_settings: "Grid Settings",
      nodes: "Nodes",
      edges: "Edges",
      save_project: "SAVE",
      open_project: "OPEN",
      export_print: "EXPORT FOR PRINT"
    },
    rods_panel: {
      title: "MATERIALS & CUT LIST",
      placeholder: "Tools for profile management and Cut List generation will be here...",
      library: "MATERIAL LIBRARY",
      add_preset: "ADD PRESET",
      bom_title: "CUT LIST",
      total_len: "TOTAL LENGTH",
      segments: "SEGMENTS",
      export_csv: "DOWNLOAD CSV",
      assign_hint: "Click to apply to selection",
      col_mat: "MATERIAL",
      col_len: "LENGTH",
      col_qty: "QTY",
      empty_bom: "No rods",
      used_by: "Used by"
    },
    connectors_panel: {
      title: "3D PRINT SETTINGS",
      placeholder: "Tolerance settings and Batch STL export...",
      anatomy: "ANATOMY",
      center_size: "CENTER SIZE",
      neck_ratio: "LEG LENGTH (NECK)",
      grip_thickening: "WALL THICKNESS",
      leg_taper: "TAPER (CONE)",
      tolerance: "TOLERANCE",
      connection_settings: "CONNECTION PARAMETERS",
      material_override_hint: "Adjust depth and type for active materials",
      depth: "DEPTH",
      type: "TYPE",
      type_sleeve: "SLEEVE",
      type_peg: "PEG",
      style: "GEOMETRY STYLE",
      style_simple: "PROCEDURAL",
      style_primitive: "PRIMITIVES",
      style_bionic: "BIONIC",
      shape: "CENTER SHAPE",
      download_all: "DOWNLOAD ALL",
      download_batch: "DOWNLOAD",
      production_opts: "PRODUCTION",
      id_tags: "ID TAGS",
      tree_mode: "SUPPORT TREE",
      download_node: "DOWNLOAD NODE",
      types: {
        organic: "ORGANIC"
      }
    },
    render_panel: {
      title: "STUDIO",
      placeholder: "Environment, materials and render settings will be here..."
    },
    ai_panel: {
      placeholder: "Describe frame (e.g.: 'chair with armrests')...",
      create: "CREATE",
      generating: "GENERATING...",
      error: "Generation error. Try another prompt."
    },
    docs_modal: {
      title: "Documentation",
      edit: "Edit",
      done: "Done",
      import: "Import",
      export: "Export"
    },
    editor: {
      snap: "🎯 SNAP",
      auto: "AUTO"
    }
  }
};

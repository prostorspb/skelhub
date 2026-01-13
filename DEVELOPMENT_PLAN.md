# NodePrint Development Plan

> **Version:** 1.0
> **Date:** 2026-01-12
> **Based on:** nodeprint1 prototype analysis + connector_system_spec + ENGINE_REQUESTS

---

14. ✅ **Phase 7: Export** — финальный экспорт:
    - STL Export (connectors, panels) через Engine API
    - ZIP Bundle с организованной структурой (/connectors, /panels)
    - BOM CSV generation с cutting optimization
    - Assembly instructions
    - Progress tracking
    - Quality settings (draft/standard/high/ultra)

15. **Phase 8: Polish** — финальная полировка:
    - ✅ **8.1 Keyboard Shortcuts** — полный набор горячих клавиш:
      - G: toggle grid
      - 1/2/3/4: view presets (top/front/right/iso)
      - +/-: zoom in/out
      - 0/H: reset view
      - F: focus on selection
      - Ctrl+Z/Y: undo/redo (zundo library)
      - Ctrl+A: select all nodes
      - Ctrl+D: duplicate selected node
      - Ctrl+S: save confirmation
    - ⏳ **8.2 Responsive/Mobile** — адаптивный дизайн
    - ⏳ **8.3 Project Save/Load UI** — UI для управления проектами
    - ⏳ **8.4 Complete Translations** — полные переводы ru/en

---

## Quick Tasks
- [ ] в режиме builder если при наведении курсора на грань если на ней нет панели, то должна появляться полупрозрачная тонка панель. Если кликнуть на нее то рядом с крусором появляется возможность добавить только эту панель или добавить панели на все поверхности. Панели создаются по умолчанию в половину диаметра стержня. панели прозрачные на 50 процентов. если кликнуть на панель то появляется инструмент для удаления этой панели или удалить все панели . И значит в вверху должна быть инструменты для отмены действий как во frame _(2026-01-13)_
- [ ] в режиме builder выделение узла само сбрасывается _(2026-01-13)_
- [ ] сделать ребра в режиме frame потолще в три раза и прозрачными на 70процентов _(2026-01-13)_
- [x] удалить в правом нижнем углу панель с top ... _(2026-01-13)_ ✅
- [x] панели с выборм коннекторов и и стержней должна быть только в в режиме builder _(2026-01-13)_ ✅
- [x] настроить работу кнопок отмена действий _(2026-01-13)_ ✅ (Phase 8.1)
- [x] настроить AI генерацию _(2026-01-13)_ ✅ (MiniMax API configured)
- [x] если выбрана корзина для удаления узлов  то курсор нужно заменить на крестик _(2026-01-13)_ ✅

---

## Notes

### Проблема панелей в nodeprint1
В `PanelMesh.tsx` и `exportService.ts:generatePanelSCAD()` алгоритм обрезки уже хороший, но были edge cases:
- При gap=0 панель должна максимально заполнять грань
- Arc нужен только когда sharpCorner попадает в exclusion zone
- Параллельные рёбра требуют специальной обработки

### Философия разработки
1. **Start simple** — сначала базовый функционал, потом улучшения
2. **Test early** — тесты геометрии критичны
3. **Engine-first** — не дублировать логику, которая должна быть в Engine
4. **UX matters** — пользователь не должен знать о сложностях внутри

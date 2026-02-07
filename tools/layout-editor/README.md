# Layout Editor for AI

Visual layout editor that exports changes for AI assistants (Claude, GPT, etc).

## How it works

```
1. Open any webpage
2. Enable Edit Mode
3. Drag/resize elements visually
4. Add comments to elements
5. Export → Get a report with CSS suggestions
6. Send to AI → It applies changes to code
```

## Installation

### Tampermonkey (recommended)

1. Install [Tampermonkey](https://www.tampermonkey.net/)
2. Create new script
3. Copy contents of `layout-editor.user.js`
4. Save (Ctrl+S)

## Features

### v0.9 (current)

- **Visual editing** — drag elements to move, corner handles to resize
- **Multi-select** — Ctrl+click to select multiple elements
- **Group/Ungroup** — U to show children, G to select parent
- **Comments** — C to add comment to element (shown as purple badge)
- **📌 Pin Comments** — P to place pins anywhere on page (great for canvas/3D areas)
- **Undo/Redo** — Ctrl+Z / Ctrl+Y
- **Distance indicators** — shows distances to nearby elements
- **Smart selectors** — includes :nth-child for tables/lists, element text
- **Cascade filtering** — doesn't show children if parent moved same way
- **CSS suggestions** — generates suggested CSS for each change
- **Computed styles context** — shows position, display in report

### Keyboard shortcuts

| Key | Action |
|-----|--------|
| `Ctrl+Z` | Undo |
| `Ctrl+Y` | Redo |
| `C` | Add comment to selected element |
| `P` | Toggle pin mode (place pins anywhere) |
| `U` | Ungroup (show children as editable) |
| `G` | Group selected elements |
| `Del` | Remove element from editing |
| `←↑↓→` | Nudge by 1px |
| `Shift+←↑↓→` | Nudge by 10px |
| `Ctrl+Click` | Add to selection |
| `Alt+Click` | Add any element to editing |
| `Esc` | Cancel pin mode or all changes |
| `Right-click` | Delete pin (when clicking on pin) |

## Report format

```markdown
# Layout Changes Report

**URL:** https://example.com
**Summary:** 3 element(s) moved, 1 element(s) with comments, 1 pin(s)

## 📌 Pin Comments

These are comments attached to specific positions on the page (useful for canvas/3D areas):

### Pin 1 (at 450, 320px)

**📌 Comment:** Move the 3D wireframe axis indicator to the bottom-right corner

## All Element Changes

### 1. 🔄 button.submit "Save"

**Selector:** `form > div > button.submit:nth-of-type(1)`
**Delta:** X +100, Y -50px
**Context:** position: static, display: inline-block
**Suggested CSS:**
```css
button.submit:nth-of-type(1) {
  position: relative; /* Enable positioning */
  left: 100px; /* Move right by 100px */
  top: -50px; /* Move up by 50px */
}
```

### 2. 💬 div.sidebar

**Selector:** `main > div.sidebar`
**💬 Comment:** Make this narrower and move to right side
```

## Roadmap

### Soon

- [ ] **Snap to grid** — hold Shift to snap to 8px grid
- [ ] **Alignment tools** — align left/center/right, distribute
- [ ] **Keyboard shortcuts panel** — press ? to show all shortcuts
- [ ] **Rulers & guides** — drag out guides like in Photoshop

### Later

- [ ] **Screenshot before/after** — visual diff in report
- [ ] **Generate full CSS file** — export all changes as CSS
- [ ] **Element tree panel** — click to select in tree
- [ ] **Save/restore sessions** — persist changes across reload
- [ ] **Direct AI integration** — send to Claude API directly

## Development

```bash
# The script is self-contained, no build needed
# Edit layout-editor.user.js and copy to Tampermonkey
```

## License

MIT

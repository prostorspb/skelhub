# UI Migration Plan: NodePrint v1 → v2

## Overview

Миграция интерфейса с текущего (sidebar-based) на nodeprint1-style (floating panels).

**Цель:** Чистый, минималистичный интерфейс без постоянных боковых панелей.

---

## Current State vs Target State

```
CURRENT (v2)                          TARGET (nodeprint1-style)
─────────────────────────────────     ─────────────────────────────────
┌─────────────────────────────┐       ┌─────────────────────────────┐
│ TopToolbar                  │       │ TopToolbar (compact)        │
├────────────────────┬────────┤       ├─────────────────────────────┤
│                    │        │       │                             │
│    Viewport        │Sidebar │  →    │      Full Viewport          │
│                    │        │       │   + FloatingEditor (popup)  │
│                    │        │       │   + ContextRibbon (top)     │
├────────────────────┴────────┤       ├─────────────────────────────┤
│ StatusBar                   │       │ CommandBar (bottom center)  │
└─────────────────────────────┘       └─────────────────────────────┘
```

---

## Features from nodeprint1

### 1. Frame Creation

| Feature | Description | Priority |
|---------|-------------|----------|
| Manual drawing | Click to create nodes, connect with edges | HIGH |
| Drawing planes | XY/YZ/ZX planes with Tab toggle | HIGH |
| Grid snap | Snap to configurable grid | HIGH |
| Edge snap | Insert node on existing edge | MEDIUM |
| Undo/Redo | History stack (50 steps) | HIGH |

### 2. AI Generation

| Feature | Description | Priority |
|---------|-------------|----------|
| Text prompt | Describe frame → AI generates | HIGH |
| Clarification flow | AI asks questions before generating | MEDIUM |
| Direct JSON import | Paste JSON structure | LOW |

### 3. STL Import

| Feature | Description | Priority |
|---------|-------------|----------|
| Drag & drop | Drop STL file onto CommandBar | HIGH |
| File picker | Button to select STL file | HIGH |
| Simplification slider | Control mesh → frame conversion detail | HIGH |
| Node count preview | Show resulting node count | MEDIUM |

### 4. Floating Editor

| Feature | Description | Priority |
|---------|-------------|----------|
| Node editor | baseSize, neckLength, taper | HIGH |
| Edge editor | diameter, insertionDepth, length display | HIGH |
| Panel editor | thickness, gap, opacity | HIGH |
| Apply to This/All | Scope of changes | HIGH |

### 5. Context Ribbon

| Feature | Description | Priority |
|---------|-------------|----------|
| Connector templates | Preset connector styles | MEDIUM |
| Material templates | Rod material presets | MEDIUM |
| Panel templates | Panel style presets | MEDIUM |
| Horizontal scroll | Navigate many templates | LOW |

### 6. Studio Mode (Blueprint)

| Feature | Description | Priority |
|---------|-------------|----------|
| Blueprint background | Orthographic "drawing" view | MEDIUM |
| Connector stats | Type distribution table | HIGH |
| Rod stats | Length distribution table | HIGH |
| 3D icons | Visual parts scattered on blueprint | MEDIUM |

### 7. Top Toolbar

| Feature | Description | Priority |
|---------|-------------|----------|
| Logo | App branding | LOW |
| Tools (frame mode) | Select/Draw/Delete/Undo | HIGH |
| Module switcher | FRAME/BUILDER/STUDIO | HIGH |
| Language toggle | RU/EN | HIGH |
| User profile | Projects modal | MEDIUM |
| Docs button | README/TODO modal | LOW |

### 8. View Controls

| Feature | Description | Priority |
|---------|-------------|----------|
| Camera presets | TOP/FRONT/RIGHT/ISO buttons | HIGH |
| Orbit controls | Mouse/touch rotation | EXISTS |

### 9. Projects System

| Feature | Description | Priority |
|---------|-------------|----------|
| Save project | To localStorage | MEDIUM |
| Load project | From saved list | MEDIUM |
| Delete project | Remove saved | MEDIUM |
| Mock auth | Guest login | LOW |

---

## Migration Phases

### Phase 1: Layout Restructure

**Goal:** Remove sidebar, add CommandBar

```
Components to CREATE:
├── src/components/layout/CommandBar.tsx      # AI + STL import
├── src/components/layout/NewLayout.tsx       # Full viewport layout
└── src/components/layout/NewTopToolbar.tsx   # Compact toolbar

Components to REMOVE (later):
├── src/components/layout/Sidebar.tsx
└── src/components/panels/*.tsx (move to floating)
```

**Tasks:**
1. Create NewLayout.tsx without sidebar
2. Create CommandBar.tsx (text input + file drop)
3. Update TopToolbar to match nodeprint1 style
4. Add ViewControls component (camera buttons)

### Phase 2: Floating Editor

**Goal:** Click-to-configure pattern

```
Components to CREATE:
├── src/components/editor/FloatingEditor.tsx    # Main floating panel
├── src/components/editor/NodeEditor.tsx        # Node config form
├── src/components/editor/EdgeEditor.tsx        # Edge config form
└── src/components/editor/PanelEditor.tsx       # Panel config form
```

**Tasks:**
1. Create FloatingEditor using @react-three/drei Html
2. Position relative to selected 3D element
3. Implement "Apply to This" / "Apply to All"
4. Add close button and escape key handling

### Phase 3: Context Ribbon

**Goal:** Template selection UI

```
Components to CREATE:
├── src/components/ribbon/ContextRibbon.tsx     # Main ribbon
└── public/templates.json                        # Template definitions

Store updates:
└── src/stores/uiStore.ts                        # Add templates state
```

**Tasks:**
1. Create templates.json with presets
2. Create ContextRibbon component
3. Show/hide based on selection type
4. Apply template on click

### Phase 4: AI Integration

**Goal:** Frame generation from text

```
Services to CREATE:
├── src/services/aiService.ts           # AI API client
└── src/services/frameGenerator.ts      # Prompt → Frame conversion

Components to UPDATE:
└── src/components/layout/CommandBar.tsx # Add AI flow
```

**Tasks:**
1. Add AI service (LLM API integration)
2. Create prompt analysis flow
3. Add clarification form (if needed)
4. Generate frame from AI response

### Phase 5: STL Import

**Goal:** Mesh to frame conversion

```
Services to CREATE:
├── src/services/stlImportService.ts    # STL parsing
└── src/services/meshSimplifier.ts      # Mesh → Frame

Components to UPDATE:
└── src/components/layout/CommandBar.tsx # Add drag/drop
```

**Tasks:**
1. Add STL file parsing (three.js STLLoader)
2. Implement mesh simplification algorithm
3. Add drag & drop handling to CommandBar
4. Add simplification slider UI

### Phase 6: Studio Mode

**Goal:** Blueprint visualization

```
Components to CREATE:
├── src/components/studio/StudioBackground.tsx  # Ortho blueprint canvas
├── src/components/studio/StudioView.tsx        # Stats overlay
├── src/components/studio/ConnectorIcon.tsx     # 3D connector sketch
└── src/components/studio/RodIcon.tsx           # 3D rod sketch
```

**Tasks:**
1. Create orthographic background canvas
2. Implement connector/rod statistics
3. Add HTML tables overlay
4. Create 3D icon components

### Phase 7: Polish & Cleanup

**Goal:** Remove old code, finalize

**Tasks:**
1. Remove old Sidebar component
2. Remove old panel components (or keep as reference)
3. Update all styling to glassmorphism
4. Add smooth transitions/animations
5. Test all flows end-to-end

---

## Component Mapping

| Old Component | New Component | Notes |
|---------------|---------------|-------|
| Sidebar | (removed) | Replaced by floating panels |
| ConnectorsPanel | FloatingEditor (node) | Click on node |
| RodsPanel | FloatingEditor (edge) | Click on edge |
| PanelsPanel | FloatingEditor (panel) | Click on panel |
| ExportPanel | StudioView | In STUDIO mode |
| TopToolbar | NewTopToolbar | Compact, tools only in FRAME |
| StatusBar | CommandBar | Bottom center |

---

## Store Updates

### uiStore additions:

```typescript
interface UIState {
  // Existing
  tool: ToolType;
  module: AppModule;
  selection: Selection | null;
  language: Language;

  // New
  focusTarget: FocusTarget | null;      // For FloatingEditor
  templates: TemplatesData | null;       // Loaded templates
  aiFlowState: AIFlowState;             // AI generation state
  pendingSTLFile: File | null;          // STL import
  importThreshold: number;              // Simplification level
  isImporting: boolean;
}
```

### projectStore additions:

```typescript
interface ProjectState {
  // Existing
  nodes, edges, panels, connectors, profiles...

  // New
  undoStack: ProjectSnapshot[];          // Undo history
  redoStack: ProjectSnapshot[];          // Redo history
}
```

---

## Visual Style Guide

### Colors

```css
--primary: #3b82f6;        /* Blue */
--primary-dark: #2563eb;
--slate-50: #f8fafc;
--slate-100: #f1f5f9;
--slate-200: #e2e8f0;
--slate-400: #94a3b8;
--slate-500: #64748b;
--slate-700: #334155;
--slate-900: #0f172a;
```

### Typography

```css
font-family: Inter, system-ui, sans-serif;
font-weight: 900;  /* font-black for labels */
text-transform: uppercase;
letter-spacing: 0.05em;
font-size: 10px;   /* Most labels */
```

### Spacing

```css
border-radius: 24px;   /* Panels */
border-radius: 12px;   /* Buttons */
padding: 16px;         /* Panel content */
gap: 8px;              /* Between elements */
```

---

## Timeline Estimate

| Phase | Complexity | Dependencies |
|-------|------------|--------------|
| Phase 1: Layout | Medium | None |
| Phase 2: Floating Editor | High | Phase 1 |
| Phase 3: Context Ribbon | Medium | Phase 2 |
| Phase 4: AI Integration | High | Phase 1 |
| Phase 5: STL Import | High | Phase 1 |
| Phase 6: Studio Mode | Medium | Phase 1 |
| Phase 7: Polish | Low | All |

**Recommended order:** 1 → 2 → 3 → 4 → 5 → 6 → 7

---

## Risk Mitigation

1. **Keep old code** until new is stable (don't delete immediately)
2. **Feature flag** for switching between old/new UI during development
3. **Test each phase** before moving to next
4. **Preserve all functionality** from current implementation

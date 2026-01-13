# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

SKEL_CAD is a modular CAD system for designing spatial frame structures. It provides a full production cycle: from design to cut lists and 3D-printable connectors. The app is bilingual (Russian/English).

Four isolated modules that users switch between:
- **Frame** (Каркас): Topology creation - nodes and edges, AI shape generation, STL/STEP import
- **Rods** (Стержни): Material assignment, profile configuration, cut list generation
- **Connectors** (Коннекторы): Parametric joint generation for 3D printing (sleeve/peg types)
- **Panels** (Панели): Surface/filling creation between nodes with shadow projection algorithm

## Development Commands

```bash
npm run dev          # Start development server (Vite) at http://localhost:3000
npm run build        # Production build
npm run preview      # Preview production build
npm run dev:test     # Run geometry and SCAD validation tests
npm run dev:test-ai  # Test AI frame generation
```

## Testing

### Geometry Tests (`npm run dev:test`)
Automated tests in `scripts/devTest.ts`:
- Edge length calculations
- Connector SCAD validation (module, primitives, balanced braces)
- Panel SCAD validation (polygon, extrusion, shadow projection)
- Circle radius scaling with gap parameter

Outputs to `dev-output/`:
- `connector_apex.scad` - Sample connector
- `panel_triangle_gap0.scad`, `gap2.scad`, `gap5.scad` - Panel variants
- `geometry_analysis.txt` - Bounding box, edge lengths, materials
- `test_report.json` - JSON test results

### AI Tests (`npm run dev:test-ai`)
Tests AI frame generation with MiniMax API:
- Cube: 8 nodes + 12 edges
- Pyramid: 5 nodes + 8 edges
- Tetrahedron: 4 nodes + 6 edges

Validates connectivity (no isolated nodes).

## Architecture

### File Structure
```
scelcad/
├── components/          # React components
│   ├── Layout.tsx       # Main app shell, toolbar, module switching
│   ├── Editor3D.tsx     # Three.js canvas, orbit controls
│   ├── AICommandPanel.tsx # AI frame generation UI
│   ├── NodeMesh.tsx     # 3D node rendering
│   ├── EdgeMesh.tsx     # 3D edge rendering
│   ├── PanelMesh.tsx    # 3D panel rendering
│   ├── RodsPanel.tsx    # Materials module UI
│   ├── ConnectorsPanel.tsx # Connectors module UI
│   └── PanelsPanel.tsx  # Panels module UI
├── services/
│   ├── exportService.ts # SCAD/BOM export logic
│   └── importService.ts # STL import
├── scripts/
│   ├── devTest.ts       # Geometry test suite
│   └── testAI.ts        # AI generation tests
├── dev-output/          # Test outputs (gitignored)
├── store.ts             # Zustand state management
├── types.ts             # TypeScript interfaces
├── constants.ts         # Material presets, defaults
├── locales.ts           # Russian/English i18n
└── vite.config.ts       # Vite config with API proxy
```

### State Management (Zustand)
Single source of truth in `store.ts` using Zustand with localStorage persistence:
- `GraphState`: All UI and graph data (nodes, edges, materials, panels, selection, active module)
- `GraphActions`: All mutations (add/update/delete, import, export, undo/redo with 50-step history)

### Data Model
Core entities in `types.ts`:
- `Node`: Position [x,y,z], optional connector type and AI params
- `Edge`: Links two nodes with a material ID
- `Material`: Profile shape (round/square/polygon), form (tube/solid), connection style (sleeve/peg)
- `Panel`: Surface defined by ordered node loop, thickness, gap offset

## Key Algorithms

### Panel Shadow Projection
Panels use shadow projection to create complex cutouts around rods and connectors:
```
Panel = Face_Polygon - intersection(Face, Rod_Shadows + Connector_Shadows)
```
- Rod shadows: rectangles along edges (width = rod diameter + gap)
- Connector shadows: circles at nodes + leg trapezoids
- `intersection()` prevents cuts from splitting the panel

### Connector Generation
Parametric connectors with:
- Center sphere/cube primitive
- Tapered legs toward connected edges
- Holes for sleeve connections (hexagonal for polygon rods)

## Module System

The `activeModule` state (`frame` | `rods` | `connectors` | `panels` | `render`) controls:
- Available tools in the toolbar
- Side panel content
- 3D scene visualization mode

Tools: `select`, `draw`, `delete`, `ai`

## AI Integration

### MiniMax API (Anthropic-compatible)
AI frame generation uses MiniMax M2.1 model via Vite proxy:
- Proxy: `/api/minimax/*` → `https://api.minimax.io/anthropic/*`
- API key configured in `vite.config.ts`

### AI Prompt Rules
- All nodes must be connected (no isolated parts)
- Default size: 100×100×100mm
- Y-axis pointing up, centered at [0,0,0]
- Includes examples for cube, pyramid, tetrahedron, prism

## Development Rules

1. **Module Isolation**: Tools from one module must not leak into another's interface
2. **Demo on Start**: Clean start always loads demo pyramid project for instant testing
3. **Touch-Friendly**: 3D scene must support finger controls; UI must not obstruct the model
4. **Run Tests**: After changes to geometry/export logic, run `npm run dev:test`

## Third-Party Integrations
- **AI**: MiniMax M2.1 (Anthropic-compatible API)
- **3D**: Three.js via `@react-three/fiber` and `@react-three/drei`
- **Export**: JSZip for batch STL downloads

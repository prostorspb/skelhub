# NodePrint v2.0 - Technical Specification

## Document Info
- **Version**: 2.0
- **Date**: January 2026
- **Status**: Draft for Review

---

## 1. Product Vision

**NodePrint** — веб-приложение для проектирования и 3D-печати коннекторов (узловых соединителей) каркасных конструкций.

### Целевая аудитория
- Мейкеры и DIY-энтузиасты
- Дизайнеры мебели и декора
- Преподаватели и студенты (STEM)
- Прототипировщики

### Ключевое УТП
> Создай коннекторы для любых стандартных стержней (карандаши, трубочки, шпажки, спички) за минуты, без CAD-навыков.

---

## 2. Current State Analysis (MVP Baseline)

### 2.1 Existing Functionality

| Module | Feature | Status |
|--------|---------|--------|
| **Frame** | Node/Edge creation (draw tool) | ✅ Works |
| **Frame** | AI structure generation (MiniMax) | ✅ Works |
| **Frame** | STL import with simplification | ✅ Works |
| **Frame** | Grid snap, view controls | ✅ Works |
| **Rods** | Material presets (straw, pencil, skewer) | ✅ Works |
| **Rods** | Custom material creation | ✅ Works |
| **Rods** | Profile shapes (round, square, polygon) | ✅ Works |
| **Rods** | Auto-split long edges | ✅ Works |
| **Connectors** | Parametric generation (baseSize, taper, etc.) | ✅ Works |
| **Connectors** | Types: simple, primitive, bionic | ✅ Works |
| **Connectors** | AI custom SCAD generation | ✅ Works |
| **Connectors** | Connection types: sleeve/peg | ✅ Works |
| **Connectors** | Super-connectors (cluster) | ✅ Works |
| **Connectors** | Export: single SCAD, condensed, ZIP | ✅ Works |
| **Panels** | Creation from node selection | ✅ Works |
| **Panels** | Shadow projection algorithm | ✅ Basic |
| **Panels** | Export to SCAD | ✅ Works |
| **Render** | Cut list export (CSV) | ✅ Works |
| **Auth** | Mock login (localStorage) | ⚠️ Placeholder |

### 2.2 Current Pain Points

| Problem | Impact | Priority |
|---------|--------|----------|
| No real authentication | Can't save projects server-side | HIGH |
| Connectors generated on-the-fly | No persistent Connector entities | HIGH |
| No explicit ports on connectors | Can't customize per-port | HIGH |
| No rod export (SCAD/STL) | Incomplete production pipeline | MEDIUM |
| Panels don't cut holes for through-rods | Limited panel usability | MEDIUM |
| UI structure chaotic | Poor UX, hard to find features | MEDIUM |
| No project collaboration | Single user only | LOW |

### 2.3 Current Data Model

```typescript
// Simplified current types
Node { id, position, connectorType?, customScad?, aiParams? }
Edge { id, fromNode, toNode, materialId }
Material { id, name, shape, form, outerDimension, connectionType, insertionDepth, ... }
Panel { id, nodeIds, thickness, offset, color, opacity }
```

**Missing entities**: `Connector`, `Joint`, `Port`

---

## 3. Target Architecture (v2.0)

### 3.1 New Data Model (aligned with skelengine spec v0.3.0)

```typescript
// === CORE ENTITIES ===

interface Node {
  id: string;
  position: [number, number, number];
  support?: SupportType;
  loads?: Load[];
  mass?: number;
}

interface Edge {
  id: string;
  nodes: [string, string];        // [startNodeId, endNodeId]
  materialId: string;
  joints: [Joint, Joint];         // Connection at each end
  upVector?: [number, number, number];
  operations?: EdgeOperation[];
}

interface Material {
  id: string;
  name: string;
  profile: Profile;
  physical: PhysicalProperties;
  fabrication: FabricationProps;
  connection: ConnectionStyle;
}

interface Profile {
  shape: 'round' | 'square' | 'rect' | 'polygon' | 'c-channel' | 'i-beam' | 'custom';
  outerSize: number;
  innerSize?: number;
  wallThickness?: number;
  width?: number;
  height?: number;
  sides?: number;
  cornerRadius?: number;
}

interface ConnectionStyle {
  style: 'sleeve' | 'peg';
  insertDepth: number;
  tolerance: number;
}

// === CONNECTOR (NEW) ===

interface Connector {
  id: string;
  nodeId: string;                 // Which node this connector is at
  type: ConnectorType;
  coreShape: 'sphere' | 'cube' | 'polygon' | 'custom';
  coreSize: number;
  ports: ConnectorPort[];         // One per connected edge
  customScad?: string;
  aiParams?: AIVisualParams;
  fabrication?: ConnectorFabrication;
}

interface ConnectorPort {
  id: string;
  edgeId: string;                 // Which edge this port connects to
  axis: [number, number, number]; // Direction to other node
  shape: 'round' | 'square' | 'hex' | 'rect';
  size: number;
  depth: number;
  position?: [number, number, number]; // Offset from connector center
  connectionType: 'sleeve' | 'peg' | 'butt';
}

interface Joint {
  edgeId: string;
  end: 'start' | 'end';
  nodeId: string;
  portId?: string;                // Reference to ConnectorPort
  connectionType: ConnectionType;
  insertionDepth: number;
  clearance: number;
}

// === PANEL (ENHANCED) ===

interface Panel {
  id: string;
  nodeIds: string[];              // Ordered loop
  thickness: number;
  gap: number;
  material?: string;
  geometry?: PanelGeometry;       // COMPUTED
  mount: PanelMount;
  sourceRefs?: EntityRef[];       // What generated holes
}

interface PanelGeometry {
  plane: { origin: Vec3; normal: Vec3; xAxis: Vec3 };
  outer: [number, number][];      // 2D contour
  holes: [number, number][][];    // Cutouts for connectors/rods
  area: number;
  perimeter: number;
  centroid: Vec3;
}

interface PanelMount {
  type: 'in_slot' | 'surface' | 'flush' | 'clip' | 'glue' | 'screw';
  slotDepth?: number;
  screwPattern?: 'corners' | 'edges' | 'grid';
}
```

### 3.2 Auto-Generation Rules

When user creates/modifies graph:

1. **Auto-create Connector** for each node with edges
2. **Auto-create Ports** for each edge connected to connector
3. **Auto-create Joints** for each edge end
4. **Compute PanelGeometry** when panel nodeIds set

User can then customize any generated entity.

---

## 4. UI/UX Redesign

### 4.1 New UI Structure

```
┌─────────────────────────────────────────────────────────────────┐
│ HEADER                                                          │
│ ┌─────────┐ ┌─────────────────────────────┐ ┌────┐ ┌─────────┐ │
│ │ LOGO    │ │ Frame │ Rods │ Connectors │ │ │ EN │ │ Profile │ │
│ └─────────┘ │ Panels │ Export           │ │ └────┘ └─────────┘ │
│             └─────────────────────────────┘                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────┐                              ┌─────────────────┐  │
│  │ TOOLBAR  │        3D VIEWPORT           │ INSPECTOR       │  │
│  │          │                              │                 │  │
│  │ [Select] │                              │ [Context-aware] │  │
│  │ [Draw]   │                              │                 │  │
│  │ [Delete] │                              │ Node selected:  │  │
│  │ ──────── │                              │ - Position      │  │
│  │ [Undo]   │                              │ - Connector     │  │
│  │          │                              │   - Core        │  │
│  │          │                              │   - Ports[]     │  │
│  │          │                              │                 │  │
│  └──────────┘                              │ Edge selected:  │  │
│                                            │ - Length        │  │
│  ┌──────────────────────────────────────┐  │ - Material      │  │
│  │ VIEW CONTROLS   [TOP][FRONT][ISO]    │  │ - Joints        │  │
│  └──────────────────────────────────────┘  │                 │  │
│                                            │ Panel selected: │  │
│                                            │ - Geometry      │  │
│                                            │ - Holes[]       │  │
│                                            └─────────────────┘  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### 4.2 Module Breakdown

#### Frame Module (Topology)
- **Purpose**: Create and edit graph structure
- **Tools**: Select, Draw, Delete, AI Generate
- **Inspector shows**: Node position, Edge connections
- **Actions**: Import STL, Clear, Save/Load project

#### Rods Module (Materials)
- **Purpose**: Configure rod materials and profiles
- **Inspector shows**: Material library, active materials
- **Actions**: Add/Edit material, Apply to edges, Split long edges
- **NEW**: Rod preview in viewport

#### Connectors Module (Primary Focus)
- **Purpose**: Configure and export 3D-printable connectors
- **Inspector shows**:
  - Selected node's Connector entity
  - Core shape/size controls
  - Ports list with per-port customization
  - AI Design Studio
- **Actions**:
  - Export single connector (SCAD, STL)
  - Export all connectors (ZIP)
  - Export print layout (condensed)

#### Panels Module
- **Purpose**: Create filling surfaces
- **Inspector shows**:
  - Panel properties (thickness, gap, mount type)
  - Computed geometry preview (holes visualization)
- **Actions**: Export panel (SCAD, STL)

#### Export Module
- **Purpose**: Production file generation
- **Exports**:
  - Connectors: SCAD, STL (individual + batch)
  - Rods: SCAD, STL (cut pieces with ends)
  - Panels: SCAD, STL
  - Cut List: CSV
  - Full Project: JSON

### 4.3 Inspector Design Principles

1. **Context-aware**: Show controls relevant to selection
2. **Collapsible sections**: Hide complexity by default
3. **Real-time preview**: Changes reflect in viewport immediately
4. **Quick actions**: Common exports accessible in 1 click

---

## 5. Feature Specification

### 5.1 Authentication (NEW)

#### Requirements
- Email/password registration
- OAuth (Google, GitHub)
- Session persistence (JWT)
- User profile with avatar

#### Data Structure
```typescript
interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  plan: 'free' | 'pro';
  createdAt: Date;
}

interface Session {
  userId: string;
  token: string;
  expiresAt: Date;
}
```

#### API Endpoints
```
POST /auth/register
POST /auth/login
POST /auth/logout
GET  /auth/me
POST /auth/oauth/google
POST /auth/oauth/github
```

### 5.2 Connector System (Enhanced)

#### Connector Generation Flow
```
User creates node with edges
        ↓
Auto-generate Connector {
  nodeId: node.id,
  coreShape: from settings,
  coreSize: from settings,
  ports: auto from edges
}
        ↓
User can customize:
  - Core shape/size
  - Individual port settings
  - AI custom design
        ↓
Export to SCAD/STL
```

#### Port Customization
Each port can have:
- **Shape override**: Match rod profile or custom
- **Size override**: Add clearance
- **Depth override**: Insertion depth
- **Connection type**: Sleeve/peg/butt

#### AI Connector Enhancement
- **Input**: Text prompt + connector context
- **Output**: Custom SCAD code + visual params
- **Modes**: Strict (geometric), Organic (bionic)
- **Integration**: Store in `Connector.customScad`

### 5.3 Rod Export (NEW)

#### Rod SCAD Generation
```scad
// Rod with connection ends
module rod_<id>() {
  // Main body
  cylinder(h=cutLength, d=outerSize);

  // End treatment (if applicable)
  if (connectionType == 'chamfered') {
    // Chamfer for easier insertion
  }
}
```

#### Rod STL Export
- Generate mesh for each unique rod length
- Include end geometry (chamfers, pegs)
- Batch export as ZIP

### 5.4 Panel System (Enhanced)

#### Computed Geometry
When panel is created/modified:
1. Compute plane from nodeIds
2. Project to 2D
3. For each node: find Connector, compute cutout
4. For each edge: check if passes through panel, add hole
5. Store in `PanelGeometry`

#### Hole Types
- **Connector clearance**: Arc at corners
- **Rod clearance**: Inset along edges
- **Through-rod holes**: Ellipse for angled rods

### 5.5 Export System (Enhanced)

#### Export Matrix

| Entity | SCAD | STL | CSV |
|--------|------|-----|-----|
| Single Connector | ✅ | ✅ | - |
| All Connectors | ✅ | ✅ (ZIP) | - |
| Condensed Layout | ✅ | ✅ | - |
| Single Rod | ✅ | ✅ | - |
| All Rods | ✅ | ✅ (ZIP) | - |
| Single Panel | ✅ | ✅ | - |
| All Panels | ✅ | ✅ (ZIP) | - |
| Cut List | - | - | ✅ |
| Full Project | JSON | - | - |

#### STL Generation
- Option 1: Use OpenSCAD CLI (server-side)
- Option 2: Use CSG.js (client-side)
- Option 3: Use Manifold WASM (client-side, recommended)

---

## 6. Standard Rod Library (NEW)

### Preset Categories

#### Office Supplies
| Item | Shape | Outer (mm) | Form |
|------|-------|------------|------|
| Pencil (HB) | polygon-6 | 7 | solid |
| Pen Body | round | 8 | tube |
| Marker | round | 15 | solid |

#### Kitchen Items
| Item | Shape | Outer (mm) | Form |
|------|-------|------------|------|
| Cocktail Straw | round | 6 | tube |
| Boba Straw | round | 12 | tube |
| Wooden Skewer | round | 3-4 | solid |
| Chopstick | square | 6-8 | solid |

#### Craft Supplies
| Item | Shape | Outer (mm) | Form |
|------|-------|------------|------|
| Popsicle Stick | rect | 10x2 | solid |
| Match | square | 2.5 | solid |
| Toothpick | round | 2 | solid |
| Dowel Rod (various) | round | 3-20 | solid |

#### Hardware
| Item | Shape | Outer (mm) | Form |
|------|-------|------------|------|
| Carbon Fiber Rod | round | 2-10 | solid |
| Aluminum Tube | round | 10-25 | tube |
| PVC Pipe | round | 15-50 | tube |
| Square Tube | square | 15-30 | tube |

### Material Wizard UI
```
Step 1: Select Category
  [Office] [Kitchen] [Craft] [Hardware] [Custom]

Step 2: Select Item
  [Pencil] [Pen] [Marker] ...

Step 3: Verify Dimensions
  Outer: [7] mm  (measure yours!)
  Form: [solid]

Step 4: Add to Project
  [Add Material]
```

---

## 7. Technical Implementation

### 7.1 Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18 + TypeScript |
| 3D Rendering | Three.js + @react-three/fiber |
| State | Zustand + Immer |
| Styling | TailwindCSS |
| Build | Vite |
| Backend | Node.js + Express (or serverless) |
| Auth | Passport.js / Auth0 |
| Database | PostgreSQL / Supabase |
| Storage | S3-compatible (for STL files) |
| Compute Engine | skelcad-wasm (Rust→WASM) |

### 7.2 Directory Structure (Target)

```
apps/nodeprint/
├── components/
│   ├── layout/
│   │   ├── Header.tsx
│   │   ├── Sidebar.tsx
│   │   ├── Inspector.tsx
│   │   └── Toolbar.tsx
│   ├── viewport/
│   │   ├── Editor3D.tsx
│   │   ├── NodeMesh.tsx
│   │   ├── EdgeMesh.tsx
│   │   ├── ConnectorMesh.tsx
│   │   └── PanelMesh.tsx
│   ├── modules/
│   │   ├── FrameModule.tsx
│   │   ├── RodsModule.tsx
│   │   ├── ConnectorsModule.tsx
│   │   ├── PanelsModule.tsx
│   │   └── ExportModule.tsx
│   ├── inspectors/
│   │   ├── NodeInspector.tsx
│   │   ├── EdgeInspector.tsx
│   │   ├── ConnectorInspector.tsx
│   │   └── PanelInspector.tsx
│   └── common/
│       ├── Section.tsx
│       ├── Slider.tsx
│       └── Button.tsx
├── services/
│   ├── auth/
│   │   ├── authService.ts
│   │   └── sessionStorage.ts
│   ├── export/
│   │   ├── scadGenerator.ts
│   │   ├── stlGenerator.ts
│   │   └── csvGenerator.ts
│   ├── compute/
│   │   ├── connectorCompute.ts
│   │   ├── panelCompute.ts
│   │   └── wasmBridge.ts
│   └── api/
│       ├── projectsApi.ts
│       └── aiApi.ts
├── store/
│   ├── index.ts
│   ├── slices/
│   │   ├── graphSlice.ts
│   │   ├── uiSlice.ts
│   │   └── authSlice.ts
│   └── actions/
│       ├── graphActions.ts
│       └── exportActions.ts
├── types/
│   ├── index.ts
│   ├── graph.ts
│   ├── connector.ts
│   └── panel.ts
├── constants/
│   ├── materials.ts
│   └── defaults.ts
├── hooks/
│   ├── useGraph.ts
│   ├── useExport.ts
│   └── useAuth.ts
└── utils/
    ├── geometry.ts
    ├── scad.ts
    └── validation.ts
```

### 7.3 Migration Path

#### Phase 1: Data Model (Week 1-2)
- [ ] Create new types in `types/`
- [ ] Add Connector, Joint, Port entities to store
- [ ] Implement auto-generation logic
- [ ] Migrate existing data on load

#### Phase 2: UI Restructure (Week 2-3)
- [ ] Refactor Layout.tsx into components
- [ ] Create module-specific components
- [ ] Implement context-aware Inspector
- [ ] Clean up styling consistency

#### Phase 3: Connector Enhancements (Week 3-4)
- [ ] Port customization UI
- [ ] Enhanced SCAD generation
- [ ] STL export (via Manifold WASM)

#### Phase 4: Authentication (Week 4-5)
- [ ] Backend auth endpoints
- [ ] Frontend auth flow
- [ ] Protected routes
- [ ] Project cloud storage

#### Phase 5: Rod & Panel Export (Week 5-6)
- [ ] Rod SCAD/STL generation
- [ ] Enhanced panel geometry computation
- [ ] Through-rod hole detection

#### Phase 6: Polish (Week 6-7)
- [ ] Material wizard
- [ ] Onboarding flow
- [ ] Documentation
- [ ] Testing

---

## 8. API Specification (Backend)

### 8.1 Authentication

```yaml
POST /api/auth/register:
  body: { email, password, name }
  response: { user, token }

POST /api/auth/login:
  body: { email, password }
  response: { user, token }

GET /api/auth/me:
  headers: { Authorization: Bearer <token> }
  response: { user }
```

### 8.2 Projects

```yaml
GET /api/projects:
  response: [{ id, name, thumbnail, updatedAt }]

GET /api/projects/:id:
  response: { id, name, data: ProjectData }

POST /api/projects:
  body: { name, data }
  response: { id }

PUT /api/projects/:id:
  body: { name?, data? }
  response: { success }

DELETE /api/projects/:id:
  response: { success }
```

### 8.3 Export (Server-side STL generation)

```yaml
POST /api/export/stl:
  body: { scad: string }
  response: { url: string } // S3 URL to generated STL
```

---

## 9. Success Metrics

| Metric | Target |
|--------|--------|
| Time to first connector export | < 5 min |
| User retention (7-day) | > 30% |
| Projects per user | > 3 |
| Export completion rate | > 80% |
| AI connector satisfaction | > 70% |

---

## 10. Open Questions

1. **STL Generation**: Client-side (Manifold WASM) or server-side (OpenSCAD CLI)?
2. **Pricing Model**: Free tier limits? Pro features?
3. **Collaboration**: Real-time editing needed?
4. **Mobile**: Support touch UI for viewing?

---

## Appendix A: Glossary

| Term | Definition |
|------|------------|
| **Node** | 3D point in space |
| **Edge** | Connection between two nodes (rod path) |
| **Connector** | 3D-printable joint at a node |
| **Port** | Connection point on connector for a rod |
| **Joint** | Interface between edge end and connector port |
| **Panel** | Surface filling between nodes |
| **Sleeve** | Connection where rod goes INTO connector |
| **Peg** | Connection where connector peg goes INTO rod |

---

## Appendix B: Reference

- skelengine spec: `spec/skel_cad_spec_graph_v3.json`
- Current nodeprint: `apps/nodeprint/`
- Rust engine: `rust/skelcad-engine/`

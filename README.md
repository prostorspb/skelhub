# SkelHub — 3D Frame Designer

**Design frame structures with rods and 3D-printable connectors**

[Live Demo](https://prostorspb.github.io/skelhub/) | [Documentation](./docs/) | [Roadmap](./ROADMAP.md)

## Features

- **Intuitive 3D Editor** — Create and edit frame structures directly in the browser
- **Profile Library** — Round tubes, square tubes, solid rods with standard dimensions
- **Smart Connectors** — Automatic generation of 3D-printable joints for any angle
- **Constraint System** — Dimensions, angles, and geometric constraints
- **Multiple Export Formats** — STL for 3D printing, CSV cut lists, OpenSCAD parametric files
- **Cloud Storage** — Save and share projects with Supabase backend
- **Offline-Ready** — Core features work without internet connection

## Technology Stack

| Category | Technologies |
|----------|-------------|
| Frontend | React 19, TypeScript, Vite |
| 3D Engine | Three.js, React Three Fiber, Drei |
| State Management | Zustand |
| Styling | Tailwind CSS |
| Backend | Supabase (Auth, Database, Storage) |
| Testing | Playwright, Vitest |

## Quick Start

### Prerequisites

- Node.js 22+
- pnpm 9+

### Installation

```bash
# Clone the repository
git clone https://github.com/prostorspb/skelhub.git
cd skelhub

# Install dependencies
pnpm install

# Copy environment template
cp .env.example .env

# Start development server
pnpm dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### Environment Variables

Create a `.env` file with your Supabase credentials:

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

## Project Structure

```
skelhub/
├── src/
│   ├── components/          # React components
│   │   ├── viewport/        # 3D viewport and tools
│   │   ├── panels/          # Side panels (rods, connectors, etc.)
│   │   └── layout/          # App layout components
│   ├── services/            # Business logic (CSG, export, snap)
│   ├── stores/              # Zustand state management
│   └── types/               # TypeScript definitions
├── packages/
│   ├── types/               # @nodeprint/types — core type definitions
│   ├── geometry/            # @nodeprint/geometry — 3D math utilities
│   └── engine/              # @nodeprint/engine — reusable editor core
├── docs/                    # Documentation
└── tests/                   # E2E and unit tests
```

## Available Scripts

```bash
pnpm dev          # Start development server
pnpm build        # Production build
pnpm preview      # Preview production build
pnpm lint         # Run ESLint
pnpm test:e2e     # Run Playwright tests
pnpm test:unit    # Run Vitest unit tests
```

## Documentation

- [Connector Reference](./docs/CONNECTOR_REFERENCE.md) — Types and parameters of connectors
- [Constraints Manual](./docs/CONSTRAINTS_MANUAL.md) — Working with geometric constraints
- [NPrint Format](./docs/NPRINT_FORMAT_MANUAL.md) — Project file format specification
- [Testing Guide](./docs/TESTING_MANUAL.md) — How to write and run tests

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for development guidelines.

## License

MIT License — see [LICENSE](./LICENSE) for details.

---

Built with React + Three.js

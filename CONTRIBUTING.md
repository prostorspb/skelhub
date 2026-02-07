# Contributing to SkelHub

Thank you for your interest in contributing to SkelHub!

## Getting Started

### Prerequisites

- Node.js 22+
- pnpm 9+
- Git

### Setup

1. Fork the repository
2. Clone your fork:
   ```bash
   git clone https://github.com/YOUR_USERNAME/skelhub.git
   cd skelhub
   ```
3. Install dependencies:
   ```bash
   pnpm install
   ```
4. Create a branch for your changes:
   ```bash
   git checkout -b feature/your-feature-name
   ```

## Development Workflow

### Running the Dev Server

```bash
pnpm dev
```

### Running Tests

```bash
# Unit tests
pnpm test:unit

# E2E tests (requires dev server running)
pnpm test:e2e

# E2E tests with UI
pnpm test:e2e:ui
```

### Linting

```bash
pnpm lint
```

## Code Style

### TypeScript

- Use TypeScript for all new code
- Enable strict mode
- Prefer `interface` over `type` for object shapes
- Use explicit return types for public functions

### React

- Functional components only
- Use hooks for state and effects
- Prefer composition over inheritance
- Keep components small and focused

### State Management

- All state lives in Zustand stores
- Use selectors to minimize re-renders
- Never mutate state directly

### Localization

All user-facing text must be localized:

```typescript
// Correct
const T = useUIStore((s) => s.t)();
<button>{T.file.save}</button>

// Incorrect - never hardcode strings
<button>Save</button>
```

## Project Structure

```
src/
├── components/     # React components
├── services/       # Business logic (no React)
├── stores/         # Zustand stores
├── types/          # TypeScript definitions
└── utils/          # Helper functions

packages/
├── types/          # @nodeprint/types
├── geometry/       # @nodeprint/geometry
└── engine/         # @nodeprint/engine
```

## Pull Request Guidelines

1. **One feature per PR** — Keep changes focused
2. **Write tests** — Add tests for new functionality
3. **Update docs** — Update relevant documentation
4. **Follow conventions** — Match existing code style
5. **Small commits** — Make atomic, well-described commits

### PR Title Format

```
feat: add hinge connector support
fix: correct edge snap calculation
docs: update connector reference
refactor: extract profile service
test: add constraint solver tests
```

### PR Description Template

```markdown
## Summary
Brief description of changes.

## Changes
- List of specific changes

## Testing
How to test these changes.

## Screenshots
If applicable.
```

## Architecture Decisions

Major architectural decisions are documented in `docs/adr/`. When proposing significant changes, consider adding an ADR.

## Need Help?

- Check existing issues and discussions
- Open an issue for bugs or feature requests
- Ask questions in discussions

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

# Wild Island (v0.1.0)

**Wild Island** is a mobile-first, landscape-only, offline-capable 3D open-world exploration game built for web browsers using TypeScript, Three.js, Rapier physics (`@dimforge/rapier3d-compat`), Web Audio API, IndexedDB, and PWA Service Worker caching.

## Quick Start

```bash
npm install
npm run dev
```

## Build, Lint & Test

```bash
npm run lint    # TypeScript typecheck (tsc --noEmit)
npm test        # Vitest unit tests
npm run build   # Production static build + PWA Service Worker (dist/)
```

## Regenerating Local GLB Models & PWA Icons

```bash
npm run generate-assets
```

## Documentation Index

- `docs/PROJECT_OVERVIEW.md` — Vision, features, stack, current stage
- `docs/ARCHITECTURE.md` — Project structure, module boundaries, data flow
- `docs/MODULES.md` — Module-by-module guide
- `docs/GAME_SYSTEMS.md` — Player, camera, world, wildlife, animation, physics, UI, offline systems
- `docs/ASSET_GUIDE.md` — Asset formats, naming conventions, optimization, animation requirements
- `docs/THIRD_PARTY_ASSETS.md` — Asset license & provenance register
- `docs/AGENT_GUIDE.md` — Permanent onboarding rules for future AI coding agents
- `docs/API_CONTRACTS.md` — Public interfaces & contracts
- `docs/CHANGELOG.md` — Version history
- `docs/TASKS.md` — Roadmap and pending v0.2 tasks

## Deployment

Deploy the static `dist/` folder directly to Cloudflare Pages or Vercel. No backend, database server, or external CDN is required at runtime.

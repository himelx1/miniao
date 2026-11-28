# Wild Island — Asset Guide

## Formats & Directory Layout

All runtime 3D assets use binary **glTF 2.0 (`.glb`)** stored locally under `public/assets/`:
- `public/assets/characters/` — Playable character models (`explorer.glb`)
- `public/assets/animals/` — Rigged wildlife models (`deer.glb`, `rabbit.glb`, `fox.glb`, `bird.glb`)
- `public/assets/vegetation/` — Instanced flora (`pine_tree.glb`, `oak_tree.glb`, `palm_tree.glb`, `bush.glb`)
- `public/assets/environment/` — Boulders and trail landmarks (`rock_coastal.glb`, `rock_cliff.glb`, `signpost.glb`)

## Naming Conventions

- Lowercase `snake_case` filenames (e.g., `pine_tree.glb`, `rock_coastal.glb`).
- Central asset IDs in `src/assets/AssetCatalog.ts` match the filename stem.
- Never hardcode raw `/assets/...` strings outside `src/assets/AssetCatalog.ts`.

## Animation Requirements

- **Playable Character (`explorer.glb`)**: Must contain `Idle`, `Walk`, `Run`, `Jump`, `Fall`, and `Land` skeletal clips with model origin at bottom-center (`y = 0` at boot soles) and `+Z` forward orientation.
- **Wildlife**:
  - `deer.glb`: `Idle`, `Walk`, `Graze`
  - `rabbit.glb`: `Idle`, `Hop`, `Run`
  - `fox.glb`: `Idle`, `Walk`, `Trot`
  - `bird.glb`: `Perch`, `Fly`, `Land`

## Optimization & Pipeline

- Models target mobile-friendly polygon budgets (~50–900 triangles each) with embedded PBR `baseColorFactor` materials (no oversized external textures).
- All v0.1 `.glb` assets are deterministically generated and optimized by `scripts/generate-glb-assets.ts` (`npm run generate-assets`), or can be replaced with Blender-exported `.glb` files matching the same pivot, scale, and clip names.
- Whenever adding or replacing any `.glb`, update `src/assets/AssetCatalog.ts`, `docs/THIRD_PARTY_ASSETS.md`, and run `npm test` (which validates file existence, glTF magic headers, and required clips).

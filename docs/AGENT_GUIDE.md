# Wild Island — Agent Onboarding Guide

Permanent instructions for independent AI coding-agent sessions modifying this repository.

## 1. How to Understand the Repository Quickly
1. Read `docs/PROJECT_OVERVIEW.md` and `docs/ARCHITECTURE.md` first.
2. Check `docs/API_CONTRACTS.md` and `docs/TASKS.md` for interfaces and pending work.
3. Locate gameplay constants in `src/config/*` before editing logic files.

## 2. Where Features Live
- **Movement / Jump / Gravity**: `src/config/player/playerConfig.ts` + `src/player/PlayerController.ts`
- **Camera Distance / Sensitivity / Pitch**: `src/config/camera/cameraConfig.ts` + `src/camera/ThirdPersonCamera.ts`
- **Terrain / Regions / Roads**: `src/config/world/worldConfig.ts` + `src/world/terrain/HeightmapGenerator.ts`
- **Trees / Bushes / Grass / Rocks**: `src/world/vegetation/VegetationSystem.ts`
- **Wildlife Species**: `src/wildlife/<species>/` + `src/wildlife/WildlifeManager.ts`
- **Mobile HUD / Settings**: `src/ui/GameHUD.tsx`, `src/ui/SettingsModal.tsx`, `src/controls/`
- **Offline Caching / Service Worker**: `src/offline/OfflineManager.ts`, `src/offline/sw.ts`, `vite.config.ts`
- **Local Saves**: `src/storage/SaveSystem.ts`

## 3. Rules That Must Never Be Violated Without Strong Justification
1. **No External Runtime CDNs**: Never load fonts, Three.js addons, Draco decoders, models, or audio from remote URLs during gameplay.
2. **Heightmap / Rapier Sync**: `TerrainMesh` and `PhysicsWorld` must always share `HeightmapGenerator.grid`.
3. **Landscape-Only Mobile Layout**: Keep primary controls in left/right thumb zones; never introduce portrait-only gameplay layouts or CSS `backdrop-filter` over the WebGL canvas.
4. **Asset Catalog Discipline**: Every new `.glb` or media asset must be registered in `src/assets/AssetCatalog.ts` and `docs/THIRD_PARTY_ASSETS.md` so `OfflineManager` caches and verifies it.
5. **Preserve User Saves on Update**: Never clear IndexedDB `wild-island-save-db` during Service Worker updates or cache replacement.

## 4. Verification Checklist After Any Change
1. `npm run lint` (`tsc --noEmit`) — must pass with 0 errors.
2. `npm test` (`vitest run`) — all unit tests must pass.
3. `npm run build` (`vite build`) — production bundle + Service Worker (`dist/sw.js`) must build cleanly.
4. Update `docs/CHANGELOG.md` and `docs/TASKS.md` to reflect actual implemented changes.

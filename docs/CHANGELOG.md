# Changelog

## [0.1.0] - 2026-11-28
### Added
- Complete modular TypeScript architecture across `src/config`, `src/core`, `src/world`, `src/physics`, `src/player`, `src/camera`, `src/controls`, `src/wildlife`, `src/animation`, `src/audio`, `src/assets`, `src/storage`, `src/offline`, and `src/ui`.
- Local GLB asset generation pipeline (`scripts/generate-glb-assets.ts`) producing rigged cartoon Explorer (`Idle`, `Walk`, `Run`, `Jump`, `Fall`, `Land`), Deer, Rabbit, Fox, Bird, trees, bushes, rocks, and signposts.
- Deterministic PWA PNG/SVG icon generator (`scripts/generate-pwa-icons.ts`).
- 384m x 384m connected island terrain with Sunrise Cove, Whispering Woods, Breeze Meadows, Eagle Ridge, winding paths, surrounding animated ocean, and distant mountain silhouettes.
- Rapier3D physics heightfield, static obstacle colliders, capsule character controller, and camera obstruction raycasting.
- Mobile-first landscape HUD with multi-touch virtual joystick, right-side camera drag area, jump button, settings modal, and portrait orientation guard.
- Offline-first PWA Service Worker (`injectManifest`) with real asset download progress, strict Cache Storage verification, versioned cache cleanup, and IndexedDB save persistence.
- Unit tests (`tests/*.test.ts`) and full project documentation (`docs/*.md`).

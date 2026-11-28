# Wild Island — Pending Tasks & Roadmap (v0.2+)

## Known Limitations in v0.1
- 3D models are generated via our local procedural glTF 2.0 `.glb` builder (`scripts/generate-glb-assets.ts`) with embedded PBR vertex/material colors rather than external textured artist packs.
- Animal locomotion uses lightweight terrain-clamped steering rather than full Rapier dynamic rigid bodies per animal to preserve mobile CPU budgets.
- Real-device Android Chrome / Samsung Internet FPS benchmarks should be recorded on physical hardware (headless verification runs under software WebGL).

## Planned for Version 0.2
- [ ] Add interactive landmark discovery journal & minimap overlay toggle.
- [ ] Add day/dusk lighting cycle option in graphics settings.
- [ ] Add ambient collectible shells/berries and basic stamina sprint option (configurable).
- [ ] Add shoreline foam ring shader along `y ≈ 0` coastal contour.
- [ ] Add automated Playwright offline-reload & mobile touch E2E test suite.

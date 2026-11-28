# Wild Island — Asset License & Provenance Register

This register records the source, license, attribution requirements, polygon counts, and animation clips for every 3D asset and icon shipped in Wild Island v0.1.

> **Important Note on External Asset Sourcing**: Because Wild Island is built in a self-contained offline-first environment without external runtime network dependencies, all Version 0.1 `.glb` models and PWA icons were created locally via `scripts/generate-glb-assets.ts` and `scripts/generate-pwa-icons.ts` under **CC0-1.0 (Public Domain)** so zero external CDN fetches or unclear third-party licenses exist. If future versions import assets from Quaternius, Kenney, KayKit, Poly Pizza, or Poly Haven, each asset's exact source URL, verified license, and attribution notice MUST be logged here before integration.

| Asset ID | File Path | Format | Source | License | Attribution Required | Triangles | Animation Clips | Intended Use |
|---|---|---|---|---|---|---|---|---|
| `explorer` | `/assets/characters/explorer.glb` | GLB | Wild Island Procedural GLB Pipeline (`scripts/generate-glb-assets.ts`) | CC0-1.0 | No | 876 | `Idle`, `Walk`, `Run`, `Jump`, `Fall`, `Land` | Playable third-person explorer |
| `deer` | `/assets/animals/deer.glb` | GLB | Wild Island Procedural GLB Pipeline | CC0-1.0 | No | 604 | `Idle`, `Walk`, `Graze` | Forest & highland wildlife |
| `rabbit` | `/assets/animals/rabbit.glb` | GLB | Wild Island Procedural GLB Pipeline | CC0-1.0 | No | 552 | `Idle`, `Hop`, `Run` | Meadow & clearing wildlife |
| `fox` | `/assets/animals/fox.glb` | GLB | Wild Island Procedural GLB Pipeline | CC0-1.0 | No | 436 | `Idle`, `Walk`, `Trot` | Forest & ridge wildlife |
| `bird` | `/assets/animals/bird.glb` | GLB | Wild Island Procedural GLB Pipeline | CC0-1.0 | No | 400 | `Perch`, `Fly`, `Land` | Coastal & highland songbird |
| `pine_tree` | `/assets/vegetation/pine_tree.glb` | GLB | Wild Island Procedural GLB Pipeline | CC0-1.0 | No | 140 | None | Instanced pine forest trees |
| `oak_tree` | `/assets/vegetation/oak_tree.glb` | GLB | Wild Island Procedural GLB Pipeline | CC0-1.0 | No | 544 | None | Instanced broadleaf trees |
| `palm_tree` | `/assets/vegetation/palm_tree.glb` | GLB | Wild Island Procedural GLB Pipeline | CC0-1.0 | No | 352 | None | Instanced coastal palms |
| `bush` | `/assets/vegetation/bush.glb` | GLB | Wild Island Procedural GLB Pipeline | CC0-1.0 | No | 412 | None | Instanced berry bushes |
| `rock_coastal` | `/assets/environment/rock_coastal.glb` | GLB | Wild Island Procedural GLB Pipeline | CC0-1.0 | No | 108 | None | Shoreline boulders |
| `rock_cliff` | `/assets/environment/rock_cliff.glb` | GLB | Wild Island Procedural GLB Pipeline | CC0-1.0 | No | 56 | None | Mountain & cliff rocks |
| `signpost` | `/assets/environment/signpost.glb` | GLB | Wild Island Procedural GLB Pipeline | CC0-1.0 | No | 52 | None | Trail landmark signposts |
| `pwa-icons` | `/icons/*.png`, `/icons/icon.svg` | PNG/SVG | Wild Island Icon Generator (`scripts/generate-pwa-icons.ts`) | CC0-1.0 | No | N/A | N/A | PWA manifest & Apple touch icon |

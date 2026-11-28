# Wild Island — Project Overview

## Game Concept

Wild Island is a colorful, cartoon-3D open-world exploration game designed specifically for horizontal (landscape) mobile browser play. After a single initial download and cache verification, the game runs 100% offline with zero network requests during gameplay.

## Version 0.1 Scope & Features

- **Connected 3D Island**: Seamless 384m x 384m terrain surrounded by an animated ocean and distant horizon mountain silhouettes.
- **Four Connected Regions**:
  - **Sunrise Cove** (Coastal): Warm sandy beaches, coastal boulders, and swaying palm trees.
  - **Whispering Woods** (Forest): Dense pine and oak groves with sunlit clearings.
  - **Breeze Meadows** (Highland): Rolling green hills, wildflowers/bushes, and grass tufts.
  - **Eagle Ridge** (Mountain): Granite cliffs, elevated overlooks, and snow-dusted peaks.
- **Winding Exploration Trails**: Natural dirt/ochre paths and wooden landmark signposts connecting all four regions.
- **Playable Third-Person Explorer**: Skeletal GLB character with `Idle`, `Walk`, `Run`, `Jump`, `Fall`, and `Land` animations.
- **Rapier3D Physics**: Heightfield terrain collision, solid tree/boulder/signpost colliders, slope handling, and camera collision raycasting.
- **Four Native Wildlife Species**: Deer, Rabbits, Foxes, and Birds with lightweight distance-culled behaviors and skeletal animations.
- **Mobile-First Landscape Controls**: Left virtual joystick with dead zone, right-side multi-touch camera drag, jump button, and portrait orientation guard.
- **Offline-First PWA**: Workbox `injectManifest` Service Worker, explicit download progress bar, strict Cache Storage verification, versioned cache replacement, and IndexedDB save persistence.

## Technology Stack

- **Language**: TypeScript
- **3D Rendering**: Three.js (`MeshStandardMaterial`, `InstancedMesh`, `RoomEnvironment`, `GLTFLoader`)
- **Physics**: `@dimforge/rapier3d-compat` (WASM inlined)
- **Audio**: Web Audio API (procedural ocean surf, breeze, bird chirps, footsteps, jump/land)
- **UI**: React 19 + Tailwind CSS v4 + Lucide Icons
- **Persistence**: IndexedDB (`wild-island-save-db`)
- **Offline**: `vite-plugin-pwa` + Cache Storage (`wild-island-offline-v0.1.0`)
- **Build & Test**: Vite 8 + Vitest

## Current Development Stage

Version **0.1.0** (Foundation & Exploration Complete). Advanced survival mechanics (crafting, hunger, inventory) are intentionally deferred to Version 0.2+.

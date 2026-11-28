# Wild Island — Architecture

## High-Level Module Separation

Wild Island follows a strict separation between **React UI overlays**, **Configuration**, **Core Simulation Engine**, **World/Physics/Wildlife subsystems**, and **Offline/Storage services**.

```
React UI Layer (src/ui/*, src/controls/*.tsx)
       │  (callbacks & throttled HUD snapshots only)
       ▼
GameEngine (src/core/GameEngine.ts)
  ├── SceneManager (Three.js WebGLRenderer, RoomEnvironment, Sky, Lights)
  ├── AssetLoader + AssetCatalog (local GLB loading & SkeletonUtils cloning)
  ├── WorldManager
  │     ├── HeightmapGenerator (shared analytical/grid terrain source)
  │     ├── TerrainMesh (4x4 chunked vertex-colored terrain)
  │     ├── OceanSystem (animated PBR water + seabed)
  │     ├── RoadSystem (trail pebbles + landmark signposts)
  │     ├── RegionSystem (biome queries)
  │     └── VegetationSystem (distance-culled InstancedMesh trees, bushes, grass, rocks)
  ├── PhysicsWorld (Rapier3D Heightfield, static colliders, KinematicCharacterController)
  ├── PlayerController + AnimationManager (explorer movement & skeletal clips)
  ├── ThirdPersonCamera (spring-damped orbit & Rapier collision raycast)
  ├── WildlifeManager (Deer, Rabbit, Fox, Bird behaviors)
  ├── AudioSystem (procedural Web Audio)
  └── SaveSystem (IndexedDB)
```

## Critical Architectural Invariants

1. **Single Source of Truth for Terrain**: Both `TerrainMesh` (visual) and `PhysicsWorld` (Rapier `Heightfield`) read from the exact same `HeightmapGenerator.grid` column-major `Float32Array` (`heights[col * (segments + 1) + row]`). Never modify one without the other.
2. **React/WebGL Isolation**: React mounts an empty `<div ref={canvasMountRef} />` once. `GameEngine` owns the `requestAnimationFrame` (or `afterDraw` on software WebGL) loop and only pushes throttled `GameHudSnapshot` updates (~6 Hz) back to React.
3. **Configuration-Driven Tuning**: Speeds, gravity, camera distances, world dimensions, quality presets, and wildlife budgets live in `src/config/*`, never scattered inside gameplay classes.
4. **Zero Runtime Network Dependencies**: Every model, icon, font, and audio waveform is local/bundled. `OfflineManager` verifies all required assets in Cache Storage before marking the app offline-ready.
5. **Safe Update Lifecycle**: Versioned Cache Storage (`wild-island-offline-vX.Y.Z`) preserves user IndexedDB saves (`wild-island-save-db`) across updates and only deletes old caches after the new cache passes verification.

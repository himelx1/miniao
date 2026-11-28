# Wild Island — Module Reference

## Configuration (`src/config/`)
- **`world/worldConfig.ts`**: `WORLD_CONFIG` — Island radius, heightfield resolution, region centers, landmarks, and road polylines.
- **`player/playerConfig.ts`**: `PLAYER_CONFIG` — Walk/run speeds, jump force, gravity, rotation speed, capsule dimensions, spawn point.
- **`camera/cameraConfig.ts`**: `CAMERA_CONFIG` — FOV, follow distance, pitch limits, damping, terrain clearance.
- **`graphics/graphicsConfig.ts`**: `GRAPHICS_PRESETS`, `LIGHTING_CONFIG` — Low/Medium/High shadow & pixel ratio presets, sky/sun colors.
- **`performance/performanceConfig.ts`**: `PERFORMANCE_CONFIG` — Fixed timestep (`1/60`), LOD radii, grass/vegetation/wildlife budgets.

## Core (`src/core/`)
- **`types.ts`**: Shared TypeScript interfaces (`GameSettings`, `SaveDataV1`, `OfflineCacheProgress`, `GameHudSnapshot`).
- **`EventBus.ts`**: Generic typed event emitter for decoupled listeners.
- **`SceneManager.ts`**: Three.js renderer setup, software-WebGL detection (`detectSoftwareWebGL`), `RoomEnvironment`, sky dome, clouds, shadow-following key light.
- **`GameEngine.ts`**: Main game lifecycle, fixed-step physics loop, software-GL `afterDraw` pacing, region discovery, auto-save.

## Assets (`src/assets/`)
- **`AssetCatalog.ts`**: Central registry (`ASSET_CATALOG`) with paths, licenses, polycounts, animation clips, and offline requirements.
- **`AssetLoader.ts`**: `GLTFLoader` + `SkeletonUtils.clone` wrapper with caching and error propagation.

## Physics (`src/physics/`)
- **`PhysicsWorld.ts`**: Initializes `@dimforge/rapier3d-compat`, creates terrain heightfield, static obstacle cylinders, player capsule `KinematicCharacterController`, and camera collision raycasts.

## World (`src/world/`)
- **`terrain/HeightmapGenerator.ts`**: Deterministic seeded island elevation + road smoothing (`getHeightAt`, `getRoadFactorAt`, `getSlopeAngleDeg`).
- **`terrain/TerrainMesh.ts`**: 4x4 chunked `BufferGeometry` terrain with biome vertex colors + distant mountain ring.
- **`ocean/OceanSystem.ts`**: Stylized animated ocean surface (`onBeforeCompile` wave displacement) and seabed.
- **`roads/RoadSystem.ts`**: Road edge pebbles and landmark signposts (`signpost.glb`).
- **`regions/RegionSystem.ts`**: Maps `(x, z, elevation)` to `coastal`, `forest`, `highland`, or `mountain`.
- **`vegetation/VegetationSystem.ts`**: Chunked `InstancedMesh` placement for pines, oaks, palms, bushes, coastal rocks, cliff rocks, and grass tufts with distance-based visibility culling.
- **`WorldManager.ts`**: Orchestrates all world subsystems.

## Player, Camera, Animation & Controls
- **`player/PlayerState.ts`**: Pure movement state helpers (`idle`, `walk`, `run`, `jump`, `fall`, `land`).
- **`player/PlayerController.ts`**: Camera-relative third-person movement, coyote time, slope stability, audio footsteps, and animation sync.
- **`animation/AnimationManager.ts`**: `THREE.AnimationMixer` crossfade controller with explicit missing-clip warning logs.
- **`camera/ThirdPersonCamera.ts`**: Damped orbit follow camera with Rapier raycast & ground-clearance protection.
- **`controls/InputManager.ts`**: Combines `VirtualJoystick`, `TouchCameraArea`, jump trigger, and optional keyboard fallback.
- **`controls/VirtualJoystick.tsx`** & **`controls/TouchCameraArea.tsx`**: Multi-touch pointer-captured mobile controls.

## Wildlife (`src/wildlife/`)
- **`WildlifeBase.ts`**: Base entity class (`WildlifeEntity`) with terrain clamping and smooth yaw turning.
- **`deer/DeerBehavior.ts`**, **`rabbit/RabbitBehavior.ts`**, **`fox/FoxBehavior.ts`**, **`birds/BirdBehavior.ts`**: Species behaviors.
- **`WildlifeManager.ts`**: Spawns and distance-culls all 4 species.

## Audio, Storage, Offline & UI
- **`audio/AudioSystem.ts`**: Procedural Web Audio ocean surf, birdsong, footsteps, jump, land, and discovery chimes.
- **`storage/SaveSystem.ts`**: IndexedDB save/settings persistence with schema validation (`validateAndSanitizeSave`).
- **`offline/sw.ts`**, **`offline/OfflineManager.ts`**, **`offline/usePWAInstall.ts`**: Service Worker, cache verification with real progress, and PWA install prompt.
- **`ui/GameApp.tsx`**, **`ui/GameHUD.tsx`**, **`ui/SettingsModal.tsx`**, **`ui/OfflineSetupOverlay.tsx`**: Landscape mobile UI.

# Wild Island — Game Systems

## 1. Player Movement & Physics
- Movement runs on a fixed `1/60s` accumulator in `GameEngine.tick()`.
- Joystick input `(moveX, moveY)` is projected onto the camera's horizontal forward/right axes so "up" on the joystick always moves away from the camera.
- Pushing the joystick past `PLAYER_CONFIG.runInputThreshold` (`0.68`) smoothly transitions from `walk` (`4.5 m/s`) to `run` (`8.6 m/s`).
- `PhysicsWorld` uses Rapier's `KinematicCharacterController` with `autostep`, `snapToGround`, and `maxSlopeClimbAngle = 52°`, preventing the explorer from walking through terrain, boulders, or tree trunks.
- Player visual mesh is offset by `-(capsuleHalfHeight + capsuleRadius)` (`-0.86m`) so the explorer's boots sit flush on the terrain.

## 2. Animation System
- `explorer.glb` contains an 8-bone skeleton (`Root`, `Hips`, `Spine`, `Head`, `ArmL`, `ArmR`, `LegL`, `LegR`) and 6 embedded clips: `Idle`, `Walk`, `Run`, `Jump`, `Fall`, `Land`.
- `AnimationManager` crossfades between clips (`0.06s–0.22s`) and logs an explicit warning if any requested clip is missing.

## 3. Third-Person Camera
- Orbits around `(player.x, player.y + 0.975, player.z)` using `yawRad` and clamped `pitchRad` (`-8°` to `+56°`).
- Right-side touch drags adjust target yaw and pitch smoothly via exponential damping.
- `PhysicsWorld.castCameraRay` checks for terrain/rock obstructions between the player and desired camera position and pulls the camera inward if obstructed, while enforcing `CAMERA_CONFIG.terrainClearance` above ground and sea level.

## 4. Open-World Environment & Optimization
- **Terrain**: `HeightmapGenerator` blends radial island falloff, southern cove indentation, Whispering Woods clearing, Breeze Meadows hills, Eagle Ridge mountain peaks, and smoothed road corridors.
- **Vegetation**: `VegetationSystem` buckets props into spatial chunks (`4x4` for trees/rocks/bushes, `6x6` for grass tufts) and toggles chunk visibility based on distance from the player and selected graphics quality (`low`, `medium`, `high`).

## 5. Wildlife System
- Animals activate only within `PERFORMANCE_CONFIG.wildlifeActivationRadius` (`95m`) of the player.
- **Deer**: Roam, graze, and flee when player comes within `10.5m`.
- **Rabbits**: Idle, hop around meadows, and run away within `9m`.
- **Foxes**: Patrol forest edges, pause, and trot away if approached closely.
- **Birds**: Soar in gentle circular paths above terrain and periodically land/perch before taking off again.

## 6. Offline-First & Persistence
- `OfflineManager.verifyAndPrepareOffline()` verifies every required app shell route and every `.glb` asset in `ASSET_CATALOG` inside `Cache Storage`, reporting live progress (`cachedFiles / totalFiles`).
- Only when 100% of required files pass `cache.match()` verification is `isOfflineReady` marked `true`.
- `SaveSystem` stores player transform, camera angles, discovered regions, and user settings inside IndexedDB (`wild-island-save-db`).

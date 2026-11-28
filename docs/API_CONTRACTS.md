# Wild Island — Module API Contracts

## `HeightmapGenerator` (`src/world/terrain/HeightmapGenerator.ts`)
- `grid: TerrainGridData` — Column-major `Float32Array` (`heights[col * (segments + 1) + row]`) matching Rapier's `Heightfield`.
- `getHeightAt(x: number, z: number): number` — Bilinearly interpolated world Y elevation at `(x, z)`.
- `getRoadFactorAt(x: number, z: number): number` — Returns `0..1` road proximity blend.
- `getSlopeAngleDeg(x: number, z: number): number` — Terrain steepness in degrees.

## `AssetCatalog` & `AssetLoader` (`src/assets/`)
- `getAssetEntry(id: string): AssetCatalogEntry` — Throws if ID is unregistered.
- `getRequiredOfflineAssetPaths(): string[]` — Authoritative list of asset URLs required for offline readiness.
- `AssetLoader.instantiate(id: string, cloneSkeleton?: boolean): Promise<LoadedAsset>` — Returns cloned `THREE.Group` + `AnimationClip[]`.

## `PhysicsWorld` (`src/physics/PhysicsWorld.ts`)
- `initialize(terrainGrid, obstacles, spawnPosition): Promise<void>`
- `moveCharacter(desiredDelta: { x, y, z }): { position, grounded }`
- `teleportCharacter(pos: { x, y, z }): void`
- `castCameraRay(origin, dir, maxDistance): number | null`

## `SaveSystem` (`src/storage/SaveSystem.ts`)
- `loadSave(): Promise<SaveDataV1 | null>` — Returns `null` if missing or corrupted.
- `saveGame(data: SaveDataV1): Promise<boolean>` — Validates schema before writing to IndexedDB.
- `loadSettings(): Promise<GameSettings>` / `saveSettings(settings: GameSettings): Promise<void>`
- `clearSave(): Promise<void>`

## `OfflineManager` (`src/offline/OfflineManager.ts`)
- `registerServiceWorker(onUpdateAvailable: () => void): void`
- `verifyAndPrepareOffline(onProgress: (p: OfflineCacheProgress) => void): Promise<OfflineCacheProgress>` — Downloads missing assets, verifies every required URL in `Cache Storage`, and cleans old versioned caches only after verification passes.

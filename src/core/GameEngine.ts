import * as THREE from 'three';
import { ASSET_CATALOG } from '../assets/AssetCatalog';
import { AssetLoader } from '../assets/AssetLoader';
import { AudioSystem } from '../audio/AudioSystem';
import { ThirdPersonCamera } from '../camera/ThirdPersonCamera';
import { PERFORMANCE_CONFIG } from '../config/performance/performanceConfig';
import { PLAYER_CONFIG } from '../config/player/playerConfig';
import { WORLD_CONFIG, type RegionId } from '../config/world/worldConfig';
import { InputManager } from '../controls/InputManager';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { PlayerController } from '../player/PlayerController';
import { createDefaultSaveData, SaveSystem } from '../storage/SaveSystem';
import { WildlifeManager } from '../wildlife/WildlifeManager';
import { WorldManager } from '../world/WorldManager';
import { SceneManager } from './SceneManager';
import type { GameHudSnapshot, GameSettings, SaveDataV1 } from './types';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: GameHudSnapshot) => void;
  onRegionDiscovered: (regionName: string) => void;
  onLoadProgress?: (loaded: number, total: number, label: string) => void;
  onContextLost?: () => void;
}

export class GameEngine {
  readonly input = new InputManager();
  readonly audio = new AudioSystem();
  readonly saveSystem = new SaveSystem();

  private readonly sceneManager: SceneManager;
  private readonly assetLoader = new AssetLoader();
  private readonly world = new WorldManager();
  private readonly physics = new PhysicsWorld();
  private readonly player: PlayerController;
  private readonly cameraController: ThirdPersonCamera;
  private readonly wildlife: WildlifeManager;

  private readonly discoveredRegions = new Set<RegionId>(['coastal']);
  private currentRegionId: RegionId = 'coastal';
  private settings: GameSettings;

  private rafId = 0;
  private timeoutId = 0;
  private running = false;
  private paused = false;
  private disposed = false;

  private lastTime = 0;
  private elapsedTime = 0;
  private accumulator = 0;
  private hudTimer = 0;
  private autoSaveTimer = 0;
  private fpsSamples = 0;
  private fpsAccum = 0;
  private fpsEstimate = 60;

  constructor(
    private readonly container: HTMLElement,
    initialSettings: GameSettings,
    private readonly callbacks: EngineCallbacks
  ) {
    this.settings = { ...initialSettings };
    this.sceneManager = new SceneManager(container, callbacks.onContextLost);
    this.cameraController = new ThirdPersonCamera(
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight)
    );
    this.player = new PlayerController(this.physics, this.audio);
    this.wildlife = new WildlifeManager(this.world.heightmap);
  }

  async initialize(existingSave: SaveDataV1 | null): Promise<void> {
    // 1. Preload all GLB models from local cache/assets
    const glbIds = ASSET_CATALOG.filter((a) => a.format === 'GLB').map((a) => a.id);
    await this.assetLoader.preloadAll(glbIds, (loaded, total, id) => {
      this.callbacks.onLoadProgress?.(loaded, total, id);
    });

    // 2. Build island world & populate vegetation/landmarks
    await this.world.initialize(this.assetLoader, this.settings.graphicsQuality);
    this.sceneManager.scene.add(this.world.group);

    // 3. Determine player spawn or restored save position
    const footOffset = PLAYER_CONFIG.capsuleHalfHeight + PLAYER_CONFIG.capsuleRadius;
    let spawnPos = { ...PLAYER_CONFIG.spawnPosition };
    let spawnYaw = PLAYER_CONFIG.spawnYawRad;

    if (existingSave) {
      spawnPos = { ...existingSave.player.position };
      spawnYaw = existingSave.player.rotationY;
      this.cameraController.setAngles(
        existingSave.player.cameraYaw,
        existingSave.player.cameraPitch
      );
      for (const r of existingSave.discoveredRegions) {
        this.discoveredRegions.add(r);
      }
    } else {
      const groundH = this.world.getHeightAt(spawnPos.x, spawnPos.z);
      spawnPos.y = groundH + footOffset + 0.15;
    }

    // 4. Initialize Rapier physics with exact heightfield & obstacle colliders
    await this.physics.initialize(
      this.world.heightmap.grid,
      this.world.getAllObstacleColliders(),
      spawnPos
    );

    // 5. Initialize player & wildlife
    await this.player.initialize(this.assetLoader, spawnPos, spawnYaw);
    this.sceneManager.scene.add(this.player.group);

    await this.wildlife.populate(this.assetLoader);
    this.sceneManager.scene.add(this.wildlife.group);

    // 6. Apply initial settings & pre-warm shaders on GPU devices
    this.applySettings(this.settings);
    const pPos = this.player.getPosition();
    this.cameraController.update(0.1, pPos, this.physics, (x, z) => this.world.getHeightAt(x, z));

    if (!this.sceneManager.isSoftwareGl) {
      this.sceneManager.renderer.compile(this.sceneManager.scene, this.cameraController.camera);
    }

    const region = this.world.getRegionAt(pPos.x, pPos.z);
    this.currentRegionId = region.id;
    this.discoveredRegions.add(region.id);

    this.input.attachKeyboard();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('pagehide', this.handlePageHide);

    this.emitHudSnapshot();
  }

  start(): void {
    if (this.running || this.disposed) return;
    this.running = true;
    this.paused = false;
    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  pause(): void {
    this.paused = true;
    this.input.resetAll();
    void this.saveNow();
  }

  resume(): void {
    if (!this.running) return;
    this.paused = false;
    this.lastTime = performance.now();
  }

  applySettings(next: GameSettings): void {
    this.settings = { ...next };
    this.cameraController.setSensitivity(next.cameraSensitivity);
    this.sceneManager.applyQuality(next.graphicsQuality);
    this.world.applyQuality(next.graphicsQuality);
    this.audio.setVolume(next.audioVolume);
  }

  async saveNow(): Promise<boolean> {
    const pos = this.player.getPosition();
    const saveData = createDefaultSaveData(this.settings);
    saveData.appVersion = WORLD_CONFIG.version;
    saveData.player = {
      position: { x: pos.x, y: pos.y, z: pos.z },
      rotationY: this.player.getRotationY(),
      cameraYaw: this.cameraController.getYawRad(),
      cameraPitch: this.cameraController.getPitchRad(),
    };
    saveData.discoveredRegions = Array.from(this.discoveredRegions);
    return this.saveSystem.saveGame(saveData);
  }

  resetToSpawn(): void {
    const footOffset = PLAYER_CONFIG.capsuleHalfHeight + PLAYER_CONFIG.capsuleRadius;
    const groundH = this.world.getHeightAt(
      PLAYER_CONFIG.spawnPosition.x,
      PLAYER_CONFIG.spawnPosition.z
    );
    this.player.teleport(
      {
        x: PLAYER_CONFIG.spawnPosition.x,
        y: groundH + footOffset + 0.25,
        z: PLAYER_CONFIG.spawnPosition.z,
      },
      PLAYER_CONFIG.spawnYawRad
    );
    void this.saveNow();
  }

  private readonly handleResize = (): void => {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.cameraController.setAspect(width / height);
    this.sceneManager.resize(width, height);
  };

  private readonly handlePageHide = (): void => {
    void this.saveNow();
  };

  private scheduleNextTick(): void {
    if (!this.running || this.disposed) return;
    if (this.sceneManager.isSoftwareGl) {
      this.afterDraw(() => {
        if (this.running && !this.disposed) this.tick();
      });
    } else {
      this.rafId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.sceneManager.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.timeoutId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed || !this.running) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.timeoutId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.timeoutId = window.setTimeout(cb, 80);
      }
    };
    this.timeoutId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (!this.running || this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const dt = Math.min(PERFORMANCE_CONFIG.maxFrameDelta, rawDt);

    if (!this.paused) {
      this.elapsedTime += dt;
      const snap = this.input.consumeSnapshot();

      if (snap.cameraDeltaX !== 0 || snap.cameraDeltaY !== 0) {
        this.cameraController.rotateByDrag(snap.cameraDeltaX, snap.cameraDeltaY);
      }

      // Fixed-timestep physics & player simulation
      this.accumulator += dt;
      const fixedStep = PERFORMANCE_CONFIG.fixedTimeStep;
      let jumpForStep = snap.jumpPressed;
      while (this.accumulator >= fixedStep) {
        this.player.fixedUpdate(
          fixedStep,
          { moveX: snap.moveX, moveY: snap.moveY, jumpPressed: jumpForStep },
          this.cameraController.getYawRad(),
          (x, z) => this.world.getHeightAt(x, z)
        );
        jumpForStep = false;
        this.accumulator -= fixedStep;
      }

      const pPos = this.player.getPosition();
      this.cameraController.update(
        dt,
        pPos,
        this.physics,
        (x, z) => this.world.getHeightAt(x, z)
      );

      this.world.update(this.elapsedTime, pPos.x, pPos.z);
      this.wildlife.update(dt, pPos.x, pPos.z);
      this.sceneManager.updateLightingTarget(pPos.x, pPos.z, this.elapsedTime);
      this.audio.updateAmbient(dt, pPos.y);

      // Region tracking & discovery
      const region = this.world.getRegionAt(pPos.x, pPos.z);
      if (region.id !== this.currentRegionId) {
        this.currentRegionId = region.id;
        if (!this.discoveredRegions.has(region.id)) {
          this.discoveredRegions.add(region.id);
          this.audio.playDiscovery();
          this.callbacks.onRegionDiscovered(region.displayName);
        }
      }

      // Periodic auto-save every 12 seconds
      this.autoSaveTimer += dt;
      if (this.autoSaveTimer >= 12) {
        this.autoSaveTimer = 0;
        void this.saveNow();
      }

      // Throttled HUD snapshot
      this.fpsSamples += 1;
      this.fpsAccum += rawDt;
      this.hudTimer += dt;
      if (this.hudTimer >= 0.16) {
        this.fpsEstimate = Math.round(this.fpsSamples / Math.max(0.001, this.fpsAccum));
        this.fpsSamples = 0;
        this.fpsAccum = 0;
        this.hudTimer = 0;
        this.emitHudSnapshot();
      }
    }

    this.sceneManager.render(this.cameraController.camera);
    this.scheduleNextTick();
  }

  private emitHudSnapshot(): void {
    const region = this.world.regions.getRegionById(this.currentRegionId);
    const headingDeg =
      ((THREE.MathUtils.radToDeg(-this.cameraController.getYawRad()) % 360) + 360) % 360;
    this.callbacks.onHudUpdate({
      currentRegionId: region.id,
      currentRegionName: region.displayName,
      discoveredRegions: Array.from(this.discoveredRegions),
      playerState: this.player.getState(),
      headingDeg: Math.round(headingDeg),
      fpsEstimate: this.fpsEstimate,
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.running = false;
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.timeoutId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pagehide', this.handlePageHide);
    this.input.detachKeyboard();
    this.player.dispose();
    this.wildlife.dispose();
    this.world.dispose();
    this.physics.dispose();
    this.assetLoader.dispose();
    this.audio.dispose();
    this.sceneManager.dispose();
  }
}

import * as THREE from 'three';
import { AnimationManager } from '../animation/AnimationManager';
import type { LoadedAsset } from '../assets/AssetLoader';

export interface WildlifeContext {
  dt: number;
  playerX: number;
  playerZ: number;
  terrainHeightAt: (x: number, z: number) => number;
}

export interface WildlifeConfig {
  homeX: number;
  homeZ: number;
  roamRadius: number;
  walkSpeed: number;
  fleeSpeed: number;
  fleeRadius: number;
}

export abstract class WildlifeEntity {
  readonly group = new THREE.Group();
  protected readonly anim: AnimationManager;
  protected x: number;
  protected y: number;
  protected z: number;
  protected yaw: number;
  protected stateTimer = 0;
  protected targetX: number;
  protected targetZ: number;

  constructor(
    asset: LoadedAsset,
    protected readonly config: WildlifeConfig,
    initialYaw: number,
    initialY: number
  ) {
    this.group.add(asset.scene);
    this.anim = new AnimationManager(asset.scene, asset.animations, asset.id);
    this.x = config.homeX;
    this.y = initialY;
    this.z = config.homeZ;
    this.yaw = initialYaw;
    this.targetX = config.homeX;
    this.targetZ = config.homeZ;
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.yaw;
  }

  setActive(active: boolean): void {
    this.group.visible = active;
  }

  protected pickRandomTarget(terrainHeightAt: (x: number, z: number) => number): void {
    for (let attempt = 0; attempt < 6; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = (0.3 + Math.random() * 0.7) * this.config.roamRadius;
      const tx = this.config.homeX + Math.cos(ang) * dist;
      const tz = this.config.homeZ + Math.sin(ang) * dist;
      if (terrainHeightAt(tx, tz) > 1.2) {
        this.targetX = tx;
        this.targetZ = tz;
        return;
      }
    }
  }

  protected moveToward(tx: number, tz: number, speed: number, dt: number): boolean {
    const dx = tx - this.x;
    const dz = tz - this.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.6) return true;

    const nx = dx / dist;
    const nz = dz / dist;
    this.x += nx * speed * dt;
    this.z += nz * speed * dt;

    const targetYaw = Math.atan2(nx, nz);
    let diff = ((targetYaw - this.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * (1 - Math.exp(-7 * dt));
    return false;
  }

  protected syncTransform(): void {
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.yaw;
  }

  abstract update(ctx: WildlifeContext): void;

  dispose(): void {
    this.anim.dispose();
  }
}

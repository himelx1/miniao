import type { LoadedAsset } from '../../assets/AssetLoader';
import { WildlifeEntity, type WildlifeConfig, type WildlifeContext } from '../WildlifeBase';

type DeerState = 'idle' | 'walk' | 'graze' | 'flee';

export class DeerBehavior extends WildlifeEntity {
  private state: DeerState = 'graze';

  constructor(asset: LoadedAsset, config: WildlifeConfig, initialYaw: number, initialY: number) {
    super(asset, config, initialYaw, initialY);
    this.stateTimer = 2 + Math.random() * 3;
    this.anim.play('Graze', { fadeDuration: 0 });
  }

  update(ctx: WildlifeContext): void {
    const distToPlayer = Math.hypot(ctx.playerX - this.x, ctx.playerZ - this.z);

    if (distToPlayer < this.config.fleeRadius) {
      if (this.state !== 'flee') {
        this.state = 'flee';
        const awayX = this.x - ctx.playerX;
        const awayZ = this.z - ctx.playerZ;
        const len = Math.hypot(awayX, awayZ) || 1;
        this.targetX = this.x + (awayX / len) * 16;
        this.targetZ = this.z + (awayZ / len) * 16;
        this.stateTimer = 2.6;
        this.anim.play('Walk', { timeScale: 1.75 });
      }
    }

    this.stateTimer -= ctx.dt;

    if (this.state === 'flee') {
      const arrived = this.moveToward(this.targetX, this.targetZ, this.config.fleeSpeed, ctx.dt);
      const nextY = ctx.terrainHeightAt(this.x, this.z);
      if (nextY < 0.8) {
        this.stateTimer = 0;
      }
      if (arrived || this.stateTimer <= 0) {
        this.state = 'idle';
        this.stateTimer = 1.8 + Math.random() * 2;
        this.anim.play('Idle');
      }
    } else if (this.state === 'walk') {
      const arrived = this.moveToward(this.targetX, this.targetZ, this.config.walkSpeed, ctx.dt);
      if (arrived || this.stateTimer <= 0) {
        this.state = Math.random() < 0.65 ? 'graze' : 'idle';
        this.stateTimer = 2.5 + Math.random() * 3.5;
        this.anim.play(this.state === 'graze' ? 'Graze' : 'Idle');
      }
    } else if (this.stateTimer <= 0) {
      if (Math.random() < 0.55) {
        this.state = 'walk';
        this.pickRandomTarget(ctx.terrainHeightAt);
        this.stateTimer = 4 + Math.random() * 4;
        this.anim.play('Walk', { timeScale: 1.0 });
      } else {
        this.state = this.state === 'graze' ? 'idle' : 'graze';
        this.stateTimer = 2.5 + Math.random() * 3.0;
        this.anim.play(this.state === 'graze' ? 'Graze' : 'Idle');
      }
    }

    this.y = ctx.terrainHeightAt(this.x, this.z);
    this.anim.update(ctx.dt);
    this.syncTransform();
  }
}

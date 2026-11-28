import type { LoadedAsset } from '../../assets/AssetLoader';
import { WildlifeEntity, type WildlifeConfig, type WildlifeContext } from '../WildlifeBase';

type FoxState = 'idle' | 'walk' | 'trot';

export class FoxBehavior extends WildlifeEntity {
  private state: FoxState = 'walk';

  constructor(asset: LoadedAsset, config: WildlifeConfig, initialYaw: number, initialY: number) {
    super(asset, config, initialYaw, initialY);
    this.stateTimer = 2 + Math.random() * 2.5;
    this.anim.play('Walk', { fadeDuration: 0 });
  }

  update(ctx: WildlifeContext): void {
    const distToPlayer = Math.hypot(ctx.playerX - this.x, ctx.playerZ - this.z);
    if (distToPlayer < this.config.fleeRadius && this.state !== 'trot') {
      this.state = 'trot';
      const awayX = this.x - ctx.playerX;
      const awayZ = this.z - ctx.playerZ;
      const len = Math.hypot(awayX, awayZ) || 1;
      this.targetX = this.x + (awayX / len) * 12;
      this.targetZ = this.z + (awayZ / len) * 12;
      this.stateTimer = 2.4;
      this.anim.play('Trot');
    }

    this.stateTimer -= ctx.dt;

    if (this.state === 'walk' || this.state === 'trot') {
      const speed = this.state === 'trot' ? this.config.fleeSpeed : this.config.walkSpeed;
      const arrived = this.moveToward(this.targetX, this.targetZ, speed, ctx.dt);
      if (arrived || this.stateTimer <= 0) {
        if (Math.random() < 0.4) {
          this.state = 'idle';
          this.stateTimer = 1.6 + Math.random() * 2.2;
          this.anim.play('Idle');
        } else {
          this.state = 'walk';
          this.pickRandomTarget(ctx.terrainHeightAt);
          this.stateTimer = 3.0 + Math.random() * 3.5;
          this.anim.play('Walk');
        }
      }
    } else if (this.stateTimer <= 0) {
      this.state = 'walk';
      this.pickRandomTarget(ctx.terrainHeightAt);
      this.stateTimer = 3.2 + Math.random() * 3.5;
      this.anim.play('Walk');
    }

    this.y = ctx.terrainHeightAt(this.x, this.z);
    this.anim.update(ctx.dt);
    this.syncTransform();
  }
}

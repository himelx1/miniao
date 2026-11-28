import type { LoadedAsset } from '../../assets/AssetLoader';
import { WildlifeEntity, type WildlifeConfig, type WildlifeContext } from '../WildlifeBase';

type RabbitState = 'idle' | 'hop' | 'flee';

export class RabbitBehavior extends WildlifeEntity {
  private state: RabbitState = 'idle';

  constructor(asset: LoadedAsset, config: WildlifeConfig, initialYaw: number, initialY: number) {
    super(asset, config, initialYaw, initialY);
    this.stateTimer = 1 + Math.random() * 2.5;
    this.anim.play('Idle', { fadeDuration: 0 });
  }

  update(ctx: WildlifeContext): void {
    const distToPlayer = Math.hypot(ctx.playerX - this.x, ctx.playerZ - this.z);

    if (distToPlayer < this.config.fleeRadius && this.state !== 'flee') {
      this.state = 'flee';
      const awayX = this.x - ctx.playerX;
      const awayZ = this.z - ctx.playerZ;
      const len = Math.hypot(awayX, awayZ) || 1;
      this.targetX = this.x + (awayX / len) * 14;
      this.targetZ = this.z + (awayZ / len) * 14;
      this.stateTimer = 2.2;
      this.anim.play('Run', { timeScale: 1.25 });
    }

    this.stateTimer -= ctx.dt;

    if (this.state === 'flee') {
      const arrived = this.moveToward(this.targetX, this.targetZ, this.config.fleeSpeed, ctx.dt);
      if (ctx.terrainHeightAt(this.x, this.z) < 0.7 || arrived || this.stateTimer <= 0) {
        this.state = 'idle';
        this.stateTimer = 1.4 + Math.random() * 2.0;
        this.anim.play('Idle');
      }
    } else if (this.state === 'hop') {
      const arrived = this.moveToward(this.targetX, this.targetZ, this.config.walkSpeed, ctx.dt);
      if (arrived || this.stateTimer <= 0) {
        this.state = 'idle';
        this.stateTimer = 1.5 + Math.random() * 2.8;
        this.anim.play('Idle');
      }
    } else if (this.stateTimer <= 0) {
      this.state = 'hop';
      this.pickRandomTarget(ctx.terrainHeightAt);
      this.stateTimer = 2.0 + Math.random() * 2.5;
      this.anim.play('Hop', { timeScale: 1.0 });
    }

    this.y = ctx.terrainHeightAt(this.x, this.z);
    this.anim.update(ctx.dt);
    this.syncTransform();
  }
}

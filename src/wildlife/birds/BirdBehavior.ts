import type { LoadedAsset } from '../../assets/AssetLoader';
import { WildlifeEntity, type WildlifeConfig, type WildlifeContext } from '../WildlifeBase';

type BirdState = 'perch' | 'fly' | 'land';

export class BirdBehavior extends WildlifeEntity {
  private state: BirdState = 'fly';
  private orbitAngle = Math.random() * Math.PI * 2;
  private flightAltitude = 7 + Math.random() * 6;
  private readonly orbitSpeed = 0.45 + Math.random() * 0.25;

  constructor(asset: LoadedAsset, config: WildlifeConfig, initialYaw: number, initialY: number) {
    super(asset, config, initialYaw, initialY);
    this.stateTimer = 5 + Math.random() * 6;
    this.anim.play('Fly', { fadeDuration: 0 });
  }

  update(ctx: WildlifeContext): void {
    const distToPlayer = Math.hypot(ctx.playerX - this.x, ctx.playerZ - this.z);

    // Startle perched bird into flight if player walks close
    if (this.state === 'perch' && distToPlayer < this.config.fleeRadius) {
      this.state = 'fly';
      this.stateTimer = 6 + Math.random() * 5;
      this.anim.play('Fly');
    }

    this.stateTimer -= ctx.dt;

    if (this.state === 'fly') {
      this.orbitAngle += this.orbitSpeed * ctx.dt;
      const tx = this.config.homeX + Math.cos(this.orbitAngle) * this.config.roamRadius;
      const tz = this.config.homeZ + Math.sin(this.orbitAngle) * this.config.roamRadius;
      this.moveToward(tx, tz, this.config.walkSpeed, ctx.dt);

      const groundY = Math.max(0, ctx.terrainHeightAt(this.x, this.z));
      const targetAlt = groundY + this.flightAltitude + Math.sin(this.orbitAngle * 2) * 1.2;
      this.y += (targetAlt - this.y) * (1 - Math.exp(-3 * ctx.dt));

      if (this.stateTimer <= 0 && groundY > 1.2) {
        this.state = 'land';
        this.stateTimer = 1.1;
        this.anim.play('Land');
      }
    } else if (this.state === 'land') {
      const groundY = Math.max(0.5, ctx.terrainHeightAt(this.x, this.z));
      this.y += (groundY - this.y) * (1 - Math.exp(-4.5 * ctx.dt));
      if (this.stateTimer <= 0 || Math.abs(this.y - groundY) < 0.08) {
        this.y = groundY;
        this.state = 'perch';
        this.stateTimer = 3.0 + Math.random() * 4.0;
        this.anim.play('Perch');
      }
    } else {
      // Perched
      this.y = ctx.terrainHeightAt(this.x, this.z);
      if (this.stateTimer <= 0) {
        this.state = 'fly';
        this.stateTimer = 7 + Math.random() * 6;
        this.anim.play('Fly');
      }
    }

    this.anim.update(ctx.dt);
    this.syncTransform();
  }
}

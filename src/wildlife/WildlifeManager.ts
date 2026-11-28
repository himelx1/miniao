import * as THREE from 'three';
import type { AssetLoader } from '../assets/AssetLoader';
import { PERFORMANCE_CONFIG } from '../config/performance/performanceConfig';
import type { HeightmapGenerator } from '../world/terrain/HeightmapGenerator';
import { BirdBehavior } from './birds/BirdBehavior';
import { DeerBehavior } from './deer/DeerBehavior';
import { FoxBehavior } from './fox/FoxBehavior';
import { RabbitBehavior } from './rabbit/RabbitBehavior';
import type { WildlifeEntity } from './WildlifeBase';

export class WildlifeManager {
  readonly group = new THREE.Group();
  private readonly entities: WildlifeEntity[] = [];

  constructor(private readonly heightmap: HeightmapGenerator) {
    this.group.name = 'WildlifeSystem';
  }

  async populate(assetLoader: AssetLoader): Promise<void> {
    const deerSpots = [
      { x: -46, z: 22 },
      { x: -64, z: 4 },
      { x: -34, z: -20 },
      { x: 34, z: 28 },
      { x: 58, z: 8 },
      { x: -24, z: 44 },
      { x: 18, z: -28 },
    ].slice(0, PERFORMANCE_CONFIG.wildlifeMaxCounts.deer);

    const rabbitSpots = [
      { x: 42, z: 34 },
      { x: 52, z: 22 },
      { x: 28, z: 42 },
      { x: -42, z: 32 },
      { x: -58, z: 20 },
      { x: -18, z: 68 },
      { x: 18, z: 74 },
      { x: 64, z: -6 },
      { x: -32, z: 10 },
      { x: 8, z: 48 },
    ].slice(0, PERFORMANCE_CONFIG.wildlifeMaxCounts.rabbit);

    const foxSpots = [
      { x: -52, z: -10 },
      { x: -22, z: -38 },
      { x: 44, z: -18 },
      { x: -72, z: 26 },
      { x: 24, z: -46 },
    ].slice(0, PERFORMANCE_CONFIG.wildlifeMaxCounts.fox);

    const birdSpots = [
      { x: -8, z: 102 },
      { x: 16, z: 96 },
      { x: -48, z: 16 },
      { x: 48, z: 18 },
      { x: 8, z: -56 },
      { x: -24, z: -66 },
      { x: 34, z: -52 },
      { x: -68, z: -12 },
      { x: 62, z: 48 },
      { x: 0, z: 32 },
    ].slice(0, PERFORMANCE_CONFIG.wildlifeMaxCounts.bird);

    for (const spot of deerSpots) {
      const asset = await assetLoader.instantiate('deer', true);
      const y = this.heightmap.getHeightAt(spot.x, spot.z);
      const deer = new DeerBehavior(
        asset,
        { homeX: spot.x, homeZ: spot.z, roamRadius: 16, walkSpeed: 1.9, fleeSpeed: 5.8, fleeRadius: 10.5 },
        Math.random() * Math.PI * 2,
        y
      );
      this.entities.push(deer);
      this.group.add(deer.group);
    }

    for (const spot of rabbitSpots) {
      const asset = await assetLoader.instantiate('rabbit', true);
      const y = this.heightmap.getHeightAt(spot.x, spot.z);
      const rabbit = new RabbitBehavior(
        asset,
        { homeX: spot.x, homeZ: spot.z, roamRadius: 12, walkSpeed: 2.3, fleeSpeed: 6.4, fleeRadius: 9.0 },
        Math.random() * Math.PI * 2,
        y
      );
      this.entities.push(rabbit);
      this.group.add(rabbit.group);
    }

    for (const spot of foxSpots) {
      const asset = await assetLoader.instantiate('fox', true);
      const y = this.heightmap.getHeightAt(spot.x, spot.z);
      const fox = new FoxBehavior(
        asset,
        { homeX: spot.x, homeZ: spot.z, roamRadius: 18, walkSpeed: 2.4, fleeSpeed: 5.5, fleeRadius: 8.0 },
        Math.random() * Math.PI * 2,
        y
      );
      this.entities.push(fox);
      this.group.add(fox.group);
    }

    for (const spot of birdSpots) {
      const asset = await assetLoader.instantiate('bird', true);
      const y = this.heightmap.getHeightAt(spot.x, spot.z) + 8;
      const bird = new BirdBehavior(
        asset,
        { homeX: spot.x, homeZ: spot.z, roamRadius: 20, walkSpeed: 5.8, fleeSpeed: 7.2, fleeRadius: 8.5 },
        Math.random() * Math.PI * 2,
        y
      );
      this.entities.push(bird);
      this.group.add(bird.group);
    }
  }

  update(dt: number, playerX: number, playerZ: number): void {
    const activeDist = PERFORMANCE_CONFIG.wildlifeActivationRadius;
    const terrainHeightAt = (x: number, z: number) => this.heightmap.getHeightAt(x, z);

    for (const entity of this.entities) {
      const dx = entity.group.position.x - playerX;
      const dz = entity.group.position.z - playerZ;
      const inRange = dx * dx + dz * dz <= activeDist * activeDist;
      entity.setActive(inRange);
      if (inRange) {
        entity.update({ dt, playerX, playerZ, terrainHeightAt });
      }
    }
  }

  dispose(): void {
    for (const e of this.entities) {
      e.dispose();
    }
    this.entities.length = 0;
  }
}

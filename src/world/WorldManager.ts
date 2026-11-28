import * as THREE from 'three';
import type { AssetLoader } from '../assets/AssetLoader';
import type { GraphicsQuality } from '../config/graphics/graphicsConfig';
import type { RegionDefinition } from '../config/world/worldConfig';
import { OceanSystem } from './ocean/OceanSystem';
import { RegionSystem } from './regions/RegionSystem';
import { RoadSystem } from './roads/RoadSystem';
import { HeightmapGenerator } from './terrain/HeightmapGenerator';
import { TerrainMesh } from './terrain/TerrainMesh';
import { VegetationSystem, type StaticObstacleCollider } from './vegetation/VegetationSystem';

export class WorldManager {
  readonly group = new THREE.Group();
  readonly heightmap: HeightmapGenerator;
  readonly regions: RegionSystem;
  readonly terrain: TerrainMesh;
  readonly ocean: OceanSystem;
  readonly roads: RoadSystem;
  readonly vegetation: VegetationSystem;

  constructor() {
    this.group.name = 'WildIslandWorld';
    this.heightmap = new HeightmapGenerator();
    this.regions = new RegionSystem();
    this.terrain = new TerrainMesh(this.heightmap);
    this.ocean = new OceanSystem();
    this.roads = new RoadSystem(this.heightmap);
    this.vegetation = new VegetationSystem(this.heightmap, this.regions);

    this.group.add(this.terrain.group);
    this.group.add(this.ocean.group);
    this.group.add(this.roads.group);
    this.group.add(this.vegetation.group);
  }

  async initialize(assetLoader: AssetLoader, quality: GraphicsQuality): Promise<void> {
    await Promise.all([
      this.roads.populateLandmarks(assetLoader),
      this.vegetation.populate(assetLoader, quality),
    ]);
  }

  getHeightAt(x: number, z: number): number {
    return this.heightmap.getHeightAt(x, z);
  }

  getRegionAt(x: number, z: number): RegionDefinition {
    const y = this.heightmap.getHeightAt(x, z);
    return this.regions.getRegionAt(x, z, y);
  }

  getAllObstacleColliders(): StaticObstacleCollider[] {
    const signpostColliders: StaticObstacleCollider[] = this.roads.signposts.map((sp) => ({
      x: sp.x,
      y: sp.y + 1.0,
      z: sp.z,
      radius: 0.35,
      halfHeight: 1.1,
    }));
    return [...this.vegetation.obstacles, ...signpostColliders];
  }

  applyQuality(quality: GraphicsQuality): void {
    this.vegetation.applyQuality(quality);
  }

  update(elapsedTime: number, playerX: number, playerZ: number): void {
    this.ocean.update(elapsedTime);
    this.vegetation.updateVisibility(playerX, playerZ);
  }

  dispose(): void {
    this.terrain.dispose();
    this.ocean.dispose();
    this.roads.dispose();
    this.vegetation.dispose();
  }
}

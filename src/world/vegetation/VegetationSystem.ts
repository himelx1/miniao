import * as THREE from 'three';
import type { AssetLoader } from '../../assets/AssetLoader';
import { GRAPHICS_PRESETS, type GraphicsQuality } from '../../config/graphics/graphicsConfig';
import { PERFORMANCE_CONFIG } from '../../config/performance/performanceConfig';
import { WORLD_CONFIG } from '../../config/world/worldConfig';
import type { HeightmapGenerator } from '../terrain/HeightmapGenerator';
import type { RegionSystem } from '../regions/RegionSystem';

export interface StaticObstacleCollider {
  x: number;
  y: number;
  z: number;
  radius: number;
  halfHeight: number;
}

interface PropChunkGroup {
  centerX: number;
  centerZ: number;
  maxDrawDistance: number;
  meshes: THREE.InstancedMesh[];
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface PlacementItem {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  tint: THREE.Color;
}

export class VegetationSystem {
  readonly group = new THREE.Group();
  readonly obstacles: StaticObstacleCollider[] = [];
  private readonly chunkGroups: PropChunkGroup[] = [];
  private readonly grassChunks: PropChunkGroup[] = [];
  private quality: GraphicsQuality = 'medium';

  constructor(
    private readonly heightmap: HeightmapGenerator,
    private readonly regions: RegionSystem
  ) {
    this.group.name = 'VegetationSystem';
  }

  async populate(assetLoader: AssetLoader, quality: GraphicsQuality): Promise<void> {
    this.quality = quality;
    const rand = mulberry32(WORLD_CONFIG.seed + 901);

    const [pineGltf, oakGltf, palmGltf, bushGltf, coastalRockGltf, cliffRockGltf] = await Promise.all([
      assetLoader.loadRaw('pine_tree'),
      assetLoader.loadRaw('oak_tree'),
      assetLoader.loadRaw('palm_tree'),
      assetLoader.loadRaw('bush'),
      assetLoader.loadRaw('rock_coastal'),
      assetLoader.loadRaw('rock_cliff'),
    ]);

    const pineList: PlacementItem[] = [];
    const oakList: PlacementItem[] = [];
    const palmList: PlacementItem[] = [];
    const bushList: PlacementItem[] = [];
    const coastalRockList: PlacementItem[] = [];
    const cliffRockList: PlacementItem[] = [];
    const grassList: PlacementItem[] = [];

    const budgets = PERFORMANCE_CONFIG.vegetationBudgets;
    const maxRange = WORLD_CONFIG.islandRadius + 10;

    const sampleCandidate = () => {
      const x = (rand() * 2 - 1) * maxRange;
      const z = (rand() * 2 - 1) * maxRange;
      const y = this.heightmap.getHeightAt(x, z);
      const slope = this.heightmap.getSlopeAngleDeg(x, z);
      const road = this.heightmap.getRoadFactorAt(x, z);
      const region = this.regions.getRegionAt(x, z, y);
      return { x, y, z, slope, road, region };
    };

    const nearSpawnOrLandmark = (x: number, z: number): boolean => {
      if (Math.hypot(x, z - 114) < 8) return true;
      for (const lm of WORLD_CONFIG.landmarks) {
        if (Math.hypot(x - lm.x, z - lm.z) < 6) return true;
      }
      return false;
    };

    // 1. Pine trees (Forest + Mountain lower slopes)
    let attempts = 0;
    while (pineList.length < budgets.pineTrees && attempts < 5000) {
      attempts++;
      const c = sampleCandidate();
      if (c.y < 2.6 || c.y > 22 || c.slope > 32 || c.road > 0.18 || nearSpawnOrLandmark(c.x, c.z)) continue;
      if (c.region.id === 'forest' || (c.region.id === 'mountain' && c.y < 18) || rand() < 0.12) {
        const s = 0.85 + rand() * 0.45;
        pineList.push({
          x: c.x,
          y: c.y - 0.15,
          z: c.z,
          rotY: rand() * Math.PI * 2,
          scale: s,
          tint: new THREE.Color().setHSL(0.36 + (rand() - 0.5) * 0.04, 0.52, 0.42 + (rand() - 0.5) * 0.08),
        });
        this.obstacles.push({ x: c.x, y: c.y + 1.4, z: c.z, radius: 0.42 * s, halfHeight: 1.5 });
      }
    }

    // 2. Oak trees (Forest + Highland meadows)
    attempts = 0;
    while (oakList.length < budgets.oakTrees && attempts < 4500) {
      attempts++;
      const c = sampleCandidate();
      if (c.y < 2.5 || c.y > 16 || c.slope > 26 || c.road > 0.18 || nearSpawnOrLandmark(c.x, c.z)) continue;
      if (c.region.id === 'forest' || c.region.id === 'highland') {
        const s = 0.85 + rand() * 0.35;
        oakList.push({
          x: c.x,
          y: c.y - 0.15,
          z: c.z,
          rotY: rand() * Math.PI * 2,
          scale: s,
          tint: new THREE.Color().setHSL(0.30 + (rand() - 0.5) * 0.05, 0.58, 0.48 + (rand() - 0.5) * 0.08),
        });
        this.obstacles.push({ x: c.x, y: c.y + 1.4, z: c.z, radius: 0.48 * s, halfHeight: 1.5 });
      }
    }

    // 3. Palm trees (Sandy beaches & coastal rim)
    attempts = 0;
    while (palmList.length < budgets.palmTrees && attempts < 4500) {
      attempts++;
      const c = sampleCandidate();
      if (c.y < 0.55 || c.y > 3.2 || c.slope > 22 || c.road > 0.2 || nearSpawnOrLandmark(c.x, c.z)) continue;
      const s = 0.85 + rand() * 0.38;
      palmList.push({
        x: c.x,
        y: c.y - 0.12,
        z: c.z,
        rotY: rand() * Math.PI * 2,
        scale: s,
        tint: new THREE.Color(0xffffff),
      });
      this.obstacles.push({ x: c.x, y: c.y + 1.5, z: c.z, radius: 0.34 * s, halfHeight: 1.6 });
    }

    // 4. Bushes
    attempts = 0;
    while (bushList.length < budgets.bushes && attempts < 4000) {
      attempts++;
      const c = sampleCandidate();
      if (c.y < 1.8 || c.y > 17 || c.slope > 30 || c.road > 0.15 || nearSpawnOrLandmark(c.x, c.z)) continue;
      const s = 0.72 + rand() * 0.5;
      bushList.push({
        x: c.x,
        y: c.y - 0.08,
        z: c.z,
        rotY: rand() * Math.PI * 2,
        scale: s,
        tint: new THREE.Color().setHSL(0.32 + (rand() - 0.5) * 0.04, 0.55, 0.48 + (rand() - 0.5) * 0.08),
      });
    }

    // 5. Coastal boulders
    attempts = 0;
    while (coastalRockList.length < budgets.coastalRocks && attempts < 3500) {
      attempts++;
      const c = sampleCandidate();
      if (c.y < -0.3 || c.y > 3.6 || c.road > 0.15 || nearSpawnOrLandmark(c.x, c.z)) continue;
      const s = 0.85 + rand() * 1.1;
      coastalRockList.push({
        x: c.x,
        y: c.y - 0.18,
        z: c.z,
        rotY: rand() * Math.PI * 2,
        scale: s,
        tint: new THREE.Color(0xffffff),
      });
      this.obstacles.push({ x: c.x, y: c.y + 0.45 * s, z: c.z, radius: 0.95 * s, halfHeight: 0.5 * s });
    }

    // 6. Mountain cliff rocks
    attempts = 0;
    while (cliffRockList.length < budgets.cliffRocks && attempts < 4000) {
      attempts++;
      const c = sampleCandidate();
      if (c.y < 11.5 || c.road > 0.15 || nearSpawnOrLandmark(c.x, c.z)) continue;
      const s = 0.95 + rand() * 1.35;
      cliffRockList.push({
        x: c.x,
        y: c.y - 0.25,
        z: c.z,
        rotY: rand() * Math.PI * 2,
        scale: s,
        tint: new THREE.Color(0xffffff),
      });
      this.obstacles.push({ x: c.x, y: c.y + 0.7 * s, z: c.z, radius: 1.05 * s, halfHeight: 0.75 * s });
    }

    // 7. Grass tufts across forest & highland meadows
    attempts = 0;
    while (grassList.length < budgets.grassTufts && attempts < 14000) {
      attempts++;
      const c = sampleCandidate();
      if (c.y < 2.2 || c.y > 17.5 || c.slope > 28 || c.road > 0.12) continue;
      grassList.push({
        x: c.x,
        y: c.y - 0.03,
        z: c.z,
        rotY: rand() * Math.PI * 2,
        scale: 0.75 + rand() * 0.55,
        tint: new THREE.Color().setHSL(0.28 + (rand() - 0.5) * 0.06, 0.62, 0.46 + (rand() - 0.5) * 0.10),
      });
    }

    this.buildChunkedPropInstances(pineGltf.scene, pineList, 4, PERFORMANCE_CONFIG.farDetailRadius, true);
    this.buildChunkedPropInstances(oakGltf.scene, oakList, 4, PERFORMANCE_CONFIG.farDetailRadius, true);
    this.buildChunkedPropInstances(palmGltf.scene, palmList, 4, PERFORMANCE_CONFIG.farDetailRadius, true);
    this.buildChunkedPropInstances(bushGltf.scene, bushList, 4, PERFORMANCE_CONFIG.midDetailRadius, false);
    this.buildChunkedPropInstances(coastalRockGltf.scene, coastalRockList, 4, PERFORMANCE_CONFIG.farDetailRadius, true);
    this.buildChunkedPropInstances(cliffRockGltf.scene, cliffRockList, 4, PERFORMANCE_CONFIG.farDetailRadius, true);

    this.buildGrassChunks(grassList);
    this.applyQuality(this.quality);
  }

  private buildChunkedPropInstances(
    template: THREE.Group,
    items: PlacementItem[],
    gridDivs: number,
    maxDrawDistance: number,
    castShadow: boolean
  ): void {
    const meshes: THREE.Mesh[] = [];
    template.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshes.push(obj as THREE.Mesh);
      }
    });
    if (meshes.length === 0 || items.length === 0) return;

    const worldSize = WORLD_CONFIG.worldSize;
    const half = worldSize * 0.5;
    const chunkSpan = worldSize / gridDivs;

    const buckets = new Map<string, { cx: number; cz: number; list: PlacementItem[] }>();
    for (const item of items) {
      const ix = Math.max(0, Math.min(gridDivs - 1, Math.floor((item.x + half) / chunkSpan)));
      const iz = Math.max(0, Math.min(gridDivs - 1, Math.floor((item.z + half) / chunkSpan)));
      const key = `${ix}_${iz}`;
      let b = buckets.get(key);
      if (!b) {
        b = {
          cx: -half + (ix + 0.5) * chunkSpan,
          cz: -half + (iz + 0.5) * chunkSpan,
          list: [],
        };
        buckets.set(key, b);
      }
      b.list.push(item);
    }

    const dummy = new THREE.Object3D();

    for (const bucket of buckets.values()) {
      const instMeshes: THREE.InstancedMesh[] = [];
      for (const srcMesh of meshes) {
        const inst = new THREE.InstancedMesh(srcMesh.geometry, srcMesh.material, bucket.list.length);
        inst.castShadow = castShadow;
        inst.receiveShadow = true;
        bucket.list.forEach((item, idx) => {
          dummy.position.set(item.x, item.y, item.z);
          dummy.rotation.set(0, item.rotY, 0);
          dummy.scale.setScalar(item.scale);
          dummy.updateMatrix();
          inst.setMatrixAt(idx, dummy.matrix);
          inst.setColorAt(idx, item.tint);
        });
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.computeBoundingSphere();
        instMeshes.push(inst);
        this.group.add(inst);
      }
      this.chunkGroups.push({
        centerX: bucket.cx,
        centerZ: bucket.cz,
        maxDrawDistance,
        meshes: instMeshes,
      });
    }
  }

  private buildGrassChunks(items: PlacementItem[]): void {
    if (items.length === 0) return;
    // Crossed stylized tuft geometry (3 tilted blades)
    const bladeGeo = new THREE.ConeGeometry(0.11, 0.55, 3);
    bladeGeo.translate(0, 0.27, 0);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0.0,
    });

    const gridDivs = 6;
    const worldSize = WORLD_CONFIG.worldSize;
    const half = worldSize * 0.5;
    const chunkSpan = worldSize / gridDivs;

    const buckets = new Map<string, { cx: number; cz: number; list: PlacementItem[] }>();
    for (const item of items) {
      const ix = Math.max(0, Math.min(gridDivs - 1, Math.floor((item.x + half) / chunkSpan)));
      const iz = Math.max(0, Math.min(gridDivs - 1, Math.floor((item.z + half) / chunkSpan)));
      const key = `${ix}_${iz}`;
      let b = buckets.get(key);
      if (!b) {
        b = { cx: -half + (ix + 0.5) * chunkSpan, cz: -half + (iz + 0.5) * chunkSpan, list: [] };
        buckets.set(key, b);
      }
      b.list.push(item);
    }

    const dummy = new THREE.Object3D();
    for (const bucket of buckets.values()) {
      const inst = new THREE.InstancedMesh(bladeGeo, bladeMat, bucket.list.length);
      inst.castShadow = false;
      inst.receiveShadow = true;
      bucket.list.forEach((item, idx) => {
        dummy.position.set(item.x, item.y, item.z);
        dummy.rotation.set(0.08, item.rotY, 0.05);
        dummy.scale.set(item.scale, item.scale * 1.15, item.scale);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
        inst.setColorAt(idx, item.tint);
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      this.group.add(inst);
      this.grassChunks.push({
        centerX: bucket.cx,
        centerZ: bucket.cz,
        maxDrawDistance: PERFORMANCE_CONFIG.grassVisibleRadius,
        meshes: [inst],
      });
    }
  }

  applyQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    const preset = GRAPHICS_PRESETS[quality];
    for (const chunk of this.grassChunks) {
      for (const m of chunk.meshes) {
        m.count = Math.floor((m.instanceMatrix.count || 0) * preset.grassDensityScale);
      }
    }
  }

  updateVisibility(playerX: number, playerZ: number): void {
    const preset = GRAPHICS_PRESETS[this.quality];
    const distScale = preset.vegetationScale;

    for (const cg of this.chunkGroups) {
      const dist = Math.hypot(cg.centerX - playerX, cg.centerZ - playerZ);
      const visible = dist < cg.maxDrawDistance * distScale + 65;
      for (const m of cg.meshes) {
        m.visible = visible;
      }
    }

    const grassDist = PERFORMANCE_CONFIG.grassVisibleRadius * preset.grassDensityScale + 42;
    for (const gc of this.grassChunks) {
      const dist = Math.hypot(gc.centerX - playerX, gc.centerZ - playerZ);
      const visible = dist < grassDist;
      for (const m of gc.meshes) {
        m.visible = visible;
      }
    }
  }

  dispose(): void {
    for (const cg of [...this.chunkGroups, ...this.grassChunks]) {
      for (const m of cg.meshes) {
        m.geometry.dispose();
      }
    }
  }
}

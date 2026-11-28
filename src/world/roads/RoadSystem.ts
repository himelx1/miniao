import * as THREE from 'three';
import { WORLD_CONFIG } from '../../config/world/worldConfig';
import type { AssetLoader } from '../../assets/AssetLoader';
import type { HeightmapGenerator } from '../terrain/HeightmapGenerator';

export interface PlacedSignpost {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
}

export class RoadSystem {
  readonly group = new THREE.Group();
  readonly signposts: PlacedSignpost[] = [];

  constructor(private readonly heightmap: HeightmapGenerator) {
    this.group.name = 'RoadSystem';
  }

  async populateLandmarks(assetLoader: AssetLoader): Promise<void> {
    const stoneGeo = new THREE.DodecahedronGeometry(0.24, 0);
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0xa69d8f,
      roughness: 0.9,
      metalness: 0.02,
    });

    // Place small trail marker pebbles along roads at regular intervals
    const markerTransforms: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    for (const road of WORLD_CONFIG.roads) {
      for (let i = 0; i < road.points.length - 1; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        const dist = Math.hypot(b.x - a.x, b.z - a.z);
        const steps = Math.max(1, Math.floor(dist / 10));
        const nx = -(b.z - a.z) / (dist || 1);
        const nz = (b.x - a.x) / (dist || 1);
        for (let s = 0; s < steps; s++) {
          const t = (s + 0.5) / steps;
          const side = (i + s) % 2 === 0 ? 1 : -1;
          const px = a.x + (b.x - a.x) * t + nx * side * (road.width * 0.55);
          const pz = a.z + (b.z - a.z) * t + nz * side * (road.width * 0.55);
          const py = this.heightmap.getHeightAt(px, pz);
          if (py > 0.6) {
            dummy.position.set(px, py + 0.06, pz);
            dummy.rotation.set(0.2 * s, s * 1.3, 0);
            dummy.scale.set(1.2, 0.55, 0.9);
            dummy.updateMatrix();
            markerTransforms.push(dummy.matrix.clone());
          }
        }
      }
    }

    if (markerTransforms.length > 0) {
      const pebbles = new THREE.InstancedMesh(stoneGeo, stoneMat, markerTransforms.length);
      markerTransforms.forEach((m, idx) => pebbles.setMatrixAt(idx, m));
      pebbles.instanceMatrix.needsUpdate = true;
      pebbles.computeBoundingSphere();
      pebbles.receiveShadow = true;
      this.group.add(pebbles);
    }

    // Place handcrafted wooden signposts at landmarks
    for (const lm of WORLD_CONFIG.landmarks) {
      if (!lm.hasSignpost) continue;
      const loaded = await assetLoader.instantiate('signpost', false);
      const y = this.heightmap.getHeightAt(lm.x, lm.z);
      loaded.scene.position.set(lm.x, y - 0.05, lm.z);
      loaded.scene.rotation.y = lm.signRotationY;
      this.group.add(loaded.scene);
      this.signposts.push({
        id: lm.id,
        name: lm.name,
        x: lm.x,
        y,
        z: lm.z,
      });
    }
  }

  dispose(): void {
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
      }
    });
  }
}

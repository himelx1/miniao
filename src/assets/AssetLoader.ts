import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getAssetEntry } from './AssetCatalog';

export interface LoadedAsset {
  id: string;
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

export class AssetLoader {
  private readonly loader = new GLTFLoader();
  private readonly cache = new Map<string, GLTF>();
  private readonly pending = new Map<string, Promise<GLTF>>();

  async preloadAll(ids: string[], onProgress?: (loaded: number, total: number, id: string) => void): Promise<void> {
    let completed = 0;
    const total = ids.length;
    await Promise.all(
      ids.map(async (id) => {
        await this.loadRaw(id);
        completed += 1;
        onProgress?.(completed, total, id);
      })
    );
  }

  async loadRaw(id: string): Promise<GLTF> {
    const cached = this.cache.get(id);
    if (cached) return cached;

    const inflight = this.pending.get(id);
    if (inflight) return inflight;

    const entry = getAssetEntry(id);
    const promise = new Promise<GLTF>((resolve, reject) => {
      this.loader.load(
        entry.path,
        (gltf) => {
          gltf.scene.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              mesh.castShadow = true;
              mesh.receiveShadow = true;
            }
          });
          this.cache.set(id, gltf);
          this.pending.delete(id);
          resolve(gltf);
        },
        undefined,
        (err) => {
          this.pending.delete(id);
          reject(new Error(`Failed to load asset "${id}" from ${entry.path}: ${String(err)}`));
        }
      );
    });

    this.pending.set(id, promise);
    return promise;
  }

  async instantiate(id: string, cloneSkeleton = false): Promise<LoadedAsset> {
    const gltf = await this.loadRaw(id);
    const clonedScene = (cloneSkeleton ? SkeletonUtils.clone(gltf.scene) : gltf.scene.clone(true)) as THREE.Group;
    return {
      id,
      scene: clonedScene,
      animations: gltf.animations,
    };
  }

  dispose(): void {
    for (const gltf of this.cache.values()) {
      gltf.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material.dispose();
          }
        }
      });
    }
    this.cache.clear();
    this.pending.clear();
  }
}

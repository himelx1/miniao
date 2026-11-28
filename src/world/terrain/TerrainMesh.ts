import * as THREE from 'three';
import { WORLD_CONFIG } from '../../config/world/worldConfig';
import { HeightmapGenerator } from './HeightmapGenerator';

export interface TerrainChunk {
  mesh: THREE.Mesh;
  centerX: number;
  centerZ: number;
}

function createTerrainDetailTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  // Subtle organic speckle so cartoon terrain feels tactile up close without noisy harshness
  for (let i = 0; i < 900; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 29431.1234) % 1;
    const px = Math.abs(x) * size;
    const py = Math.abs(y) * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(px, py, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 24);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class TerrainMesh {
  readonly group = new THREE.Group();
  readonly chunks: TerrainChunk[] = [];
  private readonly material: THREE.MeshStandardMaterial;
  private readonly detailTexture: THREE.CanvasTexture;

  constructor(private readonly heightmap: HeightmapGenerator) {
    this.group.name = 'IslandTerrain';
    this.detailTexture = createTerrainDetailTexture();
    this.material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.detailTexture,
      roughness: 0.9,
      metalness: 0.02,
    });

    this.buildChunks();
    this.buildDistantMountainRing();
  }

  private buildChunks(): void {
    const { segments, worldSize, cellSize, heights, roadFactors } = this.heightmap.grid;
    const chunkCount = WORLD_CONFIG.chunkCountPerAxis;
    const segsPerChunk = segments / chunkCount;
    const half = worldSize * 0.5;

    const sandColor = new THREE.Color(0xf0d696);
    const shallowSand = new THREE.Color(0xdcc282);
    const grassCoastal = new THREE.Color(0x5eb857);
    const grassForest = new THREE.Color(0x3a9449);
    const grassHighland = new THREE.Color(0x69be52);
    const rockColor = new THREE.Color(0x7c8691);
    const peakSnowRock = new THREE.Color(0xd9e4ec);
    const roadColor = new THREE.Color(0xc29b6b);
    const tmpColor = new THREE.Color();

    for (let cx = 0; cx < chunkCount; cx++) {
      for (let cz = 0; cz < chunkCount; cz++) {
        const startCol = cx * segsPerChunk;
        const startRow = cz * segsPerChunk;
        const vertsPerSide = segsPerChunk + 1;
        const vertCount = vertsPerSide * vertsPerSide;

        const positions = new Float32Array(vertCount * 3);
        const colors = new Float32Array(vertCount * 3);
        const uvs = new Float32Array(vertCount * 2);
        const indices: number[] = [];

        for (let lc = 0; lc <= segsPerChunk; lc++) {
          const col = startCol + lc;
          const x = -half + col * cellSize;
          for (let lr = 0; lr <= segsPerChunk; lr++) {
            const row = startRow + lr;
            const z = -half + row * cellSize;
            const vIdx = lc * vertsPerSide + lr;
            const gridIdx = col * (segments + 1) + row;
            const y = heights[gridIdx];
            const road = roadFactors[gridIdx];
            const slopeDeg = this.heightmap.getSlopeAngleDeg(x, z);

            positions[vIdx * 3] = x;
            positions[vIdx * 3 + 1] = y;
            positions[vIdx * 3 + 2] = z;

            uvs[vIdx * 2] = col / segments;
            uvs[vIdx * 2 + 1] = row / segments;

            // Biome coloring
            if (y < 0.35) {
              tmpColor.copy(shallowSand);
            } else if (y < WORLD_CONFIG.beachMaxHeight) {
              const t = (y - 0.35) / (WORLD_CONFIG.beachMaxHeight - 0.35);
              tmpColor.copy(sandColor).lerp(grassCoastal, Math.max(0, t - 0.45) * 1.8);
            } else if (slopeDeg > 31 || y > 19.5) {
              tmpColor.copy(rockColor);
              if (y > 26.5 && slopeDeg < 34) {
                tmpColor.lerp(peakSnowRock, Math.min(1, (y - 26.5) / 6));
              }
            } else {
              // Blend forest vs highland lush greens
              const forestT = Math.max(0, Math.min(1, (-x + 20) / 80));
              tmpColor.copy(grassHighland).lerp(grassForest, forestT * 0.78);
              if (y > 14) {
                tmpColor.lerp(rockColor, Math.min(0.6, (y - 14) / 10));
              }
            }

            if (road > 0.05 && y > 0.6) {
              tmpColor.lerp(roadColor, Math.min(0.92, road * 0.95));
            }

            colors[vIdx * 3] = tmpColor.r;
            colors[vIdx * 3 + 1] = tmpColor.g;
            colors[vIdx * 3 + 2] = tmpColor.b;
          }
        }

        for (let lc = 0; lc < segsPerChunk; lc++) {
          for (let lr = 0; lr < segsPerChunk; lr++) {
            const a = lc * vertsPerSide + lr;
            const b = (lc + 1) * vertsPerSide + lr;
            const c = lc * vertsPerSide + (lr + 1);
            const d = (lc + 1) * vertsPerSide + (lr + 1);
            // Counter-clockwise winding facing +Y
            indices.push(a, c, b, b, c, d);
          }
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        geo.computeBoundingSphere();

        const mesh = new THREE.Mesh(geo, this.material);
        mesh.receiveShadow = true;
        mesh.castShadow = false;
        mesh.name = `TerrainChunk_${cx}_${cz}`;

        const centerX = -half + (startCol + segsPerChunk * 0.5) * cellSize;
        const centerZ = -half + (startRow + segsPerChunk * 0.5) * cellSize;
        this.chunks.push({ mesh, centerX, centerZ });
        this.group.add(mesh);
      }
    }
  }

  /**
   * Distant low-poly horizon islands / mountains far out across the sea
   * for atmospheric depth without costly terrain tessellation.
   */
  private buildDistantMountainRing(): void {
    const distantGeo = new THREE.ConeGeometry(42, 32, 6);
    const distantMat = new THREE.MeshStandardMaterial({
      color: 0x5c8599,
      roughness: 0.92,
      metalness: 0.02,
    });
    const placements = [
      { x: -320, z: -290, sx: 1.8, sy: 1.5 },
      { x: -120, z: -360, sx: 2.3, sy: 2.0 },
      { x: 140, z: -350, sx: 2.1, sy: 1.7 },
      { x: 330, z: -260, sx: 1.7, sy: 1.4 },
      { x: -360, z: 90, sx: 1.6, sy: 1.1 },
      { x: 370, z: 120, sx: 1.7, sy: 1.2 },
    ];
    const inst = new THREE.InstancedMesh(distantGeo, distantMat, placements.length);
    const dummy = new THREE.Object3D();
    placements.forEach((p, idx) => {
      dummy.position.set(p.x, 10 * p.sy, p.z);
      dummy.rotation.y = idx * 1.1;
      dummy.scale.set(p.sx, p.sy, p.sx);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    this.group.add(inst);
  }

  dispose(): void {
    for (const chunk of this.chunks) {
      chunk.mesh.geometry.dispose();
    }
    this.material.dispose();
    this.detailTexture.dispose();
  }
}

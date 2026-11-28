import { WORLD_CONFIG } from '../../config/world/worldConfig';

export interface TerrainGridData {
  segments: number;
  worldSize: number;
  cellSize: number;
  /** Column-major heights [col * (segments + 1) + row] matching Rapier Heightfield */
  heights: Float32Array;
  /** Road influence factor 0..1 stored in same [col * (segments + 1) + row] layout */
  roadFactors: Float32Array;
}

function hash2D(ix: number, iz: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function valueNoise2D(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fz = smoothstep(z - iz);

  const a = hash2D(ix, iz, seed);
  const b = hash2D(ix + 1, iz, seed);
  const c = hash2D(ix, iz + 1, seed);
  const d = hash2D(ix + 1, iz + 1, seed);

  const ab = a + (b - a) * fx;
  const cd = c + (d - c) * fx;
  return ab + (cd - ab) * fz;
}

function fbm2D(x: number, z: number, octaves: number, seed: number): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise2D(x * freq, z * freq, seed + i * 97);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return value / norm;
}

function distanceToSegmentSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq <= 0.0001) return wx * wx + wz * wz;
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  const cx = ax + t * vx;
  const cz = az + t * vz;
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz;
}

export function computeRoadInfluence(x: number, z: number): number {
  let maxInfluence = 0;
  for (const road of WORLD_CONFIG.roads) {
    const halfW = road.width * 0.5;
    const outerW = halfW + 2.4;
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const dSq = distanceToSegmentSq(x, z, a.x, a.z, b.x, b.z);
      if (dSq < outerW * outerW) {
        const d = Math.sqrt(dSq);
        const factor = 1 - smoothstep((d - halfW * 0.65) / (outerW - halfW * 0.65));
        if (factor > maxInfluence) maxInfluence = factor;
      }
    }
  }
  return maxInfluence;
}

function gaussianHill(x: number, z: number, cx: number, cz: number, radius: number, height: number): number {
  const dx = x - cx;
  const dz = z - cz;
  const r2 = radius * radius;
  return height * Math.exp(-(dx * dx + dz * dz) / (2 * r2));
}

export function sampleBaseIslandElevation(x: number, z: number): number {
  const seed = WORLD_CONFIG.seed;
  const angle = Math.atan2(z, x);
  const coastWarp =
    Math.sin(angle * 3 + 0.5) * 14 +
    Math.cos(angle * 5 - 1.1) * 8 +
    (fbm2D(x * 0.012 + 10, z * 0.012 + 10, 3, seed) - 0.5) * 26;

  // Southern cove indentation for Sunrise Cove sandy beach
  const coveIndent = Math.exp(-((x - 2) * (x - 2)) / 2400) * (z > 65 ? 18 : 0);
  const dist = Math.hypot(x * 0.96, z * 1.02);
  const effectiveRadius = WORLD_CONFIG.islandRadius + coastWarp - coveIndent;

  // Normalized radial falloff: > 0 inside island, < 0 into ocean floor
  const coastT = (effectiveRadius - dist) / 42;
  const islandMask = smoothstep(coastT);

  if (islandMask <= 0.001) {
    return -4.2;
  }

  // Rolling baseline hills + coastal gentle beach apron
  const broadNoise = fbm2D(x * 0.014 + 31, z * 0.014 + 17, 4, seed + 13);
  const detailNoise = fbm2D(x * 0.045 + 7, z * 0.045 + 53, 3, seed + 71);

  let h = -3.8 + islandMask * (5.2 + broadNoise * 7.8 + (detailNoise - 0.5) * 2.2);

  // Flatten coastal beach shelf gently around sea level..2m
  if (coastT > 0 && coastT < 0.36) {
    const beachBlend = smoothstep((coastT - 0.06) / 0.28);
    h = -3.8 + beachBlend * 5.2 + (detailNoise - 0.5) * 0.45;
  }

  // Whispering Woods (west): lush rolling forest floor with gentle clearing
  h += gaussianHill(x, z, -62, 12, 42, 4.2);
  // Subtle clearing depression at (-54, 18) so trees frame a cozy glade
  h -= gaussianHill(x, z, -54, 18, 15, 1.4);

  // Breeze Meadows (east): rolling green highland hills
  h += gaussianHill(x, z, 54, 16, 44, 7.6);
  h += gaussianHill(x, z, 72, -10, 26, 4.8);

  // Eagle Ridge (north): towering mountain massif + scenic overlook
  const ridgeNoise = 0.75 + 0.5 * fbm2D(x * 0.032 + 5, z * 0.032 + 9, 3, seed + 211);
  h += gaussianHill(x, z, 6, -95, 34, 24.5 * ridgeNoise);
  h += gaussianHill(x, z, -36, -82, 26, 17.0 * ridgeNoise);
  h += gaussianHill(x, z, 46, -74, 24, 15.5 * ridgeNoise);
  // Walkable scenic overlook shelf at (10, -62)
  h += gaussianHill(x, z, 10, -58, 22, 7.2);

  // Taper sharply below ocean at outer boundary
  const outerFade = smoothstep((effectiveRadius - dist + 8) / 26);
  return -4.2 + (h + 4.2) * outerFade;
}

export class HeightmapGenerator {
  readonly grid: TerrainGridData;

  constructor() {
    const segments = WORLD_CONFIG.heightfieldSegments;
    const worldSize = WORLD_CONFIG.worldSize;
    const cellSize = worldSize / segments;
    const count = (segments + 1) * (segments + 1);
    const heights = new Float32Array(count);
    const roadFactors = new Float32Array(count);
    const half = worldSize * 0.5;

    // First pass: base elevation + road factor
    for (let col = 0; col <= segments; col++) {
      const x = -half + col * cellSize;
      for (let row = 0; row <= segments; row++) {
        const z = -half + row * cellSize;
        const idx = col * (segments + 1) + row;
        heights[idx] = sampleBaseIslandElevation(x, z);
        roadFactors[idx] = computeRoadInfluence(x, z);
      }
    }

    // Second pass: gently smooth terrain along roads so paths are comfortable to walk & never cliff-sheared
    const smoothed = new Float32Array(heights);
    for (let col = 2; col < segments - 1; col++) {
      for (let row = 2; row < segments - 1; row++) {
        const idx = col * (segments + 1) + row;
        const rf = roadFactors[idx];
        if (rf > 0.05) {
          let avg = 0;
          for (let dx = -2; dx <= 2; dx++) {
            for (let dz = -2; dz <= 2; dz++) {
              avg += heights[(col + dx) * (segments + 1) + (row + dz)];
            }
          }
          avg /= 25;
          smoothed[idx] = heights[idx] * (1 - rf * 0.65) + avg * (rf * 0.65);
        }
      }
    }

    this.grid = {
      segments,
      worldSize,
      cellSize,
      heights: smoothed,
      roadFactors,
    };
  }

  getHeightAt(x: number, z: number): number {
    const { segments, worldSize, cellSize, heights } = this.grid;
    const half = worldSize * 0.5;
    const gx = Math.max(0, Math.min(segments - 0.001, (x + half) / cellSize));
    const gz = Math.max(0, Math.min(segments - 0.001, (z + half) / cellSize));

    const c0 = Math.floor(gx);
    const r0 = Math.floor(gz);
    const c1 = Math.min(segments, c0 + 1);
    const r1 = Math.min(segments, r0 + 1);

    const tx = gx - c0;
    const tz = gz - r0;

    const h00 = heights[c0 * (segments + 1) + r0];
    const h10 = heights[c1 * (segments + 1) + r0];
    const h01 = heights[c0 * (segments + 1) + r1];
    const h11 = heights[c1 * (segments + 1) + r1];

    const hx0 = h00 + (h10 - h00) * tx;
    const hx1 = h01 + (h11 - h01) * tx;
    return hx0 + (hx1 - hx0) * tz;
  }

  getRoadFactorAt(x: number, z: number): number {
    const { segments, worldSize, cellSize, roadFactors } = this.grid;
    const half = worldSize * 0.5;
    const col = Math.max(0, Math.min(segments, Math.round((x + half) / cellSize)));
    const row = Math.max(0, Math.min(segments, Math.round((z + half) / cellSize)));
    return roadFactors[col * (segments + 1) + row];
  }

  getSlopeAngleDeg(x: number, z: number): number {
    const eps = 1.0;
    const hx1 = this.getHeightAt(x + eps, z);
    const hx0 = this.getHeightAt(x - eps, z);
    const hz1 = this.getHeightAt(x, z + eps);
    const hz0 = this.getHeightAt(x, z - eps);
    const dx = (hx1 - hx0) / (2 * eps);
    const dz = (hz1 - hz0) / (2 * eps);
    const grad = Math.hypot(dx, dz);
    return (Math.atan(grad) * 180) / Math.PI;
  }
}

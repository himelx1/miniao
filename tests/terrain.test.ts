import { describe, expect, it } from 'vitest';
import { WORLD_CONFIG } from '../src/config/world/worldConfig';
import { HeightmapGenerator } from '../src/world/terrain/HeightmapGenerator';
import { RegionSystem } from '../src/world/regions/RegionSystem';

describe('HeightmapGenerator & RegionSystem', () => {
  const heightmap = new HeightmapGenerator();
  const regions = new RegionSystem();

  it('produces valid finite heights across the full terrain grid', () => {
    for (let i = 0; i < heightmap.grid.heights.length; i++) {
      expect(Number.isFinite(heightmap.grid.heights[i])).toBe(true);
    }
  });

  it('surrounds the island with ocean below sea level at the perimeter', () => {
    const edge = WORLD_CONFIG.worldSize * 0.48;
    expect(heightmap.getHeightAt(edge, 0)).toBeLessThan(WORLD_CONFIG.seaLevel);
    expect(heightmap.getHeightAt(-edge, 0)).toBeLessThan(WORLD_CONFIG.seaLevel);
    expect(heightmap.getHeightAt(0, edge)).toBeLessThan(WORLD_CONFIG.seaLevel);
    expect(heightmap.getHeightAt(0, -edge)).toBeLessThan(WORLD_CONFIG.seaLevel);
  });

  it('creates distinct coastal beaches, forest, highland hills, and mountain peaks', () => {
    const coveY = heightmap.getHeightAt(0, 114);
    const forestY = heightmap.getHeightAt(-54, 18);
    const highlandY = heightmap.getHeightAt(54, 16);
    const mountainY = heightmap.getHeightAt(6, -95);

    expect(coveY).toBeGreaterThan(0.5);
    expect(coveY).toBeLessThan(5.0);
    expect(forestY).toBeGreaterThan(2.5);
    expect(highlandY).toBeGreaterThan(5.0);
    expect(mountainY).toBeGreaterThan(18.0);

    expect(regions.getRegionAt(0, 114, coveY).id).toBe('coastal');
    expect(regions.getRegionAt(-54, 18, forestY).id).toBe('forest');
    expect(regions.getRegionAt(54, 16, highlandY).id).toBe('highland');
    expect(regions.getRegionAt(6, -95, mountainY).id).toBe('mountain');
  });

  it('marks road corridors cleanly along configured trail points', () => {
    expect(heightmap.getRoadFactorAt(0, 114)).toBeGreaterThan(0.5);
    expect(heightmap.getRoadFactorAt(-56, 24)).toBeGreaterThan(0.5);
  });
});

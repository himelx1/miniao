import { WORLD_CONFIG, type RegionDefinition, type RegionId } from '../../config/world/worldConfig';

export class RegionSystem {
  private readonly regions: ReadonlyArray<RegionDefinition> = WORLD_CONFIG.regions;

  getRegionAt(x: number, z: number, elevation: number): RegionDefinition {
    if (elevation < WORLD_CONFIG.beachMaxHeight + 0.4) {
      return this.getRegionById('coastal');
    }

    let best = this.regions[0];
    let bestScore = Infinity;

    for (const region of this.regions) {
      const dx = x - region.center.x;
      const dz = z - region.center.z;
      const distNorm = Math.hypot(dx, dz) / region.radius;
      if (distNorm < bestScore) {
        bestScore = distNorm;
        best = region;
      }
    }

    if (elevation > 20.5) {
      return this.getRegionById('mountain');
    }

    return best;
  }

  getRegionById(id: RegionId): RegionDefinition {
    const found = this.regions.find((r) => r.id === id);
    if (!found) return this.regions[0];
    return found;
  }

  getAllRegions(): ReadonlyArray<RegionDefinition> {
    return this.regions;
  }
}

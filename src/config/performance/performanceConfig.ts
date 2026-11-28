export const PERFORMANCE_CONFIG = {
  fixedTimeStep: 1 / 60,
  maxFrameDelta: 0.05,
  // Distance-tiered visibility / LOD thresholds (meters from player)
  nearDetailRadius: 72,
  midDetailRadius: 155,
  farDetailRadius: 270,
  grassVisibleRadius: 58,
  // Wildlife distance activation & caps
  wildlifeActivationRadius: 95,
  wildlifeMaxCounts: {
    deer: 7,
    rabbit: 10,
    fox: 5,
    bird: 10,
  },
  // Vegetation total placement budgets (at High quality)
  vegetationBudgets: {
    pineTrees: 185,
    oakTrees: 135,
    palmTrees: 65,
    bushes: 220,
    coastalRocks: 68,
    cliffRocks: 82,
    grassTufts: 2200,
  },
} as const;

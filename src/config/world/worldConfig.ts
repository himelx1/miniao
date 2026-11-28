export type RegionId = 'coastal' | 'forest' | 'highland' | 'mountain';

export interface RegionDefinition {
  id: RegionId;
  displayName: string;
  description: string;
  center: { x: number; z: number };
  radius: number;
  accentColor: string;
}

export interface LandmarkDefinition {
  id: string;
  name: string;
  region: RegionId;
  x: number;
  z: number;
  hasSignpost: boolean;
  signRotationY: number;
}

export interface RoadPathDefinition {
  id: string;
  name: string;
  width: number;
  points: ReadonlyArray<{ x: number; z: number }>;
}

export const WORLD_CONFIG = {
  version: '0.1.0',
  islandRadius: 175,
  worldSize: 384, // Total terrain mesh & heightfield span (-192..+192)
  heightfieldSegments: 192, // 193 x 193 samples (2m spacing)
  chunkCountPerAxis: 4, // 4x4 terrain chunks = 16 chunks
  seaLevel: 0,
  oceanRadius: 950,
  beachMaxHeight: 2.3,
  maxMountainHeight: 34,
  seed: 42197,

  regions: [
    {
      id: 'coastal',
      displayName: 'Sunrise Cove',
      description: 'Warm sandy beaches, coastal boulders, and swaying palms along the southern bay.',
      center: { x: 0, z: 118 },
      radius: 56,
      accentColor: '#f59e0b',
    },
    {
      id: 'forest',
      displayName: 'Whispering Woods',
      description: 'Dense pine and oak groves with sunlit clearings and shy woodland wildlife.',
      center: { x: -58, z: 14 },
      radius: 66,
      accentColor: '#10b981',
    },
    {
      id: 'highland',
      displayName: 'Breeze Meadows',
      description: 'Rolling green hills, open grasslands, and winding highland trails.',
      center: { x: 54, z: 16 },
      radius: 62,
      accentColor: '#84cc16',
    },
    {
      id: 'mountain',
      displayName: 'Eagle Ridge',
      description: 'Towering granite peaks, rocky cliffs, and panoramic island overlooks.',
      center: { x: 8, z: -76 },
      radius: 68,
      accentColor: '#64748b',
    },
  ] as ReadonlyArray<RegionDefinition>,

  landmarks: [
    {
      id: 'cove_landing',
      name: 'Sunrise Cove Landing',
      region: 'coastal',
      x: 4,
      z: 112,
      hasSignpost: true,
      signRotationY: 0.2,
    },
    {
      id: 'woods_clearing',
      name: 'Mossy Clearing',
      region: 'forest',
      x: -54,
      z: 18,
      hasSignpost: true,
      signRotationY: 0.8,
    },
    {
      id: 'meadow_crossroads',
      name: 'Meadow Crossroads',
      region: 'highland',
      x: 48,
      z: 24,
      hasSignpost: true,
      signRotationY: -0.5,
    },
    {
      id: 'ridge_overlook',
      name: 'Eagle Ridge Overlook',
      region: 'mountain',
      x: 10,
      z: -62,
      hasSignpost: true,
      signRotationY: 0.0,
    },
  ] as ReadonlyArray<LandmarkDefinition>,

  roads: [
    {
      id: 'main_exploration_loop',
      name: 'Island Trail',
      width: 3.8,
      points: [
        { x: 0, z: 114 },
        { x: -12, z: 88 },
        { x: -34, z: 58 },
        { x: -56, z: 24 },
        { x: -48, z: -12 },
        { x: -18, z: -36 },
        { x: 10, z: -58 },
        { x: 38, z: -26 },
        { x: 54, z: 14 },
        { x: 42, z: 56 },
        { x: 20, z: 86 },
        { x: 0, z: 114 },
      ],
    },
    {
      id: 'central_spur',
      name: 'Highland Crossing',
      width: 3.1,
      points: [
        { x: -56, z: 24 },
        { x: -16, z: 28 },
        { x: 18, z: 24 },
        { x: 54, z: 14 },
      ],
    },
  ] as ReadonlyArray<RoadPathDefinition>,
} as const;

export type AssetCategory = 'character' | 'animal' | 'vegetation' | 'environment' | 'icon';

export interface AssetCatalogEntry {
  id: string;
  name: string;
  path: string;
  category: AssetCategory;
  format: 'GLB' | 'PNG' | 'SVG';
  source: string;
  license: string;
  attributionRequired: boolean;
  polygonCount: number;
  textureInfo: string;
  animationClips: string[];
  intendedUse: string;
  requiredForOffline: boolean;
}

export const ASSET_CATALOG: ReadonlyArray<AssetCatalogEntry> = [
  {
    id: 'explorer',
    name: 'Island Explorer Character',
    path: '/assets/characters/explorer.glb',
    category: 'character',
    format: 'GLB',
    source: 'Wild Island Procedural GLB Pipeline (scripts/generate-glb-assets.ts)',
    license: 'CC0-1.0',
    attributionRequired: false,
    polygonCount: 876,
    textureInfo: 'Embedded PBR materials (flat cartoon baseColorFactor, no external textures)',
    animationClips: ['Idle', 'Walk', 'Run', 'Jump', 'Fall', 'Land'],
    intendedUse: 'Playable third-person protagonist with skeletal animations',
    requiredForOffline: true,
  },
  {
    id: 'deer',
    name: 'Woodland Deer',
    path: '/assets/animals/deer.glb',
    category: 'animal',
    format: 'GLB',
    source: 'Wild Island Procedural GLB Pipeline (scripts/generate-glb-assets.ts)',
    license: 'CC0-1.0',
    attributionRequired: false,
    polygonCount: 604,
    textureInfo: 'Embedded PBR materials (fawn coat, cream belly, antlers, hooves)',
    animationClips: ['Idle', 'Walk', 'Graze'],
    intendedUse: 'Forest and highland roaming/grazing wildlife that flees when approached',
    requiredForOffline: true,
  },
  {
    id: 'rabbit',
    name: 'Meadow Rabbit',
    path: '/assets/animals/rabbit.glb',
    category: 'animal',
    format: 'GLB',
    source: 'Wild Island Procedural GLB Pipeline (scripts/generate-glb-assets.ts)',
    license: 'CC0-1.0',
    attributionRequired: false,
    polygonCount: 552,
    textureInfo: 'Embedded PBR materials (warm fur, white tail, pink nose)',
    animationClips: ['Idle', 'Hop', 'Run'],
    intendedUse: 'Meadow and forest-edge hopping wildlife that flees when approached',
    requiredForOffline: true,
  },
  {
    id: 'fox',
    name: 'Island Fox',
    path: '/assets/animals/fox.glb',
    category: 'animal',
    format: 'GLB',
    source: 'Wild Island Procedural GLB Pipeline (scripts/generate-glb-assets.ts)',
    license: 'CC0-1.0',
    attributionRequired: false,
    polygonCount: 436,
    textureInfo: 'Embedded PBR materials (rust orange, cream chest/tail tip, dark paws)',
    animationClips: ['Idle', 'Walk', 'Trot'],
    intendedUse: 'Forest and highland patrolling wildlife',
    requiredForOffline: true,
  },
  {
    id: 'bird',
    name: 'Island Songbird',
    path: '/assets/animals/bird.glb',
    category: 'animal',
    format: 'GLB',
    source: 'Wild Island Procedural GLB Pipeline (scripts/generate-glb-assets.ts)',
    license: 'CC0-1.0',
    attributionRequired: false,
    polygonCount: 400,
    textureInfo: 'Embedded PBR materials (sky-blue plumage, cream breast, amber beak)',
    animationClips: ['Perch', 'Fly', 'Land'],
    intendedUse: 'Aerial and shoreline perched/flying bird wildlife',
    requiredForOffline: true,
  },
  {
    id: 'pine_tree',
    name: 'Stylized Pine Tree',
    path: '/assets/vegetation/pine_tree.glb',
    category: 'vegetation',
    format: 'GLB',
    source: 'Wild Island Procedural GLB Pipeline (scripts/generate-glb-assets.ts)',
    license: 'CC0-1.0',
    attributionRequired: false,
    polygonCount: 140,
    textureInfo: 'Embedded PBR materials (bark brown, evergreen needles)',
    animationClips: [],
    intendedUse: 'Instanced forest and mountain slope evergreen trees',
    requiredForOffline: true,
  },
  {
    id: 'oak_tree',
    name: 'Stylized Oak Tree',
    path: '/assets/vegetation/oak_tree.glb',
    category: 'vegetation',
    format: 'GLB',
    source: 'Wild Island Procedural GLB Pipeline (scripts/generate-glb-assets.ts)',
    license: 'CC0-1.0',
    attributionRequired: false,
    polygonCount: 544,
    textureInfo: 'Embedded PBR materials (warm bark, lush leafy canopy)',
    animationClips: [],
    intendedUse: 'Instanced broadleaf forest and highland shade trees',
    requiredForOffline: true,
  },
  {
    id: 'palm_tree',
    name: 'Coastal Palm Tree',
    path: '/assets/vegetation/palm_tree.glb',
    category: 'vegetation',
    format: 'GLB',
    source: 'Wild Island Procedural GLB Pipeline (scripts/generate-glb-assets.ts)',
    license: 'CC0-1.0',
    attributionRequired: false,
    polygonCount: 352,
    textureInfo: 'Embedded PBR materials (segmented trunk, tropical fronds, coconuts)',
    animationClips: [],
    intendedUse: 'Instanced shoreline and beach vegetation',
    requiredForOffline: true,
  },
  {
    id: 'bush',
    name: 'Berry Bush',
    path: '/assets/vegetation/bush.glb',
    category: 'vegetation',
    format: 'GLB',
    source: 'Wild Island Procedural GLB Pipeline (scripts/generate-glb-assets.ts)',
    license: 'CC0-1.0',
    attributionRequired: false,
    polygonCount: 412,
    textureInfo: 'Embedded PBR materials (leafy green clusters, coral berries)',
    animationClips: [],
    intendedUse: 'Instanced undergrowth across forest clearings and meadows',
    requiredForOffline: true,
  },
  {
    id: 'rock_coastal',
    name: 'Coastal Boulder',
    path: '/assets/environment/rock_coastal.glb',
    category: 'environment',
    format: 'GLB',
    source: 'Wild Island Procedural GLB Pipeline (scripts/generate-glb-assets.ts)',
    license: 'CC0-1.0',
    attributionRequired: false,
    polygonCount: 108,
    textureInfo: 'Embedded PBR material (warm weathered sandstone)',
    animationClips: [],
    intendedUse: 'Shoreline boulders and beach rock formations',
    requiredForOffline: true,
  },
  {
    id: 'rock_cliff',
    name: 'Mountain Cliff Crag',
    path: '/assets/environment/rock_cliff.glb',
    category: 'environment',
    format: 'GLB',
    source: 'Wild Island Procedural GLB Pipeline (scripts/generate-glb-assets.ts)',
    license: 'CC0-1.0',
    attributionRequired: false,
    polygonCount: 56,
    textureInfo: 'Embedded PBR material (cool granite rock)',
    animationClips: [],
    intendedUse: 'Highland outcrops and mountain cliffs',
    requiredForOffline: true,
  },
  {
    id: 'signpost',
    name: 'Wooden Trail Signpost',
    path: '/assets/environment/signpost.glb',
    category: 'environment',
    format: 'GLB',
    source: 'Wild Island Procedural GLB Pipeline (scripts/generate-glb-assets.ts)',
    license: 'CC0-1.0',
    attributionRequired: false,
    polygonCount: 52,
    textureInfo: 'Embedded PBR materials (dark post wood, light plaque wood)',
    animationClips: [],
    intendedUse: 'Landmark wayfinding posts along island exploration trails',
    requiredForOffline: true,
  },
] as const;

export function getAssetEntry(id: string): AssetCatalogEntry {
  const found = ASSET_CATALOG.find((entry) => entry.id === id);
  if (!found) {
    throw new Error(`AssetCatalog: Unknown asset id "${id}"`);
  }
  return found;
}

export function getRequiredOfflineAssetPaths(): string[] {
  return ASSET_CATALOG.filter((entry) => entry.requiredForOffline).map((entry) => entry.path);
}

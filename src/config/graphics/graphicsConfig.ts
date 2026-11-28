export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GraphicsPreset {
  label: string;
  maxPixelRatio: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  shadowDistance: number;
  fogNear: number;
  fogFar: number;
  vegetationScale: number;
  grassDensityScale: number;
}

export const GRAPHICS_PRESETS: Record<GraphicsQuality, GraphicsPreset> = {
  low: {
    label: 'Low',
    maxPixelRatio: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 512,
    shadowDistance: 45,
    fogNear: 95,
    fogFar: 290,
    vegetationScale: 0.6,
    grassDensityScale: 0.45,
  },
  medium: {
    label: 'Medium',
    maxPixelRatio: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    shadowDistance: 68,
    fogNear: 125,
    fogFar: 380,
    vegetationScale: 0.85,
    grassDensityScale: 0.75,
  },
  high: {
    label: 'High',
    maxPixelRatio: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    shadowDistance: 85,
    fogNear: 145,
    fogFar: 460,
    vegetationScale: 1.0,
    grassDensityScale: 1.0,
  },
};

export const LIGHTING_CONFIG = {
  skyTopColor: 0x3b9be0,
  skyHorizonColor: 0xbfe8f7,
  fogColor: 0xb7e2f2,
  sunColor: 0xfff3d6,
  sunIntensity: 1.95,
  sunDirection: { x: 75, y: 110, z: 65 },
  hemiSkyColor: 0x99dcff,
  hemiGroundColor: 0x4b6e42,
  hemiIntensity: 0.78,
  rimColor: 0xdaf2ff,
  rimIntensity: 0.42,
  toneMappingExposure: 1.08,
} as const;

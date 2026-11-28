export interface CameraConfig {
  fov: number;
  near: number;
  far: number;
  followDistance: number;
  minDistance: number;
  maxDistance: number;
  heightOffset: number;
  minPitchDeg: number;
  maxPitchDeg: number;
  defaultPitchDeg: number;
  defaultYawDeg: number;
  baseYawSensitivity: number;
  basePitchSensitivity: number;
  followDamping: number;
  rotationDamping: number;
  terrainClearance: number;
}

export const CAMERA_CONFIG: CameraConfig = {
  fov: 58,
  near: 0.2,
  far: 1200,
  followDistance: 6.4,
  minDistance: 2.6,
  maxDistance: 10.0,
  heightOffset: 1.5,
  minPitchDeg: -8,
  maxPitchDeg: 56,
  defaultPitchDeg: 17,
  defaultYawDeg: 180, // Behind explorer facing -Z (north)
  baseYawSensitivity: 0.0055,
  basePitchSensitivity: 0.0042,
  followDamping: 11.0,
  rotationDamping: 16.0,
  terrainClearance: 0.65,
};

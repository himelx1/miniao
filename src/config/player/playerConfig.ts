export interface PlayerConfig {
  walkSpeed: number;
  runSpeed: number;
  runInputThreshold: number;
  jumpForce: number;
  gravity: number;
  rotationSpeed: number;
  groundDetectionDistance: number;
  maxSlopeAngleDeg: number;
  acceleration: number;
  airControlFactor: number;
  capsuleRadius: number;
  capsuleHalfHeight: number;
  spawnPosition: { x: number; y: number; z: number };
  spawnYawRad: number;
  fallResetY: number;
}

export const PLAYER_CONFIG: PlayerConfig = {
  walkSpeed: 4.5,
  runSpeed: 8.6,
  runInputThreshold: 0.68,
  jumpForce: 8.8,
  gravity: -22.5,
  rotationSpeed: 12.0,
  groundDetectionDistance: 0.24,
  maxSlopeAngleDeg: 52,
  acceleration: 16.0,
  airControlFactor: 0.48,
  capsuleRadius: 0.34,
  capsuleHalfHeight: 0.52,
  spawnPosition: { x: 0, y: 4.5, z: 114 },
  spawnYawRad: Math.PI, // Facing north (-Z) toward the island interior
  fallResetY: -12,
};

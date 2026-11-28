import type { PlayerMovementState } from '../core/types';

export function resolveGroundedMovementState(
  inputMagnitude: number,
  runThreshold: number,
  landTimer: number
): PlayerMovementState {
  if (landTimer > 0 && inputMagnitude < 0.12) {
    return 'land';
  }
  if (inputMagnitude < 0.08) {
    return 'idle';
  }
  if (inputMagnitude >= runThreshold) {
    return 'run';
  }
  return 'walk';
}

export function resolveAirborneMovementState(verticalVelocity: number): PlayerMovementState {
  return verticalVelocity > 0.45 ? 'jump' : 'fall';
}

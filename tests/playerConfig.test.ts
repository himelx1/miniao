import { describe, expect, it } from 'vitest';
import { PLAYER_CONFIG } from '../src/config/player/playerConfig';
import {
  resolveAirborneMovementState,
  resolveGroundedMovementState,
} from '../src/player/PlayerState';

describe('PlayerConfig & PlayerState', () => {
  it('has sensible positive speeds and downward gravity', () => {
    expect(PLAYER_CONFIG.walkSpeed).toBeGreaterThan(0);
    expect(PLAYER_CONFIG.runSpeed).toBeGreaterThan(PLAYER_CONFIG.walkSpeed);
    expect(PLAYER_CONFIG.jumpForce).toBeGreaterThan(0);
    expect(PLAYER_CONFIG.gravity).toBeLessThan(0);
  });

  it('resolves grounded states cleanly between idle, land, walk, and run', () => {
    expect(resolveGroundedMovementState(0, PLAYER_CONFIG.runInputThreshold, 0)).toBe('idle');
    expect(resolveGroundedMovementState(0.02, PLAYER_CONFIG.runInputThreshold, 0.2)).toBe('land');
    expect(resolveGroundedMovementState(0.4, PLAYER_CONFIG.runInputThreshold, 0)).toBe('walk');
    expect(resolveGroundedMovementState(0.95, PLAYER_CONFIG.runInputThreshold, 0)).toBe('run');
  });

  it('resolves airborne states into jump and fall', () => {
    expect(resolveAirborneMovementState(4.2)).toBe('jump');
    expect(resolveAirborneMovementState(-2.1)).toBe('fall');
  });
});

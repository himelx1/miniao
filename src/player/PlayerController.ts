import * as THREE from 'three';
import { AnimationManager } from '../animation/AnimationManager';
import type { AssetLoader } from '../assets/AssetLoader';
import type { AudioSystem } from '../audio/AudioSystem';
import { PLAYER_CONFIG } from '../config/player/playerConfig';
import { WORLD_CONFIG } from '../config/world/worldConfig';
import type { PlayerMovementState } from '../core/types';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { resolveAirborneMovementState, resolveGroundedMovementState } from './PlayerState';

export interface PlayerMoveInput {
  moveX: number; // -1 (left) to +1 (right)
  moveY: number; // -1 (backward) to +1 (forward)
  jumpPressed: boolean;
}

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();

function shortestAngleDiff(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export class PlayerController {
  readonly group = new THREE.Group();
  private modelRoot: THREE.Group | null = null;
  private animManager: AnimationManager | null = null;

  private readonly position = new THREE.Vector3();
  private rotationY: number = PLAYER_CONFIG.spawnYawRad;
  private horizontalVel = new THREE.Vector2(0, 0);
  private verticalVel = 0;
  private grounded = true;
  private wasGrounded = true;
  private coyoteTimer = 0;
  private landTimer = 0;
  private footstepTimer = 0;
  private state: PlayerMovementState = 'idle';

  private readonly capsuleFootOffset =
    PLAYER_CONFIG.capsuleHalfHeight + PLAYER_CONFIG.capsuleRadius;

  constructor(
    private readonly physics: PhysicsWorld,
    private readonly audio: AudioSystem
  ) {
    this.group.name = 'ExplorerPlayer';
  }

  async initialize(
    assetLoader: AssetLoader,
    initialPos: { x: number; y: number; z: number },
    initialYaw: number
  ): Promise<void> {
    const loaded = await assetLoader.instantiate('explorer', true);
    this.modelRoot = loaded.scene;
    this.group.add(this.modelRoot);

    this.animManager = new AnimationManager(this.modelRoot, loaded.animations, 'Explorer');
    this.animManager.play('Idle', { fadeDuration: 0 });

    this.position.set(initialPos.x, initialPos.y, initialPos.z);
    this.rotationY = initialYaw;
    this.syncVisualTransform();
  }

  getPosition(): THREE.Vector3 {
    return this.position;
  }

  getRotationY(): number {
    return this.rotationY;
  }

  getState(): PlayerMovementState {
    return this.state;
  }

  teleport(pos: { x: number; y: number; z: number }, yaw: number): void {
    this.position.set(pos.x, pos.y, pos.z);
    this.rotationY = yaw;
    this.verticalVel = 0;
    this.horizontalVel.set(0, 0);
    this.physics.teleportCharacter(pos);
    this.syncVisualTransform();
  }

  fixedUpdate(
    dt: number,
    input: PlayerMoveInput,
    cameraYawRad: number,
    terrainHeightAt: (x: number, z: number) => number
  ): void {
    // Camera-relative horizontal forward/right vectors
    _forward.set(-Math.sin(cameraYawRad), 0, -Math.cos(cameraYawRad)).normalize();
    _right.set(Math.cos(cameraYawRad), 0, -Math.sin(cameraYawRad)).normalize();

    const inputMag = Math.min(1, Math.hypot(input.moveX, input.moveY));
    _moveDir.set(0, 0, 0);
    if (inputMag > 0.04) {
      _moveDir.addScaledVector(_right, input.moveX);
      _moveDir.addScaledVector(_forward, input.moveY);
      if (_moveDir.lengthSq() > 0.0001) {
        _moveDir.normalize();
      }
    }

    const isRunning = inputMag >= PLAYER_CONFIG.runInputThreshold;
    const targetSpeed =
      inputMag <= 0.04
        ? 0
        : isRunning
          ? PLAYER_CONFIG.runSpeed
          : PLAYER_CONFIG.walkSpeed * (0.45 + 0.55 * (inputMag / PLAYER_CONFIG.runInputThreshold));

    const targetVx = _moveDir.x * targetSpeed;
    const targetVz = _moveDir.z * targetSpeed;
    const accel = this.grounded
      ? PLAYER_CONFIG.acceleration
      : PLAYER_CONFIG.acceleration * PLAYER_CONFIG.airControlFactor;

    const blend = 1 - Math.exp(-accel * dt);
    this.horizontalVel.x += (targetVx - this.horizontalVel.x) * blend;
    this.horizontalVel.y += (targetVz - this.horizontalVel.y) * blend;

    if (this.grounded) {
      this.coyoteTimer = 0.12;
      if (this.verticalVel < 0) this.verticalVel = -1.5;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (input.jumpPressed && (this.grounded || this.coyoteTimer > 0)) {
      this.verticalVel = PLAYER_CONFIG.jumpForce;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.landTimer = 0;
      this.audio.playJump();
    }

    this.verticalVel = Math.max(-35, this.verticalVel + PLAYER_CONFIG.gravity * dt);

    const desiredDelta = {
      x: this.horizontalVel.x * dt,
      y: this.verticalVel * dt,
      z: this.horizontalVel.y * dt,
    };

    const result = this.physics.moveCharacter(desiredDelta);
    this.position.set(result.position.x, result.position.y, result.position.z);

    // Prevent wading into deep ocean beyond shallow surf; gentle invisible surf boundary
    const footY = this.position.y - this.capsuleFootOffset;
    if (footY < WORLD_CONFIG.seaLevel - 0.55) {
      const safeHeight = Math.max(WORLD_CONFIG.seaLevel - 0.45, terrainHeightAt(this.position.x, this.position.z));
      if (safeHeight < WORLD_CONFIG.seaLevel - 0.45) {
        // Nudge back toward island center smoothly
        const toCenter = Math.hypot(this.position.x, this.position.z) || 1;
        this.position.x -= (this.position.x / toCenter) * 0.25;
        this.position.z -= (this.position.z / toCenter) * 0.25;
        this.physics.teleportCharacter(this.position);
      }
    }

    // Safety fallback if somehow below world
    if (this.position.y < PLAYER_CONFIG.fallResetY) {
      const h = terrainHeightAt(PLAYER_CONFIG.spawnPosition.x, PLAYER_CONFIG.spawnPosition.z);
      this.teleport(
        {
          x: PLAYER_CONFIG.spawnPosition.x,
          y: h + this.capsuleFootOffset + 0.5,
          z: PLAYER_CONFIG.spawnPosition.z,
        },
        PLAYER_CONFIG.spawnYawRad
      );
    }

    this.wasGrounded = this.grounded;
    this.grounded = result.grounded;

    if (!this.wasGrounded && this.grounded) {
      this.landTimer = 0.26;
      this.audio.playLand();
    } else if (this.landTimer > 0) {
      this.landTimer = Math.max(0, this.landTimer - dt);
    }

    // Rotate character smoothly toward movement direction
    if (inputMag > 0.08 && _moveDir.lengthSq() > 0.001) {
      const targetAngle = Math.atan2(_moveDir.x, _moveDir.z);
      const diff = shortestAngleDiff(this.rotationY, targetAngle);
      this.rotationY += diff * (1 - Math.exp(-PLAYER_CONFIG.rotationSpeed * dt));
    }

    // Resolve movement state and drive skeletal animations
    const nextState = this.grounded
      ? resolveGroundedMovementState(inputMag, PLAYER_CONFIG.runInputThreshold, this.landTimer)
      : resolveAirborneMovementState(this.verticalVel);

    this.updateAnimationState(nextState, dt, inputMag);
    this.syncVisualTransform();
  }

  private updateAnimationState(nextState: PlayerMovementState, dt: number, inputMag: number): void {
    this.state = nextState;
    if (!this.animManager) return;

    switch (nextState) {
      case 'idle':
        this.animManager.play('Idle', { fadeDuration: 0.22 });
        this.footstepTimer = 0.1;
        break;
      case 'walk':
        this.animManager.play('Walk', {
          fadeDuration: 0.15,
          timeScale: 0.85 + inputMag * 0.45,
        });
        this.tickFootstep(dt, 0.42);
        break;
      case 'run':
        this.animManager.play('Run', { fadeDuration: 0.12, timeScale: 1.05 });
        this.tickFootstep(dt, 0.27);
        break;
      case 'jump':
        this.animManager.play('Jump', {
          fadeDuration: 0.08,
          loop: THREE.LoopOnce,
          clampWhenFinished: true,
        });
        break;
      case 'fall':
        this.animManager.play('Fall', { fadeDuration: 0.18 });
        break;
      case 'land':
        this.animManager.play('Land', {
          fadeDuration: 0.06,
          loop: THREE.LoopOnce,
          clampWhenFinished: false,
        });
        break;
    }

    this.animManager.update(dt);
  }

  private tickFootstep(dt: number, interval: number): void {
    this.footstepTimer -= dt;
    if (this.footstepTimer <= 0) {
      this.footstepTimer = interval;
      this.audio.playFootstep();
    }
  }

  private syncVisualTransform(): void {
    this.group.position.set(
      this.position.x,
      this.position.y - this.capsuleFootOffset,
      this.position.z
    );
    this.group.rotation.y = this.rotationY;
  }

  dispose(): void {
    this.animManager?.dispose();
  }
}

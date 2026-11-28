import RAPIER from '@dimforge/rapier3d-compat';
import { PLAYER_CONFIG } from '../config/player/playerConfig';
import type { StaticObstacleCollider } from '../world/vegetation/VegetationSystem';
import type { TerrainGridData } from '../world/terrain/HeightmapGenerator';

export interface CharacterMoveResult {
  position: { x: number; y: number; z: number };
  grounded: boolean;
}

export class PhysicsWorld {
  private world!: RAPIER.World;
  private characterBody!: RAPIER.RigidBody;
  private characterCollider!: RAPIER.Collider;
  private characterController!: RAPIER.KinematicCharacterController;
  private initialized = false;

  async initialize(
    terrainGrid: TerrainGridData,
    obstacles: StaticObstacleCollider[],
    spawnPosition: { x: number; y: number; z: number }
  ): Promise<void> {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: PLAYER_CONFIG.gravity, z: 0 });

    // 1. Terrain Heightfield Collider
    const hfDesc = RAPIER.ColliderDesc.heightfield(
      terrainGrid.segments,
      terrainGrid.segments,
      terrainGrid.heights,
      { x: terrainGrid.worldSize, y: 1, z: terrainGrid.worldSize }
    );
    this.world.createCollider(hfDesc);

    // 2. Static Obstacle Colliders (trees, boulders, signposts)
    for (const obs of obstacles) {
      const colDesc = RAPIER.ColliderDesc.cylinder(obs.halfHeight, obs.radius).setTranslation(
        obs.x,
        obs.y,
        obs.z
      );
      this.world.createCollider(colDesc);
    }

    // 3. Player Kinematic RigidBody + Capsule Collider + CharacterController
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
      spawnPosition.x,
      spawnPosition.y,
      spawnPosition.z
    );
    this.characterBody = this.world.createRigidBody(bodyDesc);

    const colDesc = RAPIER.ColliderDesc.capsule(
      PLAYER_CONFIG.capsuleHalfHeight,
      PLAYER_CONFIG.capsuleRadius
    );
    this.characterCollider = this.world.createCollider(colDesc, this.characterBody);

    this.characterController = this.world.createCharacterController(0.04);
    this.characterController.setUp({ x: 0, y: 1, z: 0 });
    this.characterController.setMaxSlopeClimbAngle(
      (PLAYER_CONFIG.maxSlopeAngleDeg * Math.PI) / 180
    );
    this.characterController.setMinSlopeSlideAngle(
      ((PLAYER_CONFIG.maxSlopeAngleDeg + 8) * Math.PI) / 180
    );
    this.characterController.enableAutostep(0.45, 0.25, false);
    this.characterController.enableSnapToGround(PLAYER_CONFIG.groundDetectionDistance);
    this.characterController.setSlideEnabled(true);

    // Step once to populate broadphase query structures immediately
    this.world.step();
    this.initialized = true;
  }

  moveCharacter(desiredDelta: { x: number; y: number; z: number }): CharacterMoveResult {
    if (!this.initialized) {
      return { position: { ...PLAYER_CONFIG.spawnPosition }, grounded: true };
    }

    this.characterController.computeColliderMovement(this.characterCollider, desiredDelta);
    const corrected = this.characterController.computedMovement();
    const cur = this.characterBody.translation();

    const nextX = cur.x + corrected.x;
    const nextY = cur.y + corrected.y;
    const nextZ = cur.z + corrected.z;

    this.characterBody.setNextKinematicTranslation({ x: nextX, y: nextY, z: nextZ });
    this.world.step();

    const grounded = this.characterController.computedGrounded();
    const pos = this.characterBody.translation();
    return {
      position: { x: pos.x, y: pos.y, z: pos.z },
      grounded,
    };
  }

  teleportCharacter(pos: { x: number; y: number; z: number }): void {
    if (!this.initialized) return;
    this.characterBody.setTranslation(pos, true);
    this.world.step();
  }

  /**
   * Raycast against static world geometry (excluding player collider) for camera collision avoidance.
   */
  castCameraRay(
    origin: { x: number; y: number; z: number },
    dir: { x: number; y: number; z: number },
    maxDistance: number
  ): number | null {
    if (!this.initialized) return null;
    const ray = new RAPIER.Ray(origin, dir);
    const hit = this.world.castRay(
      ray,
      maxDistance,
      true,
      undefined,
      undefined,
      this.characterCollider
    );
    return hit ? hit.timeOfImpact : null;
  }

  dispose(): void {
    if (this.initialized) {
      this.characterController.free();
      this.world.free();
      this.initialized = false;
    }
  }
}

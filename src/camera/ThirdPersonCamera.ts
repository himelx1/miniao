import * as THREE from 'three';
import { CAMERA_CONFIG } from '../config/camera/cameraConfig';
import type { PhysicsWorld } from '../physics/PhysicsWorld';

const _target = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();
const _smoothedTarget = new THREE.Vector3();

export class ThirdPersonCamera {
  readonly camera: THREE.PerspectiveCamera;

  private yawRad: number = (CAMERA_CONFIG.defaultYawDeg * Math.PI) / 180;
  private pitchRad: number = (CAMERA_CONFIG.defaultPitchDeg * Math.PI) / 180;
  private targetYawRad: number = this.yawRad;
  private targetPitchRad: number = this.pitchRad;
  private currentDistance: number = CAMERA_CONFIG.followDistance;
  private sensitivityMultiplier = 1.0;
  private initializedTarget = false;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(
      CAMERA_CONFIG.fov,
      aspect,
      CAMERA_CONFIG.near,
      CAMERA_CONFIG.far
    );
  }

  setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  setSensitivity(multiplier: number): void {
    this.sensitivityMultiplier = Math.max(0.4, Math.min(2.0, multiplier));
  }

  getYawRad(): number {
    return this.yawRad;
  }

  getPitchRad(): number {
    return this.pitchRad;
  }

  setAngles(yawRad: number, pitchRad: number): void {
    const minP = (CAMERA_CONFIG.minPitchDeg * Math.PI) / 180;
    const maxP = (CAMERA_CONFIG.maxPitchDeg * Math.PI) / 180;
    this.yawRad = yawRad;
    this.targetYawRad = yawRad;
    this.pitchRad = Math.max(minP, Math.min(maxP, pitchRad));
    this.targetPitchRad = this.pitchRad;
  }

  rotateByDrag(deltaX: number, deltaY: number): void {
    this.targetYawRad -= deltaX * CAMERA_CONFIG.baseYawSensitivity * this.sensitivityMultiplier;
    this.targetPitchRad += deltaY * CAMERA_CONFIG.basePitchSensitivity * this.sensitivityMultiplier;

    const minP = (CAMERA_CONFIG.minPitchDeg * Math.PI) / 180;
    const maxP = (CAMERA_CONFIG.maxPitchDeg * Math.PI) / 180;
    this.targetPitchRad = Math.max(minP, Math.min(maxP, this.targetPitchRad));
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    physics: PhysicsWorld,
    terrainHeightAt: (x: number, z: number) => number
  ): void {
    const rotBlend = 1 - Math.exp(-CAMERA_CONFIG.rotationDamping * dt);
    this.yawRad += (this.targetYawRad - this.yawRad) * rotBlend;
    this.pitchRad += (this.targetPitchRad - this.pitchRad) * rotBlend;

    _target.set(playerPos.x, playerPos.y + CAMERA_CONFIG.heightOffset * 0.65, playerPos.z);

    if (!this.initializedTarget) {
      _smoothedTarget.copy(_target);
      this.initializedTarget = true;
    } else {
      const followBlend = 1 - Math.exp(-CAMERA_CONFIG.followDamping * dt);
      _smoothedTarget.lerp(_target, followBlend);
    }

    // Spherical orbit offset behind player
    const cosPitch = Math.cos(this.pitchRad);
    const dirX = Math.sin(this.yawRad) * cosPitch;
    const dirY = Math.sin(this.pitchRad);
    const dirZ = Math.cos(this.yawRad) * cosPitch;

    // Prevent camera from clipping through terrain or major rocks using Rapier raycast
    let desiredDist = CAMERA_CONFIG.followDistance;
    const hitDist = physics.castCameraRay(
      { x: _smoothedTarget.x, y: _smoothedTarget.y, z: _smoothedTarget.z },
      { x: dirX, y: dirY, z: dirZ },
      CAMERA_CONFIG.followDistance
    );
    if (hitDist !== null && hitDist < desiredDist) {
      desiredDist = Math.max(CAMERA_CONFIG.minDistance, hitDist - 0.45);
    }

    const distBlend = 1 - Math.exp(-12 * dt);
    this.currentDistance += (desiredDist - this.currentDistance) * distBlend;

    _desiredPos.set(
      _smoothedTarget.x + dirX * this.currentDistance,
      _smoothedTarget.y + dirY * this.currentDistance,
      _smoothedTarget.z + dirZ * this.currentDistance
    );

    // Clamp above ground surface + ocean surface
    const groundY = Math.max(0, terrainHeightAt(_desiredPos.x, _desiredPos.z));
    const minCamY = groundY + CAMERA_CONFIG.terrainClearance;
    if (_desiredPos.y < minCamY) {
      _desiredPos.y = minCamY;
    }

    this.camera.position.copy(_desiredPos);
    this.camera.lookAt(_smoothedTarget);
  }
}

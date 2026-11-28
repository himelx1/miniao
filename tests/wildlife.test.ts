import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BirdBehavior } from '../src/wildlife/birds/BirdBehavior';
import { DeerBehavior } from '../src/wildlife/deer/DeerBehavior';
import { FoxBehavior } from '../src/wildlife/fox/FoxBehavior';
import { RabbitBehavior } from '../src/wildlife/rabbit/RabbitBehavior';

function createDummyAsset(id: string, clipNames: string[]) {
  const scene = new THREE.Group();
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()));
  const animations = clipNames.map(
    (name) =>
      new THREE.AnimationClip(name, 1, [
        new THREE.NumberKeyframeTrack('.position[y]', [0, 0.5, 1], [0, 0.1, 0]),
      ])
  );
  return { id, scene, animations };
}

describe('Wildlife Behaviors', () => {
  const flatGround = () => 4.0;

  it('updates Deer, Rabbit, Fox, and Bird entities cleanly without NaN coordinates', () => {
    const deer = new DeerBehavior(
      createDummyAsset('deer', ['Idle', 'Walk', 'Graze']),
      { homeX: -30, homeZ: 10, roamRadius: 12, walkSpeed: 2, fleeSpeed: 6, fleeRadius: 10 },
      0,
      4
    );
    const rabbit = new RabbitBehavior(
      createDummyAsset('rabbit', ['Idle', 'Hop', 'Run']),
      { homeX: 30, homeZ: 10, roamRadius: 10, walkSpeed: 2, fleeSpeed: 6, fleeRadius: 8 },
      0,
      4
    );
    const fox = new FoxBehavior(
      createDummyAsset('fox', ['Idle', 'Walk', 'Trot']),
      { homeX: -10, homeZ: -20, roamRadius: 14, walkSpeed: 2.5, fleeSpeed: 5.5, fleeRadius: 8 },
      0,
      4
    );
    const bird = new BirdBehavior(
      createDummyAsset('bird', ['Perch', 'Fly', 'Land']),
      { homeX: 0, homeZ: 50, roamRadius: 16, walkSpeed: 5, fleeSpeed: 7, fleeRadius: 8 },
      0,
      10
    );

    const entities = [deer, rabbit, fox, bird];
    for (const e of entities) {
      for (let i = 0; i < 10; i++) {
        e.update({ dt: 0.1, playerX: -30, playerZ: 10, terrainHeightAt: flatGround });
      }
      expect(Number.isFinite(e.group.position.x)).toBe(true);
      expect(Number.isFinite(e.group.position.y)).toBe(true);
      expect(Number.isFinite(e.group.position.z)).toBe(true);
      e.dispose();
    }
  });
});

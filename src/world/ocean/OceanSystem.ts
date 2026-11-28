import * as THREE from 'three';
import { WORLD_CONFIG } from '../../config/world/worldConfig';

export class OceanSystem {
  readonly group = new THREE.Group();
  private readonly surfaceMesh: THREE.Mesh;
  private readonly seaBedMesh: THREE.Mesh;
  private readonly surfaceMaterial: THREE.MeshStandardMaterial;
  private readonly waveUniform = { value: 0 };

  constructor() {
    this.group.name = 'OceanSystem';

    // Deep seabed plane so looking down through clear coastal water never hits void
    const bedGeo = new THREE.CircleGeometry(WORLD_CONFIG.oceanRadius, 48);
    bedGeo.rotateX(-Math.PI * 0.5);
    const bedMat = new THREE.MeshStandardMaterial({
      color: 0x0b4c6b,
      roughness: 0.95,
      metalness: 0.0,
    });
    this.seaBedMesh = new THREE.Mesh(bedGeo, bedMat);
    this.seaBedMesh.position.y = -4.6;
    this.group.add(this.seaBedMesh);

    // Stylized ocean surface with gentle PBR vertex wave undulation via onBeforeCompile
    const oceanGeo = new THREE.PlaneGeometry(
      WORLD_CONFIG.oceanRadius * 2,
      WORLD_CONFIG.oceanRadius * 2,
      72,
      72
    );
    oceanGeo.rotateX(-Math.PI * 0.5);

    this.surfaceMaterial = new THREE.MeshStandardMaterial({
      color: 0x1a9bc2,
      roughness: 0.22,
      metalness: 0.08,
      transparent: true,
      opacity: 0.84,
    });

    this.surfaceMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.waveUniform;
      shader.vertexShader =
        `uniform float uTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float wave1 = sin(transformed.x * 0.06 + uTime * 1.3) * 0.16;
          float wave2 = cos(transformed.z * 0.075 - uTime * 1.05) * 0.14;
          transformed.y += wave1 + wave2;
          `
        );
    };

    this.surfaceMesh = new THREE.Mesh(oceanGeo, this.surfaceMaterial);
    this.surfaceMesh.position.y = WORLD_CONFIG.seaLevel;
    this.surfaceMesh.receiveShadow = true;
    this.group.add(this.surfaceMesh);
  }

  update(elapsedTime: number): void {
    this.waveUniform.value = elapsedTime;
  }

  dispose(): void {
    this.surfaceMesh.geometry.dispose();
    this.surfaceMaterial.dispose();
    this.seaBedMesh.geometry.dispose();
    (this.seaBedMesh.material as THREE.Material).dispose();
  }
}

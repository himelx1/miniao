import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  GRAPHICS_PRESETS,
  LIGHTING_CONFIG,
  type GraphicsQuality,
} from '../config/graphics/graphicsConfig';

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class SceneManager {
  readonly scene: THREE.Scene;
  readonly renderer: THREE.WebGLRenderer;
  readonly isSoftwareGl: boolean;

  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly cloudsGroup = new THREE.Group();
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private quality: GraphicsQuality = 'medium';

  constructor(container: HTMLElement, onContextLost?: () => void) {
    this.isSoftwareGl = detectSoftwareWebGL();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(LIGHTING_CONFIG.skyHorizonColor);
    this.scene.fog = new THREE.Fog(
      LIGHTING_CONFIG.fogColor,
      GRAPHICS_PRESETS.medium.fogNear,
      GRAPHICS_PRESETS.medium.fogFar
    );

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = LIGHTING_CONFIG.toneMappingExposure;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    container.appendChild(this.renderer.domElement);

    if (onContextLost) {
      this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        onContextLost();
      });
    }

    // Procedural studio environment reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envTarget.texture;
    pmrem.dispose();

    // Lighting rig: warm key sun + cool hemisphere fill + rim light
    this.hemiLight = new THREE.HemisphereLight(
      LIGHTING_CONFIG.hemiSkyColor,
      LIGHTING_CONFIG.hemiGroundColor,
      LIGHTING_CONFIG.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(
      LIGHTING_CONFIG.sunColor,
      LIGHTING_CONFIG.sunIntensity
    );
    this.sunLight.position.set(
      LIGHTING_CONFIG.sunDirection.x,
      LIGHTING_CONFIG.sunDirection.y,
      LIGHTING_CONFIG.sunDirection.z
    );
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 280;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(
      LIGHTING_CONFIG.rimColor,
      LIGHTING_CONFIG.rimIntensity
    );
    this.rimLight.position.set(-70, 45, -80);
    this.scene.add(this.rimLight);

    this.buildSkyDome();
    this.buildCartoonClouds();
    this.applyQuality(this.quality);
  }

  private buildSkyDome(): void {
    const geo = new THREE.SphereGeometry(980, 24, 16);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const top = new THREE.Color(LIGHTING_CONFIG.skyTopColor);
    const horizon = new THREE.Color(LIGHTING_CONFIG.skyHorizonColor);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 980;
      const t = Math.max(0, Math.min(1, y * 1.45));
      tmp.copy(horizon).lerp(top, Math.pow(t, 0.72));
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    const sky = new THREE.Mesh(geo, mat);
    sky.name = 'SkyDome';
    this.scene.add(sky);
  }

  private buildCartoonClouds(): void {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.0,
      fog: false,
    });
    const puffGeo = new THREE.IcosahedronGeometry(1, 1);

    const cloudSpots = [
      { x: -160, y: 78, z: -140, s: 12 },
      { x: 90, y: 84, z: -190, s: 15 },
      { x: 210, y: 74, z: 30, s: 11 },
      { x: -210, y: 80, z: 110, s: 13 },
      { x: 20, y: 92, z: 220, s: 14 },
      { x: -75, y: 88, z: -260, s: 16 },
    ];

    for (const spot of cloudSpots) {
      const cluster = new THREE.Group();
      cluster.position.set(spot.x, spot.y, spot.z);
      const offsets = [
        [0, 0, 0, 1.0],
        [1.1, -0.2, 0.2, 0.75],
        [-1.05, -0.25, -0.15, 0.72],
        [0.4, 0.35, -0.3, 0.68],
      ];
      for (const [ox, oy, oz, os] of offsets) {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set(ox * spot.s, oy * spot.s, oz * spot.s);
        puff.scale.set(spot.s * os * 1.35, spot.s * os * 0.65, spot.s * os);
        cluster.add(puff);
      }
      this.cloudsGroup.add(cluster);
    }
    this.scene.add(this.cloudsGroup);
  }

  applyQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    const preset = GRAPHICS_PRESETS[quality];

    const pixelRatio = this.isSoftwareGl
      ? 1.0
      : Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio);
    this.renderer.setPixelRatio(pixelRatio);

    const enableShadows = !this.isSoftwareGl && preset.shadowsEnabled;
    this.renderer.shadowMap.enabled = enableShadows;
    this.sunLight.castShadow = enableShadows;

    if (enableShadows) {
      if (
        this.sunLight.shadow.mapSize.width !== preset.shadowMapSize ||
        this.sunLight.shadow.mapSize.height !== preset.shadowMapSize
      ) {
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
        this.sunLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      }
      const d = preset.shadowDistance;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.updateProjectionMatrix();
    }

    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.near = preset.fogNear;
      this.scene.fog.far = preset.fogFar;
    }
  }

  updateLightingTarget(playerX: number, playerZ: number, elapsedTime: number): void {
    this.sunLight.position.set(
      playerX + LIGHTING_CONFIG.sunDirection.x,
      LIGHTING_CONFIG.sunDirection.y,
      playerZ + LIGHTING_CONFIG.sunDirection.z
    );
    this.sunLight.target.position.set(playerX, 0, playerZ);
    this.sunLight.target.updateMatrixWorld();

    this.cloudsGroup.rotation.y = elapsedTime * 0.004;
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.renderer.setSize(w, h);
    this.applyQuality(this.quality);
  }

  render(camera: THREE.Camera): void {
    this.renderer.render(this.scene, camera);
  }

  dispose(): void {
    this.envTarget?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

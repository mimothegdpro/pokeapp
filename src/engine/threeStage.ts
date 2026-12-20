import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getBestRarityRank, isGodPack, TYPE_COLORS } from '../data/sets';
import { SHOP_STATIONS } from '../data/shopData';
import { BattleState, EnergyType, PackSet, PokemonCard, QualityMode, Rarity, ShopStationId } from '../data/types';
import { soundEngine } from './audio';
import {
  renderBoosterBoxToCanvas,
  renderBoosterPackToCanvas,
  renderCardBackToCanvas,
  renderCardFrontToCanvas,
  renderPackFoilBumpMap,
  renderPackFoilRoughnessMap,
} from './cardRenderer';
import { createHoloOverlayMaterial, foilPatternToMode } from './holoShader';
import { createShopWorld, ShopWorldHandle } from './shopWorld';

export type StageMode = 'shop' | 'pack' | 'box' | 'reveal' | 'inspect' | 'battle' | 'hidden';
export type CutscenePhase = 'none' | 'charge' | 'drop' | 'showcase';
export interface CutsceneState {
  active: boolean;
  phase: CutscenePhase;
  card: PokemonCard | null;
  isGodPack: boolean;
}

interface BurstParticle {
  vel: THREE.Vector3;
  pos: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  scale: number;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

interface CardRig {
  group: THREE.Group;
  frontMat: THREE.MeshStandardMaterial;
  frontCanvas: HTMLCanvasElement;
  frontTex: THREE.CanvasTexture;
  holoMat: THREE.ShaderMaterial;
  uid: string;
  targetPos: THREE.Vector3;
  targetRot: THREE.Euler;
  targetScale: number;
  flyingOut?: boolean;
}

const _tmpMat = new THREE.Matrix4();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const _tmpColor = new THREE.Color();
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _currentLook = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _bgStudio = new THREE.Color('#090d16');
const _bgShop = new THREE.Color('#18243d');
const _bgCutscene = new THREE.Color('#020308');
const _cutColor = new THREE.Color();
const _cutOrigin = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createRoundedCardShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function createPillowPlane(w: number, h: number, bulge: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(w, h, 28, 36);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const hw = w / 2;
  const hh = h / 2;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = Math.min(1, Math.abs(x) / hw);
    const ny = Math.min(1, Math.abs(y) / hh);
    // Flat heat-sealed border around top/bottom/sides with a plump foil pillow center
    const ex = Math.max(0, 1 - Math.pow(nx, 3.2));
    const ey = Math.max(0, 1 - Math.pow(ny, 4.4));
    const subtleCrease = Math.sin(nx * 14.0 + ny * 9.0) * 0.004 * (1 - ex * ey);
    const z = Math.cos(nx * Math.PI * 0.5) * Math.cos(ny * Math.PI * 0.5) * bulge * (0.65 + 0.35 * ex * ey) + subtleCrease;
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export class PokeVaultStage {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  private rimLight: THREE.PointLight;
  private flashLight: THREE.PointLight;

  private cardBodyGeo: THREE.ExtrudeGeometry;
  private cardFaceGeo: THREE.PlaneGeometry;
  private cardBackMat: THREE.MeshStandardMaterial;
  private cardEdgeMat: THREE.MeshStandardMaterial;
  private cardBackTex: THREE.CanvasTexture;
  private maxAniso: number;

  private pedestalGroup: THREE.Group;
  private pedestalRing: THREE.Mesh;
  private arenaGroup: THREE.Group;
  private ambientDust: THREE.Points;
  private orbitRing: THREE.Points;

  // Booster Pack 3D Group
  private packGroup: THREE.Group;
  private packTopFlap: THREE.Group;
  private packBodyGroup: THREE.Group;
  private packCanvas: HTMLCanvasElement;
  private packTex: THREE.CanvasTexture;
  private packBumpTex: THREE.CanvasTexture;
  private packRoughTex: THREE.CanvasTexture;
  private packMat: THREE.MeshPhysicalMaterial;
  private currentPackSet: PackSet | null = null;
  private tearState: 'idle' | 'charging' | 'ripping' | 'done' = 'idle';
  private tearProgress = 0;
  private tearLaser: THREE.Mesh;
  private onPackRipComplete: (() => void) | null = null;

  // 3D Booster Display Box Group
  private boxGroup: THREE.Group;
  private boxLidPivot: THREE.Group;
  private boxMiniPacks: THREE.Mesh[] = [];
  private boxFrontCanvas: HTMLCanvasElement;
  private boxFrontTex: THREE.CanvasTexture;
  private boxLidCanvas: HTMLCanvasElement;
  private boxLidTex: THREE.CanvasTexture;
  private boxState: 'idle' | 'opening' | 'open' = 'idle';
  private boxOpenProgress = 0;
  private onBoxOpenComplete: (() => void) | null = null;

  // Reveal & Inspect
  private revealGroup: THREE.Group;
  private revealCards: CardRig[] = [];
  private activeRevealIndex = 0;
  private inspectRig: CardRig | null = null;
  private inspectFlipped = false;

  // Battle Arena
  private battleGroup: THREE.Group;
  private battleRigs = new Map<string, CardRig>();
  private lastHitNonce = -1;
  private shakeIntensity = 0;
  private zoomPunch = 0;

  // Particle burst system
  private burstMesh: THREE.InstancedMesh;
  private burstParticles: BurstParticle[] = [];
  private readonly MAX_PARTICLES = 220;

  // Double shockwave + twin rarity beam
  private shockwaveRing: THREE.Mesh;
  private shockwaveRing2: THREE.Mesh;
  private shockwaveLife = 0;
  private rarityBeam: THREE.Mesh;
  private beamLife = 0;
  private beamColor = new THREE.Color('#fde047');

  // Pointer & touch
  private dragActive = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private targetTiltX = 0;
  private targetTiltY = 0;
  private currentTiltX = 0;
  private currentTiltY = 0;
  private swipeRipAccum = 0;

  private mode: StageMode = 'pack';
  private onCardSwipeNext: (() => void) | null = null;
  private onPackRipRequest: (() => void) | null = null;
  private onBoxOpenRequest: (() => void) | null = null;
  private onShopStationInteract: ((id: ShopStationId) => void) | null = null;
  private onShopNearStation: ((id: ShopStationId | null) => void) | null = null;
  private onShopPlayerMove: ((x: number, z: number, yaw: number) => void) | null = null;
  private lastReportedX = 999;
  private lastReportedZ = 999;
  private lastReportedYaw = 999;
  private poseEmitAccum = 0;

  // Rare Summoning Cutscene state
  private studioBgColor = new THREE.Color('#090d16');
  private cutsceneGroup: THREE.Group;
  private cutsceneRings: THREE.Mesh[] = [];
  private cutsceneCore: THREE.Mesh;
  private cutsceneRaysGroup: THREE.Group;
  private cutscenePhase: CutscenePhase = 'none';
  private cutsceneElapsed = 0;
  private cutsceneChargeDur = 1.25;
  private cutsceneTotalDur = 3.35;
  private cutsceneTier: 1 | 2 | 3 | 4 = 1;
  private cutsceneIsGodPack = false;
  private revealIsGodPack = false;
  private cutsceneDropFired = false;
  private cutsceneCard: PokemonCard | null = null;
  private cutsceneColor = new THREE.Color('#fde047');
  private cutsceneParticleAccum = 0;
  private onCutsceneChange: ((state: CutsceneState) => void) | null = null;

  // Walkable 3D Shop World state
  private shopWorld: ShopWorldHandle;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private shopPlayerX = 0;
  private shopPlayerZ = 4.6;
  private shopYaw = 0;
  private shopPitch = -0.04;
  private shopMoveX = 0;
  private shopMoveY = 0;
  private shopKeys = new Set<string>();
  private shopWalkTarget: { x: number; z: number; openStation?: ShopStationId } | null = null;
  private shopNearStationId: ShopStationId | null = null;
  private shopStepAccum = 0;
  private qualityMode: QualityMode = 'auto';

  constructor(container: HTMLElement) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareGl();

    this.scene = new THREE.Scene();
    this.scene.background = this.studioBgColor;
    this.scene.fog = new THREE.FogExp2('#090d16', 0.036);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 150);
    this.camera.position.set(0, 0.8, 7.6);
    _currentLook.set(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(w, h);
    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight('#cfe3ff', '#1e293b', 0.95);
    this.hemiLight = hemi;
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff5e4', 1.9);
    this.keyLight = keyLight;
    keyLight.position.set(4.5, 7.5, 6.2);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -6;
      keyLight.shadow.camera.right = 6;
      keyLight.shadow.camera.top = 6;
      keyLight.shadow.camera.bottom = -6;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#7dd3fc', 0.62);
    fillLight.position.set(-5.5, 2.5, 3.5);
    this.scene.add(fillLight);

    this.rimLight = new THREE.PointLight('#fbbf24', 9, 18, 1.7);
    this.rimLight.position.set(0, 1.6, -3.2);
    this.scene.add(this.rimLight);

    this.flashLight = new THREE.PointLight('#ffffff', 0, 18, 1.4);
    this.flashLight.position.set(0, 0.8, 2.8);
    this.scene.add(this.flashLight);

    // Card geometries
    const shape = createRoundedCardShape(2.5, 3.5, 0.14);
    this.cardBodyGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    this.cardBodyGeo.center();
    this.cardFaceGeo = new THREE.PlaneGeometry(2.48, 3.48);

    const backCanvas = document.createElement('canvas');
    renderCardBackToCanvas(backCanvas);
    this.cardBackTex = new THREE.CanvasTexture(backCanvas);
    this.cardBackTex.colorSpace = THREE.SRGBColorSpace;
    this.cardBackTex.anisotropy = this.maxAniso;

    this.cardBackMat = new THREE.MeshStandardMaterial({
      map: this.cardBackTex,
      roughness: 0.36,
      metalness: 0.14,
    });
    this.cardEdgeMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.55,
      metalness: 0.08,
    });

    const ped = this.buildPedestal();
    this.pedestalGroup = ped.group;
    this.pedestalRing = ped.ring;
    this.scene.add(this.pedestalGroup);

    this.arenaGroup = this.buildBattleArena();
    this.arenaGroup.visible = false;
    this.scene.add(this.arenaGroup);

    this.ambientDust = this.buildAmbientDust();
    this.scene.add(this.ambientDust);

    this.orbitRing = this.buildOrbitSparkles();
    this.orbitRing.visible = false;
    this.scene.add(this.orbitRing);

    // 3D Booster Pack with PBR brushed-foil bump & roughness maps (linear color space!)
    this.packCanvas = document.createElement('canvas');
    this.packTex = new THREE.CanvasTexture(this.packCanvas);
    this.packTex.colorSpace = THREE.SRGBColorSpace;
    this.packTex.anisotropy = this.maxAniso;

    const packBumpCanvas = document.createElement('canvas');
    renderPackFoilBumpMap(packBumpCanvas);
    this.packBumpTex = new THREE.CanvasTexture(packBumpCanvas);
    this.packBumpTex.colorSpace = THREE.NoColorSpace;
    this.packBumpTex.anisotropy = this.maxAniso;

    const packRoughCanvas = document.createElement('canvas');
    renderPackFoilRoughnessMap(packRoughCanvas);
    this.packRoughTex = new THREE.CanvasTexture(packRoughCanvas);
    this.packRoughTex.colorSpace = THREE.NoColorSpace;
    this.packRoughTex.anisotropy = this.maxAniso;

    this.packMat = new THREE.MeshPhysicalMaterial({
      map: this.packTex,
      bumpMap: this.packBumpTex,
      bumpScale: 0.085,
      roughnessMap: this.packRoughTex,
      metalness: 0.82,
      roughness: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
    });
    const packBuilt = this.buildBoosterPack();
    this.packGroup = packBuilt.root;
    this.packTopFlap = packBuilt.topFlap;
    this.packBodyGroup = packBuilt.bodyGroup;
    this.tearLaser = packBuilt.tearLaser;
    this.scene.add(this.packGroup);

    // 3D Booster Display Box
    this.boxFrontCanvas = document.createElement('canvas');
    this.boxFrontTex = new THREE.CanvasTexture(this.boxFrontCanvas);
    this.boxFrontTex.colorSpace = THREE.SRGBColorSpace;
    this.boxFrontTex.anisotropy = this.maxAniso;

    this.boxLidCanvas = document.createElement('canvas');
    this.boxLidTex = new THREE.CanvasTexture(this.boxLidCanvas);
    this.boxLidTex.colorSpace = THREE.SRGBColorSpace;
    this.boxLidTex.anisotropy = this.maxAniso;

    const boxBuilt = this.buildBoosterBox();
    this.boxGroup = boxBuilt.root;
    this.boxLidPivot = boxBuilt.lidPivot;
    this.boxMiniPacks = boxBuilt.miniPacks;
    this.boxGroup.visible = false;
    this.scene.add(this.boxGroup);

    this.revealGroup = new THREE.Group();
    this.scene.add(this.revealGroup);

    this.battleGroup = new THREE.Group();
    this.battleGroup.visible = false;
    this.scene.add(this.battleGroup);

    // Walkable 3D Card Shop World
    this.shopWorld = createShopWorld(this.maxAniso);
    this.shopWorld.group.visible = false;
    this.scene.add(this.shopWorld.group);

    // Instanced particle bursts
    const pGeo = new THREE.OctahedronGeometry(0.085, 0);
    const pMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.burstMesh = new THREE.InstancedMesh(pGeo, pMat, this.MAX_PARTICLES);
    this.burstMesh.frustumCulled = false;
    this.burstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.burstParticles.push({
        vel: new THREE.Vector3(),
        pos: new THREE.Vector3(0, -100, 0),
        rot: new THREE.Euler(),
        rotVel: new THREE.Vector3(),
        scale: 0,
        life: 0,
        maxLife: 1,
        color: new THREE.Color('#ffffff'),
      });
      _tmpMat.makeScale(0, 0, 0);
      this.burstMesh.setMatrixAt(i, _tmpMat);
      this.burstMesh.setColorAt(i, _tmpColor.set('#ffffff'));
    }
    this.burstMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.burstMesh);

    // Double Shockwave Rings
    const ringGeo = new THREE.RingGeometry(0.92, 1.18, 48);
    this.shockwaveRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: '#fde047',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.shockwaveRing.visible = false;
    this.scene.add(this.shockwaveRing);

    this.shockwaveRing2 = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: '#67e8f9',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.shockwaveRing2.visible = false;
    this.scene.add(this.shockwaveRing2);

    // Rarity Light Beam
    const beamGeo = new THREE.CylinderGeometry(1.15, 2.5, 14, 24, 1, true);
    this.rarityBeam = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({
        color: '#fde047',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.rarityBeam.visible = false;
    this.scene.add(this.rarityBeam);

    // Rare-Card Summoning Cutscene 3D Rig (Vortex rings + Energy core + Starburst light rays)
    this.cutsceneGroup = new THREE.Group();
    this.cutsceneGroup.position.set(0, 0.15, 0.15);
    this.cutsceneGroup.visible = false;
    this.scene.add(this.cutsceneGroup);

    const vortexRadii = [1.45, 2.05, 2.65];
    vortexRadii.forEach((radius, idx) => {
      const geo = new THREE.TorusGeometry(radius, 0.032 - idx * 0.005, 10, 64);
      const mat = new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.set(idx * 0.52, idx * 0.38, 0);
      this.cutsceneRings.push(mesh);
      this.cutsceneGroup.add(mesh);
    });

    this.cutsceneCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.42, 0),
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.cutsceneCore.position.z = 0.2;
    this.cutsceneGroup.add(this.cutsceneCore);

    this.cutsceneRaysGroup = new THREE.Group();
    this.cutsceneRaysGroup.position.z = -0.35;
    this.cutsceneRaysGroup.visible = false;
    const rayGeo = new THREE.PlaneGeometry(0.42, 6.2);
    rayGeo.translate(0, 3.1, 0);
    const rayCount = 12;
    for (let i = 0; i < rayCount; i++) {
      const rayMat = new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ray = new THREE.Mesh(rayGeo, rayMat);
      ray.rotation.z = (i / rayCount) * Math.PI * 2;
      ray.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.22;
      this.cutsceneRaysGroup.add(ray);
    }
    this.cutsceneGroup.add(this.cutsceneRaysGroup);

    this.bindEvents();
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.tick();
  }

  private buildPedestal(): { group: THREE.Group; ring: THREE.Mesh } {
    const g = new THREE.Group();
    g.position.set(0, -2.55, 0);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(3.45, 3.9, 0.36, 48),
      new THREE.MeshStandardMaterial({ color: '#141c2b', roughness: 0.72, metalness: 0.28 })
    );
    base.receiveShadow = true;
    g.add(base);

    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(3.47, 0.048, 12, 64),
      new THREE.MeshStandardMaterial({ color: '#d4a34a', roughness: 0.26, metalness: 0.94 })
    );
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.16;
    g.add(trim);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.05, 2.15, 64),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.36, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.19;
    g.add(ring);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(2.0, 32),
      new THREE.MeshBasicMaterial({ color: '#020617', transparent: true, opacity: 0.56, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.2;
    g.add(shadow);

    return { group: g, ring };
  }

  private buildBattleArena(): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0, -1.3, 0);
    const matGeo = new THREE.BoxGeometry(11.6, 0.22, 8.2);
    const matCanvas = document.createElement('canvas');
    matCanvas.width = 1024;
    matCanvas.height = 720;
    const ctx = matCanvas.getContext('2d');
    if (ctx) {
      const bg = ctx.createLinearGradient(0, 0, 0, 720);
      bg.addColorStop(0, '#0f172a');
      bg.addColorStop(0.5, '#172236');
      bg.addColorStop(1, '#0f172a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1024, 720);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.48)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(40, 360);
      ctx.lineTo(984, 360);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.4)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(512, 360, 88, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(15,23,42,0.9)';
      ctx.beginPath();
      ctx.arc(512, 360, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.25)';
      ctx.lineWidth = 3;
      ctx.strokeRect(436, 150, 152, 185);
      ctx.strokeRect(436, 385, 152, 185);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
      ctx.setLineDash([8, 8]);
      ctx.strokeRect(190, 26, 644, 108);
      ctx.strokeRect(190, 586, 644, 108);
      ctx.setLineDash([]);
    }
    const matTex = new THREE.CanvasTexture(matCanvas);
    matTex.colorSpace = THREE.SRGBColorSpace;
    matTex.anisotropy = this.maxAniso;
    const matTop = new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.78, metalness: 0.12 });
    const matSide = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.6, metalness: 0.3 });
    const table = new THREE.Mesh(matGeo, [matSide, matSide, matTop, matSide, matSide, matSide]);
    table.receiveShadow = true;
    g.add(table);

    const railMat = new THREE.MeshStandardMaterial({ color: '#c89a45', roughness: 0.3, metalness: 0.88 });
    const railH = 0.28;
    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(11.84, railH, 0.14), railMat);
    frontRail.position.set(0, 0.04, 4.15);
    const backRail = frontRail.clone();
    backRail.position.z = -4.15;
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, railH, 8.44), railMat);
    leftRail.position.set(-5.85, 0.04, 0);
    const rightRail = leftRail.clone();
    rightRail.position.x = 5.85;
    g.add(frontRail, backRail, leftRail, rightRail);
    return g;
  }

  private buildAmbientDust(): THREE.Points {
    const count = 110;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 18;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 11;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 10 - 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: '#fde68a',
        size: 0.06,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
  }

  private buildOrbitSparkles(): THREE.Points {
    const count = 42;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const r = 2.25 + (i % 3) * 0.25;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = (Math.sin(i * 2.1) * 1.15);
      positions[i * 3 + 2] = Math.sin(a) * r * 0.55;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: '#fde047',
        size: 0.14,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
  }

  private buildBoosterPack() {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    const topFlap = new THREE.Group();

    const frontGeo = createPillowPlane(2.38, 3.65, 0.24);
    const backGeo = createPillowPlane(2.38, 3.65, 0.24);
    const frontMesh = new THREE.Mesh(frontGeo, this.packMat);
    frontMesh.position.z = 0.01;
    frontMesh.castShadow = true;

    const backFoilMat = new THREE.MeshPhysicalMaterial({
      color: '#1e293b',
      bumpMap: this.packBumpTex,
      bumpScale: 0.075,
      roughnessMap: this.packRoughTex,
      metalness: 0.88,
      roughness: 1.0,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    });
    const backMesh = new THREE.Mesh(backGeo, backFoilMat);
    backMesh.rotation.y = Math.PI;
    backMesh.position.z = -0.01;
    backMesh.castShadow = true;

    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 3.55, 0.04),
      new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.9, roughness: 0.2 })
    );
    fin.position.set(0, 0, -0.25);

    const botCrimp = new THREE.Mesh(
      new THREE.BoxGeometry(2.44, 0.28, 0.06),
      new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        bumpMap: this.packBumpTex,
        bumpScale: 0.06,
        metalness: 0.94,
        roughness: 0.2,
      })
    );
    botCrimp.position.y = -1.94;

    const sideRimMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      metalness: 0.92,
      roughness: 0.24,
    });
    const leftSeal = new THREE.Mesh(new THREE.BoxGeometry(0.055, 3.68, 0.036), sideRimMat);
    leftSeal.position.set(-1.19, 0, 0);
    const rightSeal = leftSeal.clone();
    rightSeal.position.x = 1.19;

    bodyGroup.add(frontMesh, backMesh, fin, botCrimp, leftSeal, rightSeal);

    const topCrimp = new THREE.Mesh(
      new THREE.BoxGeometry(2.44, 0.34, 0.065),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.95, roughness: 0.2 })
    );
    topCrimp.position.y = 0.17;
    const teethMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.95, roughness: 0.25 });
    for (let i = -9; i <= 9; i++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.1, 3), teethMat);
      tooth.position.set(i * 0.125, 0.36, 0);
      topFlap.add(tooth);
    }
    topFlap.add(topCrimp);
    topFlap.position.set(0, 1.82, 0);

    const tearLaser = new THREE.Mesh(
      new THREE.BoxGeometry(2.75, 0.11, 0.28),
      new THREE.MeshBasicMaterial({
        color: '#fef08a',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    tearLaser.position.set(0, 1.82, 0.12);

    root.add(bodyGroup, topFlap, tearLaser);
    return { root, topFlap, bodyGroup, tearLaser };
  }

  private buildBoosterBox() {
    const root = new THREE.Group();
    root.position.set(0, -0.35, 0);

    const sideMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.45, metalness: 0.45 });
    const frontMat = new THREE.MeshPhysicalMaterial({
      map: this.boxFrontTex,
      roughness: 0.28,
      metalness: 0.35,
      clearcoat: 0.7,
    });
    const lidTopMat = new THREE.MeshPhysicalMaterial({
      map: this.boxLidTex,
      roughness: 0.24,
      metalness: 0.45,
      clearcoat: 0.8,
    });

    // Box outer walls (hollow display box)
    const wallT = 0.12;
    const w = 3.9;
    const h = 1.95;
    const d = 2.6;

    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, wallT, d), sideMat);
    floor.position.y = -h / 2;
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, wallT), frontMat);
    frontWall.position.set(0, 0, d / 2 - wallT / 2);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, wallT), sideMat);
    backWall.position.set(0, 0, -d / 2 + wallT / 2);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, d), sideMat);
    leftWall.position.set(-w / 2 + wallT / 2, 0, 0);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, d), sideMat);
    rightWall.position.set(w / 2 - wallT / 2, 0, 0);

    root.add(floor, frontWall, backWall, leftWall, rightWall);

    // 6 nested miniature booster packs inside display box!
    const miniPacks: THREE.Mesh[] = [];
    const miniGeo = new THREE.BoxGeometry(0.18, 1.9, 1.6);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(miniGeo, [sideMat, sideMat, sideMat, sideMat, this.packMat, sideMat]);
      m.position.set((i - 2.5) * 0.48, 0.05, 0);
      m.rotation.y = Math.PI / 2;
      root.add(m);
      miniPacks.push(m);
    }

    // Hinged top lid pivoting at back top edge
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, h / 2, -d / 2);
    const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), [
      sideMat, sideMat, lidTopMat, sideMat, sideMat, sideMat,
    ]);
    lidMesh.position.set(0, 0.06, d / 2);
    lidPivot.add(lidMesh);
    root.add(lidPivot);

    return { root, lidPivot, miniPacks };
  }

  private createCardRig(card: PokemonCard): CardRig {
    const group = new THREE.Group();

    const bodyMesh = new THREE.Mesh(this.cardBodyGeo, this.cardEdgeMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    const frontCanvas = document.createElement('canvas');
    const frontTex = new THREE.CanvasTexture(frontCanvas);
    frontTex.colorSpace = THREE.SRGBColorSpace;
    frontTex.anisotropy = this.maxAniso;

    const redraw = () => {
      renderCardFrontToCanvas(frontCanvas, card, () => {
        if (!this.disposed) {
          renderCardFrontToCanvas(frontCanvas, card);
          frontTex.needsUpdate = true;
        }
      });
      frontTex.needsUpdate = true;
    };
    redraw();

    const frontMat = new THREE.MeshStandardMaterial({
      map: frontTex,
      roughness: card.foilPattern === 'none' ? 0.42 : 0.2,
      metalness:
        card.foilPattern === 'gold'
          ? 0.62
          : card.foilPattern === 'prismatic' || card.foilPattern === 'rainbow' || card.foilPattern === 'galaxy'
          ? 0.48
          : card.foilPattern === 'none'
          ? 0.05
          : 0.28,
    });

    const frontMesh = new THREE.Mesh(this.cardFaceGeo, frontMat);
    frontMesh.position.z = 0.025;
    group.add(frontMesh);

    const backMesh = new THREE.Mesh(this.cardFaceGeo, this.cardBackMat);
    backMesh.rotation.y = Math.PI;
    backMesh.position.z = -0.025;
    group.add(backMesh);

    const holoMat = createHoloOverlayMaterial(foilPatternToMode(card.foilPattern));
    const holoMesh = new THREE.Mesh(this.cardFaceGeo, holoMat);
    holoMesh.position.z = 0.032;
    group.add(holoMesh);

    return {
      group,
      frontMat,
      frontCanvas,
      frontTex,
      holoMat,
      uid: card.uid,
      targetPos: new THREE.Vector3(),
      targetRot: new THREE.Euler(),
      targetScale: 1,
    };
  }

  private disposeCardRig(rig: CardRig) {
    rig.frontTex.dispose();
    rig.frontMat.dispose();
    rig.holoMat.dispose();
    if (rig.group.parent) rig.group.parent.remove(rig.group);
  }

  public spawnBurst(
    colorHex: string,
    origin: THREE.Vector3,
    count = 65,
    power = 4.4,
    showBeam = false,
    doubleRing = false
  ) {
    const col = new THREE.Color(colorHex);
    let spawned = 0;
    for (let i = 0; i < this.MAX_PARTICLES && spawned < count; i++) {
      const p = this.burstParticles[i];
      if (p.life <= 0) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI - Math.PI / 2;
        const speed = (0.35 + Math.random() * 1.05) * power;
        p.pos.copy(origin);
        p.vel.set(
          Math.cos(theta) * Math.cos(phi) * speed,
          Math.sin(phi) * speed + 1.5,
          Math.sin(theta) * Math.cos(phi) * speed * 0.72
        );
        p.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        p.rotVel.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
        p.scale = 0.7 + Math.random() * 1.25;
        p.maxLife = 0.7 + Math.random() * 0.85;
        p.life = p.maxLife;
        if (doubleRing) {
          p.color.setHSL(Math.random(), 0.9, 0.65);
        } else {
          p.color.copy(col).offsetHSL((Math.random() - 0.5) * 0.14, 0.1, (Math.random() - 0.5) * 0.14);
        }
        this.burstMesh.setColorAt(i, p.color);
        spawned++;
      }
    }
    if (this.burstMesh.instanceColor) this.burstMesh.instanceColor.needsUpdate = true;

    this.shockwaveRing.visible = true;
    this.shockwaveRing.position.copy(origin);
    this.shockwaveRing.scale.setScalar(0.3);
    (this.shockwaveRing.material as THREE.MeshBasicMaterial).color.copy(col);
    this.shockwaveLife = doubleRing ? 0.95 : 0.65;

    if (doubleRing) {
      this.shockwaveRing2.visible = true;
      this.shockwaveRing2.position.copy(origin);
      this.shockwaveRing2.scale.setScalar(0.15);
      (this.shockwaveRing2.material as THREE.MeshBasicMaterial).color.set('#ffffff');
    }

    this.flashLight.color.copy(col);
    this.flashLight.intensity = doubleRing ? 36 : showBeam ? 24 : 12;

    if (showBeam) {
      this.rarityBeam.visible = true;
      this.rarityBeam.position.set(origin.x, origin.y + 1.2, origin.z - 0.9);
      this.beamColor.copy(col);
      (this.rarityBeam.material as THREE.MeshBasicMaterial).color.copy(col);
      this.beamLife = doubleRing ? 2.1 : 1.4;
    }
  }

  private getRarityBurstInfo(rarity: Rarity) {
    switch (rarity) {
      case 'Galaxy Secret':
        return { color: '#a855f7', count: 190, beam: true, doubleRing: true, shake: 0.25, zoom: 0.9, orbit: true };
      case 'Prismatic Tera':
        return { color: '#67e8f9', count: 175, beam: true, doubleRing: true, shake: 0.22, zoom: 0.78, orbit: true };
      case 'Rainbow Rare':
        return { color: '#f472b6', count: 165, beam: true, doubleRing: true, shake: 0.2, zoom: 0.72, orbit: true };
      case 'Hyper Rare':
        return { color: '#fde047', count: 150, beam: true, doubleRing: true, shake: 0.18, zoom: 0.62, orbit: true };
      case 'Illustration Rare':
        return { color: '#f472b6', count: 115, beam: true, doubleRing: false, shake: 0.14, zoom: 0.35, orbit: true };
      case 'Ultra Rare':
        return { color: '#c084fc', count: 90, beam: true, doubleRing: false, shake: 0.1, zoom: 0.2, orbit: false };
      case 'Holo Rare':
        return { color: '#38bdf8', count: 55, beam: false, doubleRing: false, shake: 0.04, zoom: 0, orbit: false };
      case 'Reverse Holo':
        return { color: '#67e8f9', count: 35, beam: false, doubleRing: false, shake: 0, zoom: 0, orbit: false };
      default:
        return { color: '#94a3b8', count: 0, beam: false, doubleRing: false, shake: 0, zoom: 0, orbit: false };
    }
  }

  // ─── Public API ──────────────────────────────────────────────────────────

  public setCallbacks(opts: {
    onPackRipRequest?: () => void;
    onCardSwipeNext?: () => void;
    onBoxOpenRequest?: () => void;
    onShopStationInteract?: (id: ShopStationId) => void;
    onShopNearStation?: (id: ShopStationId | null) => void;
    onShopPlayerMove?: (x: number, z: number, yaw: number) => void;
    onCutsceneChange?: (state: CutsceneState) => void;
  }) {
    this.onPackRipRequest = opts.onPackRipRequest ?? null;
    this.onCardSwipeNext = opts.onCardSwipeNext ?? null;
    this.onBoxOpenRequest = opts.onBoxOpenRequest ?? null;
    this.onShopStationInteract = opts.onShopStationInteract ?? null;
    this.onShopNearStation = opts.onShopNearStation ?? null;
    this.onShopPlayerMove = opts.onShopPlayerMove ?? null;
    this.onCutsceneChange = opts.onCutsceneChange ?? null;
  }

  public setQualityMode(mode: QualityMode) {
    this.qualityMode = mode;
    this.applyQualityPixelRatio();
  }

  private applyQualityPixelRatio() {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.ambientDust.visible = true;
      return;
    }
    const isMobile = window.innerWidth < 768 || navigator.maxTouchPoints > 0;
    const dpr = window.devicePixelRatio || 1;
    if (this.qualityMode === 'eco') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.ambientDust.visible = false;
    } else if (this.qualityMode === 'high') {
      this.renderer.setPixelRatio(Math.min(dpr, 2));
      this.renderer.shadowMap.enabled = true;
      this.ambientDust.visible = true;
    } else {
      // 'auto': silky smooth phone-friendly DPR + shadows
      this.renderer.setPixelRatio(Math.min(dpr, isMobile ? 1.35 : 1.75));
      this.renderer.shadowMap.enabled = !isMobile;
      this.ambientDust.visible = !isMobile;
    }
  }

  public setShopMoveInput(x: number, y: number) {
    this.shopMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.shopMoveY = THREE.MathUtils.clamp(y, -1, 1);
    if (Math.hypot(x, y) > 0.12) {
      this.shopWalkTarget = null;
      this.shopWorld.setWalkMarker(0, 0, false);
    }
  }

  public resetShopCamera() {
    this.shopPlayerX = 0;
    this.shopPlayerZ = 4.6;
    this.shopYaw = 0;
    this.shopPitch = -0.04;
    this.shopWalkTarget = null;
    this.shopWorld.setWalkMarker(0, 0, false);
    this.emitShopPose(true);
  }

  public teleportToCityPlaza() {
    this.shopPlayerX = 0;
    this.shopPlayerZ = 10.6;
    this.shopYaw = Math.PI;
    this.shopPitch = -0.05;
    this.shopWalkTarget = null;
    this.shopWorld.setWalkMarker(0, 0, false);
    this.emitShopPose(true);
  }

  private emitShopPose(force = false) {
    if (!this.onShopPlayerMove) return;
    if (
      force ||
      Math.hypot(this.shopPlayerX - this.lastReportedX, this.shopPlayerZ - this.lastReportedZ) > 0.14 ||
      Math.abs(this.shopYaw - this.lastReportedYaw) > 0.08
    ) {
      this.lastReportedX = this.shopPlayerX;
      this.lastReportedZ = this.shopPlayerZ;
      this.lastReportedYaw = this.shopYaw;
      this.onShopPlayerMove(this.shopPlayerX, this.shopPlayerZ, this.shopYaw);
    }
  }

  public walkToShopStation(id: ShopStationId, openOnArrive = false) {
    const st = SHOP_STATIONS.find((s) => s.id === id);
    if (!st) return;
    this.shopWalkTarget = {
      x: st.spotX,
      z: st.spotZ,
      openStation: openOnArrive ? id : undefined,
    };
    this.shopWorld.setWalkMarker(st.spotX, st.spotZ, true);
  }

  public triggerShopWheelSpin() {
    this.shopWorld.spinWheelVisual(3.4);
  }

  public setMode(mode: StageMode) {
    if (mode === 'reveal' && this.mode === 'reveal' && this.cutscenePhase !== 'none') {
      return;
    }
    this.mode = mode;
    const isShop = mode === 'shop';
    this.shopWorld.group.visible = isShop;
    this.packGroup.visible = mode === 'pack';
    this.boxGroup.visible = mode === 'box';
    this.revealGroup.visible = mode === 'reveal' || mode === 'inspect';
    this.pedestalGroup.visible = mode === 'pack' || mode === 'box' || mode === 'reveal' || mode === 'inspect';
    this.arenaGroup.visible = mode === 'battle';
    this.battleGroup.visible = mode === 'battle';
    this.ambientDust.visible = !isShop && this.qualityMode !== 'eco';

    if (mode !== 'reveal' && mode !== 'inspect') {
      this.abortCutscene();
    }
    if (mode !== 'reveal') {
      this.clearRevealCards();
      this.revealIsGodPack = false;
    }

    this.scene.background = isShop ? _bgShop : this.studioBgColor;
    if (!isShop) {
      this.studioBgColor.copy(_bgStudio);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(isShop ? _bgShop : _bgStudio);
      this.scene.fog.density = isShop ? 0.013 : 0.036;
    }
    this.hemiLight.intensity = isShop ? 1.25 : 0.95;
    this.keyLight.intensity = isShop ? 1.65 : 1.9;
    this.rimLight.visible = !isShop;
    this.rimLight.intensity = 9;

    if (mode !== 'inspect' && mode !== 'reveal') {
      this.orbitRing.visible = false;
    }
    if (mode !== 'inspect' && this.inspectRig) {
      this.disposeCardRig(this.inspectRig);
      this.inspectRig = null;
    }
    if (isShop) {
      this.shopNearStationId = null;
      this.updateShopNearStation();
    } else {
      this.shopKeys.clear();
      this.shopMoveX = 0;
      this.shopMoveY = 0;
      this.shopWalkTarget = null;
    }
    this.targetTiltX = 0;
    this.targetTiltY = 0;
  }

  private resolveShopPosition(nx: number, nz: number): [number, number] {
    const pad = 0.55;
    let x = THREE.MathUtils.clamp(nx, this.shopWorld.bounds.minX, this.shopWorld.bounds.maxX);
    let z = THREE.MathUtils.clamp(nz, this.shopWorld.bounds.minZ, this.shopWorld.bounds.maxZ);
    for (const c of this.shopWorld.colliders) {
      if (x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad) {
        const dxLeft = Math.abs(x - (c.minX - pad));
        const dxRight = Math.abs((c.maxX + pad) - x);
        const dzFront = Math.abs(z - (c.minZ - pad));
        const dzBack = Math.abs((c.maxZ + pad) - z);
        const m = Math.min(dxLeft, dxRight, dzFront, dzBack);
        if (m === dxLeft) x = c.minX - pad;
        else if (m === dxRight) x = c.maxX + pad;
        else if (m === dzFront) z = c.minZ - pad;
        else z = c.maxZ + pad;
      }
    }
    return [x, z];
  }

  private updateShopNearStation() {
    let best: ShopStationId | null = null;
    let bestDist = Infinity;
    for (const st of SHOP_STATIONS) {
      const reach = st.zone === 'city' ? 3.35 : 2.65;
      const d = Math.hypot(this.shopPlayerX - st.spotX, this.shopPlayerZ - st.spotZ);
      if (d < reach && d < bestDist) {
        bestDist = d;
        best = st.id;
      }
    }
    if (best !== this.shopNearStationId) {
      this.shopNearStationId = best;
      this.onShopNearStation?.(best);
    }
  }

  public setPackSet(set: PackSet) {
    this.currentPackSet = set;
    this.tearState = 'idle';
    this.tearProgress = 0;
    this.packGroup.position.set(0, 0.1, 0);
    this.packGroup.rotation.set(0, 0, 0);
    this.packBodyGroup.position.set(0, 0, 0);
    this.packBodyGroup.rotation.set(0, 0, 0);
    this.packTopFlap.position.set(0, 1.82, 0);
    this.packTopFlap.rotation.set(0, 0, 0);
    (this.tearLaser.material as THREE.MeshBasicMaterial).opacity = 0;

    this.boxState = 'idle';
    this.boxOpenProgress = 0;
    this.boxLidPivot.rotation.set(0, 0, 0);
    this.boxMiniPacks.forEach((m, i) => {
      m.position.set((i - 2.5) * 0.48, 0.05, 0);
      m.rotation.set(0, Math.PI / 2, 0);
    });

    this.rimLight.color.set(set.accentColor);
    (this.pedestalRing.material as THREE.MeshBasicMaterial).color.set(set.accentColor);

    renderBoosterPackToCanvas(this.packCanvas, set, () => {
      if (!this.disposed && this.currentPackSet?.id === set.id) {
        renderBoosterPackToCanvas(this.packCanvas, set);
        this.packTex.needsUpdate = true;
      }
    });
    this.packTex.needsUpdate = true;

    renderBoosterBoxToCanvas(this.boxFrontCanvas, set, 'front', () => {
      if (!this.disposed && this.currentPackSet?.id === set.id) {
        renderBoosterBoxToCanvas(this.boxFrontCanvas, set, 'front');
        this.boxFrontTex.needsUpdate = true;
      }
    });
    this.boxFrontTex.needsUpdate = true;

    renderBoosterBoxToCanvas(this.boxLidCanvas, set, 'lid');
    this.boxLidTex.needsUpdate = true;
  }

  public triggerPackRip(onComplete: () => void, packCount = 1) {
    if (this.tearState !== 'idle') return;
    this.tearState = 'charging';
    this.tearProgress = 0;
    this.onPackRipComplete = onComplete;
    soundEngine.playPackTear();
    this.shakeIntensity = Math.min(0.24, 0.09 + packCount * 0.015);
    const color = this.currentPackSet?.accentColor ?? '#fbbf24';
    const burstCount = Math.min(220, 95 + (packCount - 1) * 14);
    this.spawnBurst(color, new THREE.Vector3(0, 1.8, 0.35), burstCount, 5.4, true, packCount >= 3);
  }

  public triggerBoxOpen(onComplete: () => void) {
    if (this.boxState !== 'idle') return;
    this.boxState = 'opening';
    this.boxOpenProgress = 0;
    this.onBoxOpenComplete = onComplete;
    soundEngine.playBoxOpen();
    this.shakeIntensity = 0.12;
    this.spawnBurst(this.currentPackSet?.accentColor ?? '#fde047', new THREE.Vector3(0, 0.8, 0.4), 120, 5.5, true, true);
  }

  public showRevealCards(cards: PokemonCard[], startIndex = 0, opts?: { isGodPack?: boolean }) {
    this.clearRevealCards();
    this.setMode('reveal');
    this.activeRevealIndex = startIndex;
    this.revealIsGodPack = Boolean(opts?.isGodPack ?? isGodPack(cards));

    cards.forEach((card, i) => {
      const rig = this.createCardRig(card);
      const offset = i - startIndex;
      // Launch upward from center with dramatic fan
      rig.group.position.set(0, -1.6 + offset * 0.1, -offset * 0.18 - 0.5);
      rig.group.rotation.set(0.25, Math.PI * 0.15, offset * 0.08);
      rig.targetPos.set(
        offset < 0 ? -7 : offset * 0.04,
        0.05 - Math.max(0, offset) * 0.014,
        -Math.max(0, offset) * 0.085
      );
      rig.targetRot.set(0, 0, offset > 0 ? Math.sin(i * 1.7) * 0.042 : 0);
      rig.targetScale = offset === 0 ? 1.1 : 0.98;
      this.revealGroup.add(rig.group);
      this.revealCards.push(rig);
    });

    if (cards[startIndex]) {
      if (startIndex === 0 && this.revealIsGodPack) {
        this.startGodPackCutscene(cards[0]);
      } else {
        this.onRevealHighlight(cards[startIndex]);
      }
    }
  }

  public advanceRevealCard(index: number, cards: PokemonCard[]) {
    if (this.revealCards.length === 0) return;
    this.activeRevealIndex = index;

    this.revealCards.forEach((rig, i) => {
      if (i < index) {
        if (!rig.flyingOut) {
          rig.flyingOut = true;
          rig.targetPos.set(i % 2 === 0 ? -7.5 : 7.5, 1.3, 1.9);
          rig.targetRot.set(0.25, i % 2 === 0 ? -1.4 : 1.4, i % 2 === 0 ? 0.55 : -0.55);
          rig.targetScale = 0.72;
        }
      } else {
        rig.flyingOut = false;
        const offset = i - index;
        rig.targetPos.set(offset * 0.035, 0.05 - offset * 0.012, -offset * 0.085);
        rig.targetRot.set(0, 0, offset > 0 ? Math.sin(i * 1.7) * 0.04 : 0);
        rig.targetScale = offset === 0 ? 1.12 : 0.98;
        if (offset === 0) {
          // Dramatic spin-in flourish on card reveal!
          rig.group.rotation.y = Math.PI * 0.85;
        }
      }
    });

    if (cards[index]) {
      this.onRevealHighlight(cards[index]);
    }
  }

  private onRevealHighlight(card: PokemonCard) {
    const rank = getBestRarityRank(card.rarity);
    if (!this.revealIsGodPack && rank >= 5) {
      this.startRareCutscene(card, rank);
      return;
    }

    this.abortCutscene();
    const info = this.getRarityBurstInfo(card.rarity);
    const tint = info.doubleRing ? info.color : TYPE_COLORS[card.type].primary;
    this.rimLight.color.set(tint);
    (this.pedestalRing.material as THREE.MeshBasicMaterial).color.set(tint);
    this.orbitRing.visible = info.orbit;
    (this.orbitRing.material as THREE.PointsMaterial).color.set(info.color);
    soundEngine.playReveal(card.rarity);
    if (info.count > 0) {
      this.spawnBurst(info.color, new THREE.Vector3(0, 0.18, 0.45), info.count, 5.4, info.beam, info.doubleRing);
      this.shakeIntensity = Math.max(this.shakeIntensity, info.shake);
      this.zoomPunch = Math.max(this.zoomPunch, info.zoom);
    }
  }

  private getActiveCutsceneRig(): CardRig | null {
    if (this.mode === 'inspect') return this.inspectRig;
    return this.revealCards[this.activeRevealIndex] ?? null;
  }

  private startGodPackCutscene(card: PokemonCard) {
    this.cutsceneTier = 4;
    this.cutsceneIsGodPack = true;
    this.cutsceneChargeDur = 1.6;
    this.cutsceneTotalDur = 4.15;
    this.cutsceneElapsed = 0;
    this.cutsceneDropFired = false;
    this.cutsceneParticleAccum = 0;
    this.cutsceneCard = card;
    this.cutscenePhase = 'charge';
    this.cutsceneColor.set('#fde047');

    this.cutsceneGroup.visible = true;
    this.cutsceneCore.visible = true;
    this.cutsceneRaysGroup.visible = false;
    this.cutsceneRings.forEach((ring) => {
      ring.visible = true;
      ring.scale.setScalar(2.85);
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.color.set('#fde047');
      mat.opacity = 0.35;
    });

    this.rimLight.color.set('#fde047');
    (this.pedestalRing.material as THREE.MeshBasicMaterial).color.set('#fde047');
    this.orbitRing.visible = false;

    const activeRig = this.getActiveCutsceneRig();
    if (activeRig) {
      activeRig.group.position.set(0, -0.32, -0.25);
      activeRig.group.rotation.set(0.22, Math.PI, 0);
      activeRig.group.scale.setScalar(0.92);
    }

    soundEngine.playCutsceneBuildUp(4, this.cutsceneChargeDur);
    this.onCutsceneChange?.({ active: true, phase: 'charge', card, isGodPack: true });
  }

  private startRareCutscene(card: PokemonCard, rank: number) {
    const info = this.getRarityBurstInfo(card.rarity);
    const tier: 1 | 2 | 3 = rank >= 9 ? 3 : rank >= 7 ? 2 : 1;
    this.cutsceneTier = tier;
    this.cutsceneIsGodPack = false;
    this.cutsceneChargeDur = tier === 3 ? 1.45 : tier === 2 ? 1.25 : 1.05;
    this.cutsceneTotalDur = tier === 3 ? 3.75 : tier === 2 ? 3.35 : 2.95;
    this.cutsceneElapsed = 0;
    this.cutsceneDropFired = false;
    this.cutsceneParticleAccum = 0;
    this.cutsceneCard = card;
    this.cutscenePhase = 'charge';
    this.cutsceneColor.set(info.color);

    this.cutsceneGroup.visible = true;
    this.cutsceneCore.visible = true;
    this.cutsceneRaysGroup.visible = false;
    this.cutsceneRings.forEach((ring, idx) => {
      ring.visible = idx < (tier === 1 ? 2 : 3);
      ring.scale.setScalar(2.6);
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.color.copy(this.cutsceneColor);
      mat.opacity = 0.25;
    });

    this.rimLight.color.set(info.color);
    (this.pedestalRing.material as THREE.MeshBasicMaterial).color.set(info.color);
    this.orbitRing.visible = false;

    const activeRig = this.getActiveCutsceneRig();
    if (activeRig) {
      activeRig.group.position.set(0, -0.3, -0.25);
      activeRig.group.rotation.set(0.18, Math.PI, 0);
      activeRig.group.scale.setScalar(0.92);
    }

    soundEngine.playCutsceneBuildUp(tier, this.cutsceneChargeDur);
    this.onCutsceneChange?.({ active: true, phase: 'charge', card, isGodPack: false });
  }

  public replayInspectCutscene(card: PokemonCard, asGodPack = false) {
    if (this.mode !== 'inspect') return;
    this.inspectFlipped = false;
    if (asGodPack) {
      this.startGodPackCutscene(card);
    } else {
      this.startRareCutscene(card, Math.max(5, getBestRarityRank(card.rarity)));
    }
  }

  public skipCutscene() {
    if (this.cutscenePhase === 'none') return;
    const card = this.cutsceneCard;
    const isGod = this.cutsceneIsGodPack;
    const wasCharging = this.cutscenePhase === 'charge' && !this.cutsceneDropFired;
    soundEngine.stopCutsceneBuildUp();

    if (wasCharging && card) {
      const info = this.getRarityBurstInfo(card.rarity);
      this.spawnBurst(
        isGod ? '#fde047' : info.color,
        _cutOrigin.set(0, 0.18, 0.45),
        isGod ? 200 : Math.min(160, info.count),
        isGod ? 6.0 : 5.2,
        true,
        isGod || info.doubleRing
      );
      if (isGod) soundEngine.playGodPackDrop();
      else soundEngine.playReveal(card.rarity);
      this.shakeIntensity = Math.max(this.shakeIntensity, isGod ? 0.3 : info.shake);
      this.zoomPunch = Math.max(this.zoomPunch, isGod ? 0.95 : info.zoom * 0.7);
      const activeRig = this.getActiveCutsceneRig();
      if (activeRig) {
        activeRig.group.rotation.set(0, -0.25, 0);
        activeRig.group.scale.setScalar(1.22);
      }
    }

    this.finishCutscene();
  }

  private finishCutscene() {
    const card = this.cutsceneCard;
    this.cutscenePhase = 'none';
    this.cutsceneIsGodPack = false;
    this.cutsceneCard = null;
    this.cutsceneGroup.visible = false;
    this.cutsceneRaysGroup.visible = false;
    this.cutsceneCore.visible = false;

    if (this.mode === 'reveal' || this.mode === 'inspect') {
      this.studioBgColor.copy(_bgStudio);
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(_bgStudio);
        this.scene.fog.density = 0.036;
      }
      this.hemiLight.intensity = 0.95;
      this.keyLight.intensity = 1.9;
      this.rimLight.intensity = 9;
      if (card) {
        const info = this.getRarityBurstInfo(card.rarity);
        this.orbitRing.visible = info.orbit;
        (this.orbitRing.material as THREE.PointsMaterial).color.set(info.color);
      }
    }
    this.onCutsceneChange?.({ active: false, phase: 'none', card: null, isGodPack: false });
  }

  private abortCutscene() {
    if (this.cutscenePhase === 'none') return;
    soundEngine.stopCutsceneBuildUp();
    this.cutscenePhase = 'none';
    this.cutsceneIsGodPack = false;
    this.cutsceneCard = null;
    this.cutsceneGroup.visible = false;
    this.cutsceneRaysGroup.visible = false;
    this.cutsceneCore.visible = false;
    this.onCutsceneChange?.({ active: false, phase: 'none', card: null, isGodPack: false });
  }

  private clearRevealCards() {
    this.revealCards.forEach((rig) => this.disposeCardRig(rig));
    this.revealCards = [];
  }

  public showInspectCard(card: PokemonCard) {
    this.setMode('inspect');
    if (this.inspectRig) {
      this.disposeCardRig(this.inspectRig);
      this.inspectRig = null;
    }
    this.inspectFlipped = false;
    const rig = this.createCardRig(card);
    rig.group.position.set(0, 0.15, 0.4);
    rig.group.scale.setScalar(0.8);
    rig.group.rotation.y = -Math.PI * 0.4;
    rig.targetPos.set(0, 0.12, 0.4);
    rig.targetRot.set(0, 0, 0);
    rig.targetScale = 1.18;
    this.revealGroup.add(rig.group);
    this.inspectRig = rig;

    const info = this.getRarityBurstInfo(card.rarity);
    this.rimLight.color.set(info.doubleRing ? info.color : TYPE_COLORS[card.type].primary);
    this.orbitRing.visible = info.orbit;
    (this.orbitRing.material as THREE.PointsMaterial).color.set(info.color);
    if (info.count > 0) {
      this.spawnBurst(info.color, new THREE.Vector3(0, 0.15, 0.5), Math.min(110, info.count), 4.4, info.beam, info.doubleRing);
    }
  }

  public toggleInspectFlip() {
    this.inspectFlipped = !this.inspectFlipped;
    soundEngine.playCardFlip();
  }

  public syncBattleState(state: BattleState) {
    if (this.mode !== 'battle') return;
    const needed = new Set<string>();
    const place = (
      instId: string,
      card: PokemonCard,
      x: number,
      y: number,
      z: number,
      tiltX: number,
      scale: number
    ) => {
      needed.add(instId);
      let rig = this.battleRigs.get(instId);
      if (!rig || rig.uid !== card.uid) {
        if (rig) this.disposeCardRig(rig);
        rig = this.createCardRig(card);
        rig.group.position.set(x, y + 1.2, z);
        rig.group.rotation.set(tiltX, 0, 0);
        rig.group.scale.setScalar(scale * 0.7);
        this.battleGroup.add(rig.group);
        this.battleRigs.set(instId, rig);
      }
      rig.targetPos.set(x, y, z);
      rig.targetRot.set(tiltX, 0, 0);
      rig.targetScale = scale;
    };

    if (state.enemyActive) {
      place(state.enemyActive.instanceId, state.enemyActive.card, 0, -0.5, -0.85, -0.88, 0.84);
    }
    state.enemyBench.forEach((b, i) => {
      const x = (i - (state.enemyBench.length - 1) / 2) * 2.15;
      place(b.instanceId, b.card, x, -1.06, -3.65, -Math.PI / 2, 0.56);
    });
    if (state.playerActive) {
      place(state.playerActive.instanceId, state.playerActive.card, 0, -0.45, 1.35, -0.52, 0.92);
    }
    state.playerBench.forEach((b, i) => {
      const x = (i - (state.playerBench.length - 1) / 2) * 2.15;
      place(b.instanceId, b.card, x, -1.06, 3.65, -Math.PI / 2, 0.56);
    });

    for (const [id, rig] of this.battleRigs.entries()) {
      if (!needed.has(id)) {
        this.disposeCardRig(rig);
        this.battleRigs.delete(id);
      }
    }

    if (state.lastHit && state.lastHit.nonce !== this.lastHitNonce) {
      this.lastHitNonce = state.lastHit.nonce;
      const targetPos =
        state.lastHit.target === 'enemy'
          ? new THREE.Vector3(0, 0.1, -0.65)
          : new THREE.Vector3(0, 0.15, 1.35);
      const attackerRig =
        state.lastHit.target === 'enemy'
          ? state.playerActive && this.battleRigs.get(state.playerActive.instanceId)
          : state.enemyActive && this.battleRigs.get(state.enemyActive.instanceId);
      const defenderRig =
        state.lastHit.target === 'enemy'
          ? state.enemyActive && this.battleRigs.get(state.enemyActive.instanceId)
          : state.playerActive && this.battleRigs.get(state.playerActive.instanceId);

      if (attackerRig) {
        attackerRig.group.position.z += state.lastHit.target === 'enemy' ? -1.55 : 1.55;
        attackerRig.group.position.y += 0.65;
      }
      if (defenderRig) {
        defenderRig.group.position.z += state.lastHit.target === 'enemy' ? -0.48 : 0.48;
        defenderRig.group.rotation.z = state.lastHit.target === 'enemy' ? 0.22 : -0.22;
      }

      const color = TYPE_COLORS[state.lastHit.element as EnergyType]?.primary ?? '#fbbf24';
      this.spawnBurst(color, targetPos, 85, 5.0, state.lastHit.effective === 'weak', state.lastHit.effective === 'weak');
      this.shakeIntensity = state.lastHit.effective === 'weak' ? 0.22 : 0.12;
    }
  }

  private handlePointerDown = (e: PointerEvent) => {
    this.dragActive = true;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.swipeRipAccum = 0;
  };

  private handlePointerMove = (e: PointerEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;

    if (this.dragActive) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;

      if (this.mode === 'shop') {
        this.shopYaw -= dx * 0.0055;
        this.shopPitch = THREE.MathUtils.clamp(this.shopPitch - dy * 0.0038, -0.45, 0.35);
      } else {
        this.targetTiltY = THREE.MathUtils.clamp(this.targetTiltY + dx * 0.009, -0.82, 0.82);
        this.targetTiltX = THREE.MathUtils.clamp(this.targetTiltX + dy * 0.007, -0.54, 0.54);

        if (this.mode === 'pack' && this.tearState === 'idle' && ny < 0.08) {
          this.swipeRipAccum += Math.abs(dx);
          const laserOp = Math.min(0.95, this.swipeRipAccum / 90);
          (this.tearLaser.material as THREE.MeshBasicMaterial).opacity = laserOp;
          if (this.swipeRipAccum > 100 && this.onPackRipRequest) {
            this.onPackRipRequest();
            this.swipeRipAccum = 0;
          }
        }
      }
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else if (this.mode !== 'battle' && this.mode !== 'shop') {
      this.targetTiltY = nx * 0.28;
      this.targetTiltX = ny * 0.18;
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.dragActive) return;
    this.dragActive = false;
    const totalDx = e.clientX - this.dragStartX;
    const totalDy = e.clientY - this.dragStartY;
    const moved = Math.hypot(totalDx, totalDy);

    if (this.mode === 'shop' && moved < 14) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      _ndc.set(
        ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
        -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
      );
      _raycaster.setFromCamera(_ndc, this.camera);
      const stationHits = _raycaster.intersectObjects(this.shopWorld.stationHitMeshes, false);
      if (stationHits.length > 0) {
        const sid = stationHits[0].object.userData.stationId as ShopStationId | undefined;
        if (sid) {
          const st = SHOP_STATIONS.find((s) => s.id === sid);
          if (st) {
            const dist = Math.hypot(this.shopPlayerX - st.spotX, this.shopPlayerZ - st.spotZ);
            const openRange = st.zone === 'city' ? 4.4 : 3.0;
            if (dist < openRange) {
              this.onShopStationInteract?.(sid);
            } else {
              this.walkToShopStation(sid, true);
            }
            return;
          }
        }
      }
      const floorHits = _raycaster.intersectObjects(this.shopWorld.floorMeshes, false);
      if (floorHits.length > 0) {
        const pt = floorHits[0].point;
        const [rx, rz] = this.resolveShopPosition(pt.x, pt.z);
        this.shopWalkTarget = { x: rx, z: rz };
        this.shopWorld.setWalkMarker(rx, rz, true);
      }
    } else if (this.mode === 'inspect' && this.cutscenePhase !== 'none') {
      if (moved < 18) {
        this.skipCutscene();
      }
      return;
    } else if (this.mode === 'reveal') {
      if (this.cutscenePhase !== 'none') {
        if (moved < 18) {
          this.skipCutscene();
        }
        return;
      }
      if (Math.abs(totalDx) > 54 || moved < 14) {
        if (this.onCardSwipeNext) this.onCardSwipeNext();
      }
    } else if (this.mode === 'pack' && this.tearState === 'idle') {
      (this.tearLaser.material as THREE.MeshBasicMaterial).opacity = 0;
      if (moved < 14 && this.onPackRipRequest) this.onPackRipRequest();
    } else if (this.mode === 'box' && this.boxState === 'idle') {
      if (moved < 16 && this.onBoxOpenRequest) this.onBoxOpenRequest();
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.mode !== 'shop') return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    const key = e.key.toLowerCase();
    this.shopKeys.add(key);
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      this.shopWalkTarget = null;
      this.shopWorld.setWalkMarker(0, 0, false);
    }
    if ((key === 'e' || key === 'enter') && this.shopNearStationId) {
      this.onShopStationInteract?.(this.shopNearStationId);
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.shopKeys.delete(e.key.toLowerCase());
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.applyQualityPixelRatio();
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private bindEvents() {
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('resize', this.handleResize);
    el.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.getElapsedTime();

    const isNarrow = this.camera.aspect < 0.78;
    if (this.mode === 'shop') {
      // Keyboard turn (Q/E)
      if (this.shopKeys.has('q')) this.shopYaw += dt * 1.85;
      if (this.shopKeys.has('e') && !this.shopNearStationId) this.shopYaw -= dt * 1.85;

      // Compute desired movement direction from joystick + WASD/arrows
      let inX = this.shopMoveX;
      let inZ = this.shopMoveY; // +1 forward, -1 backward
      if (this.shopKeys.has('a') || this.shopKeys.has('arrowleft')) inX -= 1;
      if (this.shopKeys.has('d') || this.shopKeys.has('arrowright')) inX += 1;
      if (this.shopKeys.has('w') || this.shopKeys.has('arrowup')) inZ += 1;
      if (this.shopKeys.has('s') || this.shopKeys.has('arrowdown')) inZ -= 1;

      let movingSpeed = 0;
      const moveSpeed = 4.6;
      const len = Math.hypot(inX, inZ);
      if (len > 0.08) {
        const nx = inX / Math.max(1, len);
        const nz = inZ / Math.max(1, len);
        const sinY = Math.sin(this.shopYaw);
        const cosY = Math.cos(this.shopYaw);
        const worldDX = (-sinY * nz + cosY * nx) * moveSpeed * dt;
        const worldDZ = (-cosY * nz - sinY * nx) * moveSpeed * dt;
        const [rx, rz] = this.resolveShopPosition(this.shopPlayerX + worldDX, this.shopPlayerZ + worldDZ);
        movingSpeed = Math.hypot(rx - this.shopPlayerX, rz - this.shopPlayerZ) / Math.max(0.001, dt);
        this.shopPlayerX = rx;
        this.shopPlayerZ = rz;
      } else if (this.shopWalkTarget) {
        const dx = this.shopWalkTarget.x - this.shopPlayerX;
        const dz = this.shopWalkTarget.z - this.shopPlayerZ;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.25) {
          const openId = this.shopWalkTarget.openStation;
          this.shopWalkTarget = null;
          this.shopWorld.setWalkMarker(0, 0, false);
          if (openId) {
            const st = SHOP_STATIONS.find((s) => s.id === openId);
            if (st) {
              this.shopYaw = Math.atan2(-(st.lookAtX - this.shopPlayerX), -(st.lookAtZ - this.shopPlayerZ));
            }
            this.onShopStationInteract?.(openId);
          }
        } else {
          const step = Math.min(dist, moveSpeed * 1.15 * dt);
          const [rx, rz] = this.resolveShopPosition(
            this.shopPlayerX + (dx / dist) * step,
            this.shopPlayerZ + (dz / dist) * step
          );
          movingSpeed = Math.hypot(rx - this.shopPlayerX, rz - this.shopPlayerZ) / Math.max(0.001, dt);
          this.shopPlayerX = rx;
          this.shopPlayerZ = rz;
          const targetYaw = Math.atan2(-dx, -dz);
          const diff = Math.atan2(Math.sin(targetYaw - this.shopYaw), Math.cos(targetYaw - this.shopYaw));
          this.shopYaw += diff * Math.min(1, dt * 6);
        }
      }

      if (movingSpeed > 0.6) {
        this.shopStepAccum += dt * movingSpeed;
        if (this.shopStepAccum > 2.3) {
          this.shopStepAccum = 0;
          soundEngine.playFootstep();
        }
      }

      const headBob = movingSpeed > 0.4 ? Math.sin(t * 10.5) * 0.045 : 0;
      const eyeY = 1.66 + headBob;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.shopPlayerX, 11, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, eyeY, 11, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.shopPlayerZ, 11, dt);

      const lookDist = 4.0;
      const lx = this.camera.position.x - Math.sin(this.shopYaw) * Math.cos(this.shopPitch) * lookDist;
      const ly = this.camera.position.y + Math.sin(this.shopPitch) * lookDist;
      const lz = this.camera.position.z - Math.cos(this.shopYaw) * Math.cos(this.shopPitch) * lookDist;
      this.camera.lookAt(lx, ly, lz);

      this.shopWorld.update(dt, t, this.shopPlayerX, this.shopPlayerZ);
      this.updateShopNearStation();
      this.poseEmitAccum += dt;
      if (this.poseEmitAccum >= 0.085) {
        this.poseEmitAccum = 0;
        this.emitShopPose(false);
      }
    } else {
      const revealBaseZ = isNarrow ? 8.2 : 6.1;
      const isCutsceneMode = (this.mode === 'reveal' || this.mode === 'inspect') && this.cutscenePhase !== 'none';
      if (this.mode === 'battle') {
        _camTargetPos.set(0, isNarrow ? 7.8 : 6.1, isNarrow ? 9.8 : 7.6);
        _camTargetLook.set(0, -0.9, 0.25);
      } else if (this.mode === 'box') {
        _camTargetPos.set(0, isNarrow ? 2.4 : 1.9, isNarrow ? 9.8 : 7.6);
        _camTargetLook.set(0, -0.15, 0);
      } else if (isCutsceneMode) {
        if (this.cutscenePhase === 'charge') {
          const p = THREE.MathUtils.clamp(this.cutsceneElapsed / this.cutsceneChargeDur, 0, 1);
          const ease = p * p;
          _camTargetPos.set(
            Math.sin(p * (this.cutsceneIsGodPack ? 2.1 : 1.45)) * (this.cutsceneIsGodPack ? 0.72 : 0.52),
            0.18 - ease * 0.36,
            THREE.MathUtils.lerp(revealBaseZ, revealBaseZ * (this.cutsceneIsGodPack ? 0.65 : 0.69), ease)
          );
          _camTargetLook.set(0, 0.14 + ease * 0.08, 0.1);
        } else {
          const showcaseDur = Math.max(0.5, this.cutsceneTotalDur - this.cutsceneChargeDur);
          const sp = THREE.MathUtils.clamp((this.cutsceneElapsed - this.cutsceneChargeDur) / showcaseDur, 0, 1);
          const arc = Math.sin(sp * Math.PI);
          _camTargetPos.set(
            Math.sin(sp * Math.PI * (this.cutsceneIsGodPack ? 1.6 : 1.1)) * (this.cutsceneTier >= 3 ? 0.85 : 0.55) * (1 - sp * 0.35),
            0.1 + arc * 0.14,
            THREE.MathUtils.lerp(revealBaseZ * 0.72, revealBaseZ, sp * sp) - this.zoomPunch
          );
          _camTargetLook.set(0, 0.06, 0.12);
        }
      } else if (this.mode === 'inspect') {
        _camTargetPos.set(0, 0.2, isNarrow ? 8.6 : 6.2);
        _camTargetLook.set(0, 0.05, 0.2);
      } else if (this.mode === 'reveal') {
        _camTargetPos.set(0, 0.2, revealBaseZ - this.zoomPunch);
        _camTargetLook.set(0, 0.0, 0);
      } else {
        _camTargetPos.set(0, 0.45, isNarrow ? 9.4 : 7.2);
        _camTargetLook.set(0, 0.0, 0);
      }

      this.zoomPunch = THREE.MathUtils.damp(this.zoomPunch, 0, 3.2, dt);

      const camSmooth = isCutsceneMode ? 6.5 : 4.5;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, camSmooth, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, camSmooth, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, camSmooth, dt);
      _currentLook.lerp(_camTargetLook, 1 - Math.exp(-camSmooth * dt));

      if (this.shakeIntensity > 0.002) {
        this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
        this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
        this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 8.5, dt);
      }
      this.camera.lookAt(_currentLook);
    }

    if (!this.dragActive) {
      this.targetTiltX = THREE.MathUtils.damp(this.targetTiltX, Math.sin(t * 0.72) * 0.07, 2.2, dt);
      this.targetTiltY = THREE.MathUtils.damp(this.targetTiltY, Math.cos(t * 0.58) * 0.16, 2.2, dt);
    }
    this.currentTiltX = THREE.MathUtils.damp(this.currentTiltX, this.targetTiltX, 7.5, dt);
    this.currentTiltY = THREE.MathUtils.damp(this.currentTiltY, this.targetTiltY, 7.5, dt);

    this.ambientDust.rotation.y = t * 0.025;
    if (this.orbitRing.visible) {
      this.orbitRing.rotation.y = t * 0.9;
      this.orbitRing.rotation.z = Math.sin(t * 0.6) * 0.18;
    }

    // Mode 1: Booster Pack
    if (this.mode === 'pack') {
      if (this.tearState === 'idle') {
        this.packGroup.position.y = 0.08 + Math.sin(t * 1.6) * 0.12;
        this.packGroup.rotation.y = this.currentTiltY * 1.3 + Math.sin(t * 0.85) * 0.17;
        this.packGroup.rotation.x = this.currentTiltX * 0.7;
      } else if (this.tearState === 'charging') {
        this.tearProgress += dt * 4.2;
        this.packGroup.position.x = Math.sin(t * 95) * 0.09;
        this.packGroup.scale.setScalar(1 + Math.sin(this.tearProgress * Math.PI) * 0.06);
        (this.tearLaser.material as THREE.MeshBasicMaterial).opacity = 0.95;
        if (this.tearProgress >= 1) {
          this.tearState = 'ripping';
          this.tearProgress = 0;
          this.packGroup.scale.setScalar(1);
          this.packGroup.position.x = 0;
        }
      } else if (this.tearState === 'ripping') {
        this.tearProgress += dt * 1.75;
        const p = Math.min(1, this.tearProgress);
        this.packTopFlap.position.x = p * 2.8;
        this.packTopFlap.position.y = 1.82 + p * 3.1 - p * p * 1.1;
        this.packTopFlap.rotation.z = -p * 3.2;
        this.packTopFlap.rotation.x = p * 1.6;
        (this.tearLaser.material as THREE.MeshBasicMaterial).opacity = Math.sin(p * Math.PI);
        if (p > 0.3) {
          const bp = (p - 0.3) / 0.7;
          this.packBodyGroup.position.y = -bp * bp * 6.8;
          this.packBodyGroup.rotation.x = bp * 0.5;
        }
        if (this.tearProgress >= 1.02) {
          this.tearState = 'done';
          if (this.onPackRipComplete) {
            const cb = this.onPackRipComplete;
            this.onPackRipComplete = null;
            cb();
          }
        }
      }
    }

    // Mode 2: 3D Booster Display Box
    if (this.mode === 'box') {
      if (this.boxState === 'idle') {
        this.boxGroup.position.y = -0.35 + Math.sin(t * 1.3) * 0.08;
        this.boxGroup.rotation.y = this.currentTiltY * 1.1 + Math.sin(t * 0.5) * 0.22;
        this.boxGroup.rotation.x = this.currentTiltX * 0.38;
      } else if (this.boxState === 'opening') {
        this.boxOpenProgress += dt * 1.15;
        const p = Math.min(1, this.boxOpenProgress);
        const eased = 1 - Math.pow(1 - p, 3);
        this.boxGroup.rotation.y = THREE.MathUtils.damp(this.boxGroup.rotation.y, 0, 5, dt);
        this.boxLidPivot.rotation.x = -eased * (Math.PI * 0.78);
        // Fan miniature packs upward out of the opened display box!
        this.boxMiniPacks.forEach((m, i) => {
          const delay = i * 0.08;
          const mp = THREE.MathUtils.clamp((p - delay) / 0.7, 0, 1);
          const me = 1 - Math.pow(1 - mp, 3);
          m.position.y = 0.05 + me * (1.85 + Math.abs(i - 2.5) * 0.14);
          m.position.x = (i - 2.5) * (0.48 + me * 0.32);
          m.rotation.z = -(i - 2.5) * me * 0.18;
        });
        if (this.boxOpenProgress >= 1.15) {
          this.boxState = 'open';
          if (this.onBoxOpenComplete) {
            const cb = this.onBoxOpenComplete;
            this.onBoxOpenComplete = null;
            cb();
          }
        }
      }
    }

    // Cutscene Timeline (shared across Reveal & Inspect modes)
    if ((this.mode === 'reveal' || this.mode === 'inspect') && this.cutscenePhase !== 'none' && this.cutsceneCard) {
      this.cutsceneElapsed += dt;
      const chargeDur = this.cutsceneChargeDur;
      const totalDur = this.cutsceneTotalDur;

      if (this.cutsceneElapsed < chargeDur) {
        const p = THREE.MathUtils.clamp(this.cutsceneElapsed / chargeDur, 0, 1);
        const ease = p * p;

        this.studioBgColor.lerpColors(_bgStudio, _bgCutscene, Math.min(1, p * 1.45));
        if (this.scene.fog instanceof THREE.FogExp2) {
          this.scene.fog.color.copy(this.studioBgColor);
          this.scene.fog.density = THREE.MathUtils.lerp(0.036, 0.075, p);
        }
        this.hemiLight.intensity = THREE.MathUtils.lerp(0.95, 0.2, p);
        this.keyLight.intensity = THREE.MathUtils.lerp(1.9, 0.4, p);
        this.rimLight.intensity = 9 + ease * (this.cutsceneIsGodPack ? 28 : 22);

        if (this.cutsceneTier >= 2) {
          _cutColor.setHSL((t * (this.cutsceneIsGodPack ? 0.95 : 0.65)) % 1, 0.95, 0.62);
          this.rimLight.color.copy(_cutColor);
        } else {
          _cutColor.copy(this.cutsceneColor);
        }

        this.cutsceneCore.visible = true;
        this.cutsceneCore.scale.setScalar((0.35 + ease * (this.cutsceneIsGodPack ? 1.75 : 1.45)) * (1 + 0.14 * Math.sin(t * 28)));
        this.cutsceneCore.rotation.set(t * 4.5, t * 6.2, t * 2.8);
        (this.cutsceneCore.material as THREE.MeshBasicMaterial).color.copy(_cutColor);
        (this.cutsceneCore.material as THREE.MeshBasicMaterial).opacity = 0.4 + p * 0.55;

        this.cutsceneRings.forEach((ring, idx) => {
          if (!ring.visible) return;
          const ringScale = (this.cutsceneIsGodPack ? 2.85 : 2.65) - ease * (1.82 - idx * 0.16);
          ring.scale.setScalar(Math.max(0.4, ringScale));
          ring.rotation.x += dt * (2.6 + idx * 1.2 + ease * (this.cutsceneIsGodPack ? 7.2 : 5.2));
          ring.rotation.y += dt * (3.2 - idx * 0.9 + ease * (this.cutsceneIsGodPack ? 8.2 : 6.4)) * (idx % 2 === 0 ? 1 : -1);
          const mat = ring.material as THREE.MeshBasicMaterial;
          mat.opacity = 0.25 + p * 0.72;
          mat.color.copy(_cutColor);
        });

        this.cutsceneParticleAccum += dt;
        if (this.cutsceneParticleAccum > (this.cutsceneIsGodPack ? 0.055 : 0.085)) {
          this.cutsceneParticleAccum = 0;
          this.spawnBurst(
            _cutColor.getStyle(),
            _cutOrigin.set((Math.random() - 0.5) * 0.95, -0.35 + Math.random() * 0.7, 0.1),
            this.cutsceneIsGodPack ? 14 : 10,
            2.8,
            false,
            this.cutsceneIsGodPack
          );
        }
      } else {
        if (!this.cutsceneDropFired) {
          this.cutsceneDropFired = true;
          this.cutscenePhase = 'drop';
          const card = this.cutsceneCard;
          const info = this.getRarityBurstInfo(card.rarity);

          if (this.cutsceneIsGodPack) {
            soundEngine.playGodPackDrop();
            this.spawnBurst('#fde047', _cutOrigin.set(0, 0.18, 0.45), 220, 6.8, true, true);
            this.flashLight.intensity = 65;
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.34);
            this.zoomPunch = Math.max(this.zoomPunch, 1.18);
          } else {
            soundEngine.playCutsceneDrop(card.rarity);
            this.spawnBurst(
              info.color,
              _cutOrigin.set(0, 0.18, 0.45),
              Math.min(220, info.count + 35),
              6.2,
              true,
              true
            );
            this.flashLight.intensity = 52;
            this.shakeIntensity = Math.max(this.shakeIntensity, info.shake * 1.45, 0.24);
            this.zoomPunch = Math.max(this.zoomPunch, info.zoom * 1.3, 0.88);
          }

          this.cutsceneCore.visible = false;
          this.cutsceneRaysGroup.visible = true;
          this.orbitRing.visible = this.cutsceneIsGodPack || info.orbit;
          (this.orbitRing.material as THREE.PointsMaterial).color.set(this.cutsceneIsGodPack ? '#fde047' : info.color);

          const activeRig = this.getActiveCutsceneRig();
          if (activeRig) {
            activeRig.group.rotation.set(-0.08, -0.45, 0);
            activeRig.group.scale.setScalar(1.42);
          }
          this.onCutsceneChange?.({ active: true, phase: 'drop', card, isGodPack: this.cutsceneIsGodPack });
        } else if (this.cutscenePhase === 'drop' && this.cutsceneElapsed >= chargeDur + 0.5) {
          this.cutscenePhase = 'showcase';
          this.onCutsceneChange?.({ active: true, phase: 'showcase', card: this.cutsceneCard, isGodPack: this.cutsceneIsGodPack });
        }

        const showcaseDur = Math.max(0.5, totalDur - chargeDur);
        const sp = THREE.MathUtils.clamp((this.cutsceneElapsed - chargeDur) / showcaseDur, 0, 1);

        const recover = Math.pow(sp, 1.3);
        this.studioBgColor.lerpColors(_bgCutscene, _bgStudio, recover);
        if (this.scene.fog instanceof THREE.FogExp2) {
          this.scene.fog.color.copy(this.studioBgColor);
          this.scene.fog.density = THREE.MathUtils.lerp(0.075, 0.036, recover);
        }
        this.hemiLight.intensity = THREE.MathUtils.lerp(0.32, 0.95, recover);
        this.keyLight.intensity = THREE.MathUtils.lerp(1.4, 1.9, recover);
        this.rimLight.intensity = THREE.MathUtils.lerp(30, 9, recover);

        if (this.cutsceneTier >= 2) {
          _cutColor.setHSL((t * (this.cutsceneIsGodPack ? 0.68 : 0.45)) % 1, 0.94, 0.64);
          this.rimLight.color.copy(_cutColor);
        } else {
          _cutColor.copy(this.cutsceneColor);
        }

        this.cutsceneRaysGroup.rotation.z += dt * (this.cutsceneIsGodPack ? 0.72 : 0.48);
        const rayScale = 0.55 + (1 - Math.pow(1 - Math.min(1, sp * 3), 3)) * 0.65;
        this.cutsceneRaysGroup.scale.setScalar(rayScale);
        const rayAlpha = sp < 0.6 ? (this.cutsceneIsGodPack ? 0.44 : 0.36) : (this.cutsceneIsGodPack ? 0.44 : 0.36) * (1 - (sp - 0.6) / 0.4);
        for (let r = 0; r < this.cutsceneRaysGroup.children.length; r++) {
          const mesh = this.cutsceneRaysGroup.children[r] as THREE.Mesh;
          const mat = mesh.material as THREE.MeshBasicMaterial;
          mat.opacity = Math.max(0, rayAlpha);
          mat.color.copy(this.cutsceneTier >= 2 && r % 2 === 0 ? _cutColor : this.cutsceneColor);
        }

        this.cutsceneRings.forEach((ring, idx) => {
          if (!ring.visible) return;
          ring.scale.setScalar(0.95 + sp * (2.8 + idx * 0.6));
          ring.rotation.z += dt * 1.4;
          const mat = ring.material as THREE.MeshBasicMaterial;
          mat.opacity = Math.max(0, (1 - sp * 1.25) * 0.72);
          mat.color.copy(_cutColor);
        });

        if (this.cutsceneElapsed >= totalDur) {
          this.finishCutscene();
        }
      }
    }

    // Mode 3: Revealed Card Stack
    if (this.mode === 'reveal') {
      const inCutscene = this.cutscenePhase !== 'none';
      for (let i = 0; i < this.revealCards.length; i++) {
        const rig = this.revealCards[i];
        const isTop = i === this.activeRevealIndex;

        if (inCutscene && isTop) {
          if (this.cutscenePhase === 'charge') {
            const p = THREE.MathUtils.clamp(this.cutsceneElapsed / this.cutsceneChargeDur, 0, 1);
            const ease = p * p;
            const vib = 0.045 * ease;
            rig.group.position.x = Math.sin(t * 76) * vib;
            rig.group.position.y = THREE.MathUtils.damp(rig.group.position.y, 0.14 + ease * 0.16, 10, dt) + Math.cos(t * 64) * vib * 0.6;
            rig.group.position.z = THREE.MathUtils.damp(rig.group.position.z, 0.2, 10, dt);
            rig.group.rotation.x = Math.sin(t * 14) * 0.08 * ease;
            rig.group.rotation.y = Math.PI + p * Math.PI * 2;
            rig.group.rotation.z = Math.cos(t * 18) * 0.06 * ease;
            rig.group.scale.setScalar(THREE.MathUtils.damp(rig.group.scale.x, 0.94 + ease * 0.18, 8, dt));
            rig.holoMat.uniforms.uTime.value = t;
            rig.holoMat.uniforms.uTilt.value.set(Math.sin(t * 8) * 1.2, Math.cos(t * 8) * 1.2);
          } else {
            const showcaseDur = Math.max(0.5, this.cutsceneTotalDur - this.cutsceneChargeDur);
            const sp = THREE.MathUtils.clamp((this.cutsceneElapsed - this.cutsceneChargeDur) / showcaseDur, 0, 1);
            rig.group.position.x = THREE.MathUtils.damp(rig.group.position.x, 0, 10, dt);
            rig.group.position.y = THREE.MathUtils.damp(rig.group.position.y, 0.1 + Math.sin(t * 2.4) * 0.055, 10, dt);
            rig.group.position.z = THREE.MathUtils.damp(rig.group.position.z, 0.24, 10, dt);
            rig.group.rotation.x = THREE.MathUtils.damp(rig.group.rotation.x, Math.sin(sp * Math.PI) * -0.06, 9, dt);
            rig.group.rotation.y = THREE.MathUtils.damp(rig.group.rotation.y, Math.sin(sp * Math.PI * 2) * 0.22, 8.5, dt);
            rig.group.rotation.z = THREE.MathUtils.damp(rig.group.rotation.z, 0, 10, dt);
            rig.group.scale.setScalar(THREE.MathUtils.damp(rig.group.scale.x, 1.16, 8, dt));
            rig.holoMat.uniforms.uTime.value = t;
            rig.holoMat.uniforms.uTilt.value.set(Math.sin(sp * Math.PI * 2) * 1.75, Math.cos(sp * Math.PI * 1.5) * 1.15);
          }
          continue;
        }

        const hideOffsetY = inCutscene ? -3.4 : 0;
        const hideOffsetZ = inCutscene ? -1.8 : 0;
        rig.group.position.x = THREE.MathUtils.damp(rig.group.position.x, rig.targetPos.x, 8.5, dt);
        rig.group.position.y = THREE.MathUtils.damp(
          rig.group.position.y,
          rig.targetPos.y + hideOffsetY + (isTop ? Math.sin(t * 2.2) * 0.05 : 0),
          8.5,
          dt
        );
        rig.group.position.z = THREE.MathUtils.damp(rig.group.position.z, rig.targetPos.z + hideOffsetZ, 8.5, dt);

        const rx = isTop ? this.currentTiltX * 0.88 : rig.targetRot.x;
        const ry = isTop ? this.currentTiltY * 1.2 : rig.targetRot.y;
        rig.group.rotation.x = THREE.MathUtils.damp(rig.group.rotation.x, rx, 9, dt);
        rig.group.rotation.y = THREE.MathUtils.damp(rig.group.rotation.y, ry, 7.5, dt);
        rig.group.rotation.z = THREE.MathUtils.damp(rig.group.rotation.z, rig.targetRot.z, 9, dt);
        rig.group.scale.setScalar(THREE.MathUtils.damp(rig.group.scale.x, rig.targetScale, 8, dt));

        rig.holoMat.uniforms.uTime.value = t;
        rig.holoMat.uniforms.uTilt.value.set(this.currentTiltY * 1.45, -this.currentTiltX * 1.45);
      }
    }

    // Mode 4: Single 3D Card Inspector
    if (this.mode === 'inspect' && this.inspectRig) {
      const rig = this.inspectRig;
      if (this.cutscenePhase !== 'none') {
        if (this.cutscenePhase === 'charge') {
          const p = THREE.MathUtils.clamp(this.cutsceneElapsed / this.cutsceneChargeDur, 0, 1);
          const ease = p * p;
          const vib = 0.045 * ease;
          rig.group.position.x = Math.sin(t * 76) * vib;
          rig.group.position.y = THREE.MathUtils.damp(rig.group.position.y, 0.14 + ease * 0.16, 10, dt) + Math.cos(t * 64) * vib * 0.6;
          rig.group.position.z = THREE.MathUtils.damp(rig.group.position.z, 0.25, 10, dt);
          rig.group.rotation.x = Math.sin(t * 14) * 0.08 * ease;
          rig.group.rotation.y = Math.PI + p * Math.PI * 2;
          rig.group.rotation.z = Math.cos(t * 18) * 0.06 * ease;
          rig.group.scale.setScalar(THREE.MathUtils.damp(rig.group.scale.x, 0.94 + ease * 0.18, 8, dt));
          rig.holoMat.uniforms.uTime.value = t;
          rig.holoMat.uniforms.uTilt.value.set(Math.sin(t * 8) * 1.2, Math.cos(t * 8) * 1.2);
        } else {
          const showcaseDur = Math.max(0.5, this.cutsceneTotalDur - this.cutsceneChargeDur);
          const sp = THREE.MathUtils.clamp((this.cutsceneElapsed - this.cutsceneChargeDur) / showcaseDur, 0, 1);
          rig.group.position.x = THREE.MathUtils.damp(rig.group.position.x, 0, 10, dt);
          rig.group.position.y = THREE.MathUtils.damp(rig.group.position.y, 0.12 + Math.sin(t * 2.4) * 0.055, 10, dt);
          rig.group.position.z = THREE.MathUtils.damp(rig.group.position.z, 0.4, 10, dt);
          rig.group.rotation.x = THREE.MathUtils.damp(rig.group.rotation.x, Math.sin(sp * Math.PI) * -0.06, 9, dt);
          rig.group.rotation.y = THREE.MathUtils.damp(rig.group.rotation.y, Math.sin(sp * Math.PI * 2) * 0.22, 8.5, dt);
          rig.group.rotation.z = THREE.MathUtils.damp(rig.group.rotation.z, 0, 10, dt);
          rig.group.scale.setScalar(THREE.MathUtils.damp(rig.group.scale.x, 1.18, 8, dt));
          rig.holoMat.uniforms.uTime.value = t;
          rig.holoMat.uniforms.uTilt.value.set(Math.sin(sp * Math.PI * 2) * 1.75, Math.cos(sp * Math.PI * 1.5) * 1.15);
        }
      } else {
        rig.group.position.x = THREE.MathUtils.damp(rig.group.position.x, 0, 8, dt);
        rig.group.position.y = THREE.MathUtils.damp(rig.group.position.y, 0.1 + Math.sin(t * 1.6) * 0.055, 6, dt);
        rig.group.position.z = THREE.MathUtils.damp(rig.group.position.z, 0.4, 8, dt);
        const targetRotY = (this.inspectFlipped ? Math.PI : 0) + this.currentTiltY * 1.5;
        rig.group.rotation.y = THREE.MathUtils.damp(rig.group.rotation.y, targetRotY, 8, dt);
        rig.group.rotation.x = THREE.MathUtils.damp(rig.group.rotation.x, this.currentTiltX * 0.92, 8, dt);
        rig.group.rotation.z = THREE.MathUtils.damp(rig.group.rotation.z, 0, 8, dt);
        rig.group.scale.setScalar(THREE.MathUtils.damp(rig.group.scale.x, rig.targetScale, 7, dt));
        rig.holoMat.uniforms.uTime.value = t;
        rig.holoMat.uniforms.uTilt.value.set(this.currentTiltY * 1.65, -this.currentTiltX * 1.65);
      }
    }

    // Mode 5: Battle Arena
    if (this.mode === 'battle') {
      for (const rig of this.battleRigs.values()) {
        rig.group.position.x = THREE.MathUtils.damp(rig.group.position.x, rig.targetPos.x, 7.5, dt);
        rig.group.position.y = THREE.MathUtils.damp(
          rig.group.position.y,
          rig.targetPos.y + (rig.targetPos.y > -0.9 ? Math.sin(t * 2.4 + rig.targetPos.z) * 0.045 : 0),
          7.5,
          dt
        );
        rig.group.position.z = THREE.MathUtils.damp(rig.group.position.z, rig.targetPos.z, 7.5, dt);
        rig.group.rotation.x = THREE.MathUtils.damp(rig.group.rotation.x, rig.targetRot.x, 8, dt);
        rig.group.rotation.z = THREE.MathUtils.damp(rig.group.rotation.z, rig.targetRot.z, 8, dt);
        rig.group.scale.setScalar(THREE.MathUtils.damp(rig.group.scale.x, rig.targetScale, 7.5, dt));
        rig.holoMat.uniforms.uTime.value = t;
        rig.holoMat.uniforms.uTilt.value.set(Math.sin(t * 1.1) * 0.4, Math.cos(t * 0.9) * 0.35);
      }
    }

    // Burst Particles
    let dirty = false;
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      const p = this.burstParticles[i];
      if (p.life > 0) {
        dirty = true;
        p.life -= dt;
        if (p.life <= 0) {
          _tmpMat.makeScale(0, 0, 0);
          this.burstMesh.setMatrixAt(i, _tmpMat);
          continue;
        }
        p.vel.y -= 5.2 * dt;
        p.pos.addScaledVector(p.vel, dt);
        p.rot.x += p.rotVel.x * dt;
        p.rot.y += p.rotVel.y * dt;
        p.rot.z += p.rotVel.z * dt;
        const s = p.scale * Math.max(0, p.life / p.maxLife);
        _tmpQuat.setFromEuler(p.rot);
        _tmpScale.set(s, s, s);
        _tmpMat.compose(p.pos, _tmpQuat, _tmpScale);
        this.burstMesh.setMatrixAt(i, _tmpMat);
      }
    }
    if (dirty) this.burstMesh.instanceMatrix.needsUpdate = true;

    // Double Shockwave Ring & Rarity Beam
    if (this.shockwaveLife > 0) {
      this.shockwaveLife -= dt;
      const k = 1 - Math.max(0, this.shockwaveLife / 0.95);
      this.shockwaveRing.scale.setScalar(0.3 + k * 4.8);
      (this.shockwaveRing.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.9;
      if (this.shockwaveRing2.visible) {
        this.shockwaveRing2.scale.setScalar(0.15 + Math.pow(k, 0.72) * 3.8);
        (this.shockwaveRing2.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.7;
      }
      if (this.shockwaveLife <= 0) {
        this.shockwaveRing.visible = false;
        this.shockwaveRing2.visible = false;
      }
    }

    if (this.beamLife > 0) {
      this.beamLife -= dt;
      const bk = Math.max(0, this.beamLife / 2.1);
      (this.rarityBeam.material as THREE.MeshBasicMaterial).opacity = bk * 0.28;
      this.rarityBeam.rotation.y += dt * 1.8;
      if (this.beamLife <= 0) this.rarityBeam.visible = false;
    }

    if (this.flashLight.intensity > 0.05) {
      this.flashLight.intensity = THREE.MathUtils.damp(this.flashLight.intensity, 0, 6.2, dt);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('resize', this.handleResize);
    el.removeEventListener('webglcontextlost', this.handleContextLost);

    this.shopWorld.dispose();
    this.clearRevealCards();
    if (this.inspectRig) this.disposeCardRig(this.inspectRig);
    for (const rig of this.battleRigs.values()) this.disposeCardRig(rig);
    this.battleRigs.clear();

    this.cardBodyGeo.dispose();
    this.cardFaceGeo.dispose();
    this.cardBackTex.dispose();
    this.cardBackMat.dispose();
    this.cardEdgeMat.dispose();
    this.packTex.dispose();
    this.packBumpTex.dispose();
    this.packRoughTex.dispose();
    this.packMat.dispose();
    this.boxFrontTex.dispose();
    this.boxLidTex.dispose();
    this.burstMesh.geometry.dispose();
    (this.burstMesh.material as THREE.Material).dispose();
    this.shockwaveRing.geometry.dispose();
    (this.shockwaveRing.material as THREE.Material).dispose();
    (this.shockwaveRing2.material as THREE.Material).dispose();
    this.rarityBeam.geometry.dispose();
    (this.rarityBeam.material as THREE.Material).dispose();
    this.cutsceneRings.forEach((ring) => {
      ring.geometry.dispose();
      (ring.material as THREE.Material).dispose();
    });
    this.cutsceneCore.geometry.dispose();
    (this.cutsceneCore.material as THREE.Material).dispose();
    this.cutsceneRaysGroup.children.forEach((child, idx) => {
      const mesh = child as THREE.Mesh;
      if (idx === 0) mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    });

    this.renderer.dispose();
    if (el.parentElement === this.container) {
      this.container.removeChild(el);
    }
  }
}

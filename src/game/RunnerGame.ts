import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { QuizTrigger } from '../types';
import { audio } from '../audio/AudioEngine';
import type { WorldAssets } from './polyhaven';
import { createAvatarModel, type AvatarModel } from './avatars';
import { createBuildingTemplates } from './buildings';
import { SidelineCrowd } from './spectators';
import {
  ACCESSORY_KINDS,
  DEFAULT_SKIN,
  EXTRA_KINDS,
  getSkin,
  type CustomSkinConfig,
  type ExtraKind,
  type SkinDef,
  type SkinId,
} from './skins';
import {
  POWERUP_BADGE_SIZE,
  POWERUP_BURST,
  POWERUP_DURATION,
  POWERUP_GLOW_SIZE,
  POWERUP_KINDS,
  POWERUP_PITCH,
  buildPowerupTemplate,
  type PowerupKind,
  type PowerupVisual,
} from './powerups';

export type { PowerupKind } from './powerups';

export interface ActivePowerup {
  kind: PowerupKind;
  remaining: number;
  duration: number;
}

export interface PowerupPickup {
  kind: PowerupKind;
  /** Screen position of the token, 0 to 1 from the top left corner. */
  nx: number;
  ny: number;
}

export interface RunnerHud {
  distance: number;
  stars: number;
  combo: number;
  starPoints: number;
  powerups: ActivePowerup[];
}

export interface StarPickup {
  points: number;
  combo: number;
  /** Screen position of the star, 0 to 1 from the top left corner. */
  nx: number;
  ny: number;
  /** Short cheer text for combo steps, or null. */
  label: string | null;
}

export interface RunnerCallbacks {
  onQuestionTrigger: (kind: QuizTrigger) => void;
  onHud: (stats: RunnerHud) => void;
  onStar?: (pickup: StarPickup) => void;
  onPowerup?: (pickup: PowerupPickup) => void;
  onComboEnd?: () => void;
  onMilestone?: (meters: number) => void;
}

export interface RunnerOptions {
  /** Runner skin from the star shop. */
  skin?: SkinId;
  /** Jacket color and accessory for the custom skin. */
  customSkin?: CustomSkinConfig;
  /** Free run: no quiz questions, and a crash ends the run. */
  freeRun?: boolean;
}

type RunnerState = 'idle' | 'running' | 'paused' | 'over';
type ObstacleKind = 'low' | 'high' | 'bus' | 'truck';

interface ObstacleDims {
  w: number;
  h: number;
  d: number;
  centerY: number;
  yMin: number;
  yMax: number;
}

interface Obstacle {
  mesh: THREE.Object3D;
  active: boolean;
  kind: ObstacleKind;
  halfWidth: number;
  halfDepth: number;
  yMin: number;
  yMax: number;
  wheels: THREE.Object3D[];
  wheelRadius: number;
}

interface PlayerParts {
  avatar: THREE.Group;
  rig: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  ponytail: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  footL: THREE.Group;
  footR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  elbowL: THREE.Group;
  elbowR: THREE.Group;
  packGear: THREE.Group;
  skinMats: {
    skinTone: THREE.MeshStandardMaterial;
    jacket: THREE.MeshStandardMaterial;
    jacketDark: THREE.MeshStandardMaterial;
    sleeve: THREE.MeshStandardMaterial;
    shoes: THREE.MeshStandardMaterial;
    sole: THREE.MeshStandardMaterial;
    accent: THREE.MeshStandardMaterial;
    accentDark: THREE.MeshStandardMaterial;
    pants: THREE.MeshStandardMaterial;
    pantsLight: THREE.MeshStandardMaterial;
    strip: THREE.MeshStandardMaterial;
    hair: THREE.MeshStandardMaterial;
  };
  accessories: Record<(typeof ACCESSORY_KINDS)[number], THREE.Group>;
  accessoryMats: {
    main: THREE.MeshStandardMaterial;
    alt: THREE.MeshStandardMaterial;
    glass: THREE.MeshStandardMaterial;
  };
  extras: Record<ExtraKind, THREE.Group>;
  extraMats: {
    wings: THREE.MeshStandardMaterial;
  };
}

interface Star {
  group: THREE.Group;
  mesh: THREE.Mesh;
  glow: THREE.Sprite;
  active: boolean;
  phase: number;
  baseY: number;
}

interface Powerup {
  kind: PowerupKind;
  visual: PowerupVisual;
  active: boolean;
  phase: number;
}

interface ParticleSystem {
  points: THREE.Points;
  geometry: THREE.BufferGeometry;
  positions: Float32Array;
  colors: Float32Array;
  velocities: Float32Array;
  lives: Float32Array;
  maxLives: Float32Array;
  baseColors: Float32Array;
  cursor: number;
}

interface SpeedStreak {
  x: number;
  y: number;
  z: number;
  length: number;
}

interface Bush {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
}

const LANE_WIDTH = 2.1;
const LANE_X = [-LANE_WIDTH, 0, LANE_WIDTH];
const BASE_SPEED = 14;
const MAX_SPEED = 26;
const ACCELERATION = 0.22;
const GRAVITY = 17;
const JUMP_VELOCITY = 7.2;
const SLIDE_DURATION = 0.72;
const LAND_DURATION = 0.26;
const PLAYER_HALF_WIDTH = 0.32;
const PLAYER_HALF_DEPTH = 0.4;
const STANDING_HEIGHT = 1.62;
const SLIDING_HEIGHT = 0.85;
const SPAWN_Z = -66;
const DESPAWN_Z = 10;
const FIRST_QUIZ_DISTANCE = 170;
const QUIZ_GAP_MIN = 160;
const QUIZ_GAP_MAX = 210;
const LANE_DAMP = 13;
const GROUND_LENGTH = 240;
const GROUND_REPEAT = 26;
const POOL_COUNTS: Record<ObstacleKind, number> = { low: 8, high: 8, bus: 8, truck: 8 };
const PILLAR_PAIRS = 10;
const PILLAR_SPACING = 19;
const STAR_POOL = 40;
const STAR_TRAIL = 5;
const STAR_SPACING = 2.3;
const STAR_BASE_Y = 0.95;
const STAR_COMBO_WINDOW = 2.4;
const COMBO_MAX_MULT = 5;
const MILESTONE_STEP = 100;
const LAMP_COUNT = 8;
const LAMP_SPACING = 38;
const BENCH_COUNT = 8;
const BENCH_SPACING = 38;
const BUSH_COUNT = 70;
const BUSH_SPAN = 150;
const BUSH_NEAR_X = 10.2;
const BUSH_FAR_X = 15.0;
const BUILDING_SLOTS = 8;
const BUILDING_SPAN = 208;
const BUILDING_LIMIT = 24;
// Center-to-center gap to the next building on each side. Each list sums to BUILDING_SPAN.
const BUILDING_LEFT_GAPS = [27, 22, 30, 24, 31, 21, 28, 25];
const BUILDING_RIGHT_GAPS = [24, 31, 23, 28, 34, 22, 20, 26];
// Distance from the road center to each building's front wall, near to far.
const BUILDING_LEFT_FRONTS = [19.0, 18.4, 20.0, 18.8, 19.6, 18.4, 18.8, 20.2];
const BUILDING_RIGHT_FRONTS = [18.6, 19.8, 18.4, 19.2, 18.2, 19.4, 18.8, 19.8];
// Template index per slot, near to far (see createBuildingTemplates in buildings.ts).
const BUILDING_LEFT_ORDER = [12, 0, 7, 2, 14, 9, 6, 5];
const BUILDING_RIGHT_ORDER = [11, 4, 13, 10, 3, 1, 15, 8];
const STREAK_COUNT = 26;
const PARTICLE_COUNT = 200;
const TURF_TILE = 4;
const STAR_COLORS = ['#ffd23f', '#ffe680', '#ff9f1c', '#fff3b0'];
const FESTIVE_COLORS = ['#ff7a1f', '#17b6c9', '#ffd23f', '#ff5d8f', '#8bd450', '#fff6e6'];
const BUNTING_COLORS = ['#ff7a1f', '#17b6c9', '#ffd23f', '#ff5d8f', '#8bd450', '#fff6e6'];
const BUSH_COLORS = ['#2f9a52', '#268a47', '#3aad5c', '#1f7c40'];

const OBSTACLE_DIMS: Record<ObstacleKind, ObstacleDims> = {
  low: { w: 2.0, h: 1.08, d: 0.65, centerY: 0.54, yMin: 0, yMax: 1.0 },
  high: { w: 2.0, h: 0.78, d: 0.55, centerY: 1.57, yMin: 1.2, yMax: 1.98 },
  bus: { w: 2.05, h: 2.2, d: 8.8, centerY: 1.1, yMin: 0, yMax: 2.2 },
  truck: { w: 2.05, h: 2.1, d: 4.6, centerY: 1.05, yMin: 0, yMax: 2.1 },
};
const HEAVY_KINDS: ReadonlySet<ObstacleKind> = new Set(['bus', 'truck']);
const POWERUP_BASE_Y = 1.05;
const POWERUP_FIRST_DELAY = 3.2;
const POWERUP_GAP_MIN = 8.5;
const POWERUP_GAP_MAX = 12.5;
const MAGNET_RANGE_Z = 14;
const MAGNET_PULL = 8.5;

function comboLabel(combo: number): string | null {
  if (combo === 3) return 'NICE!';
  if (combo === 6) return 'GREAT!';
  if (combo === 10) return 'ON FIRE!';
  if (combo > 10 && combo % 5 === 0) return 'UNSTOPPABLE!';
  return null;
}

export class RunnerGame {
  private readonly container: HTMLElement;
  private readonly callbacks: RunnerCallbacks;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private lastFrame = 0;
  private readonly assets: WorldAssets | null;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly scrollMaps: THREE.Texture[] = [];
  private readonly turfMap: THREE.Texture;
  private readonly groundTileLength: number;
  private readonly pillars: THREE.InstancedMesh | null;
  private readonly sideProps: THREE.Object3D[] = [];
  private readonly sideHeight: number = 0;
  private readonly pillarZ: number[] = [];
  private readonly pillarDummy = new THREE.Object3D();
  private readonly playerParts: PlayerParts;
  private readonly obstacles: Obstacle[] = [];
  private readonly pools: Record<ObstacleKind, Obstacle[]> = { low: [], high: [], bus: [], truck: [] };
  private readonly glowTexture: THREE.CanvasTexture;
  private readonly beaconMat: THREE.MeshStandardMaterial;
  private readonly beaconGlowMat: THREE.SpriteMaterial;
  private readonly headlightMat: THREE.SpriteMaterial;
  private readonly shadowTexture: THREE.CanvasTexture;
  private readonly obstacleShadowGeo: THREE.PlaneGeometry;
  private readonly groundShadowMat: THREE.MeshBasicMaterial;
  private readonly playerShadow: THREE.Mesh;
  private readonly aura: THREE.Sprite;
  private readonly auraMaterial: THREE.SpriteMaterial;
  private readonly starList: Star[] = [];
  private readonly particles: ParticleSystem;
  private readonly scratchColor = new THREE.Color();
  private readonly speedLines: THREE.LineSegments;
  private readonly speedLineGeometry: THREE.BufferGeometry;
  private readonly speedLineMaterial: THREE.LineBasicMaterial;
  private readonly speedLinePositions: Float32Array;
  private readonly streaks: SpeedStreak[] = [];
  private readonly lampZ: number[] = [];
  private readonly lamps: THREE.Object3D[] = [];
  private readonly bunting: THREE.Object3D[] = [];
  private readonly benchZ: number[] = [];
  private readonly benchProps: THREE.Object3D[] = [];
  private readonly benchY: number;
  private readonly buildings: THREE.Object3D[] = [];
  private readonly buildingZ: number[] = [];
  private readonly bushes: Bush[] = [];
  private readonly bushDummy = new THREE.Object3D();
  private bushMesh: THREE.InstancedMesh | null = null;
  private readonly proj = new THREE.Vector3();
  private readonly spectators: SidelineCrowd;
  private readonly powerupList: Powerup[] = [];
  private readonly freeRun: boolean;
  private readonly powerTimers: Record<PowerupKind, number> = { shield: 0, magnet: 0, double: 0 };
  private readonly shieldBubble: THREE.Group;
  private readonly shieldLattice: THREE.Mesh;
  private powerTimer = POWERUP_FIRST_DELAY;
  private powerBag: PowerupKind[] = [];
  private shieldPulse = 0;

  private state: RunnerState = 'idle';
  private raf = 0;
  private time = 0;
  private distance = 0;
  private speed = BASE_SPEED;
  private lane = 1;
  private playerX = 0;
  private playerY = 0;
  private jumpVelocity = 0;
  private grounded = true;
  private sliding = false;
  private slideTimer = 0;
  private invuln = 0;
  private spawnTimer = 0.6;
  private nextQuizDistance = FIRST_QUIZ_DISTANCE;
  private hudTimer = 0;
  private swipeStart: { x: number; y: number; id: number } | null = null;
  private starTimer = 0.9;
  private combo = 0;
  private comboTimer = 0;
  private starsCollected = 0;
  private starPoints = 0;
  private nextMilestone = MILESTONE_STEP;
  private rowsSpawned = 0;
  private runPhase = 0;
  private landTimer = 0;
  private slideDustTimer = 0;
  private lastPlayerX = 0;
  private playerVX = 0;
  private heavyRumble = 0;
  private baseFov = 56;
  private avatarModel: AvatarModel | null = null;
  private avatarRequest = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    callbacks: RunnerCallbacks,
    assets: WorldAssets | null = null,
    options?: RunnerOptions,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.assets = assets;
    this.freeRun = options?.freeRun === true;

    const sky = assets?.sky ?? null;
    if (sky) {
      this.scene.background = sky;
      this.scene.environment = sky;
      this.scene.environmentIntensity = 0.8;
      this.scene.backgroundIntensity = 1.36;
      this.scene.fog = new THREE.Fog('#cfe8fa', 40, 98);
    } else {
      this.scene.background = new THREE.Color('#9fe0f2');
      this.scene.fog = new THREE.Fog('#9fe0f2', 38, 96);
    }

    this.camera = new THREE.PerspectiveCamera(56, 1, 0.1, 160);
    this.camera.position.set(0, 4.0, 6.2);
    this.camera.lookAt(0, 1.15, -7);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    this.container.append(this.renderer.domElement);

    const hemi = new THREE.HemisphereLight('#ffffff', sky ? '#8a9a78' : '#4b5563', sky ? 0.4 : 1.15);
    const sun = new THREE.DirectionalLight('#fff4dd', sky ? 1.25 : 1.5);
    sun.position.set(6, 12, 8);
    this.scene.add(hemi, sun);

    this.glowTexture = makeGlowTexture();
    this.shadowTexture = makeShadowTexture();
    this.beaconMat = new THREE.MeshStandardMaterial({
      color: '#ffd23f',
      emissive: '#ff6a00',
      emissiveIntensity: 1.6,
      roughness: 0.25,
      metalness: 0.1,
    });
    this.beaconGlowMat = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: '#ffb21a',
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.headlightMat = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: '#fff2bd',
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.obstacleShadowGeo = new THREE.PlaneGeometry(1, 1);
    this.groundShadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTexture,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.disposables.push(
      this.glowTexture,
      this.shadowTexture,
      this.beaconMat,
      this.beaconGlowMat,
      this.headlightMat,
      this.obstacleShadowGeo,
      this.groundShadowMat,
    );

    const groundZ = -GROUND_LENGTH / 2 + 20;

    // Sports field: bright mowed turf on both sides of the track.
    const turfTexture = makeTurfTexture();
    turfTexture.wrapS = THREE.RepeatWrapping;
    turfTexture.wrapT = THREE.RepeatWrapping;
    turfTexture.repeat.set(26, GROUND_LENGTH / TURF_TILE);
    turfTexture.anisotropy = 8;
    const turfGeo = new THREE.PlaneGeometry(120, GROUND_LENGTH);
    const turfMat = new THREE.MeshStandardMaterial({ map: turfTexture, color: '#70ad6e', roughness: 1, metalness: 0 });
    const turf = new THREE.Mesh(turfGeo, turfMat);
    turf.rotation.x = -Math.PI / 2;
    turf.position.set(0, -0.04, groundZ);
    this.scene.add(turf);
    this.turfMap = turfTexture;
    this.disposables.push(turfTexture, turfGeo, turfMat);

    // Ground: Poly Haven rubber gym floor with painted lane lines, or the canvas floor as a fallback.
    const groundGeo = new THREE.PlaneGeometry(9.6, GROUND_LENGTH);
    const groundMaps = assets?.ground ?? null;
    let groundMat: THREE.MeshStandardMaterial;
    if (groundMaps) {
      const tileSize = 2;
      const maps = [groundMaps.map, groundMaps.normalMap, groundMaps.armMap];
      for (const map of maps) {
        map.wrapS = THREE.RepeatWrapping;
        map.wrapT = THREE.RepeatWrapping;
        map.repeat.set(9.6 / tileSize, GROUND_LENGTH / tileSize);
        map.offset.set(0, 0);
      }
      groundMat = new THREE.MeshStandardMaterial({
        map: groundMaps.map,
        normalMap: groundMaps.normalMap,
        roughnessMap: groundMaps.armMap,
        metalnessMap: groundMaps.armMap,
        roughness: 1,
        metalness: 1,
        normalScale: new THREE.Vector2(0.7, 0.7),
      });
      this.disposables.push(groundGeo, groundMat);
      this.scrollMaps.push(...maps);
      this.groundTileLength = tileSize;

      const lineMat = new THREE.MeshStandardMaterial({ color: '#fff1d6', roughness: 0.85 });
      this.disposables.push(lineMat);
      const lines: Array<[number, number]> = [
        [-4.6, 0.12],
        [4.6, 0.12],
        [-1.05, 0.07],
        [1.05, 0.07],
      ];
      for (const [x, width] of lines) {
        const lineGeo = new THREE.PlaneGeometry(width, GROUND_LENGTH);
        this.disposables.push(lineGeo);
        const line = new THREE.Mesh(lineGeo, lineMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(x, 0.02, groundZ);
        this.scene.add(line);
      }
    } else {
      const groundTex = makeGroundTexture();
      groundTex.wrapS = THREE.RepeatWrapping;
      groundTex.wrapT = THREE.RepeatWrapping;
      groundTex.repeat.set(1, GROUND_REPEAT);
      groundMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95 });
      this.disposables.push(groundTex, groundGeo, groundMat);
      this.scrollMaps.push(groundTex);
      this.groundTileLength = GROUND_LENGTH / GROUND_REPEAT;
    }
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, groundZ);
    this.scene.add(ground);

    // Side rails with a cream top cap.
    const railGeo = new THREE.BoxGeometry(0.45, 0.55, GROUND_LENGTH);
    const railMat = new THREE.MeshStandardMaterial({ color: '#12a3b5', roughness: 0.8 });
    const railCapGeo = new THREE.BoxGeometry(0.52, 0.07, GROUND_LENGTH);
    const railCapMat = new THREE.MeshStandardMaterial({ color: '#fff6e6', roughness: 0.7 });
    this.disposables.push(railGeo, railMat, railCapGeo, railCapMat);
    for (const x of [-5.05, 5.05]) {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(x, 0.275, groundZ);
      this.scene.add(rail);
      const cap = new THREE.Mesh(railCapGeo, railCapMat);
      cap.position.set(x, 0.585, groundZ);
      this.scene.add(cap);
    }

    // Side markers: Poly Haven wet floor signs, or colored pillars as a fallback.
    const sideTemplate = assets?.side ?? null;
    if (sideTemplate) {
      this.pillars = null;
      this.sideHeight = sideTemplate.height;
      for (let i = 0; i < PILLAR_PAIRS * 2; i++) {
        const prop = sideTemplate.object.clone(true);
        this.sideProps.push(prop);
        this.scene.add(prop);
      }
      for (let pair = 0; pair < PILLAR_PAIRS; pair++) this.pillarZ.push(12 - pair * PILLAR_SPACING);
    } else {
      const pillarGeo = new THREE.BoxGeometry(0.36, 2.7, 0.36);
      const pillarMat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
      this.disposables.push(pillarGeo, pillarMat);
      const pillars = new THREE.InstancedMesh(pillarGeo, pillarMat, PILLAR_PAIRS * 2);
      pillars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      pillars.frustumCulled = false;
      const pillarColors = [new THREE.Color('#ff7a1f'), new THREE.Color('#17b6c9'), new THREE.Color('#fff8ec')];
      for (let pair = 0; pair < PILLAR_PAIRS; pair++) {
        this.pillarZ.push(12 - pair * PILLAR_SPACING);
        const color = pillarColors[pair % pillarColors.length];
        pillars.setColorAt(pair * 2, color);
        pillars.setColorAt(pair * 2 + 1, color);
      }
      if (pillars.instanceColor) pillars.instanceColor.needsUpdate = true;
      this.pillars = pillars;
      this.scene.add(pillars);
    }

    // Lamp posts on the grass, with two bunting arcs per pair of lamps.
    const lampTemplate = buildLampPost(this.disposables, this.glowTexture);
    for (let i = 0; i < LAMP_COUNT; i++) this.lampZ.push(-13 - i * LAMP_SPACING);
    for (let i = 0; i < LAMP_COUNT * 2; i++) {
      const lamp = lampTemplate.clone(true);
      this.lamps.push(lamp);
      this.scene.add(lamp);
    }
    const buntingTemplate = buildBunting(this.disposables);
    for (let i = 0; i < LAMP_COUNT * 2; i++) {
      const arc = buntingTemplate.clone(true);
      this.bunting.push(arc);
      this.scene.add(arc);
    }

    // Poly Haven benches on the grass, one every second lamp, side to side.
    const benchTemplate = assets?.bench ?? null;
    this.benchY = benchTemplate ? benchTemplate.height / 2 - 0.04 : 0;
    if (benchTemplate) {
      for (let i = 0; i < BENCH_COUNT; i++) {
        const bench = benchTemplate.object.clone(true);
        this.benchProps.push(bench);
        this.scene.add(bench);
        this.benchZ.push(-32 - i * BENCH_SPACING);
      }
    }

    // School buildings on both sides of the track, behind the lawn.
    const buildingShadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTexture,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    this.disposables.push(buildingShadowMat);
    const buildingTemplates = createBuildingTemplates(this.disposables, buildingShadowMat);
    for (const side of [-1, 1] as const) {
      const order = side < 0 ? BUILDING_LEFT_ORDER : BUILDING_RIGHT_ORDER;
      const gaps = side < 0 ? BUILDING_LEFT_GAPS : BUILDING_RIGHT_GAPS;
      const fronts = side < 0 ? BUILDING_LEFT_FRONTS : BUILDING_RIGHT_FRONTS;
      let z = 22;
      for (let slot = 0; slot < BUILDING_SLOTS; slot++) {
        const template = buildingTemplates[order[slot]];
        const building = template.object.clone(true);
        building.position.set(side * (fronts[slot] + template.depth / 2), -0.04, z);
        building.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        this.buildings.push(building);
        this.buildingZ.push(z);
        this.scene.add(building);
        z -= gaps[slot];
      }
    }

    this.buildBushes();

    this.spectators = new SidelineCrowd(this.scene, this.disposables);

    this.buildObstaclePool('low');
    this.buildObstaclePool('high');
    this.buildObstaclePool('bus');
    this.buildObstaclePool('truck');

    this.buildStars();
    this.buildPowerups();

    this.particles = createParticleSystem(PARTICLE_COUNT, this.glowTexture, this.disposables);
    this.scene.add(this.particles.points);

    const skin = getSkin(options?.skin ?? DEFAULT_SKIN, options?.customSkin);
    this.playerParts = buildPlayer(this.disposables);
    applySkinToPlayer(this.playerParts, skin);
    this.scene.add(this.playerParts.avatar);
    if (skin.model) void this.swapToAvatarModel(skin.model);

    const playerShadow = new THREE.Mesh(this.obstacleShadowGeo, this.groundShadowMat);
    playerShadow.rotation.x = -Math.PI / 2;
    playerShadow.position.set(0, 0.035, 0.05);
    playerShadow.scale.set(1.05, 0.72, 1);
    this.playerShadow = playerShadow;
    this.scene.add(playerShadow);

    this.auraMaterial = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: '#ffcf4d',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.aura = new THREE.Sprite(this.auraMaterial);
    this.aura.visible = false;
    this.aura.scale.set(2.4, 2.4, 1);
    this.scene.add(this.aura);
    this.disposables.push(this.auraMaterial);

    // Translucent bubble for the shield power-up and the short revive shield.
    const shieldGroup = new THREE.Group();
    const shieldShellGeo = new THREE.SphereGeometry(0.92, 24, 16);
    const shieldShellMat = new THREE.MeshBasicMaterial({
      color: '#3aa5ff',
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shieldLatticeGeo = new THREE.SphereGeometry(0.96, 10, 6);
    const shieldLatticeMat = new THREE.MeshBasicMaterial({
      color: '#7fd0ff',
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      wireframe: true,
    });
    const shieldLattice = new THREE.Mesh(shieldLatticeGeo, shieldLatticeMat);
    shieldGroup.add(new THREE.Mesh(shieldShellGeo, shieldShellMat), shieldLattice);
    shieldGroup.visible = false;
    this.scene.add(shieldGroup);
    this.shieldBubble = shieldGroup;
    this.shieldLattice = shieldLattice;
    this.disposables.push(shieldShellGeo, shieldShellMat, shieldLatticeGeo, shieldLatticeMat);

    // Speed streaks on the sides of the track.
    this.speedLinePositions = new Float32Array(STREAK_COUNT * 6);
    for (let i = 0; i < STREAK_COUNT; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      this.streaks.push({
        x: side * (2.3 + Math.random() * 2.2),
        y: 0.08 + Math.random() * 1.5,
        z: -46 + Math.random() * 48,
        length: 2 + Math.random() * 2.6,
      });
    }
    this.speedLineGeometry = new THREE.BufferGeometry();
    this.speedLineGeometry.setAttribute('position', new THREE.BufferAttribute(this.speedLinePositions, 3));
    this.speedLineMaterial = new THREE.LineBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.speedLines = new THREE.LineSegments(this.speedLineGeometry, this.speedLineMaterial);
    this.speedLines.frustumCulled = false;
    this.scene.add(this.speedLines);
    this.disposables.push(this.speedLineGeometry, this.speedLineMaterial);

    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerCancel);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);

    this.updateScenery(0);
    this.onResize();
    this.renderer.render(this.scene, this.camera);
    this.lastFrame = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  startRun(): void {
    this.restart();
  }

  restart(): void {
    for (const obstacle of this.obstacles) this.deactivate(obstacle);
    for (const star of this.starList) {
      star.active = false;
      star.group.visible = false;
    }
    for (const item of this.powerupList) {
      item.active = false;
      item.visual.group.visible = false;
    }
    this.resetParticles();
    this.time = 0;
    this.distance = 0;
    this.speed = BASE_SPEED;
    this.lane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.jumpVelocity = 0;
    this.grounded = true;
    this.sliding = false;
    this.slideTimer = 0;
    this.invuln = 0;
    this.spawnTimer = 0.6;
    this.nextQuizDistance = FIRST_QUIZ_DISTANCE;
    this.hudTimer = 1;
    this.starTimer = 0.9;
    this.combo = 0;
    this.comboTimer = 0;
    this.starsCollected = 0;
    this.starPoints = 0;
    this.nextMilestone = MILESTONE_STEP;
    this.rowsSpawned = 0;
    this.runPhase = 0;
    this.landTimer = 0;
    this.slideDustTimer = 0;
    this.lastPlayerX = 0;
    this.playerVX = 0;
    this.heavyRumble = 0;
    this.auraMaterial.opacity = 0;
    this.aura.visible = false;
    audio.setRumble(0);
    this.powerTimers.shield = 0;
    this.powerTimers.magnet = 0;
    this.powerTimers.double = 0;
    this.powerTimer = POWERUP_FIRST_DELAY;
    this.powerBag = [];
    this.shieldPulse = 0;
    this.shieldBubble.visible = false;
    this.spectators.reset();
    this.spectators.cheer(0.5);

    const { avatar } = this.playerParts;
    avatar.visible = true;
    avatar.position.set(0, 0, 0);
    this.resetPlayerPose();
    this.camera.position.set(0, 4.0, 6.2);
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
    this.playerShadow.position.set(0, 0.035, 0.05);
    this.playerShadow.scale.set(1.05, 0.72, 1);

    this.state = 'running';
    this.lastFrame = performance.now();
    this.callbacks.onHud(this.snapshot());
  }

  /** Replace the built-in runner with the skin's CC0 avatar model. Falls back to the built-in runner on error. */
  private async swapToAvatarModel(slug: string): Promise<void> {
    const request = ++this.avatarRequest;
    const model = await createAvatarModel(slug);
    if (request !== this.avatarRequest || this.disposed) {
      model?.dispose();
      return;
    }
    if (!model) return;
    this.avatarModel = model;
    this.playerParts.rig.visible = false;
    this.playerParts.avatar.add(model.holder);
  }

  private resetPlayerPose(): void {
    const p = this.playerParts;
    p.rig.position.set(0, 0, 0);
    p.rig.rotation.set(0, 0, 0);
    p.torso.rotation.set(0, 0, 0);
    p.head.rotation.set(0, 0, 0);
    p.ponytail.rotation.set(-0.55, 0, 0);
    p.accessories.bubble.position.y = 0;
    for (const joint of [
      p.legL,
      p.legR,
      p.kneeL,
      p.kneeR,
      p.footL,
      p.footR,
      p.armL,
      p.armR,
      p.elbowL,
      p.elbowR,
    ]) {
      joint.rotation.set(0, 0, 0);
    }
    p.armL.rotation.z = -0.1;
    p.armR.rotation.z = 0.1;
  }

  pause(): void {
    if (this.state === 'running') {
      this.state = 'paused';
      audio.setRumble(0);
    }
  }

  resume(): void {
    if (this.state === 'paused') {
      this.state = 'running';
      this.lastFrame = performance.now();
    }
  }

  revive(): void {
    for (const obstacle of this.obstacles) this.deactivate(obstacle);
    this.playerY = 0;
    this.jumpVelocity = 0;
    this.grounded = true;
    this.sliding = false;
    this.slideTimer = 0;
    this.landTimer = 0;
    this.slideDustTimer = 0;
    this.rowsSpawned = 0;
    this.runPhase = 0;
    this.playerVX = 0;
    this.heavyRumble = 0;
    this.spawnTimer = 0.9;
    this.invuln = 2.2;
    this.playerParts.avatar.visible = true;
    this.resetPlayerPose();
    this.playerParts.avatar.position.set(this.playerX, 0, 0);
    this.cheerCrowd(1);
    this.state = 'running';
    this.lastFrame = performance.now();
  }

  endRun(): void {
    if (this.state === 'over') return;
    this.state = 'over';
    audio.setRumble(0);
    this.playerParts.avatar.visible = true;
  }

  getDistance(): number {
    return this.distance;
  }

  dispose(): void {
    this.disposed = true;
    this.avatarRequest++;
    this.avatarModel?.dispose();
    this.avatarModel = null;
    cancelAnimationFrame(this.raf);
    audio.setRumble(0);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerCancel);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.pillars?.dispose();
    this.bushMesh?.dispose();
    for (const item of this.disposables) item.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.state = 'over';
  }

  private tick = (): void => {
    this.raf = requestAnimationFrame(this.tick);
    const now = performance.now();
    const dt = Math.min((now - this.lastFrame) / 1000, 0.05);
    this.lastFrame = now;
    if (this.state !== 'running') return;
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
  };

  private snapshot(): RunnerHud {
    const powerups: ActivePowerup[] = [];
    for (const kind of POWERUP_KINDS) {
      const remaining = this.powerTimers[kind];
      if (remaining > 0) powerups.push({ kind, remaining, duration: POWERUP_DURATION[kind] });
    }
    return {
      distance: Math.floor(this.distance),
      stars: this.starsCollected,
      combo: this.combo,
      starPoints: this.starPoints,
      powerups,
    };
  }

  private update(dt: number): void {
    this.time += dt;
    this.speed = Math.min(MAX_SPEED, this.speed + ACCELERATION * dt);
    this.distance += this.speed * dt;

    for (const kind of POWERUP_KINDS) {
      if (this.powerTimers[kind] > 0) {
        this.powerTimers[kind] = Math.max(0, this.powerTimers[kind] - dt);
      }
    }

    if (this.distance >= this.nextMilestone) {
      const meters = this.nextMilestone;
      this.nextMilestone += MILESTONE_STEP;
      this.callbacks.onMilestone?.(meters);
      this.spawnBurst(this.playerX, 1.6, -1.4, 44, FESTIVE_COLORS, 3.5, 9, 6.5, 0.95);
      audio.play('milestone');
      this.cheerCrowd(0.8);
    }

    if (!this.freeRun && this.distance >= this.nextQuizDistance) {
      this.nextQuizDistance = this.distance + THREE.MathUtils.randFloat(QUIZ_GAP_MIN, QUIZ_GAP_MAX);
      this.state = 'paused';
      audio.setRumble(0);
      this.callbacks.onHud(this.snapshot());
      this.callbacks.onQuestionTrigger('random');
      return;
    }

    this.updateScenery(dt);
    this.updateParticles(dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        const lost = this.combo;
        this.comboTimer = 0;
        this.combo = 0;
        if (lost >= 2) this.callbacks.onComboEnd?.();
        this.callbacks.onHud(this.snapshot());
      }
    }

    const targetX = LANE_X[this.lane];
    this.playerX = THREE.MathUtils.damp(this.playerX, targetX, LANE_DAMP, dt);

    if (this.sliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0) this.sliding = false;
      this.slideDustTimer -= dt;
      if (this.slideDustTimer <= 0) {
        this.slideDustTimer = 0.055;
        this.spawnBurst(
          this.playerX + (Math.random() - 0.5) * 0.28,
          0.1,
          0.35,
          2,
          ['#fff1d6', '#ffd8a8', '#dce3ea'],
          0.7,
          2.0,
          0.9,
          0.34,
        );
      }
    }
    if (this.landTimer > 0) this.landTimer = Math.max(0, this.landTimer - dt);
    if (!this.grounded) {
      this.jumpVelocity -= GRAVITY * dt;
      this.playerY += this.jumpVelocity * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.jumpVelocity = 0;
        this.grounded = true;
        this.landTimer = LAND_DURATION;
        this.spawnBurst(this.playerX, 0.1, 0.18, 14, ['#fff6e6', '#ffd9a8', '#d8dde4'], 1.2, 3.4, 2.2, 0.45);
      }
    }

    if (this.invuln > 0) {
      this.invuln -= dt;
      this.playerParts.avatar.visible = this.invuln <= 0 || Math.floor(this.time * 14) % 2 === 0;
    }

    this.animatePlayer(dt);
    this.updateStars(dt);

    for (const obstacle of this.obstacles) {
      if (!obstacle.active) continue;
      const mesh = obstacle.mesh;
      mesh.position.z += this.speed * dt;
      if (obstacle.wheels.length > 0) {
        const spin = (this.speed * dt) / obstacle.wheelRadius;
        for (const wheel of obstacle.wheels) wheel.rotation.x += spin;
      }
      if (mesh.position.z - obstacle.halfDepth > DESPAWN_Z - 2) {
        this.deactivate(obstacle);
        continue;
      }
      if (this.invuln <= 0 && this.hitsPlayer(obstacle)) {
        if (this.powerTimers.shield > 0) {
          this.smashObstacle(obstacle);
          this.callbacks.onHud(this.snapshot());
          continue;
        }
        this.state = 'paused';
        audio.setRumble(0);
        audio.play('crash');
        this.spawnBurst(this.playerX, 1.1, 0.2, 22, ['#fff6e6', '#ffd23f', '#ff7a1f'], 2.5, 6, 5, 0.5);
        this.callbacks.onHud(this.snapshot());
        this.callbacks.onQuestionTrigger('death');
        return;
      }
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnRow();
      const gap = THREE.MathUtils.randFloat(12.8, 15.4);
      this.spawnTimer = THREE.MathUtils.clamp(gap / this.speed, 0.62, 1.2);
    }

    this.starTimer -= dt;
    if (this.starTimer <= 0) {
      this.spawnStarTrail();
      this.starTimer = THREE.MathUtils.randFloat(1.7, 2.4);
    }

    this.powerTimer -= dt;
    if (this.powerTimer <= 0) {
      this.powerTimer = this.spawnPowerup() ? THREE.MathUtils.randFloat(POWERUP_GAP_MIN, POWERUP_GAP_MAX) : 0.9;
    }
    this.updatePowerups(dt);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.1) {
      this.hudTimer = 0;
      this.callbacks.onHud(this.snapshot());
    }
  }

  private animatePlayer(dt: number): void {
    const p = this.playerParts;
    const { avatar, rig, torso, head, ponytail } = p;
    const speedNorm = THREE.MathUtils.clamp((this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED), 0, 1);
    const running = this.grounded && !this.sliding;
    const cadence = 8.2 + this.speed * 0.24;
    this.runPhase += dt * cadence * (running ? 1 : 0.45);
    const phase = this.runPhase;
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    // The bubble helmet floats on a slow bob when Comet is equipped.
    p.accessories.bubble.position.y = Math.sin(this.time * 2.6) * 0.012;
    p.extras.scarf.rotation.z = Math.sin(this.time * 6.2) * 0.07;

    // A full gait pose is built from targets, then every joint is eased toward it.
    let rigY = running ? Math.cos(phase * 2) * 0.032 - 0.02 : 0;
    let torsoRX = -0.14 - speedNorm * 0.06;
    let torsoRY = -s * 0.14;
    let torsoRZ = 0;
    let headRX = 0.07 + speedNorm * 0.03;
    let headRY = s * 0.07;
    let headRZ = 0;
    let legL = s * 0.82;
    let legR = -s * 0.82;
    let kneeL = -(0.14 + 1.28 * Math.pow(Math.max(0, c), 1.35));
    let kneeR = -(0.14 + 1.28 * Math.pow(Math.max(0, -c), 1.35));
    let armLx = -s * 0.78;
    let armRx = s * 0.78;
    let armLz = -0.1 - speedNorm * 0.02;
    let armRz = 0.1 + speedNorm * 0.02;
    let elbowL = 1.12 + Math.max(0, s) * 0.36;
    let elbowR = 1.12 + Math.max(0, -s) * 0.36;
    let footLx = 0;
    let footRx = 0;
    let ponyX = -0.55 - speedNorm * 0.18;
    let ponyZ = s * 0.12;
    let jointLambda = 20;
    let rigLambda = 24;

    if (!this.grounded) {
      // Jump: drive one knee up, kick the other leg back, and throw both arms out for balance.
      const up = THREE.MathUtils.clamp(this.jumpVelocity / 4.2, 0, 1);
      rigY = 0.02;
      torsoRX = THREE.MathUtils.lerp(-0.1, -0.32, up);
      torsoRY = 0.08 * (1 - up);
      headRX = THREE.MathUtils.lerp(0.02, 0.2, up);
      legL = THREE.MathUtils.lerp(0.45, 1.15, up);
      legR = THREE.MathUtils.lerp(0.1, -0.62, up);
      kneeL = THREE.MathUtils.lerp(-0.5, -1.45, up);
      kneeR = THREE.MathUtils.lerp(-0.35, -0.95, up);
      armLx = THREE.MathUtils.lerp(0.2, 0.55, up);
      armRx = THREE.MathUtils.lerp(0.35, 0.45, up);
      armLz = -0.55 - up * 0.3;
      armRz = 0.55 + up * 0.3;
      elbowL = THREE.MathUtils.lerp(0.95, 0.8, up);
      elbowR = THREE.MathUtils.lerp(0.95, 0.8, up);
      footLx = -(legL + kneeL) * 0.55 - 0.1;
      footRx = -(legR + kneeR) * 0.55 - 0.1;
      ponyX = THREE.MathUtils.lerp(-0.45, -1.0, up);
      ponyZ = 0;
      jointLambda = 15;
      rigLambda = 16;
    } else if (this.sliding) {
      // Feet-first slide: hips drop close to the floor, one leg reaches forward, arms stay tucked.
      rigY = -0.63;
      torsoRX = 1.3;
      torsoRY = -0.14;
      headRX = -0.82;
      headRY = 0.12;
      legL = 1.48;
      kneeL = -0.1;
      legR = 2.05;
      kneeR = -2.08;
      armLx = 0.12;
      armRx = -0.18;
      armLz = -0.22;
      armRz = 0.36;
      elbowL = 1.35;
      elbowR = 1.05;
      footLx = 0.15;
      footRx = 0.1;
      ponyX = 0.15;
      ponyZ = 0;
      jointLambda = 17;
      rigLambda = 18;
    } else {
      footLx = -(legL + kneeL) * 0.78 + 0.12 * Math.max(0, s) - 0.16 * Math.max(0, -s);
      footRx = -(legR + kneeR) * 0.78 + 0.12 * Math.max(0, -s) - 0.16 * Math.max(0, s);

      if (this.landTimer > 0) {
        const progress = 1 - this.landTimer / LAND_DURATION;
        const impact = Math.sin(Math.PI * progress);
        rigY -= 0.085 * impact;
        torsoRX -= 0.22 * impact;
        legL = THREE.MathUtils.lerp(legL, 0.48, impact * 0.8);
        legR = THREE.MathUtils.lerp(legR, -0.28, impact * 0.8);
        kneeL = THREE.MathUtils.lerp(kneeL, -0.82, impact);
        kneeR = THREE.MathUtils.lerp(kneeR, -0.64, impact);
        armLx = THREE.MathUtils.lerp(armLx, 0.55, impact * 0.7);
        armRx = THREE.MathUtils.lerp(armRx, 0.55, impact * 0.7);
        headRX += 0.08 * impact;
        footLx = -(legL + kneeL) * 0.78;
        footRx = -(legR + kneeR) * 0.78;
      }
    }

    // Lean into lane changes using the runner's real side velocity.
    const rawVX = (this.playerX - this.lastPlayerX) / Math.max(dt, 0.001);
    this.lastPlayerX = this.playerX;
    this.playerVX = THREE.MathUtils.damp(this.playerVX, rawVX, 12, dt);
    const bank = THREE.MathUtils.clamp(-this.playerVX * 0.03, -0.26, 0.26) * (this.grounded ? 1 : 0.55);
    torsoRZ = -bank * 0.25;
    headRZ = -bank * 0.12;

    rig.position.y = THREE.MathUtils.damp(rig.position.y, rigY, rigLambda, dt);
    rig.rotation.x = THREE.MathUtils.damp(rig.rotation.x, 0, rigLambda, dt);
    torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x, torsoRX, jointLambda, dt);
    torso.rotation.y = THREE.MathUtils.damp(torso.rotation.y, torsoRY, jointLambda, dt);
    torso.rotation.z = THREE.MathUtils.damp(torso.rotation.z, torsoRZ, jointLambda, dt);
    head.rotation.x = THREE.MathUtils.damp(head.rotation.x, headRX, jointLambda, dt);
    head.rotation.y = THREE.MathUtils.damp(head.rotation.y, headRY, jointLambda, dt);
    head.rotation.z = THREE.MathUtils.damp(head.rotation.z, headRZ, jointLambda, dt);
    p.legL.rotation.x = THREE.MathUtils.damp(p.legL.rotation.x, legL, jointLambda, dt);
    p.legR.rotation.x = THREE.MathUtils.damp(p.legR.rotation.x, legR, jointLambda, dt);
    p.kneeL.rotation.x = THREE.MathUtils.damp(p.kneeL.rotation.x, kneeL, jointLambda, dt);
    p.kneeR.rotation.x = THREE.MathUtils.damp(p.kneeR.rotation.x, kneeR, jointLambda, dt);
    p.footL.rotation.x = THREE.MathUtils.damp(p.footL.rotation.x, footLx, jointLambda, dt);
    p.footR.rotation.x = THREE.MathUtils.damp(p.footR.rotation.x, footRx, jointLambda, dt);
    p.armL.rotation.x = THREE.MathUtils.damp(p.armL.rotation.x, armLx, jointLambda, dt);
    p.armR.rotation.x = THREE.MathUtils.damp(p.armR.rotation.x, armRx, jointLambda, dt);
    p.armL.rotation.z = THREE.MathUtils.damp(p.armL.rotation.z, armLz, jointLambda, dt);
    p.armR.rotation.z = THREE.MathUtils.damp(p.armR.rotation.z, armRz, jointLambda, dt);
    p.elbowL.rotation.x = THREE.MathUtils.damp(p.elbowL.rotation.x, elbowL, jointLambda, dt);
    p.elbowR.rotation.x = THREE.MathUtils.damp(p.elbowR.rotation.x, elbowR, jointLambda, dt);
    ponytail.rotation.x = THREE.MathUtils.damp(ponytail.rotation.x, ponyX, 12, dt);
    ponytail.rotation.z = THREE.MathUtils.damp(ponytail.rotation.z, ponyZ, 10, dt);

    this.avatarModel?.update(dt, this.grounded, this.sliding, speedNorm);

    avatar.position.set(this.playerX, this.playerY, 0);
    avatar.rotation.x = THREE.MathUtils.damp(avatar.rotation.x, 0, 16, dt);
    avatar.rotation.z = THREE.MathUtils.damp(avatar.rotation.z, bank, 12, dt);
    avatar.scale.y = THREE.MathUtils.damp(avatar.scale.y, 1, 12, dt);

    // Blob shadow under the runner: gets smaller when the runner is in the air.
    const lift = THREE.MathUtils.clamp(this.playerY / 1.6, 0, 1);
    const shrink = 1 - lift * 0.45;
    this.playerShadow.position.set(this.playerX, 0.035, 0.05);
    this.playerShadow.scale.set(1.05 * shrink, 0.72 * shrink, 1);

    // Golden glow around the runner while a combo is alive.
    const auraTarget = this.combo >= 3 ? 0.32 : 0;
    this.auraMaterial.opacity = THREE.MathUtils.damp(this.auraMaterial.opacity, auraTarget, 8, dt);
    this.aura.visible = this.auraMaterial.opacity > 0.015;
    if (this.aura.visible) {
      this.aura.position.set(this.playerX, this.playerY + 0.85, 0.7);
      const auraScale = 2.4 + Math.sin(this.time * 9) * 0.16 + Math.min(this.combo, 10) * 0.05;
      this.aura.scale.set(auraScale, auraScale, 1);
    }

    // Shield bubble around the runner for the shield power-up or the revive shield.
    const shieldOn = this.powerTimers.shield > 0;
    const guarded = shieldOn || this.invuln > 0;
    this.shieldPulse = Math.max(0, this.shieldPulse - dt * 2.6);
    const shieldBlink = shieldOn && this.powerTimers.shield < 1.4 && Math.floor(this.time * 9) % 2 === 0;
    this.shieldBubble.visible = guarded && !shieldBlink;
    if (this.shieldBubble.visible) {
      const base = shieldOn ? 1 : 0.84;
      const pulse = 1 + Math.sin(this.time * 7.5) * 0.035 + this.shieldPulse * 0.22;
      this.shieldBubble.position.set(this.playerX, this.playerY + 0.86, 0.02);
      this.shieldBubble.scale.setScalar(base * pulse);
      this.shieldLattice.rotation.y = this.time * 1.5;
      this.shieldLattice.rotation.x = this.time * 0.9;
    }

    // Heavy vehicles make the camera shake, widen the view, and send a low rumble.
    let rumbleTarget = 0;
    for (const obstacle of this.obstacles) {
      if (!obstacle.active || !HEAVY_KINDS.has(obstacle.kind)) continue;
      const z = obstacle.mesh.position.z;
      const proximity = THREE.MathUtils.clamp(1 - Math.abs(z + 5) / 28, 0, 1);
      const lane = 0.55 + 0.45 * THREE.MathUtils.clamp(1 - Math.abs(obstacle.mesh.position.x - this.playerX) / 4.4, 0, 1);
      rumbleTarget = Math.max(rumbleTarget, proximity * proximity * lane);
    }
    this.heavyRumble = THREE.MathUtils.damp(this.heavyRumble, rumbleTarget, 6, dt);
    audio.setRumble(this.heavyRumble * 0.9);

    const shake = this.heavyRumble * 0.055;
    const slideBlend = this.sliding && this.grounded ? THREE.MathUtils.clamp(-rig.position.y / 0.63, 0, 1) : 0;
    const camX = THREE.MathUtils.damp(this.camera.position.x, this.playerX * 0.22, 6, dt) + Math.sin(this.time * 61) * shake * 0.55;
    const camY = 4.0 + Math.sin(this.time * 47 + 1.3) * shake;
    const camZ = 6.2 - this.heavyRumble * 0.22 + slideBlend * 0.55;
    this.camera.position.set(camX, camY, camZ);
    const targetFov = this.baseFov + speedNorm * 2.5 + this.heavyRumble * 1.6;
    const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
    if (Math.abs(nextFov - this.camera.fov) > 0.002) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.lookAt(
      this.playerX * 0.12,
      1.15 - slideBlend * 0.42 + Math.cos(this.time * 53) * shake * 0.35,
      -7,
    );

    const pulse = 0.5 + 0.5 * Math.sin(this.time * 9.5);
    this.beaconMat.emissiveIntensity = 1.1 + pulse * 1.8;
    this.beaconGlowMat.opacity = 0.35 + pulse * 0.55;
    this.headlightMat.opacity = 0.45 + pulse * 0.08 + this.heavyRumble * 0.18;
  }

  private hitsPlayer(obstacle: Obstacle): boolean {
    const pos = obstacle.mesh.position;
    if (Math.abs(pos.z) > obstacle.halfDepth + PLAYER_HALF_DEPTH) return false;
    if (Math.abs(this.playerX - pos.x) > obstacle.halfWidth + PLAYER_HALF_WIDTH) return false;
    const bottom = this.playerY;
    const top = this.playerY + (this.sliding ? SLIDING_HEIGHT : STANDING_HEIGHT);
    return bottom < obstacle.yMax && top > obstacle.yMin;
  }

  private pickHeavy(): 'bus' | 'truck' {
    return Math.random() < 0.45 ? 'bus' : 'truck';
  }

  private spawnRow(): void {
    const row = this.rowsSpawned++;
    // Opening set piece: a truck on the left, a barricade in the middle, then a bus on the right.
    if (row === 0) {
      this.spawnObstacle('truck', 0);
      return;
    }
    if (row === 1) {
      this.spawnObstacle('low', 1);
      return;
    }
    if (row === 2) {
      this.spawnObstacle('bus', 2);
      return;
    }

    const roll = Math.random();
    const allLowChance = this.distance > 140 ? 0.12 : 0;
    const allHighChance = this.distance > 210 ? 0.1 : 0;
    if (roll < allLowChance) {
      this.spawnAll('low');
      return;
    }
    if (roll < allLowChance + allHighChance) {
      this.spawnAll('high');
      return;
    }

    if (this.distance > 45 && roll < 0.62) {
      const freeLane = Math.floor(Math.random() * 3);
      const lanes = [0, 1, 2].filter((lane) => lane !== freeLane);
      const heavy = this.pickHeavy();
      const other: ObstacleKind = Math.random() < 0.42 ? (Math.random() < 0.5 ? 'low' : 'high') : this.pickHeavy();
      const kinds: ObstacleKind[] = Math.random() < 0.5 ? [heavy, other] : [other, heavy];
      this.spawnObstacle(kinds[0], lanes[0]);
      this.spawnObstacle(kinds[1], lanes[1]);
      return;
    }

    if (roll < 0.86) {
      const kind: ObstacleKind = Math.random() < 0.68 ? this.pickHeavy() : Math.random() < 0.5 ? 'low' : 'high';
      this.spawnObstacle(kind, Math.floor(Math.random() * 3));
      return;
    }

    this.spawnObstacle(Math.random() < 0.5 ? 'low' : 'high', Math.floor(Math.random() * 3));
  }

  private spawnAll(kind: ObstacleKind): void {
    for (let lane = 0; lane < 3; lane++) this.spawnObstacle(kind, lane);
  }

  private spawnObstacle(kind: ObstacleKind, lane: number): void {
    const obstacle = this.pools[kind].find((item) => !item.active);
    if (!obstacle) return;
    obstacle.active = true;
    obstacle.mesh.visible = true;
    obstacle.mesh.position.set(LANE_X[lane], OBSTACLE_DIMS[kind].centerY, SPAWN_Z);
  }

  private deactivate(obstacle: Obstacle): void {
    obstacle.active = false;
    obstacle.mesh.visible = false;
  }

  // ---------- Power-ups and crowd ----------

  /** Raise the sideline crowd's excitement and throw confetti from the grass. */
  cheerCrowd(amount = 1): void {
    this.spectators.cheer(amount);
    const spot = this.spectators.pickCheerSpot();
    if (spot) this.spawnBurst(spot.x, 2.0, spot.z, 16, FESTIVE_COLORS, 1.6, 4.0, 4.2, 0.85);
  }

  private buildPowerups(): void {
    // One token per kind is enough: a token lives under 5 seconds and kinds take turns.
    for (const kind of POWERUP_KINDS) {
      const visual = buildPowerupTemplate(kind, this.glowTexture, this.disposables);
      visual.group.visible = false;
      this.scene.add(visual.group);
      this.powerupList.push({ kind, visual, active: false, phase: 0 });
    }
  }

  private peekNextPowerupKind(): PowerupKind {
    if (this.powerBag.length === 0) {
      const bag = [...POWERUP_KINDS];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      this.powerBag = bag;
    }
    return this.powerBag[this.powerBag.length - 1];
  }

  private laneClearForPowerup(lane: number, z: number): boolean {
    const x = LANE_X[lane];
    for (const obstacle of this.obstacles) {
      if (!obstacle.active) continue;
      const pos = obstacle.mesh.position;
      if (Math.abs(pos.x - x) > 0.7) continue;
      if (Math.abs(pos.z - z) < obstacle.halfDepth + 2.4) return false;
    }
    return true;
  }

  /** True when no bus or truck sits close to a token at this lane and depth. */
  private powerupLaneSafe(lane: number, z: number): boolean {
    const x = LANE_X[lane];
    for (const obstacle of this.obstacles) {
      if (!obstacle.active || !HEAVY_KINDS.has(obstacle.kind)) continue;
      const pos = obstacle.mesh.position;
      if (Math.abs(pos.x - x) > 0.7) continue;
      if (Math.abs(pos.z - z) < obstacle.halfDepth + 5.5) return false;
    }
    return true;
  }

  private spawnPowerup(): boolean {
    const lanes = [0, 1, 2].filter((lane) => this.laneClearForPowerup(lane, SPAWN_Z));
    if (lanes.length === 0) return false;
    const kind = this.peekNextPowerupKind();
    const item = this.powerupList.find((entry) => entry.kind === kind && !entry.active);
    if (!item) return false;
    this.powerBag.pop();
    const lane = lanes[Math.floor(Math.random() * lanes.length)];
    item.active = true;
    item.phase = Math.random() * Math.PI * 2;
    item.visual.group.visible = true;
    item.visual.group.position.set(LANE_X[lane], POWERUP_BASE_Y, SPAWN_Z);
    return true;
  }

  private updatePowerups(dt: number): void {
    const height = this.sliding ? SLIDING_HEIGHT : STANDING_HEIGHT;
    const bottom = this.playerY - 0.55;
    const top = this.playerY + height + 0.6;
    for (const item of this.powerupList) {
      if (!item.active) continue;
      const { group, ring, badge, glow } = item.visual;
      const pos = group.position;
      pos.z += this.speed * dt;
      if (pos.z > DESPAWN_Z) {
        item.active = false;
        group.visible = false;
        continue;
      }
      // A bus or truck from a later row can line up right behind a fresh token.
      // While the token is still near the spawn point, hop it to a clear lane or
      // put it back in the bag so it never leads the runner into a crash.
      if (pos.z < SPAWN_Z + 12) {
        const lane = Math.round(pos.x / LANE_WIDTH) + 1;
        if (!this.powerupLaneSafe(lane, pos.z)) {
          const safe = [0, 1, 2].find((other) => other !== lane && this.powerupLaneSafe(other, pos.z));
          if (safe === undefined) {
            item.active = false;
            group.visible = false;
            this.powerBag.push(item.kind);
            continue;
          }
          pos.x = LANE_X[safe];
        }
      }
      group.position.y = POWERUP_BASE_Y + Math.sin(this.time * 2.8 + item.phase) * 0.1;
      const badgeScale = POWERUP_BADGE_SIZE + Math.sin(this.time * 4.2 + item.phase) * 0.045;
      badge.scale.set(badgeScale, badgeScale, 1);
      const glowScale = POWERUP_GLOW_SIZE + Math.sin(this.time * 3.6 + item.phase) * 0.16;
      glow.scale.set(glowScale, glowScale, 1);
      ring.rotation.y = this.time * 2.4 + item.phase;
      ring.rotation.x = 0.85 + Math.sin(this.time * 1.4 + item.phase) * 0.25;
      ring.rotation.z = this.time * 1.1;
      if (
        Math.abs(pos.x - this.playerX) < 0.95 &&
        Math.abs(pos.z) < 1.05 &&
        pos.y > bottom &&
        pos.y < top
      ) {
        this.collectPowerup(item);
      }
    }
  }

  private collectPowerup(item: Powerup): void {
    item.active = false;
    item.visual.group.visible = false;
    this.powerTimers[item.kind] = Math.max(this.powerTimers[item.kind], POWERUP_DURATION[item.kind]);
    const pos = item.visual.group.position;
    this.spawnBurst(pos.x, pos.y, pos.z, 26, POWERUP_BURST[item.kind], 2.2, 6.2, 5.5, 0.7);
    audio.play('powerup', { pitch: POWERUP_PITCH[item.kind], volume: 0.95 });
    this.cheerCrowd(0.7);
    const screen = this.toScreen(pos.x, pos.y + 0.35, pos.z);
    this.callbacks.onPowerup?.({ kind: item.kind, nx: screen.x, ny: screen.y });
    this.callbacks.onHud(this.snapshot());
  }

  private smashObstacle(obstacle: Obstacle): void {
    const pos = obstacle.mesh.position;
    this.deactivate(obstacle);
    this.shieldPulse = 1;
    this.spawnBurst(
      pos.x,
      1.15,
      Math.min(pos.z, -0.4),
      30,
      ['#59c2ff', '#bde9ff', '#ffffff', '#ffd23f', '#ff7a1f'],
      2.6,
      7.5,
      6,
      0.65,
    );
    audio.play('smash', { pitch: THREE.MathUtils.randFloat(0.92, 1.1), volume: 0.95 });
    this.cheerCrowd(0.45);
  }

  // ---------- Stars ----------

  private buildStars(): void {
    const geometry = makeStarGeometry(0.3, 0.14, 0.07);
    const material = new THREE.MeshStandardMaterial({
      color: '#ffc21a',
      emissive: '#ff8f00',
      emissiveIntensity: 0.55,
      metalness: 0.15,
      roughness: 0.35,
    });
    const glowMaterial = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: '#ffd24a',
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(geometry, material, glowMaterial);
    for (let i = 0; i < STAR_POOL; i++) {
      const group = new THREE.Group();
      const glow = new THREE.Sprite(glowMaterial);
      glow.scale.set(1.45, 1.45, 1);
      const mesh = new THREE.Mesh(geometry, material);
      group.add(glow, mesh);
      group.visible = false;
      this.scene.add(group);
      this.starList.push({ group, mesh, glow, active: false, phase: 0, baseY: STAR_BASE_Y });
    }
  }

  private spawnStarTrail(): void {
    let lane = Math.floor(Math.random() * 3);
    const startZ = SPAWN_Z - (STAR_TRAIL - 1) * STAR_SPACING;
    for (let i = 0; i < STAR_TRAIL; i++) {
      const z = startZ + i * STAR_SPACING;
      const y = this.starHeightFor(LANE_X[lane], z);
      if (y !== null) {
        const star = this.starList.find((item) => !item.active);
        if (star) {
          star.active = true;
          star.phase = Math.random() * Math.PI * 2;
          star.baseY = y;
          star.group.position.set(LANE_X[lane], y, z);
          star.group.visible = true;
        }
      }
      if (i === Math.floor(STAR_TRAIL / 2) && Math.random() < 0.3) {
        // Sometimes the trail bends into the next lane.
        lane = THREE.MathUtils.clamp(lane + (Math.random() < 0.5 ? -1 : 1), 0, 2);
      }
    }
  }

  /**
   * Height for a star at (lane x, z):
   * a jump arc over chairs, a low line under the duck gate, or nothing inside a bookshelf.
   */
  private starHeightFor(x: number, z: number): number | null {
    let y = STAR_BASE_Y;
    for (const obstacle of this.obstacles) {
      if (!obstacle.active) continue;
      const pos = obstacle.mesh.position;
      if (Math.abs(pos.x - x) > 0.6) continue;
      const dz = z - pos.z;
      if (obstacle.kind === 'high') {
        // Slide gate: a low line under the hanging board, collected while sliding.
        if (Math.abs(dz) < obstacle.halfDepth + 1.4) y = 0.55;
      } else if (obstacle.kind === 'bus' || obstacle.kind === 'truck') {
        // Vehicles: keep stars out of the whole vehicle body.
        if (Math.abs(dz) < obstacle.halfDepth + 1.5) return null;
      } else if (Math.abs(dz) < 4.3) {
        // Barricade: an arc that peaks over the barrier.
        const t = dz / 4.3;
        y = Math.max(y, STAR_BASE_Y + 1.7 * (1 - t * t));
      }
    }
    return y;
  }

  private updateStars(dt: number): void {
    const height = this.sliding ? SLIDING_HEIGHT : STANDING_HEIGHT;
    const bottom = this.playerY - 0.5;
    const top = this.playerY + height + 0.55;
    const magnetOn = this.powerTimers.magnet > 0;
    const magnetPull = magnetOn ? 1 - Math.exp(-MAGNET_PULL * dt) : 0;
    for (const star of this.starList) {
      if (!star.active) continue;
      const group = star.group;
      group.position.z += this.speed * dt;
      if (group.position.z > DESPAWN_Z) {
        star.active = false;
        group.visible = false;
        continue;
      }
      if (magnetPull > 0 && group.position.z > -MAGNET_RANGE_Z && group.position.z < 2.5) {
        group.position.x += (this.playerX - group.position.x) * magnetPull;
        star.baseY += (this.playerY + 0.95 - star.baseY) * magnetPull;
      }
      star.mesh.rotation.y = this.time * 2.8 + star.phase;
      group.position.y = star.baseY + Math.sin(this.time * 3.4 + star.phase) * 0.07;
      star.glow.scale.setScalar(1.45 + Math.sin(this.time * 6 + star.phase) * 0.16);
      if (
        Math.abs(group.position.x - this.playerX) < 0.8 &&
        Math.abs(group.position.z) < 0.95 &&
        group.position.y > bottom &&
        group.position.y < top
      ) {
        this.collectStar(star);
      }
    }
  }

  private collectStar(star: Star): void {
    star.active = false;
    star.group.visible = false;
    this.starsCollected += 1;
    this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
    this.comboTimer = STAR_COMBO_WINDOW;
    const multiplier = this.powerTimers.double > 0 ? 2 : 1;
    const points = 10 * Math.min(this.combo, COMBO_MAX_MULT) * multiplier;
    this.starPoints += points;
    const label = comboLabel(this.combo);
    const pos = star.group.position;
    this.spawnBurst(pos.x, pos.y, pos.z, Math.min(12 + this.combo * 2, 28), STAR_COLORS, 2.4, 6.4, 5.5, 0.6);
    audio.play('star', { pitch: 1 + Math.min(this.combo - 1, 8) * 0.045 });
    this.spectators.cheer(0.05);
    if (label) {
      audio.play('streak', { volume: 0.85 });
      this.cheerCrowd(0.35);
    }
    const screen = this.toScreen(pos.x, pos.y + 0.3, pos.z);
    this.callbacks.onStar?.({ points, combo: this.combo, nx: screen.x, ny: screen.y, label });
    this.callbacks.onHud(this.snapshot());
  }

  private toScreen(x: number, y: number, z: number): { x: number; y: number } {
    this.camera.updateMatrixWorld();
    this.proj.set(x, y, z).project(this.camera);
    return {
      x: THREE.MathUtils.clamp(this.proj.x * 0.5 + 0.5, 0.06, 0.94),
      y: THREE.MathUtils.clamp(-this.proj.y * 0.5 + 0.5, 0.06, 0.9),
    };
  }

  // ---------- Particles ----------

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    colors: string[],
    speedMin: number,
    speedMax: number,
    upBoost: number,
    life: number,
  ): void {
    const ps = this.particles;
    const total = ps.lives.length;
    for (let n = 0; n < count; n++) {
      const i = ps.cursor;
      ps.cursor = (ps.cursor + 1) % total;
      const base = i * 3;
      const angle = Math.random() * Math.PI * 2;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      this.scratchColor.set(colors[Math.floor(Math.random() * colors.length)]);
      ps.positions[base] = x + (Math.random() - 0.5) * 0.3;
      ps.positions[base + 1] = y + (Math.random() - 0.5) * 0.3;
      ps.positions[base + 2] = z + (Math.random() - 0.5) * 0.3;
      ps.velocities[base] = Math.cos(angle) * speed;
      ps.velocities[base + 1] = 1.2 + Math.random() * upBoost + Math.sin(angle) * speed * 0.3;
      ps.velocities[base + 2] = Math.sin(angle) * speed * 0.45 - 0.8;
      ps.baseColors[base] = this.scratchColor.r;
      ps.baseColors[base + 1] = this.scratchColor.g;
      ps.baseColors[base + 2] = this.scratchColor.b;
      ps.colors[base] = this.scratchColor.r;
      ps.colors[base + 1] = this.scratchColor.g;
      ps.colors[base + 2] = this.scratchColor.b;
      ps.lives[i] = ps.maxLives[i] = life * (0.7 + Math.random() * 0.6);
    }
  }

  private updateParticles(dt: number): void {
    const ps = this.particles;
    const drift = this.speed * dt;
    let alive = false;
    for (let i = 0; i < ps.lives.length; i++) {
      if (ps.lives[i] <= 0) continue;
      alive = true;
      ps.lives[i] -= dt;
      const base = i * 3;
      if (ps.lives[i] <= 0) {
        ps.positions[base + 1] = -999;
        ps.colors[base] = 0;
        ps.colors[base + 1] = 0;
        ps.colors[base + 2] = 0;
        continue;
      }
      ps.velocities[base + 1] -= 7.5 * dt;
      ps.positions[base] += ps.velocities[base] * dt;
      ps.positions[base + 1] += ps.velocities[base + 1] * dt;
      ps.positions[base + 2] += ps.velocities[base + 2] * dt + drift;
      if (ps.positions[base + 1] < 0.06) {
        ps.positions[base + 1] = 0.06;
        ps.velocities[base + 1] *= -0.35;
      }
      const fade = ps.lives[i] / ps.maxLives[i];
      ps.colors[base] = ps.baseColors[base] * fade;
      ps.colors[base + 1] = ps.baseColors[base + 1] * fade;
      ps.colors[base + 2] = ps.baseColors[base + 2] * fade;
    }
    if (alive) {
      (ps.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (ps.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private resetParticles(): void {
    const ps = this.particles;
    for (let i = 0; i < ps.lives.length; i++) {
      ps.lives[i] = 0;
      ps.positions[i * 3 + 1] = -999;
      ps.colors[i * 3] = 0;
      ps.colors[i * 3 + 1] = 0;
      ps.colors[i * 3 + 2] = 0;
    }
    (ps.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (ps.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
  }

  // ---------- Scenery ----------

  private buildBushes(): void {
    const geometry = new THREE.IcosahedronGeometry(1, 1);
    const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, flatShading: true });
    const mesh = new THREE.InstancedMesh(geometry, material, BUSH_COUNT);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    this.disposables.push(geometry, material);
    const palette = BUSH_COLORS.map((hex) => new THREE.Color(hex));
    for (let i = 0; i < BUSH_COUNT; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const sx = 1.1 + Math.random() * 1.4;
      const sy = 0.8 + Math.random() * 1.0;
      const sz = 1.1 + Math.random() * 1.4;
      this.bushes.push({
        x: side * (BUSH_NEAR_X + Math.random() * (BUSH_FAR_X - BUSH_NEAR_X)),
        y: sy * 0.5 - 0.04,
        z: 26 - Math.random() * BUSH_SPAN,
        sx,
        sy,
        sz,
      });
      mesh.setColorAt(i, palette[i % palette.length]);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.bushMesh = mesh;
    this.scene.add(mesh);
    this.updateBushes(0);
  }

  private updateBushes(step: number): void {
    if (!this.bushMesh) return;
    for (let i = 0; i < this.bushes.length; i++) {
      const bush = this.bushes[i];
      bush.z += step;
      if (bush.z > 26) {
        bush.z -= BUSH_SPAN;
        bush.x = (bush.x < 0 ? -1 : 1) * (BUSH_NEAR_X + Math.random() * (BUSH_FAR_X - BUSH_NEAR_X));
      }
      this.bushDummy.position.set(bush.x, bush.y, bush.z);
      this.bushDummy.scale.set(bush.sx, bush.sy, bush.sz);
      this.bushDummy.updateMatrix();
      this.bushMesh.setMatrixAt(i, this.bushDummy.matrix);
    }
    this.bushMesh.instanceMatrix.needsUpdate = true;
  }

  private scrollZ(list: number[], step: number, limit: number, span: number): void {
    for (let i = 0; i < list.length; i++) {
      let z = list[i] + step;
      if (z > limit) z -= span;
      list[i] = z;
    }
  }

  private updateScenery(dt: number): void {
    const step = this.speed * dt;
    for (const map of this.scrollMaps) {
      map.offset.y = (map.offset.y + step / this.groundTileLength) % 1;
    }
    this.turfMap.offset.y = (this.turfMap.offset.y + step / TURF_TILE) % 1;

    this.scrollZ(this.pillarZ, step, 14, PILLAR_PAIRS * PILLAR_SPACING);
    this.scrollZ(this.lampZ, step, 18, LAMP_COUNT * LAMP_SPACING);
    this.scrollZ(this.benchZ, step, 18, BENCH_COUNT * BENCH_SPACING);
    this.scrollZ(this.buildingZ, step, BUILDING_LIMIT, BUILDING_SPAN);

    this.updatePillars();

    for (let pair = 0; pair < LAMP_COUNT; pair++) {
      const z = this.lampZ[pair];
      const arcNear = this.bunting[pair * 2];
      const arcFar = this.bunting[pair * 2 + 1];
      if (arcNear) arcNear.position.z = z;
      if (arcFar) arcFar.position.z = z - PILLAR_SPACING;
    }
    for (let i = 0; i < this.lamps.length; i++) {
      const lamp = this.lamps[i];
      if (!lamp) continue;
      const pair = Math.floor(i / 2);
      const side = i % 2 === 0 ? -1 : 1;
      lamp.position.set(side * 7.7, -0.04, this.lampZ[pair]);
    }
    for (let i = 0; i < this.benchProps.length; i++) {
      const bench = this.benchProps[i];
      if (!bench) continue;
      const side = i % 2 === 0 ? -1 : 1;
      bench.position.set(side * 8.6, this.benchY, this.benchZ[i]);
      bench.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    for (let i = 0; i < this.buildings.length; i++) {
      this.buildings[i].position.z = this.buildingZ[i];
    }

    this.updateBushes(step);
    this.spectators.update(step, dt, this.playerX, this.playerY);

    // Speed streaks only move while the run is live.
    const streakStep = this.speed * dt * 2;
    for (let i = 0; i < this.streaks.length; i++) {
      const streak = this.streaks[i];
      if (dt > 0) {
        streak.z += streakStep;
        if (streak.z > 4) {
          streak.z -= 52;
          streak.length = 2.2 + Math.random() * 3.2;
        }
      }
      const base = i * 6;
      this.speedLinePositions[base] = streak.x;
      this.speedLinePositions[base + 1] = streak.y;
      this.speedLinePositions[base + 2] = streak.z;
      this.speedLinePositions[base + 3] = streak.x;
      this.speedLinePositions[base + 4] = streak.y;
      this.speedLinePositions[base + 5] = streak.z - streak.length;
    }
    (this.speedLineGeometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    const rush = THREE.MathUtils.clamp((this.speed - 15) / 11, 0, 1);
    this.speedLineMaterial.opacity = 0.07 + rush * 0.2 + this.heavyRumble * 0.22;
  }

  private updatePillars(): void {
    if (this.pillars) {
      for (let pair = 0; pair < this.pillarZ.length; pair++) {
        const z = this.pillarZ[pair];
        this.pillarDummy.position.set(-5.6, 1.35, z);
        this.pillarDummy.updateMatrix();
        this.pillars.setMatrixAt(pair * 2, this.pillarDummy.matrix);
        this.pillarDummy.position.set(5.6, 1.35, z);
        this.pillarDummy.updateMatrix();
        this.pillars.setMatrixAt(pair * 2 + 1, this.pillarDummy.matrix);
      }
      this.pillars.instanceMatrix.needsUpdate = true;
      return;
    }

    for (let pair = 0; pair < this.pillarZ.length; pair++) {
      const z = this.pillarZ[pair];
      const left = this.sideProps[pair * 2];
      const right = this.sideProps[pair * 2 + 1];
      if (left) {
        left.position.set(-5.6, this.sideHeight / 2, z);
        left.rotation.y = 0.3;
      }
      if (right) {
        right.position.set(5.6, this.sideHeight / 2, z);
        right.rotation.y = -0.3;
      }
    }
  }

  private buildObstaclePool(kind: ObstacleKind): void {
    const dims = OBSTACLE_DIMS[kind];
    const heavy = HEAVY_KINDS.has(kind);
    const template = kind === 'low' ? this.assets?.barrier : kind === 'bus' ? this.assets?.bus : kind === 'truck' ? this.assets?.truck : null;
    const base: THREE.Object3D =
      kind === 'high'
        ? buildDuckGate(this.disposables, this.beaconMat, this.beaconGlowMat)
        : template
          ? template.object.clone(true)
          : buildFallbackObstacle(kind, dims, this.disposables);

    for (let i = 0; i < POOL_COUNTS[kind]; i++) {
      const mesh = base.clone(true);
      const wheels: THREE.Object3D[] = [];
      if (heavy) {
        mesh.traverse((child) => {
          if (child.name && /wheel_(fl|fr|rl|rr)/.test(child.name)) wheels.push(child);
        });
        // Warm headlight glows at the front of every vehicle.
        for (const side of [-1, 1]) {
          const light = new THREE.Sprite(this.headlightMat);
          light.position.set(side * dims.w * 0.29, -(dims.centerY - 0.6), dims.d / 2 + 0.28);
          light.scale.set(0.82, 0.82, 1);
          mesh.add(light);
        }
      }
      // Soft blob shadow on the floor below the obstacle.
      const shadow = new THREE.Mesh(this.obstacleShadowGeo, this.groundShadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.set(0, -(dims.centerY - 0.035), 0.05);
      shadow.scale.set(dims.w * (heavy ? 1.32 : 1.28), dims.d * (heavy ? 1.08 : 2.6), 1);
      mesh.add(shadow);
      mesh.visible = false;
      this.scene.add(mesh);
      const obstacle: Obstacle = {
        mesh,
        active: false,
        kind,
        halfWidth: dims.w / 2,
        halfDepth: dims.d / 2,
        yMin: dims.yMin,
        yMax: dims.yMax,
        wheels,
        wheelRadius: kind === 'bus' ? 0.36 : kind === 'truck' ? 0.31 : 0.3,
      };
      this.obstacles.push(obstacle);
      this.pools[kind].push(obstacle);
    }
  }

  private changeLane(direction: number): void {
    const next = THREE.MathUtils.clamp(this.lane + direction, 0, 2);
    if (next === this.lane) return;
    this.lane = next;
    audio.play('move');
  }

  private jump(): void {
    if (!this.grounded) return;
    this.sliding = false;
    this.slideTimer = 0;
    this.landTimer = 0;
    this.grounded = false;
    this.jumpVelocity = JUMP_VELOCITY;
    this.spawnBurst(this.playerX, 0.15, 0.2, 9, ['#fff6e6', '#ffd9a8', '#d8dde4'], 1.0, 2.6, 1.4, 0.36);
    audio.play('jump');
  }

  private slide(): void {
    if (this.sliding && this.slideTimer > 0.3) return;
    this.sliding = true;
    this.slideTimer = SLIDE_DURATION;
    this.slideDustTimer = 0;
    this.landTimer = 0;
    if (!this.grounded) this.jumpVelocity = Math.min(this.jumpVelocity, -11);
    audio.play('slide');
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (this.state !== 'running' || event.repeat) return;
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    switch (event.key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        this.changeLane(-1);
        event.preventDefault();
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        this.changeLane(1);
        event.preventDefault();
        break;
      case 'ArrowUp':
      case 'w':
      case 'W':
      case ' ':
        this.jump();
        event.preventDefault();
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        this.slide();
        event.preventDefault();
        break;
      default:
        break;
    }
  };

  private onPointerDown = (event: PointerEvent): void => {
    if (this.state !== 'running') return;
    this.swipeStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
  };

  private onPointerUp = (event: PointerEvent): void => {
    if (this.state !== 'running' || !this.swipeStart || event.pointerId !== this.swipeStart.id) return;
    const dx = event.clientX - this.swipeStart.x;
    const dy = event.clientY - this.swipeStart.y;
    this.swipeStart = null;
    if (Math.abs(dx) < 26 && Math.abs(dy) < 26) return;
    if (Math.abs(dx) >= Math.abs(dy)) this.changeLane(dx > 0 ? 1 : -1);
    else if (dy < 0) this.jump();
    else this.slide();
  };

  private onPointerCancel = (): void => {
    this.swipeStart = null;
  };

  private onResize = (): void => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.baseFov = width < height ? 68 : 56;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    if (this.state !== 'running') this.renderer.render(this.scene, this.camera);
  };
}

// ---------- Builders and textures ----------

function createParticleSystem(
  count: number,
  texture: THREE.Texture,
  disposables: Array<{ dispose: () => void }>,
): ParticleSystem {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) positions[i * 3 + 1] = -999;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({
    size: 0.24,
    map: texture,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  disposables.push(geometry, material);
  return {
    points,
    geometry,
    positions,
    colors,
    velocities: new Float32Array(count * 3),
    lives: new Float32Array(count),
    maxLives: new Float32Array(count),
    baseColors: new Float32Array(count * 3),
    cursor: 0,
  };
}

function makeCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw 2D canvas textures.');
  draw(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeGlowTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(128, (ctx, size) => {
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.25, 'rgba(255, 255, 255, 0.72)');
    gradient.addColorStop(0.55, 'rgba(255, 255, 255, 0.26)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  });
}

function makeShadowTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(128, (ctx, size) => {
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(12, 24, 40, 0.85)');
    gradient.addColorStop(0.55, 'rgba(12, 24, 40, 0.45)');
    gradient.addColorStop(1, 'rgba(12, 24, 40, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  });
}

function makeTurfTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, (ctx, size) => {
    // Two mown stripes per tile, with fine blade speckle.
    ctx.fillStyle = '#3ea64f';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#349347';
    ctx.fillRect(size / 2, 0, size / 2, size);
    for (let i = 0; i < 700; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const h = 2 + Math.random() * 4;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(150, 225, 120, 0.16)' : 'rgba(18, 88, 48, 0.18)';
      ctx.fillRect(x, y, 2, h);
    }
  });
}

function makeStarGeometry(outer: number, inner: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
    steps: 1,
    curveSegments: 1,
  });
  geometry.center();
  return geometry;
}

function buildBunting(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const half = 7.7;
  const yEnd = 5.9;
  const sag = 0.95;
  const curveX = (t: number): number => -half + t * half * 2;
  const curveY = (t: number): number => yEnd - sag * (1 - (2 * t - 1) * (2 * t - 1));

  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    points.push(new THREE.Vector3(curveX(t), curveY(t), 0));
  }
  const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
  const lineMat = new THREE.LineBasicMaterial({ color: '#3b2f2a' });
  const rope = new THREE.Line(lineGeo, lineMat);

  const flagCount = 31;
  const positions: number[] = [];
  const colors: number[] = [];
  const palette = BUNTING_COLORS.map((hex) => new THREE.Color(hex));
  for (let i = 0; i < flagCount; i++) {
    const tMid = 0.045 + (i / (flagCount - 1)) * 0.91;
    const halfT = 0.0135;
    positions.push(
      curveX(tMid - halfT),
      curveY(tMid - halfT),
      0,
      curveX(tMid + halfT),
      curveY(tMid + halfT),
      0,
      curveX(tMid),
      curveY(tMid) - 0.52,
      0,
    );
    const color = palette[i % palette.length];
    for (let k = 0; k < 3; k++) colors.push(color.r, color.g, color.b);
  }
  const flagGeo = new THREE.BufferGeometry();
  flagGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  flagGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const flagMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const flags = new THREE.Mesh(flagGeo, flagMat);
  disposables.push(lineGeo, lineMat, flagGeo, flagMat);

  const group = new THREE.Group();
  group.add(rope, flags);
  return group;
}

function buildLampPost(
  disposables: Array<{ dispose: () => void }>,
  glowTexture: THREE.Texture,
): THREE.Group {
  const group = new THREE.Group();
  const poleGeo = new THREE.CylinderGeometry(0.05, 0.085, 6.1, 8);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#fff6e6', roughness: 0.6 });
  const bandGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.16, 10);
  const bandMat = new THREE.MeshStandardMaterial({ color: '#ff7a1f', roughness: 0.6 });
  const baseGeo = new THREE.CylinderGeometry(0.17, 0.23, 0.34, 10);
  const baseMat = new THREE.MeshStandardMaterial({ color: '#17b6c9', roughness: 0.7 });
  const globeGeo = new THREE.SphereGeometry(0.3, 14, 10);
  const globeMat = new THREE.MeshBasicMaterial({ color: '#fff0a8' });
  const capGeo = new THREE.ConeGeometry(0.24, 0.24, 12);
  const capMat = new THREE.MeshStandardMaterial({ color: '#17b6c9', roughness: 0.6 });
  const glowMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: '#ffe07a',
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(poleGeo, poleMat, bandGeo, bandMat, baseGeo, baseMat, globeGeo, globeMat, capGeo, capMat, glowMat);

  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.y = 3.05;
  const band = new THREE.Mesh(bandGeo, bandMat);
  band.position.y = 4.9;
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = 0.17;
  const globe = new THREE.Mesh(globeGeo, globeMat);
  globe.position.y = 6.35;
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.position.y = 6.68;
  const glow = new THREE.Sprite(glowMat);
  glow.position.y = 6.35;
  glow.scale.set(2.4, 2.4, 1);

  group.add(pole, band, base, globe, cap, glow);
  return group;
}

function makeGroundTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(256, (ctx, size) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(0, 20, size, 34);
    ctx.fillRect(0, 150, size, 34);
    ctx.fillStyle = '#f5e6c8';
    ctx.fillRect(2, 0, 7, size);
    ctx.fillRect(size - 9, 0, 7, size);
    ctx.fillRect(97, 0, 5, 152);
    ctx.fillRect(154, 0, 5, 152);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fillRect(52, 70, 8, 70);
    ctx.fillRect(196, 70, 8, 70);
  });
}

function makeBarrierTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(128, (ctx, size) => {
    ctx.fillStyle = '#ff7a1f';
    ctx.fillRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = '#1f232b';
    for (let x = -size * 2; x < size * 2; x += 46) ctx.fillRect(x, -size * 2, 20, size * 4);
    ctx.restore();
    ctx.strokeStyle = '#1f232b';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, size - 10, size - 10);
  });
}

function makeOverheadTexture(): THREE.CanvasTexture {
  // Wide hazard board with a clear SLIDE command and down arrows, so the runner reads "slide under".
  const width = 512;
  const height = 220;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw 2D canvas textures.');

  ctx.fillStyle = '#12303a';
  ctx.fillRect(0, 0, width, height);

  // Diagonal coral and cream hazard bands along the top and bottom edges.
  for (const bandY of [0, height - 24] as const) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, bandY, width, 24);
    ctx.clip();
    ctx.fillStyle = '#fff1dd';
    ctx.fillRect(0, bandY, width, 24);
    ctx.fillStyle = '#e8563c';
    for (let x = -50; x < width + 40; x += 58) {
      ctx.beginPath();
      ctx.moveTo(x + 24, bandY);
      ctx.lineTo(x + 50, bandY);
      ctx.lineTo(x + 26, bandY + 24);
      ctx.lineTo(x, bandY + 24);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.fillStyle = '#fff6e6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 88px "Arial Black", "Trebuchet MS", sans-serif';
  ctx.fillText('SLIDE', width / 2 + 14, height / 2 + 2);

  // Downward chevrons on both sides.
  ctx.strokeStyle = '#ffc81e';
  ctx.lineWidth = 15;
  ctx.lineJoin = 'miter';
  for (const cx of [52, 460]) {
    ctx.beginPath();
    ctx.moveTo(cx - 20, height / 2 - 24);
    ctx.lineTo(cx, height / 2 + 6);
    ctx.lineTo(cx + 20, height / 2 - 24);
    ctx.moveTo(cx - 20, height / 2 + 12);
    ctx.lineTo(cx, height / 2 + 42);
    ctx.lineTo(cx + 20, height / 2 + 12);
    ctx.stroke();
  }

  ctx.strokeStyle = '#0b1b22';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, width - 10, height - 10);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function buildFallbackObstacle(
  kind: ObstacleKind,
  dims: ObstacleDims,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  // Simple shapes if a downloaded model is missing. The real models replace these at load time.
  const group = new THREE.Group();
  const floor = -dims.centerY;
  if (kind === 'low') {
    const texture = makeBarrierTexture();
    const boardMat = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.82 });
    const steelMat = new THREE.MeshStandardMaterial({ color: '#4c5664', roughness: 0.5, metalness: 0.55 });
    const boardGeo = new RoundedBoxGeometry(dims.w * 0.86, 0.42, 0.14, 2, 0.04);
    const postGeo = new THREE.BoxGeometry(0.09, dims.h - 0.08, 0.09);
    const footGeo = new RoundedBoxGeometry(0.28, 0.09, 0.52, 2, 0.035);
    disposables.push(texture, boardMat, steelMat, boardGeo, postGeo, footGeo);
    const board = new THREE.Mesh(boardGeo, boardMat);
    board.position.y = dims.yMax - dims.centerY - 0.25;
    group.add(board);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, steelMat);
      post.position.set(side * 0.78, floor + (dims.h - 0.08) / 2, 0);
      const foot = new THREE.Mesh(footGeo, steelMat);
      foot.position.set(side * 0.78, floor + 0.045, 0);
      group.add(post, foot);
    }
    return group;
  }

  const bodyMat = new THREE.MeshStandardMaterial({ color: '#7cc4ef', roughness: 0.52, metalness: 0.15 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#1e3d52', roughness: 0.15, metalness: 0.35 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#1b2430', roughness: 0.92 });
  const hubMat = new THREE.MeshStandardMaterial({ color: '#f5f1e8', roughness: 0.5, metalness: 0.4 });
  const bodyH = dims.h * 0.72;
  const wheelR = 0.3;
  const bodyGeo = new RoundedBoxGeometry(dims.w * 0.94, bodyH, dims.d * 0.9, 3, 0.16);
  const windowGeo = new RoundedBoxGeometry(dims.w * 0.8, bodyH * 0.34, dims.d * 0.92, 2, 0.06);
  const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.18, 16);
  const hubGeo = new THREE.CylinderGeometry(wheelR * 0.5, wheelR * 0.5, 0.2, 12);
  disposables.push(bodyMat, glassMat, tireMat, hubMat, bodyGeo, windowGeo, wheelGeo, hubGeo);

  const body = new THREE.Mesh(bodyGeo, bodyMat);
  const bodyBottom = floor + 0.24;
  body.position.y = bodyBottom + bodyH / 2;
  const windows = new THREE.Mesh(windowGeo, glassMat);
  windows.position.y = bodyBottom + bodyH * 0.66;
  const roof = new THREE.Mesh(new RoundedBoxGeometry(dims.w * 0.55, 0.2, dims.d * 0.28, 2, 0.06), hubMat);
  disposables.push(roof.geometry);
  roof.position.y = bodyBottom + bodyH + 0.08;
  group.add(body, windows, roof);

  const wheelZ = dims.d * 0.3;
  const wheelX = dims.w * 0.45;
  for (const [name, x, z] of [
    ['wheel_fl', -wheelX, wheelZ],
    ['wheel_fr', wheelX, wheelZ],
    ['wheel_rl', -wheelX, -wheelZ],
    ['wheel_rr', wheelX, -wheelZ],
  ] as const) {
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.set(x, floor + wheelR + 0.02, z);
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.rotation.z = Math.PI / 2;
    pivot.add(tire, hub);
    group.add(pivot);
  }
  return group;
}

function buildDuckGate(
  disposables: Array<{ dispose: () => void }>,
  beaconMat: THREE.MeshStandardMaterial,
  beaconGlowMat: THREE.SpriteMaterial,
): THREE.Group {
  // A roadwork height gantry: two tall posts carry a hanging SLIDE board and flashing beacons.
  // The group origin is the obstacle center, so y = 0 is 1.57 m above the floor.
  const floor = -1.57;
  const postGeo = new THREE.BoxGeometry(0.13, 2.4, 0.13);
  const footGeo = new RoundedBoxGeometry(0.38, 0.12, 0.72, 3, 0.04);
  const padGeo = new THREE.BoxGeometry(0.28, 0.035, 0.54);
  const beamGeo = new RoundedBoxGeometry(2.04, 0.14, 0.22, 2, 0.04);
  const braceGeo = new THREE.BoxGeometry(0.07, 0.92, 0.07);
  const boardGeo = new RoundedBoxGeometry(1.68, 0.74, 0.13, 3, 0.055);
  const stripGeo = new THREE.BoxGeometry(0.15, 0.26, 0.045);
  const beaconGeo = new THREE.CylinderGeometry(0.12, 0.14, 0.12, 12);
  const postMat = new THREE.MeshStandardMaterial({ color: '#4e5a69', roughness: 0.45, metalness: 0.55 });
  const creamMat = new THREE.MeshStandardMaterial({ color: '#fff6e6', roughness: 0.72 });
  const hazardMat = new THREE.MeshStandardMaterial({ color: '#e8563c', roughness: 0.68 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e2d38', roughness: 0.8 });
  const boardTexture = makeOverheadTexture();
  const boardMat = new THREE.MeshStandardMaterial({ map: boardTexture, roughness: 0.72 });
  disposables.push(
    postGeo,
    footGeo,
    padGeo,
    beamGeo,
    braceGeo,
    boardGeo,
    stripGeo,
    beaconGeo,
    postMat,
    creamMat,
    hazardMat,
    darkMat,
    boardTexture,
    boardMat,
  );

  const gate = new THREE.Group();
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(side * 0.94, floor + 1.2, 0);
    const foot = new THREE.Mesh(footGeo, darkMat);
    foot.position.set(side * 0.94, floor + 0.06, 0);
    const pad = new THREE.Mesh(padGeo, hazardMat);
    pad.position.set(side * 0.94, floor + 0.135, 0);
    const brace = new THREE.Mesh(braceGeo, creamMat);
    brace.position.set(side * 0.76, 0.25, 0.08);
    brace.rotation.z = side * 0.62;
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(side * 0.94, floor + 2.46, 0);
    const glow = new THREE.Sprite(beaconGlowMat);
    glow.position.set(side * 0.94, floor + 2.5, 0.05);
    glow.scale.set(1.2, 1.2, 1);
    gate.add(post, foot, pad, brace, beacon, glow);
  }
  const beam = new THREE.Mesh(beamGeo, hazardMat);
  beam.position.y = 0.52;
  const lowBeam = new THREE.Mesh(beamGeo, darkMat);
  lowBeam.position.y = -0.44;
  lowBeam.scale.set(1, 0.55, 0.8);
  const board = new THREE.Mesh(boardGeo, boardMat);
  board.position.y = -0.01;
  gate.add(beam, lowBeam, board);

  // Hanging clearance strips under the board give the gate a physical, rattling edge.
  for (let i = 0; i < 7; i++) {
    const strip = new THREE.Mesh(stripGeo, i % 2 === 0 ? hazardMat : creamMat);
    strip.position.set(-0.6 + i * 0.2, -0.52, 0.03);
    strip.rotation.z = i % 2 === 0 ? 0.07 : -0.07;
    gate.add(strip);
  }
  return gate;
}

function buildPlayer(disposables: Array<{ dispose: () => void }>): PlayerParts {
  const materials = {
    skin: new THREE.MeshStandardMaterial({ color: '#f2b78d', roughness: 0.78 }),
    hair: new THREE.MeshStandardMaterial({ color: '#352318', roughness: 0.86 }),
    teal: new THREE.MeshStandardMaterial({ color: '#0f9fb2', roughness: 0.74 }),
    tealDark: new THREE.MeshStandardMaterial({ color: '#0b7f90', roughness: 0.78 }),
    cream: new THREE.MeshStandardMaterial({ color: '#fff6e6', roughness: 0.76 }),
    shoe: new THREE.MeshStandardMaterial({ color: '#fff6e6', roughness: 0.76 }),
    orange: new THREE.MeshStandardMaterial({ color: '#ff7a1f', roughness: 0.7 }),
    orangeDark: new THREE.MeshStandardMaterial({ color: '#d9580f', roughness: 0.76 }),
    navy: new THREE.MeshStandardMaterial({ color: '#27354b', roughness: 0.86 }),
    navyLight: new THREE.MeshStandardMaterial({ color: '#30425d', roughness: 0.86 }),
    yellow: new THREE.MeshStandardMaterial({ color: '#ffc81e', roughness: 0.62 }),
    sole: new THREE.MeshStandardMaterial({ color: '#fffdf8', roughness: 0.7 }),
    dark: new THREE.MeshStandardMaterial({ color: '#1b2430', roughness: 0.7 }),
    mouth: new THREE.MeshStandardMaterial({ color: '#984f3d', roughness: 0.85 }),
  };
  disposables.push(...Object.values(materials));

  const geos: THREE.BufferGeometry[] = [];
  const geo = <T extends THREE.BufferGeometry>(item: T): T => {
    geos.push(item);
    return item;
  };
  const rbox = (w: number, h: number, d: number, radius: number, segments = 3): RoundedBoxGeometry =>
    geo(new RoundedBoxGeometry(w, h, d, segments, radius));
  const capsule = (radius: number, length: number, radial = 12): THREE.CapsuleGeometry =>
    geo(new THREE.CapsuleGeometry(radius, length, 5, radial));
  const sphere = (radius: number, w = 16, h = 12): THREE.SphereGeometry =>
    geo(new THREE.SphereGeometry(radius, w, h));
  const cylinder = (top: number, bottom: number, height: number, radial = 12): THREE.CylinderGeometry =>
    geo(new THREE.CylinderGeometry(top, bottom, height, radial));

  const avatar = new THREE.Group();
  const rig = new THREE.Group();
  avatar.add(rig);

  // Shorts / hips connect the legs and torso.
  const hips = new THREE.Mesh(rbox(0.35, 0.21, 0.25, 0.085), materials.navy);
  hips.position.set(0, 0.82, 0.008);
  rig.add(hips);

  // ---- Legs: hip -> knee -> ankle/foot ----
  const thighGeo = capsule(0.084, 0.25);
  const shinGeo = capsule(0.062, 0.215);
  const sockGeo = cylinder(0.068, 0.061, 0.08);
  const shoeGeo = rbox(0.14, 0.105, 0.28, 0.045);
  const soleGeo = rbox(0.15, 0.036, 0.295, 0.015, 2);
  const heelGeo = rbox(0.143, 0.064, 0.09, 0.028, 2);
  const laceGeo = new THREE.BoxGeometry(0.085, 0.014, 0.02);
  geo(laceGeo);

  const makeLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group; foot: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115, 0.84, 0);
    const thigh = new THREE.Mesh(thighGeo, materials.navy);
    thigh.position.y = -0.21;
    const knee = new THREE.Group();
    knee.position.y = -0.42;
    const shin = new THREE.Mesh(shinGeo, materials.navyLight);
    shin.position.y = -0.165;
    const sock = new THREE.Mesh(sockGeo, materials.cream);
    sock.position.y = -0.305;
    const foot = new THREE.Group();
    foot.position.y = -0.345;
    const shoe = new THREE.Mesh(shoeGeo, materials.shoe);
    shoe.position.set(0, -0.005, -0.06);
    const sole = new THREE.Mesh(soleGeo, materials.sole);
    sole.position.set(0, -0.061, -0.06);
    const heel = new THREE.Mesh(heelGeo, materials.orange);
    heel.position.set(0, 0.002, 0.044);
    const laceA = new THREE.Mesh(laceGeo, materials.orangeDark);
    laceA.position.set(0, 0.05, -0.085);
    const laceB = new THREE.Mesh(laceGeo, materials.orangeDark);
    laceB.position.set(0, 0.049, -0.125);
    foot.add(shoe, sole, heel, laceA, laceB);
    knee.add(shin, sock, foot);
    hip.add(thigh, knee);
    rig.add(hip);
    return { hip, knee, foot };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // ---- Torso: hips -> chest -> neck/head, shoulders, backpack ----
  const torso = new THREE.Group();
  torso.position.set(0, 0.82, 0);
  rig.add(torso);

  const torsoMesh = new THREE.Mesh(capsule(0.19, 0.25, 16), materials.teal);
  torsoMesh.position.y = 0.27;
  torsoMesh.scale.set(1.16, 1, 0.76);
  const hem = new THREE.Mesh(rbox(0.43, 0.11, 0.295, 0.045, 2), materials.tealDark);
  hem.position.y = -0.025;
  const hood = new THREE.Mesh(geo(new THREE.TorusGeometry(0.155, 0.05, 8, 18)), materials.tealDark);
  hood.position.set(0, 0.5, 0.05);
  hood.rotation.x = Math.PI / 2;
  hood.scale.set(1.16, 1, 0.92);
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.5, 0.022), materials.cream);
  geo(zip.geometry);
  zip.position.set(0, 0.29, -0.15);
  torso.add(torsoMesh, hem, hood, zip);

  // Backpack with pocket, reflective strip, handle, and shoulder straps.
  const pack = new THREE.Group();
  pack.position.set(0, 0.27, 0.185);
  const packMain = new THREE.Mesh(rbox(0.34, 0.39, 0.15, 0.065), materials.orange);
  packMain.position.z = 0.062;
  const packPocket = new THREE.Mesh(rbox(0.25, 0.17, 0.06, 0.035, 2), materials.orangeDark);
  packPocket.position.set(0, -0.075, 0.142);
  const packStrip = new THREE.Mesh(rbox(0.27, 0.042, 0.045, 0.02, 2), materials.yellow);
  packStrip.position.set(0, 0.1, 0.14);
  const handle = new THREE.Mesh(geo(new THREE.TorusGeometry(0.055, 0.016, 6, 12, Math.PI)), materials.orangeDark);
  handle.position.set(0, 0.215, 0.075);
  pack.add(packMain, packPocket, packStrip, handle);
  const packGear = new THREE.Group();
  packGear.add(pack);
  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(rbox(0.05, 0.37, 0.032, 0.014, 2), materials.orangeDark);
    strap.position.set(side * 0.15, 0.36, 0.14);
    packGear.add(strap);
  }
  torso.add(packGear);

  // ---- Arms: shoulder -> elbow -> wrist/hand ----
  const upperArmGeo = capsule(0.062, 0.2);
  const forearmGeo = capsule(0.052, 0.19);
  const cuffGeo = cylinder(0.059, 0.056, 0.05);
  const handGeo = sphere(0.061, 14, 10);

  const makeArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.255, 0.45, 0);
    shoulder.rotation.z = side * 0.1;
    const upper = new THREE.Mesh(upperArmGeo, materials.cream);
    upper.position.y = -0.145;
    const band = new THREE.Mesh(cuffGeo, materials.teal);
    band.position.y = -0.25;
    band.scale.set(1.03, 0.65, 1.03);
    const elbow = new THREE.Group();
    elbow.position.y = -0.3;
    const forearm = new THREE.Mesh(forearmGeo, materials.cream);
    forearm.position.y = -0.14;
    const cuff = new THREE.Mesh(cuffGeo, materials.orange);
    cuff.position.y = -0.265;
    const hand = new THREE.Mesh(handGeo, materials.skin);
    hand.position.y = -0.32;
    hand.scale.set(0.86, 1.16, 0.92);
    elbow.add(forearm, cuff, hand);
    shoulder.add(upper, band, elbow);
    torso.add(shoulder);
    return { shoulder, elbow };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // ---- Head: neck, face, hair cap, ponytail ----
  const head = new THREE.Group();
  head.position.set(0, 0.54, 0);
  torso.add(head);

  const neck = new THREE.Mesh(cylinder(0.06, 0.07, 0.15), materials.skin);
  neck.position.y = 0.02;
  const skull = new THREE.Mesh(sphere(0.215, 24, 18), materials.skin);
  skull.position.y = 0.165;
  skull.scale.set(0.94, 1.06, 0.98);
  const hairCap = new THREE.Mesh(sphere(0.22, 24, 16), materials.hair);
  hairCap.position.set(0, 0.222, 0.036);
  hairCap.scale.set(1.0, 0.95, 0.98);
  head.add(neck, skull, hairCap);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(sphere(0.044, 10, 8), materials.skin);
    ear.position.set(side * 0.198, 0.15, 0.005);
    ear.scale.set(0.55, 1.05, 0.8);
    const eye = new THREE.Mesh(sphere(0.023, 10, 8), materials.dark);
    eye.position.set(side * 0.073, 0.183, -0.198);
    eye.scale.set(0.9, 1.08, 0.6);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.016, 0.018), materials.hair);
    geo(brow.geometry);
    brow.position.set(side * 0.074, 0.232, -0.196);
    brow.rotation.z = side * -0.08;
    head.add(ear, eye, brow);
  }
  const nose = new THREE.Mesh(sphere(0.036, 10, 8), materials.skin);
  nose.position.set(0, 0.145, -0.214);
  nose.scale.set(0.85, 1.12, 1.05);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.013, 0.016), materials.mouth);
  geo(mouth.geometry);
  mouth.position.set(0, 0.08, -0.204);
  head.add(nose, mouth);

  const ponytail = new THREE.Group();
  ponytail.position.set(0, 0.225, 0.165);
  ponytail.rotation.x = -0.55;
  const tie = new THREE.Mesh(geo(new THREE.TorusGeometry(0.046, 0.017, 7, 14)), materials.orange);
  tie.rotation.x = Math.PI / 2;
  const tail = new THREE.Mesh(capsule(0.055, 0.17, 10), materials.hair);
  tail.position.y = -0.115;
  tail.scale.set(1, 1, 0.88);
  const tip = new THREE.Mesh(sphere(0.047, 12, 9), materials.hair);
  tip.position.y = -0.235;
  ponytail.add(tie, tail, tip);
  head.add(ponytail);

  // ---- Accessories: one group per kind; the equipped skin shows one of them ----
  const accessoryMats = {
    main: new THREE.MeshStandardMaterial({ color: '#2b7fff', roughness: 0.6 }),
    alt: new THREE.MeshStandardMaterial({ color: '#1f5cc4', roughness: 0.62 }),
    glass: new THREE.MeshStandardMaterial({
      color: '#8fe6ff',
      emissive: '#8fe6ff',
      emissiveIntensity: 0.14,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
  };
  disposables.push(accessoryMats.main, accessoryMats.alt, accessoryMats.glass);

  const cap = new THREE.Group();
  const capDome = new THREE.Mesh(
    geo(new THREE.SphereGeometry(0.232, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
    accessoryMats.main,
  );
  capDome.position.set(0, 0.262, 0.012);
  capDome.scale.set(1, 0.86, 1.02);
  const capBrim = new THREE.Mesh(rbox(0.3, 0.034, 0.21, 0.015, 2), accessoryMats.alt);
  capBrim.position.set(0, 0.268, -0.245);
  capBrim.rotation.x = 0.14;
  const capButton = new THREE.Mesh(sphere(0.032, 12, 9), accessoryMats.alt);
  capButton.position.set(0, 0.466, 0.012);
  cap.add(capDome, capBrim, capButton);
  cap.visible = false;
  head.add(cap);

  const ears = new THREE.Group();
  const earOuterGeo = geo(new THREE.ConeGeometry(0.078, 0.17, 14));
  const earInnerGeo = geo(new THREE.ConeGeometry(0.044, 0.105, 12));
  for (const side of [-1, 1] as const) {
    const outer = new THREE.Mesh(earOuterGeo, accessoryMats.main);
    outer.position.set(side * 0.132, 0.445, 0.015);
    outer.scale.set(1, 1, 0.62);
    outer.rotation.z = side * -0.24;
    const inner = new THREE.Mesh(earInnerGeo, accessoryMats.alt);
    inner.position.set(side * 0.132, 0.428, -0.034);
    inner.scale.set(1, 1, 0.5);
    inner.rotation.z = side * -0.24;
    ears.add(outer, inner);
  }
  const shadeLensGeo = geo(new THREE.CylinderGeometry(0.052, 0.052, 0.02, 14));
  const shadeRimGeo = geo(new THREE.TorusGeometry(0.058, 0.013, 6, 16));
  for (const side of [-1, 1] as const) {
    const lens = new THREE.Mesh(shadeLensGeo, materials.yellow);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(side * 0.078, 0.315, -0.185);
    const rim = new THREE.Mesh(shadeRimGeo, accessoryMats.alt);
    rim.position.set(side * 0.078, 0.315, -0.195);
    ears.add(lens, rim);
  }
  const shadeBridge = new THREE.Mesh(rbox(0.05, 0.02, 0.02, 0.01, 2), accessoryMats.alt);
  shadeBridge.position.set(0, 0.315, -0.19);
  ears.add(shadeBridge);
  ears.visible = false;
  head.add(ears);

  const headphones = new THREE.Group();
  const headband = new THREE.Mesh(
    geo(new THREE.TorusGeometry(0.238, 0.03, 8, 26, Math.PI)),
    accessoryMats.alt,
  );
  headband.position.set(0, 0.185, 0.02);
  headphones.add(headband);
  const cupGeo = geo(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 18));
  const cupCapGeo = geo(new THREE.CylinderGeometry(0.048, 0.048, 0.084, 14));
  for (const side of [-1, 1] as const) {
    const cup = new THREE.Mesh(cupGeo, accessoryMats.main);
    cup.position.set(side * 0.218, 0.185, 0.02);
    cup.rotation.z = Math.PI / 2;
    const cupCap = new THREE.Mesh(cupCapGeo, accessoryMats.alt);
    cupCap.position.set(side * 0.218, 0.185, 0.02);
    cupCap.rotation.z = Math.PI / 2;
    headphones.add(cup, cupCap);
  }
  const ninjaMask = new THREE.Mesh(rbox(0.23, 0.105, 0.065, 0.03, 3), materials.teal);
  ninjaMask.position.set(0, 0.1, -0.185);
  const maskTrim = new THREE.Mesh(rbox(0.2, 0.02, 0.02, 0.01, 2), accessoryMats.main);
  maskTrim.position.set(0, 0.12, -0.222);
  headphones.add(ninjaMask, maskTrim);
  headphones.visible = false;
  head.add(headphones);

  const crown = new THREE.Group();
  const crownBand = new THREE.Mesh(
    geo(new THREE.CylinderGeometry(0.172, 0.19, 0.115, 22, 1, true)),
    accessoryMats.main,
  );
  crownBand.position.set(0, 0.395, 0.015);
  crown.add(crownBand);
  const spikeGeo = geo(new THREE.ConeGeometry(0.042, 0.115, 10));
  const gemGeo = sphere(0.026, 10, 8);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(spikeGeo, accessoryMats.main);
    spike.position.set(Math.sin(angle) * 0.176, 0.495, 0.015 - Math.cos(angle) * 0.176);
    crown.add(spike);
    const gemAngle = angle + Math.PI / 6;
    const gem = new THREE.Mesh(gemGeo, accessoryMats.alt);
    gem.position.set(Math.sin(gemAngle) * 0.185, 0.4, 0.015 - Math.cos(gemAngle) * 0.185);
    crown.add(gem);
  }
  crown.visible = false;
  head.add(crown);

  // Bubble space helmet with a star antenna (Comet).
  const bubble = new THREE.Group();
  const bubbleShell = new THREE.Mesh(geo(new THREE.SphereGeometry(0.285, 24, 18)), accessoryMats.glass);
  bubbleShell.position.set(0, 0.19, 0);
  bubbleShell.renderOrder = 2;
  const bubbleRing = new THREE.Mesh(geo(new THREE.TorusGeometry(0.172, 0.026, 8, 24)), accessoryMats.alt);
  bubbleRing.rotation.x = Math.PI / 2;
  bubbleRing.position.set(0, -0.065, 0);
  const antenna = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8)), accessoryMats.alt);
  antenna.position.set(0, 0.52, 0);
  const antennaStar = new THREE.Mesh(geo(new THREE.OctahedronGeometry(0.065)), materials.yellow);
  antennaStar.position.set(0, 0.61, 0);
  bubble.add(bubbleShell, bubbleRing, antenna, antennaStar);
  bubble.visible = false;
  head.add(bubble);

  // Knight helmet with a raised visor and red plume (Ember).
  const knight = new THREE.Group();
  const helmTop = new THREE.Mesh(
    geo(new THREE.SphereGeometry(0.245, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.52)),
    accessoryMats.main,
  );
  helmTop.position.set(0, 0.195, 0.015);
  helmTop.scale.set(0.98, 1.04, 1.02);
  const helmBack = new THREE.Mesh(
    geo(new THREE.SphereGeometry(0.245, 20, 10, 0, Math.PI, Math.PI * 0.52, Math.PI * 0.48)),
    accessoryMats.main,
  );
  helmBack.position.copy(helmTop.position);
  helmBack.scale.copy(helmTop.scale);
  const raisedVisor = new THREE.Mesh(rbox(0.28, 0.09, 0.06, 0.025), accessoryMats.main);
  raisedVisor.position.set(0, 0.34, -0.185);
  raisedVisor.rotation.x = -0.5;
  const helmCrest = new THREE.Mesh(geo(new THREE.OctahedronGeometry(0.04)), accessoryMats.alt);
  helmCrest.position.set(0, 0.385, -0.2);
  knight.add(helmTop, helmBack, raisedVisor, helmCrest);
  for (const side of [-1, 1] as const) {
    const cheek = new THREE.Mesh(rbox(0.055, 0.16, 0.11, 0.025), accessoryMats.main);
    cheek.position.set(side * 0.215, 0.12, -0.04);
    cheek.rotation.y = side * 0.2;
    knight.add(cheek);
  }
  const plumeGeo = capsule(0.05, 0.16, 10);
  for (let i = 0; i < 3; i++) {
    const plume = new THREE.Mesh(plumeGeo, materials.yellow);
    plume.position.set(0, 0.49 - i * 0.02, 0.01 + i * 0.085);
    plume.rotation.x = 0.35 + i * 0.28;
    plume.scale.set(0.8, 1, 1);
    knight.add(plume);
  }
  knight.visible = false;
  head.add(knight);

  // Flower petal crown and antennae (Blossom).
  const petals = new THREE.Group();
  const flower = new THREE.Group();
  flower.position.set(0, 0.4, 0.04);
  flower.rotation.x = -0.22;
  const petalGeo = geo(new THREE.SphereGeometry(0.105, 12, 8));
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, accessoryMats.main);
    petal.position.set(Math.sin(angle) * 0.115, 0, Math.cos(angle) * 0.115);
    petal.rotation.y = angle;
    petal.rotation.x = -0.16;
    petal.scale.set(0.58, 0.4, 1);
    flower.add(petal);
  }
  const flowerCenter = new THREE.Mesh(sphere(0.072, 12, 9), accessoryMats.alt);
  flower.add(flowerCenter);
  petals.add(flower);
  for (const side of [-1, 1] as const) {
    const stalk = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6)), accessoryMats.main);
    stalk.position.set(side * 0.13, 0.48, 0.02);
    stalk.rotation.z = side * 0.35;
    const tip = new THREE.Mesh(sphere(0.038, 10, 8), accessoryMats.alt);
    tip.position.set(side * 0.19, 0.56, 0.02);
    petals.add(stalk, tip);
  }
  petals.visible = false;
  head.add(petals);

  // Tall bunny ears and buck teeth (Hops).
  const bunny = new THREE.Group();
  const bunnyOuterGeo = capsule(0.07, 0.3, 12);
  const bunnyInnerGeo = capsule(0.042, 0.24, 10);
  for (const side of [-1, 1] as const) {
    const outer = new THREE.Mesh(bunnyOuterGeo, accessoryMats.main);
    outer.position.set(side * 0.105, 0.56, 0.02);
    outer.rotation.z = side * -0.14;
    outer.rotation.x = 0.05;
    outer.scale.set(1, 1, 0.72);
    const inner = new THREE.Mesh(bunnyInnerGeo, accessoryMats.alt);
    inner.position.set(side * 0.109, 0.56, -0.012);
    inner.rotation.z = side * -0.14;
    inner.rotation.x = 0.05;
    inner.scale.set(1, 1, 0.5);
    bunny.add(outer, inner);
  }
  for (const side of [-1, 1] as const) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.048, 0.02), accessoryMats.main);
    geo(tooth.geometry);
    tooth.position.set(side * 0.016, 0.068, -0.205);
    bunny.add(tooth);
  }
  bunny.visible = false;
  head.add(bunny);

  // Floating golden halo (custom skin accessory).
  const halo = new THREE.Group();
  const haloRing = new THREE.Mesh(geo(new THREE.TorusGeometry(0.175, 0.032, 10, 28)), accessoryMats.main);
  haloRing.rotation.x = Math.PI / 2;
  const haloGlow = new THREE.Mesh(geo(new THREE.TorusGeometry(0.175, 0.05, 8, 28)), accessoryMats.alt);
  haloGlow.rotation.x = Math.PI / 2;
  haloGlow.scale.set(1.04, 1.04, 0.45);
  halo.add(haloGlow, haloRing);
  halo.position.set(0, 0.58, 0.02);
  halo.rotation.z = 0.08;
  halo.visible = false;
  head.add(halo);

  // ---- Costume extras: cape, scepter, shield, sword, wings, tail, scarf ----
  const extraMats = {
    wings: new THREE.MeshStandardMaterial({
      color: '#ff7ab8',
      roughness: 0.55,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
    }),
  };
  disposables.push(extraMats.wings);

  const extras: Record<ExtraKind, THREE.Group> = {
    cape: new THREE.Group(),
    scepter: new THREE.Group(),
    shield: new THREE.Group(),
    sword: new THREE.Group(),
    wings: new THREE.Group(),
    tail: new THREE.Group(),
    scarf: new THREE.Group(),
  };

  const capeMesh = new THREE.Mesh(
    geo(new THREE.CylinderGeometry(0.28, 0.39, 0.64, 16, 1, true, -0.68, 1.36)),
    materials.tealDark,
  );
  capeMesh.position.set(0, 0.12, 0.02);
  extras.cape.add(capeMesh);
  torso.add(extras.cape);

  const scepterRod = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 8)), accessoryMats.main);
  scepterRod.rotation.x = Math.PI / 2;
  scepterRod.position.set(0, -0.32, -0.14);
  const scepterOrb = new THREE.Mesh(geo(new THREE.OctahedronGeometry(0.085)), accessoryMats.main);
  scepterOrb.position.set(0, -0.32, -0.38);
  const scepterGem = new THREE.Mesh(sphere(0.04, 10, 8), accessoryMats.alt);
  scepterGem.position.set(0, -0.32, -0.405);
  extras.scepter.add(scepterRod, scepterOrb, scepterGem);
  rightArm.elbow.add(extras.scepter);

  const shieldDisk = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.2, 0.2, 0.045, 20)), materials.orange);
  shieldDisk.rotation.x = Math.PI / 2;
  shieldDisk.position.set(0, -0.28, -0.08);
  const shieldRim = new THREE.Mesh(geo(new THREE.TorusGeometry(0.2, 0.028, 8, 22)), accessoryMats.alt);
  shieldRim.position.set(0, -0.28, -0.105);
  const shieldBoss = new THREE.Mesh(geo(new THREE.OctahedronGeometry(0.07)), accessoryMats.alt);
  shieldBoss.position.set(0, -0.28, -0.14);
  extras.shield.add(shieldDisk, shieldRim, shieldBoss);
  leftArm.elbow.add(extras.shield);

  extras.sword.position.set(0, -0.32, -0.02);
  extras.sword.rotation.x = -1;
  const swordBlade = new THREE.Mesh(rbox(0.07, 0.46, 0.028, 0.014, 2), accessoryMats.main);
  swordBlade.position.y = 0.3;
  const swordGuard = new THREE.Mesh(rbox(0.22, 0.045, 0.055, 0.02, 2), accessoryMats.alt);
  swordGuard.position.y = 0.055;
  const swordGrip = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.028, 0.028, 0.15, 8)), materials.orangeDark);
  swordGrip.position.y = -0.03;
  extras.sword.add(swordBlade, swordGuard, swordGrip);
  rightArm.elbow.add(extras.sword);

  const wingGeo = geo(new THREE.SphereGeometry(0.16, 12, 8));
  for (const side of [-1, 1] as const) {
    const upperWing = new THREE.Mesh(wingGeo, extraMats.wings);
    upperWing.position.set(side * 0.24, 0.36, 0.17);
    upperWing.scale.set(1.05, 0.62, 0.22);
    upperWing.rotation.z = side * 0.55;
    upperWing.rotation.y = side * -0.35;
    const lowerWing = new THREE.Mesh(wingGeo, extraMats.wings);
    lowerWing.position.set(side * 0.19, 0.21, 0.19);
    lowerWing.scale.set(0.72, 0.42, 0.19);
    lowerWing.rotation.z = side * 0.9;
    lowerWing.rotation.y = side * -0.3;
    extras.wings.add(upperWing, lowerWing);
  }
  torso.add(extras.wings);

  const tailMain = new THREE.Mesh(sphere(0.115, 14, 10), accessoryMats.main);
  tailMain.position.set(0, 0.02, 0.31);
  const tailTop = new THREE.Mesh(sphere(0.07, 12, 8), accessoryMats.main);
  tailTop.position.set(0.05, 0.09, 0.34);
  const tailSide = new THREE.Mesh(sphere(0.065, 12, 8), accessoryMats.main);
  tailSide.position.set(-0.07, 0.04, 0.35);
  extras.tail.add(tailMain, tailTop, tailSide);
  torso.add(extras.tail);

  const scarfA = new THREE.Mesh(rbox(0.075, 0.36, 0.035, 0.02, 2), materials.yellow);
  scarfA.position.set(-0.23, 0.27, 0.15);
  scarfA.rotation.z = 1.05;
  const scarfB = new THREE.Mesh(rbox(0.07, 0.3, 0.032, 0.02, 2), materials.orange);
  scarfB.position.set(-0.25, 0.12, 0.13);
  scarfB.rotation.z = 1.25;
  extras.scarf.add(scarfA, scarfB);
  torso.add(extras.scarf);

  for (const group of Object.values(extras)) group.visible = false;

  disposables.push(...geos);
  return {
    avatar,
    rig,
    torso,
    head,
    ponytail,
    packGear,
    legL: leftLeg.hip,
    legR: rightLeg.hip,
    kneeL: leftLeg.knee,
    kneeR: rightLeg.knee,
    footL: leftLeg.foot,
    footR: rightLeg.foot,
    armL: leftArm.shoulder,
    armR: rightArm.shoulder,
    elbowL: leftArm.elbow,
    elbowR: rightArm.elbow,
    skinMats: {
      skinTone: materials.skin,
      jacket: materials.teal,
      jacketDark: materials.tealDark,
      sleeve: materials.cream,
      shoes: materials.shoe,
      sole: materials.sole,
      accent: materials.orange,
      accentDark: materials.orangeDark,
      pants: materials.navy,
      pantsLight: materials.navyLight,
      strip: materials.yellow,
      hair: materials.hair,
    },
    accessories: { cap, ears, headphones, crown, bubble, knight, petals, bunny, halo },
    accessoryMats,
    extras,
    extraMats,
  };
}

function applySkinToPlayer(parts: PlayerParts, skin: SkinDef): void {
  const colors = skin.colors;
  parts.skinMats.skinTone.color.set(colors.skin);
  parts.skinMats.jacket.color.set(colors.jacket);
  parts.skinMats.jacketDark.color.set(colors.jacketDark);
  parts.skinMats.sleeve.color.set(colors.sleeve);
  parts.skinMats.shoes.color.set(colors.shoes);
  parts.skinMats.sole.color.set(colors.sole);
  parts.skinMats.accent.color.set(colors.accent);
  parts.skinMats.accentDark.color.set(colors.accentDark);
  parts.skinMats.pants.color.set(colors.pants);
  parts.skinMats.pantsLight.color.set(colors.pantsLight);
  parts.skinMats.strip.color.set(colors.strip);
  parts.skinMats.hair.color.set(colors.hair);
  for (const kind of ACCESSORY_KINDS) {
    parts.accessories[kind].visible = kind === skin.accessory;
  }
  for (const kind of EXTRA_KINDS) {
    parts.extras[kind].visible = skin.extras?.includes(kind) ?? false;
  }
  parts.extraMats.wings.color.set(colors.accent);
  parts.accessoryMats.main.color.set(colors.accessory);
  parts.accessoryMats.alt.color.set(colors.accessoryAlt);
  parts.accessoryMats.glass.color.set(colors.accessory);
  parts.accessoryMats.glass.emissive.set(colors.accessory);
  parts.packGear.visible = skin.accessory !== 'crown' && skin.accessory !== 'petals' && skin.accessory !== 'bunny';
  parts.ponytail.visible = skin.accessory !== 'bunny' && skin.accessory !== 'petals' && skin.accessory !== 'bubble';
}

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Disposable = { dispose: () => void };

const GROUP_COUNT = 9;
const GROUP_SPACING = 19;
const CROWD_SPAN = GROUP_COUNT * GROUP_SPACING;
const CROWD_LIMIT = 17;
const GROUP_SIZES = [2, 3, 2, 3, 2, 3, 2, 3, 2];
const GRASS_Y = -0.04;
const SIGN_ARM_RAISE = 2.35;

const SHIRT_COLORS = ['#0f9fb2', '#ff7a1f', '#ffc81e', '#ff5d8f', '#7c5cff', '#3fae5c', '#e8563c', '#17b6c9', '#f4efe2'];
const PANTS_COLORS = ['#27354b', '#30425d', '#3b3f4a', '#5b4636', '#2f4f6f'];
const SKIN_COLORS = ['#f2b78d', '#e8a87c', '#cf9166', '#a8714b', '#7c5138', '#f6c9a4'];
const HAIR_COLORS = ['#352318', '#4a2c1a', '#1b1a1c', '#8a5a2b', '#d9a441', '#b3542e', '#6b3e1f'];
const POMPOM_COLORS = ['#ff7a1f', '#17b6c9', '#ffc81e', '#ff5d8f', '#8bd450', '#fff6e6', '#7c5cff'];

type SignDesignId = 'go' | 'star' | 'bolt' | 'heart' | 'aplus';

const SIGN_COLORS: Record<SignDesignId, string> = {
  go: '#ff7a1f',
  star: '#17b6c9',
  bolt: '#ffc81e',
  heart: '#ff5d8f',
  aplus: '#7c5cff',
};

// Spectator index -> sign design, spread across both sides of the track.
const SIGN_HOLDERS: Array<[number, SignDesignId]> = [
  [0, 'go'],
  [4, 'star'],
  [6, 'bolt'],
  [8, 'heart'],
  [12, 'aplus'],
  [16, 'go'],
  [19, 'star'],
];

interface Spectator {
  root: THREE.Group;
  bouncer: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  hasRightPompom: boolean;
  x: number;
  z: number;
  size: number;
  phase: number;
  turnBias: number;
  yaw: number;
}

interface SignAssets {
  stickGeometry: THREE.BoxGeometry;
  boardGeometry: THREE.PlaneGeometry;
  stickMaterial: THREE.MeshStandardMaterial;
  boardMaterials: Record<SignDesignId, THREE.MeshBasicMaterial>;
}

interface PartGeometries {
  legs: THREE.BufferGeometry;
  torso: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  hair: THREE.BufferGeometry;
  face: THREE.BufferGeometry;
  arm: THREE.BufferGeometry;
  pompom: THREE.BufferGeometry;
}

/**
 * School friends who line the grass beside the track. They turn to follow the
 * runner, hop and pump their pompoms as the runner passes, and go wild when
 * the crowd is cheered (stars, combos, power-ups, milestones, good answers).
 * Every body part is an InstancedMesh, so the whole crowd costs a few draw calls.
 */
export class SidelineCrowd {
  private readonly items: Spectator[] = [];
  private readonly legsMesh: THREE.InstancedMesh;
  private readonly torsoMesh: THREE.InstancedMesh;
  private readonly headMesh: THREE.InstancedMesh;
  private readonly hairMesh: THREE.InstancedMesh;
  private readonly faceMesh: THREE.InstancedMesh;
  private readonly armsMesh: THREE.InstancedMesh;
  private readonly pompomsMesh: THREE.InstancedMesh;
  private readonly shadowMesh: THREE.InstancedMesh;
  private readonly zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  private readonly shadowScale = new THREE.Matrix4();
  private readonly scratchMatrix = new THREE.Matrix4();
  private time = 0;
  private hype = 0;

  constructor(scene: THREE.Scene, disposables: Disposable[]) {
    const random = makeRandom(2604);
    const signByIndex = new Map<number, SignDesignId>(SIGN_HOLDERS);
    const signAssets = createSignAssets(disposables);

    let index = 0;
    for (let g = 0; g < GROUP_COUNT; g++) {
      const side: -1 | 1 = g % 2 === 0 ? -1 : 1;
      const groupZ = 13 - g * GROUP_SPACING + (random() - 0.5) * 4;
      const baseDist = 6.0 + random() * 0.28;
      const count = GROUP_SIZES[g];
      const memberZ = count === 3 ? [0.88, 0, -0.88] : [0.44, -0.44];
      for (let m = 0; m < count; m++) {
        const xDist = Math.min(7.0, baseDist + m * 0.34 + (random() - 0.5) * 0.1);
        const x = side * xDist;
        const z = groupZ + memberZ[m] + (random() - 0.5) * 0.18;

        const root = new THREE.Group();
        const bouncer = new THREE.Group();
        root.add(bouncer);
        const torso = new THREE.Group();
        torso.position.set(0, 0.5, 0);
        bouncer.add(torso);
        const head = new THREE.Group();
        head.position.set(0, 0.36, 0);
        torso.add(head);
        const armL = new THREE.Group();
        armL.position.set(-0.235, 0.32, 0);
        const armR = new THREE.Group();
        armR.position.set(0.235, 0.32, 0);
        torso.add(armL, armR);

        const design = signByIndex.get(index);
        if (design) armR.add(buildSign(design, signAssets));
        scene.add(root);

        this.items.push({
          root,
          bouncer,
          torso,
          head,
          armL,
          armR,
          hasRightPompom: !design,
          x,
          z,
          size: 1.12 + random() * 0.24,
          phase: random() * Math.PI * 2,
          turnBias: (random() - 0.5) * 0.22,
          yaw: Math.atan2(x, z) + (random() - 0.5) * 0.22,
        });
        index++;
      }
    }

    const geos = buildPartGeometries();
    const materials = {
      legs: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.86 }),
      torso: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }),
      skin: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.76 }),
      hair: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88 }),
      face: new THREE.MeshBasicMaterial({ color: '#1f232b' }),
      arms: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.76 }),
      pompom: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, flatShading: true }),
    };
    disposables.push(...Object.values(geos), ...Object.values(materials));

    const count = this.items.length;
    const makeInstances = (geometry: THREE.BufferGeometry, material: THREE.Material, instances: number) => {
      const mesh = new THREE.InstancedMesh(geometry, material, instances);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      scene.add(mesh);
      disposables.push({ dispose: () => mesh.dispose() });
      return mesh;
    };
    this.legsMesh = makeInstances(geos.legs, materials.legs, count);
    this.torsoMesh = makeInstances(geos.torso, materials.torso, count);
    this.headMesh = makeInstances(geos.head, materials.skin, count);
    this.hairMesh = makeInstances(geos.hair, materials.hair, count);
    this.faceMesh = makeInstances(geos.face, materials.face, count);
    this.armsMesh = makeInstances(geos.arm, materials.arms, count * 2);
    this.pompomsMesh = makeInstances(geos.pompom, materials.pompom, count * 2);

    // Soft blob shadows on the grass under each fan.
    const shadowGeo = new THREE.PlaneGeometry(1.0, 0.8).rotateX(-Math.PI / 2).translate(0, 0.025, 0.04);
    const shadowTexture = makeShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    disposables.push(shadowGeo, shadowTexture, shadowMat);
    this.shadowMesh = makeInstances(shadowGeo, shadowMat, count);

    const shirtPalette = SHIRT_COLORS.map((hex) => new THREE.Color(hex));
    const pantsPalette = PANTS_COLORS.map((hex) => new THREE.Color(hex));
    const skinPalette = SKIN_COLORS.map((hex) => new THREE.Color(hex));
    const hairPalette = HAIR_COLORS.map((hex) => new THREE.Color(hex));
    const pompomPalette = POMPOM_COLORS.map((hex) => new THREE.Color(hex));
    this.items.forEach((_item, i) => {
      const pants = pickColor(pantsPalette, random);
      const shirt = pickColor(shirtPalette, random);
      const skin = pickColor(skinPalette, random);
      const hair = pickColor(hairPalette, random);
      this.legsMesh.setColorAt(i, pants);
      this.torsoMesh.setColorAt(i, shirt);
      this.headMesh.setColorAt(i, skin);
      this.hairMesh.setColorAt(i, hair);
      this.armsMesh.setColorAt(i * 2, skin);
      this.armsMesh.setColorAt(i * 2 + 1, skin);
      this.pompomsMesh.setColorAt(i * 2, pickColor(pompomPalette, random));
      this.pompomsMesh.setColorAt(i * 2 + 1, pickColor(pompomPalette, random));
    });
    for (const mesh of [this.legsMesh, this.torsoMesh, this.headMesh, this.hairMesh, this.armsMesh, this.pompomsMesh]) {
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** Raise the crowd's excitement. It fades out over about two seconds. */
  cheer(amount: number): void {
    this.hype = Math.min(1.25, Math.max(0, this.hype) + amount);
  }

  reset(): void {
    this.hype = 0;
  }

  /** A spectator near the middle of the view, for confetti bursts. */
  pickCheerSpot(): { x: number; z: number } | null {
    let best: Spectator | null = null;
    let bestScore = Infinity;
    for (const item of this.items) {
      if (item.z < -34 || item.z > -6) continue;
      const score = Math.abs(item.z + 16) + Math.random() * 10;
      if (score < bestScore) {
        bestScore = score;
        best = item;
      }
    }
    return best ? { x: best.x, z: best.z } : null;
  }

  update(step: number, dt: number, playerX: number, playerY: number): void {
    this.time += dt;
    if (dt > 0 && this.hype > 0) this.hype = Math.max(0, this.hype - dt * 0.5);
    const t = this.time;
    for (let i = 0; i < this.items.length; i++) {
      const s = this.items[i];
      if (step > 0) {
        s.z += step;
        if (s.z > CROWD_LIMIT) {
          s.z -= CROWD_SPAN;
          s.yaw = Math.atan2(s.x - playerX, s.z) + s.turnBias;
        }
      }

      // Face the runner: ahead of the runner they look back toward the camera,
      // and they turn to watch the runner go by as the runner passes.
      const targetYaw = Math.atan2(s.x - playerX, s.z) + s.turnBias;
      s.yaw = THREE.MathUtils.damp(s.yaw, targetYaw, 5.5, dt);
      s.root.position.set(s.x, GRASS_Y, s.z);
      s.root.rotation.y = s.yaw;
      s.root.scale.setScalar(s.size);

      const near = THREE.MathUtils.clamp(1 - Math.abs(s.z - 0.5) / 24, 0, 1);
      const energy = THREE.MathUtils.clamp(0.16 + near * 0.84 + this.hype * 0.85, 0, 1.6);
      const cheer = Math.min(1, energy);
      const hopFreq = 5.6 + (i % 5) * 0.35;
      const hopWave = Math.abs(Math.sin(t * hopFreq + s.phase));
      s.bouncer.position.y = Math.pow(hopWave, 1.35) * (0.04 + 0.3 * cheer);
      s.bouncer.rotation.z = Math.sin(t * 3.4 + s.phase) * 0.05 * (0.4 + cheer);
      s.bouncer.rotation.x = Math.sin(t * hopFreq * 0.5 + s.phase) * 0.04 * cheer;

      s.torso.rotation.x = -0.04 - 0.07 * cheer + Math.sin(t * hopFreq * 0.5 + s.phase) * 0.045;
      s.torso.rotation.y = Math.sin(t * 2.2 + s.phase) * 0.14 * (0.3 + cheer);
      s.torso.rotation.z = Math.sin(t * 3.1 + s.phase) * 0.07 * (0.35 + cheer * 0.8);
      s.head.rotation.x = 0.04 + Math.min(0.28, playerY * 0.22) + hopWave * 0.05;
      s.head.rotation.z = Math.sin(t * 2.4 + s.phase) * 0.06;

      const wave = Math.sin(t * (6.8 + (i % 4) * 0.45) + s.phase);
      s.armL.rotation.z = -(0.2 + energy * (1.0 + 0.68 * wave));
      s.armL.rotation.x = Math.sin(t * 5.2 + s.phase + 1.1) * 0.3 * cheer;
      if (!s.hasRightPompom) {
        // Sign holders keep the right arm raised so the board stays overhead.
        s.armR.rotation.z = SIGN_ARM_RAISE + Math.sin(t * 5.5 + s.phase) * (0.1 + 0.12 * cheer);
        s.armR.rotation.x = Math.sin(t * 2.6 + s.phase) * 0.08;
      } else {
        s.armR.rotation.z = 0.2 + energy * (1.0 - 0.68 * wave);
        s.armR.rotation.x = Math.sin(t * 5.2 + s.phase) * 0.3 * cheer;
      }

      s.root.updateMatrixWorld(true);
      this.legsMesh.setMatrixAt(i, s.bouncer.matrixWorld);
      this.torsoMesh.setMatrixAt(i, s.torso.matrixWorld);
      this.headMesh.setMatrixAt(i, s.head.matrixWorld);
      this.hairMesh.setMatrixAt(i, s.head.matrixWorld);
      this.faceMesh.setMatrixAt(i, s.head.matrixWorld);
      this.armsMesh.setMatrixAt(i * 2, s.armL.matrixWorld);
      this.armsMesh.setMatrixAt(i * 2 + 1, s.armR.matrixWorld);
      this.pompomsMesh.setMatrixAt(i * 2, s.armL.matrixWorld);
      if (s.hasRightPompom) this.pompomsMesh.setMatrixAt(i * 2 + 1, s.armR.matrixWorld);
      else this.pompomsMesh.setMatrixAt(i * 2 + 1, this.zeroMatrix);
      const shadowShrink = 1 - Math.min(0.34, s.bouncer.position.y * 0.9);
      this.shadowScale.makeScale(shadowShrink, 1, shadowShrink);
      this.shadowMesh.setMatrixAt(i, this.scratchMatrix.multiplyMatrices(s.root.matrixWorld, this.shadowScale));
    }
    this.legsMesh.instanceMatrix.needsUpdate = true;
    this.torsoMesh.instanceMatrix.needsUpdate = true;
    this.headMesh.instanceMatrix.needsUpdate = true;
    this.hairMesh.instanceMatrix.needsUpdate = true;
    this.faceMesh.instanceMatrix.needsUpdate = true;
    this.armsMesh.instanceMatrix.needsUpdate = true;
    this.pompomsMesh.instanceMatrix.needsUpdate = true;
    this.shadowMesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------- Builders ----------

function makeRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickColor(palette: THREE.Color[], random: () => number): THREE.Color {
  return palette[Math.floor(random() * palette.length)];
}

function makeShadowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw 2D canvas textures.');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(12, 34, 24, 0.85)');
  gradient.addColorStop(0.55, 'rgba(12, 34, 24, 0.4)');
  gradient.addColorStop(1, 'rgba(12, 34, 24, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function mergeParts(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = geos.map((geo) => (geo.index ? geo.toNonIndexed() : geo));
  const merged = mergeGeometries(flat, false);
  for (const geo of geos) geo.dispose();
  for (const geo of flat) {
    if (!geos.includes(geo)) geo.dispose();
  }
  if (!merged) throw new Error('Could not build the sideline crowd geometry.');
  return merged;
}

function buildPartGeometries(): PartGeometries {
  // Legs and shorts, in bouncer space (feet at y = 0).
  const legs = mergeParts([
    new THREE.CapsuleGeometry(0.068, 0.24, 4, 10).translate(-0.09, 0.215, 0),
    new THREE.CapsuleGeometry(0.068, 0.24, 4, 10).translate(0.09, 0.215, 0),
    new THREE.SphereGeometry(0.115, 12, 8).scale(1.42, 0.86, 0.98).translate(0, 0.47, 0),
  ]);

  // Shirt, relative to the torso joint.
  const torso = new THREE.CapsuleGeometry(0.17, 0.22, 6, 14).scale(1.13, 1, 0.82).translate(0, 0.26, 0);

  // Head, hair cap with a top knot, and a simple face, relative to the head center.
  const head = new THREE.SphereGeometry(0.195, 18, 14).scale(0.95, 1.03, 0.96);
  const hair = mergeParts([
    new THREE.SphereGeometry(0.208, 18, 12).scale(0.99, 0.9, 0.99).translate(0, 0.055, 0.032),
    new THREE.SphereGeometry(0.072, 10, 8).translate(0, 0.235, 0.045),
  ]);
  const face = mergeParts([
    new THREE.SphereGeometry(0.024, 8, 6).scale(1, 1.2, 0.55).translate(-0.068, 0.015, -0.177),
    new THREE.SphereGeometry(0.024, 8, 6).scale(1, 1.2, 0.55).translate(0.068, 0.015, -0.177),
    new THREE.TorusGeometry(0.04, 0.011, 6, 10, Math.PI).rotateZ(Math.PI).translate(0, -0.04, -0.186),
  ]);

  // Arm with a round hand, relative to the shoulder pivot (hangs along -Y).
  const arm = mergeParts([
    new THREE.CapsuleGeometry(0.05, 0.19, 4, 10).translate(0, -0.145, 0),
    new THREE.SphereGeometry(0.06, 10, 8).translate(0, -0.295, 0),
  ]);

  // Paper pompom: a fluffy cluster past the hand, also in shoulder space.
  const pompom = mergeParts([
    new THREE.IcosahedronGeometry(0.095, 1).translate(0, -0.43, 0),
    new THREE.IcosahedronGeometry(0.078, 1).translate(0.062, -0.455, 0.025),
    new THREE.IcosahedronGeometry(0.078, 1).translate(-0.062, -0.455, -0.02),
    new THREE.IcosahedronGeometry(0.072, 1).translate(0.01, -0.39, -0.055),
    new THREE.IcosahedronGeometry(0.07, 1).translate(-0.02, -0.49, 0.055),
    new THREE.IcosahedronGeometry(0.068, 1).translate(0.025, -0.48, -0.045),
  ]);

  return { legs, torso, head, hair, face, arm, pompom };
}

function createSignAssets(disposables: Disposable[]): SignAssets {
  const stickGeometry = new THREE.BoxGeometry(0.055, 0.56, 0.055);
  const boardGeometry = new THREE.PlaneGeometry(0.74, 0.58);
  const stickMaterial = new THREE.MeshStandardMaterial({ color: '#c98a4b', roughness: 0.8 });
  disposables.push(stickGeometry, boardGeometry, stickMaterial);
  const boardMaterials = {} as Record<SignDesignId, THREE.MeshBasicMaterial>;
  for (const design of Object.keys(SIGN_COLORS) as SignDesignId[]) {
    const texture = makeSignTexture(design);
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
    });
    boardMaterials[design] = material;
    disposables.push(texture, material);
  }
  return { stickGeometry, boardGeometry, stickMaterial, boardMaterials };
}

function buildSign(design: SignDesignId, assets: SignAssets): THREE.Group {
  // The grip hangs from the right hand and cancels the raised arm angle, so the
  // board stays upright and turns to face the track like the fan holding it.
  const grip = new THREE.Group();
  grip.position.set(0, -0.31, 0);
  grip.rotation.z = -SIGN_ARM_RAISE;
  const face = new THREE.Group();
  face.rotation.y = Math.PI;
  const stick = new THREE.Mesh(assets.stickGeometry, assets.stickMaterial);
  stick.position.y = 0.25;
  const board = new THREE.Mesh(assets.boardGeometry, assets.boardMaterials[design]);
  board.position.y = 0.76;
  face.add(stick, board);
  grip.add(face);
  return grip;
}

function roundedPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function makeSignTexture(design: SignDesignId): THREE.CanvasTexture {
  const width = 256;
  const height = 200;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw 2D canvas textures.');

  roundedPath(ctx, 10, 10, width - 20, height - 20, 30);
  ctx.fillStyle = SIGN_COLORS[design];
  ctx.fill();
  ctx.lineWidth = 16;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#1f232b';
  ctx.stroke();

  roundedPath(ctx, 25, 25, width - 50, height - 50, 19);
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255, 246, 230, 0.72)';
  ctx.stroke();

  ctx.fillStyle = '#fff6e6';
  ctx.strokeStyle = '#1f232b';
  ctx.lineWidth = 11;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const cx = width / 2;
  const cy = height / 2 + 2;
  if (design === 'go' || design === 'aplus') {
    ctx.font = `900 ${design === 'go' ? 112 : 106}px "Arial Black", "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = design === 'go' ? 'GO!' : 'A+';
    ctx.strokeText(text, cx, cy + 4);
    ctx.fillText(text, cx, cy + 4);
  } else if (design === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const radius = i % 2 === 0 ? 66 : 29;
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (design === 'heart') {
    const s = 66;
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.82);
    ctx.bezierCurveTo(cx - s * 1.25, cy + s * 0.05, cx - s * 0.78, cy - s * 0.78, cx, cy - s * 0.22);
    ctx.bezierCurveTo(cx + s * 0.78, cy - s * 0.78, cx + s * 1.25, cy + s * 0.05, cx, cy + s * 0.82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    const points: Array<[number, number]> = [
      [0.12, -0.95],
      [-0.55, 0.1],
      [-0.05, 0.1],
      [-0.22, 0.95],
      [0.55, -0.18],
      [0.06, -0.18],
      [0.36, -0.95],
    ];
    ctx.beginPath();
    points.forEach(([px, py], i) => {
      const x = cx + px * 68;
      const y = cy + py * 68;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

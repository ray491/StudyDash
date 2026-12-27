import * as THREE from 'three';

/**
 * School buildings for the sides of the track. They are drawn in code:
 * a painted facade texture on a box, plus simple roofs, a clock, doors and a flag.
 * Template origin is at ground level, centered on the footprint. The front faces +Z.
 * The returned list holds 16 different buildings (3 kinds, 6 colour sets, varied sizes).
 */

export interface BuildingTemplate {
  object: THREE.Group;
  width: number;
  height: number;
  depth: number;
}

interface Palette {
  wall: string;
  siding: string;
  plinth: string;
  accent: string;
  roof: string;
}

const INK = '#1f232b';
const FRAME = '#fff8ec';
const GLASS = '#79c3d6';
const GLASS_LIGHT = '#c4ebf2';
const GLASS_WARM = '#ffdf8a';
const CREAM = '#fff6e6';
const GOLD = '#ffd23f';
const PX_PER_METER = 46;
const PLINTH_HEIGHT = 0.55;

const CREAM_ORANGE: Palette = {
  wall: '#fdf1dc',
  siding: '#efdcbd',
  plinth: '#e2cba7',
  accent: '#ff7a1f',
  roof: '#ff7a1f',
};
const MINT_TEAL: Palette = {
  wall: '#cfe9c1',
  siding: '#b3dba2',
  plinth: '#8fc07c',
  accent: '#0f9fb2',
  roof: '#17b6c9',
};
const PEACH_CORAL: Palette = {
  wall: '#ffd1b0',
  siding: '#f4b088',
  plinth: '#db9168',
  accent: '#e8553a',
  roof: '#ef6a4c',
};
const SKY_BLUE: Palette = {
  wall: '#c9e2f5',
  siding: '#a8d0ea',
  plinth: '#86b6d5',
  accent: '#ff7a1f',
  roof: '#4a6fb5',
};
const BUTTER_TEAL: Palette = {
  wall: '#ffe8a6',
  siding: '#f2d27c',
  plinth: '#d6b157',
  accent: '#e8553a',
  roof: '#17b6c9',
};
const LILAC_GOLD: Palette = {
  wall: '#e6d9f8',
  siding: '#d0bdee',
  plinth: '#b39cdb',
  accent: '#12a3b5',
  roof: '#ffc21a',
};

interface FacadeOptions {
  width: number;
  height: number;
  floors: number;
  columns: number;
  doorColumn?: number;
  doorWidth?: number;
  tallWindows?: boolean;
  warmSeed?: number;
  palette: Palette;
}

function traceRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawWindow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  warm: boolean,
  tall: boolean,
  palette: Palette,
): void {
  const border = Math.max(4, w * 0.12);
  const fx = x - border;
  const fy = y - border;
  const fw = w + border * 2;
  const fh = h + border * 2;

  // Sill.
  ctx.fillStyle = palette.plinth;
  traceRoundRect(ctx, fx - 4, fy + fh - 3, fw + 8, 9, 4);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Frame.
  ctx.fillStyle = FRAME;
  traceRoundRect(ctx, fx, fy, fw, fh, 6);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Glass with a soft sky reflection and mullions.
  ctx.fillStyle = warm ? GLASS_WARM : GLASS;
  traceRoundRect(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.save();
  traceRoundRect(ctx, x, y, w, h, 3);
  ctx.clip();
  if (!warm) {
    ctx.fillStyle = GLASS_LIGHT;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w * 0.7, y);
    ctx.lineTo(x + w * 0.25, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = FRAME;
  ctx.fillRect(x + w / 2 - 2, y, 4, h);
  ctx.fillRect(x, y + h * (tall ? 0.42 : 0.5) - 2, w, 4);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  traceRoundRect(ctx, x, y, w, h, 3);
  ctx.stroke();
}

function drawDoor(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  groundY: number,
  w: number,
  h: number,
  accent: string,
): void {
  const x = centerX - w / 2;
  const y = groundY - h;

  // Striped awning over the door.
  const awningW = w * 1.3;
  const awningH = Math.max(16, h * 0.2);
  const awningY = y - awningH * 0.75;
  ctx.save();
  traceRoundRect(ctx, centerX - awningW / 2, awningY, awningW, awningH, 4);
  ctx.clip();
  ctx.fillStyle = CREAM;
  ctx.fillRect(centerX - awningW / 2, awningY, awningW, awningH);
  ctx.fillStyle = accent;
  const stripes = 8;
  for (let i = 0; i < stripes; i += 2) {
    ctx.fillRect(centerX - awningW / 2 + (awningW / stripes) * i, awningY, awningW / stripes, awningH);
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  traceRoundRect(ctx, centerX - awningW / 2, awningY, awningW, awningH, 4);
  ctx.stroke();

  // Frame.
  ctx.fillStyle = FRAME;
  traceRoundRect(ctx, x - 6, y - 6, w + 12, h + 6, 6);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Double door in the building's accent colour.
  const leafW = w / 2 - 2;
  ctx.fillStyle = accent;
  traceRoundRect(ctx, x, y, leafW, h, 3);
  ctx.fill();
  traceRoundRect(ctx, centerX + 2, y, leafW, h, 3);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  traceRoundRect(ctx, x, y, leafW, h, 3);
  ctx.stroke();
  traceRoundRect(ctx, centerX + 2, y, leafW, h, 3);
  ctx.stroke();

  // Glass transom and two small panels.
  const transom = Math.min(h * 0.22, 28);
  ctx.fillStyle = GLASS;
  traceRoundRect(ctx, x + 2, y + 2, w - 4, transom, 3);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 246, 230, 0.4)';
  traceRoundRect(ctx, x + leafW * 0.24, y + transom + 14, leafW * 0.52, h * 0.3, 3);
  ctx.fill();
  traceRoundRect(ctx, centerX + 4 + leafW * 0.24, y + transom + 14, leafW * 0.52, h * 0.3, 3);
  ctx.fill();

  // Knobs.
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x + leafW - 9, y + h * 0.62, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(centerX + 11, y + h * 0.62, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function makeFacadeTexture(options: FacadeOptions): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(options.width * PX_PER_METER);
  canvas.height = Math.round(options.height * PX_PER_METER);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw 2D canvas textures.');
  const W = canvas.width;
  const H = canvas.height;
  const px = (meters: number): number => meters * PX_PER_METER;
  const baseline = (metersFromGround: number): number => H - metersFromGround * PX_PER_METER;
  const palette = options.palette;
  const seed = options.warmSeed ?? 0;

  // Wall with soft horizontal siding.
  ctx.fillStyle = palette.wall;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = palette.siding;
  for (let y = px(0.5); y < H; y += px(0.5)) ctx.fillRect(0, y, W, 2);

  // Plinth at the base.
  const plinth = px(PLINTH_HEIGHT);
  ctx.fillStyle = palette.plinth;
  ctx.fillRect(0, H - plinth, W, plinth);
  ctx.fillStyle = INK;
  ctx.fillRect(0, H - plinth - 3, W, 3);

  // Cornice at the top.
  ctx.fillStyle = FRAME;
  ctx.fillRect(0, 0, W, px(0.24));
  ctx.fillStyle = INK;
  ctx.fillRect(0, px(0.24), W, 3);

  const bottom = 0.8;
  const top = 0.45;
  const floorH = (options.height - bottom - top) / options.floors;
  const cellW = options.width / options.columns;

  for (let floor = 0; floor < options.floors; floor++) {
    const centerY = baseline(bottom + (floor + 0.5) * floorH);
    for (let col = 0; col < options.columns; col++) {
      const centerX = px((col + 0.5) * cellW);
      if (floor === 0 && options.doorColumn === col) {
        const doorW = px(options.doorWidth ?? 1.35);
        const doorH = px(Math.min(2.15, floorH * 0.8));
        drawDoor(ctx, centerX, baseline(PLINTH_HEIGHT), doorW, doorH, palette.accent);
        continue;
      }
      const winW = px(cellW * (options.tallWindows ? 0.4 : 0.46));
      const winH = px(floorH * (options.tallWindows ? 0.66 : 0.56));
      const warm = (col * 3 + floor * 5 + seed) % 7 === 2;
      drawWindow(ctx, centerX - winW / 2, centerY - winH / 2, winW, winH, warm, options.tallWindows === true, palette);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function makeClockTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw 2D canvas textures.');
  ctx.clearRect(0, 0, 128, 128);
  ctx.beginPath();
  ctx.arc(64, 64, 57, 0, Math.PI * 2);
  ctx.fillStyle = CREAM;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(64, 64, 45, 0, Math.PI * 2);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(angle) * 35, 64 + Math.sin(angle) * 35);
    ctx.lineTo(64 + Math.cos(angle) * 42, 64 + Math.sin(angle) * 42);
    ctx.lineWidth = i % 3 === 0 ? 5 : 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  const hand = (angle: number, length: number, width: number): void => {
    ctx.beginPath();
    ctx.moveTo(64, 64);
    ctx.lineTo(64 + Math.cos(angle) * length, 64 + Math.sin(angle) * length);
    ctx.strokeStyle = INK;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.stroke();
  };
  hand(-Math.PI / 2 + (10 / 12) * Math.PI * 2, 25, 6);
  hand(-Math.PI / 2 + (10 / 60) * Math.PI * 2, 37, 4);
  ctx.beginPath();
  ctx.arc(64, 64, 6, 0, Math.PI * 2);
  ctx.fillStyle = CREAM_ORANGE.accent;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Round attic window for the gables of schoolhouses that have no clock. */
function makeAtticWindowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw 2D canvas textures.');
  ctx.clearRect(0, 0, 128, 128);
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fillStyle = FRAME;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.arc(64, 64, 44, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = GLASS;
  ctx.fillRect(20, 20, 88, 88);
  ctx.fillStyle = GLASS_LIGHT;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(20, 20);
  ctx.lineTo(92, 20);
  ctx.lineTo(44, 108);
  ctx.lineTo(20, 108);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = FRAME;
  ctx.fillRect(60, 20, 8, 88);
  ctx.fillRect(20, 60, 88, 8);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(64, 64, 44, 0, Math.PI * 2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

type Disposables = Array<{ dispose: () => void }>;

function makeBody(
  disposables: Disposables,
  width: number,
  height: number,
  depth: number,
  front: FacadeOptions,
  side: FacadeOptions,
): THREE.Mesh {
  const frontTexture = makeFacadeTexture(front);
  const sideTexture = makeFacadeTexture(side);
  const frontMaterial = new THREE.MeshStandardMaterial({ map: frontTexture, roughness: 0.92 });
  const sideMaterial = new THREE.MeshStandardMaterial({ map: sideTexture, roughness: 0.92 });
  const plainMaterial = new THREE.MeshStandardMaterial({ color: front.palette.siding, roughness: 0.95 });
  const geometry = new THREE.BoxGeometry(width, height, depth);
  disposables.push(frontTexture, sideTexture, frontMaterial, sideMaterial, plainMaterial, geometry);
  const mesh = new THREE.Mesh(geometry, [
    sideMaterial,
    sideMaterial,
    plainMaterial,
    plainMaterial,
    frontMaterial,
    plainMaterial,
  ]);
  mesh.position.y = height / 2;
  return mesh;
}

function addShadow(
  group: THREE.Group,
  width: number,
  depth: number,
  shadowMaterial: THREE.Material,
  shadowGeometry: THREE.PlaneGeometry,
): void {
  const shadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.03, 0);
  shadow.scale.set(width * 1.5, depth * 2.2, 1);
  group.add(shadow);
}

function addStep(group: THREE.Group, disposables: Disposables, width: number, frontZ: number, color: string): void {
  const geometry = new THREE.BoxGeometry(width, PLINTH_HEIGHT, 0.8);
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  disposables.push(geometry, material);
  const step = new THREE.Mesh(geometry, material);
  step.position.set(0, PLINTH_HEIGHT / 2, frontZ + 0.4);
  group.add(step);
}

interface SchoolhouseSpec {
  width: number;
  depth: number;
  bodyH: number;
  roofH: number;
  floors: number;
  columns: number;
  palette: Palette;
  clock: boolean;
  warmSeed?: number;
}

function makeSchoolhouse(
  disposables: Disposables,
  shadowMaterial: THREE.Material,
  shadowGeometry: THREE.PlaneGeometry,
  clockMaterial: THREE.Material,
  clockGeometry: THREE.PlaneGeometry,
  atticMaterial: THREE.Material,
  atticGeometry: THREE.PlaneGeometry,
  spec: SchoolhouseSpec,
): BuildingTemplate {
  const group = new THREE.Group();
  const { width, depth, bodyH, roofH, palette } = spec;
  group.add(
    makeBody(
      disposables,
      width,
      bodyH,
      depth,
      {
        width,
        height: bodyH,
        floors: spec.floors,
        columns: spec.columns,
        doorColumn: Math.floor((spec.columns - 1) / 2),
        palette,
        warmSeed: spec.warmSeed,
      },
      {
        width: depth,
        height: bodyH,
        floors: spec.floors,
        columns: spec.floors === 1 ? 3 : 2,
        palette,
        warmSeed: (spec.warmSeed ?? 0) + 3,
      },
    ),
  );

  // Gable roof in the palette's roof colour.
  const roofW = width + 0.9;
  const roofD = depth + 0.9;
  const shape = new THREE.Shape();
  shape.moveTo(-roofW / 2, 0);
  shape.lineTo(roofW / 2, 0);
  shape.lineTo(0, roofH);
  shape.closePath();
  const roofGeometry = new THREE.ExtrudeGeometry(shape, { depth: roofD, bevelEnabled: false });
  roofGeometry.translate(0, 0, -roofD / 2);
  const roofMaterial = new THREE.MeshStandardMaterial({ color: palette.roof, roughness: 0.8 });
  disposables.push(roofGeometry, roofMaterial);
  const roof = new THREE.Mesh(roofGeometry, roofMaterial);
  roof.position.y = bodyH;
  group.add(roof);

  // Cream trim under the roof.
  const trimGeometry = new THREE.BoxGeometry(width + 0.3, 0.22, depth + 0.3);
  const trimMaterial = new THREE.MeshStandardMaterial({ color: CREAM, roughness: 0.8 });
  disposables.push(trimGeometry, trimMaterial);
  const trim = new THREE.Mesh(trimGeometry, trimMaterial);
  trim.position.y = bodyH + 0.02;
  group.add(trim);

  // A clock or a round attic window in the gable.
  const gableFace = roofD / 2 + 0.04;
  if (spec.clock) {
    const clock = new THREE.Mesh(clockGeometry, clockMaterial);
    clock.position.set(0, bodyH + roofH * 0.36, gableFace);
    group.add(clock);
  } else {
    const attic = new THREE.Mesh(atticGeometry, atticMaterial);
    attic.position.set(0, bodyH + roofH * 0.36, gableFace);
    group.add(attic);
  }

  addStep(group, disposables, 2.2, depth / 2, palette.plinth);
  addShadow(group, width, depth, shadowMaterial, shadowGeometry);
  return { object: group, width: roofW, height: bodyH + roofH, depth: roofD };
}

interface ClassroomSpec {
  width: number;
  depth: number;
  bodyH: number;
  floors: number;
  columns: number;
  palette: Palette;
  /** Flat roof with a flagpole instead of a clock turret. */
  flagpole: boolean;
  warmSeed?: number;
}

function makeClassroomBlock(
  disposables: Disposables,
  shadowMaterial: THREE.Material,
  shadowGeometry: THREE.PlaneGeometry,
  clockMaterial: THREE.Material,
  clockGeometry: THREE.PlaneGeometry,
  spec: ClassroomSpec,
): BuildingTemplate {
  const group = new THREE.Group();
  const { width, depth, bodyH, palette } = spec;
  group.add(
    makeBody(
      disposables,
      width,
      bodyH,
      depth,
      {
        width,
        height: bodyH,
        floors: spec.floors,
        columns: spec.columns,
        doorColumn: Math.floor((spec.columns - 1) / 2),
        palette,
        warmSeed: spec.warmSeed,
      },
      { width: depth, height: bodyH, floors: spec.floors, columns: 2, palette, warmSeed: (spec.warmSeed ?? 0) + 3 },
    ),
  );

  // Flat roof cap in the palette's roof colour.
  const capGeometry = new THREE.BoxGeometry(width + 0.7, 0.45, depth + 0.7);
  const capMaterial = new THREE.MeshStandardMaterial({ color: palette.roof, roughness: 0.75 });
  disposables.push(capGeometry, capMaterial);
  const cap = new THREE.Mesh(capGeometry, capMaterial);
  cap.position.y = bodyH + 0.22;
  group.add(cap);
  const capTop = bodyH + 0.45;

  if (spec.flagpole) {
    // Small flagpole with a pennant in the accent colour.
    const poleH = 2.6;
    const poleGeometry = new THREE.CylinderGeometry(0.055, 0.055, poleH, 8);
    const poleMaterial = new THREE.MeshStandardMaterial({ color: FRAME, roughness: 0.6 });
    const finialGeometry = new THREE.SphereGeometry(0.11, 10, 8);
    const finialMaterial = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.5 });
    const flagShape = new THREE.Shape();
    flagShape.moveTo(0, 0);
    flagShape.quadraticCurveTo(0.7, 0.05, 1.4, 0.34);
    flagShape.quadraticCurveTo(0.7, 0.44, 0, 0.62);
    flagShape.closePath();
    const flagGeometry = new THREE.ShapeGeometry(flagShape, 8);
    const flagMaterial = new THREE.MeshStandardMaterial({
      color: palette.accent,
      roughness: 0.8,
      side: THREE.DoubleSide,
    });
    disposables.push(poleGeometry, poleMaterial, finialGeometry, finialMaterial, flagGeometry, flagMaterial);
    const flagZ = depth / 2 - 0.9;
    const pole = new THREE.Mesh(poleGeometry, poleMaterial);
    pole.position.set(0, capTop + poleH / 2, flagZ);
    group.add(pole);
    const finial = new THREE.Mesh(finialGeometry, finialMaterial);
    finial.position.set(0, capTop + poleH + 0.08, flagZ);
    group.add(finial);
    const flag = new THREE.Mesh(flagGeometry, flagMaterial);
    flag.position.set(0.07, capTop + poleH - 0.7, flagZ);
    group.add(flag);
    addStep(group, disposables, 2.2, depth / 2, palette.plinth);
    addShadow(group, width, depth, shadowMaterial, shadowGeometry);
    return { object: group, width: width + 0.7, height: capTop + poleH + 0.2, depth: depth + 0.7 };
  }

  // Clock turret with a pyramid roof in the palette's roof colour.
  const turretH = 2.8;
  const turretGeometry = new THREE.BoxGeometry(3.2, turretH, 3.2);
  const turretMaterial = new THREE.MeshStandardMaterial({ color: palette.wall, roughness: 0.92 });
  disposables.push(turretGeometry, turretMaterial);
  const turret = new THREE.Mesh(turretGeometry, turretMaterial);
  turret.position.y = capTop + turretH / 2;
  group.add(turret);

  const clock = new THREE.Mesh(clockGeometry, clockMaterial);
  clock.position.set(0, capTop + 1.45, 1.6 + 0.04);
  group.add(clock);

  const spireGeometry = new THREE.ConeGeometry(2.6, 1.9, 4);
  const spireMaterial = new THREE.MeshStandardMaterial({ color: palette.roof, roughness: 0.75 });
  disposables.push(spireGeometry, spireMaterial);
  const spire = new THREE.Mesh(spireGeometry, spireMaterial);
  spire.rotation.y = Math.PI / 4;
  spire.position.y = capTop + turretH + 0.95;
  group.add(spire);

  addStep(group, disposables, 2.2, depth / 2, palette.plinth);
  addShadow(group, width, depth, shadowMaterial, shadowGeometry);
  return { object: group, width: width + 0.7, height: capTop + turretH + 1.9, depth: depth + 0.7 };
}

interface GymSpec {
  width: number;
  depth: number;
  bodyH: number;
  columns: number;
  doorWidth: number;
  palette: Palette;
  warmSeed?: number;
}

function makeGymHall(
  disposables: Disposables,
  shadowMaterial: THREE.Material,
  shadowGeometry: THREE.PlaneGeometry,
  spec: GymSpec,
): BuildingTemplate {
  const group = new THREE.Group();
  const { width, depth, bodyH, palette } = spec;
  group.add(
    makeBody(
      disposables,
      width,
      bodyH,
      depth,
      {
        width,
        height: bodyH,
        floors: 1,
        columns: spec.columns,
        doorColumn: Math.floor((spec.columns - 1) / 2),
        doorWidth: spec.doorWidth,
        tallWindows: true,
        palette,
        warmSeed: spec.warmSeed,
      },
      {
        width: depth,
        height: bodyH,
        floors: 1,
        columns: 2,
        tallWindows: true,
        palette,
        warmSeed: (spec.warmSeed ?? 0) + 3,
      },
    ),
  );

  // Barrel roof in the palette's roof colour.
  const vaultRadius = depth / 2 + 0.35;
  const vaultLength = width + 0.9;
  const vaultGeometry = new THREE.CylinderGeometry(vaultRadius, vaultRadius, vaultLength, 22, 1, false, 0, Math.PI);
  vaultGeometry.rotateZ(Math.PI / 2);
  const vaultMaterial = new THREE.MeshStandardMaterial({ color: palette.roof, roughness: 0.75 });
  disposables.push(vaultGeometry, vaultMaterial);
  const vault = new THREE.Mesh(vaultGeometry, vaultMaterial);
  vault.position.y = bodyH;
  group.add(vault);

  const trimGeometry = new THREE.BoxGeometry(width + 0.3, 0.24, depth + 0.3);
  const trimMaterial = new THREE.MeshStandardMaterial({ color: CREAM, roughness: 0.8 });
  disposables.push(trimGeometry, trimMaterial);
  const trim = new THREE.Mesh(trimGeometry, trimMaterial);
  trim.position.y = bodyH + 0.02;
  group.add(trim);

  addStep(group, disposables, spec.doorWidth + 0.8, depth / 2, palette.plinth);
  addShadow(group, width, depth, shadowMaterial, shadowGeometry);
  return { object: group, width: vaultLength, height: bodyH + vaultRadius, depth: depth + 0.7 };
}

export function createBuildingTemplates(
  disposables: Disposables,
  shadowMaterial: THREE.Material,
): BuildingTemplate[] {
  const clockTexture = makeClockTexture();
  const clockMaterial = new THREE.MeshBasicMaterial({ map: clockTexture, transparent: true });
  const clockGeometry = new THREE.PlaneGeometry(1.5, 1.5);
  const atticTexture = makeAtticWindowTexture();
  const atticMaterial = new THREE.MeshBasicMaterial({ map: atticTexture, transparent: true });
  const atticGeometry = new THREE.PlaneGeometry(1.15, 1.15);
  const shadowGeometry = new THREE.PlaneGeometry(1, 1);
  disposables.push(
    clockTexture,
    clockMaterial,
    clockGeometry,
    atticTexture,
    atticMaterial,
    atticGeometry,
    shadowGeometry,
  );

  const school = (spec: SchoolhouseSpec): BuildingTemplate =>
    makeSchoolhouse(
      disposables,
      shadowMaterial,
      shadowGeometry,
      clockMaterial,
      clockGeometry,
      atticMaterial,
      atticGeometry,
      spec,
    );
  const classroom = (spec: ClassroomSpec): BuildingTemplate =>
    makeClassroomBlock(disposables, shadowMaterial, shadowGeometry, clockMaterial, clockGeometry, spec);
  const gym = (spec: GymSpec): BuildingTemplate =>
    makeGymHall(disposables, shadowMaterial, shadowGeometry, spec);

  // The placement code in RunnerGame.ts refers to these by index (0..15).
  return [
    // 0: Two-floor schoolhouse, cream walls, orange roof, clock in the gable.
    school({
      width: 11.0,
      depth: 7.5,
      bodyH: 6.1,
      roofH: 2.5,
      floors: 2,
      columns: 5,
      palette: CREAM_ORANGE,
      clock: true,
      warmSeed: 0,
    }),
    // 1: Two-floor schoolhouse, mint walls, teal roof, round attic window.
    school({
      width: 10.2,
      depth: 7.2,
      bodyH: 6.5,
      roofH: 2.7,
      floors: 2,
      columns: 5,
      palette: MINT_TEAL,
      clock: false,
      warmSeed: 2,
    }),
    // 2: Low, wide one-floor schoolhouse, peach walls, coral roof, attic window.
    school({
      width: 12.2,
      depth: 7.4,
      bodyH: 4.5,
      roofH: 2.5,
      floors: 1,
      columns: 5,
      palette: PEACH_CORAL,
      clock: false,
      warmSeed: 4,
    }),
    // 3: Wide two-floor schoolhouse, butter walls, teal roof, clock.
    school({
      width: 12.4,
      depth: 7.8,
      bodyH: 6.0,
      roofH: 2.9,
      floors: 2,
      columns: 6,
      palette: BUTTER_TEAL,
      clock: true,
      warmSeed: 1,
    }),
    // 4: Small one-floor schoolhouse, sky-blue walls, blue roof, clock.
    school({
      width: 10.6,
      depth: 7.0,
      bodyH: 4.4,
      roofH: 2.4,
      floors: 1,
      columns: 5,
      palette: SKY_BLUE,
      clock: true,
      warmSeed: 3,
    }),
    // 5: Taller two-floor schoolhouse, lilac walls, gold roof, clock.
    school({
      width: 10.4,
      depth: 7.4,
      bodyH: 6.8,
      roofH: 2.6,
      floors: 2,
      columns: 5,
      palette: LILAC_GOLD,
      clock: true,
      warmSeed: 5,
    }),
    // 6: Three-floor classroom block, sky-blue walls, blue cap, clock turret.
    classroom({
      width: 9.6,
      depth: 7.6,
      bodyH: 9.8,
      floors: 3,
      columns: 3,
      palette: SKY_BLUE,
      flagpole: false,
      warmSeed: 0,
    }),
    // 7: Two-floor classroom block, butter walls, teal cap, flagpole.
    classroom({
      width: 10.6,
      depth: 7.4,
      bodyH: 6.7,
      floors: 2,
      columns: 4,
      palette: BUTTER_TEAL,
      flagpole: true,
      warmSeed: 2,
    }),
    // 8: Wide three-floor classroom block, mint walls, teal cap, flagpole.
    classroom({
      width: 10.2,
      depth: 7.8,
      bodyH: 9.2,
      floors: 3,
      columns: 4,
      palette: MINT_TEAL,
      flagpole: true,
      warmSeed: 4,
    }),
    // 9: Tall, narrow three-floor classroom block, peach walls, coral cap, clock turret.
    classroom({
      width: 9.2,
      depth: 7.4,
      bodyH: 10.3,
      floors: 3,
      columns: 3,
      palette: PEACH_CORAL,
      flagpole: false,
      warmSeed: 6,
    }),
    // 10: Two-floor classroom block, cream walls, orange cap, flagpole.
    classroom({
      width: 9.4,
      depth: 7.2,
      bodyH: 6.4,
      floors: 2,
      columns: 3,
      palette: CREAM_ORANGE,
      flagpole: true,
      warmSeed: 1,
    }),
    // 11: Three-floor classroom block, lilac walls, gold cap, clock turret.
    classroom({
      width: 10.0,
      depth: 7.6,
      bodyH: 9.4,
      floors: 3,
      columns: 3,
      palette: LILAC_GOLD,
      flagpole: false,
      warmSeed: 3,
    }),
    // 12: Gym hall, mint walls, teal barrel roof.
    gym({ width: 13.0, depth: 9.0, bodyH: 6.2, columns: 5, doorWidth: 2.7, palette: MINT_TEAL, warmSeed: 0 }),
    // 13: Smaller gym hall, peach walls, coral barrel roof.
    gym({ width: 12.2, depth: 8.4, bodyH: 5.6, columns: 5, doorWidth: 2.5, palette: PEACH_CORAL, warmSeed: 2 }),
    // 14: Large gym hall, sky-blue walls, blue barrel roof.
    gym({ width: 14.2, depth: 9.5, bodyH: 6.7, columns: 6, doorWidth: 2.8, palette: SKY_BLUE, warmSeed: 4 }),
    // 15: Gym hall, lilac walls, gold barrel roof.
    gym({ width: 12.6, depth: 8.6, bodyH: 5.9, columns: 5, doorWidth: 2.6, palette: LILAC_GOLD, warmSeed: 1 }),
  ];
}

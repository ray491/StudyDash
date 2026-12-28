import * as THREE from 'three';

export type PowerupKind = 'shield' | 'magnet' | 'double';

export const POWERUP_KINDS: readonly PowerupKind[] = ['shield', 'magnet', 'double'];

export const POWERUP_DURATION: Record<PowerupKind, number> = {
  shield: 6,
  magnet: 8,
  double: 10,
};

export const POWERUP_BADGE_SIZE = 0.94;
export const POWERUP_GLOW_SIZE = 2.15;

const POWERUP_COLOR: Record<PowerupKind, string> = {
  shield: '#2b7fff',
  magnet: '#e8377f',
  double: '#7c4dff',
};

const POWERUP_GLOW: Record<PowerupKind, string> = {
  shield: '#59c2ff',
  magnet: '#ff6aa8',
  double: '#b08cff',
};

export const POWERUP_BURST: Record<PowerupKind, string[]> = {
  shield: ['#59c2ff', '#bde9ff', '#ffffff', '#2b7fff'],
  magnet: ['#ff6aa8', '#ffd0e4', '#ffffff', '#e8377f'],
  double: ['#b08cff', '#e6dbff', '#ffffff', '#7c4dff'],
};

export const POWERUP_PITCH: Record<PowerupKind, number> = {
  shield: 0.9,
  magnet: 1.0,
  double: 1.1,
};

export interface PowerupVisual {
  group: THREE.Group;
  ring: THREE.Mesh;
  badge: THREE.Sprite;
  glow: THREE.Sprite;
}

/** One floating token: a bright sticker badge inside a glowing, spinning ring. */
export function buildPowerupTemplate(
  kind: PowerupKind,
  glowTexture: THREE.Texture,
  disposables: Array<{ dispose: () => void }>,
): PowerupVisual {
  const group = new THREE.Group();
  const color = POWERUP_COLOR[kind];

  const glowMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: POWERUP_GLOW[kind],
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glow = new THREE.Sprite(glowMat);
  glow.name = 'glow';
  glow.scale.set(POWERUP_GLOW_SIZE, POWERUP_GLOW_SIZE, 1);

  const ringGeo = new THREE.TorusGeometry(0.56, 0.055, 10, 30);
  const ringMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.85,
    roughness: 0.3,
    metalness: 0.25,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.name = 'ring';
  ring.rotation.x = 0.9;

  const badgeTexture = makePowerupBadgeTexture(kind);
  const badgeMat = new THREE.SpriteMaterial({ map: badgeTexture, transparent: true, depthWrite: false });
  const badge = new THREE.Sprite(badgeMat);
  badge.name = 'badge';
  badge.scale.set(POWERUP_BADGE_SIZE, POWERUP_BADGE_SIZE, 1);

  group.add(glow, ring, badge);
  disposables.push(glowMat, ringGeo, ringMat, badgeTexture, badgeMat);
  return { group, ring, badge, glow };
}

function makePowerupBadgeTexture(kind: PowerupKind): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw 2D canvas textures.');

  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  // Colored disc with a soft sheen.
  ctx.beginPath();
  ctx.arc(cx, cy, 104, 0, Math.PI * 2);
  ctx.fillStyle = POWERUP_COLOR[kind];
  ctx.fill();
  ctx.save();
  ctx.clip();
  const grad = ctx.createLinearGradient(0, 18, 0, 238);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.06)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  // Cream highlight ring, then the thick ink sticker outline.
  ctx.beginPath();
  ctx.arc(cx, cy, 94, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255, 246, 230, 0.6)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#1f232b';
  ctx.stroke();

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.fillStyle = '#fff6e6';
  ctx.strokeStyle = '#1f232b';
  ctx.lineWidth = 9;

  if (kind === 'shield') {
    ctx.beginPath();
    ctx.moveTo(cx, 58);
    ctx.lineTo(cx + 50, 76);
    ctx.lineTo(cx + 50, 122);
    ctx.quadraticCurveTo(cx + 50, 164, cx, 192);
    ctx.quadraticCurveTo(cx - 50, 164, cx - 50, 122);
    ctx.lineTo(cx - 50, 76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 22, 124);
    ctx.lineTo(cx - 4, 142);
    ctx.lineTo(cx + 28, 104);
    ctx.lineWidth = 14;
    ctx.strokeStyle = POWERUP_COLOR.shield;
    ctx.stroke();
  } else if (kind === 'magnet') {
    ctx.beginPath();
    ctx.moveTo(cx - 52, 182);
    ctx.lineTo(cx - 52, 118);
    ctx.arc(cx, 118, 52, Math.PI, Math.PI * 2, false);
    ctx.lineTo(cx + 52, 182);
    ctx.lineTo(cx + 26, 182);
    ctx.lineTo(cx + 26, 118);
    ctx.arc(cx, 118, 26, Math.PI * 2, Math.PI, true);
    ctx.lineTo(cx - 26, 182);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 52, 154);
    ctx.lineTo(cx - 26, 154);
    ctx.moveTo(cx + 26, 154);
    ctx.lineTo(cx + 52, 154);
    ctx.lineWidth = 8;
    ctx.stroke();
  } else {
    ctx.font = '900 122px "Arial Black", "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 14;
    ctx.strokeText('×2', cx, cy + 8);
    ctx.fillText('×2', cx, cy + 8);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

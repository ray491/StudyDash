import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';

/**
 * CC0 runner avatars from https://mint.gg/free-vrm-3d-models (100Avatars by Polygonal Mind).
 * The GLB files live in public/models/avatars and hold the idle, walk, run, wave, jump and
 * dance motions. The transparent PNG files are the shop portraits.
 */

const BASE = '/models/avatars';
const AVATAR_HEIGHT = 1.62;

export const AVATAR_CLIPS = ['Idle', 'Run', 'Jump', 'Walk', 'Wave', 'Dance'] as const;
export type AvatarClip = (typeof AVATAR_CLIPS)[number];

export function avatarPortraitUrl(slug: string): string {
  return `${BASE}/${slug}.png`;
}

const cache = new Map<string, Promise<GLTF | null>>();

function loadGltf(slug: string): Promise<GLTF | null> {
  let pending = cache.get(slug);
  if (!pending) {
    pending = new GLTFLoader()
      .loadAsync(`${BASE}/${slug}.glb`)
      .catch((error: unknown) => {
        console.warn(`[avatars] Could not load the ${slug} avatar. The built-in runner is used.`, error);
        return null;
      });
    cache.set(slug, pending);
  }
  return pending;
}

/** A rigged avatar that plays its own motion clips. It faces -Z, like the built-in runner. */
export class AvatarModel {
  /** Add this to the runner's avatar group. Feet sit at y = 0 and the height matches the built-in runner. */
  readonly holder = new THREE.Group();
  private readonly tiltGroup = new THREE.Group();
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<AvatarClip, THREE.AnimationAction>();
  private currentAction: THREE.AnimationAction | null = null;
  private tiltAngle = 0;

  constructor(gltf: GLTF) {
    const root = cloneSkeleton(gltf.scene);

    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = size.y > 0.01 ? AVATAR_HEIGHT / size.y : 1;
    root.position.x -= center.x;
    root.position.z -= center.z;
    root.position.y -= box.min.y;

    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.frustumCulled = false;
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) {
        if (!(material instanceof THREE.MeshStandardMaterial)) continue;
        for (const texture of [
          material.map,
          material.normalMap,
          material.roughnessMap,
          material.metalnessMap,
          material.emissiveMap,
        ]) {
          if (texture) texture.anisotropy = 8;
        }
      }
    });

    const inner = new THREE.Group();
    inner.scale.setScalar(scale);
    inner.add(root);
    this.tiltGroup.add(inner);
    this.holder.add(this.tiltGroup);
    // The source models face +Z. Turn them to face down the track (-Z).
    this.holder.rotation.y = Math.PI;

    this.mixer = new THREE.AnimationMixer(root);
    for (const name of AVATAR_CLIPS) {
      const clip = gltf.animations.find((item) => item.name.toLowerCase() === name.toLowerCase());
      if (!clip) continue;
      const action = this.mixer.clipAction(clip);
      if (name === 'Jump') {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      this.actions.set(name, action);
    }
    this.play('Run');
  }

  play(name: AvatarClip): void {
    const next = this.actions.get(name) ?? this.actions.get('Run') ?? this.actions.get('Idle');
    if (!next) return;
    if (next === this.currentAction) return;
    this.currentAction?.fadeOut(0.15);
    next.reset().fadeIn(0.15).play();
    this.currentAction = next;
  }

  /** Advance the motion clip and match the runner's pose: jump in the air, lean back to slide. */
  update(dt: number, grounded: boolean, sliding: boolean, speedNorm: number): void {
    this.play(grounded ? 'Run' : 'Jump');
    const run = this.actions.get('Run');
    if (run) run.setEffectiveTimeScale(sliding ? 1.45 : 0.8 + speedNorm * 0.5);
    const targetTilt = sliding ? 1.05 : 0;
    this.tiltAngle = THREE.MathUtils.damp(this.tiltAngle, targetTilt, 14, dt);
    this.tiltGroup.rotation.x = this.tiltAngle;
    this.mixer.update(dt);
  }

  dispose(): void {
    this.mixer.stopAllAction();
  }
}

export async function createAvatarModel(slug: string): Promise<AvatarModel | null> {
  const gltf = await loadGltf(slug);
  if (!gltf) return null;
  try {
    return new AvatarModel(gltf);
  } catch (error) {
    console.warn(`[avatars] Could not set up the ${slug} avatar. The built-in runner is used.`, error);
    return null;
  }
}

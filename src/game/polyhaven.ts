import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

/**
 * 3D assets:
 * - Poly Haven (https://polyhaven.com), all CC0. Files live in public/polyhaven.
 * - Grab3D (https://grab3d.com), all CC0. Files live in public/models/cc0.
 * See the CREDITS.md file beside each asset folder.
 */

const BASE = '/polyhaven';
const CC0 = '/models/cc0';

const TARGET = {
  busHeight: 2.2,
  truckHeight: 2.1,
  barrierHeight: 1.08,
  signHeight: 0.95,
  benchHeight: 0.92,
} as const;

export interface ModelTemplate {
  /** A group centered on its bounding box, sized in meters. */
  object: THREE.Group;
  width: number;
  height: number;
  depth: number;
}

export interface GroundMaps {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  armMap: THREE.Texture;
}

export interface WorldAssets {
  /** Striped road barricade: jump over. */
  barrier: ModelTemplate | null;
  /** Full-size city bus: long lane blocker. */
  bus: ModelTemplate | null;
  /** Delivery truck: short lane blocker. */
  truck: ModelTemplate | null;
  /** Wet floor sign for the sides of the track. */
  side: ModelTemplate | null;
  /** Painted wooden bench for the grass beside the track. */
  bench: ModelTemplate | null;
  /** Rubber gym floor maps. */
  ground: GroundMaps | null;
  /** Partly cloudy sky for the background and lighting. */
  sky: THREE.Texture | null;
}

let cached: Promise<WorldAssets> | null = null;

export function getWorldAssets(): Promise<WorldAssets> {
  if (!cached) cached = loadWorldAssets();
  return cached;
}

async function loadWorldAssets(): Promise<WorldAssets> {
  const loader = new GLTFLoader();
  const [bus, truck, barrier, sign, bench, ground, sky] = await Promise.all([
    loadModel(loader, `${CC0}/city-bus.glb`, 'city bus', TARGET.busHeight),
    loadModel(loader, `${CC0}/delivery-truck.glb`, 'delivery truck', TARGET.truckHeight),
    loadModel(loader, `${CC0}/road-barrier.glb`, 'road barrier', TARGET.barrierHeight),
    loadModel(loader, `${BASE}/models/WetFloorSign_01/WetFloorSign_01_1k.gltf`, 'wet floor sign', TARGET.signHeight),
    loadModel(loader, `${BASE}/models/painted_wooden_bench/painted_wooden_bench_1k.gltf`, 'bench', TARGET.benchHeight),
    loadGroundMaps(),
    loadSky(),
  ]);

  return { bus, truck, barrier, side: sign, bench, ground, sky };
}

async function loadModel(
  loader: GLTFLoader,
  url: string,
  label: string,
  targetHeight: number,
): Promise<ModelTemplate | null> {
  try {
    const gltf = await loader.loadAsync(url);
    tuneModel(gltf.scene);
    return toTemplate(gltf.scene, targetHeight);
  } catch (error) {
    console.warn(`[assets] Could not load ${label}. The game uses a simple shape for it.`, error);
    return null;
  }
}

async function loadGroundMaps(): Promise<GroundMaps | null> {
  const dir = `${BASE}/textures/rubber_tiles`;
  const loader = new THREE.TextureLoader();
  try {
    const [map, normalMap, armMap] = await Promise.all([
      loader.loadAsync(`${dir}/rubber_tiles_diff_1k.jpg`),
      loader.loadAsync(`${dir}/rubber_tiles_nor_gl_1k.jpg`),
      loader.loadAsync(`${dir}/rubber_tiles_arm_1k.jpg`),
    ]);
    map.colorSpace = THREE.SRGBColorSpace;
    for (const texture of [map, normalMap, armMap]) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 8;
    }
    return { map, normalMap, armMap };
  } catch (error) {
    console.warn('[assets] Could not load the floor texture. The game uses a painted floor.', error);
    return null;
  }
}

async function loadSky(): Promise<THREE.Texture | null> {
  try {
    const texture = await new HDRLoader().loadAsync(
      `${BASE}/sky/kloofendal_48d_partly_cloudy_puresky_1k.hdr`,
    );
    texture.mapping = THREE.EquirectangularReflectionMapping;
    return texture;
  } catch (error) {
    console.warn('[assets] Could not load the sky. The game uses a plain color.', error);
    return null;
  }
}

/** Center the model on its bounding box and scale it to the target height. */
function toTemplate(root: THREE.Object3D, targetHeight: number): ModelTemplate | null {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  if (!(size.y > 0) || !Number.isFinite(size.x) || !Number.isFinite(size.z)) return null;

  const center = box.getCenter(new THREE.Vector3());
  root.position.sub(center);

  const scale = targetHeight / size.y;
  const holder = new THREE.Group();
  holder.scale.setScalar(scale);
  holder.add(root);
  return {
    object: holder,
    width: size.x * scale,
    height: targetHeight,
    depth: size.z * scale,
  };
}

function tuneModel(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      if (!(material instanceof THREE.MeshStandardMaterial)) continue;
      const textures = [
        material.map,
        material.normalMap,
        material.roughnessMap,
        material.metalnessMap,
        material.aoMap,
      ];
      for (const texture of textures) {
        if (texture) texture.anisotropy = 8;
      }
    }
  });
}

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export interface ForestSpawnPoint {
  x: number;
  z: number;
  yaw: number;
}

// Open clearing south-east of the campfire (0, 0, 5), looking across the fire toward GreatTree (0, 0, -7)
export const DANGER_FOREST_SPAWNS: ForestSpawnPoint[] = [
  { x: 4.4, z: 10.6, yaw: 0.48 },
  { x: 6.2, z: 9.6, yaw: 0.56 },
  { x: 2.8, z: 11.4, yaw: 0.36 },
  { x: 7.4, z: 11.2, yaw: 0.54 },
];

export interface LoadedDangerForest {
  group: THREE.Group;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  campfireLight: THREE.PointLight;
  sampleFloorHeight: (x: number, z: number) => number;
  isBlocked: (x: number, z: number, radius: number) => boolean;
  resolveMove: (
    nx: number,
    nz: number,
    ox: number,
    oz: number,
    radius: number,
  ) => { x: number; z: number };
  update: (totalTime: number) => void;
  dispose: () => void;
}

const GROUND_MESH_PREFIXES = ['terrain', 'bridges', 'lakedock'];
const NON_SOLID_PREFIXES = ['terrain', 'water', 'bridges', 'undergrowth', 'lakedock', 'spawn_'];
const DOUBLE_SIDED_MATS = new Set(['rockwall.001', 'bgtree', 'tree']);
const EMISSIVE_MAT_SPECS: Record<string, { color: number; intensity: number }> = {
  flame_orange: { color: 0xff6b1a, intensity: 1.9 },
  flame_yellow: { color: 0xffd24c, intensity: 2.2 },
  lamp_glow: { color: 0xffe49c, intensity: 1.65 },
  tv_screen: { color: 0x67e8f9, intensity: 0.9 },
  glitch: { color: 0xa855f7, intensity: 1.1 },
  mushroom_cyan: { color: 0x22d3ee, intensity: 0.75 },
};

const GRID_HALF_EXTENT = 152;
const GRID_CELL_SIZE = 0.5;
const GRID_DIM = Math.ceil((GRID_HALF_EXTENT * 2) / GRID_CELL_SIZE);
const PLAY_BOUND = 144;

function isNameMatchingPrefix(obj: THREE.Object3D, prefixes: string[]): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    const nm = (cur.name || '').toLowerCase();
    for (let i = 0; i < prefixes.length; i++) {
      if (nm === prefixes[i] || nm.startsWith(prefixes[i])) {
        return true;
      }
    }
    cur = cur.parent;
  }
  return false;
}

function rasterizeWallSegment(
  grid: Uint8Array,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): void {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(len / (GRID_CELL_SIZE * 0.6)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = ax + dx * t;
    const z = az + dz * t;
    const gx = Math.floor((x + GRID_HALF_EXTENT) / GRID_CELL_SIZE);
    const gz = Math.floor((z + GRID_HALF_EXTENT) / GRID_CELL_SIZE);
    if (gx >= 0 && gx < GRID_DIM && gz >= 0 && gz < GRID_DIM) {
      grid[gz * GRID_DIM + gx] = 1;
    }
  }
}

export async function loadDangerForestMap(): Promise<LoadedDangerForest> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);

  const gltf = await loader.loadAsync('/models/danger_forest.glb');
  const root = gltf.scene;
  root.name = 'DangerForestMapRoot';

  const group = new THREE.Group();
  group.name = 'DangerForestWorldGroup';
  group.add(root);
  root.updateMatrixWorld(true);

  const groundMeshes: THREE.Mesh[] = [];
  const disposableGeos = new Set<THREE.BufferGeometry>();
  const disposableMats = new Set<THREE.Material>();
  const modifiedMats = new Set<THREE.Material>();

  const solidGrid = new Uint8Array(GRID_DIM * GRID_DIM);

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const faceN = new THREE.Vector3();

  root.traverse((obj) => {
    const nm = (obj.name || '').toLowerCase();
    // Hide spawn marker empties (kept inside GLB for future Fen/Agetha/etc. models)
    if (nm.startsWith('spawn_')) {
      obj.visible = false;
      return;
    }

    if (!(obj instanceof THREE.Mesh)) return;

    obj.castShadow = false;
    obj.receiveShadow = false;
    obj.frustumCulled = true;
    disposableGeos.add(obj.geometry);

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((rawMat) => {
      if (!rawMat) return;
      disposableMats.add(rawMat);
      if (modifiedMats.has(rawMat)) return;
      modifiedMats.add(rawMat);

      const matName = (rawMat.name || '').toLowerCase();
      if (rawMat instanceof THREE.MeshStandardMaterial) {
        if (DOUBLE_SIDED_MATS.has(matName)) {
          rawMat.side = THREE.DoubleSide;
        }
        const emissiveSpec = EMISSIVE_MAT_SPECS[matName];
        if (emissiveSpec) {
          rawMat.emissive.setHex(emissiveSpec.color);
          rawMat.emissiveIntensity = emissiveSpec.intensity;
          rawMat.roughness = 0.4;
        } else if (matName === 'water' || matName === 'water_dark' || matName === 'ice') {
          rawMat.roughness = 0.22;
          rawMat.metalness = 0.15;
        } else if (matName === 'greenhouse_glass') {
          rawMat.roughness = 0.15;
          rawMat.metalness = 0.2;
          rawMat.transparent = true;
          rawMat.opacity = 0.62;
        } else {
          rawMat.roughness = 0.88;
          rawMat.metalness = 0.02;
        }
        rawMat.needsUpdate = true;
      }
    });

    if (isNameMatchingPrefix(obj, GROUND_MESH_PREFIXES)) {
      groundMeshes.push(obj);
    }

    // Build fast O(1) horizontal collision bitmap from steep wall/trunk/prop triangles
    if (!isNameMatchingPrefix(obj, NON_SOLID_PREFIXES)) {
      const geo = obj.geometry as THREE.BufferGeometry;
      const pos = geo.getAttribute('position');
      if (!pos) return;
      const idx = geo.getIndex();
      const mw = obj.matrixWorld;
      const triCount = Math.floor((idx ? idx.count : pos.count) / 3);

      for (let t = 0; t < triCount; t++) {
        const i0 = idx ? idx.getX(t * 3) : t * 3;
        const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

        vA.fromBufferAttribute(pos, i0).applyMatrix4(mw);
        vB.fromBufferAttribute(pos, i1).applyMatrix4(mw);
        vC.fromBufferAttribute(pos, i2).applyMatrix4(mw);

        const minY = Math.min(vA.y, vB.y, vC.y);
        const maxY = Math.max(vA.y, vB.y, vC.y);
        if (maxY < 0.38 || minY > 2.0) continue;

        e1.subVectors(vB, vA);
        e2.subVectors(vC, vA);
        faceN.crossVectors(e1, e2);
        const len = faceN.length();
        if (len < 1e-6) continue;
        // Skip flat horizontal caps (floors/roofs/shelves)
        if (Math.abs(faceN.y / len) > 0.62) continue;

        // Ignore huge outer backdrop sheets outside playable bounds
        const maxAbsX = Math.max(Math.abs(vA.x), Math.abs(vB.x), Math.abs(vC.x));
        const maxAbsZ = Math.max(Math.abs(vA.z), Math.abs(vB.z), Math.abs(vC.z));
        if (maxAbsX > GRID_HALF_EXTENT || maxAbsZ > GRID_HALF_EXTENT) continue;

        // Rasterize triangle footprint in XZ at chest band
        rasterizeWallSegment(solidGrid, vA.x, vA.z, vB.x, vB.z);
        rasterizeWallSegment(solidGrid, vB.x, vB.z, vC.x, vC.z);
        rasterizeWallSegment(solidGrid, vC.x, vC.z, vA.x, vA.z);
      }
    }
  });

  // Ensure every initial player spawn cell has clean clearance
  for (const sp of DANGER_FOREST_SPAWNS) {
    const radCells = 2;
    const cx = Math.floor((sp.x + GRID_HALF_EXTENT) / GRID_CELL_SIZE);
    const cz = Math.floor((sp.z + GRID_HALF_EXTENT) / GRID_CELL_SIZE);
    for (let dz = -radCells; dz <= radCells; dz++) {
      for (let dx = -radCells; dx <= radCells; dx++) {
        const gx = cx + dx;
        const gz = cz + dz;
        if (gx >= 0 && gx < GRID_DIM && gz >= 0 && gz < GRID_DIM) {
          solidGrid[gz * GRID_DIM + gx] = 0;
        }
      }
    }
  }

  // Soft warm campfire point light right at the central hub hearth (0, 1.15, 5)
  const campfireLight = new THREE.PointLight(0xff8c3b, 14, 24, 1.45);
  campfireLight.position.set(0, 1.15, 5.0);
  group.add(campfireLight);

  // Cached floor raycaster (zero allocations per frame)
  const raycaster = new THREE.Raycaster();
  const rayOrigin = new THREE.Vector3();
  const rayDown = new THREE.Vector3(0, -1, 0);
  let lastGroundX = Number.NaN;
  let lastGroundZ = Number.NaN;
  let lastGroundY = 0;

  const sampleFloorHeight = (x: number, z: number): number => {
    if (
      Number.isFinite(lastGroundX) &&
      Math.abs(x - lastGroundX) < 0.08 &&
      Math.abs(z - lastGroundZ) < 0.08
    ) {
      return lastGroundY;
    }
    rayOrigin.set(x, 12, z);
    raycaster.set(rayOrigin, rayDown);
    raycaster.far = 22;
    const hits = raycaster.intersectObjects(groundMeshes, false);
    const y = hits.length > 0 ? hits[0].point.y : 0;
    lastGroundX = x;
    lastGroundZ = z;
    lastGroundY = THREE.MathUtils.clamp(y, -4.5, 6.0);
    return lastGroundY;
  };

  const isBlocked = (x: number, z: number, radius: number): boolean => {
    if (Math.abs(x) > PLAY_BOUND || Math.abs(z) > PLAY_BOUND) return true;
    const r = Math.max(0.15, radius);
    const minGx = Math.floor((x - r + GRID_HALF_EXTENT) / GRID_CELL_SIZE);
    const maxGx = Math.floor((x + r + GRID_HALF_EXTENT) / GRID_CELL_SIZE);
    const minGz = Math.floor((z - r + GRID_HALF_EXTENT) / GRID_CELL_SIZE);
    const maxGz = Math.floor((z + r + GRID_HALF_EXTENT) / GRID_CELL_SIZE);
    const rSq = r * r;

    for (let gz = minGz; gz <= maxGz; gz++) {
      if (gz < 0 || gz >= GRID_DIM) continue;
      const cellCenterZ = -GRID_HALF_EXTENT + (gz + 0.5) * GRID_CELL_SIZE;
      const dz = z - cellCenterZ;
      for (let gx = minGx; gx <= maxGx; gx++) {
        if (gx < 0 || gx >= GRID_DIM) continue;
        if (solidGrid[gz * GRID_DIM + gx] === 0) continue;
        const cellCenterX = -GRID_HALF_EXTENT + (gx + 0.5) * GRID_CELL_SIZE;
        const dx = x - cellCenterX;
        if (dx * dx + dz * dz <= rSq + 0.04) {
          return true;
        }
      }
    }
    return false;
  };

  const resolveMove = (
    nx: number,
    nz: number,
    ox: number,
    oz: number,
    radius: number,
  ): { x: number; z: number } => {
    const cx = THREE.MathUtils.clamp(nx, -PLAY_BOUND, PLAY_BOUND);
    const cz = THREE.MathUtils.clamp(nz, -PLAY_BOUND, PLAY_BOUND);
    let rx = cx;
    let rz = cz;
    if (isBlocked(rx, oz, radius)) rx = ox;
    if (isBlocked(rx, rz, radius)) rz = oz;
    return { x: rx, z: rz };
  };

  const update = (totalTime: number): void => {
    campfireLight.intensity =
      12.8 + Math.sin(totalTime * 7.4) * 1.6 + Math.sin(totalTime * 13.1) * 0.9;
  };

  return {
    group,
    bounds: {
      minX: -PLAY_BOUND,
      maxX: PLAY_BOUND,
      minZ: -PLAY_BOUND,
      maxZ: PLAY_BOUND,
    },
    campfireLight,
    sampleFloorHeight,
    isBlocked,
    resolveMove,
    update,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}

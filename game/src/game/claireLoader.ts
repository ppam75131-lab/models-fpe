import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {
  activateFaceDecalMorphs,
  applyFaceDecalMaterialSettings,
  applyPupilMaterialSettings,
  isHeadPupilMesh,
  shouldHidePupilsForEye,
} from './faceMorph';

import {
  CLAIRE_WORLD_OFFSET_POS,
  SCHOOL_CLAIRE_DOOR_POS,
  SCHOOL_CLAIRE_EXIT_RETURN_POS,
  type ClaireVariant,
  type ClairePoseMood,
} from './claireRoomZones';

// Place Claire's Room far from FPESchool.glb (school spans x ∈ [-68..64], z ∈ [-108..6])
export const CLAIRE_WORLD_OFFSET = new THREE.Vector3(
  CLAIRE_WORLD_OFFSET_POS.x,
  CLAIRE_WORLD_OFFSET_POS.y,
  CLAIRE_WORLD_OFFSET_POS.z,
);

export { SCHOOL_CLAIRE_DOOR_POS, SCHOOL_CLAIRE_EXIT_RETURN_POS };
export type { ClaireVariant, ClairePoseMood };

export interface ClaireRoomZoneData {
  group: THREE.Group;
  goodDoorPos: THREE.Vector3;
  goodSpawnPos: THREE.Vector3;
  goodClaireHomePos: THREE.Vector3;
  badDoorPos: THREE.Vector3;
  badSpawnPos: THREE.Vector3;
  badClaireHomePos: THREE.Vector3;
  bloodyYOffset: number;
  badMinY: number;
  goodMinY: number;
  getFloorHeight: (worldX: number, worldZ: number, zone: 'good' | 'bad') => number;
  clampToRoom: (worldX: number, worldZ: number, margin?: number) => { x: number; z: number };
  setRealmView: (zone: 'good' | 'bad') => void;
  updateExitBeacons: (totalTime: number, zone: 'good' | 'bad') => void;
  textures: THREE.Texture[];
  dispose: () => void;
}

const HIDDEN_LEFTOVER_NODES = new Set([
  'col_abbielanaroom',
  'col_items',
  'col_loaf',
  'col_school',
  'col_schooldemondoor',
  'eyes012',
  'eyes.012',
  'fan001',
  'fan.001',
  'mouths011',
  'mouths.011',
]);

const BAD_MAT_PATTERNS = ['blood', 'corpse', 'deadtree', 'clairedemon', 'bk_sky001', 'bk_sky.001', 'mountain003', 'mountain004', 'mountain005', 'mountain.003', 'mountain.004', 'mountain.005'];

function isBadMatName(matName: string): boolean {
  const k = matName.toLowerCase();
  if (k === 'red') return true;
  for (let i = 0; i < BAD_MAT_PATTERNS.length; i++) {
    if (k.includes(BAD_MAT_PATTERNS[i])) return true;
  }
  return false;
}

function normalizeMatKey(name: string): string {
  return name.toLowerCase().trim();
}

function normBoneKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function keepOriginalUnlitMaterial(
  mat: THREE.Material,
  isFaceDecal: boolean,
): THREE.MeshBasicMaterial {
  const src = mat as THREE.MeshBasicMaterial & THREE.MeshStandardMaterial;
  const basic = new THREE.MeshBasicMaterial({
    name: mat.name,
    map: src.map ?? null,
    color: src.color ? src.color.clone() : new THREE.Color(0xffffff),
    side: src.side,
    toneMapped: false,
  });

  if (basic.map) {
    basic.map.colorSpace = THREE.SRGBColorSpace;
    basic.map.anisotropy = 4;
  }

  if (isFaceDecal) {
    applyFaceDecalMaterialSettings(basic, 0.35);
  } else if (src.transparent && src.opacity < 0.99) {
    basic.transparent = true;
    basic.opacity = src.opacity ?? 0.7;
  }

  return basic;
}

export async function loadClaireRoom(maxAnisotropy: number): Promise<ClaireRoomZoneData> {
  await MeshoptDecoder.ready;

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync('/models/claire_room.glb');

  const root = new THREE.Group();
  root.name = 'ClaireRoomWorldRoot';
  root.position.copy(CLAIRE_WORLD_OFFSET);

  const modelRoot = gltf.scene;
  modelRoot.name = 'ClaireRoomGLB';
  root.add(modelRoot);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTexs: THREE.Texture[] = [];
  const seenMat = new Set<THREE.Material>();
  const seenTex = new Set<THREE.Texture>();

  const goodMeshes: THREE.Object3D[] = [];
  const badMeshes: THREE.Object3D[] = [];
  const grassMeshes: THREE.Mesh[] = [];
  const bloodGrassMeshes: THREE.Mesh[] = [];
  const doorBoxes: THREE.Box3[] = [];
  let goodSkyMesh: THREE.Object3D | null = null;
  let badSkyMesh: THREE.Object3D | null = null;

  modelRoot.updateMatrixWorld(true);

  modelRoot.traverse((obj) => {
    const nm = (obj.name || '').toLowerCase().trim();
    const pnm = (obj.parent?.name || '').toLowerCase().trim();
    if (HIDDEN_LEFTOVER_NODES.has(nm) || HIDDEN_LEFTOVER_NODES.has(pnm)) {
      obj.visible = false;
      return;
    }

    if (!(obj instanceof THREE.Mesh)) return;
    obj.frustumCulled = false;
    obj.castShadow = false;
    obj.receiveShadow = false;
    disposableGeos.push(obj.geometry);

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    let primaryMatName = '';
    mats.forEach((m) => {
      if (!m) return;
      if (!primaryMatName) primaryMatName = m.name || '';
      if (seenMat.has(m)) return;
      seenMat.add(m);
      disposableMats.push(m);

      const bm = m as THREE.MeshBasicMaterial;
      if (bm.map && !seenTex.has(bm.map)) {
        seenTex.add(bm.map);
        bm.map.colorSpace = THREE.SRGBColorSpace;
        bm.map.anisotropy = Math.min(4, maxAnisotropy);
        disposableTexs.push(bm.map);
      }
      // Make sky domes & grass safe against single-sided winding misses
      const ml = (m.name || '').toLowerCase();
      if (ml.includes('bk_sky') || ml.includes('bk_water') || ml.includes('bk_bloodwater') || ml.includes('alicedoor')) {
        bm.side = THREE.DoubleSide;
      }
      bm.toneMapped = false;
      bm.needsUpdate = true;
    });

    const ml = primaryMatName.toLowerCase();
    const box = new THREE.Box3().setFromObject(obj);
    const centerY = Number.isFinite(box.min.y) ? (box.min.y + box.max.y) * 0.5 : 0;

    if (ml === 'bk_sky') {
      goodSkyMesh = obj;
      goodMeshes.push(obj);
      return;
    }
    if (ml === 'bk_sky.001' || ml === 'bk_sky001') {
      badSkyMesh = obj;
      badMeshes.push(obj);
      return;
    }

    if (ml === 'bk_grass') {
      grassMeshes.push(obj);
      goodMeshes.push(obj);
      return;
    }
    if (ml === 'bk_bloodgrass') {
      bloodGrassMeshes.push(obj);
      badMeshes.push(obj);
      return;
    }

    if (ml.includes('alicedoor')) {
      doorBoxes.push(box);
      goodMeshes.push(obj);
      return;
    }

    if (
      pnm.includes('corpses') ||
      pnm.includes('deadtrees') ||
      isBadMatName(ml) ||
      centerY < -14
    ) {
      badMeshes.push(obj);
    } else {
      goodMeshes.push(obj);
    }
  });

  // Compute exact world positions for upper green meadow & lower bloody realm
  root.updateMatrixWorld(true);
  const grassBox = new THREE.Box3();
  for (const gm of grassMeshes) {
    grassBox.expandByObject(gm);
  }
  const bloodBox = new THREE.Box3();
  for (const bm of bloodGrassMeshes) {
    bloodBox.expandByObject(bm);
  }

  const goodMinY = Number.isFinite(grassBox.max.y) ? grassBox.max.y : 0;
  const badMinY = Number.isFinite(bloodBox.max.y) ? bloodBox.max.y : -39.06;
  const bloodyYOffset = badMinY - goodMinY;

  // Bake fast zero-GC heightmaps (49x49 covering local [-64..64]) for both realms
  const GRID = 48;
  const MIN = -64;
  const SPAN = 128;
  const goodHeights = new Float32Array((GRID + 1) * (GRID + 1));
  const badHeights = new Float32Array((GRID + 1) * (GRID + 1));
  goodHeights.fill(goodMinY);
  badHeights.fill(badMinY);

  const ray = new THREE.Raycaster();
  const origin = new THREE.Vector3();
  const down = new THREE.Vector3(0, -1, 0);

  const bakeGrid = (targets: THREE.Mesh[], out: Float32Array, fallbackY: number, startY: number) => {
    if (targets.length === 0) return;
    const step = SPAN / GRID;
    for (let gz = 0; gz <= GRID; gz++) {
      const wz = CLAIRE_WORLD_OFFSET.z + MIN + gz * step;
      for (let gx = 0; gx <= GRID; gx++) {
        const wx = CLAIRE_WORLD_OFFSET.x + MIN + gx * step;
        origin.set(wx, startY, wz);
        ray.set(origin, down);
        const hits = ray.intersectObjects(targets, false);
        let y = fallbackY;
        if (hits.length > 0) {
          y = hits[0].point.y;
          // Keep feet above deep stream beds so player wades cleanly over blue water instead of sinking far down
          const waterFloor = fallbackY - 0.55;
          if (y < waterFloor) y = waterFloor;
        }
        out[gz * (GRID + 1) + gx] = y;
      }
    }
  };

  bakeGrid(grassMeshes, goodHeights, goodMinY, goodMinY + 25);
  bakeGrid(bloodGrassMeshes, badHeights, badMinY, badMinY + 25);

  const sampleHeight = (arr: Float32Array, worldX: number, worldZ: number, fallbackY: number): number => {
    const lx = THREE.MathUtils.clamp(worldX - CLAIRE_WORLD_OFFSET.x, MIN, MIN + SPAN - 0.01);
    const lz = THREE.MathUtils.clamp(worldZ - CLAIRE_WORLD_OFFSET.z, MIN, MIN + SPAN - 0.01);
    const fx = ((lx - MIN) / SPAN) * GRID;
    const fz = ((lz - MIN) / SPAN) * GRID;
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    const row = GRID + 1;
    const h00 = arr[iz * row + ix];
    const h10 = arr[iz * row + ix + 1];
    const h01 = arr[(iz + 1) * row + ix];
    const h11 = arr[(iz + 1) * row + ix + 1];
    const hx0 = h00 + (h10 - h00) * tx;
    const hx1 = h01 + (h11 - h01) * tx;
    const h = hx0 + (hx1 - hx0) * tz;
    return Number.isFinite(h) ? h : fallbackY;
  };

  const getFloorHeight = (worldX: number, worldZ: number, zone: 'good' | 'bad'): number =>
    zone === 'good'
      ? sampleHeight(goodHeights, worldX, worldZ, goodMinY)
      : sampleHeight(badHeights, worldX, worldZ, badMinY);

  // Locate green door in the upper meadow (fallback: local (0, 0, 64.58))
  const doorLocal = new THREE.Vector3(0, goodMinY, 64.58);
  if (doorBoxes.length > 0) {
    const dBox = new THREE.Box3();
    doorBoxes.forEach((b) => dBox.union(b));
    if (Number.isFinite(dBox.min.x)) {
      doorLocal.set(
        (dBox.min.x + dBox.max.x) * 0.5,
        dBox.min.y,
        (dBox.min.z + dBox.max.z) * 0.5,
      );
    }
  }

  const goodDoorPos = doorLocal.clone().add(CLAIRE_WORLD_OFFSET);
  goodDoorPos.y = getFloorHeight(goodDoorPos.x, goodDoorPos.z - 1.2, 'good');

  // Spawn just inside the green meadow door looking across the sunny hill toward Claire
  const goodSpawnPos = new THREE.Vector3(goodDoorPos.x, 0, goodDoorPos.z - 5.2);
  goodSpawnPos.y = getFloorHeight(goodSpawnPos.x, goodSpawnPos.z, 'good');

  // Neutral Princess Claire waits gracefully in the open green meadow ahead of the player
  const goodClaireHomePos = new THREE.Vector3(goodDoorPos.x + 1.2, 0, goodDoorPos.z - 18.5);
  goodClaireHomePos.y = getFloorHeight(goodClaireHomePos.x, goodClaireHomePos.z, 'good');

  // Lower bloody realm: player warps into the eerie clearing near dead trees, facing Demon Claire
  const badDoorPos = new THREE.Vector3(goodDoorPos.x, 0, goodDoorPos.z - 1.0);
  badDoorPos.y = getFloorHeight(badDoorPos.x, badDoorPos.z, 'bad');

  const badSpawnPos = new THREE.Vector3(CLAIRE_WORLD_OFFSET.x - 2.0, 0, CLAIRE_WORLD_OFFSET.z + 24.0);
  badSpawnPos.y = getFloorHeight(badSpawnPos.x, badSpawnPos.z, 'bad');

  const badClaireHomePos = new THREE.Vector3(CLAIRE_WORLD_OFFSET.x + 1.5, 0, CLAIRE_WORLD_OFFSET.z + 9.0);
  badClaireHomePos.y = getFloorHeight(badClaireHomePos.x, badClaireHomePos.z, 'bad');

  // Build visible crimson-lit escape door in the bloody realm (so players can clearly sprint for the exit!)
  const badDoorGroup = new THREE.Group();
  badDoorGroup.position.set(badDoorPos.x - CLAIRE_WORLD_OFFSET.x, badDoorPos.y, badDoorPos.z - CLAIRE_WORLD_OFFSET.z);
  const frameGeo = new THREE.BoxGeometry(1.75, 2.75, 0.24);
  const frameMat = new THREE.MeshBasicMaterial({ color: 0x2a1416, toneMapped: false });
  const frameMesh = new THREE.Mesh(frameGeo, frameMat);
  frameMesh.position.y = 1.38;
  badDoorGroup.add(frameMesh);

  const leafGeo = new THREE.PlaneGeometry(1.38, 2.46);
  const leafMat = new THREE.MeshBasicMaterial({
    color: 0x5c8c58,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const leafMesh = new THREE.Mesh(leafGeo, leafMat);
  leafMesh.position.set(0, 1.25, -0.14);
  badDoorGroup.add(leafMesh);

  const beaconRingGeo = new THREE.RingGeometry(0.95, 1.28, 28);
  const badBeaconMat = new THREE.MeshBasicMaterial({
    color: 0x4ade80,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
    toneMapped: false,
  });
  const badRing = new THREE.Mesh(beaconRingGeo, badBeaconMat);
  badRing.rotation.x = -Math.PI / 2;
  badRing.position.set(0, 0.12, -1.8);
  badDoorGroup.add(badRing);

  const goodBeaconMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.52,
    toneMapped: false,
  });
  const goodRing = new THREE.Mesh(beaconRingGeo, goodBeaconMat);
  goodRing.rotation.x = -Math.PI / 2;
  goodRing.position.set(
    goodDoorPos.x - CLAIRE_WORLD_OFFSET.x,
    goodDoorPos.y + 0.08,
    goodDoorPos.z - CLAIRE_WORLD_OFFSET.z - 1.8,
  );
  root.add(goodRing);
  root.add(badDoorGroup);

  disposableGeos.push(frameGeo, leafGeo, beaconRingGeo);
  disposableMats.push(frameMat, leafMat, badBeaconMat, goodBeaconMat);
  goodMeshes.push(goodRing);
  badMeshes.push(badDoorGroup);

  // Build clean soft-edge sky dome fallback in case GLB sky dome uses inverted normals
  const skyFallbackGeo = new THREE.SphereGeometry(96, 20, 14);
  const goodSkyFallbackMat = new THREE.MeshBasicMaterial({
    color: 0xc2ecff,
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
  });
  const badSkyFallbackMat = new THREE.MeshBasicMaterial({
    color: 0x1c0508,
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
  });
  const goodSkyFallback = new THREE.Mesh(skyFallbackGeo, goodSkyFallbackMat);
  goodSkyFallback.position.set(0, goodMinY + 6, 0);
  const badSkyFallback = new THREE.Mesh(skyFallbackGeo, badSkyFallbackMat);
  badSkyFallback.position.set(0, badMinY + 6, 0);
  root.add(goodSkyFallback);
  root.add(badSkyFallback);
  disposableGeos.push(skyFallbackGeo);
  disposableMats.push(goodSkyFallbackMat, badSkyFallbackMat);
  goodMeshes.push(goodSkyFallback);
  badMeshes.push(badSkyFallback);

  let lastView: 'good' | 'bad' | null = null;
  const setRealmView = (zone: 'good' | 'bad'): void => {
    if (lastView === zone) return;
    lastView = zone;
    const showGood = zone === 'good';
    for (let i = 0; i < goodMeshes.length; i++) {
      goodMeshes[i].visible = showGood;
    }
    for (let i = 0; i < badMeshes.length; i++) {
      badMeshes[i].visible = !showGood;
    }
    if (goodSkyMesh) goodSkyMesh.visible = showGood;
    if (badSkyMesh) badSkyMesh.visible = !showGood;
  };
  setRealmView('good');

  const updateExitBeacons = (totalTime: number, zone: 'good' | 'bad'): void => {
    const pulse = 0.42 + Math.sin(totalTime * 3.8) * 0.24;
    if (zone === 'good') {
      goodBeaconMat.opacity = pulse;
      goodRing.scale.setScalar(1 + Math.sin(totalTime * 2.6) * 0.06);
    } else {
      badBeaconMat.opacity = 0.55 + Math.sin(totalTime * 6.5) * 0.32;
      badRing.scale.setScalar(1 + Math.sin(totalTime * 5.0) * 0.09);
    }
  };

  const clampToRoom = (worldX: number, worldZ: number, margin = 2.5): { x: number; z: number } => {
    const maxR = 62.5 - margin;
    return {
      x: THREE.MathUtils.clamp(worldX, CLAIRE_WORLD_OFFSET.x - maxR, CLAIRE_WORLD_OFFSET.x + maxR),
      z: THREE.MathUtils.clamp(worldZ, CLAIRE_WORLD_OFFSET.z - maxR, CLAIRE_WORLD_OFFSET.z + maxR),
    };
  };

  return {
    group: root,
    goodDoorPos,
    goodSpawnPos,
    goodClaireHomePos,
    badDoorPos,
    badSpawnPos,
    badClaireHomePos,
    bloodyYOffset,
    badMinY,
    goodMinY,
    getFloorHeight,
    clampToRoom,
    setRealmView,
    updateExitBeacons,
    textures: disposableTexs,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTexs.forEach((t) => t.dispose());
    },
  };
}

// =========================================================================
// Swap Claire Character Loader (PrincessClaireSwap.glb & ClaireSwapDemon.glb)
// =========================================================================

export interface ClaireCharController {
  variant: ClaireVariant;
  group: THREE.Group;
  updatePose: (inp: {
    dt: number;
    speed: number;
    turnRate?: number;
    mood: ClairePoseMood;
    totalTime: number;
    attackAnim: number;
    lookYawOffset?: number;
    lookPitchOffset?: number;
  }) => void;
  updateJumpscarePose: (progress: number, totalTime: number) => void;
  getHeadWorldPosition: (out: THREE.Vector3) => boolean;
  setExpression: (eyeName: string, mouthName: string) => void;
  dispose: () => void;
}

export async function loadClaireCharacter(variant: ClaireVariant): Promise<ClaireCharController> {
  const url =
    variant === 'princess'
      ? '/models/princess_claire_swap.glb'
      : '/models/claire_swap_demon.glb';
  const scale = variant === 'princess' ? 1.14 : 1.02;

  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);
  const root = gltf.scene;

  const wrapper = new THREE.Group();
  wrapper.name = variant === 'princess' ? 'PrincessClaireSwapRoot' : 'DemonClaireSwapRoot';
  wrapper.add(root);

  const eyeMeshes = new Map<string, THREE.Object3D[]>();
  const mouthMeshes = new Map<string, THREE.Object3D[]>();
  const pupilMeshes: THREE.Object3D[] = [];
  const createdMats: THREE.Material[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableTexs: THREE.Texture[] = [];
  const seenTex = new Set<THREE.Texture>();

  // Index skeleton bones strictly from SkinnedMesh first
  const bonesExact = new Map<string, THREE.Object3D>();
  const bonesNorm = new Map<string, THREE.Object3D>();
  root.traverse((obj) => {
    const sm = obj as THREE.SkinnedMesh;
    if (sm.isSkinnedMesh && sm.skeleton) {
      for (const b of sm.skeleton.bones) {
        if (!b.name) continue;
        if (!bonesExact.has(b.name)) bonesExact.set(b.name, b);
        const nk = normBoneKey(b.name);
        if (!bonesNorm.has(nk)) bonesNorm.set(nk, b);
      }
    }
  });
  root.traverse((obj) => {
    if (obj.name && !(obj as THREE.Mesh).isMesh) {
      if (!bonesExact.has(obj.name)) bonesExact.set(obj.name, obj);
      const nk = normBoneKey(obj.name);
      if (!bonesNorm.has(nk)) bonesNorm.set(nk, obj);
    }
  });

  const getBone = (...names: string[]): THREE.Object3D | null => {
    for (const nm of names) {
      const ex = bonesExact.get(nm);
      if (ex) return ex;
    }
    for (const nm of names) {
      const n = bonesNorm.get(normBoneKey(nm));
      if (n) return n;
    }
    return null;
  };

  const pelvis = getBone('pelvis');
  const tummy = getBone('tummy');
  const chest = getBone('chest');
  const neck = getBone('neck');
  const head = getBone('head');
  const shoulderL = getBone('shoulder.L', 'shoulderL');
  const shoulderR = getBone('shoulder.R', 'shoulderR');
  const upperArmL = getBone('upperarm.L', 'upperarmL');
  const upperArmR = getBone('upperarm.R', 'upperarmR');
  const foreArmL = getBone('lowerarm.L', 'lowerarmL');
  const foreArmR = getBone('lowerarm.R', 'lowerarmR');
  const handL = getBone('hand.L', 'handL');
  const handR = getBone('hand.R', 'handR');
  const thighL = getBone('thigh.L', 'thighL');
  const thighR = getBone('thigh.R', 'thighR');
  const kneeL = getBone('ankle.L', 'ankleL');
  const kneeR = getBone('ankle.R', 'ankleR');
  const footL = getBone('foot.L', 'footL');
  const footR = getBone('foot.R', 'footR');
  const ponchoL = getBone('poncho.L', 'ponchoL');
  const ponchoR = getBone('poncho.R', 'ponchoR');
  const ponchoFront = getBone('ponchoFront');
  const ponchoBack = getBone('ponchoBack');
  const crown = getBone('crown');
  const jar = getBone('jar');

  // Collect finger bones for menacing demon claw curl / soft princess fingers
  const fingerBonesL: Array<{ bone: THREE.Object3D; baseQ: THREE.Quaternion; tier: number }> = [];
  const fingerBonesR: Array<{ bone: THREE.Object3D; baseQ: THREE.Quaternion; tier: number }> = [];
  for (const prefix of ['mf', 'pointer', 'pinkie']) {
    for (const [tier, suffix] of [
      [1, ''],
      [2, '2'],
      [3, '3'],
    ] as const) {
      const bL = getBone(`${prefix}${suffix}.L`, `${prefix}${suffix}L`);
      if (bL) fingerBonesL.push({ bone: bL, baseQ: bL.quaternion.clone(), tier });
      const bR = getBone(`${prefix}${suffix}.R`, `${prefix}${suffix}R`);
      if (bR) fingerBonesR.push({ bone: bR, baseQ: bR.quaternion.clone(), tier });
    }
  }

  // Collect Demon Claire's 9-bone articulated tail + spring physics state
  interface TailSegment {
    bone: THREE.Object3D;
    baseQ: THREE.Quaternion;
    yaw: number;
    yawVel: number;
    pitch: number;
    pitchVel: number;
  }
  const tailSegments: TailSegment[] = [];
  if (variant === 'demon') {
    const names = ['tail', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6', 'tail7', 'tail8', 'tail9'];
    for (const nm of names) {
      const b = getBone(nm);
      if (b) {
        tailSegments.push({
          bone: b,
          baseQ: b.quaternion.clone(),
          yaw: 0,
          yawVel: 0,
          pitch: 0,
          pitchVel: 0,
        });
      }
    }
  }

  // Collect root hair strands for gentle alive sway
  const hairStrands: Array<{ bone: THREE.Object3D; baseQ: THREE.Quaternion; phase: number }> = [];
  const hairNames = [
    'hair',
    'hair.003',
    'hair.006',
    'hair.009',
    'hair.012',
    'hair.015',
    'hair.018',
    'hair.021',
    'hair.024',
    'hair.027',
    'hair.030',
    'hair.033',
  ];
  hairNames.forEach((nm, idx) => {
    const b = getBone(nm);
    if (b) hairStrands.push({ bone: b, baseQ: b.quaternion.clone(), phase: idx * 0.72 });
  });

  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.frustumCulled = false;
    disposableGeos.push(mesh.geometry);

    const parentName = (mesh.parent?.name || '').toLowerCase();
    const objName = mesh.name.toLowerCase();
    const isEye = parentName.startsWith('eyes') || objName.startsWith('eyes');
    const isMouth = parentName.startsWith('mouths') || objName.startsWith('mouths');
    const isPupil = isHeadPupilMesh(mesh);
    const isFaceDecal = isEye || isMouth;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const primaryMatKey = normalizeMatKey(mats[0]?.name || mesh.name).replace(/[^a-z0-9]/g, '');

    const converted = mats.map((m) => {
      const next = keepOriginalUnlitMaterial(m, isFaceDecal);
      if (isPupil) applyPupilMaterialSettings(next);
      createdMats.push(next);
      if (next.map && !seenTex.has(next.map)) {
        seenTex.add(next.map);
        disposableTexs.push(next.map);
      }
      return next;
    });
    mesh.material = Array.isArray(mesh.material) ? converted : converted[0];

    if (isEye) {
      activateFaceDecalMorphs(mesh, true);
      const arr = eyeMeshes.get(primaryMatKey) ?? [];
      arr.push(mesh);
      eyeMeshes.set(primaryMatKey, arr);
    } else if (isMouth) {
      activateFaceDecalMorphs(mesh, false);
      const arr = mouthMeshes.get(primaryMatKey) ?? [];
      arr.push(mesh);
      mouthMeshes.set(primaryMatKey, arr);
    } else if (isPupil) {
      pupilMeshes.push(mesh);
    }
  });

  let currentEye = '';
  let currentMouth = '';
  const setExpression = (eyeName: string, mouthName: string): void => {
    const eKey = normalizeMatKey(eyeName).replace(/[^a-z0-9]/g, '');
    const mKey = normalizeMatKey(mouthName).replace(/[^a-z0-9]/g, '');

    if (eKey !== currentEye) {
      currentEye = eKey;
      const hasExact = eyeMeshes.has(eKey);
      const fallback = eyeMeshes.has('default')
        ? 'default'
        : eyeMeshes.has('open')
          ? 'open'
          : Array.from(eyeMeshes.keys())[0];
      const activeEyeKey = hasExact ? eKey : fallback;
      eyeMeshes.forEach((objs, key) => {
        const show = key === activeEyeKey;
        objs.forEach((o) => {
          o.visible = show;
        });
      });
      const showPupils = !shouldHidePupilsForEye(activeEyeKey || '');
      pupilMeshes.forEach((p) => {
        p.visible = showPupils;
      });
    }

    if (mKey !== currentMouth) {
      currentMouth = mKey;
      const hasExact = mouthMeshes.has(mKey);
      const fallback = mouthMeshes.has('smile')
        ? 'smile'
        : mouthMeshes.has('frown')
          ? 'frown'
          : Array.from(mouthMeshes.keys())[0];
      mouthMeshes.forEach((objs, key) => {
        const show = hasExact ? key === mKey : key === fallback;
        objs.forEach((o) => {
          o.visible = show;
        });
      });
    }
  };
  setExpression(variant === 'princess' ? 'default' : 'demon', variant === 'princess' ? 'smile' : 'sharpTeeth');

  root.scale.setScalar(scale);

  const saveQuat = (o: THREE.Object3D | null) => (o ? o.quaternion.clone() : new THREE.Quaternion());
  const baseQ = {
    pelvis: saveQuat(pelvis),
    tummy: saveQuat(tummy),
    chest: saveQuat(chest),
    neck: saveQuat(neck),
    head: saveQuat(head),
    shoulderL: saveQuat(shoulderL),
    shoulderR: saveQuat(shoulderR),
    upperArmL: saveQuat(upperArmL),
    upperArmR: saveQuat(upperArmR),
    foreArmL: saveQuat(foreArmL),
    foreArmR: saveQuat(foreArmR),
    handL: saveQuat(handL),
    handR: saveQuat(handR),
    thighL: saveQuat(thighL),
    thighR: saveQuat(thighR),
    kneeL: saveQuat(kneeL),
    kneeR: saveQuat(kneeR),
    footL: saveQuat(footL),
    footR: saveQuat(footR),
    ponchoL: saveQuat(ponchoL),
    ponchoR: saveQuat(ponchoR),
    ponchoFront: saveQuat(ponchoFront),
    ponchoBack: saveQuat(ponchoBack),
    crown: saveQuat(crown),
    jar: saveQuat(jar),
  };

  // Scratch math objects (zero-GC every frame)
  const _axisX = new THREE.Vector3(1, 0, 0);
  const _axisY = new THREE.Vector3(0, 1, 0);
  const _axisZ = new THREE.Vector3(0, 0, 1);
  const _localAxis = new THREE.Vector3();
  const _parentWorldQ = new THREE.Quaternion();
  const _rootWorldQ = new THREE.Quaternion();
  const _qDelta = new THREE.Quaternion();
  const _qCombined = new THREE.Quaternion();

  const refreshRootWorldQ = () => {
    root.updateWorldMatrix(true, false);
    root.getWorldQuaternion(_rootWorldQ);
  };

  const resetBone = (bone: THREE.Object3D | null, base: THREE.Quaternion) => {
    if (!bone) return;
    bone.quaternion.copy(base);
  };

  // Premultiplies a rotation expressed in character-root space (+X left, +Y up, +Z forward)
  // straight into a bone's local quaternion so EVERY bone bends accurately regardless of Blender rest roll!
  const applyCharAxis = (bone: THREE.Object3D | null, charAxis: THREE.Vector3, angle: number) => {
    if (!bone || Math.abs(angle) < 0.00008) return;
    if (bone.parent) {
      bone.parent.updateWorldMatrix(true, false);
      bone.parent.getWorldQuaternion(_parentWorldQ);
      _localAxis.copy(charAxis).applyQuaternion(_rootWorldQ).applyQuaternion(_parentWorldQ.invert()).normalize();
    } else {
      _localAxis.copy(charAxis);
    }
    _qDelta.setFromAxisAngle(_localAxis, angle);
    bone.quaternion.premultiply(_qDelta);
  };

  const setCharPose = (
    bone: THREE.Object3D | null,
    base: THREE.Quaternion,
    rx: number,
    ry: number,
    rz: number,
  ) => {
    if (!bone) return;
    bone.quaternion.copy(base);
    if (Math.abs(rz) > 0.00008) applyCharAxis(bone, _axisZ, rz);
    if (Math.abs(ry) > 0.00008) applyCharAxis(bone, _axisY, ry);
    if (Math.abs(rx) > 0.00008) applyCharAxis(bone, _axisX, rx);
  };

  // Pose arm cleanly from T-pose (left points +X, right points -X) down along the body and swing in char space
  const setArmCharPose = (
    bone: THREE.Object3D | null,
    base: THREE.Quaternion,
    dropZ: number,
    swingX: number,
    twistY: number,
  ) => {
    if (!bone) return;
    bone.quaternion.copy(base);
    if (Math.abs(dropZ) > 0.00008) applyCharAxis(bone, _axisZ, dropZ);
    if (Math.abs(twistY) > 0.00008) applyCharAxis(bone, _axisY, twistY);
    if (Math.abs(swingX) > 0.00008) applyCharAxis(bone, _axisX, swingX);
  };

  // Pose forearm bend relative to its parent upper arm (positive bend curls elbow forward toward torso!)
  const setForearmPose = (
    bone: THREE.Object3D | null,
    base: THREE.Quaternion,
    bendX: number,
    inwardZ: number,
  ) => {
    if (!bone) return;
    bone.quaternion.copy(base);
    if (Math.abs(inwardZ) > 0.00008) applyCharAxis(bone, _axisZ, inwardZ);
    if (Math.abs(bendX) > 0.00008) applyCharAxis(bone, _axisX, bendX);
  };

  const applyFingerCurl = (
    list: Array<{ bone: THREE.Object3D; baseQ: THREE.Quaternion; tier: number }>,
    curlAmt: number,
    isLeft: boolean,
  ) => {
    const sign = isLeft ? -1 : 1;
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      const ang = sign * curlAmt * (0.75 + f.tier * 0.25);
      _qCombined.setFromAxisAngle(_axisZ, ang);
      f.bone.quaternion.copy(f.baseQ).multiply(_qCombined);
    }
  };

  // Live 9-bone spring-damper demon tail physics solver
  const stepTailPhysics = (
    dt: number,
    totalTime: number,
    speed: number,
    turnRate: number,
    agitation: number, // 0 = calm stalk, 1 = hunting chase, 2 = violent attack/jumpscare
  ) => {
    if (tailSegments.length === 0) return;
    const safeDt = Math.min(0.04, Math.max(0.004, dt));
    const clampedTurn = THREE.MathUtils.clamp(turnRate, -7.5, 7.5);
    const runNorm = THREE.MathUtils.clamp(speed / 6.0, 0, 1.3);

    // Occasional sharp predator tail-tip flicks while stalking/idling
    const flickWave = Math.pow(Math.max(0, Math.sin(totalTime * 1.45)), 8) * Math.sin(totalTime * 19.0);
    const waveFreq = agitation >= 1.5 ? 11.5 : 3.2 + runNorm * 4.4;
    const waveAmp = agitation >= 1.5 ? 0.24 : 0.11 + runNorm * 0.09;

    for (let i = 0; i < tailSegments.length; i++) {
      const seg = tailSegments[i];
      const frac = i / Math.max(1, tailSegments.length - 1);

      // Desired yaw: sleek S-curve traveling down the tail + centrifugal whip opposite to turn!
      const prevYaw = i > 0 ? tailSegments[i - 1].yaw : 0;
      const baseWhip =
        Math.sin(totalTime * waveFreq - i * 0.62) * waveAmp * (0.45 + frac * 1.05) +
        flickWave * frac * 0.34;
      const turnWhip = -clampedTurn * (0.045 + frac * 0.095);
      const targetYaw = prevYaw * 0.22 + baseWhip + turnWhip;

      // Desired pitch: graceful upward scorpion arch, coils higher when hunting/attacking!
      const prevPitch = i > 0 ? tailSegments[i - 1].pitch : 0;
      const archCurve =
        agitation >= 1.5
          ? 0.22 + frac * 0.28 + Math.sin(totalTime * 16 - i * 0.5) * 0.12
          : runNorm > 0.2
            ? -0.05 + frac * 0.14 + Math.cos(totalTime * waveFreq * 0.85 - i * 0.45) * 0.06
            : 0.08 + frac * 0.16 + Math.sin(totalTime * 2.1 - i * 0.55) * 0.07;
      const targetPitch = prevPitch * 0.18 + archCurve;

      // Spring constants soften slightly toward the tip so the whip feels organic and heavy!
      const stiffness = THREE.MathUtils.lerp(48, 22, frac);
      const damping = THREE.MathUtils.lerp(9.5, 5.2, frac);

      seg.yawVel += ((targetYaw - seg.yaw) * stiffness - seg.yawVel * damping) * safeDt;
      seg.pitchVel += ((targetPitch - seg.pitch) * stiffness - seg.pitchVel * damping) * safeDt;

      seg.yaw = THREE.MathUtils.clamp(seg.yaw + seg.yawVel * safeDt, -0.58, 0.58);
      seg.pitch = THREE.MathUtils.clamp(seg.pitch + seg.pitchVel * safeDt, -0.45, 0.62);

      // Apply in character space (chain parent matrix stays freshly updated)
      seg.bone.quaternion.copy(seg.baseQ);
      applyCharAxis(seg.bone, _axisY, seg.yaw);
      applyCharAxis(seg.bone, _axisX, seg.pitch);
    }
  };

  let walkPhase = 0;
  let moveBlend = 0;
  let groundOffsetY = 0;

  const updatePose: ClaireCharController['updatePose'] = (inp) => {
    const safeDt = Math.min(0.05, Math.max(0, inp.dt));
    const isMoving = inp.speed > 0.14;
    const isDemon = variant === 'demon' || inp.mood === 'demon_hunt' || inp.mood === 'demon_search';
    const isTransforming = inp.mood === 'transforming';
    const atk = THREE.MathUtils.clamp(inp.attackAnim, 0, 1);

    const rate = isMoving ? (isDemon ? 10.6 : 5.8) : isDemon ? 2.4 : 1.75;
    walkPhase += safeDt * rate;
    moveBlend = THREE.MathUtils.damp(
      moveBlend,
      isMoving ? 1 : 0,
      safeDt > 0 ? 10 : 999,
      Math.max(safeDt, 0.016),
    );

    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);
    const breath = Math.sin(inp.totalTime * (isDemon ? 3.2 : 2.1)) * (isDemon ? 0.036 : 0.025);
    const tremble = isTransforming ? Math.sin(inp.totalTime * 42) * 0.07 : 0;

    refreshRootWorldQ();

    // 1. Root vertical bounce (WORLD +Y — never sinks into the floor!)
    const stepBounce = isMoving
      ? Math.abs(s) * (isDemon ? 0.085 : 0.038) * moveBlend
      : Math.sin(inp.totalTime * (isDemon ? 2.2 : 1.8)) * 0.012;
    const crouchDrop = isDemon ? -0.10 : inp.mood === 'wary' ? -0.04 : 0;
    root.position.y = groundOffsetY + stepBounce + crouchDrop;

    // 2. Pelvis / Tummy / Chest / Neck / Head (parents posed cleanly before children)
    const hipSwayZ = isMoving
      ? c * (isDemon ? 0.065 : 0.045) * moveBlend
      : Math.sin(inp.totalTime * 1.15) * (isDemon ? 0.025 : 0.032);
    const hipTwistY = isMoving ? s * (isDemon ? 0.14 : 0.08) * moveBlend : 0;
    setCharPose(pelvis, baseQ.pelvis, 0, hipTwistY, hipSwayZ);
    setCharPose(tummy, baseQ.tummy, isDemon ? 0.12 : 0.02, -hipTwistY * 0.4, -hipSwayZ * 0.4);

    let chestPitch = isDemon ? 0.22 * moveBlend + 0.14 : 0.04 * moveBlend;
    let chestYaw = isMoving ? -s * (isDemon ? 0.18 : 0.09) * moveBlend : Math.sin(inp.totalTime * 0.9) * 0.03;
    let chestRoll = -hipSwayZ * 0.45;
    let headPitch = (inp.lookPitchOffset ?? 0) * 0.35;
    let headYaw = (inp.lookYawOffset ?? 0) * 0.55;
    let headRoll = 0;

    if (inp.mood === 'curious') {
      headRoll = 0.26 + Math.sin(inp.totalTime * 1.4) * 0.05;
      chestPitch -= 0.05;
      headPitch += 0.06;
    } else if (inp.mood === 'playful') {
      headRoll = Math.sin(inp.totalTime * 2.6) * 0.16;
      chestYaw += Math.sin(inp.totalTime * 2.0) * 0.1;
      chestPitch -= 0.04;
    } else if (inp.mood === 'wary') {
      headPitch += 0.08;
      headYaw += Math.sin(inp.totalTime * 1.5) * 0.22;
      headRoll = -0.09;
      chestPitch += 0.06;
    } else if (inp.mood === 'annoyed') {
      headPitch += 0.14;
      chestPitch += 0.08;
      headRoll = Math.sin(inp.totalTime * 5.2) * 0.04;
    } else if (isTransforming) {
      chestPitch = -0.22 + Math.sin(inp.totalTime * 28) * 0.08;
      headPitch = -0.32;
      headRoll = Math.sin(inp.totalTime * 36) * 0.26;
    } else if (isDemon) {
      headPitch += -0.18 + Math.sin(inp.totalTime * 6.5) * 0.04;
      headRoll = Math.sin(inp.totalTime * 2.8) * 0.16 + (inp.mood === 'demon_search' ? 0.12 : 0);
      if (inp.mood === 'demon_search') {
        headYaw += Math.sin(inp.totalTime * 2.2) * 0.42;
      }
      if (atk > 0.01) {
        chestPitch += Math.sin(atk * Math.PI) * 0.34;
      }
    } else {
      // Gentle alive idle head curiosity for calm Princess Claire
      headYaw += Math.sin(inp.totalTime * 0.72) * 0.12;
      headRoll += Math.sin(inp.totalTime * 0.95) * 0.055;
    }

    setCharPose(chest, baseQ.chest, chestPitch + breath, chestYaw, chestRoll);
    setCharPose(neck, baseQ.neck, headPitch * 0.35, headYaw * 0.35, headRoll * 0.3);
    setCharPose(head, baseQ.head, headPitch * 0.65, headYaw * 0.65, headRoll * 0.7 + tremble);

    if (crown) {
      setCharPose(
        crown,
        baseQ.crown,
        isDemon ? 0.06 : 0,
        Math.sin(inp.totalTime * 1.6) * 0.05,
        isDemon ? 0.12 + tremble * 1.2 : Math.sin(inp.totalTime * 1.2) * 0.025,
      );
    }
    if (jar) {
      setCharPose(jar, baseQ.jar, Math.sin(inp.totalTime * 2.0) * 0.025, 0, hipSwayZ * 0.5);
    }

    // 3. Legs (TRUE forward/back walk & run around char +X!)
    const legAmp = (isDemon ? 0.76 : 0.46) * moveBlend;
    const thighAngleL = -s * legAmp - (isDemon ? 0.14 : 0.03);
    const thighAngleR = s * legAmp - (isDemon ? 0.14 : 0.03);
    const kneeBendL = Math.max(0, s) * legAmp * (isDemon ? 0.95 : 0.72) + (isDemon ? 0.24 : 0.04);
    const kneeBendR = Math.max(0, -s) * legAmp * (isDemon ? 0.95 : 0.72) + (isDemon ? 0.24 : 0.04);

    setCharPose(thighL, baseQ.thighL, thighAngleL, 0, 0.03);
    setCharPose(thighR, baseQ.thighR, thighAngleR, 0, -0.03);
    setCharPose(kneeL, baseQ.kneeL, kneeBendL, 0, 0);
    setCharPose(kneeR, baseQ.kneeR, kneeBendR, 0, 0);
    setCharPose(footL, baseQ.footL, -kneeBendL * 0.35 + (isMoving ? -c * 0.12 * moveBlend : 0), 0, 0);
    setCharPose(footR, baseQ.footR, -kneeBendR * 0.35 + (isMoving ? c * 0.12 * moveBlend : 0), 0, 0);

    // 4. Poncho cloth sway (Princess Claire)
    const flare = 0.04 + Math.abs(s) * 0.16 * moveBlend + Math.sin(inp.totalTime * 1.9) * 0.025;
    setCharPose(ponchoL, baseQ.ponchoL, 0, 0, -flare);
    setCharPose(ponchoR, baseQ.ponchoR, 0, 0, flare);
    setCharPose(ponchoFront, baseQ.ponchoFront, -flare * 0.75, 0, 0);
    setCharPose(ponchoBack, baseQ.ponchoBack, flare * 1.1 + (isMoving ? 0.16 * moveBlend : 0), 0, 0);

    // 5. Arms (completely REMOVED from T-pose — natural lowered stance & expressive gestures!)
    resetBone(shoulderL, baseQ.shoulderL);
    resetBone(shoulderR, baseQ.shoulderR);

    let dropZL = -1.34; // relaxed down along left side
    let dropZR = 1.34; // relaxed down along right side
    let swingXL = s * (isDemon ? 0.56 : 0.34) * moveBlend - (isMoving ? 0.04 : 0.06);
    let swingXR = -s * (isDemon ? 0.56 : 0.34) * moveBlend - (isMoving ? 0.04 : 0.06);
    let elbowBendL = -(isMoving ? 0.38 * moveBlend + 0.18 : 0.24 + Math.sin(inp.totalTime * 1.7) * 0.04);
    let elbowBendR = -(isMoving ? 0.38 * moveBlend + 0.18 : 0.24 + Math.sin(inp.totalTime * 1.7 + 0.4) * 0.04);
    let elbowInL = 0.06;
    let elbowInR = -0.06;
    let clawCurl = isDemon ? 0.68 : 0.22;

    if (inp.mood === 'playful' && !isMoving) {
      // Bright cheerful greeting wave!
      dropZR = 0.22;
      swingXR = -0.58;
      elbowBendR = -1.15;
      elbowInR = -0.35 + Math.sin(inp.totalTime * 6.8) * 0.32;
      swingXL = 0.05;
      dropZL = -1.32;
      elbowBendL = -0.3;
    } else if (inp.mood === 'curious' && !isMoving) {
      // Thoughtful hand hovering right near chin
      dropZR = 1.08;
      swingXR = -1.05;
      elbowBendR = -1.35;
      elbowInR = 0.25;
      dropZL = -1.3;
      swingXL = -0.18;
      elbowBendL = -0.45;
    } else if (inp.mood === 'wary' && !isMoving) {
      // Defensive arms drawn close in front of chest
      dropZL = -1.16;
      dropZR = 1.16;
      swingXL = -0.62;
      swingXR = -0.62;
      elbowBendL = -1.05;
      elbowBendR = -1.05;
      elbowInL = -0.32;
      elbowInR = 0.32;
    } else if (inp.mood === 'annoyed') {
      // Hands firmly on hips / tense poised stance
      dropZL = -0.92;
      dropZR = 0.92;
      swingXL = -0.14;
      swingXR = -0.14;
      elbowBendL = -0.95;
      elbowBendR = -0.95;
      elbowInL = -0.68;
      elbowInR = 0.68;
    } else if (isTransforming) {
      // Hands clutching head in dramatic shift!
      dropZL = -0.48;
      dropZR = 0.48;
      swingXL = -1.25;
      swingXR = -1.25;
      elbowBendL = -1.38;
      elbowBendR = -1.38;
      elbowInL = -0.32;
      elbowInR = 0.32;
      clawCurl = 0.85;
    } else if (isDemon) {
      // Stalking / chasing clawed predator arms
      dropZL = -1.18 + Math.sin(inp.totalTime * 2.4) * 0.04;
      dropZR = 1.18 - Math.sin(inp.totalTime * 2.4) * 0.04;
      swingXL = THREE.MathUtils.lerp(-0.42, -0.82 + s * 0.38, moveBlend);
      swingXR = THREE.MathUtils.lerp(-0.42, -0.82 - s * 0.38, moveBlend);
      elbowBendL = THREE.MathUtils.lerp(-0.68, -0.58, moveBlend);
      elbowBendR = THREE.MathUtils.lerp(-0.68, -0.58, moveBlend);
      elbowInL = -0.16;
      elbowInR = 0.16;
      if (atk > 0.01) {
        const slash = Math.sin(atk * Math.PI);
        dropZL = THREE.MathUtils.lerp(-1.18, -0.65, slash);
        dropZR = THREE.MathUtils.lerp(1.18, 0.65, slash);
        swingXL = THREE.MathUtils.lerp(swingXL, -1.62, slash);
        swingXR = THREE.MathUtils.lerp(swingXR, -1.52, slash);
        elbowBendL = -0.28;
        elbowBendR = -0.28;
        clawCurl = 0.96;
      }
    }

    setArmCharPose(upperArmL, baseQ.upperArmL, dropZL, swingXL, 0);
    setArmCharPose(upperArmR, baseQ.upperArmR, dropZR, swingXR, 0);
    setForearmPose(foreArmL, baseQ.foreArmL, elbowBendL, elbowInL);
    setForearmPose(foreArmR, baseQ.foreArmR, elbowBendR, elbowInR);
    resetBone(handL, baseQ.handL);
    resetBone(handR, baseQ.handR);
    applyFingerCurl(fingerBonesL, clawCurl, true);
    applyFingerCurl(fingerBonesR, clawCurl, false);

    // 6. Subtle flowing hair breeze on Demon Claire
    for (let i = 0; i < hairStrands.length; i++) {
      const hs = hairStrands[i];
      const sway = Math.sin(inp.totalTime * (isMoving ? 6.2 : 2.1) + hs.phase) * (isMoving ? 0.09 : 0.04);
      hs.bone.quaternion.copy(hs.baseQ);
      applyCharAxis(hs.bone, _axisX, sway + (isMoving ? 0.08 * moveBlend : 0));
    }

    // 7. REAL spring-damper 9-bone tail physics!
    const agitation = isTransforming || atk > 0.05 ? 1.8 : isMoving && isDemon ? 1.0 : 0.25;
    stepTailPhysics(safeDt, inp.totalTime, inp.speed, inp.turnRate ?? 0, agitation);
  };

  // =========================================================================
  // SPECIAL 3-ACT SIGNATURE DEATH ANIMATION (Swap Claire Demon Kill!)
  //   Act 1 (0.00..0.24): Shadow crouch & eerie crooked head-snap stare
  //   Act 2 (0.24..0.58): Twin-claw pounce grabbing BOTH sides of the camera!
  //   Act 3 (0.58..1.00): Manic lift, flashing demon expressions & final bite!
  // =========================================================================
  const updateJumpscarePose = (progress: number, totalTime: number): void => {
    const t = THREE.MathUtils.clamp(progress, 0, 1);
    const pulse = Math.sin(totalTime * 36);
    const jitter = Math.sin(totalTime * 54);

    if (t < 0.24) {
      setExpression('demonSurprise', 'sharpTeeth');
    } else if (t < 0.58) {
      setExpression('demonGlee', 'sharpTeethDrool');
    } else {
      setExpression(t % 0.14 < 0.07 ? 'demonGlee' : 'demonAngry', t % 0.12 < 0.06 ? 'scream' : 'sharpTeethDrool');
    }

    refreshRootWorldQ();

    const act1 = Math.min(1, t / 0.24);
    const act2 = THREE.MathUtils.clamp((t - 0.24) / 0.34, 0, 1);
    const act3 = THREE.MathUtils.clamp((t - 0.58) / 0.42, 0, 1);
    const pounce = 1 - Math.pow(1 - act2, 3);

    // Body drops into menacing crouch, then LEAPS straight up into the frame!
    root.position.y =
      groundOffsetY - 0.24 * (1 - pounce) + 0.12 * pounce + Math.abs(pulse) * 0.03 * act3;

    // Dramatic head snap sideways -> forward manic grin
    const chestPitch = THREE.MathUtils.lerp(0.32, 0.20, pounce) + pulse * 0.06 * act3;
    const chestYaw = pulse * 0.12 * act3 + (1 - act2) * 0.18;
    const headRoll =
      t < 0.24
        ? THREE.MathUtils.lerp(0.1, 0.46, act1)
        : THREE.MathUtils.lerp(0.46, -0.22, pounce) + jitter * 0.18 * act3;
    const headPitch = t < 0.24 ? -0.18 : -0.28 + Math.sin(totalTime * 28) * 0.1 * act3;

    setCharPose(pelvis, baseQ.pelvis, 0, chestYaw * 0.4, 0);
    setCharPose(tummy, baseQ.tummy, chestPitch * 0.45, chestYaw * 0.3, 0);
    setCharPose(chest, baseQ.chest, chestPitch, chestYaw, headRoll * 0.22);
    setCharPose(neck, baseQ.neck, headPitch * 0.4, -pulse * 0.1 * act3, headRoll * 0.35);
    setCharPose(head, baseQ.head, headPitch * 0.6, -pulse * 0.12 * act3, headRoll * 0.65);

    if (crown) {
      setCharPose(crown, baseQ.crown, 0.08, pulse * 0.14 * act3, 0.26 + jitter * 0.14);
    }

    // Explosive pouncing legs
    const crouchLeg = 1 - pounce;
    setCharPose(thighL, baseQ.thighL, -0.58 * crouchLeg - 0.18 * pounce, 0, 0.06);
    setCharPose(thighR, baseQ.thighR, -0.46 * crouchLeg + 0.14 * pounce, 0, -0.06);
    setCharPose(kneeL, baseQ.kneeL, 0.72 * crouchLeg + 0.26 * pounce, 0, 0);
    setCharPose(kneeR, baseQ.kneeR, 0.62 * crouchLeg + 0.22 * pounce, 0, 0);

    // Signature twin-claw camera grab!
    let dropZL: number;
    let dropZR: number;
    let swingXL: number;
    let swingXR: number;
    let elbowL: number;
    let elbowR: number;

    if (t < 0.24) {
      // Wind-up: claws pulled wide & low trembling
      dropZL = -0.82;
      dropZR = 0.82;
      swingXL = -0.55;
      swingXR = -0.55;
      elbowL = -0.85;
      elbowR = -0.85;
    } else if (t < 0.58) {
      // Snap wide apart -> clamp right around BOTH sides of the camera lens!
      const grab = Math.sin(act2 * Math.PI);
      dropZL = THREE.MathUtils.lerp(-0.52, -0.95, pounce) - grab * 0.25;
      dropZR = THREE.MathUtils.lerp(0.52, 0.95, pounce) + grab * 0.25;
      swingXL = THREE.MathUtils.lerp(-0.95, -1.68, pounce);
      swingXR = THREE.MathUtils.lerp(-0.95, -1.68, pounce);
      elbowL = THREE.MathUtils.lerp(-0.45, -0.25, pounce);
      elbowR = THREE.MathUtils.lerp(-0.45, -0.25, pounce);
    } else {
      // Frantic shake & final slash right into the screen!
      dropZL = -0.92 + pulse * 0.12;
      dropZR = 0.92 - pulse * 0.12;
      swingXL = -1.68 + jitter * 0.18;
      swingXR = -1.68 - jitter * 0.18;
      elbowL = -0.22;
      elbowR = -0.22;
    }

    setArmCharPose(upperArmL, baseQ.upperArmL, dropZL, swingXL, 0);
    setArmCharPose(upperArmR, baseQ.upperArmR, dropZR, swingXR, 0);
    setForearmPose(foreArmL, baseQ.foreArmL, elbowL, -0.18);
    setForearmPose(foreArmR, baseQ.foreArmR, elbowR, 0.18);
    applyFingerCurl(fingerBonesL, 0.98, true);
    applyFingerCurl(fingerBonesR, 0.98, false);

    // Aggressive scorpion whip tail lashing over her back during jumpscare!
    stepTailPhysics(0.016, totalTime, 7.0, Math.sin(totalTime * 14) * 5.2, 2.0);
  };

  const getHeadWorldPosition = (out: THREE.Vector3): boolean => {
    if (head) {
      wrapper.updateMatrixWorld(true);
      head.getWorldPosition(out);
      return true;
    }
    wrapper.getWorldPosition(out);
    out.y += variant === 'demon' ? 2.4 : 1.5;
    return false;
  };

  updatePose({
    dt: 0,
    speed: 0,
    turnRate: 0,
    mood: variant === 'princess' ? 'calm' : 'demon_hunt',
    totalTime: 0,
    attackAnim: 0,
  });

  // Ground shoes cleanly at y = 0 (and store exact baseline offset so vertical bounces never drift!)
  wrapper.updateMatrixWorld(true);
  const bbox = new THREE.Box3().setFromObject(root);
  if (Number.isFinite(bbox.min.y)) {
    groundOffsetY = -THREE.MathUtils.clamp(bbox.min.y, -0.45, 0.45);
    root.position.y = groundOffsetY;
  }

  return {
    variant,
    group: wrapper,
    updatePose,
    updateJumpscarePose,
    getHeadWorldPosition,
    setExpression,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      createdMats.forEach((m) => m.dispose());
      disposableTexs.forEach((t) => t.dispose());
    },
  };
}

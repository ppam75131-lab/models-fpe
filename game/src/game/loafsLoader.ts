import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  activateFaceDecalMorphs,
  applyFaceDecalMaterialSettings,
  applyPupilMaterialSettings,
  isHeadPupilMesh,
  shouldHidePupilsForEye,
} from './faceMorph';

export type LoafId = 'circle_loaf' | 'thavel_loaf' | 'bloomie_loaf';

export interface LoafAnimInput {
  dt: number;
  isMoving: boolean;
  hopPhase: number; // advances smoothly during movement/idle hops
  hopHeight: number; // vertical arc height in meters (>= 0)
  squashY: number; // 0.78..1.18 vertical squash/stretch factor
  excitedTimer: number; // > 0 when player is close or tossed paper
  curiousLook: number; // -1..1 gentle idle head look/tilt
  totalTime: number;
}

export interface LoafRigController {
  group: THREE.Group;
  updatePose: (inp: LoafAnimInput) => void;
  dispose: () => void;
}

function normKey(name: string): string {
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
    basic.opacity = src.opacity ?? 0.75;
  }

  return basic;
}

interface LoafConfig {
  id: LoafId;
  url: string;
  groupName: string;
  scale: number;
  calmEye: string;
  calmMouth: string;
  curiousEye: string;
  curiousMouth: string;
  excitedEye: string;
  excitedMouth: string;
}

const LOAF_CONFIGS: Record<LoafId, LoafConfig> = {
  circle_loaf: {
    id: 'circle_loaf',
    url: '/models/miss_circle_loaf.glb',
    groupName: 'MissCircleLoaf3D',
    scale: 0.7,
    calmEye: 'default',
    calmMouth: 'meow',
    curiousEye: 'open',
    curiousMouth: 'mewopen',
    excitedEye: 'xd',
    excitedMouth: 'happysquishopen',
  },
  thavel_loaf: {
    id: 'thavel_loaf',
    url: '/models/miss_thavel_loaf.glb',
    groupName: 'MissThavelLoaf3D',
    scale: 0.68,
    calmEye: 'default',
    calmMouth: 'smilechill',
    curiousEye: 'glee',
    curiousMouth: 'happy',
    excitedEye: 'xd',
    excitedMouth: 'grinopen',
  },
  bloomie_loaf: {
    id: 'bloomie_loaf',
    url: '/models/miss_bloomie_loaf.glb',
    groupName: 'MissBloomieLoaf3D',
    scale: 0.66,
    calmEye: 'default',
    calmMouth: 'smile',
    curiousEye: 'open',
    curiousMouth: 'smug',
    excitedEye: 'xd',
    excitedMouth: 'happyopen',
  },
};

// Shared procedural soft ground shadow under each hopping loaf
function createLoafShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(0,0,0,0.48)');
    grad.addColorStop(0.6, 'rgba(0,0,0,0.22)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export async function loadLoafModel(id: LoafId): Promise<LoafRigController> {
  const cfg = LOAF_CONFIGS[id];
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(cfg.url);
  const root = gltf.scene;

  const wrapper = new THREE.Group();
  wrapper.name = cfg.groupName;
  wrapper.add(root);

  const eyeMeshes = new Map<string, THREE.Object3D[]>();
  const mouthMeshes = new Map<string, THREE.Object3D[]>();
  const pupilMeshes: THREE.Object3D[] = [];
  const createdMats: THREE.Material[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableTexs: THREE.Texture[] = [];
  const seenTex = new Set<THREE.Texture>();

  // Index skeleton bones first so bones sharing a name with mesh nodes never collide
  const bonesExact = new Map<string, THREE.Object3D>();
  const bonesNorm = new Map<string, THREE.Object3D>();
  root.traverse((obj) => {
    const sm = obj as THREE.SkinnedMesh;
    if (sm.isSkinnedMesh && sm.skeleton) {
      for (const b of sm.skeleton.bones) {
        if (!b.name) continue;
        if (!bonesExact.has(b.name)) bonesExact.set(b.name, b);
        const nk = normKey(b.name);
        if (!bonesNorm.has(nk)) bonesNorm.set(nk, b);
      }
    }
  });
  root.traverse((obj) => {
    if (obj.name && !(obj as THREE.Mesh).isMesh) {
      if (!bonesExact.has(obj.name)) bonesExact.set(obj.name, obj);
      const nk = normKey(obj.name);
      if (!bonesNorm.has(nk)) bonesNorm.set(nk, obj);
    }
  });

  const getBone = (...names: string[]): THREE.Object3D | null => {
    for (const nm of names) {
      const ex = bonesExact.get(nm);
      if (ex) return ex;
    }
    for (const nm of names) {
      const nk = bonesNorm.get(normKey(nm));
      if (nk) return nk;
    }
    return null;
  };

  const baseBone = getBone('base');
  const headBone = getBone('head');
  const armL = getBone('armL', 'loafhandL', 'handL');
  const armR = getBone('handR', 'loafhandR', 'Loafhand');
  const earL = getBone('hornL', 'leavesL', 'catearL');
  const earR = getBone('hornR', 'leavesR', 'catearR');
  const tail0 = getBone('tail');
  const tail1 = getBone('tail001', 'tail.001');

  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.frustumCulled = false;
    disposableGeos.push(mesh.geometry);

    const parentName = (mesh.parent?.name || '').toLowerCase();
    const objName = mesh.name.toLowerCase();
    const isEye = parentName === 'eyes' || objName.startsWith('eyes');
    const isMouth = parentName === 'mouths' || objName.startsWith('mouths');
    const isPupil = isHeadPupilMesh(mesh);
    const isFaceDecal = isEye || isMouth;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const primaryMatKey = normKey(mats[0]?.name || mesh.name);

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
    const eKey = normKey(eyeName);
    const mKey = normKey(mouthName);

    if (eKey !== currentEye) {
      currentEye = eKey;
      const hasExact = eyeMeshes.has(eKey);
      const fallback = eyeMeshes.has('default')
        ? 'default'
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
        : Array.from(mouthMeshes.keys())[0];
      mouthMeshes.forEach((objs, key) => {
        const show = hasExact ? key === mKey : key === fallback;
        objs.forEach((o) => {
          o.visible = show;
        });
      });
    }
  };
  setExpression(cfg.calmEye, cfg.calmMouth);

  // Scale loaf & ground bottom flush to y = 0
  root.scale.setScalar(cfg.scale);
  wrapper.updateMatrixWorld(true);
  const bbox = new THREE.Box3().setFromObject(root);
  const restRootY = Number.isFinite(bbox.min.y)
    ? -THREE.MathUtils.clamp(bbox.min.y, -0.35, 0.35)
    : 0;
  root.position.y = restRootY;

  // Ground contact shadow stays glued to floor while loaf hops upward
  const shadowGeo = new THREE.PlaneGeometry(0.92, 0.92);
  let shadowTex: THREE.CanvasTexture | null = null;
  let shadowMat: THREE.MeshBasicMaterial;
  if (typeof document !== 'undefined') {
    shadowTex = createLoafShadowTexture();
    disposableTexs.push(shadowTex);
    shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
  } else {
    shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
  }
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.022;
  wrapper.add(shadowMesh);
  disposableGeos.push(shadowGeo);
  createdMats.push(shadowMat);

  const saveQ = (o: THREE.Object3D | null) => (o ? o.quaternion.clone() : new THREE.Quaternion());
  const baseQ = {
    base: saveQ(baseBone),
    head: saveQ(headBone),
    armL: saveQ(armL),
    armR: saveQ(armR),
    earL: saveQ(earL),
    earR: saveQ(earR),
    tail0: saveQ(tail0),
    tail1: saveQ(tail1),
  };
  const baseArmScale = baseBone ? baseBone.scale.clone() : new THREE.Vector3(1, 1, 1);

  const _q = new THREE.Quaternion();
  const _euler = new THREE.Euler(0, 0, 0, 'XYZ');
  const applyEuler = (
    bone: THREE.Object3D | null,
    restQ: THREE.Quaternion,
    rx: number,
    ry: number,
    rz: number,
  ) => {
    if (!bone) return;
    _euler.set(rx, ry, rz, 'XYZ');
    _q.setFromEuler(_euler);
    bone.quaternion.copy(restQ).multiply(_q);
  };

  let blinkTimer = 2.1 + Math.random() * 2.5;
  let blinkActive = 0;

  const updatePose = (inp: LoafAnimInput): void => {
    const safeDt = Math.min(0.05, Math.max(0, inp.dt));
    const hopY = Math.max(0, inp.hopHeight);
    const squashY = THREE.MathUtils.clamp(inp.squashY, 0.76, 1.2);
    const squashXZ = 1 / Math.sqrt(squashY);

    // Blinking & cute reactions
    if (inp.excitedTimer <= 0.05) {
      if (blinkActive > 0) {
        blinkActive -= safeDt;
      } else {
        blinkTimer -= safeDt;
        if (blinkTimer <= 0) {
          blinkActive = 0.13;
          blinkTimer = 2.2 + Math.random() * 2.6;
        }
      }
    } else {
      blinkActive = 0;
    }

    if (inp.excitedTimer > 0.05) {
      setExpression(cfg.excitedEye, cfg.excitedMouth);
    } else if (!inp.isMoving && Math.abs(inp.curiousLook) > 0.35) {
      setExpression(blinkActive > 0 ? 'blink' : cfg.curiousEye, cfg.curiousMouth);
    } else {
      setExpression(blinkActive > 0 ? 'blink' : cfg.calmEye, cfg.calmMouth);
    }

    // Parabolic hop vertical translation + squash & stretch
    root.position.y = restRootY + hopY;
    const airFactor = THREE.MathUtils.clamp(hopY / 0.35, 0, 1);

    // Pitch nose up gently on jump rise, tilt sideways slightly with each hop
    const hopCos = Math.cos(inp.hopPhase);
    const pitchTilt = inp.isMoving ? -hopCos * 0.18 * airFactor : 0;
    const waddleRoll = inp.isMoving ? Math.sin(inp.hopPhase * 0.5) * 0.09 : Math.sin(inp.totalTime * 2.2) * 0.02;
    root.rotation.set(pitchTilt, 0, waddleRoll);

    if (baseBone) {
      baseBone.scale.set(
        baseArmScale.x * squashXZ,
        baseArmScale.y * squashY,
        baseArmScale.z * squashXZ,
      );
    }

    // Ground shadow scales down cleanly as loaf jumps into the air
    const shScale = Math.max(0.55, 1 - hopY * 0.72) * squashXZ;
    shadowMesh.scale.setScalar(shScale);

    // Head bob & curious cat-like tilt
    const headPitch =
      (squashY < 0.96 ? (1 - squashY) * 0.85 : -airFactor * 0.16) +
      Math.sin(inp.totalTime * 3.0) * 0.03;
    const headYaw = !inp.isMoving ? inp.curiousLook * 0.32 : Math.sin(inp.hopPhase * 0.5) * 0.08;
    const headTiltZ = !inp.isMoving
      ? inp.curiousLook * 0.24
      : Math.sin(inp.hopPhase * 0.5) * 0.07;
    applyEuler(headBone, baseQ.head, headPitch, headYaw, headTiltZ);

    // Stubby paws paddle happily upward/forward in sync with bounce!
    const pawWave = airFactor * 0.36 + (inp.excitedTimer > 0 ? Math.sin(inp.totalTime * 18) * 0.25 : 0);
    applyEuler(armL, baseQ.armL, pawWave, 0, 0);
    applyEuler(armR, baseQ.armR, pawWave * 0.85, 0, 0);

    // Ears / horns / leaves & tail wiggle
    const earFlop = airFactor * 0.18 + Math.sin(inp.totalTime * 4.2) * 0.04;
    applyEuler(earL, baseQ.earL, -earFlop * 0.5, 0, earFlop);
    applyEuler(earR, baseQ.earR, -earFlop * 0.5, 0, -earFlop);

    if (tail0) applyEuler(tail0, baseQ.tail0, airFactor * 0.25, Math.sin(inp.totalTime * 5.2) * 0.24, 0);
    if (tail1) applyEuler(tail1, baseQ.tail1, airFactor * 0.35, Math.cos(inp.totalTime * 5.2) * 0.28, 0);
  };

  updatePose({
    dt: 0,
    isMoving: false,
    hopPhase: 0,
    hopHeight: 0,
    squashY: 1,
    excitedTimer: 0,
    curiousLook: 0,
    totalTime: 0,
  });

  return {
    group: wrapper,
    updatePose,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      createdMats.forEach((m) => m.dispose());
      disposableTexs.forEach((t) => t.dispose());
    },
  };
}

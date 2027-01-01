import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { EnemyState } from './types';
import {
  activateFaceDecalMorphs,
  applyFaceDecalMaterialSettings,
  applyPupilMaterialSettings,
  isHeadPupilMesh,
  shouldHidePupilsForEye,
} from './faceMorph';

export type HostileTeacherId = 'circle' | 'thavel' | 'bloomie';

export interface TeacherAnimInput {
  dt: number;
  speed: number;
  state: EnemyState;
  totalTime: number;
  attackAnim: number; // 1 -> 0 strike progress
  behaviorMode?: string;
  angerLevel?: number;
}

export interface TeacherRigController {
  group: THREE.Group;
  updatePose: (inp: TeacherAnimInput) => void;
  updateJumpscarePose: (progress: number, totalTime: number) => void;
  getHeadWorldPosition: (out: THREE.Vector3) => boolean;
  setExpression: (eyeName: string, mouthName: string) => void;
  dispose: () => void;
}

interface SkirtBoneMeta {
  bone: THREE.Object3D;
  baseQ: THREE.Quaternion;
  nx: number;
  nz: number;
}

function normalizeMatKey(name: string): string {
  return name.toLowerCase().trim();
}

function normBoneKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Keep exact Blender/glTF unlit colors and Side flags (FrontSide outlines!) without ACES washout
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

interface TeacherConfig {
  id: HostileTeacherId;
  url: string;
  groupName: string;
  scale: number;
  walkRate: number;
  chaseRate: number;
  forwardLeanWalk: number;
  forwardLeanChase: number;
  zDownL: number;
  zDownR: number;
  defaultEye: string;
  defaultMouth: string;
  alertEye: string;
  alertMouth: string;
  chaseEye: string;
  chaseMouth: string;
  attackEye: string;
  attackMouth: string;
  distractedEye: string;
  distractedMouth: string;
}

const TEACHER_CONFIGS: Record<HostileTeacherId, TeacherConfig> = {
  circle: {
    id: 'circle',
    url: '/models/miss_circle.glb',
    groupName: 'MissCircle3DRoot',
    scale: 1.12, // 2.98m -> ~3.34m towering inside 4.2m corridors
    walkRate: 5.2,
    chaseRate: 9.4,
    forwardLeanWalk: 0.06,
    forwardLeanChase: 0.25,
    zDownL: -1.32, // clears massive compass spike cleanly beside hip
    zDownR: 1.36,
    defaultEye: 'default',
    defaultMouth: 'frown',
    alertEye: 'annoyed',
    alertMouth: 'grr',
    chaseEye: 'angry2',
    chaseMouth: 'sharpestteeth',
    attackEye: 'angry3',
    attackMouth: 'creepyopen',
    distractedEye: 'XD',
    distractedMouth: 'happyopen2',
  },
  thavel: {
    id: 'thavel',
    url: '/models/miss_thavel.glb',
    groupName: 'MissThavel3DRoot',
    scale: 1.38, // 2.52m -> ~3.48m apex predator silhouette
    walkRate: 5.4,
    chaseRate: 10.2,
    forwardLeanWalk: 0.08,
    forwardLeanChase: 0.34,
    zDownL: -1.36,
    zDownR: 1.36,
    defaultEye: 'default',
    defaultMouth: 'smilechill',
    alertEye: 'stare',
    alertMouth: 'grr',
    chaseEye: 'stare2',
    chaseMouth: 'sharpersmileopen',
    attackEye: 'angry3',
    attackMouth: 'yap',
    distractedEye: 'glee',
    distractedMouth: 'happy',
  },
  bloomie: {
    id: 'bloomie',
    url: '/models/miss_bloomie.glb',
    groupName: 'MissBloomie3DRoot',
    scale: 1.26, // 2.19m -> ~2.76m compact rapid acoustic hunter
    walkRate: 6.2,
    chaseRate: 11.4,
    forwardLeanWalk: 0.06,
    forwardLeanChase: 0.28,
    zDownL: -1.34, // box-cutter left arm
    zDownR: 1.36,
    defaultEye: 'default',
    defaultMouth: 'smile',
    alertEye: 'angry',
    alertMouth: 'grr',
    chaseEye: 'deathstare2',
    chaseMouth: 'grropen',
    attackEye: 'deathstare3',
    attackMouth: 'snaketongue',
    distractedEye: 'open',
    distractedMouth: 'happyopen',
  },
};

export async function loadTeacherModel(id: HostileTeacherId): Promise<TeacherRigController> {
  const cfg = TEACHER_CONFIGS[id];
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

  // Index skeleton bones strictly from SkinnedMesh.skeleton.bones first so bones sharing
  // a name with a mesh (head/mouth/eyes) never collide!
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

  // Resolve bones across all 3 rig naming variants cleanly
  const pelvis = getBone('pelvis');
  const tummy = getBone('tummy');
  const chest = getBone('chest');
  const neck = getBone('neck');
  const head = getBone('head');

  // Miss Circle uses shoulderL001 -> armL; Thavel & Bloomie use upperarmL -> lowerarmL
  const upperArmL = getBone('upperarmL', 'upperarm.L', 'shoulderL001', 'shoulder.L.001');
  const upperArmR = getBone('upperarmR', 'upperarm.R', 'shoulderR001', 'shoulder.R.001');
  const foreArmL = getBone('lowerarmL', 'lowerarm.L', 'forearmL', 'forearm.L', 'armL', 'arm.L');
  const foreArmR = getBone('lowerarmR', 'lowerarm.R', 'forearmR', 'forearm.R', 'armR', 'arm.R');
  const handL = getBone('handL', 'hand.L');
  const handR = getBone('handR', 'hand.R');

  // Legs & knees (Thavel: legL -> ankleL; Circle: thighL -> ankleL; Bloomie: thighL -> legL)
  const thighL = id === 'thavel' ? getBone('legL', 'leg.L') : getBone('thighL', 'thigh.L');
  const thighR = id === 'thavel' ? getBone('legR', 'leg.R') : getBone('thighR', 'thigh.R');
  const kneeL =
    id === 'bloomie' ? getBone('legL', 'leg.L') : getBone('ankleL', 'ankle.L');
  const kneeR =
    id === 'bloomie' ? getBone('legR', 'leg.R') : getBone('ankleR', 'ankle.R');

  // Signature accessories (tails, horns, antlers, cat ears, blade)
  const bladeBone = getBone('blade');
  const tail0 = getBone('tail');
  const tail1 = getBone('tail001', 'tail.001');
  const earL = getBone('catearL', 'catear.L', 'leavesL', 'leaves.L');
  const earR = getBone('catearR', 'catear.R', 'leavesR', 'leaves.R');

  // Preserve original unlit materials + inverted-hull outlines + collect stacked expression layers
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
      const fallback = mouthMeshes.has('frown')
        ? 'frown'
        : mouthMeshes.has('smile')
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
  setExpression(cfg.defaultEye, cfg.defaultMouth);

  // Collect skirt root panels automatically with radial outward flare directions
  root.updateMatrixWorld(true);
  const skirtBones: SkirtBoneMeta[] = [];
  if (pelvis) {
    const pp = new THREE.Vector3();
    const sp = new THREE.Vector3();
    pelvis.getWorldPosition(pp);
    for (const child of pelvis.children) {
      if (/^skirt/i.test(child.name)) {
        child.getWorldPosition(sp);
        const dx = sp.x - pp.x;
        const dz = sp.z - pp.z;
        const len = Math.hypot(dx, dz) || 1;
        skirtBones.push({
          bone: child,
          baseQ: child.quaternion.clone(),
          nx: dx / len,
          nz: dz / len,
        });
      }
    }
  }

  root.scale.setScalar(cfg.scale);

  // Cache rest quaternions & pelvis vertical origin
  const saveQuat = (o: THREE.Object3D | null) => (o ? o.quaternion.clone() : new THREE.Quaternion());
  const baseQ = {
    pelvis: saveQuat(pelvis),
    tummy: saveQuat(tummy),
    chest: saveQuat(chest),
    neck: saveQuat(neck),
    head: saveQuat(head),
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
    blade: saveQuat(bladeBone),
    tail0: saveQuat(tail0),
    tail1: saveQuat(tail1),
    earL: saveQuat(earL),
    earR: saveQuat(earR),
  };
  const basePelvisPos = pelvis ? pelvis.position.clone() : new THREE.Vector3();
  const baseTummyPos = tummy ? tummy.position.clone() : new THREE.Vector3();

  // Zero-GC reusable temporaries
  const _axisX = new THREE.Vector3(1, 0, 0);
  const _axisZ = new THREE.Vector3(0, 0, 1);
  const _localAxis = new THREE.Vector3();
  const _parentWorldQ = new THREE.Quaternion();
  const _rootWorldQ = new THREE.Quaternion();
  const _qLocal = new THREE.Quaternion();
  const _qWorldSwing = new THREE.Quaternion();
  const _euler = new THREE.Euler(0, 0, 0, 'XYZ');

  const applyLocalX = (bone: THREE.Object3D | null, base: THREE.Quaternion, rx: number) => {
    if (!bone) return;
    _qLocal.setFromAxisAngle(_axisX, rx);
    bone.quaternion.copy(base).multiply(_qLocal);
  };

  const applyEuler = (
    bone: THREE.Object3D | null,
    base: THREE.Quaternion,
    rx: number,
    ry: number,
    rz: number,
  ) => {
    if (!bone) return;
    _euler.set(rx, ry, rz, 'XYZ');
    _qLocal.setFromEuler(_euler);
    bone.quaternion.copy(base).multiply(_qLocal);
  };

  // Lower an arm cleanly from T-pose around local Z, then swing/bend strictly around
  // the CHARACTER's own local X axis (or outward Z spread), so yaw turning NEVER bends arms sideways!
  const poseArmWorldSwing = (
    bone: THREE.Object3D | null,
    base: THREE.Quaternion,
    zDown: number,
    charXSwing: number,
    extraLocalZ = 0,
  ) => {
    if (!bone) return;
    _qLocal.setFromAxisAngle(_axisZ, zDown + extraLocalZ);
    bone.quaternion.copy(base).multiply(_qLocal);

    if (Math.abs(charXSwing) > 0.0001 && bone.parent) {
      bone.parent.updateWorldMatrix(true, false);
      bone.parent.getWorldQuaternion(_parentWorldQ);
      _localAxis.copy(_axisX).applyQuaternion(_rootWorldQ).applyQuaternion(_parentWorldQ.invert());
      _qWorldSwing.setFromAxisAngle(_localAxis, charXSwing);
      bone.quaternion.premultiply(_qWorldSwing);
    }
  };

  let walkPhase = Math.random() * Math.PI * 2;
  let moveBlend = 0;
  let chaseBlend = 0;
  let blinkTimer = 2.4 + Math.random() * 2.5;
  let blinkActive = 0;

  const updatePose = (inp: TeacherAnimInput): void => {
    const safeDt = Math.min(0.05, Math.max(0, inp.dt));
    const isMoving = inp.speed > 0.14;
    const isChase = inp.state === 'CHASE';
    const isAlert = inp.state === 'INVESTIGATE' || inp.state === 'SEARCH';
    const isStalk = inp.behaviorMode === 'stalk';
    const atk = THREE.MathUtils.clamp(inp.attackAnim, 0, 1);

    const isDistracted = inp.behaviorMode === 'distracted';
    const anger = Math.max(0, inp.angerLevel ?? 0);

    const rate = isMoving
      ? (isChase ? cfg.chaseRate : cfg.walkRate * (1 + anger * 0.14))
      : 1.5;
    walkPhase += safeDt * rate;

    const k = safeDt > 0 ? 11 : 999;
    const kChase = safeDt > 0 ? 9 : 999;
    moveBlend = THREE.MathUtils.damp(moveBlend, isMoving ? 1 : 0, k, Math.max(safeDt, 0.016));
    chaseBlend = THREE.MathUtils.damp(chaseBlend, isChase ? 1 : 0, kChase, Math.max(safeDt, 0.016));

    // Periodic blink when patrolling calmly
    if (!isChase && anger === 0 && atk <= 0.05) {
      if (blinkActive > 0) {
        blinkActive -= safeDt;
      } else {
        blinkTimer -= safeDt;
        if (blinkTimer <= 0) {
          blinkActive = 0.13;
          blinkTimer = 2.8 + Math.random() * 2.8;
        }
      }
    } else {
      blinkActive = 0;
    }

    if (atk > 0.12) {
      setExpression(cfg.attackEye, cfg.attackMouth);
    } else if (isDistracted) {
      if (id === 'circle') {
        const beatAlt = Math.floor(inp.totalTime * 2.4) % 3;
        setExpression(
          beatAlt === 1 ? 'open' : 'XD',
          beatAlt === 2 ? 'meow3' : beatAlt === 1 ? 'happysquishopen' : 'happyopen2',
        );
      } else {
        setExpression(cfg.distractedEye, cfg.distractedMouth);
      }
    } else if (isChase) {
      setExpression(cfg.chaseEye, cfg.chaseMouth);
    } else if (isAlert || isStalk) {
      setExpression(anger >= 2 ? cfg.chaseEye : cfg.alertEye, anger >= 2 ? cfg.chaseMouth : cfg.alertMouth);
    } else if (anger >= 2) {
      setExpression(cfg.chaseEye, cfg.chaseMouth);
    } else if (anger >= 1) {
      setExpression(cfg.alertEye, cfg.alertMouth);
    } else {
      setExpression(blinkActive > 0 ? 'blink' : cfg.defaultEye, cfg.defaultMouth);
    }

    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);
    const breath = Math.sin(inp.totalTime * 2.0) * 0.024;

    // Compute strike curve: windup (atk: 1 -> 0.62) -> snap slash/slam (0.62 -> 0)
    let atkWindup = 0;
    let atkStrike = 0;
    if (atk > 0.001) {
      if (atk > 0.62) {
        atkWindup = 1 - (atk - 0.62) / 0.38; // 0 -> 1 during wind-up
      } else {
        const p = 1 - atk / 0.62; // 0 -> 1 during fast slash
        atkWindup = Math.max(0, 1 - p * 2.4);
        atkStrike = Math.sin(Math.min(1, p * 1.15) * Math.PI);
      }
    }

    // 1. Pelvis & tummy bounce + lateral weight shift (keep feet grounded at idle)
    const sambaBeat = inp.totalTime * 7.4;
    const sambaHalf = inp.totalTime * 3.7;
    const sambaDouble = inp.totalTime * 14.8;
    const isCircleOreoDance = isDistracted && id === 'circle';

    const bobAmp = isChase ? 0.062 : 0.032;
    const bounce = isCircleOreoDance
      ? -Math.abs(Math.sin(sambaBeat)) * 0.088 + Math.sin(sambaDouble) * 0.015
      : isMoving
        ? Math.abs(s) * bobAmp * moveBlend
        : Math.sin(inp.totalTime * 1.8) * 0.007;
    const crouchStalk = isStalk ? -0.14 : -chaseBlend * 0.07;
    const swayX = isCircleOreoDance
      ? Math.sin(sambaHalf) * 0.082
      : isMoving
        ? c * 0.016 * moveBlend
        : 0;

    if (pelvis) {
      pelvis.position.set(basePelvisPos.x + swayX, basePelvisPos.y + bounce + crouchStalk, basePelvisPos.z);
    }
    if (tummy) {
      tummy.position.set(baseTummyPos.x + swayX, baseTummyPos.y + bounce + crouchStalk, baseTummyPos.z);
    }

    // 2. Torso pitch/twist + Head tracking (verified: chest +X leans FORWARD +Z!)
    const walkPitch =
      THREE.MathUtils.lerp(cfg.forwardLeanWalk + anger * 0.045, cfg.forwardLeanChase, chaseBlend) *
      moveBlend;
    const attackPitch = -atkWindup * 0.22 + atkStrike * 0.34;
    const sambaTorsoPitch = isCircleOreoDance ? 0.08 + Math.abs(Math.sin(sambaBeat)) * 0.07 : 0;
    const torsoPitch = walkPitch + (isStalk ? 0.24 : 0) + attackPitch + breath + sambaTorsoPitch;

    const walkTwist = isMoving ? s * (isChase ? 0.14 : 0.07) * moveBlend : 0;
    const attackTwist =
      id === 'circle' || id === 'bloomie'
        ? atkWindup * 0.42 - atkStrike * 0.56 // wind left shoulder back, slam forward/right!
        : atkWindup * 0.18 - atkStrike * 0.25;
    const sambaTwist = isCircleOreoDance ? Math.sin(sambaHalf) * 0.26 : 0;
    const sambaRoll = isCircleOreoDance ? -Math.sin(sambaHalf) * 0.15 : 0;
    applyEuler(
      chest,
      baseQ.chest,
      torsoPitch,
      walkTwist + attackTwist + sambaTwist,
      (isMoving ? c * 0.025 * moveBlend : 0) + sambaRoll,
    );

    const munchNod = isDistracted ? Math.abs(Math.sin(sambaBeat)) * 0.14 : 0;
    const headPitch = isCircleOreoDance
      ? -0.04 + munchNod
      : isDistracted
        ? 0.08 + munchNod
        : -torsoPitch * 0.52 + (isChase ? -0.06 : Math.sin(inp.totalTime * 1.3) * 0.028);
    const headYaw = isCircleOreoDance
      ? Math.sin(sambaHalf) * 0.24
      : isDistracted
        ? Math.sin(inp.totalTime * 2.2) * 0.18
        : isAlert && !isMoving
          ? Math.sin(inp.totalTime * 2.5) * 0.26
          : (isMoving ? -walkTwist * 0.55 : Math.sin(inp.totalTime * 0.9) * 0.07) - attackTwist * 0.45;
    const headRoll = isCircleOreoDance
      ? Math.sin(sambaHalf) * 0.26
      : isDistracted
        ? Math.sin(inp.totalTime * 3.1) * 0.14
        : isStalk
          ? 0.18
          : isChase
            ? Math.sin(inp.totalTime * 7.2) * 0.065
            : 0;
    applyEuler(head, baseQ.head, headPitch, headYaw, headRoll);

    // 3. Legs & Knees (verified on ALL 3 GLBs: thigh -X swings FORWARD +Z; knee +X bends shin BACK -Z!)
    const legAmp = THREE.MathUtils.lerp(0.46, isChase ? 0.68 : 0.54, chaseBlend) * moveBlend;
    const baseStalkThigh = isStalk ? -0.25 : 0;
    const baseStalkKnee = isStalk ? 0.35 : 0;

    if (isCircleOreoDance) {
      // Uma Samba rapid alternating knee-bends & happy step-taps
      const stepWave = Math.sin(sambaBeat);
      const stepL = Math.max(0, stepWave);
      const stepR = Math.max(0, -stepWave);
      applyLocalX(thighL, baseQ.thighL, -0.24 - stepL * 0.38);
      applyLocalX(thighR, baseQ.thighR, -0.24 - stepR * 0.38);
      applyLocalX(kneeL, baseQ.kneeL, 0.36 + stepL * 0.54);
      applyLocalX(kneeR, baseQ.kneeR, 0.36 + stepR * 0.54);
    } else {
      // Notice -s * legAmp: when s > 0 -> thighL rotates -X (Left leg FORWARD), thighR rotates +X (Right leg BACK)
      applyLocalX(thighL, baseQ.thighL, -s * legAmp + baseStalkThigh);
      applyLocalX(thighR, baseQ.thighR, s * legAmp + baseStalkThigh);

      const kneeBendL = Math.max(0, s) * legAmp * (isChase ? 0.85 : 0.62) + baseStalkKnee;
      const kneeBendR = Math.max(0, -s) * legAmp * (isChase ? 0.85 : 0.62) + baseStalkKnee;
      applyLocalX(kneeL, baseQ.kneeL, kneeBendL);
      applyLocalX(kneeR, baseQ.kneeR, kneeBendR);
    }

    // 4. Skirt dynamic radial flare (never clips thighs during walk, sprint, or samba dance!)
    if (skirtBones.length > 0) {
      const skirtFlare = isCircleOreoDance
        ? 0.24 + Math.abs(Math.sin(sambaBeat)) * 0.16
        : THREE.MathUtils.lerp(0.04, isChase ? 0.32 : 0.18, moveBlend) + (isStalk ? 0.14 : 0);
      const stridePush = isCircleOreoDance ? skirtFlare : Math.abs(s) * skirtFlare;
      for (let i = 0; i < skirtBones.length; i++) {
        const sb = skirtBones[i];
        const dirFlare =
          stridePush +
          (sb.nz > 0.2 ? Math.max(0, Math.abs(s)) * 0.08 * moveBlend : 0) +
          (isCircleOreoDance ? sb.nx * Math.sin(sambaHalf) * 0.08 : 0);
        applyEuler(sb.bone, sb.baseQ, -sb.nx * dirFlare, 0, sb.nz * dirFlare);
      }
    }

    // 5. Lower arms from T-pose + character-local X walk/run/attack/dance animations
    const armSwingAmp = THREE.MathUtils.lerp(0.36, 0.72, chaseBlend) * moveBlend;
    let leftSwingX = s * armSwingAmp + 0.02 * breath;
    let rightSwingX = -s * armSwingAmp - 0.02 * breath;
    let leftElbowX = -(isMoving ? (isChase ? 0.68 : 0.34) * moveBlend + 0.18 : 0.18);
    let rightElbowX = -(isMoving ? (isChase ? 0.68 : 0.34) * moveBlend + 0.18 : 0.18);
    let extraZL = 0;
    let extraZR = 0;

    // Character-specific walk/chase weapon stances & Oreo Samba dance:
    if (isCircleOreoDance) {
      // Iconic 4-bar "Uma Samba" Oreo celebration dance!
      const bar = (inp.totalTime * 1.15) % 4;
      const b0 = Math.floor(bar);
      const b1 = (b0 + 1) % 4;
      const f = bar - b0;
      const blend = f * f * (3 - 2 * f);

      const getBarArms = (idx: number) => {
        if (idx === 0) {
          // Bar 1: Double-samba cheerful shoulder wave & shimmy
          const w = Math.sin(sambaBeat);
          return {
            lx: -1.08 - w * 0.34,
            rx: -1.26 + w * 0.38,
            le: -0.88,
            re: -0.96,
            zl: 0.34,
            zr: -0.36,
          };
        }
        if (idx === 1) {
          // Bar 2: Rhythmic double-clap / chest pump
          const clap = Math.pow(Math.max(0, Math.sin(sambaDouble)), 2);
          return {
            lx: -1.32 - clap * 0.36,
            rx: -1.18 - clap * 0.18,
            le: -0.84,
            re: -1.24,
            zl: 0.22,
            zr: 0.26 * clap - 0.08,
          };
        }
        if (idx === 2) {
          // Bar 3: Alternating idol arm punches up & down!
          const alt = Math.sin(sambaBeat);
          return {
            lx: -1.15 + alt * 0.54,
            rx: -1.46 - alt * 0.64,
            le: -0.72 - alt * 0.24,
            re: -0.64 + alt * 0.34,
            zl: 0.3,
            zr: -0.28,
          };
        }
        // Bar 4: High celebratory wave overhead with happy bounce
        return {
          lx: -0.88 + Math.sin(sambaBeat) * 0.3,
          rx: -2.14 + Math.sin(sambaDouble) * 0.26,
          le: -0.94,
          re: -0.62,
          zl: 0.36,
          zr: -0.32,
        };
      };

      const a0 = getBarArms(b0);
      const a1 = getBarArms(b1);
      leftSwingX = THREE.MathUtils.lerp(a0.lx, a1.lx, blend);
      rightSwingX = THREE.MathUtils.lerp(a0.rx, a1.rx, blend);
      leftElbowX = THREE.MathUtils.lerp(a0.le, a1.le, blend);
      rightElbowX = THREE.MathUtils.lerp(a0.re, a1.re, blend);
      extraZL = THREE.MathUtils.lerp(a0.zl, a1.zl, blend);
      extraZR = THREE.MathUtils.lerp(a0.zr, a1.zr, blend);
    } else if (isDistracted) {
      // Fallback distracted pose for other teachers
      rightSwingX = -1.25 + Math.sin(inp.totalTime * 6.5) * 0.12;
      rightElbowX = -1.15 + Math.sin(inp.totalTime * 6.5) * 0.15;
      leftSwingX = -0.25;
      leftElbowX = -0.45;
      extraZL = 0.12;
      extraZR = -0.1;
    } else if (id === 'circle') {
      // Left arm carries heavy giant compass slightly angled outward & bent forward
      leftSwingX = THREE.MathUtils.lerp(leftSwingX * 0.55 - 0.22, -0.78 + s * 0.18, chaseBlend);
      leftElbowX = THREE.MathUtils.lerp(-0.46, -0.66, chaseBlend);
      extraZL = 0.08; // slightly clear of side
    } else if (id === 'thavel') {
      // Apex predator thrusts clawed arms forward while hunting
      leftSwingX = THREE.MathUtils.lerp(leftSwingX, -0.76 + s * 0.32, chaseBlend);
      rightSwingX = THREE.MathUtils.lerp(rightSwingX, -0.76 - s * 0.32, chaseBlend);
      leftElbowX = THREE.MathUtils.lerp(leftElbowX, -0.58, chaseBlend);
      rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.58, chaseBlend);
    } else if (id === 'bloomie') {
      // Left box-cutter held poised back-low then lunged forward in chase
      leftSwingX = THREE.MathUtils.lerp(leftSwingX * 0.65 - 0.18, -0.62 + s * 0.25, chaseBlend);
      leftElbowX = THREE.MathUtils.lerp(-0.5, -0.72, chaseBlend);
    }

    // Attack Strike override (`attackAnim`: wind-up -> forward weapon slash/slam!)
    if (atk > 0.001) {
      const atkBlend = Math.min(1, atkWindup + atkStrike);
      if (id === 'circle') {
        // Overhead massive compass wind-up -> devastating forward slam!
        const slamArmX = -2.35 * atkWindup - 1.32 * atkStrike;
        const slamElbowX = -0.68 * atkWindup - 0.14 * atkStrike;
        leftSwingX = THREE.MathUtils.lerp(leftSwingX, slamArmX, atkBlend);
        leftElbowX = THREE.MathUtils.lerp(leftElbowX, slamElbowX, atkBlend);
        rightSwingX = THREE.MathUtils.lerp(rightSwingX, 0.35 * atkStrike - 0.45 * atkWindup, atkBlend);
      } else if (id === 'thavel') {
        // Double-claw ferocious cross-slash straight forward!
        const clawArmX = -2.15 * atkWindup - 1.38 * atkStrike;
        const clawElbowX = -0.55 * atkWindup - 0.18 * atkStrike;
        leftSwingX = THREE.MathUtils.lerp(leftSwingX, clawArmX, atkBlend);
        rightSwingX = THREE.MathUtils.lerp(rightSwingX, clawArmX, atkBlend);
        leftElbowX = THREE.MathUtils.lerp(leftElbowX, clawElbowX, atkBlend);
        rightElbowX = THREE.MathUtils.lerp(rightElbowX, clawElbowX, atkBlend);
        extraZL = (atkWindup * 0.32 - atkStrike * 0.24) * atkBlend;
        extraZR = (-atkWindup * 0.32 + atkStrike * 0.24) * atkBlend;
      } else {
        // Miss Bloomie high box-cutter wind-up -> rapid forward lunge slash!
        const slashArmX = -2.2 * atkWindup - 1.34 * atkStrike;
        const slashElbowX = -0.62 * atkWindup - 0.12 * atkStrike;
        leftSwingX = THREE.MathUtils.lerp(leftSwingX, slashArmX, atkBlend);
        leftElbowX = THREE.MathUtils.lerp(leftElbowX, slashElbowX, atkBlend);
        if (bladeBone) {
          applyEuler(bladeBone, baseQ.blade, 0, 0, -0.35 * atkStrike);
        }
      }
    } else if (bladeBone) {
      bladeBone.quaternion.copy(baseQ.blade);
    }

    // Refresh world matrix once after torso rotation, then pose arms in character-local X
    root.updateWorldMatrix(true, false);
    root.getWorldQuaternion(_rootWorldQ);

    poseArmWorldSwing(upperArmL, baseQ.upperArmL, cfg.zDownL, leftSwingX, extraZL);
    poseArmWorldSwing(upperArmR, baseQ.upperArmR, cfg.zDownR, rightSwingX, extraZR);
    poseArmWorldSwing(foreArmL, baseQ.foreArmL, 0, leftElbowX);
    poseArmWorldSwing(foreArmR, baseQ.foreArmR, 0, rightElbowX);

    // 6. Subtle secondary motion (Thavel tail/leaves, Bloomie cat ears)
    const bounceWave = Math.abs(s) * (isChase ? 0.16 : 0.08) * moveBlend + breath * 0.8;
    if (tail0) applyEuler(tail0, baseQ.tail0, bounceWave * 0.7, Math.sin(walkPhase * 0.5) * 0.16, 0);
    if (tail1) applyEuler(tail1, baseQ.tail1, bounceWave * 0.9, Math.cos(walkPhase * 0.5) * 0.18, 0);
    if (earL) applyEuler(earL, baseQ.earL, 0, 0, bounceWave * 0.45);
    if (earR) applyEuler(earR, baseQ.earR, 0, 0, -bounceWave * 0.45);
  };

  const updateJumpscarePose = (progress: number, totalTime: number): void => {
    const t = THREE.MathUtils.clamp(progress, 0, 1);
    const breath = Math.sin(totalTime * 28);

    // Clear skirt outward flare during aggressive lunge
    if (skirtBones.length > 0) {
      for (let i = 0; i < skirtBones.length; i++) {
        const sb = skirtBones[i];
        applyEuler(sb.bone, sb.baseQ, -sb.nx * 0.24, 0, sb.nz * 0.24);
      }
    }

    let chestPitch = 0.28;
    let chestYaw = 0;
    let chestRoll = 0;
    let headPitch = -0.16;
    let headYaw = 0;
    let headRoll = 0;
    let pelvisDrop = -0.06;
    let leftSwingX = -1.2;
    let rightSwingX = -1.0;
    let leftElbowX = -0.3;
    let rightElbowX = -0.4;
    let extraZL = 0;
    let extraZR = 0;

    if (id === 'circle') {
      // Miss Circle: Towering giant compass wind-up -> devastating downward slam!
      if (t < 0.24) {
        setExpression('surpriseest', 'creepyopen');
      } else {
        setExpression('angry3', t % 0.16 < 0.08 ? 'creepyopen' : 'sharpestteeth');
      }

      const windT = THREE.MathUtils.clamp(t / 0.26, 0, 1);
      const slamT = THREE.MathUtils.clamp((t - 0.26) / 0.24, 0, 1);
      const slamEase = 1 - Math.pow(1 - slamT, 3);

      pelvisDrop = -0.05 + (t < 0.26 ? 0.04 * windT : -0.12 * slamEase);
      chestPitch = 0.14 + slamEase * 0.24;
      chestYaw = 0.26 * (1 - slamEase) - 0.24 * slamEase;
      headPitch = -0.18 - slamEase * 0.06;
      headRoll = Math.sin(totalTime * 26) * 0.18 + (t < 0.26 ? -0.14 : 0.12);
      headYaw = -chestYaw * 0.55;

      // Left arm wields massive compass overhead then slams down right at the lens
      leftSwingX =
        t < 0.26
          ? THREE.MathUtils.lerp(-1.1, -2.5, windT)
          : THREE.MathUtils.lerp(-2.5, -1.28, slamEase) + breath * 0.05;
      leftElbowX =
        t < 0.26
          ? THREE.MathUtils.lerp(-0.5, -0.68, windT)
          : THREE.MathUtils.lerp(-0.68, -0.14, slamEase);
      extraZL = 0.14 - slamEase * 0.18;

      // Right hand claws forward to grab
      rightSwingX = -1.15 - slamEase * 0.25 + breath * 0.06;
      rightElbowX = -0.45 + slamEase * 0.2;
      extraZR = -0.18;
    } else if (id === 'thavel') {
      // Miss Thavel: Predator hunch -> twin clawed arms spread wide & cross-slash!
      if (t < 0.16) {
        setExpression('stare2', 'sharpersmileopen');
      } else {
        setExpression('alice', t % 0.14 < 0.07 ? 'yapblack' : 'sharpersmileopen');
      }

      const spreadT = THREE.MathUtils.clamp(t / 0.25, 0, 1);
      const slashT = THREE.MathUtils.clamp((t - 0.25) / 0.26, 0, 1);
      const slashEase = 1 - Math.pow(1 - slashT, 3);
      const postT = THREE.MathUtils.clamp((t - 0.55) / 0.45, 0, 1);

      pelvisDrop = -0.22 + slashEase * 0.1;
      chestPitch = 0.36 - slashEase * 0.06;
      chestYaw = Math.sin(totalTime * 20) * 0.08;
      headPitch = -0.26;
      headRoll = t < 0.24 ? 0.34 : Math.sin(totalTime * 34) * 0.22;

      const clawArm =
        t < 0.25
          ? THREE.MathUtils.lerp(-0.9, -1.95, spreadT)
          : THREE.MathUtils.lerp(-1.95, -1.36, slashEase) + breath * 0.06;
      const clawElbow =
        t < 0.25
          ? THREE.MathUtils.lerp(-0.4, -0.55, spreadT)
          : THREE.MathUtils.lerp(-0.55, -0.16, slashEase);
      leftSwingX = clawArm;
      rightSwingX = clawArm;
      leftElbowX = clawElbow;
      rightElbowX = clawElbow;

      const spreadOut =
        t < 0.25
          ? 0.52 * spreadT
          : THREE.MathUtils.lerp(0.52, -0.34, slashEase) + postT * 0.48 + breath * 0.05;
      extraZL = spreadOut;
      extraZR = -spreadOut;
    } else {
      // Miss Bloomie: Manic double box-cutter ambush + erratic head tilt!
      if (t < 0.14) {
        setExpression('deathstare2', 'grropen');
      } else {
        setExpression('deathstare3', t % 0.18 < 0.09 ? 'snaketongue' : 'droolopen');
      }

      // Two fast slashes peaking at ~0.28 and ~0.62
      const s1 = THREE.MathUtils.clamp((t - 0.14) / 0.22, 0, 1);
      const s2 = THREE.MathUtils.clamp((t - 0.46) / 0.24, 0, 1);
      const w1 = t < 0.14 ? t / 0.14 : Math.max(0, 1 - s1 * 2);
      const w2 = t > 0.36 && t < 0.46 ? (t - 0.36) / 0.1 : Math.max(0, 1 - s2 * 2);

      pelvisDrop = -0.08 + Math.sin(t * Math.PI * 2) * 0.07;
      chestPitch = 0.24 + (s1 > 0 ? 0.1 : 0);
      chestYaw = t < 0.4 ? 0.28 * w1 - 0.45 * Math.sin(s1 * Math.PI) : 0.25 * w2 - 0.45 * Math.sin(s2 * Math.PI);
      headPitch = -0.14;
      headRoll = -0.28 + Math.sin(totalTime * 38) * 0.14;
      headYaw = -chestYaw * 0.5;

      if (t < 0.38) {
        const slash1 = Math.sin(s1 * Math.PI);
        leftSwingX = -1.1 - w1 * 1.15 - slash1 * 0.35;
        leftElbowX = -0.55 + slash1 * 0.42;
        extraZL = 0.26 * w1 - 0.32 * slash1;
      } else {
        const slash2 = Math.sin(s2 * Math.PI);
        leftSwingX = -1.2 - w2 * 0.95 - slash2 * 0.35 + breath * 0.05;
        leftElbowX = -0.48 + slash2 * 0.38;
        extraZL = 0.3 * w2 - 0.28 * slash2;
      }

      rightSwingX = -1.1 + breath * 0.08;
      rightElbowX = -0.62;
      extraZR = -0.18;

      if (bladeBone) {
        applyEuler(bladeBone, baseQ.blade, 0, 0, -0.42);
      }
    }

    if (pelvis) {
      pelvis.position.set(basePelvisPos.x, basePelvisPos.y + pelvisDrop, basePelvisPos.z);
    }
    if (tummy) {
      tummy.position.set(baseTummyPos.x, baseTummyPos.y + pelvisDrop, baseTummyPos.z);
    }

    applyEuler(chest, baseQ.chest, chestPitch, chestYaw, chestRoll);
    applyEuler(head, baseQ.head, headPitch, headYaw, headRoll);

    // Planted aggressive stance on legs
    applyLocalX(thighL, baseQ.thighL, -0.22);
    applyLocalX(thighR, baseQ.thighR, 0.16);
    applyLocalX(kneeL, baseQ.kneeL, 0.28);
    applyLocalX(kneeR, baseQ.kneeR, 0.22);

    root.updateWorldMatrix(true, false);
    root.getWorldQuaternion(_rootWorldQ);

    poseArmWorldSwing(upperArmL, baseQ.upperArmL, cfg.zDownL, leftSwingX, extraZL);
    poseArmWorldSwing(upperArmR, baseQ.upperArmR, cfg.zDownR, rightSwingX, extraZR);
    poseArmWorldSwing(foreArmL, baseQ.foreArmL, 0, leftElbowX);
    poseArmWorldSwing(foreArmR, baseQ.foreArmR, 0, rightElbowX);

    if (tail0) applyEuler(tail0, baseQ.tail0, 0.25, Math.sin(totalTime * 18) * 0.38, 0);
    if (tail1) applyEuler(tail1, baseQ.tail1, 0.3, Math.cos(totalTime * 18) * 0.42, 0);
    if (earL) applyEuler(earL, baseQ.earL, 0, 0, Math.sin(totalTime * 42) * 0.26);
    if (earR) applyEuler(earR, baseQ.earR, 0, 0, -Math.sin(totalTime * 42) * 0.26);
  };

  const getHeadWorldPosition = (out: THREE.Vector3): boolean => {
    if (head) {
      wrapper.updateMatrixWorld(true);
      head.getWorldPosition(out);
      return true;
    }
    wrapper.getWorldPosition(out);
    out.y += 2.2;
    return false;
  };

  // Pose immediately on frame 0 so teacher NEVER appears in T-pose
  updatePose({
    dt: 0,
    speed: 0,
    state: 'PATROL',
    totalTime: 0,
    attackAnim: 0,
  });

  // Ground teacher shoes/boots flush on y = 0
  wrapper.updateMatrixWorld(true);
  const bbox = new THREE.Box3().setFromObject(root);
  if (Number.isFinite(bbox.min.y)) {
    root.position.y -= THREE.MathUtils.clamp(bbox.min.y, -0.4, 0.4);
  }

  return {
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

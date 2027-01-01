import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { AbbieAnimInput, AbbieController } from './abbieLoader';
import type { EmoteId } from './types';
import {
  activateFaceDecalMorphs,
  applyFaceDecalMaterialSettings,
  applyPupilMaterialSettings,
} from './faceMorph';
import { sampleDaiDaiKiraiPose, type DaiDaiKiraiPose } from './daiDaiKiraiEmote';
import { sampleStreetcatPose, type StreetcatPose } from './streetcatEmote';

interface BubbleBones {
  baseIK: THREE.Object3D | null;
  chest: THREE.Object3D | null;
  neck: THREE.Object3D | null;
  head: THREE.Object3D | null;
  shoulderL: THREE.Object3D | null;
  shoulderR: THREE.Object3D | null;
  upperarmL: THREE.Object3D | null;
  upperarmR: THREE.Object3D | null;
  lowerarmL: THREE.Object3D | null;
  lowerarmR: THREE.Object3D | null;
  handL: THREE.Object3D | null;
  handR: THREE.Object3D | null;
  thighL: THREE.Object3D | null;
  thighR: THREE.Object3D | null;
  ankleL: THREE.Object3D | null;
  ankleR: THREE.Object3D | null;
  footL: THREE.Object3D | null;
  footR: THREE.Object3D | null;
  skirtFront: THREE.Object3D | null;
  skirtBack: THREE.Object3D | null;
  bubbleTail: THREE.Object3D | null;
  bubbleHair: THREE.Object3D | null;
  ducky: THREE.Object3D | null;
  toothbrush: THREE.Object3D | null;
}

const FACE_MAT_KEYS = new Set([
  'bubbleeyes',
  'bubblescared',
  'bubblescared2',
  'bubblexx',
  'bubblepupils',
]);

function normalizeKey(name: string): string {
  return name.toLowerCase().trim();
}

function keepBubbleUnlitMaterial(
  mat: THREE.Material,
  isFaceDecal: boolean,
): THREE.MeshBasicMaterial {
  const src = mat as THREE.MeshBasicMaterial & THREE.MeshStandardMaterial;
  const basic = new THREE.MeshBasicMaterial({
    name: mat.name,
    map: src.map ?? null,
    color: src.color ? src.color.clone() : new THREE.Color(0xffffff),
    // Preserve glTF doubleSided flag so inverted-hull outline (`bubbleoutiline`) culls properly
    side: src.side,
    toneMapped: false,
  });

  if (basic.map) {
    basic.map.colorSpace = THREE.SRGBColorSpace;
    basic.map.anisotropy = 4;
  }

  if (isFaceDecal) {
    applyFaceDecalMaterialSettings(basic, 0.35);
    if (normalizeKey(mat.name || '') === 'bubblepupils') {
      applyPupilMaterialSettings(basic);
    }
  } else if (src.transparent && src.opacity < 0.99) {
    basic.transparent = true;
    basic.opacity = src.opacity;
  }

  return basic;
}

export async function loadBubbleModel(): Promise<AbbieController> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('/models/bubble.glb');
  const root = gltf.scene;
  // Scale Bubble (raw ~1.53m) up to ~1.80m so she aligns naturally with doors, lockers & Abbie
  root.scale.setScalar(1.18);

  const wrapper = new THREE.Group();
  wrapper.name = 'Bubble3DRoot';
  wrapper.add(root);

  const faceMats = new Map<string, THREE.MeshBasicMaterial[]>();
  const faceSingleMeshes = new Map<string, THREE.Object3D[]>();
  const createdMats: THREE.Material[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableTexs: THREE.Texture[] = [];
  const seenTex = new Set<THREE.Texture>();

  // Index skeleton bones STRICTLY from SkinnedMesh.skeleton.bones first, normalizing away `.` / `_` stripped by GLTFLoader
  const normBoneKey = (n: string) => n.toLowerCase().replace(/[._\s]/g, '');
  const bonesByName = new Map<string, THREE.Object3D>();
  root.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh && obj.skeleton) {
      for (const b of obj.skeleton.bones) {
        if (b.name) {
          const k = normBoneKey(b.name);
          if (!bonesByName.has(k)) bonesByName.set(k, b);
        }
      }
    }
  });
  const armature = root.getObjectByName('Armature');
  if (armature) {
    armature.traverse((obj) => {
      if (obj.name && !(obj instanceof THREE.Mesh)) {
        const k = normBoneKey(obj.name);
        if (!bonesByName.has(k)) bonesByName.set(k, obj);
      }
    });
  }
  const getBone = (...aliases: string[]): THREE.Object3D | null => {
    for (const a of aliases) {
      const hit = bonesByName.get(normBoneKey(a));
      if (hit) return hit;
    }
    return null;
  };

  const bones: BubbleBones = {
    baseIK: getBone('baseIK'),
    chest: getBone('chest'),
    neck: getBone('neck'),
    head: getBone('head'),
    shoulderL: getBone('shoulder.L', 'shoulderL'),
    shoulderR: getBone('shoulder.R', 'shoulderR'),
    upperarmL: getBone('upperarm.L', 'upperarmL'),
    upperarmR: getBone('upperarm.R', 'upperarmR'),
    lowerarmL: getBone('lowerarm.L', 'lowerarmL'),
    lowerarmR: getBone('lowerarm.R', 'lowerarmR'),
    handL: getBone('hand.L', 'handL'),
    handR: getBone('hand.R', 'handR'),
    thighL: getBone('thigh.L', 'thighL'),
    thighR: getBone('thigh.R', 'thighR'),
    ankleL: getBone('ankle.L', 'ankleL'),
    ankleR: getBone('ankle.R', 'ankleR'),
    footL: getBone('foot.L', 'footL'),
    footR: getBone('foot.R', 'footR'),
    skirtFront: getBone('skirtfront'),
    skirtBack: getBone('skirtback'),
    bubbleTail: getBone('bubbletail'),
    bubbleHair: getBone('bubblehair'),
    ducky: getBone('ducky'),
    toothbrush: getBone('toothbrush'),
  };

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.frustumCulled = false;
    disposableGeos.push(obj.geometry);

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    let hasFaceMat = false;
    const converted = mats.map((m) => {
      const mKey = normalizeKey(m?.name || '');
      const isFace = FACE_MAT_KEYS.has(mKey);
      if (isFace) hasFaceMat = true;
      const next = keepBubbleUnlitMaterial(m, isFace);
      createdMats.push(next);
      if (next.map && !seenTex.has(next.map)) {
        seenTex.add(next.map);
        disposableTexs.push(next.map);
      }
      if (isFace) {
        const list = faceMats.get(mKey) ?? [];
        list.push(next);
        faceMats.set(mKey, list);
        if (!Array.isArray(obj.material)) {
          const mList = faceSingleMeshes.get(mKey) ?? [];
          mList.push(obj);
          faceSingleMeshes.set(mKey, mList);
        }
      }
      return next;
    });

    if (hasFaceMat) {
      activateFaceDecalMorphs(obj, true);
    }
    obj.material = Array.isArray(obj.material) ? converted : converted[0];
  });

  // Compact held 3D flashlight in hand.R
  const flashlightProp = new THREE.Group();
  const bodyGeo = new THREE.CylinderGeometry(0.028, 0.023, 0.21, 10);
  const bodyMat = new THREE.MeshBasicMaterial({ color: 0x22252b, toneMapped: false });
  const lensGeo = new THREE.CircleGeometry(0.026, 10);
  const lensMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4, toneMapped: false });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.rotation.x = Math.PI / 2;
  const lensMesh = new THREE.Mesh(lensGeo, lensMat);
  lensMesh.position.z = 0.11;
  flashlightProp.add(bodyMesh, lensMesh);
  flashlightProp.position.set(0, 0.1, 0.05);
  if (bones.handR) {
    bones.handR.add(flashlightProp);
  }
  disposableGeos.push(bodyGeo, lensGeo);
  createdMats.push(bodyMat, lensMat);

  // Held tablet prop in hand.L
  const tabletProp = new THREE.Group();
  const tabGeo = new THREE.BoxGeometry(0.24, 0.17, 0.022);
  const tabMat = new THREE.MeshBasicMaterial({ color: 0x1e293b, toneMapped: false });
  const screenGeo = new THREE.PlaneGeometry(0.2, 0.13);
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
  const tabBody = new THREE.Mesh(tabGeo, tabMat);
  const tabScreen = new THREE.Mesh(screenGeo, screenMat);
  tabScreen.position.z = -0.013;
  tabScreen.rotation.y = Math.PI;
  tabletProp.add(tabBody, tabScreen);
  tabletProp.position.set(0.01, 0.12, 0.1);
  tabletProp.rotation.set(0.6, 0, 0);
  tabletProp.visible = false;
  if (bones.handL) {
    bones.handL.add(tabletProp);
  }
  disposableGeos.push(tabGeo, screenGeo);
  createdMats.push(tabMat, screenMat);

  let currentFace = '';
  let currentPupils = true;
  const setExpression = (eyeKey: 'bubbleeyes' | 'bubblescared' | 'bubblescared2' | 'bubblexx', showPupils: boolean) => {
    if (eyeKey === currentFace && showPupils === currentPupils) return;
    currentFace = eyeKey;
    currentPupils = showPupils;

    for (const key of ['bubbleeyes', 'bubblescared', 'bubblescared2', 'bubblexx'] as const) {
      const show = key === eyeKey;
      faceMats.get(key)?.forEach((m) => {
        m.visible = show;
      });
      faceSingleMeshes.get(key)?.forEach((o) => {
        o.visible = show;
      });
    }
    faceMats.get('bubblepupils')?.forEach((m) => {
      m.visible = showPupils;
    });
    faceSingleMeshes.get('bubblepupils')?.forEach((o) => {
      o.visible = showPupils;
    });
  };
  setExpression('bubbleeyes', true);

  // Cache rest quaternions & baseIK height
  const saveQuat = (o: THREE.Object3D | null) => (o ? o.quaternion.clone() : new THREE.Quaternion());
  const baseQ = {
    chest: saveQuat(bones.chest),
    neck: saveQuat(bones.neck),
    head: saveQuat(bones.head),
    shoulderL: saveQuat(bones.shoulderL),
    shoulderR: saveQuat(bones.shoulderR),
    upperarmL: saveQuat(bones.upperarmL),
    upperarmR: saveQuat(bones.upperarmR),
    lowerarmL: saveQuat(bones.lowerarmL),
    lowerarmR: saveQuat(bones.lowerarmR),
    thighL: saveQuat(bones.thighL),
    thighR: saveQuat(bones.thighR),
    ankleL: saveQuat(bones.ankleL),
    ankleR: saveQuat(bones.ankleR),
    footL: saveQuat(bones.footL),
    footR: saveQuat(bones.footR),
    skirtFront: saveQuat(bones.skirtFront),
    skirtBack: saveQuat(bones.skirtBack),
    bubbleTail: saveQuat(bones.bubbleTail),
    bubbleHair: saveQuat(bones.bubbleHair),
    ducky: saveQuat(bones.ducky),
    toothbrush: saveQuat(bones.toothbrush),
  };
  const baseIKPos = bones.baseIK ? bones.baseIK.position.clone() : new THREE.Vector3();

  // Reusable math temporaries
  const _axisX = new THREE.Vector3(1, 0, 0);
  const _axisY = new THREE.Vector3(0, 1, 0);
  const _axisZ = new THREE.Vector3(0, 0, 1);
  const _localAxis = new THREE.Vector3();
  const _targetDir = new THREE.Vector3();
  const _worldDir = new THREE.Vector3();
  const _parentDir = new THREE.Vector3();
  const _restDir = new THREE.Vector3();
  const _parentWorldQ = new THREE.Quaternion();
  const _invParentQ = new THREE.Quaternion();
  const _rootWorldQ = new THREE.Quaternion();
  const _qLocal = new THREE.Quaternion();
  const _qWorldSwing = new THREE.Quaternion();
  const _qAim = new THREE.Quaternion();
  const _qGoal = new THREE.Quaternion();
  const _euler = new THREE.Euler(0, 0, 0, 'XYZ');

  const applyLocalZ = (bone: THREE.Object3D | null, base: THREE.Quaternion, rz: number) => {
    if (!bone) return;
    _qLocal.setFromAxisAngle(_axisZ, rz);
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

  const poseArmWorldSwing = (
    bone: THREE.Object3D | null,
    base: THREE.Quaternion,
    zDown: number,
    charXSwing: number,
    worldZSpread = 0,
  ) => {
    if (!bone) return;
    _qLocal.setFromAxisAngle(_axisZ, zDown + worldZSpread);
    bone.quaternion.copy(base).multiply(_qLocal);

    if (Math.abs(charXSwing) > 0.0001 && bone.parent) {
      bone.parent.updateWorldMatrix(false, false);
      bone.parent.getWorldQuaternion(_parentWorldQ);
      _localAxis.copy(_axisX).applyQuaternion(_rootWorldQ).applyQuaternion(_parentWorldQ.invert());
      _qWorldSwing.setFromAxisAngle(_localAxis, charXSwing);
      bone.quaternion.premultiply(_qWorldSwing);
    }
  };

  const aimBoneInCharSpace = (
    bone: THREE.Object3D | null,
    base: THREE.Quaternion,
    tx: number,
    ty: number,
    tz: number,
    blend: number,
  ) => {
    if (!bone || !bone.parent || blend <= 0.001) return;
    _targetDir.set(tx, ty, tz);
    if (_targetDir.lengthSq() < 1e-6) return;
    _targetDir.normalize();

    bone.parent.updateWorldMatrix(true, false);
    bone.parent.getWorldQuaternion(_parentWorldQ);
    _worldDir.copy(_targetDir).applyQuaternion(_rootWorldQ);
    _parentDir.copy(_worldDir).applyQuaternion(_invParentQ.copy(_parentWorldQ).invert()).normalize();

    _restDir.copy(_axisY).applyQuaternion(base).normalize();
    _qAim.setFromUnitVectors(_restDir, _parentDir);
    _qGoal.copy(_qAim).multiply(base);
    bone.quaternion.slerp(_qGoal, Math.min(1, Math.max(0, blend)));
  };

  let walkPhase = 0;
  let moveBlend = 0;
  let crouchBlend = 0;
  let lockerBlend = 0;
  let downedBlend = 0;
  let flashlightBlend = 1;
  let tabletBlend = 0;
  let emoteBlend = 0;
  let latchedEmote: EmoteId = 'wave';

  const updatePose = (inp: AbbieAnimInput): void => {
    const dt = Math.min(0.05, Math.max(0, inp.dt));
    const isMoving = inp.speed > 0.14 && inp.posture !== 'downed';
    const isCrouch = inp.posture === 'crouching' || inp.posture === 'hiding_desk';
    const isLocker = inp.posture === 'hiding_locker';
    const isDowned = inp.posture === 'downed';
    const emoteActive =
      Boolean(inp.activeEmote) &&
      !isMoving &&
      !isCrouch &&
      !isLocker &&
      !isDowned &&
      !inp.tabletOpen;
    if (inp.activeEmote && emoteActive) {
      latchedEmote = inp.activeEmote;
    }
    const runMult = inp.sprinting ? 1.55 : isCrouch ? 0.72 : 1.0;

    walkPhase += dt * (isMoving ? 6.8 * runMult : 1.6);

    const dampK = dt > 0 ? 11 : 999;
    moveBlend = THREE.MathUtils.damp(moveBlend, isMoving ? 1 : 0, dampK, Math.max(dt, 0.016));
    crouchBlend = THREE.MathUtils.damp(crouchBlend, isCrouch ? 1 : 0, dampK, Math.max(dt, 0.016));
    lockerBlend = THREE.MathUtils.damp(lockerBlend, isLocker && !isMoving ? 1 : 0, 12, Math.max(dt, 0.016));
    downedBlend = THREE.MathUtils.damp(downedBlend, isDowned ? 1 : 0, 8, Math.max(dt, 0.016));
    emoteBlend = THREE.MathUtils.damp(emoteBlend, emoteActive ? 1 : 0, 11, Math.max(dt, 0.016));
    flashlightBlend = THREE.MathUtils.damp(
      flashlightBlend,
      inp.flashlightOn && !inp.tabletOpen && !isDowned && !isLocker && !emoteActive ? 1 : 0,
      12,
      Math.max(dt, 0.016),
    );
    tabletBlend = THREE.MathUtils.damp(
      tabletBlend,
      inp.tabletOpen && !isDowned ? 1 : 0,
      12,
      Math.max(dt, 0.016),
    );

    const et = inp.emoteTime ?? inp.totalTime;
    const em = emoteActive ? inp.activeEmote! : latchedEmote;
    const daiPose: DaiDaiKiraiPose | null =
      emoteBlend > 0.01 && em === 'wave' ? sampleDaiDaiKiraiPose(et) : null;
    const streetPose: StreetcatPose | null =
      emoteBlend > 0.01 && em === 'dance' ? sampleStreetcatPose(et) : null;

    if (isDowned) {
      setExpression('bubblexx', false);
    } else if (emoteActive && em === 'panic') {
      setExpression('bubblescared2', true);
    } else if (emoteActive && daiPose?.expression === 'psycho') {
      setExpression('bubblescared2', true);
    } else if (emoteActive && daiPose?.expression === 'shadow') {
      setExpression('bubblescared', true);
    } else if (emoteActive) {
      setExpression('bubbleeyes', true);
    } else if (inp.threatLevel > 0.62) {
      setExpression('bubblescared2', true);
    } else if (inp.threatLevel > 0.28 || inp.stamina < 25) {
      setExpression('bubblescared', true);
    } else {
      setExpression('bubbleeyes', true);
    }

    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);
    const breath = Math.sin(inp.totalTime * 2.1) * 0.025;

    let emThighL = 0;
    let emThighR = 0;
    let emKneeL = 0;
    let emKneeR = 0;
    let emDropY = 0;
    let emBobY = 0;
    let emHipX = 0;
    let emHipZ = 0;
    let emRootYaw = 0;
    let emTorsoPitch = 0;
    let emTorsoYaw = 0;
    let emTorsoRoll = 0;
    let emHeadPitch = 0;
    let emHeadYaw = 0;
    let emHeadRoll = 0;
    let emLeftSwingX = 0;
    let emRightSwingX = 0;
    let emLeftElbowX = 0;
    let emRightElbowX = 0;
    let emLeftSpread = 0;
    let emRightSpread = 0;
    let emSkirtFlare = 0;

    if (emoteBlend > 0.01) {
      switch (em) {
        case 'wave': {
          if (daiPose) {
            emRootYaw = daiPose.rootYaw;
            emBobY = daiPose.hipOffsetY * 0.88;
            emHipX = daiPose.hipOffsetX * 0.85;
            emHipZ = daiPose.hipOffsetZ * 0.85;
            emTorsoPitch = daiPose.torsoPitch;
            emTorsoYaw = daiPose.torsoYaw;
            emTorsoRoll = daiPose.torsoRoll;
            emHeadPitch = daiPose.headPitch;
            emHeadYaw = daiPose.headYaw;
            emHeadRoll = daiPose.headRoll;
            emSkirtFlare = daiPose.skirtFlare;
          }
          break;
        }
        case 'dance': {
          if (streetPose) {
            emRootYaw = streetPose.rootYaw;
            emBobY = streetPose.hipOffsetY * 0.88;
            emHipX = streetPose.hipOffsetX * 0.85;
            emHipZ = streetPose.hipOffsetZ * 0.85;
            emTorsoPitch = streetPose.torsoPitch;
            emTorsoYaw = streetPose.torsoYaw;
            emTorsoRoll = streetPose.torsoRoll;
            emHeadPitch = streetPose.headPitch;
            emHeadYaw = streetPose.headYaw;
            emHeadRoll = streetPose.headRoll;
            emSkirtFlare = streetPose.skirtFlare;
          }
          break;
        }
        case 'cheer': {
          const hop = Math.abs(Math.sin(et * 6.2));
          emBobY = hop * 0.16;
          emThighL = hop * 0.26;
          emThighR = hop * 0.26;
          emKneeL = hop * 0.52;
          emKneeR = hop * 0.52;
          emSkirtFlare = hop * 0.24;
          emTorsoPitch = -0.08 * hop;
          emHeadPitch = -0.14;
          emLeftSwingX = -2.55 - hop * 0.2;
          emRightSwingX = -2.55 - hop * 0.2;
          emLeftElbowX = -0.32;
          emRightElbowX = -0.32;
          emLeftSpread = -0.42;
          emRightSpread = 0.42;
          break;
        }
        case 'panic': {
          const shake = Math.sin(et * 22);
          const flail = Math.sin(et * 14);
          emTorsoPitch = 0.12;
          emTorsoRoll = shake * 0.06;
          emHeadYaw = shake * 0.24;
          emHeadRoll = Math.cos(et * 18) * 0.1;
          emThighL = 0.2;
          emThighR = 0.2;
          emKneeL = 0.4;
          emKneeR = 0.4;
          emDropY = 0.055;
          emLeftSwingX = -1.72 + flail * 0.32;
          emRightSwingX = -1.72 - flail * 0.32;
          emLeftElbowX = -1.4;
          emRightElbowX = -1.4;
          emLeftSpread = -0.25;
          emRightSpread = 0.25;
          break;
        }
        case 'sit': {
          const chill = Math.sin(et * 1.8) * 0.03;
          emDropY = 0.4;
          emThighL = 1.44;
          emThighR = 1.44;
          emKneeL = 0.46;
          emKneeR = 0.46;
          emSkirtFlare = 0.96;
          emTorsoPitch = 0.1 + chill;
          emHeadPitch = -0.06 - chill;
          emHeadYaw = Math.sin(et * 0.9) * 0.12;
          emLeftSwingX = -0.5;
          emRightSwingX = -0.5;
          emLeftElbowX = -0.46;
          emRightElbowX = -0.46;
          emLeftSpread = -0.18;
          emRightSpread = 0.18;
          break;
        }
        case 'shrug': {
          const hold = Math.sin(Math.min(1, et / 0.45) * (Math.PI * 0.5));
          emTorsoPitch = -0.05 * hold;
          emHeadRoll = 0.24 * hold;
          emHeadPitch = -0.08 * hold;
          emLeftSwingX = -0.78 * hold;
          emRightSwingX = -0.78 * hold;
          emLeftElbowX = -1.08 * hold;
          emRightElbowX = -1.08 * hold;
          emLeftSpread = -0.56 * hold;
          emRightSpread = 0.56 * hold;
          break;
        }
      }
    }

    // 1. Legs, knee bend, foot grounding & exact baseIK drop (positive Y is up cleanly on baseIK)
    const legAmp = (inp.sprinting ? 0.68 : isCrouch ? 0.34 : 0.45) * moveBlend;
    const crouchThigh = crouchBlend * 1.04 + lockerBlend * 0.14;
    const crouchKnee = crouchBlend * 1.94 + lockerBlend * 0.24;
    const downedThigh = downedBlend * 1.15;
    const downedKnee = downedBlend * 0.42;

    applyLocalZ(bones.thighL, baseQ.thighL, -s * legAmp - crouchThigh - downedThigh - emThighL * emoteBlend);
    applyLocalZ(bones.thighR, baseQ.thighR, -s * legAmp + crouchThigh + downedThigh + emThighR * emoteBlend);

    const walkKneeL = isCrouch
      ? -s * legAmp * 0.32
      : Math.max(0, s) * legAmp * 0.75;
    const walkKneeR = isCrouch
      ? s * legAmp * 0.32
      : Math.max(0, -s) * legAmp * 0.75;
    const kneeBendL = Math.max(0, walkKneeL + crouchKnee + downedKnee + emKneeL * emoteBlend);
    const kneeBendR = Math.max(0, walkKneeR + crouchKnee + downedKnee + emKneeR * emoteBlend);
    applyLocalZ(bones.ankleL, baseQ.ankleL, kneeBendL);
    applyLocalZ(bones.ankleR, baseQ.ankleR, -kneeBendR);

    // Keep feet planted parallel to floor in crouch & gentle heel-toe tilt on walk
    const footFlatL = Math.max(0, (kneeBendL - (crouchThigh + s * legAmp * 0.35)) * 0.86) * crouchBlend;
    const footFlatR = Math.max(0, (kneeBendR - (crouchThigh - s * legAmp * 0.35)) * 0.86) * crouchBlend;
    const walkFootL = isMoving ? -Math.max(0, -s) * legAmp * 0.2 * (1 - crouchBlend * 0.45) : 0;
    const walkFootR = isMoving ? -Math.max(0, s) * legAmp * 0.2 * (1 - crouchBlend * 0.45) : 0;
    applyLocalZ(bones.footL, baseQ.footL, -(footFlatL + walkFootL));
    applyLocalZ(bones.footR, baseQ.footR, footFlatR + walkFootR);

    // Flare front & back skirt outward cleanly over bent thighs so knees never clip through
    const frontFlare = Math.max(0, Math.abs(s)) * legAmp * 0.42 + crouchBlend * 0.84 + emSkirtFlare * emoteBlend;
    const backFlare = Math.max(0, Math.abs(s)) * legAmp * 0.28 + crouchBlend * 0.34 + emSkirtFlare * 0.35 * emoteBlend;
    applyLocalZ(bones.skirtFront, baseQ.skirtFront, frontFlare);
    applyLocalZ(bones.skirtBack, baseQ.skirtBack, backFlare);

    // Exact thigh (0.298) + shin (0.181) vertical shortening in unscaled baseIK space keeps feet on y = 0
    const crouchDropY =
      0.298 * (1 - Math.cos(crouchThigh)) +
      0.181 * (1 - Math.cos(Math.max(0, crouchKnee - crouchThigh)));
    const bob = isMoving
      ? Math.abs(s) * (inp.sprinting ? 0.055 : isCrouch ? 0.02 : 0.03) * moveBlend
      : Math.sin(inp.totalTime * 1.9) * 0.006;
    const dropY = crouchDropY + downedBlend * 0.38 + emDropY * emoteBlend;
    const swayX = isMoving ? c * 0.012 * moveBlend : 0;
    const crouchBackZ = -crouchBlend * 0.045 - lockerBlend * 0.04;
    root.rotation.y = emRootYaw * emoteBlend;

    if (bones.baseIK) {
      bones.baseIK.position.set(
        baseIKPos.x + swayX + emHipX * emoteBlend,
        baseIKPos.y - dropY + bob + emBobY * emoteBlend,
        baseIKPos.z + crouchBackZ + emHipZ * emoteBlend,
      );
    }

    const activeVecPose = daiPose ?? streetPose;
    if (activeVecPose && emoteBlend > 0.01) {
      root.updateWorldMatrix(true, false);
      root.getWorldQuaternion(_rootWorldQ);
      aimBoneInCharSpace(
        bones.thighL,
        baseQ.thighL,
        activeVecPose.thighL.x,
        activeVecPose.thighL.y,
        activeVecPose.thighL.z,
        emoteBlend,
      );
      aimBoneInCharSpace(
        bones.ankleL,
        baseQ.ankleL,
        activeVecPose.shinL.x,
        activeVecPose.shinL.y,
        activeVecPose.shinL.z,
        emoteBlend,
      );
      aimBoneInCharSpace(
        bones.thighR,
        baseQ.thighR,
        activeVecPose.thighR.x,
        activeVecPose.thighR.y,
        activeVecPose.thighR.z,
        emoteBlend,
      );
      aimBoneInCharSpace(
        bones.ankleR,
        baseQ.ankleR,
        activeVecPose.shinR.x,
        activeVecPose.shinR.y,
        activeVecPose.shinR.z,
        emoteBlend,
      );
    }

    // 2. Chest lean & twist (distinct stealth hunch forward on crouch)
    const throwWave = inp.throwAnim > 0 ? Math.sin(inp.throwAnim * Math.PI) : 0;
    const interactWave = inp.interactAnim > 0 ? Math.sin(inp.interactAnim * Math.PI) : 0;
    const torsoPitch =
      (inp.sprinting ? 0.16 : 0.04) * moveBlend +
      crouchBlend * 0.46 +
      downedBlend * 0.32 +
      interactWave * 0.2 +
      breath +
      emTorsoPitch * emoteBlend;
    const torsoYaw =
      (isMoving ? s * (inp.sprinting ? 0.13 : isCrouch ? 0.085 : 0.065) * moveBlend : 0) +
      (inp.throwAnim > 0.55 ? -0.34 * (inp.throwAnim - 0.55) / 0.45 : throwWave * 0.2) +
      emTorsoYaw * emoteBlend;
    const torsoRoll = (isMoving ? c * 0.022 * moveBlend : 0) + emTorsoRoll * emoteBlend;
    applyEuler(bones.chest, baseQ.chest, torsoPitch, torsoYaw, torsoRoll);

    // 3. Neck & head stay lifted looking forward when hunched in crouch
    const neckPitch = -torsoPitch * (0.18 + crouchBlend * 0.2);
    applyEuler(bones.neck, baseQ.neck, neckPitch, 0, 0);
    const headPitch =
      -torsoPitch * (0.42 + crouchBlend * 0.22) +
      (isDowned ? 0.24 : Math.sin(inp.totalTime * 1.4) * 0.024) +
      emHeadPitch * emoteBlend;
    const headYaw =
      (isMoving ? -torsoYaw * 0.55 : Math.sin(inp.totalTime * 0.8) * 0.06) +
      (inp.threatLevel > 0.5 ? Math.sin(inp.totalTime * 18) * 0.03 : 0) +
      emHeadYaw * emoteBlend;
    const headRoll = emHeadRoll * emoteBlend;
    applyEuler(bones.head, baseQ.head, headPitch, headYaw, headRoll);

    // 4. Arms lowered cleanly from T-pose (zero T-pose!) using character-local X axis
    const armSwingAmp = (inp.sprinting ? 0.74 : isCrouch ? 0.26 : 0.4) * moveBlend;
    let leftSwingX = -s * armSwingAmp + 0.02 * breath - crouchBlend * 0.22;
    let rightSwingX = s * armSwingAmp - 0.02 * breath - crouchBlend * 0.22;
    let leftElbowX = -(isMoving ? (inp.sprinting ? 0.8 : 0.32) * moveBlend + 0.14 : 0.14) - crouchBlend * 0.36;
    let rightElbowX = -(isMoving ? (inp.sprinting ? 0.8 : 0.32) * moveBlend + 0.14 : 0.14) - crouchBlend * 0.36;
    let leftSpread = -Math.abs(breath) * 0.5;
    let rightSpread = Math.abs(breath) * 0.5;

    const crouchFlashSwing = THREE.MathUtils.lerp(-0.92, -0.74, crouchBlend);
    const crouchFlashElbow = THREE.MathUtils.lerp(-0.34, -0.52, crouchBlend);
    rightSwingX = THREE.MathUtils.lerp(
      rightSwingX,
      crouchFlashSwing + Math.sin(walkPhase) * 0.05 * moveBlend,
      flashlightBlend,
    );
    rightElbowX = THREE.MathUtils.lerp(rightElbowX, crouchFlashElbow, flashlightBlend);

    if (tabletBlend > 0.01) {
      leftSwingX = THREE.MathUtils.lerp(leftSwingX, -0.88, tabletBlend);
      rightSwingX = THREE.MathUtils.lerp(rightSwingX, -0.84, tabletBlend);
      leftElbowX = THREE.MathUtils.lerp(leftElbowX, -0.95, tabletBlend);
      rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.95, tabletBlend);
    }

    if (emoteBlend > 0.01 && !activeVecPose) {
      leftSwingX = THREE.MathUtils.lerp(leftSwingX, emLeftSwingX, emoteBlend);
      rightSwingX = THREE.MathUtils.lerp(rightSwingX, emRightSwingX, emoteBlend);
      leftElbowX = THREE.MathUtils.lerp(leftElbowX, emLeftElbowX, emoteBlend);
      rightElbowX = THREE.MathUtils.lerp(rightElbowX, emRightElbowX, emoteBlend);
      leftSpread = THREE.MathUtils.lerp(leftSpread, emLeftSpread, emoteBlend);
      rightSpread = THREE.MathUtils.lerp(rightSpread, emRightSpread, emoteBlend);
    }

    if (interactWave > 0.01) {
      rightSwingX = THREE.MathUtils.lerp(rightSwingX, -1.25, interactWave);
      rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.18, interactWave);
    }

    if (inp.throwAnim > 0.01) {
      if (inp.throwAnim > 0.55) {
        const t = (inp.throwAnim - 0.55) / 0.45;
        rightSwingX = THREE.MathUtils.lerp(rightSwingX, -2.2, t);
        rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.9, t);
      } else {
        const t = inp.throwAnim / 0.55;
        rightSwingX = THREE.MathUtils.lerp(rightSwingX, -1.15, t);
        rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.15, t);
      }
    }

    if (lockerBlend > 0.01) {
      leftSwingX = THREE.MathUtils.lerp(leftSwingX, -0.2, lockerBlend);
      rightSwingX = THREE.MathUtils.lerp(rightSwingX, -0.24, lockerBlend);
      leftElbowX = THREE.MathUtils.lerp(leftElbowX, -1.0, lockerBlend);
      rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.94, lockerBlend);
    }

    if (downedBlend > 0.01) {
      leftSwingX = THREE.MathUtils.lerp(leftSwingX, -0.35, downedBlend);
      rightSwingX = THREE.MathUtils.lerp(rightSwingX, -0.35, downedBlend);
      leftElbowX = THREE.MathUtils.lerp(leftElbowX, -0.45, downedBlend);
      rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.45, downedBlend);
    }

    root.updateWorldMatrix(true, false);
    root.getWorldQuaternion(_rootWorldQ);

    const armDownL = THREE.MathUtils.lerp(-1.36, -1.5, lockerBlend);
    const armDownR = THREE.MathUtils.lerp(1.36, 1.5, lockerBlend);
    poseArmWorldSwing(bones.upperarmL, baseQ.upperarmL, armDownL, leftSwingX, leftSpread);
    poseArmWorldSwing(bones.upperarmR, baseQ.upperarmR, armDownR, rightSwingX, rightSpread);

    poseArmWorldSwing(bones.lowerarmL, baseQ.lowerarmL, 0, leftElbowX);
    poseArmWorldSwing(bones.lowerarmR, baseQ.lowerarmR, 0, rightElbowX);

    if (activeVecPose && emoteBlend > 0.01) {
      aimBoneInCharSpace(
        bones.upperarmL,
        baseQ.upperarmL,
        activeVecPose.upperArmL.x,
        activeVecPose.upperArmL.y,
        activeVecPose.upperArmL.z,
        emoteBlend,
      );
      aimBoneInCharSpace(
        bones.lowerarmL,
        baseQ.lowerarmL,
        activeVecPose.foreArmL.x,
        activeVecPose.foreArmL.y,
        activeVecPose.foreArmL.z,
        emoteBlend,
      );
      aimBoneInCharSpace(
        bones.upperarmR,
        baseQ.upperarmR,
        activeVecPose.upperArmR.x,
        activeVecPose.upperArmR.y,
        activeVecPose.upperArmR.z,
        emoteBlend,
      );
      aimBoneInCharSpace(
        bones.lowerarmR,
        baseQ.lowerarmR,
        activeVecPose.foreArmR.x,
        activeVecPose.foreArmR.y,
        activeVecPose.foreArmR.z,
        emoteBlend,
      );
    }

    // 6. Signature accessories: foam tail, ducky, toothbrush & hair bob (tuck slightly in locker)
    const emBounce = activeVecPose ? activeVecPose.bounceIntensity * 0.12 * emoteBlend : 0;
    const bounce =
      Math.abs(s) * (inp.sprinting ? 0.16 : 0.08) * moveBlend +
      breath * 0.7 +
      Math.abs(emBobY) * 1.3 * emoteBlend +
      emBounce;
    if (streetPose && emoteBlend > 0.01) {
      applyEuler(
        bones.bubbleTail,
        baseQ.bubbleTail,
        -0.35 - streetPose.tailLift * 0.65,
        streetPose.tailSweep * 1.15,
        bounce * 1.2,
      );
    } else {
      applyEuler(bones.bubbleTail, baseQ.bubbleTail, lockerBlend * 0.25, 0, bounce * 1.15);
    }
    applyEuler(bones.bubbleHair, baseQ.bubbleHair, lockerBlend * 0.18, 0, -bounce * 0.45);
    applyEuler(bones.ducky, baseQ.ducky, 0, 0, bounce * 0.65);
    applyEuler(bones.toothbrush, baseQ.toothbrush, 0, 0, -bounce * 0.5);

    flashlightProp.visible = inp.flashlightOn && !inp.tabletOpen && !isDowned && lockerBlend < 0.65 && emoteBlend < 0.35;
    tabletProp.visible = inp.tabletOpen && !isDowned && lockerBlend < 0.65;
  };

  updatePose({
    dt: 0,
    speed: 0,
    sprinting: false,
    posture: 'normal',
    flashlightOn: true,
    tabletOpen: false,
    interactAnim: 0,
    throwAnim: 0,
    threatLevel: 0,
    stamina: 100,
    totalTime: 0,
  });

  // Ground Bubble flush to y = 0
  wrapper.updateMatrixWorld(true);
  const bbox = new THREE.Box3().setFromObject(root);
  if (Number.isFinite(bbox.min.y)) {
    root.position.y -= THREE.MathUtils.clamp(bbox.min.y, -0.4, 0.4);
  }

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

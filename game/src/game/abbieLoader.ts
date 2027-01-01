import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { EmoteId, PlayerPosture } from './types';
import {
  activateFaceDecalMorphs,
  applyFaceDecalMaterialSettings,
  applyPupilMaterialSettings,
  isHeadPupilMesh,
  shouldHidePupilsForEye,
} from './faceMorph';
import { sampleDaiDaiKiraiPose, type DaiDaiKiraiPose } from './daiDaiKiraiEmote';
import { sampleStreetcatPose, type StreetcatPose } from './streetcatEmote';

export interface AbbieAnimInput {
  dt: number;
  speed: number;
  sprinting: boolean;
  posture: PlayerPosture;
  flashlightOn: boolean;
  tabletOpen: boolean;
  interactAnim: number; // 0..1 decaying trigger when picking up / rescuing
  throwAnim: number;    // 0..1 decaying trigger when throwing a paper ball
  threatLevel: number;  // 0..1 nearest hostile teacher threat
  stamina: number;      // 0..100
  totalTime: number;
  activeEmote?: EmoteId | null;
  emoteTime?: number;
  emoteTrackTime?: number | null;
}

export interface AbbieController {
  group: THREE.Group;
  updatePose: (input: AbbieAnimInput) => void;
  dispose: () => void;
}

interface AbbieBones {
  baseIK: THREE.Object3D | null;
  pelvis: THREE.Object3D | null;
  tummy: THREE.Object3D | null;
  torso: THREE.Object3D | null;
  neck: THREE.Object3D | null;
  head: THREE.Object3D | null;
  shoulderL: THREE.Object3D | null;
  shoulderR: THREE.Object3D | null;
  armL: THREE.Object3D | null;
  armR: THREE.Object3D | null;
  handL: THREE.Object3D | null;
  handR: THREE.Object3D | null;
  thighL: THREE.Object3D | null;
  thighR: THREE.Object3D | null;
  ankleL: THREE.Object3D | null;
  ankleR: THREE.Object3D | null;
  footL: THREE.Object3D | null;
  footR: THREE.Object3D | null;
  bow: THREE.Object3D | null;
  ribbon: THREE.Object3D | null;
}

function normalizeMatKey(name: string): string {
  return name.toLowerCase().trim();
}

// Keep Abbie's exact unlit FPE colors & preserve FrontSide culling on inverted-hull outlines
function keepOriginalUnlitMaterial(
  mat: THREE.Material,
  isFaceDecal: boolean,
): THREE.MeshBasicMaterial {
  const src = mat as THREE.MeshBasicMaterial & THREE.MeshStandardMaterial;
  const key = normalizeMatKey(mat.name || '');

  const basic = new THREE.MeshBasicMaterial({
    name: mat.name,
    map: src.map ?? null,
    color: src.color ? src.color.clone() : new THREE.Color(0xffffff),
    // CRITICAL: preserve glTF doubleSided flag so abbieblackoutlineV2 & abbiewhiteoutline cull properly!
    side: src.side,
    toneMapped: false,
  });

  if (basic.map) {
    basic.map.colorSpace = THREE.SRGBColorSpace;
    basic.map.anisotropy = 4;
  }

  if (isFaceDecal) {
    applyFaceDecalMaterialSettings(basic, 0.28);
  } else if (key === 'sweat' || key === 'ahhscary') {
    basic.alphaTest = 0.3;
    basic.transparent = false;
    basic.depthWrite = true;
  } else if (src.transparent && src.opacity < 0.99) {
    basic.transparent = true;
    basic.opacity = src.opacity;
  }

  return basic;
}

export async function loadAbbieModel(): Promise<AbbieController> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('/models/abbie.glb');
  const root = gltf.scene;

  const wrapper = new THREE.Group();
  wrapper.name = 'Abbie3DRoot';
  wrapper.add(root);

  const eyeMeshes = new Map<string, THREE.Object3D[]>();
  const mouthMeshes = new Map<string, THREE.Object3D[]>();
  const pupilMeshes: THREE.Object3D[] = [];
  const sweatMeshes: THREE.Object3D[] = [];
  const alertMeshes: THREE.Object3D[] = [];
  const createdMats: THREE.Material[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableTexs: THREE.Texture[] = [];
  const seenTex = new Set<THREE.Texture>();

  // Index skeleton bones STRICTLY from SkinnedMesh.skeleton.bones (avoids name collisions with mesh nodes like `head`/`torso`)
  const bonesByName = new Map<string, THREE.Object3D>();
  root.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh && obj.skeleton) {
      for (const b of obj.skeleton.bones) {
        if (b.name && !bonesByName.has(b.name)) {
          bonesByName.set(b.name, b);
        }
      }
    }
  });
  // Fallback for any non-skinned bone lookup inside Armature
  const armature = root.getObjectByName('Armature');
  if (armature) {
    armature.traverse((obj) => {
      if (obj.name && !(obj instanceof THREE.Mesh) && !bonesByName.has(obj.name)) {
        bonesByName.set(obj.name, obj);
      }
    });
  }

  const bones: AbbieBones = {
    baseIK: bonesByName.get('baseIK') ?? null,
    pelvis: bonesByName.get('pelvis') ?? null,
    tummy: bonesByName.get('tummy') ?? null,
    torso: bonesByName.get('torso') ?? null,
    neck: bonesByName.get('neck') ?? null,
    head: bonesByName.get('head') ?? null,
    shoulderL: bonesByName.get('shoulder.L') ?? bonesByName.get('shoulderL') ?? null,
    shoulderR: bonesByName.get('shoulder.R') ?? bonesByName.get('shoulderR') ?? null,
    armL: bonesByName.get('arm.L') ?? bonesByName.get('armL') ?? null,
    armR: bonesByName.get('arm.R') ?? bonesByName.get('armR') ?? null,
    handL: bonesByName.get('hand.L') ?? bonesByName.get('handL') ?? null,
    handR: bonesByName.get('hand.R') ?? bonesByName.get('handR') ?? null,
    thighL: bonesByName.get('thigh.L') ?? bonesByName.get('thighL') ?? null,
    thighR: bonesByName.get('thigh.R') ?? bonesByName.get('thighR') ?? null,
    ankleL: bonesByName.get('ankle.L') ?? bonesByName.get('ankleL') ?? null,
    ankleR: bonesByName.get('ankle.R') ?? bonesByName.get('ankleR') ?? null,
    footL: bonesByName.get('foot.L') ?? bonesByName.get('footL') ?? null,
    footR: bonesByName.get('foot.R') ?? bonesByName.get('footR') ?? null,
    bow: bonesByName.get('bow') ?? null,
    ribbon: bonesByName.get('ribbon') ?? null,
  };

  // Preserve original unlit colors & categorize stacked facial expression layers
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.frustumCulled = false;
    disposableGeos.push(obj.geometry);

    const parentName = (obj.parent?.name || '').toLowerCase();
    const objName = (obj.name || '').toLowerCase();
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const primaryMatName = normalizeMatKey(mats[0]?.name || obj.name);

    const isEye = parentName === 'eyes' || objName.startsWith('eyes');
    // Note: original Blender model names the mouths node `nouths`
    const isMouth = parentName === 'nouths' || parentName === 'mouths' || objName.startsWith('nouths');
    const isPupil = isHeadPupilMesh(obj);
    const isSweat = primaryMatName === 'sweat';
    const isAlert = primaryMatName === 'ahhscary';
    const isFaceDecal = isEye || isMouth;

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
    obj.material = Array.isArray(obj.material) ? converted : converted[0];

    if (isEye) {
      activateFaceDecalMorphs(obj, true);
      const arr = eyeMeshes.get(primaryMatName) ?? [];
      arr.push(obj);
      eyeMeshes.set(primaryMatName, arr);
    } else if (isMouth) {
      activateFaceDecalMorphs(obj, false);
      const arr = mouthMeshes.get(primaryMatName) ?? [];
      arr.push(obj);
      mouthMeshes.set(primaryMatName, arr);
    } else if (isPupil) {
      pupilMeshes.push(obj);
    } else if (isSweat) {
      sweatMeshes.push(obj);
    } else if (isAlert) {
      alertMeshes.push(obj);
    }
  });

  // Add a compact 3D flashlight prop parented to Abbie's right hand so 3rd-person view looks awesome
  const flashlightProp = new THREE.Group();
  const bodyGeo = new THREE.CylinderGeometry(0.032, 0.026, 0.24, 10);
  const bodyMat = new THREE.MeshBasicMaterial({ color: 0x22252b, toneMapped: false });
  const lensGeo = new THREE.CircleGeometry(0.03, 10);
  const lensMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4, toneMapped: false });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.rotation.x = Math.PI / 2;
  const lensMesh = new THREE.Mesh(lensGeo, lensMat);
  lensMesh.position.z = 0.125;
  flashlightProp.add(bodyMesh, lensMesh);
  // Positioned right along hand.R palm in posed space
  flashlightProp.position.set(0, 0.12, 0.06);
  flashlightProp.rotation.set(0, 0, 0);
  if (bones.handR) {
    bones.handR.add(flashlightProp);
  }
  disposableGeos.push(bodyGeo, lensGeo);
  createdMats.push(bodyMat, lensMat);

  // Add a tiny held tablet prop attached to hand.L when viewing the radar/CCTV tablet
  const tabletProp = new THREE.Group();
  const tabGeo = new THREE.BoxGeometry(0.28, 0.2, 0.025);
  const tabMat = new THREE.MeshBasicMaterial({ color: 0x1e293b, toneMapped: false });
  const screenGeo = new THREE.PlaneGeometry(0.23, 0.15);
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
  const tabBody = new THREE.Mesh(tabGeo, tabMat);
  const tabScreen = new THREE.Mesh(screenGeo, screenMat);
  tabScreen.position.z = -0.015;
  tabScreen.rotation.y = Math.PI;
  tabletProp.add(tabBody, tabScreen);
  tabletProp.position.set(0.02, 0.14, 0.12);
  tabletProp.rotation.set(0.6, 0, 0);
  tabletProp.visible = false;
  if (bones.handL) {
    bones.handL.add(tabletProp);
  }
  disposableGeos.push(tabGeo, screenGeo);
  createdMats.push(tabMat, screenMat);

  // Glowing white outlined cat tail prop shown during the Streetcat emote
  const catTailGroup = new THREE.Group();
  catTailGroup.name = 'AbbieStreetcatTail';
  catTailGroup.visible = false;
  const tailWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const tailInkMat = new THREE.MeshBasicMaterial({
    color: 0x0b0b0e,
    side: THREE.BackSide,
    toneMapped: false,
  });
  createdMats.push(tailWhiteMat, tailInkMat);
  const tailPivots: THREE.Group[] = [];
  const segCount = 6;
  const segLen = 0.25;
  let prevTailParent: THREE.Object3D = catTailGroup;
  for (let i = 0; i < segCount; i++) {
    const pivot = new THREE.Group();
    pivot.position.set(0, i === 0 ? 0 : segLen * 0.88, i === 0 ? 0 : -0.018);
    const r = i === segCount - 1 ? 0.056 : THREE.MathUtils.lerp(0.052, 0.082, i / segCount);
    const segGeo = new THREE.CapsuleGeometry(r, segLen * 0.66, 6, 10);
    const outlineGeo = new THREE.CapsuleGeometry(r + 0.016, segLen * 0.68, 6, 10);
    const segMesh = new THREE.Mesh(segGeo, tailWhiteMat);
    const outlineMesh = new THREE.Mesh(outlineGeo, tailInkMat);
    segMesh.position.y = segLen * 0.45;
    outlineMesh.position.y = segLen * 0.45;
    pivot.add(segMesh, outlineMesh);
    prevTailParent.add(pivot);
    tailPivots.push(pivot);
    prevTailParent = pivot;
    disposableGeos.push(segGeo, outlineGeo);
  }
  root.add(catTailGroup);

  let currentEye = '';
  let currentMouth = '';
  const setExpression = (eyeName: string, mouthName: string, showSweat: boolean, showAlert: boolean) => {
    const eKey = normalizeMatKey(eyeName);
    const mKey = normalizeMatKey(mouthName);

    if (eKey !== currentEye) {
      currentEye = eKey;
      const hasExact = eyeMeshes.has(eKey);
      const fallback = eyeMeshes.has('open') ? 'open' : Array.from(eyeMeshes.keys())[0];
      const activeEyeKey = hasExact ? eKey : fallback;
      eyeMeshes.forEach((objs, key) => {
        const show = key === activeEyeKey;
        objs.forEach((o) => { o.visible = show; });
      });
      const showPupils = !shouldHidePupilsForEye(activeEyeKey || '');
      pupilMeshes.forEach((p) => { p.visible = showPupils; });
    }

    if (mKey !== currentMouth) {
      currentMouth = mKey;
      const hasExact = mouthMeshes.has(mKey);
      const fallback = mouthMeshes.has('default') ? 'default' : Array.from(mouthMeshes.keys())[0];
      mouthMeshes.forEach((objs, key) => {
        const show = hasExact ? key === mKey : key === fallback;
        objs.forEach((o) => { o.visible = show; });
      });
    }

    sweatMeshes.forEach((o) => { o.visible = showSweat; });
    alertMeshes.forEach((o) => { o.visible = showAlert; });
  };
  setExpression('open', 'default', false, false);

  // Cache rest quaternions & pelvis position
  const saveQuat = (o: THREE.Object3D | null) => (o ? o.quaternion.clone() : new THREE.Quaternion());
  const baseQ = {
    pelvis: saveQuat(bones.pelvis),
    tummy: saveQuat(bones.tummy),
    torso: saveQuat(bones.torso),
    neck: saveQuat(bones.neck),
    head: saveQuat(bones.head),
    shoulderL: saveQuat(bones.shoulderL),
    shoulderR: saveQuat(bones.shoulderR),
    armL: saveQuat(bones.armL),
    armR: saveQuat(bones.armR),
    handL: saveQuat(bones.handL),
    handR: saveQuat(bones.handR),
    thighL: saveQuat(bones.thighL),
    thighR: saveQuat(bones.thighR),
    ankleL: saveQuat(bones.ankleL),
    ankleR: saveQuat(bones.ankleR),
    footL: saveQuat(bones.footL),
    footR: saveQuat(bones.footR),
    bow: saveQuat(bones.bow),
    ribbon: saveQuat(bones.ribbon),
  };
  const baseIKPos = bones.baseIK ? bones.baseIK.position.clone() : new THREE.Vector3();

  // Reusable math temporaries (zero per-frame allocations)
  const _axisX = new THREE.Vector3(1, 0, 0);
  const _axisY = new THREE.Vector3(0, 1, 0);
  const _axisZ = new THREE.Vector3(0, 0, 1);
  const _localAxis = new THREE.Vector3();
  const _targetDir = new THREE.Vector3();
  const _worldDir = new THREE.Vector3();
  const _parentDir = new THREE.Vector3();
  const _restDir = new THREE.Vector3();
  const _tmpHipPos = new THREE.Vector3();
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

  // Lower an arm cleanly from T-pose around local Z, then swing forward/back strictly around
  // the CHARACTER's own local X axis (never global world X, so turning never snaps arms sideways).
  // Verified against Abbie.glb:
  //   shoulder.L local Z = -1.38 drops left hand straight down beside hip
  //   shoulder.R local Z = +1.38 drops right hand straight down beside hip
  //   char X < 0 swings hand FORWARD (+Z in model space), char X > 0 swings hand BACK (-Z)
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

  // Aim a bone's local +Y shaft along a direction vector expressed in model `root` space
  // (+X = char left / viewer right, +Y = up, +Z = forward toward camera).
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

  // Smoothed animation state so transitions between idle/walk/run/crouch/throw/interact feel fluid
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

    if (isMoving) {
      walkPhase += dt * 6.8 * runMult;
    } else {
      walkPhase += dt * 1.6;
    }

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

    // Facial expressions dynamically react to danger, fatigue, downed state, and active emote
    if (isDowned) {
      setExpression('cry', 'scream', true, true);
    } else if (emoteActive && em === 'panic') {
      setExpression('terrified', 'scream', true, true);
    } else if (emoteActive && daiPose) {
      if (daiPose.expression === 'psycho') {
        setExpression('terrified', 'scream', false, true);
      } else if (daiPose.expression === 'shadow') {
        setExpression('scared eye', 'frown', false, false);
      } else if (daiPose.expression === 'grin') {
        setExpression('open', 'smile', false, false);
      } else if (daiPose.expression === 'cute') {
        setExpression('XD', 'happy', false, false);
      } else {
        setExpression('open', 'smile small', false, false);
      }
    } else if (emoteActive && streetPose) {
      if (streetPose.expression === 'happy') {
        setExpression('XD', 'happy', false, false);
      } else if (streetPose.expression === 'wink') {
        setExpression('XD', 'smile', false, false);
      } else if (streetPose.expression === 'smug') {
        setExpression('open', 'smile small', false, false);
      } else {
        setExpression('open', 'default', false, false);
      }
    } else if (emoteActive && em === 'cheer') {
      setExpression('XD', 'happy', false, false);
    } else if (emoteActive && em === 'sit') {
      setExpression('open', 'smile small', false, false);
    } else if (emoteActive && em === 'shrug') {
      setExpression('open', 'triangle', false, false);
    } else if (inp.threatLevel > 0.62) {
      setExpression('terrified', 'scared', true, true);
    } else if (inp.threatLevel > 0.35 || inp.stamina < 25) {
      setExpression('scared eye', 'frown', true, false);
    } else if (inp.throwAnim > 0.25 || inp.interactAnim > 0.25) {
      setExpression('open', 'O', false, false);
    } else {
      setExpression('open', 'default', false, false);
    }

    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);
    const breath = Math.sin(inp.totalTime * 2.1) * 0.025;

    // Emote procedural / choreographed target offsets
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

    if (emoteBlend > 0.01) {
      switch (em) {
        case 'wave': {
          if (daiPose) {
            emRootYaw = daiPose.rootYaw;
            emBobY = daiPose.hipOffsetY;
            emHipX = daiPose.hipOffsetX;
            emHipZ = daiPose.hipOffsetZ;
            emTorsoPitch = daiPose.torsoPitch;
            emTorsoYaw = daiPose.torsoYaw;
            emTorsoRoll = daiPose.torsoRoll;
            emHeadPitch = daiPose.headPitch;
            emHeadYaw = daiPose.headYaw;
            emHeadRoll = daiPose.headRoll;
          }
          break;
        }
        case 'dance': {
          if (streetPose) {
            emRootYaw = streetPose.rootYaw;
            emBobY = streetPose.hipOffsetY;
            emHipX = streetPose.hipOffsetX;
            emHipZ = streetPose.hipOffsetZ;
            emTorsoPitch = streetPose.torsoPitch;
            emTorsoYaw = streetPose.torsoYaw;
            emTorsoRoll = streetPose.torsoRoll;
            emHeadPitch = streetPose.headPitch;
            emHeadYaw = streetPose.headYaw;
            emHeadRoll = streetPose.headRoll;
          }
          break;
        }
        case 'cheer': {
          const hop = Math.abs(Math.sin(et * 6.2));
          emBobY = hop * 0.19;
          emThighL = hop * 0.28;
          emThighR = hop * 0.28;
          emKneeL = hop * 0.56;
          emKneeR = hop * 0.56;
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
          emThighL = 0.22;
          emThighR = 0.22;
          emKneeL = 0.42;
          emKneeR = 0.42;
          emDropY = 0.07;
          emLeftSwingX = -1.75 + flail * 0.32;
          emRightSwingX = -1.75 - flail * 0.32;
          emLeftElbowX = -1.42;
          emRightElbowX = -1.42;
          emLeftSpread = -0.25;
          emRightSpread = 0.25;
          break;
        }
        case 'sit': {
          const chill = Math.sin(et * 1.8) * 0.03;
          emDropY = 0.5;
          emThighL = 1.48;
          emThighR = 1.48;
          emKneeL = 0.48;
          emKneeR = 0.48;
          emTorsoPitch = 0.1 + chill;
          emHeadPitch = -0.06 - chill;
          emHeadYaw = Math.sin(et * 0.9) * 0.12;
          emLeftSwingX = -0.52;
          emRightSwingX = -0.52;
          emLeftElbowX = -0.48;
          emRightElbowX = -0.48;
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

    // 1. Legs, knee bend & exact grounded baseIK hip drop (baseIK sits in upright `base` space;
    //    `pelvis` & `tummy` are inverted children of baseIK, so NEVER lower pelvis/tummy directly!)
    const legAmp = (inp.sprinting ? 0.72 : isCrouch ? 0.34 : 0.48) * moveBlend;
    const crouchThigh = crouchBlend * 1.06 + lockerBlend * 0.16;
    const crouchKnee = crouchBlend * 1.98 + lockerBlend * 0.28;
    const downedThigh = downedBlend * 1.25;
    const downedKnee = downedBlend * 0.45;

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

    // Keep shoes planted parallel to the floor during crouch & gentle heel-toe tilt on crouch-walk
    const footFlatL = Math.max(0, (kneeBendL - (crouchThigh + s * legAmp * 0.35)) * 0.86) * crouchBlend;
    const footFlatR = Math.max(0, (kneeBendR - (crouchThigh - s * legAmp * 0.35)) * 0.86) * crouchBlend;
    const walkFootL = isMoving ? -Math.max(0, -s) * legAmp * 0.22 * (1 - crouchBlend * 0.45) : 0;
    const walkFootR = isMoving ? -Math.max(0, s) * legAmp * 0.22 * (1 - crouchBlend * 0.45) : 0;
    applyLocalZ(bones.footL, baseQ.footL, -(footFlatL + walkFootL));
    applyLocalZ(bones.footR, baseQ.footR, footFlatR + walkFootR);

    // Exact thigh (0.34m) + shin (0.365m) vertical shortening keeps feet anchored at y = 0
    const crouchDropY =
      0.34 * (1 - Math.cos(crouchThigh)) +
      0.365 * (1 - Math.cos(Math.max(0, crouchKnee - crouchThigh)));
    const bob = isMoving
      ? Math.abs(s) * (inp.sprinting ? 0.068 : isCrouch ? 0.024 : 0.036) * moveBlend
      : Math.sin(inp.totalTime * 1.9) * 0.008;
    const dropY = crouchDropY + downedBlend * 0.52 + emDropY * emoteBlend;
    const swayX = isMoving ? c * 0.016 * moveBlend : 0;
    const crouchBackZ = -crouchBlend * 0.055 - lockerBlend * 0.04;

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

    // 2. Torso twist & stealth crouch hunch forward
    const throwWave = inp.throwAnim > 0 ? Math.sin(inp.throwAnim * Math.PI) : 0;
    const interactWave = inp.interactAnim > 0 ? Math.sin(inp.interactAnim * Math.PI) : 0;
    const torsoPitch =
      (inp.sprinting ? 0.16 : 0.04) * moveBlend +
      crouchBlend * 0.46 +
      downedBlend * 0.35 +
      interactWave * 0.22 +
      breath +
      emTorsoPitch * emoteBlend;
    const torsoYaw =
      (isMoving ? s * (inp.sprinting ? 0.14 : isCrouch ? 0.09 : 0.07) * moveBlend : 0) +
      (inp.throwAnim > 0.55 ? -0.35 * (inp.throwAnim - 0.55) / 0.45 : throwWave * 0.22) +
      emTorsoYaw * emoteBlend;
    const torsoRoll = (isMoving ? c * 0.025 * moveBlend : 0) + emTorsoRoll * emoteBlend;
    applyEuler(bones.torso, baseQ.torso, torsoPitch, torsoYaw, torsoRoll);

    // 3. Neck & head stay lifted looking ahead while crouched, tiny nervous tremble when chased
    const neckPitch = -torsoPitch * (0.18 + crouchBlend * 0.2);
    applyEuler(bones.neck, baseQ.neck, neckPitch, 0, 0);
    const headPitch =
      -torsoPitch * (0.42 + crouchBlend * 0.22) +
      (isDowned ? 0.28 : Math.sin(inp.totalTime * 1.4) * 0.028) +
      emHeadPitch * emoteBlend;
    const headYaw =
      (isMoving ? -torsoYaw * 0.55 : Math.sin(inp.totalTime * 0.8) * 0.06) +
      (inp.threatLevel > 0.5 ? Math.sin(inp.totalTime * 18) * 0.03 : 0) +
      emHeadYaw * emoteBlend;
    const headRoll = emHeadRoll * emoteBlend;
    applyEuler(bones.head, baseQ.head, headPitch, headYaw, headRoll);

    // 4. Arms lowered cleanly from T-pose (ZERO T-pose / ZERO A-pose!)
    //    Blend natural walk/crouch-walk swing with Flashlight Hold, Tablet Hold, Interact Reach, Paper Throw & Emotes
    const armSwingAmp = (inp.sprinting ? 0.76 : isCrouch ? 0.28 : 0.42) * moveBlend;

    // Base walk/idle swing (tuck elbows slightly forward & in during stealth crouch)
    let leftSwingX = -s * armSwingAmp + 0.02 * breath - crouchBlend * 0.24;
    let rightSwingX = s * armSwingAmp - 0.02 * breath - crouchBlend * 0.24;
    let leftElbowX = -(isMoving ? (inp.sprinting ? 0.85 : 0.35) * moveBlend + 0.14 : 0.14) - crouchBlend * 0.36;
    let rightElbowX = -(isMoving ? (inp.sprinting ? 0.85 : 0.35) * moveBlend + 0.14 : 0.14) - crouchBlend * 0.36;
    let leftSpread = -Math.abs(breath) * 0.6;
    let rightSpread = Math.abs(breath) * 0.6;

    // Flashlight held forward in right hand (slightly lower tucked angle when crouched)
    const crouchFlashSwing = THREE.MathUtils.lerp(-0.92, -0.74, crouchBlend);
    const crouchFlashElbow = THREE.MathUtils.lerp(-0.34, -0.52, crouchBlend);
    rightSwingX = THREE.MathUtils.lerp(
      rightSwingX,
      crouchFlashSwing + Math.sin(walkPhase) * 0.05 * moveBlend,
      flashlightBlend,
    );
    rightElbowX = THREE.MathUtils.lerp(rightElbowX, crouchFlashElbow, flashlightBlend);

    // Tablet held with both hands in front of chest
    if (tabletBlend > 0.01) {
      leftSwingX = THREE.MathUtils.lerp(leftSwingX, -0.88, tabletBlend);
      rightSwingX = THREE.MathUtils.lerp(rightSwingX, -0.84, tabletBlend);
      leftElbowX = THREE.MathUtils.lerp(leftElbowX, -0.95, tabletBlend);
      rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.95, tabletBlend);
    }

    // Active template emote blend (skip vector-solved Dai Dai & Streetcat emotes)
    if (emoteBlend > 0.01 && !activeVecPose) {
      leftSwingX = THREE.MathUtils.lerp(leftSwingX, emLeftSwingX, emoteBlend);
      rightSwingX = THREE.MathUtils.lerp(rightSwingX, emRightSwingX, emoteBlend);
      leftElbowX = THREE.MathUtils.lerp(leftElbowX, emLeftElbowX, emoteBlend);
      rightElbowX = THREE.MathUtils.lerp(rightElbowX, emRightElbowX, emoteBlend);
      leftSpread = THREE.MathUtils.lerp(leftSpread, emLeftSpread, emoteBlend);
      rightSpread = THREE.MathUtils.lerp(rightSpread, emRightSpread, emoteBlend);
    }

    // Interact / pickup reach gesture (right arm extends smoothly forward)
    if (interactWave > 0.01) {
      rightSwingX = THREE.MathUtils.lerp(rightSwingX, -1.25, interactWave);
      rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.18, interactWave);
    }

    // Crumpled paper throw gesture (right arm winds back then snaps forward!)
    if (inp.throwAnim > 0.01) {
      if (inp.throwAnim > 0.55) {
        // Wind-up
        const t = (inp.throwAnim - 0.55) / 0.45;
        rightSwingX = THREE.MathUtils.lerp(rightSwingX, -2.2, t);
        rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.9, t);
      } else {
        // Release & follow-through
        const t = inp.throwAnim / 0.55;
        rightSwingX = THREE.MathUtils.lerp(rightSwingX, -1.15, t);
        rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.15, t);
      }
    }

    // Tucked arms inside narrow school locker so hands & elbows stay inside the steel cabinet
    if (lockerBlend > 0.01) {
      leftSwingX = THREE.MathUtils.lerp(leftSwingX, -0.22, lockerBlend);
      rightSwingX = THREE.MathUtils.lerp(rightSwingX, -0.26, lockerBlend);
      leftElbowX = THREE.MathUtils.lerp(leftElbowX, -1.02, lockerBlend);
      rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.96, lockerBlend);
    }

    // Downed slumped arms
    if (downedBlend > 0.01) {
      leftSwingX = THREE.MathUtils.lerp(leftSwingX, -0.35, downedBlend);
      rightSwingX = THREE.MathUtils.lerp(rightSwingX, -0.35, downedBlend);
      leftElbowX = THREE.MathUtils.lerp(leftElbowX, -0.45, downedBlend);
      rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.45, downedBlend);
    }

    // Refresh character's world quaternion after parent rotation changes (prevents stale axis projection)
    root.updateWorldMatrix(true, false);
    root.getWorldQuaternion(_rootWorldQ);

    // Slight gentle outward tilt prevents sleeves clipping into torso (-1.38/+1.38 vs -1.57)
    const armDownL = THREE.MathUtils.lerp(-1.38, -1.5, lockerBlend);
    const armDownR = THREE.MathUtils.lerp(1.38, 1.5, lockerBlend);
    poseArmWorldSwing(bones.shoulderL, baseQ.shoulderL, armDownL, leftSwingX, leftSpread);
    poseArmWorldSwing(bones.shoulderR, baseQ.shoulderR, armDownR, rightSwingX, rightSpread);

    poseArmWorldSwing(bones.armL, baseQ.armL, 0, leftElbowX);
    poseArmWorldSwing(bones.armR, baseQ.armR, 0, rightElbowX);

    if (activeVecPose && emoteBlend > 0.01) {
      aimBoneInCharSpace(
        bones.shoulderL,
        baseQ.shoulderL,
        activeVecPose.upperArmL.x,
        activeVecPose.upperArmL.y,
        activeVecPose.upperArmL.z,
        emoteBlend,
      );
      aimBoneInCharSpace(
        bones.armL,
        baseQ.armL,
        activeVecPose.foreArmL.x,
        activeVecPose.foreArmL.y,
        activeVecPose.foreArmL.z,
        emoteBlend,
      );
      aimBoneInCharSpace(
        bones.shoulderR,
        baseQ.shoulderR,
        activeVecPose.upperArmR.x,
        activeVecPose.upperArmR.y,
        activeVecPose.upperArmR.z,
        emoteBlend,
      );
      aimBoneInCharSpace(
        bones.armR,
        baseQ.armR,
        activeVecPose.foreArmR.x,
        activeVecPose.foreArmR.y,
        activeVecPose.foreArmR.z,
        emoteBlend,
      );
    }

    // 5.5 Glowing white outlined cat tail sweep during Streetcat emote
    const showCatTail = Boolean(streetPose) && emoteBlend > 0.12;
    catTailGroup.visible = showCatTail;
    if (showCatTail && streetPose) {
      if (bones.baseIK) {
        bones.baseIK.updateWorldMatrix(true, false);
        bones.baseIK.getWorldPosition(_tmpHipPos);
        root.worldToLocal(_tmpHipPos);
        catTailGroup.position.set(_tmpHipPos.x, _tmpHipPos.y + 0.05, _tmpHipPos.z - 0.12);
      } else {
        catTailGroup.position.set(0, 0.9, -0.14);
      }
      const lift = streetPose.tailLift;
      const baseSweep =
        Math.abs(streetPose.tailSweep) < 0.25
          ? streetPose.tailSweep >= 0
            ? 0.25
            : -0.25
          : streetPose.tailSweep;
      for (let i = 0; i < tailPivots.length; i++) {
        const p = tailPivots[i];
        const lag = Math.sin(et * 5.2 - i * 0.55) * 0.09 * streetPose.bounceIntensity;
        p.rotation.x = i === 0 ? -0.78 + lift * 0.34 : i < 3 ? 0.12 - lift * 0.05 : 0.22;
        p.rotation.z = -(baseSweep * (i === 0 ? 0.72 : i < 3 ? 0.24 : 0.08) + lag);
        p.rotation.y = baseSweep * (i === 0 ? 0.22 : 0.06);
      }
    }

    // 6. Subtle bow & ribbon secondary motion
    const emBounce = activeVecPose ? activeVecPose.bounceIntensity * 0.12 * emoteBlend : 0;
    const bowBounce =
      Math.abs(s) * (inp.sprinting ? 0.18 : 0.09) * moveBlend +
      breath * 0.8 +
      Math.abs(emBobY) * 1.4 * emoteBlend +
      emBounce;
    applyEuler(bones.bow, baseQ.bow, 0, 0, bowBounce);
    applyEuler(bones.ribbon, baseQ.ribbon, 0, 0, -bowBounce * 0.7);

    // Handheld props visibility synced to equipment state (hidden while emoting)
    flashlightProp.visible = inp.flashlightOn && !inp.tabletOpen && !isDowned && lockerBlend < 0.65 && emoteBlend < 0.35;
    tabletProp.visible = inp.tabletOpen && !isDowned && lockerBlend < 0.65;
  };

  // Apply relaxed posed stance on frame 0 so Abbie NEVER flashes in T-pose or A-pose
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

  // Ground Abbie's shoes accurately onto y = 0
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

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { EnemyState } from './types';
import {
  activateFaceDecalMorphs,
  applyFaceDecalMaterialSettings,
} from './faceMorph';

export type GraceMood = 'calm' | 'inspect' | 'annoyed' | 'surprised' | 'chase';

export interface MissGraceController {
  group: THREE.Group;
  updatePose: (
    dt: number,
    speed: number,
    state: EnemyState,
    totalTime: number,
    mood?: GraceMood,
  ) => void;
  updateJumpscarePose: (progress: number, totalTime: number) => void;
  getHeadWorldPosition: (out: THREE.Vector3) => boolean;
  setExpression: (eyeName: string, mouthName: string) => void;
  dispose: () => void;
}

interface RigBones {
  pelvis: THREE.Object3D | null;
  chest: THREE.Object3D | null;
  neck: THREE.Object3D | null;
  head: THREE.Object3D | null;
  upperArmL: THREE.Object3D | null;
  upperArmR: THREE.Object3D | null;
  forearmL: THREE.Object3D | null;
  forearmR: THREE.Object3D | null;
  handL: THREE.Object3D | null;
  handR: THREE.Object3D | null;
  upperLegL: THREE.Object3D | null;
  upperLegR: THREE.Object3D | null;
  botLegL: THREE.Object3D | null;
  botLegR: THREE.Object3D | null;
  dressFront: THREE.Object3D | null;
  dressFront2: THREE.Object3D | null;
  dressBack: THREE.Object3D | null;
  dressBack2: THREE.Object3D | null;
  dressL: THREE.Object3D | null;
  dressR: THREE.Object3D | null;
}

function normalizeMatKey(name: string): string {
  return name.toLowerCase().trim();
}

// Keep the model's exact original unlit white/sage-green/plum-purple FPE colors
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
    // CRITICAL: respect glTF doubleSided flag! Inverted-hull outline shells (graceblack / graceshadow)
    // require FrontSide backface culling or they completely cover the white/green/plum meshes inside.
    side: src.side,
    toneMapped: false, // Preserve exact Blender/glTF white-green & plum colors without ACES washout
  });

  if (basic.map) {
    basic.map.colorSpace = THREE.SRGBColorSpace;
    basic.map.anisotropy = 4;
  }

  if (isFaceDecal) {
    applyFaceDecalMaterialSettings(basic, 0.35);
  } else if (key === 'graceshadow.001' || (src.transparent && src.opacity < 0.99)) {
    basic.transparent = true;
    basic.opacity = src.opacity ?? 0.7;
  }

  return basic;
}

export async function loadMissGraceModel(): Promise<MissGraceController> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('/models/miss_grace.glb');
  const root = gltf.scene;

  const wrapper = new THREE.Group();
  wrapper.name = 'MissGrace3DRoot';
  wrapper.add(root);

  const eyeMeshes = new Map<string, THREE.Object3D[]>();
  const mouthMeshes = new Map<string, THREE.Object3D[]>();
  const createdMats: THREE.Material[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableTexs: THREE.Texture[] = [];
  const seenTex = new Set<THREE.Texture>();

  // Index skeleton bones STRICTLY from SkinnedMesh.skeleton.bones first so nodes that share
  // a name with a mesh (notably `head` bone idx 87 vs `head` SkinnedMesh idx 138) never collide!
  const bonesByName = new Map<string, THREE.Object3D>();
  const strayPapers: THREE.Object3D[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh && obj.skeleton) {
      for (const b of obj.skeleton.bones) {
        if (b.name && !bonesByName.has(b.name)) {
          bonesByName.set(b.name, b);
        }
      }
    }
    if (obj.parent === root && /^Cube(\.?001|\.?004)?$/i.test(obj.name)) {
      strayPapers.push(obj);
    }
  });
  // Fallback for any non-mesh bone node not listed in a skin
  root.traverse((obj) => {
    if (obj.name && !(obj instanceof THREE.Mesh) && !bonesByName.has(obj.name)) {
      bonesByName.set(obj.name, obj);
    }
  });

  const bones: RigBones = {
    pelvis: bonesByName.get('pelvis') ?? null,
    chest: bonesByName.get('chest') ?? null,
    neck: bonesByName.get('neck') ?? null,
    head: bonesByName.get('head') ?? null,
    upperArmL: bonesByName.get('upperarm.L') ?? bonesByName.get('upperarmL') ?? null,
    upperArmR: bonesByName.get('upperarm.R') ?? bonesByName.get('upperarmR') ?? null,
    forearmL: bonesByName.get('forearm.L') ?? bonesByName.get('forearmL') ?? null,
    forearmR: bonesByName.get('forearm.R') ?? bonesByName.get('forearmR') ?? null,
    handL: bonesByName.get('hand.L') ?? bonesByName.get('handL') ?? null,
    handR: bonesByName.get('hand.R') ?? bonesByName.get('handR') ?? null,
    upperLegL: bonesByName.get('upperleg.L') ?? bonesByName.get('upperlegL') ?? null,
    upperLegR: bonesByName.get('upperleg.R') ?? bonesByName.get('upperlegR') ?? null,
    botLegL: bonesByName.get('botleg.L') ?? bonesByName.get('botlegL') ?? null,
    botLegR: bonesByName.get('botleg.R') ?? bonesByName.get('botlegR') ?? null,
    dressFront: bonesByName.get('dressfront') ?? null,
    dressFront2: bonesByName.get('dress2front') ?? null,
    dressBack: bonesByName.get('dressback') ?? null,
    dressBack2: bonesByName.get('dress2back') ?? null,
    dressL: bonesByName.get('dress.L') ?? bonesByName.get('dressL') ?? null,
    dressR: bonesByName.get('dress.R') ?? bonesByName.get('dressR') ?? null,
  };

  // Reparent the two unskinned A4 paper sheets to her right hand before lowering her arms from T-pose
  root.updateMatrixWorld(true);
  if (bones.handR) {
    for (const sheet of strayPapers) {
      bones.handR.attach(sheet);
    }
  } else {
    for (const sheet of strayPapers) {
      sheet.visible = false;
    }
  }

  // Keep exact original white-green/plum materials & collect stacked eye/mouth expression meshes
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.frustumCulled = false;
    disposableGeos.push(obj.geometry);

    const parentName = (obj.parent?.name || '').toLowerCase();
    const objName = obj.name.toLowerCase();
    const isEye =
      parentName === 'eyes' || objName.startsWith('eyes') || objName.startsWith('plane.002');
    const isMouth =
      parentName === 'mouths' || objName.startsWith('mouths') || objName.startsWith('plane.001');
    const isFaceDecal = isEye || isMouth;

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const primaryMatName = normalizeMatKey(mats[0]?.name || obj.name);

    const converted = mats.map((m) => {
      const next = keepOriginalUnlitMaterial(m, isFaceDecal);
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
    }
  });

  // Switch active eye & mouth expression (hide all other stacked face layers)
  let currentEye = '';
  let currentMouth = '';
  const setExpression = (eyeName: string, mouthName: string): void => {
    const eKey = normalizeMatKey(eyeName);
    const mKey = normalizeMatKey(mouthName);

    if (eKey !== currentEye) {
      currentEye = eKey;
      const hasExact = eyeMeshes.has(eKey);
      const fallbackKey = eyeMeshes.has('default') ? 'default' : Array.from(eyeMeshes.keys())[0];
      eyeMeshes.forEach((objs, key) => {
        const show = hasExact ? key === eKey : key === fallbackKey;
        objs.forEach((o) => {
          o.visible = show;
        });
      });
    }

    if (mKey !== currentMouth) {
      currentMouth = mKey;
      const hasExact = mouthMeshes.has(mKey);
      const fallbackKey = mouthMeshes.has('frown') ? 'frown' : Array.from(mouthMeshes.keys())[0];
      mouthMeshes.forEach((objs, key) => {
        const show = hasExact ? key === mKey : key === fallbackKey;
        objs.forEach((o) => {
          o.visible = show;
        });
      });
    }
  };
  setExpression('default', 'frown');

  // Scale to imposing Principal height (~3.15 m inside 4.2 m corridors)
  root.scale.setScalar(1.28);

  // Cache rest quaternions for every animated bone
  const saveQuat = (o: THREE.Object3D | null) => (o ? o.quaternion.clone() : new THREE.Quaternion());
  const baseQuats = {
    pelvis: saveQuat(bones.pelvis),
    chest: saveQuat(bones.chest),
    neck: saveQuat(bones.neck),
    head: saveQuat(bones.head),
    upperArmL: saveQuat(bones.upperArmL),
    upperArmR: saveQuat(bones.upperArmR),
    forearmL: saveQuat(bones.forearmL),
    forearmR: saveQuat(bones.forearmR),
    upperLegL: saveQuat(bones.upperLegL),
    upperLegR: saveQuat(bones.upperLegR),
    botLegL: saveQuat(bones.botLegL),
    botLegR: saveQuat(bones.botLegR),
    dressFront: saveQuat(bones.dressFront),
    dressFront2: saveQuat(bones.dressFront2),
    dressBack: saveQuat(bones.dressBack),
    dressBack2: saveQuat(bones.dressBack2),
    dressL: saveQuat(bones.dressL),
    dressR: saveQuat(bones.dressR),
  };
  const basePelvisPos = bones.pelvis ? bones.pelvis.position.clone() : new THREE.Vector3();

  // Reusable math temporaries (zero per-frame GC)
  const _axisX = new THREE.Vector3(1, 0, 0);
  const _axisZ = new THREE.Vector3(0, 0, 1);
  const _localAxis = new THREE.Vector3();
  const _parentWorldQ = new THREE.Quaternion();
  const _rootWorldQ = new THREE.Quaternion();
  const _qLocal = new THREE.Quaternion();
  const _qWorldSwing = new THREE.Quaternion();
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

  // Lower an arm cleanly from T-pose (local Z) and swing forward/back strictly around
  // the CHARACTER's own local X axis (never global world X, so turning never snaps arms sideways)
  const poseArmWorldSwing = (
    bone: THREE.Object3D | null,
    base: THREE.Quaternion,
    zDown: number,
    charXSwing: number,
  ) => {
    if (!bone) return;
    _qLocal.setFromAxisAngle(_axisZ, zDown);
    bone.quaternion.copy(base).multiply(_qLocal);

    if (Math.abs(charXSwing) > 0.0001 && bone.parent) {
      bone.parent.updateWorldMatrix(false, false);
      bone.parent.getWorldQuaternion(_parentWorldQ);
      _localAxis.copy(_axisX).applyQuaternion(_rootWorldQ).applyQuaternion(_parentWorldQ.invert());
      _qWorldSwing.setFromAxisAngle(_localAxis, charXSwing);
      bone.quaternion.premultiply(_qWorldSwing);
    }
  };

  let walkPhase = 0;
  let moveBlend = 0;
  let blinkTimer = 2.6 + Math.random() * 2.5;
  let blinkActive = 0;

  // Ground model cleanly onto y = 0 in rest pose
  const updatePose = (
    dt: number,
    speed: number,
    state: EnemyState,
    totalTime: number,
    mood?: GraceMood,
  ): void => {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    const isMoving = speed > 0.12;
    const isChase = state === 'CHASE' || mood === 'chase';
    const isAlert = state === 'INVESTIGATE' || state === 'SEARCH';
    const effectiveMood: GraceMood =
      mood ?? (isChase ? 'chase' : isAlert ? 'annoyed' : 'calm');

    if (isMoving) {
      walkPhase += safeDt * (isChase ? 9.8 : 5.6);
    } else {
      walkPhase += safeDt * 1.45;
    }
    moveBlend = THREE.MathUtils.damp(
      moveBlend,
      isMoving ? 1 : 0,
      safeDt > 0 ? 10 : 999,
      Math.max(safeDt, 0.016),
    );

    // Periodic blink during calm patrol / inspect
    if (effectiveMood === 'calm' || effectiveMood === 'inspect') {
      if (blinkActive > 0) {
        blinkActive -= safeDt;
      } else {
        blinkTimer -= safeDt;
        if (blinkTimer <= 0) {
          blinkActive = 0.13;
          blinkTimer = 3.0 + Math.random() * 2.8;
        }
      }
    } else {
      blinkActive = 0;
    }

    if (effectiveMood === 'chase') {
      setExpression('angry3', 'sharpestteeth');
    } else if (effectiveMood === 'surprised') {
      setExpression('surprise', 'O');
    } else if (effectiveMood === 'annoyed') {
      setExpression('annoyed', 'grr');
    } else if (effectiveMood === 'inspect') {
      setExpression(blinkActive > 0 ? 'blink' : 'ugh', 'um');
    } else {
      setExpression(blinkActive > 0 ? 'blink' : 'default', 'frown');
    }

    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);
    const breath = Math.sin(totalTime * 1.8) * 0.025;

    // 1. Pelvis vertical bounce & subtle sway
    if (bones.pelvis) {
      bones.pelvis.position.set(
        basePelvisPos.x + c * 0.012 * moveBlend,
        basePelvisPos.y +
          THREE.MathUtils.lerp(
            Math.sin(totalTime * 1.6) * 0.008,
            Math.abs(s) * (isChase ? 0.05 : 0.03),
            moveBlend,
          ),
        basePelvisPos.z,
      );
    }

    // 2. Torso & head (calm upright, inspecting notes in hand, annoyed head-shake, or chase lean)
    const chestPitch =
      (isChase ? 0.2 : effectiveMood === 'inspect' ? 0.09 : 0.03) + breath;
    const headPitch = isChase
      ? -0.14
      : effectiveMood === 'inspect'
        ? 0.22 + Math.sin(totalTime * 1.6) * 0.03
        : effectiveMood === 'surprised'
          ? -0.1
          : Math.sin(totalTime * 1.2) * 0.035;
    const headYaw =
      effectiveMood === 'annoyed' && !isMoving
        ? Math.sin(totalTime * 5.2) * 0.14
        : effectiveMood === 'inspect' && !isMoving
          ? -0.16 + Math.sin(totalTime * 1.1) * 0.06
          : isAlert
            ? Math.sin(totalTime * 2.4) * 0.28
            : THREE.MathUtils.lerp(Math.sin(totalTime * 0.85) * 0.08, -s * 0.04, moveBlend);

    applyEuler(
      bones.chest,
      baseQuats.chest,
      chestPitch,
      THREE.MathUtils.lerp(
        Math.sin(totalTime * 0.9) * 0.025,
        s * (isChase ? 0.09 : 0.05),
        moveBlend,
      ),
      c * 0.025 * moveBlend,
    );
    applyEuler(
      bones.head,
      baseQuats.head,
      headPitch,
      headYaw,
      isChase ? Math.sin(totalTime * 7.0) * 0.07 : effectiveMood === 'annoyed' ? 0.06 : 0.035,
    );

    // 3. Arms lowered cleanly from T-pose + character-local X forward/back walk swing!
    // (Verified in Three.js: local Z=-1.36 / +1.36 drops hands straight down beside hips)
    const armSwingAmp = THREE.MathUtils.lerp(0.03, isChase ? 0.56 : 0.34, moveBlend);
    const armHoldOut = Math.abs(breath) * 0.5;
    // Left arm swings opposite Left leg; Right arm (holding papers) lifts when reading/inspecting
    const leftSwingX = isChase ? -0.52 + s * armSwingAmp : s * armSwingAmp;
    const rightSwingX =
      effectiveMood === 'inspect' && !isMoving
        ? -0.54
        : effectiveMood === 'annoyed' && !isMoving
          ? -0.28
          : isChase
            ? -0.44 - s * armSwingAmp
            : -0.18 - s * armSwingAmp * 0.65;

    // Refresh character's world quaternion after heading rotation changes
    root.updateWorldMatrix(true, false);
    root.getWorldQuaternion(_rootWorldQ);

    poseArmWorldSwing(bones.upperArmL, baseQuats.upperArmL, -1.36 - armHoldOut, leftSwingX);
    poseArmWorldSwing(bones.upperArmR, baseQuats.upperArmR, 1.36 + armHoldOut, rightSwingX);

    // Natural forward elbow bend (strictly around character-local X so elbows never bend sideways)
    poseArmWorldSwing(bones.forearmL, baseQuats.forearmL, 0, isChase ? -0.62 : -0.22);
    poseArmWorldSwing(
      bones.forearmR,
      baseQuats.forearmR,
      0,
      effectiveMood === 'inspect' && !isMoving ? -0.82 : isChase ? -0.58 : -0.42,
    );

    // 4. Verified FORWARD/BACK leg stride around local Z!
    // (upperleg.L: Z < 0 moves leg forward +Z; upperleg.R: Z > 0 moves leg forward +Z)
    const legAmp = (isChase ? 0.58 : 0.38) * moveBlend;
    const leftLegZ = -s * legAmp;
    const rightLegZ = -s * legAmp; // opposite phase: -s < 0 swings L forward & R back!
    applyLocalZ(bones.upperLegL, baseQuats.upperLegL, leftLegZ);
    applyLocalZ(bones.upperLegR, baseQuats.upperLegR, rightLegZ);

    // Knee bend backward on lifted/trailing leg (verified: L=+Z bends back, R=-Z bends back)
    applyLocalZ(bones.botLegL, baseQuats.botLegL, Math.max(0, s) * legAmp * 0.62);
    applyLocalZ(bones.botLegR, baseQuats.botLegR, -Math.max(0, -s) * legAmp * 0.62);

    // 5. Dress skirt billows smoothly so legs don't poke awkwardly through it
    const skirtAmp = THREE.MathUtils.lerp(0.025, isChase ? 0.28 : 0.16, moveBlend);
    const billow = Math.abs(s) * skirtAmp;
    applyLocalZ(bones.dressFront, baseQuats.dressFront, -billow - 0.03);
    applyLocalZ(bones.dressFront2, baseQuats.dressFront2, -billow * 0.65);
    applyLocalZ(bones.dressBack, baseQuats.dressBack, -billow - 0.03);
    applyLocalZ(bones.dressBack2, baseQuats.dressBack2, -billow * 0.65);
    // Verified: local X > 0 flares each side outward; local Z adds gentle forward/back sway
    applyEuler(bones.dressL, baseQuats.dressL, billow * 0.28, 0, -c * skirtAmp * 0.22);
    applyEuler(bones.dressR, baseQuats.dressR, billow * 0.28, 0, c * skirtAmp * 0.22);
  };

  const updateJumpscarePose = (progress: number, totalTime: number): void => {
    const t = THREE.MathUtils.clamp(progress, 0, 1);
    setExpression('angry3', t % 0.18 < 0.09 ? 'creepyopen' : 'sharpestteeth');

    const shake = Math.sin(totalTime * 26);
    if (bones.pelvis) {
      bones.pelvis.position.set(basePelvisPos.x, basePelvisPos.y - 0.05, basePelvisPos.z);
    }
    applyEuler(bones.chest, baseQuats.chest, 0.26, shake * 0.06, 0);
    applyEuler(bones.head, baseQuats.head, -0.15, 0, shake * 0.14);

    root.updateWorldMatrix(true, false);
    root.getWorldQuaternion(_rootWorldQ);

    const grabX = -1.15 - t * 0.22 + shake * 0.06;
    poseArmWorldSwing(bones.upperArmL, baseQuats.upperArmL, -1.34, grabX);
    poseArmWorldSwing(bones.upperArmR, baseQuats.upperArmR, 1.34, grabX);
    poseArmWorldSwing(bones.forearmL, baseQuats.forearmL, 0, -0.35);
    poseArmWorldSwing(bones.forearmR, baseQuats.forearmR, 0, -0.35);
    applyLocalZ(bones.upperLegL, baseQuats.upperLegL, -0.16);
    applyLocalZ(bones.upperLegR, baseQuats.upperLegR, 0.14);
    applyLocalZ(bones.botLegL, baseQuats.botLegL, 0.18);
    applyLocalZ(bones.botLegR, baseQuats.botLegR, -0.15);
  };

  const getHeadWorldPosition = (out: THREE.Vector3): boolean => {
    if (bones.head) {
      wrapper.updateMatrixWorld(true);
      bones.head.getWorldPosition(out);
      return true;
    }
    wrapper.getWorldPosition(out);
    out.y += 2.1;
    return false;
  };

  // Apply posed walk stance immediately on frame 0 so she NEVER flashes in T-pose
  updatePose(0, 0, 'PATROL', 0);

  // Ground her feet onto y = 0 accurately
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

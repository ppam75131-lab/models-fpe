import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { AbbieAnimInput, AbbieController } from './abbieLoader';
import { applyFaceDecalMaterialSettings } from './faceMorph';
import { isZipEmote } from './emotes';

export type ZipEmoteId = 'zip_akage' | 'zip_running' | 'zip_static';

const ZIP_MODEL_URL = '/models/zip.glb';
const ZIP_MODEL_FALLBACK_URL =
  'https://raw.githubusercontent.com/ppam75131-lab/models-fpe/main/ZipV2.glb';
const ZIP_EMOTE_URLS: Record<ZipEmoteId, string> = {
  zip_akage: '/models/zip_akage.glb',
  zip_running: '/models/zip_running.glb',
  zip_static: '/models/zip_static.glb',
};
const ZIP_EMOTE_FALLBACK_URLS: Record<ZipEmoteId, string> = {
  zip_akage:
    'https://raw.githubusercontent.com/ppam75131-lab/models-fpe/main/emote-animation/ZipV2_akage.glb',
  zip_running:
    'https://raw.githubusercontent.com/ppam75131-lab/models-fpe/main/emote-animation/ZipV2_running.glb',
  zip_static:
    'https://raw.githubusercontent.com/ppam75131-lab/models-fpe/main/emote-animation/ZipV2_static.glb',
};

const OPEN_EYE_PREFIXES = ['default', 'angry', 'annoyed', 'surprise', 'surprise2', 'wideeye'];
const COLLIDING_NODE_NAMES = new Set(['tail', 'hair', 'swirl', 'head']);

const FACE_MAT_NAMES = new Set([
  'eyebrow',
  'eyebrow confuse',
  'angry',
  'annoyed',
  'blink down',
  'blink up',
  'default',
  'surprise',
  'surprise2',
  'triangle',
  'xd2',
  'wideeye',
  'ah happy',
  'ah triangle',
  'ah white',
  'ahh',
  'awooga',
  'bigsmile',
  'bigsmile2',
  'bigsmile3',
  'chuckle',
  'frown',
  'grin',
  'grin2',
  'grit',
  'happy',
  'happy sharp teeth',
  'mew',
  'munch',
  'o',
  'oh',
  'smile',
  'smiletooth',
  'smug',
  'smugtooth',
  'tongue',
  'uh',
  'um',
  'um2',
  'v',
  'yap',
  'yap2',
  'yaptri',
  'yaptritooth',
  'yell',
  'yepwhite',
  '228',
]);

// Module-scope cache so all 4 player slots share one fetch per Zip emote GLB
const cachedEmoteClips: Partial<Record<ZipEmoteId, THREE.AnimationClip>> = {};
const emoteClipPromises: Partial<Record<ZipEmoteId, Promise<THREE.AnimationClip | null>>> = {};

function normKey(name: string): string {
  return name.toLowerCase().replace(/[._\s]/g, '');
}

function normMatKey(name: string): string {
  return name.toLowerCase().trim();
}

async function loadGltfWithFallback(
  loader: GLTFLoader,
  primaryUrl: string,
  fallbackUrl: string,
) {
  try {
    return await loader.loadAsync(primaryUrl);
  } catch {
    return await loader.loadAsync(fallbackUrl);
  }
}

function loadZipEmoteClip(emoteId: ZipEmoteId): Promise<THREE.AnimationClip | null> {
  if (cachedEmoteClips[emoteId]) {
    return Promise.resolve(cachedEmoteClips[emoteId]!);
  }
  const existing = emoteClipPromises[emoteId];
  if (existing) return existing;

  const loader = new GLTFLoader();
  const promise = loadGltfWithFallback(
    loader,
    ZIP_EMOTE_URLS[emoteId],
    ZIP_EMOTE_FALLBACK_URLS[emoteId],
  )
    .then((gltf) => {
      const clip = gltf.animations[0];
      if (!clip) {
        delete emoteClipPromises[emoteId];
        return null;
      }
      cachedEmoteClips[emoteId] = clip;
      return clip;
    })
    .catch((err) => {
      delete emoteClipPromises[emoteId];
      console.error(`Failed to load Zip emote clip (${emoteId}):`, err);
      return null;
    });

  emoteClipPromises[emoteId] = promise;
  return promise;
}

function keepZipUnlitMaterial(
  mat: THREE.Material,
  isFaceDecal: boolean,
): THREE.MeshBasicMaterial {
  const src = mat as THREE.MeshBasicMaterial & THREE.MeshStandardMaterial;
  const key = normMatKey(mat.name || '');

  const basic = new THREE.MeshBasicMaterial({
    name: mat.name,
    map: src.map ?? null,
    color: src.color ? src.color.clone() : new THREE.Color(0xffffff),
    // Preserve glTF doubleSided flag so inverted-hull outlines cull properly
    side: src.side,
    toneMapped: false,
  });

  if (basic.map) {
    basic.map.colorSpace = THREE.SRGBColorSpace;
    basic.map.anisotropy = 4;
  }

  if (isFaceDecal) {
    applyFaceDecalMaterialSettings(basic, key === '228' ? 0.35 : 0.32);
    basic.side = THREE.DoubleSide;
  } else if (src.transparent && src.opacity < 0.99) {
    basic.transparent = true;
    basic.opacity = src.opacity;
  }

  return basic;
}

/**
 * Remaps tracks from a Zip emote GLB clip onto zip.glb's exact bone & morph-mesh names
 * so 100% of bone transforms and facial morphTargetInfluences bind unambiguously.
 */
function retargetZipClip(
  rawClip: THREE.AnimationClip,
  bonesByNorm: Map<string, THREE.Object3D>,
  morphMeshesByName: Map<string, THREE.Mesh>,
  morphMeshesByGroup: Map<string, THREE.Mesh[]>,
): THREE.AnimationClip {
  const tracks: THREE.KeyframeTrack[] = [];

  for (const track of rawClip.tracks) {
    const dotIdx = track.name.lastIndexOf('.');
    if (dotIdx <= 0) continue;
    const rawTarget = track.name.slice(0, dotIdx);
    const prop = track.name.slice(dotIdx + 1);

    if (prop === 'morphTargetInfluences') {
      const direct = morphMeshesByName.get(rawTarget);
      if (direct) {
        const cloned = track.clone();
        cloned.name = `${direct.name}.morphTargetInfluences`;
        tracks.push(cloned);
        continue;
      }
      // Fallback: match by group name if GLTFLoader named a single primitive directly
      const groupList = morphMeshesByGroup.get(normKey(rawTarget));
      if (groupList && groupList.length > 0) {
        for (const m of groupList) {
          const cloned = track.clone();
          cloned.name = `${m.name}.morphTargetInfluences`;
          tracks.push(cloned);
        }
      }
      continue;
    }

    const bone = bonesByNorm.get(normKey(rawTarget));
    if (!bone || !bone.name) continue;
    const cloned = track.clone();
    cloned.name = `${bone.name}.${prop}`;
    tracks.push(cloned);
  }

  return new THREE.AnimationClip(rawClip.name, rawClip.duration, tracks);
}

interface ZipBones {
  baseIK: THREE.Object3D | null;
  pelvis: THREE.Object3D | null;
  chest: THREE.Object3D | null;
  neck: THREE.Object3D | null;
  head: THREE.Object3D | null;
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
  tail: THREE.Object3D | null;
  tail2: THREE.Object3D | null;
  wingL: THREE.Object3D | null;
  wingR: THREE.Object3D | null;
  skirtF: THREE.Object3D | null;
  skirtB: THREE.Object3D | null;
}

export async function loadZipModel(): Promise<AbbieController> {
  const loader = new GLTFLoader();
  const gltf = await loadGltfWithFallback(loader, ZIP_MODEL_URL, ZIP_MODEL_FALLBACK_URL);
  const root = gltf.scene;
  // Zip's raw GLB height is already ~1.79m (matching Abbie & Bubble)
  root.scale.setScalar(1.0);

  const wrapper = new THREE.Group();
  wrapper.name = 'Zip3DRoot';
  wrapper.add(root);

  const createdMats: THREE.Material[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableTexs: THREE.Texture[] = [];
  const seenTex = new Set<THREE.Texture>();

  // 1) Collect actual skeleton bones first so AnimationMixer never collides with meshes named head/hair/tail/swirl
  const boneObjects = new Set<THREE.Object3D>();
  const bonesByNorm = new Map<string, THREE.Object3D>();
  root.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh && obj.skeleton) {
      for (const b of obj.skeleton.bones) {
        boneObjects.add(b);
        if (b.name) {
          const k = normKey(b.name);
          if (!bonesByNorm.has(k)) bonesByNorm.set(k, b);
        }
      }
    }
  });
  const armature = root.getObjectByName('Armature');
  if (armature) {
    armature.traverse((obj) => {
      if (obj.name && !(obj instanceof THREE.Mesh) && !boneObjects.has(obj)) {
        const k = normKey(obj.name);
        if (!bonesByNorm.has(k)) {
          boneObjects.add(obj);
          bonesByNorm.set(k, obj);
        }
      }
    });
  }

  // Rename non-bone mesh/group nodes that share names with skeleton bones (`tail`, `hair`, `swirl`, `head`)
  root.traverse((obj) => {
    if (!boneObjects.has(obj) && COLLIDING_NODE_NAMES.has(obj.name)) {
      obj.name = `__mesh_${obj.name}`;
    }
  });

  const getBone = (...aliases: string[]): THREE.Object3D | null => {
    for (const a of aliases) {
      const hit = bonesByNorm.get(normKey(a));
      if (hit) return hit;
    }
    return null;
  };

  const bones: ZipBones = {
    baseIK: getBone('baseIK'),
    pelvis: getBone('pelvis'),
    chest: getBone('chest'),
    neck: getBone('neck'),
    head: getBone('head'),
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
    tail: getBone('tail'),
    tail2: getBone('tail2'),
    wingL: getBone('wing.L', 'wingL'),
    wingR: getBone('wing.R', 'wingR'),
    skirtF: getBone('skirtF'),
    skirtB: getBone('skirtB'),
  };

  // 2) Convert materials to unlit FPE look & index morph meshes + pupils
  const morphMeshes: THREE.Mesh[] = [];
  const morphMeshesByName = new Map<string, THREE.Mesh>();
  const morphMeshesByGroup = new Map<string, THREE.Mesh[]>();
  const eyeMorphMeshes: THREE.Mesh[] = [];
  const eyebrowMorphMeshes: THREE.Mesh[] = [];
  const mouthMorphMeshes: THREE.Mesh[] = [];
  const pupilMeshes: THREE.Object3D[] = [];

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.frustumCulled = false;
    disposableGeos.push(obj.geometry);

    const parentName = obj.parent?.name ? normKey(obj.parent.name) : '';
    const objNameLower = (obj.name || '').toLowerCase();
    if (objNameLower.startsWith('pupils') || parentName === 'pupils') {
      pupilMeshes.push(obj);
    }

    if (obj.morphTargetDictionary && obj.morphTargetInfluences) {
      morphMeshes.push(obj);
      if (obj.name) morphMeshesByName.set(obj.name, obj);
      if (parentName) {
        const list = morphMeshesByGroup.get(parentName) ?? [];
        list.push(obj);
        morphMeshesByGroup.set(parentName, list);
      }
      if (parentName === 'eyes' || objNameLower.startsWith('eyes')) {
        eyeMorphMeshes.push(obj);
      } else if (parentName === 'eyebrows' || objNameLower.startsWith('eyebrows')) {
        eyebrowMorphMeshes.push(obj);
      } else if (parentName === 'mouths' || objNameLower.startsWith('mouths')) {
        mouthMorphMeshes.push(obj);
      }
    }

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const converted = mats.map((m) => {
      const mKey = normMatKey(m?.name || '');
      const isFace =
        FACE_MAT_NAMES.has(mKey) ||
        parentName === 'eyes' ||
        parentName === 'eyebrows' ||
        parentName === 'mouths';
      const next = keepZipUnlitMaterial(m, isFace);
      createdMats.push(next);
      if (next.map && !seenTex.has(next.map)) {
        seenTex.add(next.map);
        disposableTexs.push(next.map);
      }
      return next;
    });
    obj.material = Array.isArray(obj.material) ? converted : converted[0];
  });

  // Ensure all morph primitive meshes stay visible so forward-popping shape keys work in both idle & emotes
  for (const m of morphMeshes) {
    m.visible = true;
  }

  // 3) Save full rest pose for ALL bones so we cleanly reset after stopping any GLB emote mixer action
  const restBoneTransforms: Array<{
    bone: THREE.Object3D;
    pos: THREE.Vector3;
    quat: THREE.Quaternion;
    scale: THREE.Vector3;
  }> = [];
  for (const b of boneObjects) {
    restBoneTransforms.push({
      bone: b,
      pos: b.position.clone(),
      quat: b.quaternion.clone(),
      scale: b.scale.clone(),
    });
  }
  const restoreRestSkeleton = () => {
    for (let i = 0; i < restBoneTransforms.length; i++) {
      const e = restBoneTransforms[i];
      e.bone.position.copy(e.pos);
      e.bone.quaternion.copy(e.quat);
      e.bone.scale.copy(e.scale);
    }
  };

  // Helper to drive Zip's named morph targets cleanly for procedural (non-emote) expressions
  let lastProcFaceKey = '';
  const setProceduralFace = (faceKey: 'normal' | 'scared' | 'downed' | 'happy') => {
    if (faceKey === lastProcFaceKey) return;
    lastProcFaceKey = faceKey;

    const zeroGroup = (list: THREE.Mesh[]) => {
      for (const m of list) {
        if (!m.morphTargetInfluences) continue;
        for (let i = 0; i < m.morphTargetInfluences.length; i++) {
          m.morphTargetInfluences[i] = 0;
        }
      }
    };
    const setTargets = (list: THREE.Mesh[], names: string[]) => {
      const want = new Set(names);
      for (const m of list) {
        const dict = m.morphTargetDictionary;
        const inf = m.morphTargetInfluences;
        if (!dict || !inf) continue;
        for (const key of want) {
          const idx = dict[key];
          if (idx !== undefined) inf[idx] = 1;
        }
      }
    };

    zeroGroup(eyebrowMorphMeshes);
    zeroGroup(eyeMorphMeshes);
    zeroGroup(mouthMorphMeshes);

    if (faceKey === 'downed') {
      setTargets(eyebrowMorphMeshes, ['eyebrow confuseL', 'eyebrow confuseR']);
      setTargets(eyeMorphMeshes, ['XD2L', 'XD2R']);
      setTargets(mouthMorphMeshes, ['frown']);
    } else if (faceKey === 'scared') {
      setTargets(eyebrowMorphMeshes, ['eyebrow confuseL', 'eyebrow confuseR']);
      setTargets(eyeMorphMeshes, ['surpriseL', 'surpriseR']);
      setTargets(mouthMorphMeshes, ['oh']);
    } else if (faceKey === 'happy') {
      setTargets(eyebrowMorphMeshes, ['eyebrowL', 'eyebrowR']);
      setTargets(eyeMorphMeshes, ['blink upL', 'blink upR']);
      setTargets(mouthMorphMeshes, ['happy']);
    } else {
      setTargets(eyebrowMorphMeshes, ['eyebrowL', 'eyebrowR']);
      setTargets(eyeMorphMeshes, ['defaultL', 'defaultR']);
      setTargets(mouthMorphMeshes, ['smile']);
    }

    const showPupils = faceKey === 'normal' || faceKey === 'scared';
    for (const p of pupilMeshes) p.visible = showPupils;
  };
  setProceduralFace('normal');

  const syncPupilsFromMorphs = () => {
    let anyOpenEyeActive = false;
    for (const m of eyeMorphMeshes) {
      const dict = m.morphTargetDictionary;
      const inf = m.morphTargetInfluences;
      if (!dict || !inf) continue;
      for (const k in dict) {
        const lower = k.toLowerCase();
        if (OPEN_EYE_PREFIXES.some((p) => lower.startsWith(p))) {
          if (inf[dict[k]] > 0.35) {
            anyOpenEyeActive = true;
            break;
          }
        }
      }
      if (anyOpenEyeActive) break;
    }
    for (const p of pupilMeshes) {
      p.visible = anyOpenEyeActive;
    }
  };

  // 4) Held props: compact flashlight (hand.R) + tablet (hand.L)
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

  const tabletProp = new THREE.Group();
  const tabGeo = new THREE.BoxGeometry(0.24, 0.17, 0.022);
  const tabMat = new THREE.MeshBasicMaterial({ color: 0x1e293b, toneMapped: false });
  const screenGeo = new THREE.PlaneGeometry(0.2, 0.13);
  const screenMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, toneMapped: false });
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

  // 5) Setup AnimationMixer + background pre-load of Zip's 3 custom emote GLB clips
  const mixer = new THREE.AnimationMixer(root);
  const emoteActions: Partial<Record<ZipEmoteId, THREE.AnimationAction>> = {};
  let disposed = false;

  (['zip_akage', 'zip_running', 'zip_static'] as ZipEmoteId[]).forEach((id) => {
    void loadZipEmoteClip(id).then((rawClip) => {
      if (disposed || !rawClip) return;
      const retargeted = retargetZipClip(
        rawClip,
        bonesByNorm,
        morphMeshesByName,
        morphMeshesByGroup,
      );
      if (retargeted.tracks.length === 0) return;
      const action = mixer.clipAction(retargeted);
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.clampWhenFinished = false;
      emoteActions[id] = action;
    });
  });

  let activeMixerEmote: ZipEmoteId | null = null;

  // Save base quaternions & baseIK height for procedural animation
  const saveQuat = (o: THREE.Object3D | null) => (o ? o.quaternion.clone() : new THREE.Quaternion());
  const baseQ = {
    pelvis: saveQuat(bones.pelvis),
    chest: saveQuat(bones.chest),
    neck: saveQuat(bones.neck),
    head: saveQuat(bones.head),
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
    tail: saveQuat(bones.tail),
    tail2: saveQuat(bones.tail2),
    wingL: saveQuat(bones.wingL),
    wingR: saveQuat(bones.wingR),
    skirtF: saveQuat(bones.skirtF),
    skirtB: saveQuat(bones.skirtB),
  };
  const baseIKPos = bones.baseIK ? bones.baseIK.position.clone() : new THREE.Vector3();

  // Math temporaries (zero GC per frame)
  const _axisX = new THREE.Vector3(1, 0, 0);
  const _axisZ = new THREE.Vector3(0, 0, 1);
  const _localAxis = new THREE.Vector3();
  const _parentWorldQ = new THREE.Quaternion();
  const _rootWorldQ = new THREE.Quaternion();
  const _qLocal = new THREE.Quaternion();
  const _qWorldSwing = new THREE.Quaternion();
  const _euler = new THREE.Euler(0, 0, 0, 'XYZ');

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

  const applyLocalZ = (bone: THREE.Object3D | null, base: THREE.Quaternion, rz: number) => {
    if (!bone) return;
    _qLocal.setFromAxisAngle(_axisZ, rz);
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
      bone.parent.updateWorldMatrix(true, false);
      bone.parent.getWorldQuaternion(_parentWorldQ);
      _localAxis.copy(_axisX).applyQuaternion(_rootWorldQ).applyQuaternion(_parentWorldQ.invert());
      _qWorldSwing.setFromAxisAngle(_localAxis, charXSwing);
      bone.quaternion.premultiply(_qWorldSwing);
    }
  };

  let walkPhase = 0;
  let moveBlend = 0;
  let crouchBlend = 0;
  let lockerBlend = 0;
  let downedBlend = 0;
  let flashlightBlend = 1;
  let tabletBlend = 0;

  const stopMixerIfNeeded = () => {
    if (!activeMixerEmote) return;
    const prev = emoteActions[activeMixerEmote];
    if (prev) prev.stop();
    mixer.stopAllAction();
    activeMixerEmote = null;
    root.rotation.set(0, 0, 0);
    restoreRestSkeleton();
    lastProcFaceKey = '';
  };

  const updatePose = (inp: AbbieAnimInput): void => {
    const dt = Math.min(0.05, Math.max(0, inp.dt));
    const isMoving = inp.speed > 0.14 && inp.posture !== 'downed';
    const isCrouch = inp.posture === 'crouching' || inp.posture === 'hiding_desk';
    const isLocker = inp.posture === 'hiding_locker';
    const isDowned = inp.posture === 'downed';
    const zipEmoteId: ZipEmoteId | null =
      !isMoving &&
      !isCrouch &&
      !isLocker &&
      !isDowned &&
      !inp.tabletOpen &&
      isZipEmote(inp.activeEmote)
        ? inp.activeEmote
        : null;
    const wantZipEmote = zipEmoteId !== null;

    // ─── Mode A: Custom Zip GLB Emote synced strictly to audio track clock ───
    if (zipEmoteId) {
      const action = emoteActions[zipEmoteId];
      if (action) {
        if (activeMixerEmote !== zipEmoteId) {
          if (activeMixerEmote) {
            emoteActions[activeMixerEmote]?.stop();
          }
          mixer.stopAllAction();
          restoreRestSkeleton();
          // Reset morph weights so only animated tracks in the clip show up
          for (const m of morphMeshes) {
            if (!m.morphTargetInfluences) continue;
            for (let i = 0; i < m.morphTargetInfluences.length; i++) {
              m.morphTargetInfluences[i] = 0;
            }
          }
          action.reset().play();
          activeMixerEmote = zipEmoteId;
          lastProcFaceKey = '';
        }

        const clipDur = Math.max(0.001, action.getClip().duration);
        const rawSyncTime = inp.emoteTrackTime ?? inp.emoteTime ?? inp.totalTime;
        const wrappedTime = ((Math.max(0, rawSyncTime) % clipDur) + clipDur) % clipDur;

        mixer.setTime(wrappedTime);
        syncPupilsFromMorphs();

        // Hide held props during Zip's custom showcase emotes for clean silhouettes
        flashlightProp.visible = false;
        tabletProp.visible = false;
        return;
      }
    }

    // ─── Mode B: Standard procedural movement / stealth / idle animations ───
    stopMixerIfNeeded();

    const runMult = inp.sprinting ? 1.55 : isCrouch ? 0.72 : 1.0;
    walkPhase += dt * (isMoving ? 6.8 * runMult : 1.6);

    const dampK = dt > 0 ? 11 : 999;
    moveBlend = THREE.MathUtils.damp(moveBlend, isMoving ? 1 : 0, dampK, Math.max(dt, 0.016));
    crouchBlend = THREE.MathUtils.damp(crouchBlend, isCrouch ? 1 : 0, dampK, Math.max(dt, 0.016));
    lockerBlend = THREE.MathUtils.damp(lockerBlend, isLocker && !isMoving ? 1 : 0, 12, Math.max(dt, 0.016));
    downedBlend = THREE.MathUtils.damp(downedBlend, isDowned ? 1 : 0, 8, Math.max(dt, 0.016));
    flashlightBlend = THREE.MathUtils.damp(
      flashlightBlend,
      inp.flashlightOn && !inp.tabletOpen && !isDowned && !isLocker && !wantZipEmote ? 1 : 0,
      12,
      Math.max(dt, 0.016),
    );
    tabletBlend = THREE.MathUtils.damp(
      tabletBlend,
      inp.tabletOpen && !isDowned ? 1 : 0,
      12,
      Math.max(dt, 0.016),
    );

    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);
    const breath = Math.sin(inp.totalTime * (inp.threatLevel > 0.45 ? 4.4 : 2.1)) * 0.025;

    // Expressive Zip face morphs when moving/stealth/downed
    if (isDowned) {
      setProceduralFace('downed');
    } else if (inp.threatLevel > 0.45 || inp.posture === 'carried') {
      setProceduralFace('scared');
    } else {
      setProceduralFace('normal');
    }

    // 1. Legs, knee bend, foot grounding & exact baseIK drop (local Z matches Zip/Bubble skeleton!)
    const legAmp = (inp.sprinting ? 0.68 : isCrouch ? 0.34 : 0.45) * moveBlend;
    const crouchThigh = crouchBlend * 0.96 + lockerBlend * 0.14;
    const crouchKnee = crouchBlend * 1.82 + lockerBlend * 0.24;
    const downedThigh = downedBlend * 1.15;
    const downedKnee = downedBlend * 0.42;

    applyLocalZ(bones.thighL, baseQ.thighL, -s * legAmp - crouchThigh - downedThigh);
    applyLocalZ(bones.thighR, baseQ.thighR, -s * legAmp + crouchThigh + downedThigh);

    const walkKneeL = isCrouch ? -s * legAmp * 0.32 : Math.max(0, s) * legAmp * 0.75;
    const walkKneeR = isCrouch ? s * legAmp * 0.32 : Math.max(0, -s) * legAmp * 0.75;
    const kneeBendL = Math.max(0, walkKneeL + crouchKnee + downedKnee);
    const kneeBendR = Math.max(0, walkKneeR + crouchKnee + downedKnee);
    applyLocalZ(bones.ankleL, baseQ.ankleL, kneeBendL);
    applyLocalZ(bones.ankleR, baseQ.ankleR, -kneeBendR);

    // Keep feet planted parallel to floor in crouch & gentle heel-toe tilt on walk
    const footFlatL = Math.max(0, (kneeBendL - (crouchThigh + s * legAmp * 0.35)) * 0.86) * crouchBlend;
    const footFlatR = Math.max(0, (kneeBendR - (crouchThigh - s * legAmp * 0.35)) * 0.86) * crouchBlend;
    const walkFootL = isMoving ? -Math.max(0, -s) * legAmp * 0.2 * (1 - crouchBlend * 0.45) : 0;
    const walkFootR = isMoving ? -Math.max(0, s) * legAmp * 0.2 * (1 - crouchBlend * 0.45) : 0;
    applyLocalZ(bones.footL, baseQ.footL, -(footFlatL + walkFootL));
    applyLocalZ(bones.footR, baseQ.footR, footFlatR + walkFootR);

    // Flare front & back skirt gently over bent knees
    const frontFlare = Math.max(0, Math.abs(s)) * legAmp * 0.36 + crouchBlend * 0.68;
    const backFlare = Math.max(0, Math.abs(s)) * legAmp * 0.22 + crouchBlend * 0.28;
    applyLocalZ(bones.skirtF, baseQ.skirtF, frontFlare);
    applyLocalZ(bones.skirtB, baseQ.skirtB, backFlare);

    // Exact thigh (0.256) + shin (0.336) vertical shortening keeps Zip's boots grounded
    const crouchDropY =
      0.256 * (1 - Math.cos(crouchThigh)) +
      0.336 * (1 - Math.cos(Math.max(0, crouchKnee - crouchThigh)));
    const bob = isMoving
      ? Math.abs(s) * (inp.sprinting ? 0.055 : isCrouch ? 0.02 : 0.03) * moveBlend
      : Math.sin(inp.totalTime * 1.9) * 0.008;
    const emoteWaitHop = wantZipEmote ? Math.abs(Math.sin(inp.totalTime * 6)) * 0.06 : 0;
    const dropY = crouchDropY + downedBlend * 0.42;
    const swayX = isMoving ? c * 0.014 * moveBlend : 0;
    const crouchBackZ = -crouchBlend * 0.045 - lockerBlend * 0.04;
    if (bones.baseIK) {
      bones.baseIK.position.set(
        baseIKPos.x + swayX,
        baseIKPos.y - dropY + bob + emoteWaitHop,
        baseIKPos.z + crouchBackZ,
      );
    }

    // 2. Chest lean & twist
    const throwWave = inp.throwAnim > 0 ? Math.sin(inp.throwAnim * Math.PI) : 0;
    const interactWave = inp.interactAnim > 0 ? Math.sin(inp.interactAnim * Math.PI) : 0;
    const torsoPitch =
      (inp.sprinting ? 0.16 : 0.04) * moveBlend +
      crouchBlend * 0.42 +
      downedBlend * 0.3 +
      interactWave * 0.2 +
      breath;
    const torsoYaw =
      (isMoving ? s * (inp.sprinting ? 0.13 : isCrouch ? 0.085 : 0.065) * moveBlend : 0) +
      (inp.throwAnim > 0.55 ? (-0.34 * (inp.throwAnim - 0.55)) / 0.45 : throwWave * 0.2);
    const torsoRoll = isMoving ? c * 0.022 * moveBlend : 0;
    applyEuler(bones.chest, baseQ.chest, torsoPitch, torsoYaw, torsoRoll);

    // 3. Neck & head counter-pitch so Zip keeps looking straight forward
    applyEuler(bones.neck, baseQ.neck, -torsoPitch * (0.18 + crouchBlend * 0.2), 0, 0);
    const headPitch =
      -torsoPitch * (0.42 + crouchBlend * 0.22) +
      (isDowned ? 0.22 : Math.sin(inp.totalTime * 1.4) * 0.024);
    const headYaw =
      (isMoving ? -torsoYaw * 0.55 : Math.sin(inp.totalTime * 0.85) * 0.06) +
      (inp.threatLevel > 0.5 ? Math.sin(inp.totalTime * 18) * 0.03 : 0);
    applyEuler(bones.head, baseQ.head, headPitch, headYaw, downedBlend * 0.18);

    // 4. Arms lowered cleanly from T-pose (NEGATIVE Z lowers L, POSITIVE Z lowers R — matches Bubble!)
    const armSwingAmp = (inp.sprinting ? 0.72 : isCrouch ? 0.26 : 0.4) * moveBlend;
    let leftSwingX = -s * armSwingAmp + 0.02 * breath - crouchBlend * 0.22;
    let rightSwingX = s * armSwingAmp - 0.02 * breath - crouchBlend * 0.22;
    let leftElbowX =
      -(isMoving ? (inp.sprinting ? 0.78 : 0.32) * moveBlend + 0.14 : 0.14) - crouchBlend * 0.32;
    let rightElbowX =
      -(isMoving ? (inp.sprinting ? 0.78 : 0.32) * moveBlend + 0.14 : 0.14) - crouchBlend * 0.32;
    const leftSpread = -Math.abs(breath) * 0.5;
    const rightSpread = Math.abs(breath) * 0.5;

    const crouchFlashSwing = THREE.MathUtils.lerp(-0.92, -0.74, crouchBlend);
    const crouchFlashElbow = THREE.MathUtils.lerp(-0.34, -0.52, crouchBlend);
    rightSwingX = THREE.MathUtils.lerp(
      rightSwingX,
      crouchFlashSwing + s * 0.05 * moveBlend,
      flashlightBlend,
    );
    rightElbowX = THREE.MathUtils.lerp(rightElbowX, crouchFlashElbow, flashlightBlend);

    if (tabletBlend > 0.01) {
      leftSwingX = THREE.MathUtils.lerp(leftSwingX, -0.88, tabletBlend);
      rightSwingX = THREE.MathUtils.lerp(rightSwingX, -0.84, tabletBlend);
      leftElbowX = THREE.MathUtils.lerp(leftElbowX, -0.95, tabletBlend);
      rightElbowX = THREE.MathUtils.lerp(rightElbowX, -0.95, tabletBlend);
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

    // 5. Dragon tail + wing gentle secondary motion
    const tailFreq = inp.sprinting ? 9.0 : isMoving ? 5.0 : 2.1;
    const tailAmp = inp.sprinting ? 0.18 : isMoving ? 0.12 : 0.07;
    applyEuler(
      bones.tail,
      baseQ.tail,
      -0.05 + Math.sin(inp.totalTime * tailFreq * 0.5) * 0.03,
      Math.sin(inp.totalTime * tailFreq) * tailAmp,
      0,
    );
    applyEuler(
      bones.tail2,
      baseQ.tail2,
      0,
      Math.sin(inp.totalTime * tailFreq - 0.8) * tailAmp * 1.1,
      0,
    );
    const wingFlap =
      Math.sin(inp.totalTime * (inp.sprinting ? 6.8 : 2.4)) * (inp.sprinting ? 0.1 : 0.04);
    applyEuler(bones.wingL, baseQ.wingL, 0, wingFlap, 0);
    applyEuler(bones.wingR, baseQ.wingR, 0, -wingFlap, 0);

    flashlightProp.visible = flashlightBlend > 0.25 && !tabletProp.visible;
    tabletProp.visible = tabletBlend > 0.25;
  };

  const dispose = () => {
    disposed = true;
    mixer.stopAllAction();
    mixer.uncacheRoot(root);
    disposableGeos.forEach((g) => g.dispose());
    createdMats.forEach((m) => m.dispose());
    disposableTexs.forEach((t) => t.dispose());
  };

  return {
    group: wrapper,
    updatePose,
    dispose,
  };
}

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BATTERIES,
  CCTV_CAMERAS,
  EXAM_SUBJECT_META,
  EXIT_GATE_CENTER,
  EXIT_GATE_SWITCHES,
  EXIT_GATE_WIDTH,
  EXAMS,
  OREO_PICKUPS,
  PAPER_PICKUPS,
} from './mapData';
import {
  DETENTION_ROOM_LIST,
  KEY_SPAWN_POOL,
  type DetentionTeacherId,
} from './detentionRooms';
import { MAX_PLAYERS, type EnemyId, type ExamSubject, type PlayerSlot } from './types';
import { createProceduralTexturePack, ProceduralTexturePack } from './textures';
import { loadMissGraceModel, MissGraceController } from './missGraceLoader';
import { loadAbbieModel, AbbieController } from './abbieLoader';
import { loadBubbleModel } from './bubbleLoader';
import { loadZipModel } from './zipLoader';
import {
  loadTeacherModel,
  TeacherRigController,
  HostileTeacherId,
} from './teachersLoader';
import {
  loadLoafModel,
  LoafId,
  LoafRigController,
} from './loafsLoader';
import {
  AnimatedDoorRef,
  loadFpeSchoolMap,
  LockerSpriteTextures,
  SchoolCeilingLamp,
  SchoolLockerSpot,
  SchoolNavGrid,
} from './fpeSchoolLoader';
import {
  ClaireCharController,
  ClaireRoomZoneData,
  loadClaireCharacter,
  loadClaireRoom,
  SCHOOL_CLAIRE_DOOR_POS,
} from './claireLoader';

export interface SceneExamRef {
  id: string;
  x: number;
  z: number;
  roomLabel: string;
  subject: ExamSubject;
  mesh: THREE.Group;
  sheetMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshBasicMaterial;
  outlineMat: THREE.LineBasicMaterial;
  collected: boolean;
  baseY: number;
}

export interface SceneBatteryRef {
  id: string;
  mesh: THREE.Group;
  collected: boolean;
  baseY: number;
}

export interface SceneLockerRef {
  id: string;
  doorPivot: THREE.Group;
  openAmount: number;
}

export interface ScenePaperPickupRef {
  id: string;
  mesh: THREE.Group;
  collected: boolean;
  baseY: number;
}

export interface SceneOreoRef {
  id: string;
  x: number;
  z: number;
  roomLabel: string;
  mesh: THREE.Group;
  collected: boolean;
  baseY: number;
}

export interface SceneKeyPickupRef {
  id: string;
  x: number;
  z: number;
  roomLabel: string;
  mesh: THREE.Group;
  collected: boolean;
  baseY: number;
}

export interface DetentionDoorSealRef {
  teacherId: DetentionTeacherId;
  group: THREE.Group;
  padlockMat: THREE.MeshStandardMaterial;
  bandMat: THREE.MeshBasicMaterial;
}

export interface EnemyRigRef {
  id: EnemyId;
  root: THREE.Group;
  bodyPlane: THREE.Mesh;
  armPivot: THREE.Group;
  shadow?: THREE.Mesh;
  eyesLight: THREE.PointLight;
  baseBodyY: number;
  is3dModel?: boolean;
  graceCtrl?: MissGraceController | null;
  teacherCtrl?: TeacherRigController | null;
}

export interface SceneGateSwitchRef {
  id: 'left' | 'right';
  label: string;
  x: number;
  z: number;
  group: THREE.Group;
  leverPivot: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshBasicMaterial;
}

export interface BuiltSchoolScene {
  scene: THREE.Scene;
  hemiLight: THREE.HemisphereLight;
  moonKeyLight: THREE.DirectionalLight;
  textures: ProceduralTexturePack;
  exams: SceneExamRef[];
  batteries: SceneBatteryRef[];
  paperPickups: ScenePaperPickupRef[];
  oreoPickups: SceneOreoRef[];
  keyPickups: SceneKeyPickupRef[];
  detentionSeals: Record<DetentionTeacherId, DetentionDoorSealRef>;
  lockers: Map<string, SceneLockerRef>;
  gateGroup: THREE.Group;
  gateDoorMat: THREE.MeshStandardMaterial;
  gateBeaconLight: THREE.PointLight;
  gateSwitches: SceneGateSwitchRef[];
  enemyRigs: Record<EnemyId, EnemyRigRef>;
  playerCutouts: THREE.Group[];
  playerCutoutPlanes: THREE.Mesh[];
  playerAbbieCtrls: Array<AbbieController | null>;
  playerBubbleCtrls: Array<AbbieController | null>;
  playerZipCtrls: Array<AbbieController | null>;
  playerTapeOverlays: THREE.Mesh[];
  playerNameSprites: THREE.Sprite[];
  updatePlayerNameBadge: (slot: PlayerSlot, text: string, downed: boolean) => void;
  loafRoots: Record<LoafId, THREE.Group>;
  loafCtrls: Record<LoafId, LoafRigController | null>;
  navGrid: SchoolNavGrid | null;
  animatedDoors: AnimatedDoorRef[];
  schoolLockers: SchoolLockerSpot[];
  ceilingLamps: SchoolCeilingLamp[];
  lampPointLights: THREE.PointLight[];
  lockerSpriteTexs: LockerSpriteTextures | null;
  claireRoom: ClaireRoomZoneData | null;
  claireRoot: THREE.Group;
  clairePrincessCtrl: ClaireCharController | null;
  claireDemonCtrl: ClaireCharController | null;
  claireEyesLight: THREE.PointLight;
  claireDoorBeaconMat: THREE.MeshBasicMaterial;
  claireDoorPivot: THREE.Group | null;
  claireDoorPortalMat: THREE.MeshBasicMaterial | null;
  isMapLoaded: () => boolean;
  setSchoolVisible: (visible: boolean) => void;
  dispose: () => void;
}

function addInkOutline(mesh: THREE.Mesh, color = 0x111111, threshold = 22): void {
  const edges = new THREE.EdgesGeometry(mesh.geometry, threshold);
  const line = new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color, transparent: false }),
  );
  mesh.add(line);
}

export function buildSchoolScene(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  onMapLoaded?: () => void,
  onWarmupAsset?: (obj: THREE.Object3D, textures?: THREE.Texture[]) => void,
): BuiltSchoolScene {
  const scene = new THREE.Scene();
  // Darkened school interior with eerie deep-night fog so ceiling lamps & flashlights carve out pools of light
  scene.background = new THREE.Color(0x07090e);
  scene.fog = new THREE.FogExp2(0x07090e, 0.024);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.02;
  pmremGenerator.dispose();

  const textures = createProceduralTexturePack(renderer.capabilities.getMaxAnisotropy());
  const disposableMats: THREE.Material[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];

  // Subtle dark ambient bounce; actual school illumination comes strictly from ceiling lamps & player flashlights
  const hemi = new THREE.HemisphereLight(0x28324a, 0x080a0f, 0.1);
  scene.add(hemi);

  const moonKey = new THREE.DirectionalLight(0xdce6f5, 0);
  moonKey.position.set(18, 30, 26);
  moonKey.castShadow = false;
  scene.add(moonKey);

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x202226,
    roughness: 0.42,
    metalness: 0.72,
  });
  const inkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x111111,
    roughness: 0.75,
    metalness: 0.15,
  });
  disposableMats.push(darkMetalMat, inkTrimMat);

  // Real hiding lockers & floating door sprites are auto-extracted from FPESchool.glb (col_lockers)
  const lockers = new Map<string, SceneLockerRef>();

  // Exit Gate Beacon marker at the East Demon Door wing (52, -60)
  const gateGroup = new THREE.Group();
  gateGroup.position.set(EXIT_GATE_CENTER.x, 0, EXIT_GATE_CENTER.z);
  const gateDoorGeo = new THREE.PlaneGeometry(EXIT_GATE_WIDTH * 0.7, 3.3);
  const gateDoorMat = new THREE.MeshStandardMaterial({
    map: textures.gateDoorLocked,
    roughness: 0.55,
    metalness: 0.15,
    emissive: new THREE.Color(0xdc2626),
    emissiveIntensity: 0.45,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.78,
  });
  const gateDoor = new THREE.Mesh(gateDoorGeo, gateDoorMat);
  gateDoor.position.set(0, 1.7, 0);
  gateDoor.rotation.y = -Math.PI / 2;
  gateGroup.add(gateDoor);

  const gateBeaconLight = new THREE.PointLight(0xdc2626, 4.5, 16, 1.4);
  gateBeaconLight.position.set(-1.5, 2.8, 0);
  gateGroup.add(gateBeaconLight);
  scene.add(gateGroup);
  disposableGeos.push(gateDoorGeo);
  disposableMats.push(gateDoorMat);

  // Build 2P Co-op Exit Gate Side Lever Consoles (flanking the Exit Gate)
  const gateSwitches: SceneGateSwitchRef[] = [];
  const swBaseGeo = new THREE.BoxGeometry(0.56, 0.92, 0.52);
  const swCollarGeo = new THREE.BoxGeometry(0.64, 0.1, 0.6);
  const swPlateGeo = new THREE.BoxGeometry(0.38, 0.5, 0.06);
  const swArmGeo = new THREE.BoxGeometry(0.08, 0.48, 0.08);
  const swHandleGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.28, 10);
  const swDomeGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.14, 12);
  const swRingGeo = new THREE.RingGeometry(0.46, 0.62, 24);
  const swHandleMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.35,
    metalness: 0.2,
  });
  const swPlateMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1ea,
    roughness: 0.8,
    metalness: 0.05,
  });
  disposableGeos.push(
    swBaseGeo,
    swCollarGeo,
    swPlateGeo,
    swArmGeo,
    swHandleGeo,
    swDomeGeo,
    swRingGeo,
  );
  disposableMats.push(swHandleMat, swPlateMat);

  for (const swDef of EXIT_GATE_SWITCHES) {
    const swGroup = new THREE.Group();
    swGroup.position.set(swDef.x, 0, swDef.z);
    // Face West (-X) toward the approaching East corridor
    swGroup.rotation.y = -Math.PI / 2;

    const collar = new THREE.Mesh(swCollarGeo, inkTrimMat);
    collar.position.set(0, 0.05, 0);
    swGroup.add(collar);

    const pedestal = new THREE.Mesh(swBaseGeo, darkMetalMat);
    pedestal.position.set(0, 0.52, 0);
    addInkOutline(pedestal, 0xf4f1ea, 26);
    swGroup.add(pedestal);

    const faceplate = new THREE.Mesh(swPlateGeo, swPlateMat);
    faceplate.position.set(0, 0.72, 0.27);
    addInkOutline(faceplate, 0x111111, 24);
    swGroup.add(faceplate);

    const leverPivot = new THREE.Group();
    leverPivot.position.set(0, 0.74, 0.31);
    leverPivot.rotation.x = -0.65;

    const arm = new THREE.Mesh(swArmGeo, darkMetalMat);
    arm.position.set(0, 0.22, 0);
    leverPivot.add(arm);

    const handle = new THREE.Mesh(swHandleGeo, swHandleMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 0.45, 0);
    addInkOutline(handle, 0x111111, 28);
    leverPivot.add(handle);
    swGroup.add(leverPivot);

    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.25,
      metalness: 0.1,
      emissive: new THREE.Color(0xdc2626),
      emissiveIntensity: 0.9,
    });
    const dome = new THREE.Mesh(swDomeGeo, beaconMat);
    dome.position.set(0, 1.05, 0);
    addInkOutline(dome, 0x111111, 28);
    swGroup.add(dome);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
    });
    const ring = new THREE.Mesh(swRingGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.03, 0);
    swGroup.add(ring);

    swGroup.visible = false;
    scene.add(swGroup);
    disposableMats.push(beaconMat, ringMat);
    gateSwitches.push({
      id: swDef.id,
      label: swDef.label,
      x: swDef.x,
      z: swDef.z,
      group: swGroup,
      leverPivot,
      beaconMat,
      ringMat,
    });
  }

  // Build 5 Exam Sheets ("F") color-coded by subject (Math / Science / Literature)
  const exams: SceneExamRef[] = [];
  for (const ex of EXAMS) {
    const meta = EXAM_SUBJECT_META[ex.subject];
    const tex =
      ex.subject === 'math'
        ? textures.examSheetMath
        : ex.subject === 'science'
          ? textures.examSheetScience
          : textures.examSheetLit;
    const group = new THREE.Group();
    group.position.set(ex.x, ex.deskY + 0.14, ex.z);

    const sheetGeo = new THREE.BoxGeometry(0.68, 0.88, 0.03);
    const sheetMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.45,
      emissive: new THREE.Color(meta.threeHex),
      emissiveIntensity: 0.52,
    });
    const sheet = new THREE.Mesh(sheetGeo, sheetMat);
    sheet.rotation.y = 0.25;
    const edgesGeo = new THREE.EdgesGeometry(sheetGeo, 22);
    const outlineMat = new THREE.LineBasicMaterial({ color: meta.threeHex, transparent: false });
    sheet.add(new THREE.LineSegments(edgesGeo, outlineMat));
    group.add(sheet);

    const beaconRingGeo = new THREE.RingGeometry(0.45, 0.64, 24);
    const beaconRingMat = new THREE.MeshBasicMaterial({
      color: meta.threeHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    });
    const ring = new THREE.Mesh(beaconRingGeo, beaconRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -(ex.deskY + 0.08);
    group.add(ring);

    scene.add(group);
    exams.push({
      id: ex.id,
      x: ex.x,
      z: ex.z,
      roomLabel: ex.roomLabel,
      subject: ex.subject,
      mesh: group,
      sheetMat,
      ringMat: beaconRingMat,
      outlineMat,
      collected: false,
      baseY: ex.deskY + 0.25,
    });
    disposableGeos.push(sheetGeo, beaconRingGeo, edgesGeo);
    disposableMats.push(sheetMat, beaconRingMat, outlineMat);
  }

  // Build 6 Batteries
  const batteries: SceneBatteryRef[] = [];
  for (const b of BATTERIES) {
    const group = new THREE.Group();
    group.position.set(b.x, b.y, b.z);

    const cylGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.42, 12);
    const cylMat = new THREE.MeshStandardMaterial({
      map: textures.batteryWrap,
      roughness: 0.4,
      metalness: 0.2,
      emissive: new THREE.Color(0xfacc15),
      emissiveIntensity: 0.42,
    });
    const cyl = new THREE.Mesh(cylGeo, cylMat);
    addInkOutline(cyl);
    group.add(cyl);

    const nubGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.07, 10);
    const nub = new THREE.Mesh(nubGeo, darkMetalMat);
    nub.position.y = 0.24;
    group.add(nub);

    scene.add(group);
    batteries.push({ id: b.id, mesh: group, collected: false, baseY: b.y });
    disposableGeos.push(cylGeo, nubGeo);
    disposableMats.push(cylMat);
  }

  // Build 8 Crumpled Paper Ball Pickups
  const paperPickups: ScenePaperPickupRef[] = [];
  const pBallGeo = new THREE.IcosahedronGeometry(0.2, 1);
  const pBallMat = new THREE.MeshStandardMaterial({
    map: textures.crumpledPaper,
    roughness: 0.9,
    metalness: 0.02,
    emissive: new THREE.Color(0xf4f1ea),
    emissiveIntensity: 0.28,
  });
  disposableGeos.push(pBallGeo);
  disposableMats.push(pBallMat);
  for (const pp of PAPER_PICKUPS) {
    const group = new THREE.Group();
    group.position.set(pp.x, pp.y, pp.z);
    const ball = new THREE.Mesh(pBallGeo, pBallMat);
    addInkOutline(ball, 0x111111, 18);
    group.add(ball);
    scene.add(group);
    paperPickups.push({ id: pp.id, mesh: group, collected: false, baseY: pp.y });
  }

  // Build 2 Rare Oreo Cookie Pack pickups (Staff Room & Cafeteria)
  const oreoPickups: SceneOreoRef[] = [];
  const oreoBoxGeo = new THREE.BoxGeometry(0.46, 0.14, 0.28);
  const oreoCookieGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.04, 14);
  const oreoRingGeo = new THREE.RingGeometry(0.32, 0.46, 20);
  const oreoBoxMat = new THREE.MeshStandardMaterial({
    map: textures.oreoPack,
    roughness: 0.45,
    metalness: 0.05,
    emissive: new THREE.Color(0x0ea5e9),
    emissiveIntensity: 0.38,
  });
  const oreoCookieMat = new THREE.MeshStandardMaterial({
    color: 0x141414,
    roughness: 0.75,
  });
  const oreoRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.65,
  });
  disposableGeos.push(oreoBoxGeo, oreoCookieGeo, oreoRingGeo);
  disposableMats.push(oreoBoxMat, oreoCookieMat, oreoRingMat);
  for (const op of OREO_PICKUPS) {
    const group = new THREE.Group();
    group.position.set(op.x, op.y, op.z);
    const box = new THREE.Mesh(oreoBoxGeo, oreoBoxMat);
    box.rotation.x = 0.22;
    addInkOutline(box, 0xf4f1ea, 24);
    group.add(box);
    const cookie = new THREE.Mesh(oreoCookieGeo, oreoCookieMat);
    cookie.position.set(0.18, 0.08, 0.11);
    cookie.rotation.z = 0.35;
    group.add(cookie);
    const ring = new THREE.Mesh(oreoRingGeo, oreoRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -(op.y - 0.04);
    group.add(ring);
    scene.add(group);
    oreoPickups.push({
      id: op.id,
      x: op.x,
      z: op.z,
      roomLabel: op.roomLabel,
      mesh: group,
      collected: false,
      baseY: op.y,
    });
  }

  // Build Golden School Key pickups (unlock any locked detention classroom door instantly!)
  const keyPickups: SceneKeyPickupRef[] = [];
  const keyBowGeo = new THREE.TorusGeometry(0.11, 0.032, 8, 16);
  const keyShaftGeo = new THREE.BoxGeometry(0.32, 0.045, 0.045);
  const keyToothGeo = new THREE.BoxGeometry(0.055, 0.09, 0.045);
  const keyRingGeo = new THREE.RingGeometry(0.28, 0.4, 20);
  const keyMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 0.72,
    metalness: 0.75,
    roughness: 0.25,
  });
  const keyRingMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
  });
  disposableGeos.push(keyBowGeo, keyShaftGeo, keyToothGeo, keyRingGeo);
  disposableMats.push(keyMat, keyRingMat);
  for (let i = 0; i < Math.min(2, KEY_SPAWN_POOL.length); i++) {
    const kd = KEY_SPAWN_POOL[i];
    const group = new THREE.Group();
    group.position.set(kd.x, kd.y, kd.z);
    const bow = new THREE.Mesh(keyBowGeo, keyMat);
    bow.position.set(-0.18, 0, 0);
    group.add(bow);
    const shaft = new THREE.Mesh(keyShaftGeo, keyMat);
    shaft.position.set(0.05, 0, 0);
    group.add(shaft);
    const tooth1 = new THREE.Mesh(keyToothGeo, keyMat);
    tooth1.position.set(0.11, -0.055, 0);
    group.add(tooth1);
    const tooth2 = new THREE.Mesh(keyToothGeo, keyMat);
    tooth2.position.set(0.19, -0.045, 0);
    group.add(tooth2);
    const ring = new THREE.Mesh(keyRingGeo, keyRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -(kd.y - 0.05);
    group.add(ring);
    scene.add(group);
    keyPickups.push({
      id: kd.id,
      x: kd.x,
      z: kd.z,
      roomLabel: kd.roomLabel,
      mesh: group,
      collected: false,
      baseY: kd.y,
    });
  }

  // Build 3 Detention Classroom Door Lock Seals (Math / Science / Literature)
  const sealBarGeo = new THREE.BoxGeometry(3.15, 0.22, 0.14);
  const sealLockBodyGeo = new THREE.BoxGeometry(0.42, 0.36, 0.24);
  const sealShackleGeo = new THREE.TorusGeometry(0.13, 0.04, 8, 16, Math.PI);
  const sealShackleMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.8,
    roughness: 0.3,
  });
  disposableGeos.push(sealBarGeo, sealLockBodyGeo, sealShackleGeo);
  disposableMats.push(sealShackleMat);

  const createSealSignTex = (roomName: string, accentHex: string): THREE.CanvasTexture => {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 128;
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = '#141414';
    ctx.fillRect(0, 0, cv.width, cv.height);
    // Hazard stripes along borders
    ctx.fillStyle = accentHex;
    for (let sx = -64; sx < cv.width + 64; sx += 44) {
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 20, 0);
      ctx.lineTo(sx + 4, 22);
      ctx.lineTo(sx - 16, 22);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sx, cv.height - 22);
      ctx.lineTo(sx + 20, cv.height - 22);
      ctx.lineTo(sx + 4, cv.height);
      ctx.lineTo(sx - 16, cv.height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#f4f1ea';
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, cv.width - 8, cv.height - 8);
    ctx.fillStyle = '#f4f1ea';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 40px "Oswald", sans-serif';
    ctx.fillText(`ЗАПЕРТО · ${roomName.toUpperCase()}`, cv.width / 2, cv.height / 2 + 2);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const detentionSeals = {} as Record<DetentionTeacherId, DetentionDoorSealRef>;
  for (const room of DETENTION_ROOM_LIST) {
    const g = new THREE.Group();
    g.position.set(room.doorX, 0, room.doorZ);
    g.rotation.y = room.sealRotY;
    g.visible = false;

    const bandMat = new THREE.MeshBasicMaterial({
      color: room.threeHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    const padlockMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: new THREE.Color(room.threeHex),
      emissiveIntensity: 0.65,
      metalness: 0.6,
      roughness: 0.3,
    });
    const signTex = createSealSignTex(room.roomName, room.colorHex);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide });
    const signGeo = new THREE.PlaneGeometry(2.6, 0.62);
    disposableGeos.push(signGeo);
    disposableMats.push(bandMat, padlockMat, signMat);

    // Crossed wooden/hazard bars spanning the doorway
    const bar1 = new THREE.Mesh(sealBarGeo, bandMat);
    bar1.position.set(0, 1.38, 0);
    bar1.rotation.z = 0.24;
    addInkOutline(bar1, 0x111111, 20);
    g.add(bar1);

    const bar2 = new THREE.Mesh(sealBarGeo, bandMat);
    bar2.position.set(0, 1.38, 0);
    bar2.rotation.z = -0.24;
    addInkOutline(bar2, 0x111111, 20);
    g.add(bar2);

    // Front & back warning plates so it reads clearly from both inside & outside!
    const signFront = new THREE.Mesh(signGeo, signMat);
    signFront.position.set(0, 2.08, 0.16);
    g.add(signFront);
    const signBack = new THREE.Mesh(signGeo, signMat);
    signBack.position.set(0, 2.08, -0.16);
    signBack.rotation.y = Math.PI;
    g.add(signBack);

    // Glowing brass padlock right at eye level center
    const lockBody = new THREE.Mesh(sealLockBodyGeo, padlockMat);
    lockBody.position.set(0, 1.38, 0);
    addInkOutline(lockBody, 0x111111, 20);
    g.add(lockBody);
    const shackle = new THREE.Mesh(sealShackleGeo, sealShackleMat);
    shackle.position.set(0, 1.56, 0);
    g.add(shackle);

    scene.add(g);
    detentionSeals[room.teacherId] = {
      teacherId: room.teacherId,
      group: g,
      padlockMat,
      bandMat,
    };
  }

  // Decorative physical CCTV Camera housings mounted on walls/ceilings
  const camBodyGeo = new THREE.BoxGeometry(0.26, 0.18, 0.42);
  const camLensGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.1, 10);
  const camLedGeo = new THREE.SphereGeometry(0.032, 8, 8);
  const camLedMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
  disposableGeos.push(camBodyGeo, camLensGeo, camLedGeo);
  disposableMats.push(camLedMat);
  for (const camDef of CCTV_CAMERAS) {
    const cg = new THREE.Group();
    cg.position.set(camDef.x, camDef.y + 0.18, camDef.z);
    cg.rotation.y = camDef.baseYaw;
    const housing = new THREE.Mesh(camBodyGeo, inkTrimMat);
    addInkOutline(housing, 0xf4f1ea, 30);
    cg.add(housing);
    const lens = new THREE.Mesh(camLensGeo, darkMetalMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, -0.02, -0.24);
    cg.add(lens);
    const led = new THREE.Mesh(camLedGeo, camLedMat);
    led.position.set(0.09, 0.05, -0.21);
    cg.add(led);
    scene.add(cg);
  }

  // Shared contact shadow for cutouts & Miss Grace
  const backingShadowGeo = new THREE.CircleGeometry(0.95, 20);
  const backingShadowMat = new THREE.MeshBasicMaterial({
    color: 0x050505,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  disposableGeos.push(backingShadowGeo);
  disposableMats.push(backingShadowMat);

  // Reusable factory for the 3 hostile FPE Teacher cutout rigs
  const buildEnemyRig = (opts: {
    id: EnemyId;
    bodyTex: THREE.CanvasTexture;
    armTex: THREE.CanvasTexture;
    bodyW: number;
    bodyH: number;
    armW: number;
    armH: number;
    armX: number;
    armY: number;
    armMeshX: number;
    armMeshY: number;
    eyeY: number;
    eyeColor: number;
    shadowScale: number;
  }): EnemyRigRef => {
    const root = new THREE.Group();
    const bodyGeo = new THREE.PlaneGeometry(opts.bodyW, opts.bodyH);
    const bodyMat = new THREE.MeshStandardMaterial({
      map: opts.bodyTex,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.8,
    });
    const bodyPlane = new THREE.Mesh(bodyGeo, bodyMat);
    const baseBodyY = opts.bodyH * 0.5;
    bodyPlane.position.y = baseBodyY;
    root.add(bodyPlane);

    const shadow = new THREE.Mesh(backingShadowGeo, backingShadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    shadow.scale.setScalar(opts.shadowScale);
    root.add(shadow);

    const armPivot = new THREE.Group();
    armPivot.position.set(opts.armX, opts.armY, 0.14);
    const armGeo = new THREE.PlaneGeometry(opts.armW, opts.armH);
    const armMat = new THREE.MeshStandardMaterial({
      map: opts.armTex,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.35,
      metalness: 0.5,
    });
    const armMesh = new THREE.Mesh(armGeo, armMat);
    armMesh.position.set(opts.armMeshX, opts.armMeshY, 0);
    armPivot.add(armMesh);
    root.add(armPivot);

    const eyesLight = new THREE.PointLight(opts.eyeColor, 2.2, 6.2, 1.8);
    eyesLight.position.set(0, opts.eyeY, 0.5);
    root.add(eyesLight);

    scene.add(root);
    disposableGeos.push(bodyGeo, armGeo);
    disposableMats.push(bodyMat, armMat);
    return { id: opts.id, root, bodyPlane, armPivot, shadow, eyesLight, baseBodyY };
  };

  // Claire's Room entity root (fixed point light declared before enemyRigs)
  const claireRoot = new THREE.Group();
  claireRoot.name = 'SwapClaireRoot';
  const claireEyesLight = new THREE.PointLight(0xef4444, 0, 12, 1.4);
  claireEyesLight.position.set(0, 2.2, 0.8);
  claireEyesLight.visible = true;
  claireRoot.add(claireEyesLight);
  scene.add(claireRoot);

  const enemyRigs: Record<EnemyId, EnemyRigRef> = {
    circle: buildEnemyRig({
      id: 'circle',
      bodyTex: textures.missCircleBody,
      armTex: textures.missCircleCompass,
      bodyW: 2.2,
      bodyH: 3.35,
      armW: 1.1,
      armH: 2.2,
      armX: 0.76,
      armY: 2.0,
      armMeshX: 0.16,
      armMeshY: -0.72,
      eyeY: 2.38,
      eyeColor: 0xdc2626,
      shadowScale: 1.0,
    }),
    bloomie: buildEnemyRig({
      id: 'bloomie',
      bodyTex: textures.missBloomieBody,
      armTex: textures.missBloomieCutter,
      bodyW: 1.85,
      bodyH: 2.8,
      armW: 0.84,
      armH: 1.68,
      armX: 0.62,
      armY: 1.62,
      armMeshX: 0.12,
      armMeshY: -0.54,
      eyeY: 1.92,
      eyeColor: 0xfacc15,
      shadowScale: 0.84,
    }),
    thavel: buildEnemyRig({
      id: 'thavel',
      bodyTex: textures.missThavelBody,
      armTex: textures.missThavelClaw,
      bodyW: 2.25,
      bodyH: 3.55,
      armW: 0.98,
      armH: 2.0,
      armX: 0.72,
      armY: 2.06,
      armMeshX: 0.14,
      armMeshY: -0.68,
      eyeY: 2.6,
      eyeColor: 0xef4444,
      shadowScale: 1.05,
    }),
    grace: (() => {
      const root = new THREE.Group();
      const shadow = new THREE.Mesh(backingShadowGeo, backingShadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.025;
      shadow.scale.setScalar(1.0);
      root.add(shadow);

      const eyesLight = new THREE.PointLight(0xe0e7ff, 1.4, 5.2, 1.6);
      eyesLight.position.set(0, 2.5, 0.9);
      root.add(eyesLight);

      const dummyGeo = new THREE.BufferGeometry();
      const dummyMat = new THREE.MeshBasicMaterial({ visible: false });
      const bodyPlane = new THREE.Mesh(dummyGeo, dummyMat);
      const armPivot = new THREE.Group();
      root.add(bodyPlane);
      root.add(armPivot);
      disposableGeos.push(dummyGeo);
      disposableMats.push(dummyMat);

      scene.add(root);
      return {
        id: 'grace' as EnemyId,
        root,
        bodyPlane,
        armPivot,
        shadow,
        eyesLight,
        baseBodyY: 0,
        is3dModel: true,
        graceCtrl: null,
      };
    })(),
    claire: (() => {
      const dummyGeo = new THREE.BufferGeometry();
      const dummyMat = new THREE.MeshBasicMaterial({ visible: false });
      const bodyPlane = new THREE.Mesh(dummyGeo, dummyMat);
      const armPivot = new THREE.Group();
      disposableGeos.push(dummyGeo);
      disposableMats.push(dummyMat);
      return {
        id: 'claire' as EnemyId,
        root: claireRoot,
        bodyPlane,
        armPivot,
        eyesLight: claireEyesLight,
        baseBodyY: 0,
        is3dModel: true,
        graceCtrl: null,
      };
    })(),
  };
  // Keep thavel.root.visible = true ALWAYS so NUM_POINT_LIGHTS never changes mid-game; hide meshes & zero intensity instead
  enemyRigs.thavel.bodyPlane.visible = false;
  enemyRigs.thavel.armPivot.visible = false;
  if (enemyRigs.thavel.shadow) enemyRigs.thavel.shadow.visible = false;
  enemyRigs.thavel.eyesLight.intensity = 0;

  // Build student cutouts, tape overlays, and floating nameplates for up to 4 players
  const nameBadgeMeta: Array<{
    canvas: HTMLCanvasElement;
    tex: THREE.CanvasTexture;
    lastKey: string;
  }> = [];

  const drawNameBadge = (
    canvas: HTMLCanvasElement,
    tex: THREE.CanvasTexture,
    text: string,
    downed: boolean,
  ) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const label = text.slice(0, 22);
    ctx.font = 'bold 28px "IBM Plex Mono", monospace';
    const textW = Math.min(316, Math.ceil(ctx.measureText(label).width));
    const boxW = Math.max(120, textW + 32);
    const boxH = 48;
    const x0 = (canvas.width - boxW) * 0.5;
    const y0 = (canvas.height - boxH) * 0.5;

    ctx.fillStyle = downed ? '#dc2626' : '#f4f1ea';
    ctx.fillRect(x0, y0, boxW, boxH);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#141414';
    ctx.strokeRect(x0, y0, boxW, boxH);

    ctx.fillStyle = downed ? '#ffffff' : '#141414';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, canvas.width * 0.5, canvas.height * 0.5 + 1);
    tex.needsUpdate = true;
  };

  const buildPlayerCutout = (tex: THREE.CanvasTexture, slotIdx: number) => {
    const g = new THREE.Group();
    const geo = new THREE.PlaneGeometry(0.95, 1.9);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.8,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.y = 0.95;
    g.add(m);

    const shGeo = new THREE.CircleGeometry(0.45, 16);
    const sh = new THREE.Mesh(shGeo, backingShadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.025;
    g.add(sh);

    const tapeGeo = new THREE.PlaneGeometry(1.15, 1.15);
    const tapeMat = new THREE.MeshBasicMaterial({
      map: textures.tapedOverlay,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const tapeMesh = new THREE.Mesh(tapeGeo, tapeMat);
    tapeMesh.position.set(0, 0.95, 0.08);
    tapeMesh.visible = false;
    g.add(tapeMesh);

    const badgeCanvas = document.createElement('canvas');
    badgeCanvas.width = 360;
    badgeCanvas.height = 72;
    const badgeTex = new THREE.CanvasTexture(badgeCanvas);
    badgeTex.colorSpace = THREE.SRGBColorSpace;
    drawNameBadge(badgeCanvas, badgeTex, `P${slotIdx + 1}`, false);
    nameBadgeMeta.push({ canvas: badgeCanvas, tex: badgeTex, lastKey: `P${slotIdx + 1}|0` });

    const badgeMat = new THREE.SpriteMaterial({
      map: badgeTex,
      transparent: true,
      depthTest: true,
      depthWrite: false,
    });
    const nameSprite = new THREE.Sprite(badgeMat);
    nameSprite.position.set(0, 2.25, 0);
    nameSprite.scale.set(1.65, 0.34, 1);
    nameSprite.visible = false;
    g.add(nameSprite);

    g.visible = false;
    scene.add(g);
    disposableGeos.push(geo, shGeo, tapeGeo);
    disposableMats.push(mat, tapeMat, badgeMat);
    return { g, planeMesh: m, tapeMesh, nameSprite };
  };

  const playerCutEntries = [0, 1, 2, 3].map((idx) =>
    buildPlayerCutout(idx % 2 === 0 ? textures.studentCutoutP1 : textures.studentCutoutP2, idx),
  );

  // Asynchronously load both real 3D Blender GLB models (FPESchool.glb + Miss Grace.glb)
  let sceneDisposed = false;
  let loadedSchool: Awaited<ReturnType<typeof loadFpeSchoolMap>> | null = null;
  let mapLoaded = false;

  const loafRoots: Record<LoafId, THREE.Group> = {
    circle_loaf: new THREE.Group(),
    thavel_loaf: new THREE.Group(),
    bloomie_loaf: new THREE.Group(),
  };
  (Object.values(loafRoots) as THREE.Group[]).forEach((g) => scene.add(g));

  // Glowing emerald entry circle on the corridor floor right in front of Claire's green door
  const claireDoorRingGeo = new THREE.RingGeometry(0.62, 0.90, 32);
  const claireDoorBeaconMat = new THREE.MeshBasicMaterial({
    color: 0x4ade80,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.78,
    toneMapped: false,
    depthWrite: false,
  });
  const claireDoorRing = new THREE.Mesh(claireDoorRingGeo, claireDoorBeaconMat);
  claireDoorRing.rotation.x = -Math.PI / 2;
  claireDoorRing.position.set(SCHOOL_CLAIRE_DOOR_POS.x - 0.8, 0.055, SCHOOL_CLAIRE_DOOR_POS.z);
  scene.add(claireDoorRing);

  const claireDoorDiscGeo = new THREE.CircleGeometry(0.62, 32);
  const claireDoorDiscMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.22,
    toneMapped: false,
    depthWrite: false,
  });
  const claireDoorDisc = new THREE.Mesh(claireDoorDiscGeo, claireDoorDiscMat);
  claireDoorDisc.rotation.x = -Math.PI / 2;
  claireDoorDisc.position.set(SCHOOL_CLAIRE_DOOR_POS.x - 0.8, 0.05, SCHOOL_CLAIRE_DOOR_POS.z);
  scene.add(claireDoorDisc);

  disposableGeos.push(claireDoorRingGeo, claireDoorDiscGeo);
  disposableMats.push(claireDoorBeaconMat, claireDoorDiscMat);

  const playerCutoutSet = new Set<THREE.Object3D>(playerCutEntries.map((e) => e.g));
  const schoolOnlyObjects = scene.children.filter(
    (child) => child !== hemi && child !== moonKey && !playerCutoutSet.has(child),
  );

  // Fixed pool of ceiling lamp PointLights mounted outside schoolOnlyObjects so .visible stays true (zero shader recompiles)
  const lampPoolCount = isSoftwareGl ? 8 : 12;
  const lampPointLights: THREE.PointLight[] = [];
  for (let i = 0; i < lampPoolCount; i++) {
    const pl = new THREE.PointLight(0xf0f6ff, 0, 9.0, 1.55);
    pl.visible = true;
    pl.castShadow = false;
    scene.add(pl);
    lampPointLights.push(pl);
  }

  let schoolVisible = true;
  const setSchoolVisible = (visible: boolean): void => {
    schoolVisible = visible;
    for (const obj of schoolOnlyObjects) {
      obj.visible = visible;
    }
    if (!visible) {
      for (const pl of lampPointLights) {
        pl.intensity = 0;
      }
    }
    if (loadedSchool) {
      loadedSchool.group.visible = visible;
    }
    if (built.claireRoom && !visible) {
      built.claireRoom.group.visible = false;
    }
    if (!visible) {
      claireRoot.visible = false;
    }
  };

  const built: BuiltSchoolScene = {
    scene,
    hemiLight: hemi,
    moonKeyLight: moonKey,
    textures,
    exams,
    batteries,
    paperPickups,
    oreoPickups,
    keyPickups,
    detentionSeals,
    lockers,
    gateGroup,
    gateDoorMat,
    gateBeaconLight,
    gateSwitches,
    enemyRigs,
    playerCutouts: playerCutEntries.map((e) => e.g),
    playerCutoutPlanes: playerCutEntries.map((e) => e.planeMesh),
    playerAbbieCtrls: new Array<AbbieController | null>(MAX_PLAYERS).fill(null),
    playerBubbleCtrls: new Array<AbbieController | null>(MAX_PLAYERS).fill(null),
    playerZipCtrls: new Array<AbbieController | null>(MAX_PLAYERS).fill(null),
    playerTapeOverlays: playerCutEntries.map((e) => e.tapeMesh),
    playerNameSprites: playerCutEntries.map((e) => e.nameSprite),
    updatePlayerNameBadge: (slot: PlayerSlot, text: string, downed: boolean) => {
      const meta = nameBadgeMeta[slot];
      if (!meta) return;
      const key = `${text}|${downed ? 1 : 0}`;
      if (meta.lastKey === key) return;
      meta.lastKey = key;
      drawNameBadge(meta.canvas, meta.tex, text, downed);
    },
    loafRoots,
    loafCtrls: {
      circle_loaf: null,
      thavel_loaf: null,
      bloomie_loaf: null,
    },
    navGrid: null,
    animatedDoors: [],
    schoolLockers: [],
    ceilingLamps: [],
    lampPointLights,
    lockerSpriteTexs: null,
    claireRoom: null,
    claireRoot,
    clairePrincessCtrl: null,
    claireDemonCtrl: null,
    claireEyesLight,
    claireDoorBeaconMat,
    claireDoorPivot: null,
    claireDoorPortalMat: null,
    isMapLoaded: () => mapLoaded,
    setSchoolVisible,
    dispose: () => {
      sceneDisposed = true;
      loadedSchool?.dispose();
      built.claireRoom?.dispose();
      built.clairePrincessCtrl?.dispose();
      built.claireDemonCtrl?.dispose();
      enemyRigs.grace.graceCtrl?.dispose();
      enemyRigs.circle.teacherCtrl?.dispose();
      enemyRigs.bloomie.teacherCtrl?.dispose();
      enemyRigs.thavel.teacherCtrl?.dispose();
      built.loafCtrls.circle_loaf?.dispose();
      built.loafCtrls.thavel_loaf?.dispose();
      built.loafCtrls.bloomie_loaf?.dispose();
      for (let i = 0; i < MAX_PLAYERS; i++) {
        built.playerAbbieCtrls[i]?.dispose();
        built.playerBubbleCtrls[i]?.dispose();
        built.playerZipCtrls[i]?.dispose();
        nameBadgeMeta[i]?.tex.dispose();
      }
      textures.dispose();
      disposableMats.forEach((m) => m.dispose());
      disposableGeos.forEach((g) => g.dispose());
      envTex.dispose();
    },
  };

  loadFpeSchoolMap(renderer.capabilities.getMaxAnisotropy())
    .then((school) => {
      if (sceneDisposed) {
        school.dispose();
        return;
      }
      loadedSchool = school;
      built.navGrid = school.navGrid;
      built.animatedDoors = school.animatedDoors;
      built.schoolLockers = school.schoolLockers;
      built.ceilingLamps = school.ceilingLamps;
      built.lockerSpriteTexs = school.lockerSpriteTexs;
      built.claireDoorPivot = school.claireDoorPivot;
      built.claireDoorPortalMat = school.claireDoorPortalMat;
      school.group.visible = schoolVisible;
      scene.add(school.group);
      if (!isSoftwareGl) {
        onWarmupAsset?.(school.group, school.textures);
      }
      mapLoaded = true;
      onMapLoaded?.();
    })
    .catch((err) => {
      console.error('Failed to load FPESchool.glb map:', err);
    });

  loadMissGraceModel()
    .then((ctrl) => {
      if (sceneDisposed) {
        ctrl.dispose();
        return;
      }
      enemyRigs.grace.graceCtrl = ctrl;
      enemyRigs.grace.root.add(ctrl.group);
      if (!isSoftwareGl) onWarmupAsset?.(ctrl.group);
    })
    .catch((err) => {
      console.error('Failed to load Miss Grace GLB model:', err);
    });

  // Load real 3D animated teacher models (Miss Circle, Miss Bloomie, Miss Thavel)
  (['circle', 'bloomie', 'thavel'] as HostileTeacherId[]).forEach((id) => {
    loadTeacherModel(id)
      .then((ctrl) => {
        if (sceneDisposed) {
          ctrl.dispose();
          return;
        }
        const rig = enemyRigs[id];
        rig.teacherCtrl = ctrl;
        rig.is3dModel = true;
        rig.bodyPlane.visible = false;
        rig.armPivot.visible = false;
        ctrl.group.visible = id !== 'thavel';
        rig.root.add(ctrl.group);
        if (!isSoftwareGl) onWarmupAsset?.(ctrl.group);
      })
      .catch((err) => {
        console.error(`Failed to load ${id} 3D GLB model:`, err);
      });
  });

  // Load real 3D student models (Abbie & Bubble) for all 4 player slots
  ([0, 1, 2, 3] as const).forEach((slot) => {
    loadAbbieModel()
      .then((ctrl) => {
        if (sceneDisposed) {
          ctrl.dispose();
          return;
        }
        built.playerAbbieCtrls[slot] = ctrl;
        ctrl.group.visible = false;
        built.playerCutouts[slot].add(ctrl.group);
        if (!isSoftwareGl) onWarmupAsset?.(ctrl.group);
      })
      .catch((err) => {
        console.error(`Failed to load Abbie GLB model for P${slot + 1}:`, err);
      });

    loadBubbleModel()
      .then((ctrl) => {
        if (sceneDisposed) {
          ctrl.dispose();
          return;
        }
        built.playerBubbleCtrls[slot] = ctrl;
        ctrl.group.visible = false;
        built.playerCutouts[slot].add(ctrl.group);
        if (!isSoftwareGl) onWarmupAsset?.(ctrl.group);
      })
      .catch((err) => {
        console.error(`Failed to load Bubble GLB model for P${slot + 1}:`, err);
      });

    loadZipModel()
      .then((ctrl) => {
        if (sceneDisposed) {
          ctrl.dispose();
          return;
        }
        built.playerZipCtrls[slot] = ctrl;
        ctrl.group.visible = false;
        built.playerCutouts[slot].add(ctrl.group);
        if (!isSoftwareGl) onWarmupAsset?.(ctrl.group);
      })
      .catch((err) => {
        console.error(`Failed to load Zip GLB model for P${slot + 1}:`, err);
      });
  });

  // Load fun secondary neutral Loaf companions (Miss Circle Loaf, Miss Thavel Loaf, Miss Bloomie Loaf)
  (['circle_loaf', 'thavel_loaf', 'bloomie_loaf'] as LoafId[]).forEach((loafId) => {
    loadLoafModel(loafId)
      .then((ctrl) => {
        if (sceneDisposed) {
          ctrl.dispose();
          return;
        }
        built.loafCtrls[loafId] = ctrl;
        built.loafRoots[loafId].add(ctrl.group);
        if (!isSoftwareGl) onWarmupAsset?.(ctrl.group);
      })
      .catch((err) => {
        console.error(`Failed to load ${loafId} 3D GLB model:`, err);
      });
  });

  // Load Claire's Room (upper sunny meadow + lower bloody Demon realm)
  loadClaireRoom(renderer.capabilities.getMaxAnisotropy())
    .then((room) => {
      if (sceneDisposed) {
        room.dispose();
        return;
      }
      built.claireRoom = room;
      room.group.visible = false;
      scene.add(room.group);
      if (!isSoftwareGl) onWarmupAsset?.(room.group, room.textures);
    })
    .catch((err) => {
      console.error('Failed to load ClaireRoom.glb:', err);
    });

  // Load Swap Claire Princess (neutral) & Swap Claire Demon (hostile)
  loadClaireCharacter('princess')
    .then((ctrl) => {
      if (sceneDisposed) {
        ctrl.dispose();
        return;
      }
      built.clairePrincessCtrl = ctrl;
      ctrl.group.visible = false;
      claireRoot.add(ctrl.group);
      if (!isSoftwareGl) onWarmupAsset?.(ctrl.group);
    })
    .catch((err) => {
      console.error('Failed to load PrincessClaireSwap.glb:', err);
    });

  loadClaireCharacter('demon')
    .then((ctrl) => {
      if (sceneDisposed) {
        ctrl.dispose();
        return;
      }
      built.claireDemonCtrl = ctrl;
      ctrl.group.visible = false;
      claireRoot.add(ctrl.group);
      if (!isSoftwareGl) onWarmupAsset?.(ctrl.group);
    })
    .catch((err) => {
      console.error('Failed to load ClaireSwapDemon.glb:', err);
    });

  return built;
}

import * as THREE from 'three';
import { ProceduralAudioEngine } from './audio';
import { InputManager } from './input';
import {
  buildSolidColliders,
  CCTV_CAMERAS,
  DESKS,
  ENEMY_SPAWNS,
  EXAM_SUBJECT_META,
  EXIT_GATE_CENTER,
  EXIT_GATE_SWITCHES,
  EXIT_TRIGGER_Z,
  EXAMS,
  getWingAt,
  P1_SPAWN,
  P2_SPAWN,
  PLAYER_SPAWNS,
  PATROL_BLOOMIE,
  PATROL_CIRCLE,
  PATROL_GRACE,
  PATROL_THAVEL,
  pickRandomBatterySpawns,
  pickRandomExamSpawns,
  pickRandomOreoSpawns,
  pickRandomPaperSpawns,
  ROOM_LABELS,
  WAYPOINTS,
  WING_NAMES,
  WingId,
} from './mapData';
import type { AnimatedDoorRef } from './fpeSchoolLoader';
import { buildSchoolScene, BuiltSchoolScene } from './sceneBuilder';
import { getCharacterModifiers } from './characters';
import {
  getEmoteDef,
  getEmoteSlotsForCharacter,
  isEmoteId,
  isMusicEmote,
  isZipEmote,
  type EmoteId,
} from './emotes';
import {
  areEmoteRigsCompatible,
  findNearbyEmoteLeader,
  pickAudioEmoteLeader,
  type EmoteSyncCandidate,
} from './emoteSync';
import { sampleDaiDaiKiraiPose } from './daiDaiKiraiEmote';
import { sampleStreetcatPose } from './streetcatEmote';
import type { LoafId } from './loafsLoader';
import {
  SCHOOL_CLAIRE_DOOR_POS,
  SCHOOL_CLAIRE_EXIT_RETURN_POS,
} from './claireLoader';
import { CLAIRE_MAX_STAY_SECONDS, ClairePersonalityAI } from './claireAI';
import {
  getLibraryStairWaypoint,
  isElevatedSpotWalkable,
  isInStairGroundEntry,
  sampleSchoolElevation,
} from './stairs';
import {
  DANGER_FOREST_SPAWNS,
  LoadedDangerForest,
  loadDangerForestMap,
} from './dangerForestLoader';
import { MultiplayerClient } from './multiplayerClient';
import { GameSettings, loadSettings, saveSettings } from './settings';
import {
  DETENTION_CARRY_MAX_SECONDS,
  DETENTION_CARRY_SPEED,
  DETENTION_LOCKPICK_GOOD,
  DETENTION_LOCKPICK_GREAT,
  DETENTION_LOCKPICK_MISS_PENALTY,
  DETENTION_ROOM_LIST,
  DETENTION_ROOMS,
  type DetentionTeacherId,
  isDetentionTeacherId,
  isPointInBarrierRect,
  MAX_DETENTION_ESCAPES,
  MAX_PLAYER_KEYS,
  pickRandomKeySpawns,
} from './detentionRooms';
import {
  CameraViewMode,
  CctvPing,
  CharacterId,
  DetentionRoomHudState,
  DownedSkillCheckState,
  EnemyHudPoint,
  EnemyId,
  EnemyState,
  ExamMiniGameKind,
  ExamQuizState,
  ExamQuizSubmission,
  ExamSubject,
  GameHudSnapshot,
  GameMode,
  GamePhase,
  GateSwitchHudState,
  InputDeviceKind,
  InteractionPrompt,
  KeyRadarPoint,
  LockerAnimPhase,
  MapId,
  MAX_PLAYERS,
  OnlineGameEvent,
  OnlineGameStatePayload,
  OnlineLobbyState,
  PausedByQuizInfo,
  PlayerHudSnapshot,
  PlayerPosture,
  PlayerSlot,
  Rect2D,
  RoomSummary,
  SplitOrientation,
  TabletMode,
  TeammateHudInfo,
} from './types';
import {
  EXAM_QUIZ_FAIL_FLASH_DURATION,
  type GeneratedMiniGameSolution,
  generateExamMiniGame,
  validateMiniGameSubmission,
} from './quizData';
import {
  computeAngeredTeacherStats,
  getFailAngerMessage,
  getNeutralTeacherLabel,
  getPassReactionMessage,
  getTeacherForSubject,
} from './teacherAnger';

import type { GraceMood } from './missGraceLoader';
import {
  BELL_HEARING_MULT,
  BREAKER_HOLD_DURATION,
  BREAKER_SWITCHES,
  CHALK_SMOKE_DURATION,
  CHALK_SMOKE_MAX,
  CHALK_SMOKE_RADIUS,
  createInitialSchoolEventState,
  type EventWingId,
  getBreakerForWing,
  getEffectiveSmokeRadius,
  isLineBlockedBySmoke,
  isPointInSmokeCloud,
  pickRandomSmokeSpawns,
  resetBreakerEvent,
  type SchoolEventState,
  type SmokeCloudState,
  stepSchoolEventState,
} from './schoolEvents';

interface PlayerRuntime {
  slot: PlayerSlot;
  name: string;
  connected: boolean;
  characterId: CharacterId;
  x: number;
  y: number;
  z: number;
  remoteTargetX: number;
  remoteTargetY: number;
  remoteTargetZ: number;
  remoteTargetYaw: number;
  vx: number;
  vz: number;
  yaw: number;
  pitch: number;
  eyeY: number;
  onStairs: boolean;
  moveSpeed: number;
  sprinting: boolean;
  interactAnim: number;
  throwAnim: number;
  stamina: number;
  staminaExhausted: boolean;
  staminaRegenDelay: number;
  battery: number;
  flashlightOn: boolean;
  paperBalls: number;
  oreoPacks: number;
  smokeBombs: number;
  inSmoke: boolean;
  breakerHoldTimer: number;
  inBlackout: boolean;
  blackoutFactor: number;
  posture: PlayerPosture;
  hidingId: string | null;
  hideTransitionTimer: number;
  lockerSeqPhase: LockerAnimPhase;
  lockerSeqTimer: number;
  lockerDoorOpen: boolean;
  lockerEnterStart: { x: number; z: number; yaw: number };
  lockerInScaleBlend: number;
  lockerSlatsAlpha: number;
  savedPos: { x: number; z: number; yaw: number };
  tabletOpen: boolean;
  tabletMode: TabletMode;
  cctvIndex: number;
  cctvEnemyDetected: boolean;
  cctvDetectedNames: string[];
  cctvDetectedEnemyIds: EnemyId[];
  cctvThavelGlitch: number;
  thavelGlitchAudioCooldown: number;
  downedTimer: number;
  rescueProgress: number;
  detentionCount: number;
  detentionRoomId: DetentionTeacherId | null;
  carriedByEnemyId: DetentionTeacherId | null;
  keys: number;
  doorLockpickActive: boolean;
  downedSkillCheck: (DownedSkillCheckState & { timer: number; warned: boolean }) | null;
  stepTimer: number;
  bobPhase: number;
  threatLevel: number;
  nearestEnemyName: string;
  enemyVisible: boolean;
  enemyDist: number;
  hurtByChase: boolean;
  prompt: InteractionPrompt | null;
  examQuiz: (ExamQuizState & { correctIndex: 0 | 1 | 2 }) | null;
  hitFlash: number;
  hearts: number;
  heartRegenTimer: number;
  regenBoostTimer: number;
  invulnTimer: number;
  speedBoostTimer: number;
  noiseLevel: number;
  crouchToggled: boolean;
  inClaireRoom: 'none' | 'good' | 'bad';
  claireStayTimer: number;
  claireTransitionAlpha: number;
  claireTransitionPhase: 'none' | 'out' | 'in';
  claireTransitionKind: 'enter' | 'exit' | 'demon_warp' | null;
  claireTransitionTarget: 'none' | 'good' | 'bad';
  claireFlashlightPrev: boolean;
  claireSavedSchoolPos: { x: number; z: number; yaw: number };
  claireEnterSeqTimer: number;
  claireEnterDoorOpened: boolean;
  claireEnterStepAccum: number;
  claireEnterStartPos: { x: number; z: number; yaw: number };
  claireDoorCooldown: number;
  emoteWheelOpen: boolean;
  emoteWheelCursorX: number;
  emoteWheelCursorY: number;
  emoteWheelHoverIndex: number | null;
  activeEmote: EmoteId | null;
  emoteTime: number;
  emoteDuration: number;
  emoteStartOrder: number;
  emoteCamYaw: number;
  camera: THREE.PerspectiveCamera;
  flashlight: THREE.SpotLight;
  flashlightTarget: THREE.Object3D;
}

type EnemyPersonality = 'perfectionist' | 'acoustic_stalker' | 'apex_predator' | 'principal';
type EnemyBehaviorMode =
  | 'patrol'
  | 'inspect'
  | 'listen'
  | 'stalk'
  | 'chase'
  | 'search'
  | 'check_locker'
  | 'reprimand'
  | 'distracted';

interface EnemyRuntime {
  id: EnemyId;
  name: string;
  initial: string;
  personality: EnemyPersonality;
  active: boolean;
  neutral: boolean;
  patrolOrder: number[];
  patrolSpeed: number;
  investigateSpeed: number;
  chaseSpeed: number;
  baseVisionRange: number;
  flashlightVisionMult: number;
  hearingMult: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  state: EnemyState;
  behaviorMode: EnemyBehaviorMode;
  behaviorLabel: string;
  patrolIndex: number;
  path: Array<{ x: number; z: number }>;
  targetPos: { x: number; z: number };
  targetY: number;
  lastGoalX: number;
  lastGoalZ: number;
  stateTimer: number;
  pauseTimer: number;
  repathTimer: number;
  stuckTimer: number;
  stuckCount: number;
  lastCheckX: number;
  lastCheckZ: number;
  actualMoveSpeed: number;
  rage: number;
  angerLevel: number;
  lastKnownDirX: number;
  lastKnownDirZ: number;
  graceMood: GraceMood;
  graceReactTimer: number;
  graceWarnCooldown: number;
  stepTimer: number;
  wobbleClock: number;
  swingPhase: number;
  sawPlayerSlot: PlayerSlot | null;
  attackCooldown: number;
  attackAnim: number;
  attackLungeCooldown: number;
  searchScanPhase: number;
  distractTimer: number;
  decoyCooldown: number;
  carryingSlot: PlayerSlot | null;
  carryTimer: number;
}

interface PaperProjectile {
  kind: 'paper' | 'oreo' | 'smoke';
  realm: 'school' | 'good' | 'bad';
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  bounced: boolean;
  life: number;
}

interface SmokePickupRuntime {
  id: string;
  x: number;
  z: number;
  y: number;
  baseY: number;
  roomLabel: string;
  collected: boolean;
  mesh: THREE.Group;
}

interface SmokeCloudVisual {
  group: THREE.Group;
  puffs: THREE.Mesh[];
  mat: THREE.MeshStandardMaterial;
}

interface BreakerVisual {
  wing: EventWingId;
  label: string;
  x: number;
  z: number;
  group: THREE.Group;
  bulbMat: THREE.MeshStandardMaterial;
  leverPivot: THREE.Group;
}

interface NoiseRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
}

// Pre-allocated math helpers for zero GC inside render loop
const _tmpDir = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _toEnemy = new THREE.Vector3();
const _lampSortBuf: Array<{ idx: number; distSq: number; power: number }> = [];
const _baseBgColor = new THREE.Color(0x07090e);
const _darkBgColor = new THREE.Color(0x020204);
const _baseFogColor = new THREE.Color(0x07090e);
const _darkFogColor = new THREE.Color(0x020204);
const _claireGoodBgColor = new THREE.Color(0xbceaff);
const _claireGoodFogColor = new THREE.Color(0xc9efff);
const _claireBadBgColor = new THREE.Color(0x1a0407);
const _claireBadFogColor = new THREE.Color(0x240509);
const _forestBgColor = new THREE.Color(0x202b40);
const _forestFogColor = new THREE.Color(0x202b40);

const PLAYER_RADIUS = 0.22;
const ENEMY_RADIUS = 0.28;
const LOAF_RADIUS = 0.24;
const DOWNED_TIMEOUT = 22.0;
const MAX_HEARTS = 3;
const HEART_REGEN_SECONDS = 30.0;
const KILLER_HIT_RECOVERY_SECONDS = 2.7;
const HIT_INVULN_SECONDS = 2.2;
const HIT_SPEED_BOOST_SECONDS = 1.8;
const HIT_SPEED_BOOST_MULT = 1.42;
const SELF_RESCUE_PROGRESS_GOOD = 0.34;
const SELF_RESCUE_PROGRESS_GREAT = 0.52;
const SELF_RESCUE_PROGRESS_MISS_PENALTY = 0.14;
const SELF_RESCUE_TIME_MISS_PENALTY = 2.2;
const SELF_RESCUE_HEARTS = 1.5;
const SELF_RESCUE_REGEN_BOOST_SECONDS = 12.0;
const SELF_RESCUE_REGEN_BOOST_MULT = 2.5;
const SKILL_CHECK_SPEED_DEG = 265;
const STAMINA_DRAIN_PER_SEC = 22;
const STAMINA_REGEN_WALK = 15;
const STAMINA_REGEN_CROUCH = 18;
const STAMINA_REGEN_DELAY = 0.65;
const STAMINA_EXHAUST_REGEN_DELAY = 1.6;
const STAMINA_EXHAUST_RECOVER = 35;
const STAMINA_MIN_START = 18;
const STAMINA_EXHAUST_SPEED_MULT = 0.9;

interface LoafRuntime {
  id: LoafId;
  x: number;
  z: number;
  yaw: number;
  patrolOrder: number[];
  patrolIndex: number;
  path: Array<{ x: number; z: number }>;
  targetPos: { x: number; z: number };
  baseSpeed: number;
  hopCycle: number; // 0..1 repeating jump phase
  hopPhase: number;
  hopFreq: number;
  hopHeightAmp: number;
  hopHeight: number;
  squashY: number;
  pauseTimer: number;
  excitedTimer: number;
  greetCooldown: number;
  repathTimer: number;
  stuckTimer: number;
  stuckCount: number;
  lastCheckX: number;
  lastCheckZ: number;
  curiousOffset: number;
}
interface GateSwitchRuntime {
  id: 'left' | 'right';
  label: string;
  x: number;
  z: number;
  active: boolean;
  progress: number;
  latchRemaining: number;
  heldThisFrame: boolean;
  leverAngle: number;
}

const RESCUE_HOLD_SECONDS = 2.4;
const BASE_FLASHLIGHT_DISTANCE = 26;
const BASE_FLASHLIGHT_INTENSITY = 20.0;
const BASE_HIDE_TRANSITION = 0.24;
const EXAM_QUIZ_DURATION = 6.0;
const EXAM_QUIZ_RETRY_COOLDOWN = 2.0;
const CCTV_PING_DURATION = 10.0;
const GATE_SWITCH_HOLD_SEC = 0.85;
const GATE_SWITCH_LATCH_SEC = 12.0;

interface TextQuestionItem {
  q: string;
  a: string;
  w1: string;
  w2: string;
}

const SCIENCE_QUIZ_BANK: readonly TextQuestionItem[] = [
  { q: 'Формула воды?', a: 'H₂O', w1: 'CO₂', w2: 'O₂' },
  { q: 'Вода кипит при:', a: '100 °C', w1: '50 °C', w2: '0 °C' },
  { q: 'Лёд тает при:', a: '0 °C', w1: '100 °C', w2: '-20 °C' },
  { q: '1-я планета от Солнца:', a: 'Меркурий', w1: 'Марс', w2: 'Юпитер' },
  { q: 'Сколько ног у паука?', a: '8', w1: '6', w2: '10' },
  { q: 'Газ для дыхания:', a: 'Кислород', w1: 'Азот', w2: 'Гелий' },
  { q: 'Земля вращается вокруг:', a: 'Солнца', w1: 'Луны', w2: 'Марса' },
  { q: 'Сердце качает:', a: 'Кровь', w1: 'Воздух', w2: 'Воду' },
  { q: 'Спутник Земли:', a: 'Луна', w1: 'Венера', w2: 'Фобос' },
  { q: 'Жидкий металл:', a: 'Ртуть', w1: 'Железо', w2: 'Медь' },
  { q: 'Растения выделяют:', a: 'Кислород', w1: 'Угарный', w2: 'Метан' },
  { q: 'Свет быстрее звука?', a: 'Да', w1: 'Нет', w2: 'Равны' },
];

const LITERATURE_QUIZ_BANK: readonly TextQuestionItem[] = [
  { q: 'Автор «Евгения Онегина»:', a: 'Пушкин', w1: 'Чехов', w2: 'Гоголь' },
  { q: 'Автор рассказа «Муму»:', a: 'Тургенев', w1: 'Пушкин', w2: 'Толстой' },
  { q: 'Антоним к «день»:', a: 'Ночь', w1: 'Утро', w2: 'Свет' },
  { q: 'Антоним к «тихо»:', a: 'Громко', w1: 'Медленно', w2: 'Темно' },
  { q: 'Гласных в «ШКОЛА»:', a: '2', w1: '3', w2: '1' },
  { q: 'Книга из 3 частей:', a: 'Трилогия', w1: 'Сонет', w2: 'Басня' },
  { q: 'Множ. число от «лист»:', a: 'Листья', w1: 'Листа', w2: 'Листия' },
  { q: 'Автор «Ревизора»:', a: 'Гоголь', w1: 'Лермонтов', w2: 'Блок' },
  { q: 'Синоним к «быстро»:', a: 'Скоро', w1: 'Долго', w2: 'Тихо' },
  { q: 'Автор «Войны и мира»:', a: 'Толстой', w1: 'Булгаков', w2: 'Горький' },
  { q: 'Сколько букв в «МЕЛ»?', a: '3', w1: '4', w2: '2' },
  { q: 'Стих о чувствах:', a: 'Лирика', w1: 'Проза', w2: 'Очерк' },
];

function shuffleThree<T>(arr: [T, T, T]): [T, T, T] {
  const copy: [T, T, T] = [arr[0], arr[1], arr[2]];
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateExamQuizProblem(subject: ExamSubject): {
  question: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
} {
  if (subject === 'science' || subject === 'literature') {
    const bank = subject === 'science' ? SCIENCE_QUIZ_BANK : LITERATURE_QUIZ_BANK;
    const item = bank[Math.floor(Math.random() * bank.length)];
    const raw = shuffleThree([
      { value: item.a, correct: true },
      { value: item.w1, correct: false },
      { value: item.w2, correct: false },
    ]);
    const correctIndex = raw.findIndex((r) => r.correct) as 0 | 1 | 2;
    return {
      question: item.q,
      options: [raw[0].value, raw[1].value, raw[2].value],
      correctIndex,
    };
  }

  const opRoll = Math.random();
  let a = 0;
  let b = 0;
  let answer = 0;
  let question = '';

  if (opRoll < 0.36) {
    a = 3 + Math.floor(Math.random() * 13);
    b = 3 + Math.floor(Math.random() * 12);
    answer = a + b;
    question = `${a} + ${b} = ?`;
  } else if (opRoll < 0.72) {
    b = 2 + Math.floor(Math.random() * 8);
    answer = 2 + Math.floor(Math.random() * 11);
    a = answer + b;
    question = `${a} − ${b} = ?`;
  } else {
    a = 2 + Math.floor(Math.random() * 6);
    b = 2 + Math.floor(Math.random() * 6);
    answer = a * b;
    question = `${a} × ${b} = ?`;
  }

  const distractors: number[] = [];
  const offsets = [-4, -3, -2, -1, 1, 2, 3, 4, 5, -5];
  for (let i = offsets.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [offsets[i], offsets[j]] = [offsets[j], offsets[i]];
  }
  for (const off of offsets) {
    const cand = answer + off;
    if (cand >= 1 && cand !== answer && !distractors.includes(cand)) {
      distractors.push(cand);
      if (distractors.length === 2) break;
    }
  }
  while (distractors.length < 2) {
    distractors.push(answer + distractors.length + 6);
  }

  const raw = shuffleThree([
    { value: String(answer), correct: true },
    { value: String(distractors[0]), correct: false },
    { value: String(distractors[1]), correct: false },
  ]);

  const correctIndex = raw.findIndex((r) => r.correct) as 0 | 1 | 2;
  return {
    question,
    options: [raw[0].value, raw[1].value, raw[2].value],
    correctIndex,
  };
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function getInteractBadge(slot: PlayerSlot, mode: GameMode, device: InputDeviceKind): string {
  if (device === 'ps4') return 'Cross';
  if (device === 'xbox' || device === 'gamepad') return 'A';
  if (mode === '1p' || mode === 'online') return 'E';
  return slot === 0 ? 'Space' : 'Enter';
}

function formatHearts(hearts: number): string {
  return Number.isInteger(hearts) ? String(hearts) : hearts.toFixed(1);
}

export class FpeGameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private isSoftwareGl: boolean;
  private world: BuiltSchoolScene;
  private audio = new ProceduralAudioEngine();
  private audioP2 = new ProceduralAudioEngine();
  private emoteOrderCounter = 0;
  private input = new InputManager();
  private onHudUpdate: (snapshot: GameHudSnapshot) => void;

  private settings: GameSettings = loadSettings();
  private phase: GamePhase = 'menu';
  private mode: GameMode = '1p';
  private mapId: MapId = 'school';
  private forestWorld: LoadedDangerForest | null = null;
  private forestLoading = false;
  private splitOrientation: SplitOrientation = this.settings.splitOrientation;
  private selectedCharacters: [CharacterId, CharacterId] = ['abbie', 'abbie'];
  private cameraView: CameraViewMode = this.settings.cameraView;
  private mouseSensitivity = this.settings.mouseSensitivity;
  private padSensitivity = this.settings.padSensitivity;
  private invertY = this.settings.invertY;
  private headBob = this.settings.headBob;
  private fpsFrames = 0;
  private fpsLastSampleMs = 0;
  private measuredFps = 60;
  private lastRenderedMs = 0;
  private lastHudCheckMs = 0;
  private pauseRenderDirty = true;
  private lastPausedRenderMs = 0;
  private occupiedLockerSet = new Set<string>();

  private players: PlayerRuntime[];
  private enemies: EnemyRuntime[];
  private loafs: LoafRuntime[];
  private cctvCameras: THREE.PerspectiveCamera[] = [];
  private jumpscareCamera: THREE.PerspectiveCamera;
  private wallBoxesLocked: Rect2D[] = [];
  private wallBoxesOpen: Rect2D[] = [];
  private lowBoxes: Rect2D[] = [];

  private projectiles: PaperProjectile[] = [];
  private noiseRings: NoiseRing[] = [];
  private projectileGeo: THREE.IcosahedronGeometry;
  private projectileMat: THREE.MeshStandardMaterial;
  private oreoProjGeo: THREE.CylinderGeometry;
  private oreoProjMat: THREE.MeshStandardMaterial;
  private smokeProjGeo: THREE.CylinderGeometry;
  private smokeProjMat: THREE.MeshStandardMaterial;
  private smokePuffGeo: THREE.IcosahedronGeometry;
  private ringGeo: THREE.RingGeometry;

  private examsCollected = 0;
  private batteriesCollected = 0;
  private rescuesCount = 0;
  private timesSpotted = 0;
  private smokeUsed = 0;
  private breakersReset = 0;
  private schoolEvent: SchoolEventState = createInitialSchoolEventState();
  private smokePickups: SmokePickupRuntime[] = [];
  private smokeClouds: SmokeCloudState[] = [];
  private smokeCloudVisuals = new Map<string, SmokeCloudVisual>();
  private smokeCloudCounter = 0;
  private breakerVisuals: BreakerVisual[] = [];
  private gateUnlocked = false;
  private gateSwitches: GateSwitchRuntime[] = EXIT_GATE_SWITCHES.map((sw) => ({
    id: sw.id,
    label: sw.label,
    x: sw.x,
    z: sw.z,
    active: false,
    progress: 0,
    latchRemaining: 0,
    heldThisFrame: false,
    leverAngle: -0.65,
  }));
  private cctvPings: CctvPing[] = [];
  private bloomieBlackoutWing: WingId | null = null;
  private bloomieBlackoutTimer = 0;
  private doorLocks = new Map<AnimatedDoorRef, number>();
  private bloomieNearDoors = new Set<AnimatedDoorRef>();
  private detentionLocked: Record<DetentionTeacherId, boolean> = {
    circle: false,
    bloomie: false,
    thavel: false,
  };
  private elapsedSeconds = 0;
  private totalTime = 0;
  private jumpscareTimer = 0;
  private jumpscareKillerId: EnemyId = 'circle';
  private jumpscareKillerName = 'Miss Circle';
  private jumpscareYaw = 0;
  private jumpscareMaxClearDist = 1.75;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private examCooldowns = new Map<string, number>();
  private testsTakenInRun = 0;
  private lastQuizKindBySubject: Partial<Record<ExamSubject, ExamMiniGameKind>> = {};
  private activeQuizSolutions = new Map<PlayerSlot, GeneratedMiniGameSolution>();
  private pausedByQuiz: PausedByQuizInfo | null = null;
  private lastHudEmit = 0;

  // Swap Claire ("Demon Princess") Room & Personality AI state
  private claireAI = new ClairePersonalityAI();
  private claireIsDemon = false;
  private claireTransformingTimer = 0;
  private claireWarpTriggered = false;
  private claireTargetSlot: PlayerSlot | null = null;
  private clairePos = { x: 421, y: 0, z: 46 };
  private claireYaw = 0;
  private clairePrevYaw = 0;
  private claireSpeed = 0;
  private claireStepTimer = 0;
  private claireAttackAnim = 0;
  private claireAttackCooldown = 0;
  private clairePauseTimer = 0;
  private lastHudSig = '';
  private cachedDeviceKinds: [InputDeviceKind, InputDeviceKind] = ['keyboard', 'keyboard'];
  private doorSoundCooldown = 0;
  private frameId = 0;
  private lastFrameMs = 0;
  private disposed = false;

  // Online Multiplayer State
  private mpClient!: MultiplayerClient;
  private onlineListeners = new Set<() => void>();
  private mySlot: PlayerSlot = 0;
  private localPlayerName = this.settings.playerName;
  private onlineConnected = false;
  private onlineLobby: OnlineLobbyState | null = null;
  private onlineRooms: RoomSummary[] = [];
  private onlineError: string | null = null;
  private lastOnlineSendMs = 0;
  private pendingOnlineNoiseRadius = 0;
  private onlineClairePrevRealm: 'none' | 'good' | 'bad' = 'none';
  private onlineActiveQuizExamId: string | null = null;
  private onlineGateSwitchLatchToast = new Set<string>();
  private onlineActiveProjectiles = new Map<
    string,
    { id: string; kind: 'paper' | 'oreo' | 'smoke'; mesh: THREE.Mesh; x: number; y: number; z: number }
  >();

  private resizeObserver: ResizeObserver | null = null;
  private contextLostHandler: ((e: Event) => void) | null = null;
  private contextRestoredHandler: (() => void) | null = null;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: GameHudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.settings.renderScale),
    );
    this.renderer.shadowMap.enabled = false;
    this.renderer.setScissorTest(false);

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.tabIndex = 0;
    this.container.appendChild(canvas);

    this.contextLostHandler = (e: Event) => {
      e.preventDefault();
    };
    this.contextRestoredHandler = () => {
      this.renderer.setScissorTest(false);
      this.lastHudSig = '';
      this.emitHud(true);
    };
    canvas.addEventListener('webglcontextlost', this.contextLostHandler);
    canvas.addEventListener('webglcontextrestored', this.contextRestoredHandler);

    this.world = buildSchoolScene(
      this.renderer,
      this.isSoftwareGl,
      () => this.emitHud(true),
      (obj, texs) => {
        if (this.disposed || !this.world || !this.players?.[0]) return;
        const seenTex = new Set<THREE.Texture>();
        if (texs) {
          for (const t of texs) {
            if (!seenTex.has(t)) {
              seenTex.add(t);
              this.renderer.initTexture(t);
            }
          }
        } else {
          obj.traverse((child) => {
            if (!(child instanceof THREE.Mesh)) return;
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            for (const mat of mats) {
              const map = (mat as THREE.MeshBasicMaterial | undefined)?.map;
              if (map && !seenTex.has(map)) {
                seenTex.add(map);
                this.renderer.initTexture(map);
              }
            }
          });
        }
        this.renderer.compile(obj, this.players[0].camera, this.world.scene);
      },
    );

    // Shared projectile & ink shockwave ring geometries
    this.projectileGeo = new THREE.IcosahedronGeometry(0.15, 1);
    this.projectileMat = new THREE.MeshStandardMaterial({
      map: this.world.textures.crumpledPaper,
      roughness: 0.9,
      metalness: 0.02,
    });
    this.oreoProjGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.075, 14);
    this.oreoProjMat = new THREE.MeshStandardMaterial({
      map: this.world.textures.oreoPack,
      roughness: 0.45,
      metalness: 0.05,
    });
    this.smokeProjGeo = new THREE.CylinderGeometry(0.10, 0.10, 0.28, 12);
    this.smokeProjMat = new THREE.MeshStandardMaterial({
      color: 0xf4f1ea,
      roughness: 0.85,
      metalness: 0.04,
      emissive: 0x334155,
      emissiveIntensity: 0.15,
    });
    this.smokePuffGeo = new THREE.IcosahedronGeometry(1.0, 1);
    this.ringGeo = new THREE.RingGeometry(0.32, 0.5, 32);
    this.buildSchoolEventMeshes();

    // Build 6 fixed CCTV cameras
    this.cctvCameras = CCTV_CAMERAS.map((def) => {
      const c = new THREE.PerspectiveCamera(68, 16 / 9, 0.1, 48);
      c.rotation.order = 'YXZ';
      c.position.set(def.x, def.y, def.z);
      c.rotation.set(def.pitch, def.baseYaw, 0);
      return c;
    });

    this.jumpscareCamera = new THREE.PerspectiveCamera(76, 16 / 9, 0.06, 42);
    this.jumpscareCamera.rotation.order = 'YXZ';

    const lockedCols = buildSolidColliders(true);
    const openCols = buildSolidColliders(false);
    this.wallBoxesLocked = lockedCols.wallBoxes;
    this.wallBoxesOpen = openCols.wallBoxes;
    this.lowBoxes = lockedCols.lowBoxes;

    this.players = PLAYER_SPAWNS.map((sp, idx) =>
      this.createPlayerRuntime(idx as PlayerSlot, sp),
    );
    this.enemies = this.createInitialEnemies();
    this.loafs = this.createInitialLoafs();

    this.mpClient = new MultiplayerClient({
      onConnectionChange: (connected) => {
        this.onlineConnected = connected;
        this.notifyOnlineListeners();
      },
      onRoomsList: (rooms) => {
        this.onlineRooms = rooms;
        this.notifyOnlineListeners();
      },
      onLobbyState: (lobby) => {
        this.onlineLobby = lobby;
        if (lobby) {
          this.mySlot = lobby.mySlot;
          for (const lp of lobby.players) {
            const pl = this.players[lp.slot];
            if (pl) {
              pl.name = lp.name;
              pl.characterId = lp.characterId;
              pl.connected = lp.connected;
            }
          }
          if (lobby.phase === 'lobby' && this.phase !== 'menu') {
            this.returnToMenu(false);
          }
        }
        this.notifyOnlineListeners();
        this.emitHud(true);
      },
      onGameStarted: (state) => {
        this.startOnlineMatchFromServer(state);
      },
      onGameState: (state) => {
        this.applyOnlineGameState(state);
      },
      onGameEvent: (event) => {
        this.handleOnlineGameEvent(event);
      },
      onError: (msg) => {
        this.onlineError = msg;
        this.showToast(msg, 3.2);
        this.notifyOnlineListeners();
        this.emitHud(true);
      },
    });

    this.applyAudioInputSettings();
    this.handleResize();
    this.resizeObserver = new ResizeObserver(() => {
      this.pauseRenderDirty = true;
      this.handleResize();
    });
    this.resizeObserver.observe(this.container);

    this.input.attach(canvas, () => this.emitHud(true));

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.world.scene, this.players[0].camera);
    }

    this.lastFrameMs = performance.now();
    this.fpsLastSampleMs = this.lastFrameMs;
    this.emitHud(true);
    this.tick();
  }

  private createPlayerRuntime(slot: PlayerSlot, spawn: { x: number; z: number; yaw: number }): PlayerRuntime {
    const cam = new THREE.PerspectiveCamera(this.settings.fov, 16 / 9, 0.08, this.settings.drawDistance);
    cam.rotation.order = 'YXZ';

    const charId: CharacterId =
      slot === 0 ? this.selectedCharacters[0] : slot === 1 ? this.selectedCharacters[1] : 'abbie';
    const mods = getCharacterModifiers(charId);

    // Always keep flashlight.visible = true and toggle via intensity = 0 so Three.js NEVER recompiles shaders!
    const spot = new THREE.SpotLight(
      0xfff6e0,
      slot === 0 ? 14 * mods.flashlightIntensityMult : 0,
      BASE_FLASHLIGHT_DISTANCE * mods.flashlightRangeMult,
      Math.PI / 5.2,
      0.58,
      1.35,
    );
    spot.visible = true;
    spot.castShadow = false;
    const target = new THREE.Object3D();
    this.world.scene.add(spot);
    this.world.scene.add(target);
    spot.target = target;

    return {
      slot,
      name: `P${slot + 1}`,
      connected: slot === 0,
      characterId: charId,
      x: spawn.x,
      y: 0,
      z: spawn.z,
      remoteTargetX: spawn.x,
      remoteTargetY: 0,
      remoteTargetZ: spawn.z,
      remoteTargetYaw: spawn.yaw,
      vx: 0,
      vz: 0,
      yaw: spawn.yaw,
      pitch: 0,
      eyeY: 1.66,
      onStairs: false,
      moveSpeed: 0,
      sprinting: false,
      interactAnim: 0,
      throwAnim: 0,
      stamina: 100,
      staminaExhausted: false,
      staminaRegenDelay: 0,
      battery: 100,
      flashlightOn: true,
      paperBalls: mods.paperBallsStart,
      oreoPacks: 0,
      smokeBombs: 0,
      inSmoke: false,
      breakerHoldTimer: 0,
      inBlackout: false,
      blackoutFactor: 0,
      posture: 'normal',
      hidingId: null,
      hideTransitionTimer: 0,
      lockerSeqPhase: 'none',
      lockerSeqTimer: 0,
      lockerDoorOpen: false,
      lockerEnterStart: { x: spawn.x, z: spawn.z, yaw: spawn.yaw },
      lockerInScaleBlend: 0,
      lockerSlatsAlpha: 0,
      savedPos: { x: spawn.x, z: spawn.z, yaw: spawn.yaw },
      tabletOpen: false,
      tabletMode: 'map',
      cctvIndex: 0,
      cctvEnemyDetected: false,
      cctvDetectedNames: [],
      cctvDetectedEnemyIds: [],
      cctvThavelGlitch: 0,
      thavelGlitchAudioCooldown: 0,
      downedTimer: 0,
      rescueProgress: 0,
      detentionCount: 0,
      detentionRoomId: null,
      carriedByEnemyId: null,
      keys: 0,
      doorLockpickActive: false,
      downedSkillCheck: null,
      stepTimer: 0,
      bobPhase: 0,
      threatLevel: 0,
      nearestEnemyName: 'Miss Circle',
      enemyVisible: false,
      enemyDist: 99,
      hurtByChase: false,
      prompt: null,
      examQuiz: null,
      hitFlash: 0,
      hearts: MAX_HEARTS,
      heartRegenTimer: 0,
      regenBoostTimer: 0,
      invulnTimer: 0,
      speedBoostTimer: 0,
      noiseLevel: 0,
      crouchToggled: false,
      inClaireRoom: 'none',
      claireStayTimer: 0,
      claireTransitionAlpha: 0,
      claireTransitionPhase: 'none',
      claireTransitionKind: null,
      claireTransitionTarget: 'none',
      claireFlashlightPrev: true,
      claireSavedSchoolPos: {
        x: SCHOOL_CLAIRE_EXIT_RETURN_POS.x,
        z: SCHOOL_CLAIRE_EXIT_RETURN_POS.z,
        yaw: SCHOOL_CLAIRE_EXIT_RETURN_POS.yaw,
      },
      claireEnterSeqTimer: 0,
      claireEnterDoorOpened: false,
      claireEnterStepAccum: 0,
      claireEnterStartPos: { x: 0, z: 0, yaw: 0 },
      claireDoorCooldown: 0,
      emoteWheelOpen: false,
      emoteWheelCursorX: 0,
      emoteWheelCursorY: 0,
      emoteWheelHoverIndex: null,
      activeEmote: null,
      emoteTime: 0,
      emoteDuration: 0,
      emoteStartOrder: 0,
      emoteCamYaw: 0,
      camera: cam,
      flashlight: spot,
      flashlightTarget: target,
    };
  }

  private createInitialEnemies(): EnemyRuntime[] {
    const makeEnemy = (opts: {
      id: EnemyId;
      name: string;
      initial: string;
      personality: EnemyPersonality;
      active: boolean;
      neutral?: boolean;
      spawn: { x: number; z: number };
      patrolOrder: number[];
      patrolSpeed: number;
      investigateSpeed: number;
      chaseSpeed: number;
      baseVisionRange: number;
      flashlightVisionMult: number;
      hearingMult: number;
    }): EnemyRuntime => {
      const startWp = WAYPOINTS[opts.patrolOrder[0]];
      return {
        ...opts,
        neutral: opts.neutral ?? false,
        x: opts.spawn.x,
        y: 0,
        z: opts.spawn.z,
        yaw: 0,
        state: 'PATROL',
        behaviorMode: 'patrol',
        behaviorLabel: opts.neutral ? getNeutralTeacherLabel(opts.id) : 'Патруль',
        patrolIndex: 0,
        path: [],
        targetPos: { x: startWp.x, z: startWp.z },
        targetY: 0,
        lastGoalX: startWp.x,
        lastGoalZ: startWp.z,
        stateTimer: 0,
        pauseTimer: 0,
        repathTimer: 0,
        stuckTimer: 0,
        stuckCount: 0,
        lastCheckX: opts.spawn.x,
        lastCheckZ: opts.spawn.z,
        actualMoveSpeed: opts.patrolSpeed,
        rage: 0,
        angerLevel: 0,
        lastKnownDirX: 0,
        lastKnownDirZ: 1,
        graceMood: 'calm',
        graceReactTimer: 0,
        graceWarnCooldown: 0,
        stepTimer: 0,
        wobbleClock: Math.random() * 4,
        swingPhase: Math.random() * 6,
        sawPlayerSlot: null,
        attackCooldown: 0,
        attackAnim: 0,
        attackLungeCooldown: 0,
        searchScanPhase: 0,
        distractTimer: 0,
        decoyCooldown: 6.5,
        carryingSlot: null,
        carryTimer: 0,
      };
    };

    return [
      makeEnemy({
        id: 'circle',
        name: 'Miss Circle',
        initial: 'C',
        personality: 'perfectionist',
        active: true,
        neutral: true,
        spawn: ENEMY_SPAWNS.circle,
        patrolOrder: PATROL_CIRCLE,
        patrolSpeed: 2.8,
        investigateSpeed: 3.45,
        chaseSpeed: 4.5,
        baseVisionRange: 10.6,
        flashlightVisionMult: 1.38,
        hearingMult: 1.05,
      }),
      makeEnemy({
        id: 'bloomie',
        name: 'Miss Bloomie',
        initial: 'B',
        personality: 'acoustic_stalker',
        active: true,
        neutral: true,
        spawn: ENEMY_SPAWNS.bloomie,
        patrolOrder: PATROL_BLOOMIE,
        patrolSpeed: 2.75,
        investigateSpeed: 3.55,
        chaseSpeed: 4.35,
        baseVisionRange: 9.2,
        flashlightVisionMult: 1.25,
        hearingMult: 1.65,
      }),
      makeEnemy({
        id: 'thavel',
        name: 'Miss Thavel',
        initial: 'T',
        personality: 'apex_predator',
        active: true,
        neutral: true,
        spawn: ENEMY_SPAWNS.thavel,
        patrolOrder: PATROL_THAVEL,
        patrolSpeed: 2.7,
        investigateSpeed: 3.5,
        chaseSpeed: 4.65,
        baseVisionRange: 12.4,
        flashlightVisionMult: 1.72,
        hearingMult: 1.15,
      }),
      makeEnemy({
        id: 'grace',
        name: 'Miss Grace',
        initial: 'G',
        personality: 'principal',
        active: true, // Real 3D Blender model visible immediately
        neutral: true, // Calm neutral principal — inspects school & reprimands noisy runners
        spawn: ENEMY_SPAWNS.grace,
        patrolOrder: PATROL_GRACE,
        patrolSpeed: 2.15,
        investigateSpeed: 2.15,
        chaseSpeed: 2.15,
        baseVisionRange: 0,
        flashlightVisionMult: 1.0,
        hearingMult: 0,
      }),
    ];
  }

  private createInitialLoafs(): LoafRuntime[] {
    const makeLoaf = (opts: {
      id: LoafId;
      spawn: { x: number; z: number };
      patrolOrder: number[];
      baseSpeed: number;
      hopFreq: number;
      hopHeightAmp: number;
    }): LoafRuntime => {
      const wp = WAYPOINTS[opts.patrolOrder[0]];
      return {
        id: opts.id,
        x: opts.spawn.x,
        z: opts.spawn.z,
        yaw: 0,
        patrolOrder: opts.patrolOrder,
        patrolIndex: 0,
        path: [],
        targetPos: { x: wp.x, z: wp.z },
        baseSpeed: opts.baseSpeed,
        hopCycle: Math.random(),
        hopPhase: Math.random() * Math.PI * 2,
        hopFreq: opts.hopFreq,
        hopHeightAmp: opts.hopHeightAmp,
        hopHeight: 0,
        squashY: 1,
        pauseTimer: 0,
        excitedTimer: 0,
        greetCooldown: 0,
        repathTimer: 0,
        stuckTimer: 0,
        stuckCount: 0,
        lastCheckX: opts.spawn.x,
        lastCheckZ: opts.spawn.z,
        curiousOffset: Math.random() * 6,
      };
    };

    return [
      makeLoaf({
        id: 'circle_loaf',
        spawn: { x: -7.5, z: -1.6 },
        patrolOrder: [0, 2, 4, 5, 3, 1],
        baseSpeed: 2.35,
        hopFreq: 1.38,
        hopHeightAmp: 0.44,
      }),
      makeLoaf({
        id: 'thavel_loaf',
        spawn: { x: 4.5, z: -31.2 },
        patrolOrder: [5, 8, 10, 11, 9, 6, 3],
        baseSpeed: 2.25,
        hopFreq: 1.28,
        hopHeightAmp: 0.48,
      }),
      makeLoaf({
        id: 'bloomie_loaf',
        spawn: { x: 18.0, z: -1.5 },
        patrolOrder: [4, 7, 12, 15, 13, 10, 8, 5],
        baseSpeed: 2.65,
        hopFreq: 1.56,
        hopHeightAmp: 0.42,
      }),
    ];
  }

  private hasSeparateP2Audio(): boolean {
    return this.mode === '2p' && this.settings.audioSinkP2 !== this.settings.audioSinkP1;
  }

  private audioForSlot(slot: number): ProceduralAudioEngine {
    return slot === 1 && this.hasSeparateP2Audio() ? this.audioP2 : this.audio;
  }

  public testAudioOutput(slot: 0 | 1): void {
    const engine = slot === 1 ? this.audioP2 : this.audio;
    void engine.setSinkId(slot === 1 ? this.settings.audioSinkP2 : this.settings.audioSinkP1);
    engine.playOutputTestChime(slot === 1 ? 1.25 : 1.0);
  }

  public unlockAudio(): void {
    this.audio.unlock();
    if (this.hasSeparateP2Audio()) {
      this.audioP2.unlock();
    }
    if (this.phase === 'menu') {
      this.audio.setMenuMusicActive(true);
    }
  }

  public setMap(mapId: MapId): void {
    this.unlockAudio();
    if (this.mapId === mapId) {
      if (mapId === 'danger_forest' && !this.forestWorld && !this.forestLoading) {
        this.ensureDangerForestLoaded();
      }
      return;
    }
    this.mapId = mapId;
    if (mapId === 'danger_forest') {
      if (this.mode === 'online') {
        if (this.onlineLobby) {
          this.mpClient.leaveRoom();
          this.onlineLobby = null;
        }
        this.mode = '1p';
      }
      this.world.setSchoolVisible(false);
      this.ensureDangerForestLoaded();
      if (this.forestWorld) {
        this.forestWorld.group.visible = true;
      }
    } else {
      if (this.forestWorld) {
        this.forestWorld.group.visible = false;
      }
      this.world.setSchoolVisible(true);
    }
    this.pauseRenderDirty = true;
    this.lastHudSig = '';
    this.emitHud(true);
  }

  private ensureDangerForestLoaded(): void {
    if (this.forestWorld || this.forestLoading) return;
    this.forestLoading = true;
    this.showToast('Загрузка карты Danger Forest…', 3.0);
    loadDangerForestMap()
      .then((forest) => {
        if (this.disposed) {
          forest.dispose();
          return;
        }
        this.forestWorld = forest;
        this.forestLoading = false;
        forest.group.visible = this.mapId === 'danger_forest';
        this.world.scene.add(forest.group);
        if (!this.isSoftwareGl && this.players[0]) {
          this.renderer.compile(forest.group, this.players[0].camera, this.world.scene);
        }
        if (this.mapId === 'danger_forest' && this.phase === 'playing') {
          this.resetWorldState();
        }
        this.pauseRenderDirty = true;
        this.emitHud(true);
      })
      .catch((err) => {
        this.forestLoading = false;
        console.error('Failed to load DangerForest.glb:', err);
        this.showToast('Не удалось загрузить карту леса', 3.5);
        this.emitHud(true);
      });
  }

  public setMode(mode: GameMode): void {
    this.unlockAudio();
    if (mode === 'online' && this.mapId !== 'school') {
      this.setMap('school');
    }
    this.mode = mode;
    if (this.mapId === 'school') {
      for (const swRef of this.world.gateSwitches) {
        swRef.group.visible = this.mode === '2p' || this.mode === 'online';
      }
    }
    if (mode === 'online') {
      void this.refreshOnlineRooms();
    }
    this.notifyOnlineListeners();
    this.emitHud(true);
  }

  public setSplitOrientation(orientation: SplitOrientation): void {
    this.unlockAudio();
    this.splitOrientation = orientation;
    this.emitHud(true);
  }

  public setCharacter(slot: 0 | 1, characterId: CharacterId): void {
    this.unlockAudio();
    this.selectedCharacters[slot] = characterId;
    if (this.mode === 'online' && this.onlineLobby) {
      const targetSlot = this.mySlot;
      const p = this.players[targetSlot];
      if (p) {
        p.characterId = characterId;
        const mods = getCharacterModifiers(characterId);
        p.flashlight.distance = BASE_FLASHLIGHT_DISTANCE * mods.flashlightRangeMult;
      }
      this.mpClient.updateProfile(undefined, characterId);
      this.emitHud(true);
      return;
    }
    const p = this.players[slot];
    p.characterId = characterId;
    const mods = getCharacterModifiers(characterId);
    p.flashlight.distance = BASE_FLASHLIGHT_DISTANCE * mods.flashlightRangeMult;
    if (this.phase === 'menu') {
      p.paperBalls = mods.paperBallsStart;
    }
    this.emitHud(true);
  }

  // =========================================================================
  // Online Multiplayer Lobby & Room API
  // =========================================================================

  public subscribeOnline(cb: () => void): () => void {
    this.onlineListeners.add(cb);
    return () => {
      this.onlineListeners.delete(cb);
    };
  }

  private notifyOnlineListeners(): void {
    for (const cb of this.onlineListeners) {
      cb();
    }
  }

  public getOnlineSnapshot(): {
    connected: boolean;
    lobby: OnlineLobbyState | null;
    rooms: RoomSummary[];
    error: string | null;
    playerName: string;
  } {
    return {
      connected: this.onlineConnected,
      lobby: this.onlineLobby,
      rooms: this.onlineRooms,
      error: this.onlineError,
      playerName: this.localPlayerName,
    };
  }

  public setLocalPlayerName(name: string): void {
    this.localPlayerName = name.slice(0, 18);
    const trimmed = this.localPlayerName.trim() || 'Ученик';
    if (this.onlineLobby) {
      this.mpClient.updateProfile(trimmed);
    }
    this.notifyOnlineListeners();
  }

  public async refreshOnlineRooms(): Promise<void> {
    this.onlineError = null;
    try {
      await this.mpClient.connect();
      this.onlineRooms = await this.mpClient.refreshRooms();
    } catch {
      this.onlineRooms = await this.mpClient.refreshRooms();
    }
    this.notifyOnlineListeners();
  }

  public async createOnlineRoom(isPublic = true): Promise<void> {
    this.unlockAudio();
    this.onlineError = null;
    const cleanName = this.localPlayerName.trim() || 'Ученик';
    await this.mpClient.createRoom(cleanName, this.selectedCharacters[0], isPublic);
    this.notifyOnlineListeners();
  }

  public async joinOnlineRoom(code: string): Promise<void> {
    this.unlockAudio();
    this.onlineError = null;
    const cleanName = this.localPlayerName.trim() || 'Ученик';
    await this.mpClient.joinRoom(code, cleanName, this.selectedCharacters[0]);
    this.notifyOnlineListeners();
  }

  public leaveOnlineRoom(): void {
    this.mpClient.leaveRoom();
    this.onlineLobby = null;
    this.onlineError = null;
    if (this.phase !== 'menu') {
      this.returnToMenu(false);
    } else {
      this.notifyOnlineListeners();
      this.emitHud(true);
    }
  }

  public setOnlineReady(ready: boolean): void {
    this.unlockAudio();
    this.mpClient.setReady(ready);
  }

  public startOnlineGame(): void {
    this.unlockAudio();
    this.onlineError = null;
    this.mpClient.startGame();
  }

  public restartOnlineGame(): void {
    this.unlockAudio();
    this.mpClient.restartGame();
  }

  public returnOnlineToLobby(): void {
    this.unlockAudio();
    this.mpClient.returnToLobby();
  }

  private applyAudioInputSettings(): void {
    const volOpts = {
      master: this.settings.masterVolume,
      music: this.settings.musicVolume,
      ambience: this.settings.ambienceVolume,
      sfx: this.settings.sfxVolume,
      muted: this.settings.muted,
    };
    this.audio.setVolumes(volOpts);
    this.audioP2.setVolumes(volOpts);
    void this.audio.setSinkId(this.settings.audioSinkP1);
    void this.audioP2.setSinkId(this.settings.audioSinkP2);
    if (!this.hasSeparateP2Audio()) {
      this.audioP2.stopLoops();
    } else if (this.phase === 'playing') {
      this.audioP2.unlock();
      this.audioP2.setAmbienceActive(true, false);
      this.syncEmoteAudioState();
    }
    this.input.setDeadzone(this.settings.gamepadDeadzone);
    this.input.setVibrationEnabled(this.settings.vibration);
  }

  private syncCameraProjection(
    cam: THREE.PerspectiveCamera,
    aspect: number,
    fov?: number,
    far?: number,
  ): void {
    let dirty = false;
    if (Math.abs(cam.aspect - aspect) > 1e-4) {
      cam.aspect = aspect;
      dirty = true;
    }
    if (typeof fov === 'number' && Math.abs(cam.fov - fov) > 1e-3) {
      cam.fov = fov;
      dirty = true;
    }
    if (typeof far === 'number' && Math.abs(cam.far - far) > 1e-2) {
      cam.far = far;
      dirty = true;
    }
    if (dirty) cam.updateProjectionMatrix();
  }

  public getSettings(): GameSettings {
    return { ...this.settings };
  }

  public applySettings(next: Partial<GameSettings>): void {
    const prevRenderScale = this.settings.renderScale;
    this.settings = { ...this.settings, ...next };
    saveSettings(this.settings);

    this.mouseSensitivity = this.settings.mouseSensitivity;
    this.padSensitivity = this.settings.padSensitivity;
    this.invertY = this.settings.invertY;
    this.headBob = this.settings.headBob;
    this.cameraView = this.settings.cameraView;
    this.splitOrientation = this.settings.splitOrientation;
    this.localPlayerName = this.settings.playerName.slice(0, 18);

    this.applyAudioInputSettings();

    if (prevRenderScale !== this.settings.renderScale) {
      this.renderer.setPixelRatio(
        this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.settings.renderScale),
      );
      this.handleResize();
    }

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (p?.camera) {
        const targetFar = p.inClaireRoom === 'good' ? 220 : p.inClaireRoom === 'bad' ? 190 : this.settings.drawDistance;
        this.syncCameraProjection(p.camera, p.camera.aspect, this.settings.fov, targetFar);
      }
    }

    if (this.onlineLobby && next.playerName !== undefined) {
      this.mpClient.updateProfile(this.localPlayerName.trim() || 'Ученик');
    }
    this.pauseRenderDirty = true;
    this.lastHudSig = '';
    this.notifyOnlineListeners();
    this.emitHud(true);
  }

  public setCameraView(view: CameraViewMode): void {
    this.unlockAudio();
    this.applySettings({ cameraView: view });
  }

  public toggleCameraView(): void {
    const nextView: CameraViewMode = this.cameraView === '3p' ? '1p' : '3p';
    this.applySettings({ cameraView: nextView });
    this.showToast(nextView === '3p' ? 'Камера: 3-е лицо' : 'Камера: 1-е лицо', 1.6);
  }

  public selectEmoteSlot(slot: PlayerSlot, slotIndex: number | null): void {
    const p = this.players[slot];
    if (!p) return;
    this.unlockAudio();
    if (slotIndex === null) {
      this.clearPlayerEmote(p, false);
    } else {
      const slots = getEmoteSlotsForCharacter(p.characterId);
      const def = slots[slotIndex];
      if (def) {
        this.activatePlayerEmote(p, def.index);
      }
    }
    p.emoteWheelOpen = false;
    p.emoteWheelHoverIndex = null;
    this.audioForSlot(p.slot).playCctvSwitch();
    if ((this.mode === 'online' || slot === 0) && this.shouldLockPointerForP1()) {
      this.input.requestPointerLock();
    }
    this.emitHud(true);
  }

  public closeEmoteWheel(slot: PlayerSlot): void {
    const p = this.players[slot];
    if (!p) return;
    p.emoteWheelOpen = false;
    p.emoteWheelHoverIndex = null;
    if ((this.mode === 'online' || slot === 0) && this.shouldLockPointerForP1()) {
      this.input.requestPointerLock();
    }
    this.emitHud(true);
  }

  private getEmoteSyncCandidates(): EmoteSyncCandidate[] {
    const activeCount = this.mode === 'online' ? MAX_PLAYERS : this.mode === '2p' ? 2 : 1;
    const out: EmoteSyncCandidate[] = [];
    for (let i = 0; i < activeCount; i++) {
      const pl = this.players[i];
      if (!pl) continue;
      const active =
        this.mode === 'online'
          ? pl.slot === this.mySlot || pl.connected
          : i < activeCount;
      out.push({
        slot: pl.slot,
        characterId: pl.characterId,
        x: pl.x,
        y: pl.y,
        z: pl.z,
        inClaireRoom: pl.inClaireRoom,
        activeEmote: pl.activeEmote,
        emoteTime: pl.emoteTime,
        emoteDuration: pl.emoteDuration,
        emoteStartOrder: pl.emoteStartOrder,
        active,
      });
    }
    return out;
  }

  private activatePlayerEmote(p: PlayerRuntime, slotIndex: number): void {
    const slots = getEmoteSlotsForCharacter(p.characterId);
    const def = slots[slotIndex];
    if (!def) return;

    const candidates = this.getEmoteSyncCandidates();
    const selfCand = candidates.find((c) => c.slot === p.slot);
    const nearbyLeader = selfCand ? findNearbyEmoteLeader(selfCand, candidates) : null;

    if (nearbyLeader && nearbyLeader.activeEmote) {
      if (areEmoteRigsCompatible(p.characterId, nearbyLeader.characterId)) {
        const leaderDef = getEmoteDef(nearbyLeader.activeEmote);
        p.activeEmote = nearbyLeader.activeEmote;
        p.emoteTime = nearbyLeader.emoteTime;
        p.emoteDuration = leaderDef.duration;
        p.emoteStartOrder = nearbyLeader.emoteStartOrder;
      } else {
        p.activeEmote = def.id;
        p.emoteTime = 0;
        p.emoteDuration = def.duration;
        p.emoteStartOrder = ++this.emoteOrderCounter;
      }
      const chosenId = p.activeEmote;
      p.emoteCamYaw =
        chosenId === 'wave' || chosenId === 'dance' || isZipEmote(chosenId)
          ? p.yaw + Math.PI
          : p.yaw + Math.PI * 0.88;
      this.syncEmoteAudioState();
      return;
    }

    p.activeEmote = def.id;
    p.emoteTime = 0;
    p.emoteDuration = def.duration;
    p.emoteStartOrder = ++this.emoteOrderCounter;
    p.emoteCamYaw =
      def.id === 'wave' || def.id === 'dance' || isZipEmote(def.id)
        ? p.yaw + Math.PI
        : p.yaw + Math.PI * 0.88;
    this.syncEmoteAudioState();
  }

  private clearPlayerEmote(p: PlayerRuntime, closeWheel = true): void {
    const hadEmote = Boolean(p.activeEmote);
    p.activeEmote = null;
    p.emoteTime = 0;
    p.emoteDuration = 0;
    p.emoteStartOrder = 0;
    if (closeWheel) {
      p.emoteWheelOpen = false;
      p.emoteWheelHoverIndex = null;
    }
    if (hadEmote) {
      this.syncEmoteAudioState();
    }
  }

  private syncEmoteAudioState(): void {
    const candidates = this.getEmoteSyncCandidates();
    if (this.hasSeparateP2Audio()) {
      for (const slot of [0, 1] as const) {
        const pl = this.players[slot];
        const eng = this.audioForSlot(slot);
        if (!pl || !pl.activeEmote || !isMusicEmote(pl.activeEmote)) {
          eng.stopEmoteTrack();
          continue;
        }
        const selfCand = candidates.find((c) => c.slot === slot);
        const nearbyLeader = selfCand ? findNearbyEmoteLeader(selfCand, candidates) : null;
        const wantedId = nearbyLeader?.activeEmote ?? pl.activeEmote;
        if (!eng.isEmoteTrackPlaying(wantedId)) {
          const leaderEng = nearbyLeader ? this.audioForSlot(nearbyLeader.slot) : eng;
          const offset =
            (nearbyLeader ? leaderEng.getEmoteTrackTime(wantedId) : null) ??
            nearbyLeader?.emoteTime ??
            pl.emoteTime;
          const def = getEmoteDef(wantedId);
          eng.unlock();
          eng.playEmoteTrack(wantedId, offset, def.loop);
        }
      }
      return;
    }

    const localSelf =
      this.mode === 'online'
        ? candidates.find((c) => c.slot === this.mySlot) ?? null
        : null;
    const onlineNearbyLeader =
      this.mode === 'online' &&
      localSelf &&
      localSelf.activeEmote &&
      isMusicEmote(localSelf.activeEmote)
        ? findNearbyEmoteLeader(localSelf, candidates)
        : null;
    const leader =
      this.mode === 'online'
        ? onlineNearbyLeader ??
          (localSelf && localSelf.activeEmote && isMusicEmote(localSelf.activeEmote)
            ? localSelf
            : null)
        : pickAudioEmoteLeader(candidates);
    if (!leader || !leader.activeEmote) {
      this.audio.stopEmoteTrack();
      return;
    }
    if (!this.audio.isEmoteTrackPlaying(leader.activeEmote)) {
      const def = getEmoteDef(leader.activeEmote);
      this.audio.unlock();
      this.audio.playEmoteTrack(leader.activeEmote, leader.emoteTime, def.loop);
    }
  }

  public setSensitivity(val: number): void {
    const clamped = Math.max(0.3, Math.min(2.5, val));
    this.applySettings({ padSensitivity: clamped, mouseSensitivity: clamped });
  }

  public swapGamepadSlots(): void {
    this.unlockAudio();
    this.input.swapSlots();
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.unlockAudio();
    this.applySettings({ muted: !this.settings.muted });
  }

  private shouldLockPointerForP1(): boolean {
    return this.input.getDeviceStatuses()[0].kind === 'keyboard';
  }

  public startGame(mode?: GameMode): void {
    if (mode === 'online' || (!mode && this.mode === 'online')) {
      this.startOnlineGame();
      return;
    }
    this.audio.unlock();
    this.audio.playGameStart();
    this.audio.setAmbienceActive(true, false);
    if (mode) this.mode = mode;
    if (this.hasSeparateP2Audio()) {
      this.audioP2.unlock();
      this.audioP2.playGameStart();
      this.audioP2.setAmbienceActive(true, false);
    } else {
      this.audioP2.stopLoops();
    }
    if (this.mapId === 'danger_forest') {
      this.world.setSchoolVisible(false);
      this.ensureDangerForestLoaded();
      if (this.forestWorld) this.forestWorld.group.visible = true;
    } else {
      if (this.forestWorld) this.forestWorld.group.visible = false;
      this.world.setSchoolVisible(true);
    }
    this.resetWorldState();
    this.phase = 'playing';
    this.input.clearTransient();
    if (this.shouldLockPointerForP1()) {
      this.input.requestPointerLock();
    }
    if (this.mapId === 'danger_forest') {
      this.showToast(
        this.forestWorld
          ? 'Опасный лес (тест карты) — учителей пока нет.'
          : 'Загрузка карты Danger Forest…',
        3.6,
      );
    } else {
      this.showToast('Найдите и решите 5 экзаменов F! Ошибка разозлит учителя предмета.', 4.6);
    }
    this.emitHud(true);
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.audio.setAmbienceActive(true, false);
    this.audio.setEmoteTrackPaused(false);
    if (this.hasSeparateP2Audio()) {
      this.audioP2.unlock();
      this.audioP2.setAmbienceActive(true, false);
      this.audioP2.setEmoteTrackPaused(false);
    }
    this.phase = 'playing';
    this.input.clearTransient();
    if (this.shouldLockPointerForP1()) {
      this.input.requestPointerLock();
    }
    this.emitHud(true);
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    for (const p of this.players) {
      p.emoteWheelOpen = false;
      p.emoteWheelHoverIndex = null;
    }
    this.audio.setAmbienceActive(true, true);
    this.audio.setEmoteTrackPaused(true);
    this.audio.setCarriedScreamLevel(0);
    if (this.hasSeparateP2Audio()) {
      this.audioP2.setAmbienceActive(true, true);
      this.audioP2.setEmoteTrackPaused(true);
      this.audioP2.setCarriedScreamLevel(0);
    }
    if (this.mode !== 'online') {
      this.audio.updateTension(0, false);
      if (this.hasSeparateP2Audio()) {
        this.audioP2.updateTension(0, false);
      }
    }
    this.input.exitPointerLock();
    this.emitHud(true);
  }

  public returnToMenu(leaveOnline = true): void {
    if (leaveOnline && this.onlineLobby) {
      this.mpClient.leaveRoom();
      this.onlineLobby = null;
    }
    this.phase = 'menu';
    this.bloomieBlackoutWing = null;
    this.bloomieBlackoutTimer = 0;
    this.schoolEvent = createInitialSchoolEventState();
    this.clearSmokeClouds();
    this.claireIsDemon = false;
    this.claireTransformingTimer = 0;
    this.claireWarpTriggered = false;
    this.claireTargetSlot = null;
    this.world.claireRoot.visible = false;
    this.world.claireEyesLight.intensity = 0;
    for (const p of this.players) {
      p.inClaireRoom = 'none';
      p.claireTransitionAlpha = 0;
      p.claireTransitionPhase = 'none';
      p.claireTransitionKind = null;
      p.claireTransitionTarget = 'none';
      p.claireEnterSeqTimer = 0;
      p.inBlackout = false;
      p.blackoutFactor = 0;
      p.inSmoke = false;
      p.breakerHoldTimer = 0;
      p.tabletOpen = false;
      p.examQuiz = null;
      this.clearPlayerEmote(p, true);
    }
    this.audio.stopLoops();
    this.audioP2.stopLoops();
    this.audio.setMenuMusicActive(true);
    this.input.exitPointerLock();
    this.notifyOnlineListeners();
    this.emitHud(true);
  }

  public requestLock(): void {
    if (this.phase === 'playing' && this.shouldLockPointerForP1()) {
      this.audio.unlock();
      this.input.requestPointerLock();
    }
  }

  private clearProjectilesAndRings(): void {
    for (const p of this.projectiles) {
      this.world.scene.remove(p.mesh);
    }
    this.projectiles = [];
    for (const pr of this.onlineActiveProjectiles.values()) {
      this.world.scene.remove(pr.mesh);
    }
    this.onlineActiveProjectiles.clear();
    for (const r of this.noiseRings) {
      this.world.scene.remove(r.mesh);
      r.mat.dispose();
    }
    this.noiseRings = [];
  }

  private resetWorldState(): void {
    this.clearProjectilesAndRings();
    this.examsCollected = 0;
    this.batteriesCollected = 0;
    this.rescuesCount = 0;
    this.timesSpotted = 0;
    this.smokeUsed = 0;
    this.breakersReset = 0;
    this.schoolEvent = createInitialSchoolEventState();
    this.clearSmokeClouds();
    this.gateUnlocked = false;
    this.cctvPings = [];
    this.bloomieBlackoutWing = null;
    this.bloomieBlackoutTimer = 0;
    this.doorLocks.clear();
    this.bloomieNearDoors.clear();
    this.detentionLocked = { circle: false, bloomie: false, thavel: false };
    for (const seal of Object.values(this.world.detentionSeals)) {
      seal.group.visible = false;
    }
    const showSwitches =
      this.mode === '2p' ||
      (this.mode === 'online' && this.players.filter((pl) => pl.connected).length >= 2);
    this.gateSwitches.forEach((sw, idx) => {
      sw.active = false;
      sw.progress = 0;
      sw.latchRemaining = 0;
      sw.heldThisFrame = false;
      sw.leverAngle = -0.65;
      const swRef = this.world.gateSwitches[idx];
      if (swRef) {
        swRef.group.visible = showSwitches;
        swRef.leverPivot.rotation.x = -0.65;
      }
    });
    this.elapsedSeconds = 0;
    this.jumpscareTimer = 0;
    this.jumpscareKillerId = 'circle';
    this.jumpscareKillerName = 'Miss Circle';
    this.toastMessage = null;
    this.toastTimer = 0;
    this.examCooldowns.clear();
    this.testsTakenInRun = 0;
    this.lastQuizKindBySubject = {};
    this.activeQuizSolutions.clear();
    this.pausedByQuiz = null;

    const isSpotClear = (x: number, z: number): boolean =>
      this.world.navGrid ? this.world.navGrid.isClear(x, z, 0.36) : true;

    const chosenExams = pickRandomExamSpawns(this.world.exams.length, isSpotClear);
    this.world.exams.forEach((ex, i) => {
      const spot = chosenExams[i];
      if (spot) {
        ex.x = spot.x;
        ex.z = spot.z;
        ex.roomLabel = spot.roomLabel;
        ex.subject = spot.subject;
        ex.baseY = spot.deskY + 0.25;
        ex.mesh.position.set(spot.x, spot.deskY + 0.14, spot.z);
        const meta = EXAM_SUBJECT_META[spot.subject];
        ex.sheetMat.map =
          spot.subject === 'math'
            ? this.world.textures.examSheetMath
            : spot.subject === 'science'
              ? this.world.textures.examSheetScience
              : this.world.textures.examSheetLit;
        ex.sheetMat.emissive.setHex(meta.threeHex);
        ex.sheetMat.needsUpdate = true;
        ex.ringMat.color.setHex(meta.threeHex);
        ex.outlineMat.color.setHex(meta.threeHex);
      }
      ex.collected = false;
      ex.mesh.visible = true;
    });

    const examPts = this.world.exams.map((ex) => ({ x: ex.x, z: ex.z }));
    const chosenBatteries = pickRandomBatterySpawns(
      this.world.batteries.length,
      isSpotClear,
      examPts,
    );
    this.world.batteries.forEach((b, i) => {
      const spot = chosenBatteries[i];
      if (spot) {
        b.baseY = spot.y;
        b.mesh.position.set(spot.x, spot.y, spot.z);
      }
      b.collected = false;
      b.mesh.visible = true;
    });

    const avoidForPaper = [
      ...examPts,
      ...this.world.batteries.map((b) => ({ x: b.mesh.position.x, z: b.mesh.position.z })),
    ];
    const chosenPapers = pickRandomPaperSpawns(
      this.world.paperPickups.length,
      isSpotClear,
      avoidForPaper,
    );
    this.world.paperPickups.forEach((pp, i) => {
      const spot = chosenPapers[i];
      if (spot) {
        pp.baseY = spot.y;
        pp.mesh.position.set(spot.x, spot.y, spot.z);
      }
      pp.collected = false;
      pp.mesh.visible = true;
    });

    const chosenOreos = pickRandomOreoSpawns(isSpotClear);
    this.world.oreoPickups.forEach((op, i) => {
      const spot = chosenOreos[i];
      if (spot) {
        op.x = spot.x;
        op.z = spot.z;
        op.roomLabel = spot.roomLabel;
        op.baseY = spot.y;
        op.mesh.position.set(spot.x, spot.y, spot.z);
      }
      op.collected = false;
      op.mesh.visible = true;
    });

    const chosenSmokes = pickRandomSmokeSpawns(this.smokePickups.length, isSpotClear);
    this.smokePickups.forEach((sp, i) => {
      const spot = chosenSmokes[i];
      if (spot) {
        sp.x = spot.x;
        sp.z = spot.z;
        sp.y = spot.y;
        sp.baseY = spot.y;
        sp.roomLabel = spot.roomLabel;
        sp.mesh.position.set(spot.x, spot.y, spot.z);
      }
      sp.collected = false;
      sp.mesh.visible = true;
    });

    const chosenKeys = pickRandomKeySpawns(this.world.keyPickups.length, isSpotClear);
    this.world.keyPickups.forEach((kp, i) => {
      const spot = chosenKeys[i];
      if (spot) {
        kp.x = spot.x;
        kp.z = spot.z;
        kp.roomLabel = spot.roomLabel;
        kp.baseY = spot.y;
        kp.mesh.position.set(spot.x, spot.y, spot.z);
      }
      kp.collected = false;
      kp.mesh.visible = true;
    });
    for (const l of this.world.lockers.values()) {
      l.openAmount = 0;
      l.doorPivot.rotation.y = 0;
    }
    for (const d of this.world.animatedDoors) {
      d.angle = 0;
      d.targetAngle = 0;
      d.wasOpen = false;
      d.pivot.rotation.y = 0;
    }
    for (const lock of this.world.schoolLockers) {
      lock.doorAngle = 0;
      lock.targetDoorAngle = 0;
      lock.keepOpenTimer = 0;
      lock.wasDoorOpen = false;
      lock.doorPivot.rotation.y = 0;
    }
    this.doorSoundCooldown = 0;

    this.world.gateDoorMat.map = this.world.textures.gateDoorLocked;
    this.world.gateDoorMat.needsUpdate = true;
    this.world.gateDoorMat.emissive.setHex(0x000000);
    this.world.gateBeaconLight.color.setHex(0xdc2626);
    this.world.gateBeaconLight.intensity = 3.8;
    this.world.gateGroup.children[0].position.y = 1.8;

    this.players.forEach((p, idx) => {
      const sp = PLAYER_SPAWNS[idx] ?? P1_SPAWN;
      const charId: CharacterId =
        this.mode === 'online'
          ? p.characterId
          : idx < 2
            ? this.selectedCharacters[idx]
            : 'abbie';
      const mods = getCharacterModifiers(charId);
      if (this.mode !== 'online') {
        p.connected = idx === 0 || (this.mode === '2p' && idx === 1);
        p.name = `P${idx + 1}`;
      }
      p.characterId = charId;
      p.x = sp.x;
      p.y = 0;
      p.z = sp.z;
      p.remoteTargetX = sp.x;
      p.remoteTargetY = 0;
      p.remoteTargetZ = sp.z;
      p.remoteTargetYaw = sp.yaw;
      p.vx = 0;
      p.vz = 0;
      p.yaw = sp.yaw;
      p.pitch = 0;
      p.eyeY = 1.66;
      p.onStairs = false;
      p.moveSpeed = 0;
      p.sprinting = false;
      p.interactAnim = 0;
      p.throwAnim = 0;
      p.stamina = 100;
      p.staminaExhausted = false;
      p.staminaRegenDelay = 0;
      p.battery = 100;
      p.flashlightOn = true;
      p.paperBalls = mods.paperBallsStart;
      p.oreoPacks = 0;
      p.inBlackout = false;
      p.blackoutFactor = 0;
      p.posture = 'normal';
      p.hidingId = null;
      p.hideTransitionTimer = 0;
      p.lockerSeqPhase = 'none';
      p.lockerSeqTimer = 0;
      p.lockerDoorOpen = false;
      p.lockerEnterStart = { x: sp.x, z: sp.z, yaw: sp.yaw };
      p.lockerInScaleBlend = 0;
      p.lockerSlatsAlpha = 0;
      p.savedPos = { x: sp.x, z: sp.z, yaw: sp.yaw };
      p.tabletOpen = false;
      p.tabletMode = 'map';
      p.cctvIndex = 0;
      p.cctvEnemyDetected = false;
      p.cctvDetectedNames = [];
      p.cctvDetectedEnemyIds = [];
      p.cctvThavelGlitch = 0;
      p.thavelGlitchAudioCooldown = 0;
      p.downedTimer = 0;
      p.rescueProgress = 0;
      p.detentionCount = 0;
      p.detentionRoomId = null;
      p.carriedByEnemyId = null;
      p.keys = 0;
      p.doorLockpickActive = false;
      p.downedSkillCheck = null;
      p.stepTimer = 0;
      p.bobPhase = 0;
      p.threatLevel = 0;
      p.nearestEnemyName = 'Miss Circle';
      p.enemyVisible = false;
      p.enemyDist = 99;
      p.hurtByChase = false;
      p.prompt = null;
      p.examQuiz = null;
      p.hitFlash = 0;
      p.hearts = MAX_HEARTS;
      p.heartRegenTimer = 0;
      p.regenBoostTimer = 0;
      p.invulnTimer = 0;
      p.speedBoostTimer = 0;
      p.noiseLevel = 0;
      p.crouchToggled = false;
      p.inClaireRoom = 'none';
      p.claireStayTimer = 0;
      p.claireTransitionAlpha = 0;
      p.claireTransitionPhase = 'none';
      p.claireTransitionKind = null;
      p.claireTransitionTarget = 'none';
      p.claireFlashlightPrev = true;
      p.claireSavedSchoolPos = {
        x: SCHOOL_CLAIRE_EXIT_RETURN_POS.x,
        z: SCHOOL_CLAIRE_EXIT_RETURN_POS.z,
        yaw: SCHOOL_CLAIRE_EXIT_RETURN_POS.yaw,
      };
      p.claireEnterSeqTimer = 0;
      p.claireEnterDoorOpened = false;
      p.claireEnterStepAccum = 0;
      p.claireDoorCooldown = 0;
      this.clearPlayerEmote(p, true);
      p.flashlight.visible = true;
      p.flashlight.distance = BASE_FLASHLIGHT_DISTANCE * mods.flashlightRangeMult;
      const isLitSlot =
        this.mode === 'online'
          ? p.connected
          : idx === 0 || (this.mode === '2p' && idx === 1);
      p.flashlight.intensity = isLitSlot ? BASE_FLASHLIGHT_INTENSITY * mods.flashlightIntensityMult : 0;
      this.world.playerCutouts[idx].visible = false;
      this.world.playerTapeOverlays[idx].visible = false;
      this.world.playerNameSprites[idx].visible = false;
    });

    this.claireAI.reset(false);
    this.claireIsDemon = false;
    this.claireTransformingTimer = 0;
    this.claireWarpTriggered = false;
    this.claireTargetSlot = null;
    this.claireSpeed = 0;
    this.claireStepTimer = 0;
    this.clairePrevYaw = this.claireYaw;
    this.claireAttackAnim = 0;
    this.claireAttackCooldown = 0;
    this.clairePauseTimer = 0;
    this.world.claireRoot.visible = false;

    const isForest = this.mapId === 'danger_forest';
    if (isForest) {
      this.world.setSchoolVisible(false);
      if (this.forestWorld) this.forestWorld.group.visible = true;
      this.players.forEach((p, idx) => {
        const sp = DANGER_FOREST_SPAWNS[idx] ?? DANGER_FOREST_SPAWNS[0];
        const charId: CharacterId = idx < 2 ? this.selectedCharacters[idx] : 'abbie';
        const groundY = this.forestWorld ? this.forestWorld.sampleFloorHeight(sp.x, sp.z) : 0;
        p.connected = idx === 0 || (this.mode === '2p' && idx === 1);
        p.name = `P${idx + 1}`;
        p.characterId = charId;
        p.x = sp.x;
        p.y = groundY;
        p.z = sp.z;
        p.remoteTargetX = sp.x;
        p.remoteTargetY = groundY;
        p.remoteTargetZ = sp.z;
        p.remoteTargetYaw = sp.yaw;
        p.vx = 0;
        p.vz = 0;
        p.yaw = sp.yaw;
        p.pitch = 0;
        p.eyeY = groundY + 1.66;
        p.onStairs = false;
        p.moveSpeed = 0;
        p.sprinting = false;
        p.interactAnim = 0;
        p.throwAnim = 0;
        p.stamina = 100;
        p.staminaExhausted = false;
        p.staminaRegenDelay = 0;
        p.battery = 100;
        p.flashlightOn = false;
        p.paperBalls = 0;
        p.oreoPacks = 0;
        p.inBlackout = false;
        p.blackoutFactor = 0;
        p.posture = 'normal';
        p.hidingId = null;
        p.hideTransitionTimer = 0;
        p.lockerSeqPhase = 'none';
        p.lockerSeqTimer = 0;
        p.lockerDoorOpen = false;
        p.lockerInScaleBlend = 0;
        p.lockerSlatsAlpha = 0;
        p.tabletOpen = false;
        p.examQuiz = null;
        p.downedTimer = 0;
        p.rescueProgress = 0;
        p.detentionCount = 0;
        p.detentionRoomId = null;
        p.carriedByEnemyId = null;
        p.keys = 0;
        p.doorLockpickActive = false;
        p.downedSkillCheck = null;
        p.hearts = MAX_HEARTS;
        p.heartRegenTimer = 0;
        p.regenBoostTimer = 0;
        p.invulnTimer = 0;
        p.speedBoostTimer = 0;
        p.hitFlash = 0;
        p.threatLevel = 0;
        p.hurtByChase = false;
        p.enemyDist = 999;
        p.enemyVisible = false;
        p.prompt = null;
        p.inClaireRoom = 'none';
        p.claireEnterSeqTimer = 0;
        p.claireTransitionPhase = 'none';
        this.clearPlayerEmote(p, true);
        p.flashlight.visible = true;
        p.flashlight.intensity = 0;
        this.world.playerCutouts[idx].visible = false;
        this.world.playerTapeOverlays[idx].visible = false;
        this.world.playerNameSprites[idx].visible = false;
      });
      this.enemies = this.createInitialEnemies();
      for (const en of this.enemies) {
        en.active = false;
        this.world.enemyRigs[en.id].root.visible = false;
      }
      this.loafs = this.createInitialLoafs();
      for (const lf of this.loafs) {
        this.world.loafRoots[lf.id].visible = false;
      }
      return;
    }

    this.enemies = this.createInitialEnemies();
    for (const en of this.enemies) {
      this.syncEnemyVisual(en, 0);
    }
    this.loafs = this.createInitialLoafs();
    for (const lf of this.loafs) {
      this.syncLoafVisual(lf, 0, false);
    }
  }

  private showToast(msg: string, duration = 3.2): void {
    this.toastMessage = msg;
    this.toastTimer = duration;
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    // Respect user FPS cap on hardware WebGL (saves GPU/CPU heat & locks steady pacing)
    if (!this.isSoftwareGl && this.settings.fpsLimit > 0) {
      const minFrameMs = 1000 / this.settings.fpsLimit;
      if (now - this.lastRenderedMs < minFrameMs - 2) {
        this.frameId = requestAnimationFrame(this.tick);
        return;
      }
    }
    this.lastRenderedMs = now;

    // Sample smooth live FPS counter every 500ms
    this.fpsFrames++;
    const fpsElapsed = now - this.fpsLastSampleMs;
    if (fpsElapsed >= 500) {
      this.measuredFps = Math.max(1, Math.round((this.fpsFrames * 1000) / fpsElapsed));
      this.fpsFrames = 0;
      this.fpsLastSampleMs = now;
    }

    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.totalTime += dt;

    const isOfflinePaused = this.phase === 'paused' && this.mode !== 'online';
    if (!isOfflinePaused) {
      this.updateAmbientWorld(dt);
      const anyCctvOpen =
        this.phase === 'playing' &&
        ((this.players[0].tabletOpen && this.players[0].tabletMode === 'cctv') ||
          (this.mode === '2p' &&
            this.players[1].tabletOpen &&
            this.players[1].tabletMode === 'cctv') ||
          (this.mode === 'online' &&
            this.players[this.mySlot]?.tabletOpen &&
            this.players[this.mySlot]?.tabletMode === 'cctv'));
      if (anyCctvOpen) {
        this.updateCctvCameras();
      }
    }

    if (this.phase === 'menu') {
      this.updateMenuCamera();
      this.input.refreshGamepads();
    } else if (this.phase === 'playing') {
      this.updatePlaying(dt);
    } else if (this.phase === 'paused') {
      if (this.mode === 'online') {
        this.updatePlayingOnline(dt, true);
      }
      const [p1In, p2In] = this.input.poll(this.mode);
      if (p1In.pauseJustPressed || (this.mode === '2p' && p2In.pauseJustPressed)) {
        this.resumeGame();
      }
    } else if (this.phase === 'jumpscare') {
      this.jumpscareTimer += dt;
      const jsDuration = this.jumpscareKillerId === 'claire' ? 2.15 : 1.5;
      const progress = Math.min(1, this.jumpscareTimer / jsDuration);
      if (this.jumpscareKillerId === 'claire') {
        this.updateClaireJumpscareStage(progress);
      } else {
        const killer = this.enemies.find((en) => en.id === this.jumpscareKillerId);
        if (killer) {
          this.updateJumpscareStage(killer, progress, dt);
        }
      }
      if (this.jumpscareTimer >= jsDuration && this.mode !== 'online') {
        this.phase = 'gameover';
        this.audio.stopLoops();
        this.audioP2.stopLoops();
        this.input.exitPointerLock();
        this.emitHud(true);
      }
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMessage = null;
    }

    if (isOfflinePaused) {
      if (this.pauseRenderDirty || now - this.lastPausedRenderMs >= 250) {
        this.renderFrame();
        this.pauseRenderDirty = false;
        this.lastPausedRenderMs = now;
      }
    } else {
      this.renderFrame();
      this.pauseRenderDirty = true;
    }

    // Throttle expensive HUD signature string-building & React updates for stable 60 FPS
    if (now - this.lastHudCheckMs >= 65 || this.phase === 'jumpscare') {
      this.lastHudCheckMs = now;
      const statuses = this.input.getDeviceStatuses();
      this.cachedDeviceKinds[0] = statuses[0].kind;
      this.cachedDeviceKinds[1] = statuses[1].kind;

      const localP = this.mode === 'online' ? this.players[this.mySlot] : this.players[0];
      const p0 = localP;
      const p1 = this.players[1];
      let pingSig = '';
      for (let i = 0; i < this.cctvPings.length; i++) {
        const pg = this.cctvPings[i];
        pingSig += `${pg.id}:${pg.bySlot}:${Math.ceil(pg.timeLeft)},`;
      }
      let swSig = '';
      for (let i = 0; i < this.gateSwitches.length; i++) {
        const sw = this.gateSwitches[i];
        swSig += `${sw.active ? 1 : 0}:${Math.round(sw.progress * 10)}:${Math.ceil(sw.latchRemaining)},`;
      }
      let angerSig = '';
      for (let i = 0; i < this.enemies.length; i++) {
        angerSig += this.enemies[i].angerLevel;
      }
      const claireSig = `${p0.inClaireRoom}:${Math.round(p0.claireTransitionAlpha * 20)}:${Math.ceil(p0.claireStayTimer)}|${p1.inClaireRoom}:${Math.round(p1.claireTransitionAlpha * 20)}:${Math.ceil(p1.claireStayTimer)}|${this.claireIsDemon ? 1 : 0}|${this.claireAI.speech ?? ''}`;
      const hitBucket = Math.round(Math.max(p0.hitFlash, p1.hitFlash) * 10);
      const hpSig = `${p0.hearts}:${Math.ceil(p0.heartRegenTimer)}:${p0.regenBoostTimer > 0 ? Math.ceil(p0.regenBoostTimer) : 0}|${p1.hearts}:${Math.ceil(p1.heartRegenTimer)}:${p1.regenBoostTimer > 0 ? Math.ceil(p1.regenBoostTimer) : 0}`;
      let anyDowned =
        p0.posture === 'downed' ||
        p0.doorLockpickActive ||
        p0.posture === 'carried' ||
        (this.mode === '2p' &&
          (p1.posture === 'downed' || p1.doorLockpickActive || p1.posture === 'carried'));
      let teamSig = '';
      if (this.mode === 'online') {
        for (let i = 0; i < this.players.length; i++) {
          const pl = this.players[i];
          if (!pl.connected) continue;
          if (pl.posture === 'downed' || pl.doorLockpickActive || pl.posture === 'carried') {
            anyDowned = true;
          }
          if (pl.slot !== this.mySlot) {
            teamSig += `${pl.slot}:${pl.hearts}:${pl.posture}:${pl.detentionCount}:${pl.detentionRoomId ?? ''}:${Math.ceil(pl.downedTimer)}:${Math.round(pl.rescueProgress * 10)},`;
          }
        }
      }
      const detSig = `${this.detentionLocked.circle ? 1 : 0}${this.detentionLocked.bloomie ? 1 : 0}${this.detentionLocked.thavel ? 1 : 0}|${p0.detentionCount}:${p0.detentionRoomId ?? ''}:${p0.keys}:${p0.doorLockpickActive ? 1 : 0}|${p1.detentionCount}:${p1.detentionRoomId ?? ''}:${p1.keys}:${p1.doorLockpickActive ? 1 : 0}`;
      const scSig = `${p0.downedSkillCheck?.phase ?? ''}:${p0.downedSkillCheck?.lastResult ?? ''}:${Math.round((p0.downedSkillCheck?.progress ?? 0) * 100)}|${p1.downedSkillCheck?.phase ?? ''}:${p1.downedSkillCheck?.lastResult ?? ''}:${Math.round((p1.downedSkillCheck?.progress ?? 0) * 100)}`;
      const exhSig = `${p0.staminaExhausted ? 1 : 0}:${p1.staminaExhausted ? 1 : 0}`;
      const lockerSig = `${Math.round(p0.lockerSlatsAlpha * 20)}:${p0.lockerSeqPhase}|${Math.round(p1.lockerSlatsAlpha * 20)}:${p1.lockerSeqPhase}`;
      const quizPauseSig = this.pausedByQuiz ? `${this.pausedByQuiz.slot}:${this.pausedByQuiz.subject}` : '';
      const fpsBucket = this.settings.showFps ? this.measuredFps : -1;
      const evtSig = `${this.schoolEvent.kind}:${this.schoolEvent.wing ?? ''}:${Math.ceil(this.schoolEvent.timeLeft)}:${this.smokeClouds.length}`;
      const sig = `${this.phase}|${this.mode}|${this.mySlot}|${fpsBucket}|${quizPauseSig}|${teamSig}|${detSig}|${lockerSig}|${evtSig}|${this.examsCollected}|${this.gateUnlocked ? 1 : 0}|${angerSig}|${swSig}|${pingSig}|${claireSig}|${hitBucket}|${hpSig}|${scSig}|${exhSig}|${p0.prompt?.text ?? ''}|${p0.examQuiz?.examId ?? ''}:${p0.examQuiz?.miniGameKind ?? ''}:${p0.examQuiz?.failedReason ?? ''}:${Math.ceil((p0.examQuiz?.timeLeft ?? 0) * 10)}|${p0.flashlightOn}|${p0.tabletOpen}|${p0.posture}|${p0.oreoPacks}|${p0.smokeBombs}|${p0.inSmoke ? 1 : 0}|${p0.inBlackout ? 1 : 0}|${Math.round(p0.cctvThavelGlitch * 4)}|${p0.cctvEnemyDetected ? 1 : 0}|${p1.prompt?.text ?? ''}|${p1.examQuiz?.examId ?? ''}:${p1.examQuiz?.miniGameKind ?? ''}:${p1.examQuiz?.failedReason ?? ''}:${Math.ceil((p1.examQuiz?.timeLeft ?? 0) * 10)}|${p1.flashlightOn}|${p1.tabletOpen}|${p1.posture}|${p1.oreoPacks}|${p1.smokeBombs}|${p1.inSmoke ? 1 : 0}|${p1.inBlackout ? 1 : 0}|${Math.round(p1.cctvThavelGlitch * 4)}|${p1.cctvEnemyDetected ? 1 : 0}|${this.toastMessage ?? ''}`;
      if (sig !== this.lastHudSig) {
        this.lastHudSig = sig;
        this.emitHud(true);
      } else if (this.phase === 'jumpscare' && now - this.lastHudEmit >= 33) {
        this.emitHud(true);
      } else if (this.phase === 'playing' && anyDowned && now - this.lastHudEmit >= 33) {
        this.emitHud(true);
      } else if (this.phase === 'playing' && now - this.lastHudEmit >= 100) {
        this.emitHud(false);
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private isSlotActiveInMatch(idx: number): boolean {
    if (this.mode === 'online') {
      return Boolean(this.players[idx]?.connected);
    }
    return idx === 0 || (this.mode === '2p' && idx === 1);
  }

  private updateAmbientWorld(dt: number): void {

    for (const ex of this.world.exams) {
      if (ex.collected) continue;
      ex.mesh.position.y = ex.baseY + Math.sin(this.totalTime * 2.4) * 0.08;
      ex.mesh.rotation.y += dt * 0.65;
    }
    for (const b of this.world.batteries) {
      if (b.collected) continue;
      b.mesh.position.y = b.baseY + Math.sin(this.totalTime * 3.1 + 1.0) * 0.05;
      b.mesh.rotation.y += dt * 1.1;
    }
    for (const pp of this.world.paperPickups) {
      if (pp.collected) continue;
      pp.mesh.position.y = pp.baseY + Math.sin(this.totalTime * 2.8 + 0.5) * 0.04;
      pp.mesh.rotation.y += dt * 0.9;
    }
    for (const op of this.world.oreoPickups) {
      if (op.collected) continue;
      op.mesh.position.y = op.baseY + Math.sin(this.totalTime * 2.6 + 1.8) * 0.06;
      op.mesh.rotation.y += dt * 1.15;
    }
    for (const kp of this.world.keyPickups) {
      if (kp.collected) continue;
      kp.mesh.position.y = kp.baseY + Math.sin(this.totalTime * 3.0 + 0.7) * 0.06;
      kp.mesh.rotation.y += dt * 1.4;
    }
    this.updateSchoolEventVisuals(dt);
    const sealPulse = 0.55 + 0.45 * Math.sin(this.totalTime * 4.5);
    for (const room of DETENTION_ROOM_LIST) {
      const seal = this.world.detentionSeals[room.teacherId];
      if (!seal) continue;
      const locked = this.detentionLocked[room.teacherId];
      seal.group.visible = locked;
      if (locked) {
        seal.padlockMat.emissiveIntensity = 0.65 + sealPulse * 0.9;
        seal.bandMat.opacity = 0.72 + sealPulse * 0.28;
      }
    }

    for (const [id, l] of this.world.lockers.entries()) {
      let occupant: PlayerRuntime | null = null;
      for (let idx = 0; idx < this.players.length; idx++) {
        if (!this.isSlotActiveInMatch(idx)) continue;
        const p = this.players[idx];
        if (p.posture === 'hiding_locker' && p.hidingId === id) {
          occupant = p;
          break;
        }
      }
      const target = occupant ? 0.06 : 0;
      const speedMult = occupant ? getCharacterModifiers(occupant.characterId).hideSpeedMult : 1.0;
      l.openAmount = THREE.MathUtils.damp(l.openAmount, target, 9 * speedMult, dt);
      l.doorPivot.rotation.y = -l.openAmount * 1.25;
    }

    // Animate co-op exit gate side lock switches (2P or Online with 2+ players)
    let connectedCount = 0;
    for (let i = 0; i < this.players.length; i++) {
      if (this.players[i].connected) connectedCount++;
    }
    const showSwitches = this.mode === '2p' || (this.mode === 'online' && connectedCount >= 2);
    const readyToUnlock = this.examsCollected >= EXAMS.length;
    const pulse = 0.5 + 0.5 * Math.sin(this.totalTime * 6.0);
    for (let i = 0; i < this.gateSwitches.length; i++) {
      const sw = this.gateSwitches[i];
      const swRef = this.world.gateSwitches[i];
      if (!swRef) continue;
      swRef.group.visible = showSwitches;
      if (!showSwitches) continue;

      const isLitActive = this.gateUnlocked || sw.active;
      const targetAngle = isLitActive ? 0.72 : -0.65 + sw.progress * 0.55;
      sw.leverAngle = THREE.MathUtils.damp(sw.leverAngle, targetAngle, 12, dt);
      swRef.leverPivot.rotation.x = sw.leverAngle;

      const colorHex = isLitActive
        ? 0x0ea5e9
        : readyToUnlock
          ? 0xfacc15
          : 0xdc2626;
      swRef.beaconMat.color.setHex(colorHex);
      swRef.beaconMat.emissive.setHex(colorHex);
      swRef.beaconMat.emissiveIntensity = isLitActive
        ? 1.65
        : readyToUnlock
          ? 0.8 + pulse * 0.7
          : 0.4;
      swRef.ringMat.color.setHex(colorHex);
      swRef.ringMat.opacity = isLitActive
        ? 0.88
        : readyToUnlock
          ? 0.42 + pulse * 0.36
          : 0.22;
    }
  }

  private updateCctvCameras(): void {
    CCTV_CAMERAS.forEach((def, idx) => {
      const cam = this.cctvCameras[idx];
      const pan = Math.sin(this.totalTime * def.panSpeed + idx * 1.2) * def.panAmplitude;
      cam.rotation.set(def.pitch, def.baseYaw + pan, 0);
    });
  }

  private updateMenuCamera(): void {
    const cam = this.players[0].camera;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    if (this.mapId === 'danger_forest') {
      this.syncCameraProjection(cam, w / h, this.settings.fov, Math.max(260, this.settings.drawDistance));
      const ang = Math.sin(this.totalTime * 0.14) * 0.42;
      const dist = 16.5;
      cam.position.set(Math.sin(ang) * dist + 1.5, 4.4 + Math.sin(this.totalTime * 0.25) * 0.35, 5.0 + Math.cos(ang) * dist);
      cam.lookAt(0, 3.2, -3.5);
      for (let i = 0; i < MAX_PLAYERS; i++) {
        this.players[i].flashlight.visible = true;
        this.players[i].flashlight.intensity = 0;
      }
      this.forestWorld?.update(this.totalTime);
      return;
    }
    this.syncCameraProjection(cam, w / h, this.settings.fov, this.settings.drawDistance);

    // Iconic South Main Hallway view looking West directly at neutral 3D Miss Grace
    const sway = Math.sin(this.totalTime * 0.28) * 0.7;
    cam.position.set(-2.0, 2.05, -1.0 + sway);
    cam.lookAt(-12.5, 1.85, -1.0);
    this.players[0].flashlight.position.copy(cam.position);
    this.players[0].flashlightTarget.position.set(-12.5, 1.7, -1.0);
    this.players[0].flashlight.visible = true;
    this.players[0].flashlight.intensity = 14;
    for (let i = 1; i < MAX_PLAYERS; i++) {
      this.players[i].flashlight.visible = true;
      this.players[i].flashlight.intensity = 0;
    }

    const circle = this.enemies[0];
    if (circle) {
      circle.x = -22;
      circle.z = -31;
      this.syncEnemyVisual(circle, 0.016);
    }
    const bloomie = this.enemies[1];
    if (bloomie) {
      bloomie.x = 10;
      bloomie.z = -31;
      this.syncEnemyVisual(bloomie, 0.016);
    }
    const thavel = this.enemies[2];
    if (thavel) {
      this.syncEnemyVisual(thavel, 0);
    }
    const grace = this.enemies[3];
    if (grace) {
      grace.x = -10.5;
      grace.z = -1.0 + Math.sin(this.totalTime * 0.35) * 0.35;
      grace.yaw = Math.PI / 2 + Math.sin(this.totalTime * 0.45) * 0.2;
      grace.state = 'PATROL';
      this.syncEnemyVisual(grace, 0.016);
    }

    // Playful loaf cameo hopping softly in background hallway
    const cLoaf = this.loafs[0];
    if (cLoaf) {
      const arc = Math.abs(Math.sin(this.totalTime * 3.8));
      cLoaf.x = -7.6 + Math.sin(this.totalTime * 0.7) * 0.95;
      cLoaf.z = -1.7 + Math.cos(this.totalTime * 0.7) * 0.35;
      cLoaf.yaw = Math.cos(this.totalTime * 0.7) > 0 ? Math.PI * 0.35 : -Math.PI * 0.65;
      cLoaf.hopHeight = arc * 0.32;
      cLoaf.hopPhase = this.totalTime * 3.8;
      cLoaf.squashY = arc < 0.14 ? 0.86 : 1 + arc * 0.11;
      this.syncLoafVisual(cLoaf, 0.016, true);
    }
  }

  private updatePlaying(dt: number): void {
    if (this.mode === 'online') {
      this.updatePlayingOnline(dt, false);
      return;
    }

    const [in0, in1] = this.input.poll(this.mode);
    const inputs = [in0, in1];

    if (in0.pauseJustPressed || (this.mode === '2p' && in1.pauseJustPressed)) {
      this.pauseGame();
      return;
    }

    // Freeze the ENTIRE world (teachers, loafs, Claire, doors, clock, other player) while any student solves a test
    const activeCountCheck = this.mode === '2p' ? 2 : 1;
    let quizSolver: PlayerRuntime | null = null;
    for (let i = 0; i < activeCountCheck; i++) {
      if (this.players[i].examQuiz) {
        quizSolver = this.players[i];
        break;
      }
    }
    if (quizSolver && quizSolver.examQuiz) {
      const q = quizSolver.examQuiz;
      this.pausedByQuiz = {
        slot: quizSolver.slot,
        name: quizSolver.name,
        subject: q.subject,
        roomLabel: q.roomLabel,
      };
      if (q.failedReason) {
        q.failedFlash = Math.max(0, (q.failedFlash ?? 0) - dt);
        if (q.failedFlash <= 0) {
          this.finishCloseExamQuiz(quizSolver);
        }
      } else {
        q.timeLeft = Math.max(0, q.timeLeft - dt);
        if (q.timeLeft <= 0) {
          this.failExamQuiz(quizSolver, 'timeout');
        }
      }
      quizSolver.vx = 0;
      quizSolver.vz = 0;
      quizSolver.moveSpeed = 0;
      quizSolver.sprinting = false;
      this.audio.setCarriedScreamLevel(0);
      if (this.hasSeparateP2Audio()) {
        this.audioP2.setCarriedScreamLevel(0);
      }
      this.syncPlayerCameraAndLight(quizSolver, 0);
      return;
    }
    this.pausedByQuiz = null;

    this.elapsedSeconds += dt;

    for (const [id, cd] of this.examCooldowns.entries()) {
      const next = cd - dt;
      if (next <= 0) {
        this.examCooldowns.delete(id);
      } else {
        this.examCooldowns.set(id, next);
      }
    }

    for (let i = this.cctvPings.length - 1; i >= 0; i--) {
      this.cctvPings[i].timeLeft -= dt;
      if (this.cctvPings[i].timeLeft <= 0) {
        this.cctvPings.splice(i, 1);
      }
    }

    for (const sw of this.gateSwitches) {
      sw.heldThisFrame = false;
    }

    const activeCount = this.mode === '2p' ? 2 : 1;

    for (let i = 0; i < activeCount; i++) {
      const p = this.players[i];
      const inp = inputs[i];
      const other = activeCount === 2 ? this.players[i === 0 ? 1 : 0] : null;
      this.updatePlayer(p, inp, other, dt);
    }

    if (this.mapId === 'danger_forest') {
      this.forestWorld?.update(this.totalTime);
      for (let i = 0; i < 2; i++) {
        this.syncPlayerVisual(this.players[i], dt, i < activeCount);
      }
      this.audio.updateTension(0, false);
      this.audio.setCarriedScreamLevel(0);
      if (this.hasSeparateP2Audio()) {
        this.audioP2.updateTension(0, false);
        this.audioP2.setCarriedScreamLevel(0);
      }
      return;
    }

    if (this.mode === '2p' && !this.gateUnlocked && this.examsCollected >= EXAMS.length) {
      for (const sw of this.gateSwitches) {
        if (sw.active) {
          if (!sw.heldThisFrame) {
            sw.latchRemaining = Math.max(0, sw.latchRemaining - dt);
            if (sw.latchRemaining <= 0) {
              sw.active = false;
              sw.progress = 0;
              this.showToast(`${sw.label} сбросился! Активируйте оба рычага!`, 2.2);
            }
          }
        } else if (!sw.heldThisFrame) {
          sw.progress = Math.max(0, sw.progress - dt * 0.9);
        }
      }
      if (this.gateSwitches.every((sw) => sw.active)) {
        this.unlockMainGate();
      }
    }

    for (let i = 0; i < 2; i++) {
      this.syncPlayerVisual(this.players[i], dt, i < activeCount);
    }

    this.stepLocalSchoolEvents(dt);
    this.updateProjectilesAndRings(dt);
    this.updateClaireRoomAndAI(dt, activeCount, inputs);
    this.updateEnemiesAI(dt, activeCount);
    this.updateLoafs(dt, activeCount);
    this.updateDoors(dt, activeCount);
    this.updateLockerDoors(dt);
    this.updateCctvDetections(activeCount);

    // Tension & carried scream audio from active players
    if (this.hasSeparateP2Audio()) {
      const p0 = this.players[0];
      const p1 = this.players[1];
      this.audio.updateTension(p0.threatLevel, p0.hurtByChase);
      this.audio.setCarriedScreamLevel(p0.posture === 'carried' ? 1 : 0);
      this.audioP2.updateTension(p1.threatLevel, p1.hurtByChase);
      this.audioP2.setCarriedScreamLevel(p1.posture === 'carried' ? 1 : 0);
    } else {
      let maxThreat = 0;
      let anyChase = false;
      let carriedLevel = 0;
      for (let i = 0; i < activeCount; i++) {
        if (this.players[i].threatLevel > maxThreat) maxThreat = this.players[i].threatLevel;
        if (this.players[i].hurtByChase) anyChase = true;
        if (this.players[i].posture === 'carried') carriedLevel = 1;
      }
      this.audio.updateTension(maxThreat, anyChase);
      this.audio.setCarriedScreamLevel(carriedLevel);
    }

    if (this.gateUnlocked) {
      for (let i = 0; i < activeCount; i++) {
        const p = this.players[i];
        if (p.inClaireRoom !== 'none') continue;
        const distToExit = Math.hypot(p.x - EXIT_GATE_CENTER.x, p.z - EXIT_GATE_CENTER.z);
        if (p.posture !== 'downed' && distToExit < 3.6) {
          this.phase = 'victory';
          this.input.exitPointerLock();
          this.audio.stopLoops();
          this.audioP2.stopLoops();
          this.audio.playGateUnlock();
          if (this.hasSeparateP2Audio()) {
            this.audioP2.playGateUnlock();
          }
          this.emitHud(true);
          return;
        }
      }
    }

    if (this.mode === '2p') {
      const p0Out = this.players[0].posture === 'eliminated';
      const p1Out = this.players[1].posture === 'eliminated';
      if (p0Out && p1Out) {
        this.triggerJumpscare(this.enemies.find((e) => e.state === 'CHASE') ?? this.enemies[0]);
      }
    }
  }

  private updatePlayer(
    p: PlayerRuntime,
    inp: ReturnType<InputManager['poll']>[0],
    partner: PlayerRuntime | null,
    dt: number,
  ): void {
    const mods = getCharacterModifiers(p.characterId);

    p.prompt = null;
    p.hitFlash = Math.max(0, p.hitFlash - dt * 1.8);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.speedBoostTimer = Math.max(0, p.speedBoostTimer - dt);
    p.regenBoostTimer = Math.max(0, p.regenBoostTimer - dt);
    if (
      p.posture !== 'downed' &&
      p.posture !== 'carried' &&
      p.posture !== 'detention' &&
      p.posture !== 'eliminated' &&
      p.hearts < MAX_HEARTS
    ) {
      if (p.heartRegenTimer <= 0) {
        p.heartRegenTimer = HEART_REGEN_SECONDS;
      } else {
        const regenRate = p.regenBoostTimer > 0 ? SELF_RESCUE_REGEN_BOOST_MULT : 1;
        p.heartRegenTimer = Math.max(0, p.heartRegenTimer - dt * regenRate);
        if (p.heartRegenTimer <= 0) {
          p.hearts = Math.min(MAX_HEARTS, Math.round((p.hearts + 1) * 2) / 2);
          p.heartRegenTimer = p.hearts < MAX_HEARTS ? HEART_REGEN_SECONDS : 0;
          if (p.hearts >= MAX_HEARTS) {
            p.regenBoostTimer = 0;
          }
          this.audio.playHeartRegen();
          this.showToast(
            this.mode === '2p'
              ? `P${p.slot + 1}: сердце восстановлено (${formatHearts(p.hearts)}/${MAX_HEARTS})`
              : `Сердце восстановлено (${formatHearts(p.hearts)}/${MAX_HEARTS})`,
            2.0,
          );
        }
      }
    }
    p.noiseLevel = Math.max(0, p.noiseLevel - dt * 1.6);
    p.hideTransitionTimer = Math.max(0, p.hideTransitionTimer - dt);
    p.claireDoorCooldown = Math.max(0, p.claireDoorCooldown - dt);
    p.thavelGlitchAudioCooldown = Math.max(0, p.thavelGlitchAudioCooldown - dt);
    const eventBlackoutWing =
      this.schoolEvent.kind === 'breaker' ? this.schoolEvent.wing : null;
    const playerWing = getWingAt(p.x, p.z);
    const inBlackoutWing =
      p.inClaireRoom === 'none' &&
      ((this.bloomieBlackoutWing !== null &&
        this.bloomieBlackoutTimer > 0 &&
        playerWing === this.bloomieBlackoutWing) ||
        (eventBlackoutWing !== null && playerWing === eventBlackoutWing));
    p.inBlackout = inBlackoutWing;
    p.blackoutFactor = THREE.MathUtils.damp(p.blackoutFactor, inBlackoutWing ? 1 : 0, 4.5, dt);
    p.inSmoke = p.inClaireRoom === 'none' && isPointInSmokeCloud(p.x, p.z, this.smokeClouds);

    // Animated Claire's Door entry cutscene: player opens door, runs inside, then teleports
    if (p.claireEnterSeqTimer > 0) {
      p.prompt = null;
      p.interactAnim = Math.max(0, p.interactAnim - dt * 1.4);
      this.syncPlayerCameraAndLight(p, Math.sin(p.bobPhase) * (p.sprinting ? 0.065 : 0.025));
      return;
    }

    // 1P / 3P camera view toggle (V key or gamepad Select/Share)
    if (inp.cameraToggleJustPressed) {
      this.toggleCameraView();
    }

    // Decay action animation triggers
    p.interactAnim = Math.max(0, p.interactAnim - dt * 2.1 * mods.hideSpeedMult);
    p.throwAnim = Math.max(0, p.throwAnim - dt * 2.4);

    const canAct =
      p.posture !== 'downed' &&
      p.posture !== 'carried' &&
      p.posture !== 'eliminated' &&
      p.claireTransitionPhase === 'none';
    const inCctv = p.tabletOpen && p.tabletMode === 'cctv';
    let tabletToggleConsumedByPing = false;

    // CCTV Teacher Ping (F/U on keyboard, Y/Triangle on gamepad)
    if (inCctv && p.cctvEnemyDetected && inp.cctvPingJustPressed && canAct) {
      if (inp.deviceKind === 'keyboard') {
        this.triggerCctvPing(p);
      } else {
        const hasFreshOwnPing =
          p.cctvDetectedEnemyIds.length > 0 &&
          p.cctvDetectedEnemyIds.every((eid) =>
            this.cctvPings.some(
              (pg) => pg.enemyId === eid && pg.bySlot === p.slot && pg.timeLeft > 7.0,
            ),
          );
        if (!hasFreshOwnPing) {
          this.triggerCctvPing(p);
          tabletToggleConsumedByPing = true;
        }
      }
    }

    // Tablet toggle (school map & CCTV only)
    if (this.mapId === 'school' && inp.tabletJustPressed && !tabletToggleConsumedByPing && canAct) {
      p.tabletOpen = !p.tabletOpen;
      this.audioForSlot(p.slot).playTabletToggle(p.tabletOpen);
    }

    // Independent per-player tablet controls (Map <-> CCTV & CAM switch)
    if (this.mapId === 'school' && p.tabletOpen && canAct) {
      if (inp.tabletModeToggleJustPressed) {
        p.tabletMode = p.tabletMode === 'map' ? 'cctv' : 'map';
        this.audioForSlot(p.slot).playCctvSwitch();
      }
      if (p.tabletMode === 'cctv') {
        if (inp.tabletCamPrevJustPressed) {
          p.cctvIndex = (p.cctvIndex - 1 + CCTV_CAMERAS.length) % CCTV_CAMERAS.length;
          this.audioForSlot(p.slot).playCctvSwitch();
        } else if (inp.tabletCamNextJustPressed) {
          p.cctvIndex = (p.cctvIndex + 1) % CCTV_CAMERAS.length;
          this.audioForSlot(p.slot).playCctvSwitch();
        }
      }
    }

    // Flashlight toggle (disabled while looking at CCTV so F/U ping never flips hallway flashlight)
    if (inp.flashlightJustPressed && !inCctv && canAct) {
      if (p.battery > 1) {
        p.flashlightOn = !p.flashlightOn;
        this.audioForSlot(p.slot).playFlashlightClick(p.flashlightOn);
      } else {
        p.flashlightOn = false;
        this.audioForSlot(p.slot).playFlashlightClick(false);
      }
    }

    // Paper ball / Oreo pack throw (school mode only)
    if (
      this.mapId === 'school' &&
      canAct &&
      !p.tabletOpen &&
      !p.examQuiz &&
      p.posture !== 'hiding_locker' &&
      p.posture !== 'hiding_desk'
    ) {
      if (inp.smokeThrowJustPressed && p.smokeBombs > 0) {
        this.clearPlayerEmote(p, true);
        this.throwChalkSmoke(p);
      } else if (inp.oreoThrowJustPressed && p.oreoPacks > 0) {
        this.clearPlayerEmote(p, true);
        this.throwOreoPack(p);
      } else if (inp.throwJustPressed && p.paperBalls > 0) {
        this.clearPlayerEmote(p, true);
        this.throwPaperBall(p);
      }
    }

    const canEmoteNow =
      canAct &&
      !p.tabletOpen &&
      !p.examQuiz &&
      !p.doorLockpickActive &&
      p.posture === 'normal';
    this.updatePlayerEmoteState(p, inp, dt, canEmoteNow);

    if (p.posture === 'eliminated') {
      p.flashlight.visible = true;
      p.flashlight.intensity = 0;
      p.vx = 0;
      p.vz = 0;
      p.moveSpeed = 0;
      if (partner && partner.posture !== 'eliminated') {
        const sinY = Math.sin(partner.yaw);
        const cosY = Math.cos(partner.yaw);
        p.camera.position.set(partner.x + sinY * 2.6, partner.y + 2.1, partner.z + cosY * 2.6);
        p.camera.lookAt(partner.x, partner.y + 1.2, partner.z);
      } else {
        p.camera.position.set(p.x, p.y + 2.1, p.z);
        p.camera.rotation.set(-0.35, p.yaw, 0);
      }
      return;
    }

    if (p.posture === 'carried') {
      p.vx = 0;
      p.vz = 0;
      p.moveSpeed = 0;
      p.sprinting = false;
      p.flashlightOn = false;
      p.flashlight.visible = true;
      p.flashlight.intensity = 0;
      const carrier = p.carriedByEnemyId
        ? this.enemies.find((en) => en.id === p.carriedByEnemyId)
        : null;
      const sway = Math.sin(this.totalTime * 7.5) * 0.08;
      if (carrier) {
        p.yaw += normalizeAngle(carrier.yaw + Math.PI - p.yaw) * Math.min(1, dt * 8);
      }
      p.camera.position.set(p.x, p.y + 1.72 + Math.abs(sway) * 0.5, p.z);
      p.camera.rotation.set(-0.14 + sway * 0.5, p.yaw, 0.28 + sway * 0.65);
      return;
    }

    if (p.posture === 'downed') {
      p.downedTimer = Math.max(0, p.downedTimer - dt);
      p.eyeY = THREE.MathUtils.damp(p.eyeY, 0.72, 6, dt);
      p.camera.position.set(p.x, p.eyeY, p.z);
      p.camera.rotation.set(-0.18, p.yaw, 0.22);
      p.flashlight.visible = true;
      p.flashlight.intensity = 0;
      this.updateDownedSkillCheck(p, inp, dt);
      return;
    }

    // Active door lockpick mini-game while detained inside a locked classroom
    if (p.posture === 'detention' && p.doorLockpickActive && p.detentionRoomId) {
      const room = DETENTION_ROOMS[p.detentionRoomId];
      if (!this.detentionLocked[p.detentionRoomId]) {
        p.doorLockpickActive = false;
        p.downedSkillCheck = null;
      } else {
        p.vx = 0;
        p.vz = 0;
        p.moveSpeed = 0;
        p.sprinting = false;
        const targetYaw = Math.atan2(p.x - room.doorX, p.z - room.doorZ);
        p.yaw += normalizeAngle(targetYaw - p.yaw) * Math.min(1, dt * 8);
        p.pitch = THREE.MathUtils.damp(p.pitch, -0.05, 8, dt);
        p.eyeY = THREE.MathUtils.damp(p.eyeY, 1.48, 10, dt);
        this.syncPlayerCameraAndLight(p, 0);
        if (inp.crouchJustPressed || inp.tabletJustPressed) {
          p.doorLockpickActive = false;
          p.downedSkillCheck = null;
          return;
        }
        this.updateDoorLockpickSkillCheck(p, room.teacherId, inp, dt);
        return;
      }
    }

    // Quick Quiz mini-game active for this player (exam sheet OR detention rescue test)
    if (p.examQuiz) {
      const isRescueQuiz = p.examQuiz.quizKind === 'detention_rescue';
      const rescueRoomId = p.examQuiz.rescueRoomId;
      const ex = isRescueQuiz ? null : this.world.exams.find((item) => item.id === p.examQuiz?.examId);
      const quizInvalid = isRescueQuiz
        ? !rescueRoomId || !this.detentionLocked[rescueRoomId]
        : !ex || ex.collected;
      if (quizInvalid) {
        p.examQuiz = null;
      } else {
        p.vx = 0;
        p.vz = 0;
        p.moveSpeed = 0;
        p.sprinting = false;
        p.examQuiz.timeLeft = Math.max(0, p.examQuiz.timeLeft - dt);
        if (p.examQuiz.timeLeft <= 0) {
          this.failExamQuiz(p, 'timeout');
        }

        if (p.flashlightOn && !p.tabletOpen) {
          p.battery = Math.max(0, p.battery - 1.55 * dt);
          if (p.battery <= 0) {
            p.flashlightOn = false;
            this.audioForSlot(p.slot).playFlashlightClick(false);
          }
        }
        const targetEye = p.posture === 'crouching' ? 1.02 : 1.66;
        p.eyeY = THREE.MathUtils.damp(p.eyeY, targetEye, 10, dt);
        this.syncPlayerCameraAndLight(p, 0);
        return;
      }
    }

    // Camera look (skip Q/E/arrows keyboard turn while tablet CCTV or Emote Wheel is open; orbit showcase cam when emoting)
    const blockKeyTurn = (p.tabletOpen && inp.deviceKind === 'keyboard') || p.emoteWheelOpen;
    const ySign = this.invertY ? -1 : 1;
    const stickTurnSpeed = 2.4 * this.padSensitivity;
    const mouseYawDelta =
      p.slot === 0 && inp.deviceKind === 'keyboard' && !p.tabletOpen && !p.emoteWheelOpen
        ? inp.mouseDX * 0.0024 * this.mouseSensitivity
        : 0;
    const stickYawDelta = !blockKeyTurn ? inp.lookX * stickTurnSpeed * dt : 0;

    if (p.activeEmote && p.posture === 'normal') {
      p.emoteCamYaw -= stickYawDelta + mouseYawDelta;
    } else {
      if (!blockKeyTurn) {
        p.yaw -= stickYawDelta;
        p.pitch -= inp.lookY * 1.65 * this.padSensitivity * dt * ySign;
      }
      if (p.slot === 0 && inp.deviceKind === 'keyboard' && !p.tabletOpen && !p.emoteWheelOpen) {
        p.yaw -= inp.mouseDX * 0.0024 * this.mouseSensitivity;
        p.pitch -= inp.mouseDY * 0.0022 * this.mouseSensitivity * ySign;
      }
    }

    if (p.posture === 'hiding_locker' && p.hidingId) {
      this.updateLockerSequence(p, inp, dt, false);
      this.recoverStamina(p, dt, STAMINA_REGEN_CROUCH);
      this.syncPlayerCameraAndLight(p, Math.sin(p.bobPhase) * (p.moveSpeed > 0.3 ? 0.024 : 0));
      return;
    }
    p.lockerSlatsAlpha = THREE.MathUtils.damp(p.lockerSlatsAlpha, 0, 14, dt);

    p.pitch = THREE.MathUtils.clamp(p.pitch, -1.12, 1.12);

    if (p.posture === 'hiding_desk' && p.hidingId) {
      p.eyeY = THREE.MathUtils.damp(p.eyeY, 0.58, 10 * mods.hideSpeedMult, dt);
      const badge = getInteractBadge(p.slot, this.mode, inp.deviceKind);
      p.prompt = { keyBadge: badge, text: 'Вылезти из-под парты', accent: 'cyan' };

      if (inp.interactJustPressed && !p.tabletOpen && p.hideTransitionTimer <= 0) {
        this.exitHiding(p);
      }
      this.recoverStamina(p, dt, STAMINA_REGEN_CROUCH);
      this.syncPlayerCameraAndLight(p, 0);
      return;
    }

    if (inp.deviceKind === 'keyboard') {
      if (inp.crouchJustPressed) p.crouchToggled = !p.crouchToggled;
    } else {
      p.crouchToggled = inp.crouchHeld;
    }

    // Freeze walking slightly when inspecting CCTV cameras
    const moveActive = !(p.tabletOpen && p.tabletMode === 'cctv');
    const effMoveX = moveActive ? inp.moveX : 0;
    const effMoveY = moveActive ? inp.moveY : 0;

    const isMoving = Math.hypot(effMoveX, effMoveY) > 0.1;
    if (p.activeEmote && (Math.hypot(effMoveX, effMoveY) > 0.22 || p.crouchToggled)) {
      this.clearPlayerEmote(p, false);
    }
    const wantsSprint = inp.sprint && isMoving && !p.crouchToggled;
    const minStartStamina = p.sprinting ? 0.01 : STAMINA_MIN_START;
    const canSprint = wantsSprint && !p.staminaExhausted && p.stamina >= minStartStamina;
    const inDetention = p.posture === 'detention';
    p.posture = inDetention ? 'detention' : p.crouchToggled ? 'crouching' : 'normal';

    let speed = 3.85;
    if (canSprint) {
      speed = 6.2;
      p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN_PER_SEC * dt);
      p.staminaRegenDelay = STAMINA_REGEN_DELAY;
      if (p.stamina <= 0) {
        p.stamina = 0;
        p.staminaExhausted = true;
        p.staminaRegenDelay = STAMINA_EXHAUST_REGEN_DELAY;
        this.audioForSlot(p.slot).playStaminaExhausted();
        this.input.vibrate(p.slot, 0.28, 0.16, 160);
      }
      p.noiseLevel = Math.max(p.noiseLevel, 1.0 * mods.noiseMult);
    } else if (p.posture === 'crouching') {
      speed = 2.1;
      this.recoverStamina(p, dt, STAMINA_REGEN_CROUCH);
      if (isMoving) p.noiseLevel = Math.max(p.noiseLevel, 0.15 * mods.noiseMult);
    } else {
      this.recoverStamina(p, dt, STAMINA_REGEN_WALK);
      if (p.staminaExhausted) {
        speed *= STAMINA_EXHAUST_SPEED_MULT;
      }
      if (isMoving) p.noiseLevel = Math.max(p.noiseLevel, 0.48 * mods.noiseMult);
    }
    if (p.hideTransitionTimer > 0) {
      speed *= 0.6;
    }
    if (p.speedBoostTimer > 0) {
      speed *= HIT_SPEED_BOOST_MULT;
    }

    const sinY = Math.sin(p.yaw);
    const cosY = Math.cos(p.yaw);
    let dx = -sinY * effMoveY + cosY * effMoveX;
    let dz = -cosY * effMoveY - sinY * effMoveX;
    const mag = Math.hypot(dx, dz);
    if (mag > 1) {
      dx /= mag;
      dz /= mag;
    }

    if (this.mapId === 'danger_forest') {
      const forest = this.forestWorld;
      const resolved = forest
        ? forest.resolveMove(p.x + dx * speed * dt, p.z + dz * speed * dt, p.x, p.z, PLAYER_RADIUS)
        : { x: p.x + dx * speed * dt, z: p.z + dz * speed * dt };
      const movedX = resolved.x - p.x;
      const movedZ = resolved.z - p.z;
      const movedDist = Math.hypot(movedX, movedZ);
      p.vx = dt > 0.0001 ? movedX / dt : 0;
      p.vz = dt > 0.0001 ? movedZ / dt : 0;
      p.moveSpeed = dt > 0.0001 ? movedDist / dt : 0;
      p.sprinting = canSprint && p.moveSpeed > 0.4;
      p.x = resolved.x;
      p.z = resolved.z;
      p.onStairs = false;
      const groundTargetY = forest ? forest.sampleFloorHeight(p.x, p.z) : 0;
      p.y = THREE.MathUtils.damp(p.y, groundTargetY, 16, dt);
      if (Math.abs(p.y - groundTargetY) < 0.005) p.y = groundTargetY;
    } else if (p.inClaireRoom !== 'none' && this.world.claireRoom) {
      const clamped = this.world.claireRoom.clampToRoom(
        p.x + dx * speed * dt,
        p.z + dz * speed * dt,
        2.5,
      );
      const movedX = clamped.x - p.x;
      const movedZ = clamped.z - p.z;
      const movedDist = Math.hypot(movedX, movedZ);
      p.vx = dt > 0.0001 ? movedX / dt : 0;
      p.vz = dt > 0.0001 ? movedZ / dt : 0;
      p.moveSpeed = dt > 0.0001 ? movedDist / dt : 0;
      p.sprinting = canSprint && p.moveSpeed > 0.4;
      p.x = clamped.x;
      p.z = clamped.z;
      p.onStairs = false;
      p.y = this.world.claireRoom.getFloorHeight(p.x, p.z, p.inClaireRoom);
    } else {
      const preSample = sampleSchoolElevation(p.x, p.z, p.y);
      // Slight realistic climb resistance walking uphill, brisk ease walking downhill
      const probeX = p.x + dx * speed * dt;
      const probeZ = p.z + dz * speed * dt;
      const probeSample = sampleSchoolElevation(probeX, probeZ, p.y);
      const slopeDelta = probeSample.y - preSample.y;
      const slopeSpeedMult =
        preSample.onSlope || probeSample.onSlope
          ? slopeDelta > 0.004
            ? 0.84
            : slopeDelta < -0.004
              ? 1.05
              : 0.94
          : 1.0;

      const resolved = this.resolveCollisions(
        p.x + dx * speed * slopeSpeedMult * dt,
        p.z + dz * speed * slopeSpeedMult * dt,
        p.x,
        p.z,
        PLAYER_RADIUS,
        true,
        p.y,
      );
      const movedX = resolved.x - p.x;
      const movedZ = resolved.z - p.z;
      const movedDist = Math.hypot(movedX, movedZ);
      p.vx = dt > 0.0001 ? movedX / dt : 0;
      p.vz = dt > 0.0001 ? movedZ / dt : 0;
      p.moveSpeed = dt > 0.0001 ? movedDist / dt : 0;
      p.sprinting = canSprint && p.moveSpeed > 0.4;
      p.x = resolved.x;
      p.z = resolved.z;

      const postSample = sampleSchoolElevation(p.x, p.z, p.y);
      p.onStairs = postSample.onSlope;
      // Smooth continuous stair ramp ascent/descent (zero jumping or snapping!)
      p.y = THREE.MathUtils.damp(p.y, postSample.y, 16, dt);
      if (Math.abs(p.y - postSample.y) < 0.004) p.y = postSample.y;
    }

    if (mag > 0.12 && p.moveSpeed > 0.35) {
      const stepKind: 'crouch' | 'walk' | 'sprint' = canSprint
        ? 'sprint'
        : p.posture === 'crouching'
          ? 'crouch'
          : 'walk';
      const refSpeed = stepKind === 'sprint' ? 6.2 : stepKind === 'crouch' ? 2.1 : 3.85;
      const speedFactor = THREE.MathUtils.clamp(p.moveSpeed / refSpeed, 0.68, 1.48);
      const stairRate = p.onStairs ? 1.15 : 1.0;
      p.bobPhase += dt * (canSprint ? 13.5 : p.posture === 'crouching' ? 6.2 : 9.2) * speedFactor * stairRate;
      p.stepTimer -= dt;
      if (p.stepTimer <= 0) {
        p.stepTimer = this.computeStudentStepInterval(stepKind, p.moveSpeed, p.onStairs);
        this.audioForSlot(p.slot).playFootstep(stepKind, {
          speed: p.moveSpeed,
          noiseMult: mods.noiseMult,
          onStairs: p.onStairs,
          surface: this.getPlayerSurface(p),
        });
        if (canSprint) {
          this.notifyNoise(p.x, p.z, 13.5 * mods.noiseMult, false, 'sprint');
        }
      }
    } else {
      p.vx = 0;
      p.vz = 0;
      p.stepTimer = Math.min(p.stepTimer, 0.06);
    }

    const groundY =
      p.inClaireRoom !== 'none' && this.world.claireRoom
        ? this.world.claireRoom.getFloorHeight(p.x, p.z, p.inClaireRoom)
        : p.y;
    const targetEye = groundY + (p.posture === 'crouching' ? 1.02 : 1.66);
    const eyeDamp = p.hideTransitionTimer > 0 ? 12 * mods.hideSpeedMult : p.onStairs ? 14 : 10;
    p.eyeY = p.inClaireRoom !== 'none' && Math.abs(p.eyeY - targetEye) > 6
      ? targetEye
      : THREE.MathUtils.damp(p.eyeY, targetEye, eyeDamp, dt);
    // Gentle step-tread cadence bob when climbing/descending stairs (smooth walk, NOT a jump)
    const bobOffset =
      this.headBob && mag > 0.12
        ? Math.sin(p.bobPhase) * (canSprint ? 0.065 : p.onStairs ? 0.044 : 0.032)
        : 0;

    // Tablet & CCTV cameras do NOT consume battery (flashlight drains only when shining)
    if (p.flashlightOn && !p.tabletOpen) {
      p.battery = Math.max(0, p.battery - 1.55 * dt);
      if (p.battery <= 0) {
        p.flashlightOn = false;
        this.audioForSlot(p.slot).playFlashlightClick(false);
      }
    }

    this.syncPlayerCameraAndLight(p, bobOffset);
    if (!p.tabletOpen && this.mapId === 'school') {
      this.handlePlayerInteractions(p, inp, partner, dt);
    }
  }

  private throwPaperBall(p: PlayerRuntime): void {
    p.paperBalls = Math.max(0, p.paperBalls - 1);
    p.throwAnim = 1.0;
    const sinY = Math.sin(p.yaw);
    const cosY = Math.cos(p.yaw);
    const pitchCos = Math.cos(p.pitch);
    _tmpDir.set(-sinY * pitchCos, Math.sin(p.pitch), -cosY * pitchCos).normalize();
    const mesh = new THREE.Mesh(this.projectileGeo, this.projectileMat);
    const startX = p.x + _tmpDir.x * 0.55;
    const startY = p.eyeY - 0.18;
    const startZ = p.z + _tmpDir.z * 0.55;
    mesh.position.set(startX, startY, startZ);
    this.world.scene.add(mesh);

    this.projectiles.push({
      kind: 'paper',
      realm: p.inClaireRoom === 'none' ? 'school' : p.inClaireRoom,
      mesh,
      x: startX,
      y: startY,
      z: startZ,
      vx: _tmpDir.x * 11.2,
      vy: Math.max(2.6, _tmpDir.y * 8.5 + 3.1),
      vz: _tmpDir.z * 11.2,
      bounced: false,
      life: 3.5,
    });
    this.audioForSlot(p.slot).playPaperToss();
  }

  private throwOreoPack(p: PlayerRuntime): void {
    p.oreoPacks = Math.max(0, p.oreoPacks - 1);
    p.throwAnim = 1.0;
    const sinY = Math.sin(p.yaw);
    const cosY = Math.cos(p.yaw);
    const pitchCos = Math.cos(p.pitch);
    _tmpDir.set(-sinY * pitchCos, Math.sin(p.pitch), -cosY * pitchCos).normalize();
    const mesh = new THREE.Mesh(this.oreoProjGeo, this.oreoProjMat);
    const startX = p.x + _tmpDir.x * 0.55;
    const startY = p.eyeY - 0.18;
    const startZ = p.z + _tmpDir.z * 0.55;
    mesh.position.set(startX, startY, startZ);
    this.world.scene.add(mesh);

    this.projectiles.push({
      kind: 'oreo',
      realm: p.inClaireRoom === 'none' ? 'school' : p.inClaireRoom,
      mesh,
      x: startX,
      y: startY,
      z: startZ,
      vx: _tmpDir.x * 11.6,
      vy: Math.max(2.5, _tmpDir.y * 8.4 + 2.9),
      vz: _tmpDir.z * 11.6,
      bounced: false,
      life: 7.5,
    });
    this.audioForSlot(p.slot).playPaperToss();
  }

  private throwChalkSmoke(p: PlayerRuntime): void {
    p.smokeBombs = Math.max(0, p.smokeBombs - 1);
    p.throwAnim = 1.0;
    const sinY = Math.sin(p.yaw);
    const cosY = Math.cos(p.yaw);
    const pitchCos = Math.cos(p.pitch);
    _tmpDir.set(-sinY * pitchCos, Math.sin(p.pitch), -cosY * pitchCos).normalize();
    const mesh = new THREE.Mesh(this.smokeProjGeo, this.smokeProjMat);
    const startX = p.x + _tmpDir.x * 0.55;
    const startY = p.eyeY - 0.16;
    const startZ = p.z + _tmpDir.z * 0.55;
    mesh.position.set(startX, startY, startZ);
    this.world.scene.add(mesh);

    this.projectiles.push({
      kind: 'smoke',
      realm: p.inClaireRoom === 'none' ? 'school' : p.inClaireRoom,
      mesh,
      x: startX,
      y: startY,
      z: startZ,
      vx: _tmpDir.x * 10.2,
      vy: Math.max(2.4, _tmpDir.y * 8.0 + 2.8),
      vz: _tmpDir.z * 10.2,
      bounced: false,
      life: 0.9,
    });
    this.audioForSlot(p.slot).playPaperToss();
  }

  private spawnNoiseRing(x: number, z: number, color = 0x0ea5e9, y = 0.05): void {
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    this.world.scene.add(mesh);
    this.noiseRings.push({ mesh, mat, age: 0, maxAge: 1.15 });
  }

  private updateProjectilesAndRings(dt: number): void {
    const nav = this.world.navGrid;
    const claireRoom = this.world.claireRoom;
    const walls = this.gateUnlocked ? this.wallBoxesOpen : this.wallBoxesLocked;
    const circle = this.enemies.find((e) => e.id === 'circle');

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.vy -= 14.5 * dt; // Gravity
      const nx = pr.x + pr.vx * dt;
      const ny = pr.y + pr.vy * dt;
      const nz = pr.z + pr.vz * dt;

      const inClaire = pr.realm !== 'school';
      const floorY =
        inClaire && claireRoom ? claireRoom.getFloorHeight(pr.x, pr.z, pr.realm as 'good' | 'bad') : 0;

      let hitWall = false;
      if (inClaire) {
        if (claireRoom) {
          const clamped = claireRoom.clampToRoom(nx, nz, 2.5);
          hitWall = Math.abs(clamped.x - nx) > 0.01 || Math.abs(clamped.z - nz) > 0.01;
        }
      } else if (nav) {
        hitWall = nav.isWall(nx, nz);
      } else {
        for (const b of walls) {
          if (nx > b.minX - 0.14 && nx < b.maxX + 0.14 && nz > b.minZ - 0.14 && nz < b.maxZ + 0.14) {
            hitWall = true;
            break;
          }
        }
      }

      if (hitWall) {
        pr.vx *= -0.35;
        pr.vz *= -0.35;
        if (pr.kind === 'smoke') {
          this.detonateChalkSmoke(pr.x, floorY, pr.z);
          pr.life = 0;
        } else if (!pr.bounced) {
          pr.bounced = true;
          this.audio.playPaperBounce();
          if (pr.kind === 'oreo') {
            this.spawnNoiseRing(pr.x, pr.z, 0x38bdf8, floorY + 0.05);
          } else {
            this.spawnNoiseRing(pr.x, pr.z, 0x0ea5e9, floorY + 0.05);
            if (!inClaire) {
              this.notifyNoise(pr.x, pr.z, 19, true, 'paper');
            }
          }
        }
      } else {
        pr.x = nx;
        pr.z = nz;
      }

      if (ny <= floorY + 0.16) {
        pr.y = floorY + 0.16;
        if (pr.kind === 'smoke') {
          this.detonateChalkSmoke(pr.x, floorY, pr.z);
          pr.life = 0;
        } else if (!pr.bounced) {
          pr.bounced = true;
          this.audio.playPaperBounce();
          if (pr.kind === 'oreo') {
            this.spawnNoiseRing(pr.x, pr.z, 0x38bdf8, floorY + 0.05);
          } else {
            this.spawnNoiseRing(pr.x, pr.z, 0x0ea5e9, floorY + 0.05);
            if (!inClaire) {
              this.notifyNoise(pr.x, pr.z, 19, true, 'paper');
            }
          }
        }
        pr.vy = Math.abs(pr.vy) * 0.28;
        pr.vx *= 0.6;
        pr.vz *= 0.6;
      } else {
        pr.y = ny;
      }

      pr.mesh.position.set(pr.x, pr.y, pr.z);
      const spinScale = pr.kind === 'oreo' && pr.bounced ? 0.5 : 1;
      pr.mesh.rotation.x += dt * 7 * spinScale;
      pr.mesh.rotation.z += dt * 5 * spinScale;

      // Miss Circle + Oreo signature meme & chase breaker!
      if (!inClaire && pr.kind === 'oreo' && circle && circle.active) {
        const dCircle = Math.hypot(pr.x - circle.x, pr.z - circle.z);
        if (dCircle < 3.6 && circle.distractTimer <= 0) {
          circle.distractTimer = 7.0;
          circle.state = 'SEARCH';
          circle.behaviorMode = 'distracted';
          circle.behaviorLabel = 'Танцует с Oreo!';
          circle.sawPlayerSlot = null;
          circle.pauseTimer = 0;
          circle.rage = Math.max(0, circle.rage - 0.5);
          circle.yaw = Math.atan2(pr.x - circle.x, pr.z - circle.z);
          this.audio.playOreoMunch();
          this.spawnNoiseRing(circle.x, circle.z, 0x38bdf8);
          this.showToast('Miss Circle получила Oreo и пустилась в пляс на 7 сек!', 3.6);
          pr.life = 0;
        } else if (
          pr.bounced &&
          dCircle < 16.0 &&
          circle.distractTimer <= 0 &&
          circle.state !== 'CHASE'
        ) {
          const safePt = nav ? nav.findNearestClearPoint(pr.x, pr.z, ENEMY_RADIUS) : { x: pr.x, z: pr.z };
          circle.state = 'INVESTIGATE';
          circle.behaviorMode = 'inspect';
          circle.behaviorLabel = 'Учуяла Oreo!';
          circle.targetPos = safePt;
          circle.lastGoalX = safePt.x;
          circle.lastGoalZ = safePt.z;
          circle.path = this.computeWaypointPath(circle.x, circle.z, safePt.x, safePt.z);
          circle.stateTimer = Math.max(circle.stateTimer, 6.5);
        }
      }

      if (pr.life <= 0) {
        if (pr.kind === 'smoke' && !pr.bounced) {
          pr.bounced = true;
          this.detonateChalkSmoke(pr.x, floorY, pr.z);
        }
        this.world.scene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    for (let i = this.noiseRings.length - 1; i >= 0; i--) {
      const r = this.noiseRings[i];
      r.age += dt;
      const t = r.age / r.maxAge;
      const scale = 0.8 + t * 11.5;
      r.mesh.scale.set(scale, scale, 1);
      r.mat.opacity = Math.max(0, (1 - t) * 0.88);
      if (r.age >= r.maxAge) {
        this.world.scene.remove(r.mesh);
        r.mat.dispose();
        this.noiseRings.splice(i, 1);
      }
    }
  }

  private getPlayerSurface(p: PlayerRuntime): 'school' | 'forest' | 'meadow' | 'locker' {
    if (p.posture === 'hiding_locker') return 'locker';
    if (this.mapId === 'danger_forest') return 'forest';
    if (p.inClaireRoom === 'good') return 'meadow';
    return 'school';
  }

  private computeStudentStepInterval(
    kind: 'crouch' | 'walk' | 'sprint',
    moveSpeed: number,
    onStairs: boolean,
  ): number {
    const baseSpeed = kind === 'sprint' ? 6.2 : kind === 'crouch' ? 2.1 : 3.85;
    const baseInterval = kind === 'sprint' ? 0.275 : kind === 'crouch' ? 0.6 : 0.44;
    const speedFactor = THREE.MathUtils.clamp(moveSpeed / baseSpeed, 0.68, 1.48);
    const stairRate = onStairs ? 1.15 : 1.0;
    return THREE.MathUtils.clamp(baseInterval / (speedFactor * stairRate), 0.19, 0.72);
  }

  private syncPlayerVisual(p: PlayerRuntime, dt: number, active: boolean): void {
    const slot = p.slot;
    const cutout = this.world.playerCutouts[slot];
    const planeMesh = this.world.playerCutoutPlanes[slot];
    const tape = this.world.playerTapeOverlays[slot];
    const abbieCtrl = this.world.playerAbbieCtrls[slot];
    const bubbleCtrl = this.world.playerBubbleCtrls[slot];
    const zipCtrl = this.world.playerZipCtrls[slot];

    if (!active) {
      cutout.visible = false;
      return;
    }

    const active3dCtrl =
      p.characterId === 'bubble'
        ? bubbleCtrl
        : p.characterId === 'zip'
          ? zipCtrl
          : abbieCtrl;

    const groundY =
      p.inClaireRoom !== 'none' && this.world.claireRoom
        ? this.world.claireRoom.getFloorHeight(p.x, p.z, p.inClaireRoom)
        : p.y;
    // Gently scale character down inside narrow locker so bow/hair/ears stay cleanly behind the closed door
    const wantCompact =
      p.posture === 'hiding_locker' &&
      (p.lockerSeqPhase === 'inside' ||
        (p.lockerSeqPhase === 'entering' && p.lockerSeqTimer >= 0.34) ||
        (p.lockerSeqPhase === 'exiting' && p.lockerSeqTimer < 0.34));
    p.lockerInScaleBlend = THREE.MathUtils.damp(p.lockerInScaleBlend, wantCompact ? 1 : 0, 10, dt);
    const charScale = THREE.MathUtils.lerp(1, 0.85, p.lockerInScaleBlend);
    const isSlumped = p.posture === 'downed' || p.posture === 'carried';
    cutout.position.set(
      p.x,
      groundY + (active3dCtrl ? (p.posture === 'carried' ? 0.62 : 0) : isSlumped ? -0.3 : 0),
      p.z,
    );
    cutout.scale.set(charScale, charScale, charScale);
    cutout.rotation.y = p.yaw + Math.PI;

    if (abbieCtrl && abbieCtrl !== active3dCtrl) abbieCtrl.group.visible = false;
    if (bubbleCtrl && bubbleCtrl !== active3dCtrl) bubbleCtrl.group.visible = false;
    if (zipCtrl && zipCtrl !== active3dCtrl) zipCtrl.group.visible = false;

    if (active3dCtrl) {
      planeMesh.visible = false;
      active3dCtrl.group.visible = true;
      let emoteTrackTime: number | null = null;
      if (p.activeEmote) {
        const ownEng = this.audioForSlot(p.slot);
        emoteTrackTime = ownEng.getEmoteTrackTime(p.activeEmote);
        if (emoteTrackTime === null && this.mode !== 'online') {
          emoteTrackTime = this.audio.getEmoteTrackTime(p.activeEmote);
        }
      }
      active3dCtrl.updatePose({
        dt,
        speed: p.moveSpeed,
        sprinting: p.sprinting,
        posture: p.posture,
        flashlightOn: p.flashlightOn,
        tabletOpen: p.tabletOpen,
        interactAnim: p.interactAnim,
        throwAnim: p.throwAnim,
        threatLevel: p.threatLevel,
        stamina: p.stamina,
        totalTime: this.totalTime,
        activeEmote: p.activeEmote,
        emoteTime: p.emoteTime,
        emoteTrackTime,
      });
    } else {
      planeMesh.visible = true;
      planeMesh.scale.y = p.posture === 'crouching' || p.posture === 'hiding_desk' ? 0.62 : 1;
    }

    tape.visible = p.posture === 'downed' || p.posture === 'carried';
    this.world.updatePlayerNameBadge(
      slot,
      p.name || `P${slot + 1}`,
      p.posture === 'downed' || p.posture === 'carried' || p.posture === 'detention',
    );
  }

  private updatePlayerEmoteState(
    p: PlayerRuntime,
    inp: ReturnType<InputManager['poll']>[0],
    dt: number,
    canEmoteNow: boolean,
  ): void {
    if (!canEmoteNow) {
      this.clearPlayerEmote(p, true);
      return;
    }

    if (p.activeEmote) {
      p.emoteTime += dt;
      if (p.emoteDuration > 0 && p.emoteTime >= p.emoteDuration) {
        this.clearPlayerEmote(p, false);
      }
    }

    if (inp.emoteWheelJustPressed) {
      if (p.emoteWheelOpen) {
        if (p.emoteWheelHoverIndex !== null) {
          this.activatePlayerEmote(p, p.emoteWheelHoverIndex);
        }
        p.emoteWheelOpen = false;
        p.emoteWheelHoverIndex = null;
      } else {
        p.emoteWheelOpen = true;
        p.emoteWheelCursorX = 0;
        p.emoteWheelCursorY = 0;
        p.emoteWheelHoverIndex = null;
      }
      this.audioForSlot(p.slot).playCctvSwitch();
      return;
    }

    if (p.emoteWheelOpen) {
      if (inp.crouchJustPressed) {
        p.emoteWheelOpen = false;
        p.emoteWheelHoverIndex = null;
        return;
      }

      const wheelSlots = getEmoteSlotsForCharacter(p.characterId);
      const slotCount = wheelSlots.length;
      if (inp.emoteDigitJustPressed !== null && inp.emoteDigitJustPressed < slotCount) {
        this.activatePlayerEmote(p, inp.emoteDigitJustPressed);
        p.emoteWheelOpen = false;
        p.emoteWheelHoverIndex = null;
        this.audioForSlot(p.slot).playCctvSwitch();
        return;
      }

      if (
        inp.interactJustPressed ||
        (inp.deviceKind === 'keyboard' &&
          (p.slot === 0 || this.mode === 'online') &&
          inp.mousePrimaryJustPressed)
      ) {
        if (p.emoteWheelHoverIndex !== null) {
          this.activatePlayerEmote(p, p.emoteWheelHoverIndex);
        } else {
          this.clearPlayerEmote(p, false);
        }
        p.emoteWheelOpen = false;
        p.emoteWheelHoverIndex = null;
        this.audioForSlot(p.slot).playCctvSwitch();
        return;
      }

      if (inp.deviceKind === 'keyboard') {
        if ((p.slot === 0 || this.mode === 'online') && (Math.abs(inp.mouseDX) > 0 || Math.abs(inp.mouseDY) > 0)) {
          p.emoteWheelCursorX += inp.mouseDX / 78;
          p.emoteWheelCursorY += inp.mouseDY / 78;
          const r = Math.hypot(p.emoteWheelCursorX, p.emoteWheelCursorY);
          if (r > 1) {
            p.emoteWheelCursorX /= r;
            p.emoteWheelCursorY /= r;
          }
        }
      } else if (Math.hypot(inp.lookX, inp.lookY) > 0.25) {
        p.emoteWheelCursorX = THREE.MathUtils.clamp(inp.lookX, -1, 1);
        p.emoteWheelCursorY = THREE.MathUtils.clamp(inp.lookY, -1, 1);
      }

      const curR = Math.hypot(p.emoteWheelCursorX, p.emoteWheelCursorY);
      if (curR < 0.24) {
        p.emoteWheelHoverIndex = null;
      } else {
        const sectorSpan = 360 / slotCount;
        const halfSpan = sectorSpan / 2;
        const deg =
          ((Math.atan2(p.emoteWheelCursorY, p.emoteWheelCursorX) * 180) / Math.PI +
            90 +
            360 +
            halfSpan) %
          360;
        p.emoteWheelHoverIndex = Math.floor(deg / sectorSpan) % slotCount;
      }
    } else if (p.activeEmote && (inp.interactJustPressed || inp.crouchJustPressed)) {
      this.clearPlayerEmote(p, false);
    }
  }

  private syncPlayerCameraAndLight(p: PlayerRuntime, bobOffset: number): void {
    const isEmoteShowcase =
      Boolean(p.activeEmote) && p.posture === 'normal' && p.claireEnterSeqTimer <= 0;
    const useThirdPerson =
      (this.cameraView === '3p' || isEmoteShowcase) &&
      p.posture !== 'downed' &&
      p.posture !== 'carried' &&
      p.posture !== 'eliminated';

    // Aim direction along player yaw/pitch
    const sinY = Math.sin(p.yaw);
    const cosY = Math.cos(p.yaw);
    const cosP = Math.cos(p.pitch);
    const sinP = Math.sin(p.pitch);
    _tmpDir.set(-sinY * cosP, sinP, -cosY * cosP).normalize();

    if (p.claireEnterSeqTimer > 0 && p.inClaireRoom === 'none') {
      // Dramatic doorway-entry camera: watch yourself swing the green door open and run into the bright meadow!
      if (this.cameraView === '3p') {
        const camX = THREE.MathUtils.clamp(p.x - 2.35, 58.6, 61.65);
        const camY = 1.92;
        const camZ = p.z + 0.58;
        p.camera.position.set(camX, camY, camZ);
        _tmpTarget.set(Math.max(p.x + 1.15, 63.1), 1.32, SCHOOL_CLAIRE_DOOR_POS.z);
        p.camera.lookAt(_tmpTarget);
      } else {
        p.camera.position.set(p.x, p.eyeY + bobOffset, p.z);
        p.camera.rotation.set(p.pitch, p.yaw, 0);
      }
      // Keep flashlight softly illuminating the green doorway
      p.flashlight.visible = true;
      p.flashlightTarget.position.set(63.8, 1.35, SCHOOL_CLAIRE_DOOR_POS.z);
      p.flashlight.position.set(p.x, p.eyeY - 0.1, p.z);
      return;
    }

    if (useThirdPerson && p.posture === 'hiding_locker' && p.hidingId) {
      // Hallway-side 3rd-person locker camera: starts raycast just outside the locker door
      // so the solid navGrid box inside the locker never snaps the camera indoors!
      const lock = this.world.schoolLockers.find((l) => l.id === p.hidingId);
      if (lock) {
        const baseYaw = lock.facingYaw + Math.PI;
        const diff = normalizeAngle(p.yaw - baseYaw);
        const orbitAng =
          p.lockerSeqPhase === 'inside'
            ? THREE.MathUtils.clamp(diff * 1.18, -1.18, 1.18)
            : 0.24;
        const camWorldAng = lock.facingYaw + orbitAng;
        const arcX = Math.sin(camWorldAng);
        const arcZ = Math.cos(camWorldAng);
        const rayOriginX = lock.doorX + lock.nx * 0.24;
        const rayOriginZ = lock.doorZ + lock.nz * 0.24;
        const targetDist = p.lockerSeqPhase === 'inside' ? 1.92 : 2.15;

        let camDist = targetDist;
        const nav = this.world.navGrid;
        if (nav) {
          const steps = 14;
          for (let i = 1; i <= steps; i++) {
            const d = (i / steps) * targetDist;
            const sx = rayOriginX + arcX * d;
            const sz = rayOriginZ + arcZ * d;
            if (nav.isTallBlocker(sx, sz)) {
              camDist = Math.max(0.55, d - 0.22);
              break;
            }
          }
        }

        const camX = rayOriginX + arcX * camDist;
        const camY = THREE.MathUtils.clamp(1.62 - sinP * 0.65, 0.75, 2.75);
        const camZ = rayOriginZ + arcZ * camDist;
        p.camera.position.set(camX, camY, camZ);

        const lookX =
          p.lockerSeqPhase === 'inside' ? lock.doorX - lock.nx * 0.12 : p.x + lock.nx * 0.08;
        const lookY = THREE.MathUtils.clamp(1.18 + sinP * 0.85, 0.55, 2.25);
        const lookZ =
          p.lockerSeqPhase === 'inside' ? lock.doorZ - lock.nz * 0.12 : p.z + lock.nz * 0.08;
        _tmpTarget.set(lookX, lookY, lookZ);
        p.camera.lookAt(_tmpTarget);
      } else {
        p.camera.position.set(p.x, p.eyeY + bobOffset, p.z);
        p.camera.rotation.set(p.pitch, p.yaw, 0);
      }
    } else if (useThirdPerson && isEmoteShowcase) {
      const isShowcaseDance =
        p.activeEmote === 'wave' || p.activeEmote === 'dance' || isZipEmote(p.activeEmote);
      const hit =
        p.activeEmote === 'wave'
          ? sampleDaiDaiKiraiPose(p.emoteTime).hitImpulse
          : p.activeEmote === 'dance'
            ? sampleStreetcatPose(p.emoteTime).hitImpulse
            : 0;
      const shakeY = hit > 0.01 ? Math.sin(p.emoteTime * 58) * 0.028 * hit : 0;
      const camYaw = p.emoteCamYaw;
      const camPitch = isShowcaseDance ? 0.08 : 0.14;
      const cSinY = Math.sin(camYaw);
      const cCosY = Math.cos(camYaw);
      const cCosP = Math.cos(camPitch);
      const cSinP = Math.sin(camPitch);
      _tmpTarget.set(-cSinY * cCosP, cSinP, -cCosY * cCosP).normalize();

      const targetDist = isShowcaseDance ? 2.15 - hit * 0.18 : 2.35;
      const pivotX = p.x;
      const pivotY =
        p.y + (isShowcaseDance ? 1.12 : p.activeEmote === 'sit' ? 0.92 : 1.28) + shakeY;
      const pivotZ = p.z;
      let camDist = targetDist;
      const nav = this.mapId === 'school' ? this.world.navGrid : null;
      if (nav && p.inClaireRoom === 'none') {
        const steps = 14;
        for (let i = 1; i <= steps; i++) {
          const d = (i / steps) * targetDist;
          const sx = pivotX - _tmpTarget.x * d;
          const sz = pivotZ - _tmpTarget.z * d;
          if (nav.isTallBlocker(sx, sz)) {
            camDist = Math.max(0.55, d - 0.24);
            break;
          }
        }
      }

      const camX = pivotX - _tmpTarget.x * camDist;
      const camY = THREE.MathUtils.clamp(
        pivotY + (isShowcaseDance ? 0.18 : 0.34),
        p.y + 0.65,
        p.y + 2.8,
      );
      const camZ = pivotZ - _tmpTarget.z * camDist;
      p.camera.position.set(camX, camY, camZ);
      p.camera.lookAt(pivotX, pivotY, pivotZ);
    } else if (useThirdPerson) {
      // Collision-safe over-the-shoulder 3rd-person camera behind player
      const targetDist = 2.45;
      const pivotX = p.x + cosY * 0.26; // slight right-shoulder offset
      const pivotY = p.eyeY + 0.16;
      const pivotZ = p.z - sinY * 0.26;

      let camDist = targetDist;
      const nav = this.mapId === 'school' ? this.world.navGrid : null;
      if (nav && p.inClaireRoom === 'none') {
        const steps = 14;
        for (let i = 1; i <= steps; i++) {
          const d = (i / steps) * targetDist;
          const sx = pivotX - _tmpDir.x * d;
          const sz = pivotZ - _tmpDir.z * d;
          if (nav.isTallBlocker(sx, sz)) {
            camDist = Math.max(0.45, d - 0.24);
            break;
          }
        }
      }

      const groundY =
        this.mapId === 'danger_forest' && this.forestWorld
          ? this.forestWorld.sampleFloorHeight(pivotX - _tmpDir.x * camDist, pivotZ - _tmpDir.z * camDist)
          : p.inClaireRoom !== 'none' && this.world.claireRoom
            ? this.world.claireRoom.getFloorHeight(p.x, p.z, p.inClaireRoom)
            : p.y;
      const camX = pivotX - _tmpDir.x * camDist;
      const camY = THREE.MathUtils.clamp(
        pivotY - _tmpDir.y * camDist + 0.22,
        groundY + 0.55,
        groundY + 3.4,
      );
      const camZ = pivotZ - _tmpDir.z * camDist;
      p.camera.position.set(camX, camY, camZ);
      p.camera.rotation.set(p.pitch, p.yaw, 0);
    } else if (!useThirdPerson && p.posture === 'hiding_locker' && p.hidingId) {
      // Position the 1P camera right behind the real 3D slatted locker vent opening
      // while keeping the player body (p.x, p.z) tucked safely inside the cabinet for 3P/others.
      const lock = this.world.schoolLockers.find((l) => l.id === p.hidingId);
      if (lock) {
        const peekBackF = lock.doorFrontF - 0.042 - 0.19;
        const peekX = lock.doorX + lock.nx * peekBackF;
        const peekZ = lock.doorZ + lock.nz * peekBackF;
        const blend =
          p.lockerSeqPhase === 'inside'
            ? 1
            : p.lockerSeqPhase === 'entering'
              ? THREE.MathUtils.clamp((p.lockerSeqTimer - 0.56) / 0.24, 0, 1)
              : p.lockerSeqPhase === 'exiting'
                ? 1 - THREE.MathUtils.clamp(p.lockerSeqTimer / 0.2, 0, 1)
                : 0;
        const camX = THREE.MathUtils.lerp(p.x, peekX, blend);
        const camZ = THREE.MathUtils.lerp(p.z, peekZ, blend);
        const camY = THREE.MathUtils.lerp(p.eyeY + bobOffset, lock.peekEyeY, blend);
        p.camera.position.set(camX, camY, camZ);
        p.camera.rotation.set(p.pitch, p.yaw, 0);
      } else {
        p.camera.position.set(p.x, p.eyeY + bobOffset, p.z);
        p.camera.rotation.set(p.pitch, p.yaw, 0);
      }
    } else {
      p.camera.position.set(p.x, p.eyeY + bobOffset, p.z);
      p.camera.rotation.set(p.pitch, p.yaw, 0);
    }

    const mods = getCharacterModifiers(p.characterId);
    const active =
      this.isSlotActiveInMatch(p.slot) && p.flashlightOn && p.battery > 0 && p.posture !== 'downed';
    p.flashlight.visible = true;
    p.flashlight.distance = BASE_FLASHLIGHT_DISTANCE * mods.flashlightRangeMult;
    if (active) {
      const isSealedInside = p.posture === 'hiding_locker' && p.lockerSeqPhase === 'inside';
      const insideLock = isSealedInside && p.hidingId
        ? this.world.schoolLockers.find((l) => l.id === p.hidingId)
        : undefined;
      const originX = insideLock
        ? insideLock.doorX + insideLock.nx * 0.04
        : useThirdPerson
          ? p.x + cosY * 0.22 - sinY * 0.35
          : p.x;
      const originY = insideLock
        ? insideLock.peekEyeY - 0.08
        : useThirdPerson
          ? Math.max(0.65, p.eyeY - 0.35)
          : p.eyeY + bobOffset - 0.1;
      const originZ = insideLock
        ? insideLock.doorZ + insideLock.nz * 0.04
        : useThirdPerson
          ? p.z - sinY * 0.22 - cosY * 0.35
          : p.z;
      p.flashlight.position.set(originX, originY, originZ);
      _tmpTarget.copy(p.flashlight.position).addScaledVector(_tmpDir, 7);
      p.flashlightTarget.position.copy(_tmpTarget);
      const lowFactor = p.battery < 20 ? 0.5 + 0.5 * Math.sin(this.totalTime * 22) : 1;
      p.flashlight.intensity =
        BASE_FLASHLIGHT_INTENSITY *
        mods.flashlightIntensityMult *
        (isSealedInside ? 0.45 : p.posture === 'hiding_locker' ? 0.65 : 1) *
        lowFactor;
    } else {
      p.flashlight.intensity = 0;
    }
  }

  private handlePlayerInteractions(
    p: PlayerRuntime,
    inp: ReturnType<InputManager['poll']>[0],
    partner: PlayerRuntime | null,
    dt: number,
  ): void {
    const badge = getInteractBadge(p.slot, this.mode, inp.deviceKind);

    // 0. Claire's Room Green Door Enter / Exit portals
    const room = this.world.claireRoom;
    if (p.claireTransitionPhase === 'none' && p.claireEnterSeqTimer <= 0) {
      if (p.inClaireRoom === 'none') {
        const ringX = SCHOOL_CLAIRE_DOOR_POS.x - 0.8;
        const ringZ = SCHOOL_CLAIRE_DOOR_POS.z;
        const distRing = Math.hypot(p.x - ringX, p.z - ringZ);
        const distClaireDoor = Math.hypot(
          p.x - SCHOOL_CLAIRE_DOOR_POS.x,
          p.z - SCHOOL_CLAIRE_DOOR_POS.z,
        );
        if (distRing < 1.12 || distClaireDoor < 2.85) {
          if (!room) {
            p.prompt = {
              keyBadge: '...',
              text: 'Загрузка комнаты Клэр...',
              accent: 'cyan',
            };
            return;
          }
          // Auto-trigger door-open & run-in cutscene as soon as player steps into the green circle!
          if (distRing < 1.05 && p.claireDoorCooldown <= 0 && p.posture !== 'downed') {
            this.beginClaireDoorCutscene(p);
            return;
          }
          p.prompt = {
            keyBadge: badge,
            text: 'Войти в комнату Клэр',
            accent: 'cyan',
          };
          if (inp.interactJustPressed && p.posture !== 'downed') {
            this.beginClaireDoorCutscene(p);
          }
          return;
        }
      } else if (room) {
        const doorPos = p.inClaireRoom === 'good' ? room.goodDoorPos : room.badDoorPos;
        const distExitDoor = Math.hypot(p.x - doorPos.x, p.z - doorPos.z);
        if (distExitDoor < 3.6) {
          p.prompt = {
            keyBadge: badge,
            text:
              p.inClaireRoom === 'bad'
                ? 'СБЕЖАТЬ В ШКОЛУ!'
                : 'Выйти обратно в школу',
            accent: p.inClaireRoom === 'bad' ? 'red' : 'cyan',
          };
          if (inp.interactJustPressed) {
            this.beginClaireTransition(p, 'none', 'exit');
          }
          return;
        }
        // Inside Claire's room skip school exams/lockers/gate interactions
        return;
      }
    } else if (p.inClaireRoom !== 'none' || p.claireEnterSeqTimer > 0) {
      return;
    }

    // 0b. If detained inside a locked classroom, interact directly with the locked door!
    if (p.posture === 'detention' && p.detentionRoomId) {
      const room = DETENTION_ROOMS[p.detentionRoomId];
      if (!this.detentionLocked[room.teacherId]) {
        p.posture = 'normal';
        p.detentionRoomId = null;
        p.doorLockpickActive = false;
        p.downedSkillCheck = null;
      } else {
        const distDoor = Math.hypot(p.x - room.doorX, p.z - room.doorZ);
        if (distDoor < 3.4) {
          if (p.keys > 0) {
            p.prompt = {
              keyBadge: badge,
              text: `Открыть дверь «${room.roomName}» ключом`,
              accent: 'yellow',
            };
            if (inp.interactJustPressed) {
              p.keys = Math.max(0, p.keys - 1);
              this.unlockDetentionDoor(room.teacherId, p, 'key');
            }
          } else {
            p.prompt = {
              keyBadge: badge,
              text: `Взломать замок двери «${room.roomName}»`,
              accent: 'red',
            };
            if (inp.interactJustPressed) {
              p.doorLockpickActive = true;
              p.downedSkillCheck = this.createInitialSkillCheck();
              this.audioForSlot(p.slot).playSkillCheckWarn();
              this.emitHud(true);
            }
          }
          return;
        }
        p.prompt = {
          keyBadge: '!',
          text: `Подойдите к запертой двери «${room.roomName}»`,
          accent: 'red',
        };
        return;
      }
    }

    // 0c. Rescue teammate locked inside a detention classroom (from outside)
    for (const room of DETENTION_ROOM_LIST) {
      if (!this.detentionLocked[room.teacherId]) continue;
      const distDoor = Math.hypot(p.x - room.doorX, p.z - room.doorZ);
      if (distDoor < 3.2) {
        if (p.keys > 0) {
          p.prompt = {
            keyBadge: badge,
            text: `Открыть «${room.roomName}» ключом (спасти)`,
            accent: 'yellow',
          };
          if (inp.interactJustPressed) {
            p.keys = Math.max(0, p.keys - 1);
            this.unlockDetentionDoor(room.teacherId, p, 'key');
          }
        } else {
          p.prompt = {
            keyBadge: badge,
            text: `Короткий тест — открыть «${room.roomName}»`,
            accent: room.subject === 'math' ? 'red' : room.subject === 'science' ? 'yellow' : 'cyan',
          };
          if (inp.interactJustPressed) {
            this.openMiniGameQuiz(p, {
              examId: `rescue_${room.teacherId}`,
              roomLabel: room.roomName,
              subject: room.subject,
              quizKind: 'detention_rescue',
              rescueRoomId: room.teacherId,
            });
          }
        }
        return;
      }
    }

    // 1. Rescue downed partner (legacy fallback)
    if (partner && partner.posture === 'downed' && partner.inClaireRoom === 'none') {
      const dist = Math.hypot(partner.x - p.x, partner.z - p.z);
      if (dist < 2.2 && Math.abs(partner.y - p.y) < 1.85) {
        if (inp.interactHeld) {
          partner.rescueProgress = Math.min(1, partner.rescueProgress + dt / RESCUE_HOLD_SECONDS);
          if (partner.rescueProgress >= 1) {
            partner.posture = 'normal';
            partner.rescueProgress = 0;
            partner.downedSkillCheck = null;
            partner.downedTimer = 0;
            partner.hearts = 1;
            partner.heartRegenTimer = HEART_REGEN_SECONDS;
            partner.regenBoostTimer = 0;
            partner.invulnTimer = HIT_INVULN_SECONDS;
            partner.speedBoostTimer = 1.2;
            partner.stamina = 70;
            partner.staminaExhausted = false;
            partner.staminaRegenDelay = 0;
            this.rescuesCount++;
            this.audioForSlot(p.slot).playTapeRip();
            this.input.vibrate(p.slot, 0.4, 0.3, 180);
            this.input.vibrate(partner.slot, 0.3, 0.4, 220);
            this.showToast('Напарник спасён!', 2.2);
          }
        } else {
          partner.rescueProgress = Math.max(0, partner.rescueProgress - dt * 0.5);
        }
        p.prompt = {
          keyBadge: badge,
          text: 'Удерживайте — отклеить скотч',
          accent: 'red',
          holdProgress: partner.rescueProgress,
        };
        return;
      }
    }

    // 2. Exam sheets ("F") -> opens Quick Quiz mini-game
    for (let idx = 0; idx < this.world.exams.length; idx++) {
      const ex = this.world.exams[idx];
      if (ex.collected) continue;
      const dist = Math.hypot(ex.mesh.position.x - p.x, ex.mesh.position.z - p.z);
      if (dist < 2.4 && Math.abs(ex.mesh.position.y - (p.y + 0.9)) < 1.8) {
        const cooldown = this.examCooldowns.get(ex.id) ?? 0;
        if (cooldown > 0) {
          p.prompt = {
            keyBadge: '!',
            text: `Повтор через ${cooldown.toFixed(1)}с`,
            accent: 'red',
          };
          return;
        }
        if (partner?.examQuiz?.examId === ex.id) {
          p.prompt = {
            keyBadge: '…',
            text: 'Напарник решает тест',
            accent: 'white',
          };
          return;
        }
        const subjMeta = EXAM_SUBJECT_META[ex.subject];
        const effectHint =
          ex.subject === 'math'
            ? 'ошибка злит Miss Circle'
            : ex.subject === 'science'
              ? 'ошибка злит Miss Bloomie'
              : 'ошибка злит Miss Thavel';
        p.prompt = {
          keyBadge: badge,
          text: `${subjMeta.label} · ${effectHint}`,
          accent: ex.subject === 'math' ? 'red' : ex.subject === 'science' ? 'yellow' : 'cyan',
        };
        if (inp.interactJustPressed) {
          this.openMiniGameQuiz(p, {
            examId: ex.id,
            roomLabel: ex.roomLabel,
            subject: ex.subject,
            quizKind: 'exam',
          });
        }
        return;
      }
    }

    // 3. Batteries
    for (const b of this.world.batteries) {
      if (b.collected) continue;
      const dist = Math.hypot(b.mesh.position.x - p.x, b.mesh.position.z - p.z);
      if (dist < 1.95 && Math.abs(b.mesh.position.y - (p.y + 0.65)) < 1.8) {
        p.prompt = { keyBadge: badge, text: 'Взять батарейку (+45%)', accent: 'yellow' };
        if (inp.interactJustPressed) {
          b.collected = true;
          b.mesh.visible = false;
          p.interactAnim = 1.0;
          p.battery = Math.min(100, p.battery + 45);
          this.batteriesCollected++;
          this.audioForSlot(p.slot).playBatteryPickup();
        }
        return;
      }
    }

    const mods = getCharacterModifiers(p.characterId);

    // 4. Crumpled paper ball pickups
    if (p.paperBalls < mods.paperBallsMax) {
      for (const pp of this.world.paperPickups) {
        if (pp.collected) continue;
        const dist = Math.hypot(pp.mesh.position.x - p.x, pp.mesh.position.z - p.z);
        if (dist < 1.95 && Math.abs(pp.mesh.position.y - (p.y + 0.65)) < 1.8) {
          p.prompt = { keyBadge: badge, text: 'Подобрать бумажку (+1)', accent: 'white' };
          if (inp.interactJustPressed) {
            pp.collected = true;
            pp.mesh.visible = false;
            p.interactAnim = 1.0;
            p.paperBalls = Math.min(mods.paperBallsMax, p.paperBalls + 1);
            this.audioForSlot(p.slot).playPaperToss();
          }
          return;
        }
      }
    }

    // 4b. Rare Oreo Cookie Pack pickups (Staff Room & Cafeteria)
    if (p.oreoPacks < 2) {
      for (const op of this.world.oreoPickups) {
        if (op.collected) continue;
        const dist = Math.hypot(op.mesh.position.x - p.x, op.mesh.position.z - p.z);
        if (dist < 2.05 && Math.abs(op.mesh.position.y - (p.y + 0.65)) < 1.8) {
          p.prompt = { keyBadge: badge, text: 'Взять печенье Oreo', accent: 'cyan' };
          if (inp.interactJustPressed) {
            op.collected = true;
            op.mesh.visible = false;
            p.interactAnim = 1.0;
            p.oreoPacks = Math.min(2, p.oreoPacks + 1);
            this.audioForSlot(p.slot).playOreoPickup();
            const oreoThrowKey =
              inp.deviceKind !== 'keyboard' ? 'D-Pad ↓' : p.slot === 0 ? 'X' : 'N';
            this.showToast(
              `Печенье Oreo взято! Бросьте (${oreoThrowKey}) в Miss Circle, чтобы отвлечь её.`,
              3.4,
            );
          }
          return;
        }
      }
    }

    // 4c. Golden School Key pickups (open locked detention classroom doors instantly!)
    if (p.keys < MAX_PLAYER_KEYS) {
      for (const kp of this.world.keyPickups) {
        if (kp.collected) continue;
        const dist = Math.hypot(kp.mesh.position.x - p.x, kp.mesh.position.z - p.z);
        if (dist < 2.05 && Math.abs(kp.mesh.position.y - (p.y + 0.65)) < 1.8) {
          p.prompt = { keyBadge: badge, text: 'Взять ключ от кабинета', accent: 'yellow' };
          if (inp.interactJustPressed) {
            kp.collected = true;
            kp.mesh.visible = false;
            p.interactAnim = 1.0;
            p.keys = Math.min(MAX_PLAYER_KEYS, p.keys + 1);
            this.audioForSlot(p.slot).playKeyPickup();
            this.showToast(
              `Ключ от класса найден! (${p.keys}/${MAX_PLAYER_KEYS}) — открывает дверь отработки.`,
              3.2,
            );
          }
          return;
        }
      }
    }

    // 4d. Chalk Smoke Bomb pickups
    if (p.smokeBombs < CHALK_SMOKE_MAX) {
      for (const sp of this.smokePickups) {
        if (sp.collected) continue;
        const dist = Math.hypot(sp.x - p.x, sp.z - p.z);
        if (dist < 2.1 && Math.abs(sp.y - (p.y + 0.65)) < 1.8) {
          p.prompt = { keyBadge: badge, text: 'Взять меловую шашку', accent: 'white' };
          if (inp.interactJustPressed) {
            sp.collected = true;
            sp.mesh.visible = false;
            p.interactAnim = 1.0;
            p.smokeBombs = Math.min(CHALK_SMOKE_MAX, p.smokeBombs + 1);
            this.audioForSlot(p.slot).playPaperToss();
            const smokeKey = inp.deviceKind !== 'keyboard' ? '—' : p.slot === 0 ? 'Z' : ',';
            this.showToast(
              `Меловая шашка взята (${p.smokeBombs}/${CHALK_SMOKE_MAX}). Бросок: ${smokeKey}`,
              3.0,
            );
          }
          return;
        }
      }
    }

    // 4e. Active wing Breaker Switch (manual power restoration)
    if (this.schoolEvent.kind === 'breaker' && this.schoolEvent.wing) {
      const brk = getBreakerForWing(this.schoolEvent.wing);
      if (brk && Math.hypot(brk.x - p.x, brk.z - p.z) < 2.6 && p.y < 1.8) {
        if (inp.interactHeld) {
          p.breakerHoldTimer += dt;
          p.interactAnim = Math.max(p.interactAnim, 0.35);
          if (p.breakerHoldTimer >= BREAKER_HOLD_DURATION) {
            p.breakerHoldTimer = 0;
            this.schoolEvent = resetBreakerEvent(this.schoolEvent);
            this.breakersReset += 1;
            this.audioForSlot(p.slot).playBreakerReset();
            this.showToast(`Питание восстановлено (${WING_NAMES[brk.wing]})!`, 3.2);
          }
        } else {
          p.breakerHoldTimer = Math.max(0, p.breakerHoldTimer - dt * 1.5);
        }
        p.prompt = {
          keyBadge: badge,
          text: `${brk.label} — удерж. для сброса`,
          accent: 'yellow',
          holdProgress: Math.min(1, p.breakerHoldTimer / BREAKER_HOLD_DURATION),
        };
        return;
      }
    }
    p.breakerHoldTimer = 0;

    // 5. 2P Co-op Exit Gate Side Lever Switches (ground floor only)
    if (this.mode === '2p' && !this.gateUnlocked && p.y < 1.6) {
      for (const sw of this.gateSwitches) {
        const dist = Math.hypot(sw.x - p.x, sw.z - p.z);
        if (dist < 2.35) {
          if (this.examsCollected < EXAMS.length) {
            p.prompt = {
              keyBadge: '!',
              text: `${sw.label}: соберите все тесты (${this.examsCollected}/${EXAMS.length})`,
              accent: 'red',
            };
            return;
          }
          if (sw.active) {
            if (inp.interactHeld) {
              sw.heldThisFrame = true;
              sw.latchRemaining = GATE_SWITCH_LATCH_SEC;
              p.interactAnim = Math.max(p.interactAnim, 0.35);
            }
            p.prompt = {
              keyBadge: badge,
              text: `${sw.label} включён (${Math.ceil(sw.latchRemaining)}с) — нужен второй`,
              accent: 'cyan',
              holdProgress: sw.latchRemaining / GATE_SWITCH_LATCH_SEC,
            };
            return;
          }
          if (inp.interactHeld) {
            sw.heldThisFrame = true;
            p.interactAnim = Math.max(p.interactAnim, 0.5);
            sw.progress = Math.min(1, sw.progress + dt / GATE_SWITCH_HOLD_SEC);
            if (sw.progress >= 1) {
              sw.active = true;
              sw.latchRemaining = GATE_SWITCH_LATCH_SEC;
              this.audioForSlot(p.slot).playFlashlightClick(true);
              this.input.vibrate(p.slot, 0.4, 0.5, 160);
              const allActive = this.gateSwitches.every((item) => item.active);
              if (!allActive) {
                this.showToast(`${sw.label} активирован! Включите второй рычаг у ворот!`, 2.6);
              }
            }
          }
          p.prompt = {
            keyBadge: badge,
            text: `Удерживайте — ${sw.label} ворот`,
            accent: 'yellow',
            holdProgress: sw.progress,
          };
          return;
        }
      }
    }

    // 6. Real FPESchool.glb hiding lockers (ground floor only)
    // Must stand RIGHT UP CLOSE directly in front of the highlighted locker; prompt is a 3D world sprite (NOT HUD!)
    if (p.y < 1.6) {
      for (const lock of this.world.schoolLockers) {
        const dx = p.x - lock.doorX;
        const dz = p.z - lock.doorZ;
        const forwardDist = dx * lock.nx + dz * lock.nz;
        const lateralDist = Math.abs(-dx * lock.nz + dz * lock.nx);
        if (forwardDist >= -0.05 && forwardDist <= 0.96 && lateralDist <= 0.56) {
          const alreadyUsed = this.players.some(
            (pl, idx) =>
              (idx === 0 || this.mode === '2p') &&
              pl.hidingId === lock.id &&
              pl.posture === 'hiding_locker',
          );
          if (!alreadyUsed) {
            if (inp.interactJustPressed) {
              this.startEnterLocker(p, lock, false);
            }
            return;
          }
        }
      }
    }

    // 7. Hideable desks (ground floor only)
    if (p.y < 1.6) {
      for (const d of DESKS) {
        if (!d.hideable) continue;
        const dist = Math.hypot(d.x - p.x, d.z - p.z);
        if (dist < Math.max(d.w, d.d) * 0.5 + 1.1) {
          const alreadyUsed = this.players.some(
            (pl, idx) => (idx === 0 || this.mode === '2p') && pl.hidingId === d.id && pl.posture === 'hiding_desk',
          );
          if (!alreadyUsed) {
            p.prompt = { keyBadge: badge, text: 'Спрятаться под парту', accent: 'yellow' };
            if (inp.interactJustPressed) {
              p.savedPos = { x: p.x, z: p.z, yaw: p.yaw };
              p.x = d.x;
              p.z = d.z;
              p.posture = 'hiding_desk';
              p.hidingId = d.id;
              p.hideTransitionTimer = BASE_HIDE_TRANSITION / mods.hideSpeedMult;
              p.interactAnim = 1.0;
              p.tabletOpen = false;
              this.audioForSlot(p.slot).playFootstep('crouch', {
                speed: 2.1,
                noiseMult: mods.noiseMult,
                surface: this.getPlayerSurface(p),
              });
            }
            return;
          }
        }
      }
    }

    // 8. Warning prompt when blocked by a door locked by Miss Bloomie (ground floor only)
    if (!p.prompt && p.y < 1.6 && this.doorLocks.size > 0) {
      for (const [door, remaining] of this.doorLocks.entries()) {
        if (remaining <= 0) continue;
        const dist = Math.hypot(door.doorCx - p.x, door.doorCz - p.z);
        if (dist < 1.85) {
          p.prompt = {
            keyBadge: '!',
            text: `Дверь закрыта Miss Bloomie (${Math.ceil(remaining)}с) — ищите обход`,
            accent: 'red',
          };
          return;
        }
      }
    }
  }

  private startEnterLocker(
    p: PlayerRuntime,
    lock: BuiltSchoolScene['schoolLockers'][number],
    isOnline: boolean,
  ): void {
    const mods = getCharacterModifiers(p.characterId);
    p.savedPos = { x: lock.standX, z: lock.standZ, yaw: lock.facingYaw + Math.PI };
    p.lockerEnterStart = { x: p.x, z: p.z, yaw: p.yaw };
    p.lockerSeqPhase = 'entering';
    p.lockerSeqTimer = 0;
    p.lockerDoorOpen = true;
    p.lockerSlatsAlpha = 0;
    p.vx = 0;
    p.vz = 0;
    p.moveSpeed = 0;
    p.sprinting = false;
    p.crouchToggled = false;
    p.pitch = 0;
    p.posture = 'hiding_locker';
    p.hidingId = lock.id;
    p.hideTransitionTimer = 0.88 / mods.hideSpeedMult;
    p.interactAnim = 1.0;
    p.tabletOpen = false;
    if (isOnline) {
      this.pendingOnlineNoiseRadius = Math.max(this.pendingOnlineNoiseRadius, 9.5 * mods.noiseMult);
      this.mpClient.sendPlayerAction({
        kind: 'hide_enter',
        hideType: 'locker',
        hidingId: lock.id,
      });
    } else {
      this.audioForSlot(p.slot).playLockerDoor(true);
      this.notifyNoise(lock.standX, lock.standZ, 9.5 * mods.noiseMult, false, 'locker');
    }
  }

  private startExitLocker(p: PlayerRuntime): void {
    const mods = getCharacterModifiers(p.characterId);
    p.lockerSeqPhase = 'exiting';
    p.lockerSeqTimer = 0;
    p.lockerDoorOpen = true;
    p.lockerSlatsAlpha = 0;
    p.hideTransitionTimer = 0.65 / mods.hideSpeedMult;
    p.interactAnim = 0.9;
    this.audioForSlot(p.slot).playLockerDoor(false);
  }

  private updateLockerSequence(
    p: PlayerRuntime,
    inp: ReturnType<InputManager['poll']>[0],
    dt: number,
    isOnline: boolean,
  ): void {
    const mods = getCharacterModifiers(p.characterId);
    const lock = this.world.schoolLockers.find((l) => l.id === p.hidingId);
    if (!lock) {
      p.posture = 'normal';
      p.hidingId = null;
      p.lockerSeqPhase = 'none';
      p.lockerDoorOpen = false;
      p.lockerSlatsAlpha = 0;
      return;
    }

    const speedScale = mods.hideSpeedMult;
    const outYaw = lock.facingYaw + Math.PI;
    const inYaw = lock.facingYaw;

    if (p.lockerSeqPhase === 'entering') {
      p.lockerSeqTimer += dt * speedScale;
      const t = p.lockerSeqTimer;
      p.lockerSlatsAlpha = 0;

      if (t < 0.24) {
        // Phase 1: swing door open & step to threshold facing into the cabinet
        const u = Math.min(1, t / 0.24);
        const e = 1 - Math.pow(1 - u, 3);
        p.lockerDoorOpen = true;
        p.x = THREE.MathUtils.lerp(p.lockerEnterStart.x, lock.standX, e);
        p.z = THREE.MathUtils.lerp(p.lockerEnterStart.z, lock.standZ, e);
        p.yaw = p.lockerEnterStart.yaw + normalizeAngle(inYaw - p.lockerEnterStart.yaw) * e;
        p.pitch = THREE.MathUtils.damp(p.pitch, -0.02, 10, dt);
        p.eyeY = THREE.MathUtils.damp(p.eyeY, 1.62, 10, dt);
        p.moveSpeed = 1.9;
        p.bobPhase += dt * 8.0;
        p.interactAnim = 0.88;
        p.stepTimer -= dt;
        if (p.stepTimer <= 0) {
          p.stepTimer = 0.36 / speedScale;
          this.audioForSlot(p.slot).playFootstep('walk', {
            speed: p.moveSpeed * speedScale,
            noiseMult: mods.noiseMult,
            surface: 'locker',
          });
        }
      } else if (t < 0.58) {
        // Phase 2: walk smoothly into the dark locker interior
        const u = Math.min(1, (t - 0.24) / 0.34);
        const e = u * u * (3 - 2 * u);
        p.lockerDoorOpen = true;
        p.x = THREE.MathUtils.lerp(lock.standX, lock.insideX, e);
        p.z = THREE.MathUtils.lerp(lock.standZ, lock.insideZ, e);
        p.moveSpeed = 2.1;
        p.bobPhase += dt * 8.8;
        p.stepTimer -= dt;
        if (p.stepTimer <= 0) {
          p.stepTimer = 0.34 / speedScale;
          this.audioForSlot(p.slot).playFootstep('walk', {
            speed: p.moveSpeed * speedScale,
            noiseMult: mods.noiseMult,
            surface: 'locker',
          });
        }
        p.eyeY = THREE.MathUtils.damp(p.eyeY, 1.54, 10, dt);
        if (t < 0.48) {
          p.yaw = inYaw;
        } else {
          const tu = Math.min(1, (t - 0.48) / 0.22);
          const te = tu * tu * (3 - 2 * tu);
          p.yaw = inYaw + normalizeAngle(outYaw - inYaw) * te;
        }
      } else if (t < 0.86) {
        // Phase 3: finish turning toward the corridor & pull steel door shut
        const tu = Math.min(1, (t - 0.48) / 0.22);
        const te = tu * tu * (3 - 2 * tu);
        p.x = lock.insideX;
        p.z = lock.insideZ;
        p.moveSpeed = 0;
        p.yaw = inYaw + normalizeAngle(outYaw - inYaw) * te;
        p.pitch = THREE.MathUtils.damp(p.pitch, 0, 10, dt);
        p.eyeY = THREE.MathUtils.damp(p.eyeY, lock.peekEyeY, 10, dt);
        p.lockerDoorOpen = t < 0.62;
        p.lockerSlatsAlpha = 0;
      } else {
        p.x = lock.insideX;
        p.z = lock.insideZ;
        p.yaw = outYaw;
        p.moveSpeed = 0;
        p.lockerDoorOpen = false;
        p.lockerSeqPhase = 'inside';
        p.lockerSeqTimer = 0;
      }
      p.prompt = null;
      return;
    }

    if (p.lockerSeqPhase === 'exiting') {
      p.lockerSeqTimer += dt * speedScale;
      const t = p.lockerSeqTimer;
      p.lockerDoorOpen = true;
      p.lockerSlatsAlpha = THREE.MathUtils.damp(p.lockerSlatsAlpha, 0, 18, dt);

      if (t < 0.2) {
        // Phase 1: push steel door wide open before stepping out
        p.x = lock.insideX;
        p.z = lock.insideZ;
        p.yaw = p.yaw + normalizeAngle(outYaw - p.yaw) * Math.min(1, dt * 12);
        p.pitch = THREE.MathUtils.damp(p.pitch, 0, 10, dt);
        p.eyeY = THREE.MathUtils.damp(p.eyeY, 1.52, 10, dt);
        p.moveSpeed = 0;
        p.interactAnim = 0.85;
      } else if (t < 0.56) {
        // Phase 2: step out of cabinet into corridor
        const u = Math.min(1, (t - 0.2) / 0.36);
        const e = u * u * (3 - 2 * u);
        p.x = THREE.MathUtils.lerp(lock.insideX, lock.standX, e);
        p.z = THREE.MathUtils.lerp(lock.insideZ, lock.standZ, e);
        p.yaw = outYaw;
        p.eyeY = THREE.MathUtils.damp(p.eyeY, 1.66, 10, dt);
        p.moveSpeed = 2.35;
        p.bobPhase += dt * 9.5;
        p.stepTimer -= dt;
        if (p.stepTimer <= 0) {
          p.stepTimer = 0.32 / speedScale;
          this.audioForSlot(p.slot).playFootstep('walk', {
            speed: p.moveSpeed * speedScale,
            noiseMult: mods.noiseMult,
            surface: 'locker',
          });
        }
      } else {
        // Finish exiting; leave door swinging open briefly behind player before it latches shut
        lock.keepOpenTimer = 0.3;
        p.x = lock.standX;
        p.z = lock.standZ;
        p.yaw = outYaw;
        p.moveSpeed = 0;
        p.posture = 'normal';
        p.hidingId = null;
        p.lockerSeqPhase = 'none';
        p.lockerSeqTimer = 0;
        p.lockerDoorOpen = false;
        p.lockerSlatsAlpha = 0;
        p.hideTransitionTimer = 0.14;
        if (isOnline) {
          this.pendingOnlineNoiseRadius = Math.max(this.pendingOnlineNoiseRadius, 7.5 * mods.noiseMult);
          this.mpClient.sendPlayerAction({ kind: 'hide_exit' });
        } else {
          this.notifyNoise(p.x, p.z, 7.5 * mods.noiseMult);
        }
      }
      p.prompt = null;
      return;
    }

    // Phase: inside (door closed, player peeking through vent slats in 1P or watching from hallway in 3P)
    p.x = lock.insideX;
    p.z = lock.insideZ;
    p.moveSpeed = 0;
    p.lockerDoorOpen = false;
    const diff = normalizeAngle(p.yaw - outYaw);
    const maxPeekYaw = this.cameraView === '3p' ? 1.06 : 0.72;
    p.yaw = outYaw + THREE.MathUtils.clamp(diff, -maxPeekYaw, maxPeekYaw);
    p.pitch = THREE.MathUtils.clamp(p.pitch, -0.44, 0.44);
    p.eyeY = THREE.MathUtils.damp(p.eyeY, lock.peekEyeY, 10 * speedScale, dt);
    p.lockerSlatsAlpha = 0;

    const badge = getInteractBadge(p.slot, this.mode, inp.deviceKind);
    p.prompt = { keyBadge: badge, text: 'Выйти из шкафчика', accent: 'cyan' };

    if (inp.interactJustPressed && !p.tabletOpen) {
      this.startExitLocker(p);
    }
  }

  private updateLockerDoors(dt: number): void {
    const lockers = this.world.schoolLockers;
    if (lockers.length === 0) return;

    const openIds = new Set<string>();
    for (let i = 0; i < MAX_PLAYERS; i++) {
      if (!this.isSlotActiveInMatch(i)) continue;
      const pl = this.players[i];
      if (pl.hidingId && pl.lockerDoorOpen && pl.inClaireRoom === 'none') {
        openIds.add(pl.hidingId);
      }
    }

    for (let i = 0; i < lockers.length; i++) {
      const lock = lockers[i];
      if (lock.keepOpenTimer > 0) {
        lock.keepOpenTimer = Math.max(0, lock.keepOpenTimer - dt);
      }
      const shouldOpen = openIds.has(lock.id) || lock.keepOpenTimer > 0;
      lock.targetDoorAngle = shouldOpen ? lock.openAngle : 0;
      const dampRate = shouldOpen ? 10.5 : 11.5;
      lock.doorAngle = THREE.MathUtils.damp(lock.doorAngle, lock.targetDoorAngle, dampRate, dt);
      if (!shouldOpen && lock.doorAngle < 0.008) lock.doorAngle = 0;
      if (shouldOpen && Math.abs(lock.doorAngle - lock.openAngle) < 0.008) {
        lock.doorAngle = lock.openAngle;
      }
      lock.wasDoorOpen = shouldOpen;
      lock.doorPivot.rotation.y = lock.openSign * lock.doorAngle;
    }
  }

  private exitHiding(p: PlayerRuntime): void {
    const mods = getCharacterModifiers(p.characterId);
    const wasLocker = p.posture === 'hiding_locker';
    if (wasLocker) {
      this.startExitLocker(p);
      return;
    }
    p.x = p.savedPos.x;
    p.z = p.savedPos.z;
    p.posture = 'normal';
    p.hidingId = null;
    p.lockerSeqPhase = 'none';
    p.lockerSeqTimer = 0;
    p.lockerDoorOpen = false;
    p.lockerSlatsAlpha = 0;
    p.hideTransitionTimer = BASE_HIDE_TRANSITION / mods.hideSpeedMult;
    p.interactAnim = 0.85;
  }

  private openMiniGameQuiz(
    p: PlayerRuntime,
    opts: {
      examId: string;
      roomLabel: string;
      subject: ExamSubject;
      quizKind: 'exam' | 'detention_rescue';
      rescueRoomId?: DetentionTeacherId;
    },
  ): void {
    // Only one test open at a time so world pause stays clean
    if (this.players.some((pl) => pl.examQuiz !== null)) return;
    this.testsTakenInRun += 1;
    const prevKind = this.lastQuizKindBySubject[opts.subject] ?? null;
    const generated = generateExamMiniGame(opts.subject, this.testsTakenInRun, prevKind);
    this.lastQuizKindBySubject[opts.subject] = generated.miniGameKind;
    this.activeQuizSolutions.set(p.slot, generated.solution);

    p.vx = 0;
    p.vz = 0;
    p.moveSpeed = 0;
    p.sprinting = false;
    p.tabletOpen = false;
    p.examQuiz = {
      examId: opts.examId,
      roomLabel: opts.roomLabel,
      subject: opts.subject,
      miniGameKind: generated.miniGameKind,
      pageCondition: generated.pageCondition,
      blotCorner: generated.blotCorner,
      tiltDeg: generated.tiltDeg,
      payload: generated.payload,
      question: generated.question,
      options: generated.options,
      correctIndex: generated.correctIndex,
      selectedIndex: 0,
      timeLeft: generated.maxTime,
      maxTime: generated.maxTime,
      cursorMoved: false,
      failedReason: null,
      failedFlash: 0,
      quizKind: opts.quizKind,
      rescueRoomId: opts.rescueRoomId,
    };
    this.pausedByQuiz = {
      slot: p.slot,
      name: p.name,
      subject: opts.subject,
      roomLabel: opts.roomLabel,
    };
    this.input.exitPointerLock();
    this.audio.playCctvSwitch();
    this.emitHud(true);
  }

  private finishCloseExamQuiz(p: PlayerRuntime): void {
    p.examQuiz = null;
    this.activeQuizSolutions.delete(p.slot);
    if (!this.players.some((pl) => pl.examQuiz !== null)) {
      this.pausedByQuiz = null;
    }
    this.emitHud(true);
  }

  public playQuizTickSfx(): void {
    this.audio.playQuizTick();
  }

  public submitExamQuiz(slot: PlayerSlot, submission: ExamQuizSubmission): void {
    if (this.phase !== 'playing') return;
    const p = this.players[slot];
    if (!p || !p.examQuiz || p.examQuiz.failedReason) return;
    if (this.mode === 'online') {
      if (p.examQuiz.quizKind === 'detention_rescue' && p.examQuiz.rescueRoomId) {
        this.mpClient.sendPlayerAction({
          kind: 'detention_rescue_quiz_answer',
          roomId: p.examQuiz.rescueRoomId,
          choiceIndex: 0,
          submission,
        });
      } else {
        this.mpClient.sendPlayerAction({
          kind: 'exam_answer',
          examId: p.examQuiz.examId,
          choiceIndex: 0,
          submission,
        });
      }
      return;
    }
    this.resolveExamQuizSubmission(p, submission);
    this.emitHud(true);
  }

  public submitExamQuizAnswer(slot: PlayerSlot, choiceIndex: number): void {
    if (this.phase !== 'playing') return;
    const p = this.players[slot];
    if (!p || !p.examQuiz || p.examQuiz.failedReason) return;
    if (choiceIndex < 0 || choiceIndex > 2) return;
    if (this.mode === 'online') {
      if (p.examQuiz.quizKind === 'detention_rescue' && p.examQuiz.rescueRoomId) {
        this.mpClient.sendPlayerAction({
          kind: 'detention_rescue_quiz_answer',
          roomId: p.examQuiz.rescueRoomId,
          choiceIndex,
        });
      } else {
        this.mpClient.sendPlayerAction({
          kind: 'exam_answer',
          examId: p.examQuiz.examId,
          choiceIndex,
        });
      }
      return;
    }
    this.resolveExamQuiz(p, choiceIndex);
    this.emitHud(true);
  }

  private resolveExamQuizSubmission(p: PlayerRuntime, submission: ExamQuizSubmission): void {
    const quiz = p.examQuiz;
    if (!quiz) return;
    const solution = this.activeQuizSolutions.get(p.slot);
    const ok = solution ? validateMiniGameSubmission(quiz.miniGameKind, solution, submission) : false;

    if (quiz.quizKind === 'detention_rescue' && quiz.rescueRoomId) {
      const roomId = quiz.rescueRoomId;
      if (!this.detentionLocked[roomId]) {
        this.finishCloseExamQuiz(p);
        return;
      }
      if (ok) {
        this.finishCloseExamQuiz(p);
        this.audio.playQuizCorrect();
        this.unlockDetentionDoor(roomId, p, 'quiz');
      } else {
        this.failExamQuiz(p, 'wrong');
      }
      return;
    }

    const ex = this.world.exams.find((item) => item.id === quiz.examId);
    if (!ex || ex.collected) {
      this.finishCloseExamQuiz(p);
      return;
    }

    if (ok) {
      this.finishCloseExamQuiz(p);
      this.audio.playQuizCorrect();
      this.completeExamCollection(p, ex);
    } else {
      this.failExamQuiz(p, 'wrong');
    }
  }

  private resolveExamQuiz(p: PlayerRuntime, choiceIndex: number): void {
    const quiz = p.examQuiz;
    if (!quiz) return;
    if (quiz.quizKind === 'detention_rescue' && quiz.rescueRoomId) {
      const roomId = quiz.rescueRoomId;
      if (!this.detentionLocked[roomId]) {
        this.finishCloseExamQuiz(p);
        return;
      }
      if (choiceIndex === quiz.correctIndex) {
        this.finishCloseExamQuiz(p);
        this.audio.playQuizCorrect();
        this.unlockDetentionDoor(roomId, p, 'quiz');
      } else {
        this.failExamQuiz(p, 'wrong');
      }
      return;
    }

    const ex = this.world.exams.find((item) => item.id === quiz.examId);
    if (!ex || ex.collected) {
      this.finishCloseExamQuiz(p);
      return;
    }

    if (choiceIndex === quiz.correctIndex) {
      this.finishCloseExamQuiz(p);
      this.audio.playQuizCorrect();
      this.completeExamCollection(p, ex);
    } else {
      this.failExamQuiz(p, 'wrong');
    }
  }

  private completeExamCollection(
    p: PlayerRuntime,
    ex: BuiltSchoolScene['exams'][number],
  ): void {
    ex.collected = true;
    ex.mesh.visible = false;
    p.interactAnim = 1.0;
    this.examsCollected++;
    this.audio.playExamPickup();
    this.input.vibrate(p.slot, 0.35, 0.15, 110);

    const reactionToast = getPassReactionMessage(ex.subject);

    if (this.examsCollected >= EXAMS.length) {
      if (this.mode === '1p') {
        this.unlockMainGate();
        this.showToast(`5/5! Ворота открыты! ${reactionToast}`, 4.5);
      } else {
        this.audio.playTeacherAlert();
        this.showToast(
          `ВСЕ 5 ЛИСТОВ! Активируйте ОБА рычага у ворот! ${reactionToast}`,
          5.2,
        );
      }
    } else {
      this.showToast(
        `${reactionToast} (${this.examsCollected}/${EXAMS.length})`,
        3.4,
      );
    }
  }

  private failExamQuiz(p: PlayerRuntime, reason: 'wrong' | 'timeout'): void {
    const quiz = p.examQuiz;
    if (!quiz || quiz.failedReason) return;
    quiz.failedReason = reason;
    quiz.failedFlash = EXAM_QUIZ_FAIL_FLASH_DURATION;

    if (quiz.quizKind !== 'detention_rescue') {
      this.examCooldowns.set(quiz.examId, EXAM_QUIZ_RETRY_COOLDOWN);
    }
    p.noiseLevel = 1.0;
    p.hitFlash = Math.max(p.hitFlash, 0.6);

    this.audio.playQuizFailSubject(quiz.subject);
    this.input.vibrate(p.slot, 0.85, 0.95, 340);

    const rescueRoom =
      quiz.quizKind === 'detention_rescue' && quiz.rescueRoomId
        ? DETENTION_ROOMS[quiz.rescueRoomId]
        : null;
    const ex = rescueRoom ? null : this.world.exams.find((item) => item.id === quiz.examId);
    const alarmX = rescueRoom ? rescueRoom.doorOutX : ex ? ex.mesh.position.x : p.x;
    const alarmZ = rescueRoom ? rescueRoom.doorOutZ : ex ? ex.mesh.position.z : p.z;
    this.spawnNoiseRing(alarmX, alarmZ, 0xdc2626);

    const safePt = this.world.navGrid
      ? this.world.navGrid.findNearestClearPoint(alarmX, alarmZ, ENEMY_RADIUS)
      : { x: alarmX, z: alarmZ };

    // Anger ONLY the teacher responsible for the failed test's subject!
    const targetTeacherId = getTeacherForSubject(quiz.subject);
    const targetTeacher = this.enemies.find((e) => e.id === targetTeacherId) ?? null;

    let toastMsg = '';
    if (targetTeacher) {
      if (!targetTeacher.active) {
        if (targetTeacher.id === 'thavel') {
          this.activateThavelSafely(targetTeacher);
        } else {
          targetTeacher.active = true;
        }
      }
      targetTeacher.neutral = false;
      targetTeacher.angerLevel += 1;
      const stats = computeAngeredTeacherStats(targetTeacherId, targetTeacher.angerLevel);
      targetTeacher.patrolSpeed = stats.patrolSpeed;
      targetTeacher.investigateSpeed = stats.investigateSpeed;
      targetTeacher.chaseSpeed = stats.chaseSpeed;
      targetTeacher.baseVisionRange = stats.baseVisionRange;
      if (stats.hearingMult !== undefined) {
        targetTeacher.hearingMult = stats.hearingMult;
      }
      targetTeacher.rage = 1.0;
      targetTeacher.pauseTimer = 0;
      targetTeacher.repathTimer = 0.25;

      if (targetTeacher.id === 'bloomie') {
        const examWing = getWingAt(alarmX, alarmZ);
        this.bloomieBlackoutWing = examWing;
        this.bloomieBlackoutTimer = 6.0;
        this.audio.playPowerOutage();
      } else if (targetTeacher.id === 'thavel') {
        targetTeacher.decoyCooldown = Math.min(targetTeacher.decoyCooldown, 3.5);
      }

      const d = Math.hypot(safePt.x - targetTeacher.x, safePt.z - targetTeacher.z);
      const canSpotOrCloseChase =
        d < 13.5 && this.hasLineOfSight(targetTeacher.x, targetTeacher.z, p.x, p.z);
      this.audio.playEnemySignature(targetTeacher.id, d);

      if (canSpotOrCloseChase) {
        targetTeacher.state = 'CHASE';
        targetTeacher.sawPlayerSlot = p.slot;
        targetTeacher.behaviorMode = 'chase';
        targetTeacher.behaviorLabel = 'Погоня: провал теста!';
        targetTeacher.targetPos = { x: p.x, z: p.z };
        targetTeacher.lastGoalX = p.x;
        targetTeacher.lastGoalZ = p.z;
        targetTeacher.path = this.computeWaypointPath(targetTeacher.x, targetTeacher.z, p.x, p.z);
        targetTeacher.stateTimer = 8.5;
      } else {
        targetTeacher.state = 'INVESTIGATE';
        targetTeacher.behaviorMode = 'inspect';
        targetTeacher.behaviorLabel =
          targetTeacher.angerLevel >= 2 ? 'В БЕШЕНСТВЕ: провал!' : 'Разозлена: провал!';
        targetTeacher.targetPos = { x: safePt.x, z: safePt.z };
        targetTeacher.lastGoalX = safePt.x;
        targetTeacher.lastGoalZ = safePt.z;
        targetTeacher.path = this.computeWaypointPath(
          targetTeacher.x,
          targetTeacher.z,
          safePt.x,
          safePt.z,
        );
        targetTeacher.stateTimer = Math.max(targetTeacher.stateTimer, 12.5);
      }
      toastMsg = getFailAngerMessage(quiz.subject, targetTeacher.angerLevel, reason);
    }

    this.showToast(
      toastMsg ||
        (reason === 'timeout'
          ? 'Время вышло! Учитель предмета разозлился!'
          : 'Неверный ответ! Учитель предмета разозлился!'),
      3.8,
    );
  }

  private unlockMainGate(): void {
    this.gateUnlocked = true;
    this.world.gateDoorMat.map = this.world.textures.gateDoorUnlocked;
    this.world.gateDoorMat.needsUpdate = true;
    this.world.gateDoorMat.emissive.setHex(0x0ea5e9);
    this.world.gateDoorMat.emissiveIntensity = 0.72;
    this.world.gateBeaconLight.color.setHex(0x0ea5e9);
    this.world.gateBeaconLight.intensity = 6.0;
    this.world.gateGroup.children[0].position.y = 1.7;
    this.audio.playGateUnlock();
    this.showToast('ВСЕ 5 ЛИСТОВ НАЙДЕНЫ! БЕГИТЕ К ВЫХОДУ В ВОСТОЧНОМ КРЫЛЕ!', 5.0);
  }

  // Attract the closest eligible active enemy (or all in hearing radius when not a paper distraction)
  private notifyNoise(
    x: number,
    z: number,
    radius: number,
    onlyClosest = false,
    source: 'paper' | 'sprint' | 'locker' | 'exam' = 'sprint',
  ): void {
    const safePt = this.world.navGrid
      ? this.world.navGrid.findNearestClearPoint(x, z, ENEMY_RADIUS)
      : { x, z };

    // Neutral Miss Grace reacts personally to nearby locker slams or thrown paper balls!
    const grace = this.enemies.find((en) => en.id === 'grace');
    if (grace && grace.active && (source === 'paper' || source === 'locker')) {
      const gd = Math.hypot(x - grace.x, z - grace.z);
      if (gd < 6.2) {
        grace.yaw = Math.atan2(x - grace.x, z - grace.z);
        grace.graceMood = source === 'paper' ? 'surprised' : 'annoyed';
        grace.graceReactTimer = 2.6;
        grace.pauseTimer = Math.max(grace.pauseTimer, 1.6);
        grace.behaviorMode = 'reprimand';
        grace.behaviorLabel = source === 'paper' ? 'Удивлена' : 'Недовольна';
        if (source === 'paper' && grace.graceWarnCooldown <= 0) {
          this.showToast('Miss Grace: «Кто это тут бросается бумажками?!»', 2.8);
          grace.graceWarnCooldown = 16;
        }
      }
    }

    // Harmless Loaf companions get playfully startled/excited by thrown paper balls nearby!
    if (source === 'paper') {
      for (const lf of this.loafs) {
        if (Math.hypot(x - lf.x, z - lf.z) < 4.5) {
          lf.excitedTimer = 2.0;
          lf.pauseTimer = 0;
          lf.yaw = Math.atan2(x - lf.x, z - lf.z);
        }
      }
    }

    const bellHearingMult = this.schoolEvent.kind === 'bell' ? BELL_HEARING_MULT : 1.0;

    if (onlyClosest) {
      let best: EnemyRuntime | null = null;
      let bestScore = Infinity;
      for (const e of this.enemies) {
        if (!e.active || e.neutral) continue;
        const d = Math.hypot(safePt.x - e.x, safePt.z - e.z);
        const range = radius * bellHearingMult * e.hearingMult * (source === 'paper' && e.id === 'bloomie' ? 1.2 : 1.0);
        if (d <= range) {
          // Prefer acoustic-sensitive Miss Bloomie on equal footing, otherwise closest
          const score = d / e.hearingMult;
          if (score < bestScore) {
            bestScore = score;
            best = e;
          }
        }
      }
      if (best && best.state !== 'CHASE') {
        best.state = 'INVESTIGATE';
        best.behaviorMode = source === 'paper' ? 'listen' : 'inspect';
        best.behaviorLabel = source === 'paper' ? 'Идёт на звук' : 'Идёт на шум';
        best.pauseTimer = 0;
        best.targetPos = { x: safePt.x, z: safePt.z };
        best.lastGoalX = safePt.x;
        best.lastGoalZ = safePt.z;
        best.path = this.computeWaypointPath(best.x, best.z, safePt.x, safePt.z);
        best.repathTimer = 0.7;
        best.stateTimer = Math.max(best.stateTimer, 8.5);
      }
      return;
    }

    for (const e of this.enemies) {
      if (!e.active || e.neutral || e.state === 'CHASE') continue;
      const d = Math.hypot(safePt.x - e.x, safePt.z - e.z);
      if (d <= radius * bellHearingMult * e.hearingMult) {
        e.state = 'INVESTIGATE';
        if (source === 'locker' && e.personality === 'perfectionist') {
          e.behaviorMode = 'check_locker';
          e.behaviorLabel = 'Проверяет шкафчик';
        } else {
          e.behaviorMode = e.personality === 'acoustic_stalker' ? 'listen' : 'inspect';
          e.behaviorLabel = source === 'locker' ? 'Слышала шкафчик' : 'Идёт на шум';
        }
        e.pauseTimer = 0;
        e.targetPos = { x: safePt.x, z: safePt.z };
        e.lastGoalX = safePt.x;
        e.lastGoalZ = safePt.z;
        e.path = this.computeWaypointPath(e.x, e.z, safePt.x, safePt.z);
        e.repathTimer = 0.7;
        e.stateTimer = Math.max(e.stateTimer, source === 'locker' ? 9.0 : 6.5);
      }
    }
  }

  private resolveCollisions(
    nx: number,
    nz: number,
    ox: number,
    oz: number,
    radius: number,
    blockLockedDoors: boolean,
    curY = 0,
  ): { x: number; z: number } {
    const nav = this.world.navGrid;
    const hitsLockedDoor = (x: number, z: number): boolean => {
      if (curY > 1.2) return false;
      for (const room of DETENTION_ROOM_LIST) {
        if (!this.detentionLocked[room.teacherId]) continue;
        if (isPointInBarrierRect(x, z, room.barrier, Math.max(0.18, radius * 0.65))) {
          return true;
        }
      }
      if (!blockLockedDoors || this.doorLocks.size === 0) return false;
      for (const [door, lock] of this.doorLocks.entries()) {
        if (lock <= 0) continue;
        const curDist = Math.hypot(ox - door.doorCx, oz - door.doorCz);
        const nextDist = Math.hypot(x - door.doorCx, z - door.doorCz);
        const blockRad = Math.max(0.92, door.halfSpan * 0.85);
        // Block crossing the closed doorway (never trap a player already stepping out from inside)
        if (nextDist < blockRad && nextDist < curDist) {
          return true;
        }
      }
      return false;
    };

    // Multi-floor stair & balcony mode: smoothly follow walkable stairs & railing boundaries
    if (curY > 0.35) {
      let rx = nx;
      let rz = nz;
      const elevR = Math.min(radius, 0.18);
      if (!isElevatedSpotWalkable(rx, oz, curY, elevR)) rx = ox;
      if (!isElevatedSpotWalkable(rx, rz, curY, elevR)) rz = oz;
      return { x: rx, z: rz };
    }

    if (nav) {
      const canStep = (x: number, z: number): boolean => {
        if (isInStairGroundEntry(x, z)) return true;
        return nav.isClear(x, z, radius);
      };
      let rx = nx;
      let rz = nz;
      if (!canStep(rx, oz) || hitsLockedDoor(rx, oz)) rx = ox;
      if (!canStep(rx, rz) || hitsLockedDoor(rx, rz)) rz = oz;
      return { x: rx, z: rz };
    }
    return { x: nx, z: nz };
  }

  private hasLineOfSight(x1: number, z1: number, x2: number, z2: number): boolean {
    const nav = this.world.navGrid;
    if (nav) return nav.hasLineOfSight(x1, z1, x2, z2);
    return true;
  }

  private computeWaypointPath(sx: number, sz: number, tx: number, tz: number): Array<{ x: number; z: number }> {
    const nav = this.world.navGrid;
    if (nav) return nav.findPath(sx, sz, tx, tz);
    return [{ x: tx, z: tz }];
  }

  // Capsule-walkable LOS (blocks on desks, chairs, lockers AND walls — never cuts into furniture!)
  private hasWalkableLOS(x1: number, z1: number, x2: number, z2: number): boolean {
    const nav = this.world.navGrid;
    if (nav) return nav.hasWalkableLOS(x1, z1, x2, z2, ENEMY_RADIUS * 0.92);
    return true;
  }

  private advancePatrolWaypoint(e: EnemyRuntime): void {
    e.patrolIndex = (e.patrolIndex + 1) % e.patrolOrder.length;
    const nextWp = WAYPOINTS[e.patrolOrder[e.patrolIndex]];
    e.targetPos = { x: nextWp.x, z: nextWp.z };
    e.targetY = 0;
    e.lastGoalX = nextWp.x;
    e.lastGoalZ = nextWp.z;
    e.path = this.computeWaypointPath(e.x, e.z, nextWp.x, nextWp.z);
    e.repathTimer = 0.9;
  }

  private moveEnemySteered(e: EnemyRuntime, speed: number, dt: number): number {
    const nav = this.world.navGrid;
    const onUpperOrEntry = e.y > 0.35 || isInStairGroundEntry(e.x, e.z);

    // 1. If we somehow overlap ground-floor geometry, snap smoothly to nearest clear spot first
    if (nav && !onUpperOrEntry && !nav.isClear(e.x, e.z, ENEMY_RADIUS * 0.88)) {
      const free = nav.findNearestClearPoint(e.x, e.z, ENEMY_RADIUS);
      e.x = free.x;
      e.z = free.z;
    }

    // 1b. Smart multi-floor stair navigation (climbs smoothly up/down the Library staircase!)
    const stairWp = getLibraryStairWaypoint(e.x, e.z, e.y, e.targetPos.x, e.targetPos.z, e.targetY);
    const desiredGoalX = stairWp ? stairWp.x : e.targetPos.x;
    const desiredGoalZ = stairWp ? stairWp.z : e.targetPos.z;
    const bypassNav = e.y > 0.35 || (stairWp !== null && isInStairGroundEntry(e.x, e.z));

    // 2. Refresh A* path when blocked by ANY wall/desk, target moved, or periodic timer elapsed
    e.repathTimer -= dt;
    let moveTargetX = desiredGoalX;
    let moveTargetZ = desiredGoalZ;
    const goalShift = Math.hypot(desiredGoalX - e.lastGoalX, desiredGoalZ - e.lastGoalZ);

    if (bypassNav || this.hasWalkableLOS(e.x, e.z, moveTargetX, moveTargetZ)) {
      e.path = [];
      e.lastGoalX = moveTargetX;
      e.lastGoalZ = moveTargetZ;
    } else {
      if (e.path.length === 0 || e.repathTimer <= 0 || goalShift > 0.95) {
        e.path = this.computeWaypointPath(e.x, e.z, desiredGoalX, desiredGoalZ);
        e.lastGoalX = desiredGoalX;
        e.lastGoalZ = desiredGoalZ;
        e.repathTimer = e.state === 'CHASE' ? 0.35 : 0.85;
      }

      // Skip already-passed nodes AND look ahead 1 node if walkable LOS is clear
      while (e.path.length > 1 && this.hasWalkableLOS(e.x, e.z, e.path[1].x, e.path[1].z)) {
        e.path.shift();
      }
      while (e.path.length > 0 && Math.hypot(e.path[0].x - e.x, e.path[0].z - e.z) < 0.48) {
        e.path.shift();
      }

      if (e.path.length > 0) {
        moveTargetX = e.path[0].x;
        moveTargetZ = e.path[0].z;
      }
    }

    const dx = moveTargetX - e.x;
    const dz = moveTargetZ - e.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.14) {
      return 0;
    }

    let dirX = dx / d;
    let dirZ = dz / d;

    // 3. Soft separation between active teachers/Miss Grace so they never stack on doorways
    let sepX = 0;
    let sepZ = 0;
    for (const other of this.enemies) {
      if (other === e || !other.active || Math.abs(other.y - e.y) > 1.8) continue;
      const odx = e.x - other.x;
      const odz = e.z - other.z;
      const od = Math.hypot(odx, odz);
      if (od > 0.01 && od < 1.15) {
        const push = (1.15 - od) / 1.15;
        sepX += (odx / od) * push * 0.55;
        sepZ += (odz / od) * push * 0.55;
      }
    }
    if (sepX !== 0 || sepZ !== 0) {
      const sx = dirX + sepX;
      const sz = dirZ + sepZ;
      const sm = Math.hypot(sx, sz);
      if (sm > 0.1) {
        const candX = e.x + (sx / sm) * speed * dt;
        const candZ = e.z + (sz / sm) * speed * dt;
        if (bypassNav || !nav || nav.isClear(candX, candZ, ENEMY_RADIUS)) {
          dirX = sx / sm;
          dirZ = sz / sm;
        }
      }
    }

    // 4. Axis collision resolution + automatic wall-corner tangent sliding (elevation-aware!)
    const preSample = sampleSchoolElevation(e.x, e.z, e.y);
    const probeSample = sampleSchoolElevation(e.x + dirX * speed * dt, e.z + dirZ * speed * dt, e.y);
    const slopeDelta = probeSample.y - preSample.y;
    const slopeMult =
      preSample.onSlope || probeSample.onSlope
        ? slopeDelta > 0.004
          ? 0.82
          : slopeDelta < -0.004
            ? 1.04
            : 0.94
        : 1.0;

    const step = speed * slopeMult * dt;
    let res = this.resolveCollisions(
      e.x + dirX * step,
      e.z + dirZ * step,
      e.x,
      e.z,
      ENEMY_RADIUS,
      false,
      e.y,
    );
    let moved = Math.hypot(res.x - e.x, res.z - e.z);

    if (moved < step * 0.22 && (nav || e.y > 0.35)) {
      const baseAng = Math.atan2(dirZ, dirX);
      const slideOffsets = [0.65, -0.65, 1.15, -1.15, 1.52, -1.52];
      for (const off of slideOffsets) {
        const sx = Math.cos(baseAng + off);
        const sz = Math.sin(baseAng + off);
        const probe = this.resolveCollisions(
          e.x + sx * step,
          e.z + sz * step,
          e.x,
          e.z,
          ENEMY_RADIUS,
          false,
          e.y,
        );
        const pm = Math.hypot(probe.x - e.x, probe.z - e.z);
        if (pm > moved + 0.002) {
          res = probe;
          moved = pm;
          dirX = sx;
          dirZ = sz;
          break;
        }
      }
    }

    const oldX = e.x;
    const oldZ = e.z;
    e.x = res.x;
    e.z = res.z;
    const postSample = sampleSchoolElevation(e.x, e.z, e.y);
    e.y = THREE.MathUtils.damp(e.y, postSample.y, 14, dt);
    if (Math.abs(e.y - postSample.y) < 0.004) e.y = postSample.y;

    if (moved > 0.001) {
      const moveYaw = Math.atan2(e.x - oldX, e.z - oldZ);
      e.yaw += normalizeAngle(moveYaw - e.yaw) * Math.min(1, dt * 8.5);
    } else {
      e.yaw += normalizeAngle(Math.atan2(dx, dz) - e.yaw) * Math.min(1, dt * 6);
    }

    // 5. Anti-stuck watchdog: replan or advance waypoint if genuinely jammed
    e.stuckTimer += dt;
    if (e.stuckTimer >= 0.45) {
      const netDisp = Math.hypot(e.x - e.lastCheckX, e.z - e.lastCheckZ);
      e.lastCheckX = e.x;
      e.lastCheckZ = e.z;
      e.stuckTimer = 0;

      if (netDisp < 0.14) {
        e.stuckCount++;
        e.repathTimer = 0;
        e.path = this.computeWaypointPath(e.x, e.z, e.targetPos.x, e.targetPos.z);
        if (e.stuckCount >= 2) {
          e.stuckCount = 0;
          if (e.state === 'PATROL') {
            this.advancePatrolWaypoint(e);
          } else if (e.state === 'INVESTIGATE') {
            e.state = 'SEARCH';
            e.behaviorMode = 'search';
            e.behaviorLabel = 'Осматривается';
            e.stateTimer = 2.4;
            e.searchScanPhase = 0;
          }
        }
      } else {
        e.stuckCount = 0;
      }
    }

    return dt > 0.0001 ? moved / dt : speed;
  }

  private updateEnemiesAI(dt: number, activeCount: number): void {
    // Reset per-player closest threat accumulators
    for (let i = 0; i < activeCount; i++) {
      this.players[i].enemyDist = 999;
      this.players[i].enemyVisible = false;
      this.players[i].hurtByChase = false;
      this.players[i].nearestEnemyName = 'Miss Circle';
    }
    const targetThreats = [0, 0];
    if (this.bloomieBlackoutTimer > 0) {
      this.bloomieBlackoutTimer = Math.max(0, this.bloomieBlackoutTimer - dt);
      if (this.bloomieBlackoutTimer <= 0) {
        this.bloomieBlackoutWing = null;
      }
    }

    for (const e of this.enemies) {
      if (!e.active) {
        this.syncEnemyVisual(e, 0);
        continue;
      }

      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      e.attackAnim = Math.max(0, e.attackAnim - dt * 2.1);
      e.attackLungeCooldown = Math.max(0, e.attackLungeCooldown - dt);
      e.graceWarnCooldown = Math.max(0, e.graceWarnCooldown - dt);
      if (e.graceReactTimer > 0) {
        e.graceReactTimer = Math.max(0, e.graceReactTimer - dt);
        if (e.graceReactTimer === 0) e.graceMood = 'calm';
      }

      // Special Detention Carry state: teacher marches caught student straight to her classroom!
      if (e.carryingSlot !== null && isDetentionTeacherId(e.id)) {
        const room = DETENTION_ROOMS[e.id];
        const captive = this.players[e.carryingSlot];
        if (!captive || captive.posture !== 'carried' || captive.carriedByEnemyId !== e.id) {
          e.carryingSlot = null;
          e.carryTimer = 0;
        } else {
          e.carryTimer += dt;
          e.state = 'INVESTIGATE';
          e.behaviorMode = 'reprimand';
          e.behaviorLabel = `Несёт в «${room.shortName}»`;
          e.targetPos = { x: room.doorOutX, z: room.doorOutZ };
          e.pauseTimer = 0;
          e.repathTimer -= dt;
          if (e.repathTimer <= 0 || e.path.length === 0) {
            e.repathTimer = 0.9;
            e.path = this.computeWaypointPath(e.x, e.z, room.doorOutX, room.doorOutZ);
          }
          const movedSpd = this.moveEnemySteered(e, DETENTION_CARRY_SPEED, dt);
          e.actualMoveSpeed = movedSpd;
          const sinY = Math.sin(e.yaw);
          const cosY = Math.cos(e.yaw);
          captive.x = e.x + cosY * 0.42 + sinY * 0.25;
          captive.y = e.y;
          captive.z = e.z - sinY * 0.42 + cosY * 0.25;
          e.stepTimer -= dt;
          if (e.stepTimer <= 0) {
            e.stepTimer = 0.36;
            this.audio.playEnemyFootstep(e.id, 6, 'CHASE');
          }
          const distToDoor = Math.hypot(e.x - room.doorOutX, e.z - room.doorOutZ);
          if (distToDoor < 1.8 || e.carryTimer >= DETENTION_CARRY_MAX_SECONDS) {
            this.lockPlayerInDetention(e, captive);
          }
          this.syncEnemyVisual(e, dt, e.actualMoveSpeed);
          continue;
        }
      }

      // Signature 1: Miss Circle distracted eating Oreo Cookie!
      if (e.distractTimer > 0) {
        e.distractTimer = Math.max(0, e.distractTimer - dt);
        e.state = 'SEARCH';
        e.behaviorMode = 'distracted';
        e.behaviorLabel = 'Танцует с Oreo!';
        e.sawPlayerSlot = null;
        e.actualMoveSpeed = 0;
        if (e.distractTimer <= 0) {
          e.state = 'PATROL';
          e.behaviorMode = 'patrol';
          e.behaviorLabel = 'Патруль';
          e.path = [];
        }
        this.syncEnemyVisual(e, dt, 0);
        continue;
      }

      // Signature 2: Miss Bloomie plunges her current wing into darkness & locks doors behind her (only when angered!)
      if (e.id === 'bloomie' && !e.neutral) {
        const wing = getWingAt(e.x, e.z);
        this.bloomieBlackoutTimer = 3.0;
        if (wing !== this.bloomieBlackoutWing) {
          this.bloomieBlackoutWing = wing;
          let playerInWing = false;
          for (let i = 0; i < activeCount; i++) {
            const pl = this.players[i];
            if (pl.inClaireRoom === 'none' && getWingAt(pl.x, pl.z) === wing) {
              playerInWing = true;
              this.input.vibrate(i as 0 | 1, 0.35, 0.45, 180);
            }
          }
          if (playerInWing) {
            this.audio.playPowerOutage();
            this.showToast(`Miss Bloomie отключила свет (${WING_NAMES[wing]})!`, 3.2);
          }
        }

        let playedLockSfx = false;
        for (const d of this.world.animatedDoors) {
          const distToDoor = Math.hypot(e.x - d.doorCx, e.z - d.doorCz);
          const wasNear = this.bloomieNearDoors.has(d);
          if (distToDoor < 2.0) {
            this.bloomieNearDoors.add(d);
          } else if (wasNear && distToDoor > 2.35) {
            this.bloomieNearDoors.delete(d);
            this.doorLocks.set(d, 8.5 + e.angerLevel * 3.0);
            d.targetAngle = 0;
            d.wasOpen = false;
            if (!playedLockSfx) {
              let minPlayerDist = Infinity;
              for (let i = 0; i < activeCount; i++) {
                const pl = this.players[i];
                if (pl.inClaireRoom !== 'none') continue;
                const pd = Math.hypot(pl.x - d.doorCx, pl.z - d.doorCz);
                if (pd < minPlayerDist) minPlayerDist = pd;
              }
              if (minPlayerDist < 17) {
                this.audio.playDoorLockSlam(minPlayerDist);
              }
              playedLockSfx = true;
            }
          }
        }
      }

      // Signature 3: Miss Thavel decoy audio lures to bait locker-hiding students (only when angered!)
      if (e.id === 'thavel' && !e.neutral && e.state !== 'CHASE') {
        e.decoyCooldown -= dt;
        if (e.decoyCooldown <= 0) {
          e.decoyCooldown = 9.0 + Math.random() * 5.0;
          let targetHidingDist = Infinity;
          let anyNearDist = Infinity;
          for (let i = 0; i < activeCount; i++) {
            const pl = this.players[i];
            if (pl.inClaireRoom !== 'none') continue;
            const dist = Math.hypot(pl.x - e.x, pl.z - e.z);
            if (dist < anyNearDist) anyNearDist = dist;
            if (
              (pl.posture === 'hiding_locker' || pl.posture === 'hiding_desk') &&
              dist < targetHidingDist
            ) {
              targetHidingDist = dist;
            }
          }
          const refDist = targetHidingDist < 19 ? targetHidingDist : anyNearDist;
          if (refDist < 18) {
            const kind: 'exam' | 'steps' =
              targetHidingDist < 19 ? (Math.random() < 0.55 ? 'exam' : 'steps') : 'exam';
            this.audio.playDecoySound(kind, Math.max(4.0, refDist * 0.72));
            e.behaviorLabel = 'Ложный звук';
          }
        }
      }

      let spottedSlot: 0 | 1 | null = null;
      let bestSpotDist = Infinity;

      // 1. Vision & personality threat detection (skip for neutral Miss Grace)
      if (!e.neutral) {
        for (let i = 0; i < activeCount; i++) {
          const p = this.players[i];
          if (p.inClaireRoom !== 'none' || p.claireEnterSeqTimer > 0) continue;
          const dist = Math.hypot(p.x - e.x, p.z - e.z);
          const isHidden = p.posture === 'hiding_locker' || p.posture === 'hiding_desk';
          const isDown =
            p.posture === 'downed' ||
            p.posture === 'carried' ||
            p.posture === 'detention' ||
            p.posture === 'eliminated';

          const baseRange = p.posture === 'crouching' ? e.baseVisionRange * 0.72 : e.baseVisionRange;
          const detectRange =
            p.flashlightOn && !p.tabletOpen ? baseRange * e.flashlightVisionMult : baseRange;
          const verticalBlocked = Math.abs(p.y - e.y) > 5.0;
          const smokeBlocked = isLineBlockedBySmoke(e.x, e.z, p.x, p.z, this.smokeClouds);
          const los =
            !verticalBlocked &&
            !smokeBlocked &&
            dist < detectRange &&
            this.hasLineOfSight(e.x, e.z, p.x, p.z);

          const angToPlayer = Math.atan2(p.x - e.x, p.z - e.z);
          const angDiff = Math.abs(normalizeAngle(angToPlayer - e.yaw));
          const coneHalf = e.personality === 'apex_predator' ? 1.28 : 1.15;
          const inCone = angDiff < coneHalf || dist < 3.6;

          if (dist < p.enemyDist) {
            p.enemyDist = dist;
            p.nearestEnemyName = e.name;
          }
          if (los && inCone && !isHidden) {
            p.enemyVisible = true;
          }

          const proximityThreat = THREE.MathUtils.clamp(1 - dist / 15, 0, 1);
          const tVal =
            e.state === 'CHASE' && e.sawPlayerSlot === i
              ? Math.max(0.68, proximityThreat)
              : proximityThreat * (isHidden ? 0.55 : 0.85);
          if (tVal > targetThreats[i]) targetThreats[i] = tVal;

          if (e.state === 'CHASE' && e.sawPlayerSlot === i) {
            p.hurtByChase = true;
          }

          if (!isHidden && !isDown && los && inCone && dist < bestSpotDist) {
            bestSpotDist = dist;
            spottedSlot = i as 0 | 1;
          }
        }

        if (spottedSlot !== null) {
          const sp = this.players[spottedSlot];
          if (e.state !== 'CHASE') {
            this.timesSpotted++;
            this.audio.playEnemySignature(e.id, bestSpotDist);
            this.input.vibrate(spottedSlot, 0.45, 0.65, 220);
            // Miss Thavel pauses briefly in predator stalk stance when spotting from far down a hall!
            if (e.personality === 'apex_predator' && bestSpotDist > 7.5 && e.pauseTimer <= 0) {
              e.pauseTimer = 0.52;
              e.behaviorMode = 'stalk';
              e.behaviorLabel = 'Выслеживает!';
            }
          }
          e.state = 'CHASE';
          e.sawPlayerSlot = spottedSlot;
          e.rage = Math.min(1, e.rage + dt * (e.personality === 'perfectionist' ? 0.28 : 0.18));

          // Save player's heading so Miss Thavel sweeps forward past corners when breaking LOS
          const pSpd = Math.hypot(sp.vx, sp.vz);
          if (pSpd > 0.35) {
            e.lastKnownDirX = sp.vx / pSpd;
            e.lastKnownDirZ = sp.vz / pSpd;
          }

          // Miss Bloomie leads her target slightly during chase to intercept corners!
          e.targetY = sp.y;
          if (e.personality === 'acoustic_stalker' && pSpd > 0.5 && bestSpotDist > 2.8 && sp.y < 0.35) {
            const leadX = sp.x + sp.vx * 0.45;
            const leadZ = sp.z + sp.vz * 0.45;
            const nav = this.world.navGrid;
            e.targetPos = nav ? nav.findNearestClearPoint(leadX, leadZ, ENEMY_RADIUS) : { x: leadX, z: leadZ };
          } else {
            e.targetPos = { x: sp.x, z: sp.z };
          }

          e.stateTimer = e.personality === 'perfectionist' ? 4.8 : 4.2;
        } else {
          const rageFloor = e.angerLevel > 0 ? Math.min(0.85, e.angerLevel * 0.4) : 0;
          e.rage = Math.max(rageFloor, e.rage - dt * 0.08);
        }
      } else {
        // Miss Grace: neutral principal reactions to running/chaos & casual students
        let nearestStudent: PlayerRuntime | null = null;
        let nearestDist = 4.3;
        for (let i = 0; i < activeCount; i++) {
          const p = this.players[i];
          if (
            p.posture === 'hiding_locker' ||
            p.posture === 'hiding_desk' ||
            p.inClaireRoom !== 'none' ||
            p.claireEnterSeqTimer > 0
          ) {
            continue;
          }
          const d = Math.hypot(p.x - e.x, p.z - e.z);
          if (Math.abs(p.y - e.y) < 2.2 && d < nearestDist && this.hasLineOfSight(e.x, e.z, p.x, p.z)) {
            nearestDist = d;
            nearestStudent = p;
          }
        }
        if (nearestStudent) {
          if (e.personality === 'principal' && nearestStudent.sprinting && nearestStudent.moveSpeed > 4.0) {
            e.graceMood = 'annoyed';
            e.graceReactTimer = 2.4;
            e.behaviorMode = 'reprimand';
            e.behaviorLabel = 'Недовольна бегом';
            if (e.graceWarnCooldown <= 0) {
              this.showToast('Miss Grace недовольно хмурится: не бегайте по коридорам!', 2.6);
              e.graceWarnCooldown = 18;
            }
          }
          if (nearestDist < 2.8) {
            const lookYaw = Math.atan2(nearestStudent.x - e.x, nearestStudent.z - e.z);
            e.yaw += normalizeAngle(lookYaw - e.yaw) * Math.min(1, dt * 4.5);
            e.behaviorMode = e.personality === 'principal' && e.graceMood === 'annoyed' ? 'reprimand' : 'inspect';
            e.behaviorLabel =
              e.personality === 'principal' && e.graceMood === 'annoyed'
                ? 'Замечание'
                : getNeutralTeacherLabel(e.id);
            e.actualMoveSpeed = 0;
            this.syncEnemyVisual(e, dt, 0);
            continue;
          }
        }
      }

      // 2. Determine state speed & character behavior transitions
      let desiredSpeed = e.patrolSpeed;
      if (e.pauseTimer > 0) {
        e.pauseTimer = Math.max(0, e.pauseTimer - dt);
        desiredSpeed = 0;
        if (e.state === 'CHASE' && spottedSlot !== null) {
          const sp = this.players[spottedSlot];
          const lookYaw = Math.atan2(sp.x - e.x, sp.z - e.z);
          e.yaw += normalizeAngle(lookYaw - e.yaw) * Math.min(1, dt * 10);
        } else if (e.behaviorMode === 'listen') {
          e.searchScanPhase += dt * 4.2;
          e.yaw += Math.sin(e.searchScanPhase) * dt * 2.2;
        }
      } else if (e.state === 'CHASE') {
        const rageBoost = e.personality === 'perfectionist' ? e.rage * 0.48 : e.rage * 0.25;
        desiredSpeed = e.chaseSpeed + rageBoost;
        e.behaviorMode = 'chase';
        e.behaviorLabel =
          e.personality === 'perfectionist' && e.rage > 0.45
            ? 'В ярости!'
            : e.personality === 'acoustic_stalker'
              ? 'Перехват!'
              : 'Охота!';
        if (spottedSlot === null) {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            // Miss Thavel sweeps forward past the last corner she saw the student turn!
            if (e.personality === 'apex_predator' && this.world.navGrid) {
              const overshoot = this.world.navGrid.findNearestClearPoint(
                e.targetPos.x + e.lastKnownDirX * 2.6,
                e.targetPos.z + e.lastKnownDirZ * 2.6,
                ENEMY_RADIUS,
              );
              e.targetPos = overshoot;
              e.state = 'INVESTIGATE';
              e.behaviorMode = 'stalk';
              e.behaviorLabel = 'Идёт по следу';
              e.path = this.computeWaypointPath(e.x, e.z, overshoot.x, overshoot.z);
              e.stateTimer = 3.2;
            } else {
              e.state = 'SEARCH';
              e.behaviorMode = 'search';
              e.behaviorLabel = 'Ищет рядом';
              e.stateTimer = 3.0;
              e.searchScanPhase = 0;
              if (e.id === 'circle') {
                let minD = 99;
                for (let pi = 0; pi < activeCount; pi++) {
                  const pl = this.players[pi];
                  if (pl.inClaireRoom === 'none') {
                    minD = Math.min(minD, Math.hypot(pl.x - e.x, pl.z - e.z));
                  }
                }
                this.audio.playCircleVoice('search', minD);
              }
            }
          }
        }
      } else if (e.state === 'INVESTIGATE') {
        desiredSpeed = e.investigateSpeed;
        e.stateTimer -= dt;
        const distToGoal = Math.hypot(e.targetPos.x - e.x, e.targetPos.z - e.z);
        if (distToGoal < 0.85 || e.stateTimer <= 0) {
          e.state = 'SEARCH';
          e.behaviorMode = e.behaviorMode === 'check_locker' ? 'check_locker' : 'search';
          e.behaviorLabel =
            e.behaviorMode === 'check_locker' ? 'Осматривает шкафчики' : 'Осматривается';
          e.stateTimer = e.behaviorMode === 'check_locker' ? 2.8 : 2.5;
          e.searchScanPhase = 0;
          if (e.id === 'circle') {
            let minD = 99;
            for (let pi = 0; pi < activeCount; pi++) {
              const pl = this.players[pi];
              if (pl.inClaireRoom === 'none') {
                minD = Math.min(minD, Math.hypot(pl.x - e.x, pl.z - e.z));
              }
            }
            this.audio.playCircleVoice('search', minD);
          }
        }
      } else if (e.state === 'SEARCH') {
        desiredSpeed = 0;
        e.stateTimer -= dt;
        e.searchScanPhase += dt * (e.personality === 'acoustic_stalker' ? 3.2 : 2.2);
        e.yaw += Math.sin(e.searchScanPhase) * dt * 2.0;
        if (e.stateTimer <= 0) {
          e.state = 'PATROL';
          e.behaviorMode = 'patrol';
          e.behaviorLabel = 'Патруль';
          e.sawPlayerSlot = null;
          e.path = [];
        }
      } else {
        desiredSpeed = e.patrolSpeed;
        if (!e.neutral) {
          e.behaviorMode = 'patrol';
          e.behaviorLabel =
            e.angerLevel >= 2
              ? 'В БЕШЕНСТВЕ!'
              : e.angerLevel >= 1
                ? 'Разъярена'
                : 'Патруль';
        } else if (e.graceReactTimer <= 0) {
          e.behaviorMode = 'patrol';
          e.behaviorLabel = getNeutralTeacherLabel(e.id);
          e.graceMood = 'calm';
        }
        const wp = WAYPOINTS[e.patrolOrder[e.patrolIndex]];
        e.targetPos = { x: wp.x, z: wp.z };
        e.targetY = 0;
        if (Math.hypot(wp.x - e.x, wp.z - e.z) < 0.85) {
          // Characteristic pauses at patrol nodes (angered Miss Bloomie skips long stops)
          if (e.personality === 'principal' && e.patrolIndex % 2 === 1) {
            e.pauseTimer = 2.2;
            e.graceMood = 'inspect';
            e.graceReactTimer = 2.2;
            e.behaviorMode = 'inspect';
            e.behaviorLabel = 'Читает отчёт';
          } else if (e.personality === 'acoustic_stalker' && e.patrolIndex % 2 === 0 && e.angerLevel < 2) {
            e.pauseTimer = e.angerLevel > 0 ? 0.35 : 0.7;
            e.behaviorMode = 'listen';
            e.behaviorLabel = 'Прислушивается';
            e.searchScanPhase = 0;
          }
          this.advancePatrolWaypoint(e);
        }
      }

      // 3. Move smoothly along A* corridor without getting stuck on walls, doors, or furniture
      if (desiredSpeed > 0) {
        e.actualMoveSpeed = this.moveEnemySteered(e, desiredSpeed, dt);
        if (e.actualMoveSpeed > 0.25) {
          e.stepTimer -= dt;
          if (e.stepTimer <= 0) {
            e.stepTimer =
              e.state === 'CHASE' ? 0.34 : e.personality === 'principal' ? 0.72 : 0.62;
            let minPlayerD = 99;
            for (let i = 0; i < activeCount; i++) {
              const pl = this.players[i];
              if (pl.inClaireRoom !== 'none') continue;
              const pd = Math.hypot(pl.x - e.x, pl.z - e.z);
              if (pd < minPlayerD) minPlayerD = pd;
            }
            if (minPlayerD < 16) {
              this.audio.playEnemyFootstep(e.id, minPlayerD, e.state);
            }
          }
        }
      } else {
        e.actualMoveSpeed = 0;
      }

      // 4. Catch / attack check for hostile teachers
      if (!e.neutral && e.attackCooldown <= 0) {
        for (let i = 0; i < activeCount; i++) {
          const p = this.players[i];
          if (
            p.inClaireRoom !== 'none' ||
            p.claireEnterSeqTimer > 0 ||
            p.posture === 'downed' ||
            p.posture === 'carried' ||
            p.posture === 'detention' ||
            p.posture === 'eliminated' ||
            p.posture === 'hiding_locker' ||
            p.posture === 'hiding_desk' ||
            p.invulnTimer > 0
          ) {
            continue;
          }
          const dist = Math.hypot(p.x - e.x, p.z - e.z);
          const sameLevel = Math.abs(p.y - e.y) < 1.85;
          // Predatory close-range strike lunge wind-up + slash right before catching player
          if (
            sameLevel &&
            e.state === 'CHASE' &&
            dist < 2.25 &&
            e.attackLungeCooldown <= 0 &&
            this.hasLineOfSight(e.x, e.z, p.x, p.z)
          ) {
            e.attackAnim = 1.0;
            e.attackLungeCooldown = 1.35;
          }
          if (sameLevel && dist < 1.3 && this.hasLineOfSight(e.x, e.z, p.x, p.z)) {
            e.attackAnim = 1.0;
            const lethal = this.applyPlayerDamage(p, e.name, e.x, e.z, false, e.id);
            if (!lethal) {
              // DBD-style killer pause right after landing a non-lethal hit so the player can escape
              e.pauseTimer = KILLER_HIT_RECOVERY_SECONDS;
              e.attackCooldown = KILLER_HIT_RECOVERY_SECONDS + 0.6;
              e.behaviorLabel = 'Переводит дух';
              e.stateTimer = Math.max(e.stateTimer, KILLER_HIT_RECOVERY_SECONDS + 2.5);
              continue;
            }
            if (isDetentionTeacherId(e.id) && p.detentionCount < MAX_DETENTION_ESCAPES) {
              this.startTeacherCarry(e, p);
              break;
            }
            // Caught after 3 escapes -> fatal kill!
            p.detentionCount = MAX_DETENTION_ESCAPES;
            if (this.mode === '1p') {
              this.triggerJumpscare(e);
              return;
            }
            p.posture = 'eliminated';
            p.hidingId = null;
            p.tabletOpen = false;
            p.examQuiz = null;
            p.doorLockpickActive = false;
            e.state = 'SEARCH';
            e.behaviorMode = 'search';
            e.pauseTimer = KILLER_HIT_RECOVERY_SECONDS;
            e.attackCooldown = KILLER_HIT_RECOVERY_SECONDS + 0.8;
            e.stateTimer = 2.6;
            this.audio.playJumpscare(e.id);
            this.showToast(
              `P${p.slot + 1} пойман после 3 побегов! ${e.name} исключила его из матча.`,
              4.2,
            );
            const allOut =
              this.players[0].posture === 'eliminated' &&
              (this.mode !== '2p' || this.players[1].posture === 'eliminated');
            if (allOut) {
              this.triggerJumpscare(e);
              return;
            }
          }
        }
      }

      this.syncEnemyVisual(e, dt, e.actualMoveSpeed);
    }

    for (let i = 0; i < activeCount; i++) {
      this.players[i].threatLevel = THREE.MathUtils.damp(this.players[i].threatLevel, targetThreats[i], 5, dt);
    }
  }

  private computeHopPose(
    cycle: number,
    heightAmp: number,
  ): { hopHeight: number; squashY: number; forwardMult: number } {
    // 0..0.20 = pre-jump squash, 0.20..0.84 = parabolic hop arc, 0.84..1.0 = landing squash
    if (cycle < 0.2) {
      const t = cycle / 0.2;
      const sq = Math.sin(t * Math.PI);
      return {
        hopHeight: 0,
        squashY: 1 - sq * 0.16,
        forwardMult: 0.25,
      };
    }
    if (cycle < 0.84) {
      const airT = (cycle - 0.2) / 0.64;
      const arc = Math.sin(airT * Math.PI);
      return {
        hopHeight: arc * heightAmp,
        squashY: 1 + arc * 0.14,
        forwardMult: 1.48,
      };
    }
    const landT = (cycle - 0.84) / 0.16;
    const sq = Math.sin(landT * Math.PI);
    return {
      hopHeight: 0,
      squashY: 1 - sq * 0.19,
      forwardMult: 0.2,
    };
  }

  private updateLoafs(dt: number, activeCount: number): void {
    const nav = this.world.navGrid;

    for (const lf of this.loafs) {
      lf.greetCooldown = Math.max(0, lf.greetCooldown - dt);
      lf.excitedTimer = Math.max(0, lf.excitedTimer - dt);

      // Notice nearby players and do a happy excited boing!
      for (let i = 0; i < activeCount; i++) {
        const p = this.players[i];
        if (
          p.inClaireRoom !== 'none' ||
          p.claireEnterSeqTimer > 0 ||
          p.posture === 'hiding_locker' ||
          p.posture === 'hiding_desk'
        ) {
          continue;
        }
        const d = Math.hypot(p.x - lf.x, p.z - lf.z);
        if (d < 2.2 && lf.greetCooldown <= 0) {
          lf.excitedTimer = 1.65;
          lf.greetCooldown = 6.0;
          lf.pauseTimer = 0.75;
          lf.yaw = Math.atan2(p.x - lf.x, p.z - lf.z);
          break;
        }
      }

      if (lf.pauseTimer > 0) {
        lf.pauseTimer -= dt;
        // Excited idle mini-bounces or curious stationary breathing
        if (lf.excitedTimer > 0) {
          lf.hopCycle = (lf.hopCycle + dt * lf.hopFreq * 1.45) % 1;
          lf.hopPhase += dt * lf.hopFreq * Math.PI * 2;
          const pose = this.computeHopPose(lf.hopCycle, lf.hopHeightAmp * 1.15);
          lf.hopHeight = pose.hopHeight;
          lf.squashY = pose.squashY;
        } else {
          lf.hopHeight = THREE.MathUtils.damp(lf.hopHeight, 0, 14, dt);
          lf.squashY = THREE.MathUtils.damp(
            lf.squashY,
            1 + Math.sin(this.totalTime * 3.4 + lf.curiousOffset) * 0.03,
            10,
            dt,
          );
        }
        this.syncLoafVisual(lf, dt, false);
        continue;
      }

      // Navigate along A* waypoints across the entire school
      const wp = WAYPOINTS[lf.patrolOrder[lf.patrolIndex]];
      lf.targetPos = { x: wp.x, z: wp.z };
      if (Math.hypot(wp.x - lf.x, wp.z - lf.z) < 0.95) {
        lf.patrolIndex = (lf.patrolIndex + 1) % lf.patrolOrder.length;
        lf.path = [];
        lf.repathTimer = 0;
        if (lf.patrolIndex % 2 === 1) {
          lf.pauseTimer = 1.1 + Math.random() * 0.9;
        }
      }

      lf.repathTimer -= dt;
      if (lf.repathTimer <= 0 || lf.path.length === 0) {
        lf.repathTimer = 1.1;
        lf.path = this.computeWaypointPath(lf.x, lf.z, lf.targetPos.x, lf.targetPos.z);
      }

      let gx = lf.targetPos.x;
      let gz = lf.targetPos.z;
      if (lf.path.length > 0) {
        while (lf.path.length > 0 && Math.hypot(lf.path[0].x - lf.x, lf.path[0].z - lf.z) < 0.55) {
          lf.path.shift();
        }
        if (lf.path.length > 0) {
          gx = lf.path[0].x;
          gz = lf.path[0].z;
        }
      }

      const dx = gx - lf.x;
      const dz = gz - lf.z;
      const dist = Math.hypot(dx, dz);

      const rateMult = lf.excitedTimer > 0 ? 1.38 : 1.0;
      lf.hopCycle = (lf.hopCycle + dt * lf.hopFreq * rateMult) % 1;
      lf.hopPhase += dt * lf.hopFreq * rateMult * Math.PI * 2;
      const amp = lf.excitedTimer > 0 ? lf.hopHeightAmp * 1.48 : lf.hopHeightAmp;
      const hopPose = this.computeHopPose(lf.hopCycle, amp);
      lf.hopHeight = hopPose.hopHeight;
      lf.squashY = hopPose.squashY;

      if (dist > 0.12) {
        let dirX = dx / dist;
        let dirZ = dz / dist;
        const speed = lf.baseSpeed * (lf.excitedTimer > 0 ? 1.35 : 1.0) * hopPose.forwardMult;
        const step = speed * dt;

        let res = this.resolveCollisions(
          lf.x + dirX * step,
          lf.z + dirZ * step,
          lf.x,
          lf.z,
          LOAF_RADIUS,
          false,
        );
        let moved = Math.hypot(res.x - lf.x, res.z - lf.z);

        if (moved < step * 0.2 && nav) {
          const baseAng = Math.atan2(dirZ, dirX);
          for (const off of [0.65, -0.65, 1.2, -1.2]) {
            const sx = Math.cos(baseAng + off);
            const sz = Math.sin(baseAng + off);
            const probe = this.resolveCollisions(
              lf.x + sx * step,
              lf.z + sz * step,
              lf.x,
              lf.z,
              LOAF_RADIUS,
              false,
            );
            const pm = Math.hypot(probe.x - lf.x, probe.z - lf.z);
            if (pm > moved + 0.002) {
              res = probe;
              dirX = sx;
              dirZ = sz;
              break;
            }
          }
        }

        lf.x = res.x;
        lf.z = res.z;
        const targetYaw = Math.atan2(dirX, dirZ);
        lf.yaw += normalizeAngle(targetYaw - lf.yaw) * Math.min(1, dt * 9);
      }

      // Anti-stuck safeguard so loafs smoothly skip blocked corners
      lf.stuckTimer += dt;
      if (lf.stuckTimer >= 0.6) {
        const net = Math.hypot(lf.x - lf.lastCheckX, lf.z - lf.lastCheckZ);
        lf.lastCheckX = lf.x;
        lf.lastCheckZ = lf.z;
        lf.stuckTimer = 0;
        if (net < 0.12) {
          lf.stuckCount++;
          lf.path = this.computeWaypointPath(lf.x, lf.z, lf.targetPos.x, lf.targetPos.z);
          if (lf.stuckCount >= 2) {
            lf.stuckCount = 0;
            lf.patrolIndex = (lf.patrolIndex + 1) % lf.patrolOrder.length;
            lf.path = [];
          }
        } else {
          lf.stuckCount = 0;
        }
      }

      this.syncLoafVisual(lf, dt, true);
    }
  }

  private syncLoafVisual(lf: LoafRuntime, dt: number, isMoving: boolean): void {
    const root = this.world.loafRoots[lf.id];
    const ctrl = this.world.loafCtrls[lf.id];
    root.position.set(lf.x, 0, lf.z);
    root.rotation.y = lf.yaw;
    ctrl?.updatePose({
      dt,
      isMoving,
      hopPhase: lf.hopPhase,
      hopHeight: lf.hopHeight,
      squashY: lf.squashY,
      excitedTimer: lf.excitedTimer,
      curiousLook: !isMoving ? Math.sin(this.totalTime * 1.9 + lf.curiousOffset) : 0,
      totalTime: this.totalTime,
    });
  }

  private updateDoors(dt: number, activeCount: number): void {
    const doors = this.world.animatedDoors;
    if (doors.length === 0) return;
    if (this.doorSoundCooldown > 0) this.doorSoundCooldown -= dt;

    for (const [door, remaining] of this.doorLocks.entries()) {
      const next = remaining - dt;
      if (next <= 0) {
        this.doorLocks.delete(door);
      } else {
        this.doorLocks.set(door, next);
      }
    }

    for (const d of doors) {
      let lockedByDetention = false;
      for (const room of DETENTION_ROOM_LIST) {
        if (!this.detentionLocked[room.teacherId]) continue;
        if (Math.hypot(d.doorCx - room.doorX, d.doorCz - room.doorZ) < 2.4) {
          lockedByDetention = true;
          break;
        }
      }
      if (lockedByDetention || (this.doorLocks.get(d) ?? 0) > 0) {
        d.targetAngle = 0;
        d.wasOpen = false;
        d.angle = THREE.MathUtils.damp(d.angle, 0, 14, dt);
        d.pivot.rotation.y = d.angle;
        continue;
      }

      let nearestDist = Infinity;
      let nearestX = d.doorCx;
      let nearestZ = d.doorCz;

      // Active players trigger doors automatically (use shared doorway center so both leaves open together)
      for (let i = 0; i < activeCount; i++) {
        if (!this.isSlotActiveInMatch(i)) continue;
        const p = this.players[i];
        if (
          p.inClaireRoom !== 'none' ||
          p.claireEnterSeqTimer > 0 ||
          p.posture === 'hiding_locker' ||
          p.y > 1.8
        ) {
          continue;
        }
        const dist = Math.hypot(p.x - d.doorCx, p.z - d.doorCz);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestX = p.x;
          nearestZ = p.z;
        }
      }

      // All active teachers (including neutral Miss Grace) trigger doors automatically
      for (const e of this.enemies) {
        if (!e.active || e.y > 1.8) continue;
        const dist = Math.hypot(e.x - d.doorCx, e.z - d.doorCz);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestX = e.x;
          nearestZ = e.z;
        }
      }

      const openDist = Math.max(2.6, d.halfSpan + 1.15);
      const closeDist = openDist + 0.55;

      if (nearestDist < openDist) {
        if (!d.wasOpen && Math.abs(d.angle) < 0.14) {
          const baseSwing = d.xWide
            ? nearestZ >= d.doorCz ? 1.45 : -1.45
            : nearestX >= d.doorCx ? -1.45 : 1.45;
          d.targetAngle = d.hingeAtMax ? -baseSwing : baseSwing;
          d.wasOpen = true;

          if (this.doorSoundCooldown <= 0) {
            let minPlayerDist = Infinity;
            for (let i = 0; i < activeCount; i++) {
              if (!this.isSlotActiveInMatch(i)) continue;
              if (this.mode === 'online' && i !== this.mySlot) continue;
              const pl = this.players[i];
              if (pl.inClaireRoom !== 'none') continue;
              const pd = Math.hypot(pl.x - d.doorCx, pl.z - d.doorCz);
              if (pd < minPlayerDist) minPlayerDist = pd;
            }
            if (minPlayerDist < 14) {
              this.audio.playDoorSwing(true, minPlayerDist);
              this.doorSoundCooldown = 0.25;
            }
          }
        }
      } else if (nearestDist > closeDist) {
        if (Math.abs(d.targetAngle) > 0.05 && this.doorSoundCooldown <= 0) {
          let minPlayerDist = Infinity;
          for (let i = 0; i < activeCount; i++) {
            if (!this.isSlotActiveInMatch(i)) continue;
            if (this.mode === 'online' && i !== this.mySlot) continue;
            const pl = this.players[i];
            if (pl.inClaireRoom !== 'none') continue;
            const pd = Math.hypot(pl.x - d.doorCx, pl.z - d.doorCz);
            if (pd < minPlayerDist) minPlayerDist = pd;
          }
          if (minPlayerDist < 14) {
            this.audio.playDoorSwing(false, minPlayerDist);
            this.doorSoundCooldown = 0.25;
          }
        }
        d.targetAngle = 0;
        if (Math.abs(d.angle) < 0.1) d.wasOpen = false;
      }

      d.angle = THREE.MathUtils.damp(d.angle, d.targetAngle, 7.5, dt);
      d.pivot.rotation.y = d.angle;
    }
  }

  private updateCctvDetections(activeCount: number): void {
    const thavel = this.enemies.find((en) => en.id === 'thavel');
    for (let i = 0; i < activeCount; i++) {
      if (!this.isSlotActiveInMatch(i)) continue;
      const p = this.players[i];
      const prevGlitch = p.cctvThavelGlitch;
      p.cctvEnemyDetected = false;
      p.cctvDetectedNames = [];
      p.cctvDetectedEnemyIds = [];
      if (!p.tabletOpen || p.tabletMode !== 'cctv') {
        p.cctvThavelGlitch = 0;
        continue;
      }

      const cam = this.cctvCameras[p.cctvIndex];
      cam.getWorldDirection(_camForward);
      let thavelInterference = 0;

      for (const e of this.enemies) {
        if (!e.active || e.neutral) continue;
        _toEnemy.set(e.x - cam.position.x, 1.6 - cam.position.y, e.z - cam.position.z);
        const dist = _toEnemy.length();
        if (dist > 19) continue;
        _toEnemy.normalize();
        const dot = _camForward.dot(_toEnemy);
        if (dot > 0.62 && this.hasLineOfSight(cam.position.x, cam.position.z, e.x, e.z)) {
          p.cctvEnemyDetected = true;
          p.cctvDetectedNames.push(e.name);
          p.cctvDetectedEnemyIds.push(e.id);
          if (e.id === 'thavel') {
            thavelInterference = 1.0;
          }
        } else if (e.id === 'thavel' && dist < 12 && this.hasLineOfSight(cam.position.x, cam.position.z, e.x, e.z)) {
          thavelInterference = Math.max(thavelInterference, 0.45);
        }
      }

      if (thavel && thavel.active && thavelInterference === 0) {
        const camDef = CCTV_CAMERAS[p.cctvIndex];
        if (camDef && Math.hypot(thavel.x - camDef.x, thavel.z - camDef.z) < 9.5) {
          thavelInterference = 0.28;
        }
      }

      p.cctvThavelGlitch = thavelInterference;
      if (thavelInterference >= 0.4 && prevGlitch < 0.4 && p.thavelGlitchAudioCooldown <= 0) {
        this.audio.playCctvStaticGlitch();
        p.thavelGlitchAudioCooldown = 1.8;
      }
    }
  }

  private resolveLocationLabel(x: number, z: number, camLabel: string): string {
    let bestRoomName: string | null = null;
    let bestRoomArea = Infinity;
    for (const r of ROOM_LABELS) {
      const hw = r.w * 0.5 + 1.5;
      const hd = r.d * 0.5 + 1.5;
      if (Math.abs(x - r.x) <= hw && Math.abs(z - r.z) <= hd) {
        const area = r.w * r.d;
        if (area < bestRoomArea) {
          bestRoomArea = area;
          bestRoomName = r.name;
        }
      }
    }
    if (bestRoomName) return bestRoomName;

    let nearestRoom: string | null = null;
    let nearestDist = 14;
    for (const r of ROOM_LABELS) {
      const d = Math.hypot(x - r.x, z - r.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearestRoom = r.name;
      }
    }
    if (nearestRoom) return nearestRoom;

    return camLabel.replace(/^CAM\s*\d+:\s*/i, '').trim() || 'Коридор';
  }

  private triggerCctvPing(p: PlayerRuntime): void {
    if (!p.cctvEnemyDetected || p.cctvDetectedEnemyIds.length === 0) return;
    const camDef = CCTV_CAMERAS[p.cctvIndex];
    const camLabel = camDef?.label ?? '';
    let added = false;

    for (const enemyId of p.cctvDetectedEnemyIds) {
      const e = this.enemies.find((en) => en.id === enemyId);
      if (!e) continue;
      const locationLabel = this.resolveLocationLabel(e.x, e.z, camLabel);
      const existing = this.cctvPings.find((pg) => pg.enemyId === e.id);
      if (existing) {
        existing.x = e.x;
        existing.z = e.z;
        existing.locationLabel = locationLabel;
        existing.bySlot = p.slot;
        existing.timeLeft = CCTV_PING_DURATION;
        existing.maxTime = CCTV_PING_DURATION;
      } else {
        this.cctvPings.push({
          id: `ping_${e.id}`,
          enemyId: e.id,
          enemyName: e.name,
          initial: e.initial,
          x: e.x,
          z: e.z,
          locationLabel,
          bySlot: p.slot,
          timeLeft: CCTV_PING_DURATION,
          maxTime: CCTV_PING_DURATION,
        });
      }
      added = true;
    }

    if (added) {
      this.audio.playCctvPing();
      this.input.vibrate(p.slot, 0.22, 0.18, 95);
      this.emitHud(true);
    }
  }

  private activateThavelSafely(thavel: EnemyRuntime): void {
    const activeCount = this.mode === '2p' ? 2 : 1;
    const nav = this.world.navGrid;
    const candidateIds = [14, 9, 15, 7, 1, 2, 11, 6, 12, 13, 3, 4, 8, 10];

    let bestPt: { x: number; z: number } | null = null;
    let bestWpId = 14;
    let bestScore = -Infinity;

    for (const wpId of candidateIds) {
      const wp = WAYPOINTS[wpId];
      if (!wp) continue;
      const pt = nav ? nav.findNearestClearPoint(wp.x, wp.z, ENEMY_RADIUS) : { x: wp.x, z: wp.z };

      let minDist = Infinity;
      let anyLos = false;
      let anyInFront = false;
      for (let i = 0; i < activeCount; i++) {
        const pl = this.players[i];
        const d = Math.hypot(pt.x - pl.x, pt.z - pl.z);
        if (d < minDist) minDist = d;
        if (this.hasLineOfSight(pt.x, pt.z, pl.x, pl.z)) {
          anyLos = true;
        }
        const angToCand = Math.atan2(pt.x - pl.x, pt.z - pl.z);
        const lookYaw = pl.yaw + Math.PI;
        if (d < 28 && Math.abs(normalizeAngle(angToCand - lookYaw)) < 1.15) {
          anyInFront = true;
        }
      }

      // Strongly forbid spawning right in front or within LOS; prefer >= 22m away
      const score =
        minDist +
        (!anyLos ? 1000 : 0) +
        (!anyInFront ? 400 : 0) +
        (minDist >= 22 ? 250 : 0);

      if (score > bestScore) {
        bestScore = score;
        bestPt = pt;
        bestWpId = wpId;
      }
    }

    const spawnPt = bestPt ?? { x: WAYPOINTS[14].x, z: WAYPOINTS[14].z };
    thavel.active = true;
    thavel.x = spawnPt.x;
    thavel.z = spawnPt.z;
    thavel.lastCheckX = spawnPt.x;
    thavel.lastCheckZ = spawnPt.z;
    thavel.state = 'PATROL';
    thavel.behaviorMode = 'patrol';
    thavel.behaviorLabel = 'Патруль';
    thavel.pauseTimer = 0.6;
    thavel.sawPlayerSlot = null;
    thavel.stuckCount = 0;
    thavel.stuckTimer = 0;

    const patrolIdx = thavel.patrolOrder.indexOf(bestWpId);
    thavel.patrolIndex =
      patrolIdx >= 0 ? (patrolIdx + 1) % thavel.patrolOrder.length : 0;
    const nextWp = WAYPOINTS[thavel.patrolOrder[thavel.patrolIndex]];
    thavel.targetPos = { x: nextWp.x, z: nextWp.z };
    thavel.lastGoalX = nextWp.x;
    thavel.lastGoalZ = nextWp.z;
    thavel.path = this.computeWaypointPath(thavel.x, thavel.z, nextWp.x, nextWp.z);
    thavel.yaw = Math.atan2(nextWp.x - thavel.x, nextWp.z - thavel.z);
  }

  private beginClaireDoorCutscene(p: PlayerRuntime): void {
    if (p.claireEnterSeqTimer > 0 || p.claireTransitionPhase !== 'none') return;
    p.claireSavedSchoolPos = {
      x: SCHOOL_CLAIRE_EXIT_RETURN_POS.x,
      z: SCHOOL_CLAIRE_EXIT_RETURN_POS.z,
      yaw: SCHOOL_CLAIRE_EXIT_RETURN_POS.yaw,
    };
    p.tabletOpen = false;
    p.examQuiz = null;
    p.posture = 'normal';
    p.crouchToggled = false;
    p.vx = 0;
    p.vz = 0;
    p.prompt = null;
    p.claireEnterStartPos = { x: p.x, z: p.z, yaw: p.yaw };
    p.claireEnterSeqTimer = 0.001;
    p.claireEnterDoorOpened = false;
    p.claireEnterStepAccum = 0;
    p.interactAnim = 0.7;
  }

  private beginClaireTransition(
    p: PlayerRuntime,
    target: 'none' | 'good' | 'bad',
    kind: 'enter' | 'exit' | 'demon_warp',
  ): void {
    if (p.claireTransitionPhase !== 'none') return;
    if (kind === 'enter') {
      p.claireSavedSchoolPos = {
        x: SCHOOL_CLAIRE_EXIT_RETURN_POS.x,
        z: SCHOOL_CLAIRE_EXIT_RETURN_POS.z,
        yaw: SCHOOL_CLAIRE_EXIT_RETURN_POS.yaw,
      };
      this.audio.playClaireDoorChime();
    } else if (kind === 'exit') {
      this.audio.playClaireDoorChime();
    } else {
      this.audio.playClaireWarpWhoosh();
    }
    p.tabletOpen = false;
    p.examQuiz = null;
    p.claireTransitionPhase = 'out';
    p.claireTransitionKind = kind;
    p.claireTransitionTarget = target;
  }

  private triggerClaireJumpscare(victim: PlayerRuntime): void {
    this.phase = 'jumpscare';
    this.jumpscareTimer = 0;
    this.jumpscareKillerId = 'claire';
    this.jumpscareKillerName = 'Swap Claire (Демон)';
    this.claireTargetSlot = victim.slot;
    this.jumpscareYaw = Math.atan2(victim.x - this.clairePos.x, victim.z - this.clairePos.z);
    this.updateClaireJumpscareStage(0);
    this.audio.setCarriedScreamLevel(0);
    this.audio.playJumpscare('claire');
    if (this.hasSeparateP2Audio()) {
      this.audioP2.setCarriedScreamLevel(0);
      this.audioP2.playJumpscare('claire');
    }
    this.input.vibrate(victim.slot, 1.0, 1.0, 750);
    this.emitHud(true);
  }

  private updateClaireJumpscareStage(progress: number): void {
    const room = this.world.claireRoom;
    const demonCtrl = this.world.claireDemonCtrl;
    const princessCtrl = this.world.clairePrincessCtrl;
    if (princessCtrl) princessCtrl.group.visible = false;
    this.world.claireRoot.visible = true;
    this.world.claireRoot.position.set(this.clairePos.x, this.clairePos.y, this.clairePos.z);
    this.world.claireRoot.rotation.y = this.jumpscareYaw;
    if (room) room.setRealmView('bad');

    if (demonCtrl) {
      demonCtrl.group.visible = true;
      demonCtrl.updateJumpscarePose(progress, this.totalTime);
      demonCtrl.getHeadWorldPosition(_tmpTarget);
    } else {
      _tmpTarget.set(this.clairePos.x, this.clairePos.y + 2.3, this.clairePos.z);
    }

    const faceX = _tmpTarget.x;
    const faceY = _tmpTarget.y + 0.14;
    const faceZ = _tmpTarget.z;
    const fwdX = Math.sin(this.jumpscareYaw);
    const fwdZ = Math.cos(this.jumpscareYaw);
    const rightX = Math.cos(this.jumpscareYaw);
    const rightZ = -Math.sin(this.jumpscareYaw);

    let camDist = 2.15;
    let camYOffset = -0.18;
    let fov = 72;
    let roll = 0;
    let shakeAmp = 0.014;
    let eyeIntensity = 4.2;

    if (progress < 0.24) {
      // Act 1: Shadow crouch & crooked head-snap stare — slow, dreadful creep-in
      const t = progress / 0.24;
      const ease = t * t * (3 - 2 * t);
      camDist = THREE.MathUtils.lerp(2.15, 1.58, ease);
      camYOffset = THREE.MathUtils.lerp(-0.22, -0.06, ease);
      fov = THREE.MathUtils.lerp(72, 64, ease);
      roll = THREE.MathUtils.lerp(0, -0.11, ease);
      shakeAmp = 0.012 + ease * 0.018;
      eyeIntensity = 3.8 + ease * 2.8 + Math.sin(this.totalTime * 22) * 0.8;
    } else if (progress < 0.58) {
      // Act 2: Explosive twin-claw pounce & yank into her grinning face
      const t = (progress - 0.24) / 0.34;
      if (t < 0.28) {
        // Sudden shock recoil on grab impact
        const r = t / 0.28;
        const pop = Math.sin(r * Math.PI);
        camDist = THREE.MathUtils.lerp(1.58, 1.88, pop);
        fov = 64 + pop * 30;
        roll = -0.11 + r * 0.28;
        shakeAmp = 0.085;
        eyeIntensity = 10.5;
      } else {
        // Yank straight into her claws
        const y = (t - 0.28) / 0.72;
        const yank = 1 - Math.pow(1 - y, 3);
        camDist = THREE.MathUtils.lerp(1.62, 1.02, yank);
        camYOffset = THREE.MathUtils.lerp(-0.08, -0.14, yank);
        fov = THREE.MathUtils.lerp(88, 82, yank);
        roll = Math.sin(this.totalTime * 46) * 0.14;
        shakeAmp = 0.055;
        eyeIntensity = 7.4 + Math.sin(this.totalTime * 54) * 2.4;
      }
    } else {
      // Act 3: Manic lift, violent dutch-angle shake, strobe & final lens lunge
      const t = (progress - 0.58) / 0.42;
      const lunge = Math.pow(t, 1.8);
      camDist = THREE.MathUtils.lerp(1.02, 0.66, lunge);
      camYOffset = THREE.MathUtils.lerp(-0.14, -0.02, Math.min(1, t * 1.4));
      fov = THREE.MathUtils.lerp(82, 106, lunge);
      roll = Math.sin(this.totalTime * 62) * (0.16 + t * 0.14);
      shakeAmp = 0.065 + t * 0.06;
      const strobe = Math.sin(this.totalTime * 68) > 0 ? 11.5 : 3.2;
      eyeIntensity = strobe;
    }

    const jitterH = Math.sin(this.totalTime * 71) * shakeAmp;
    const jitterV = Math.cos(this.totalTime * 63) * shakeAmp;

    this.jumpscareCamera.fov = fov;
    this.jumpscareCamera.position.set(
      faceX + fwdX * camDist + rightX * jitterH,
      faceY + camYOffset + jitterV,
      faceZ + fwdZ * camDist + rightZ * jitterH,
    );
    this.jumpscareCamera.lookAt(faceX, faceY - 0.08, faceZ);
    this.jumpscareCamera.rotateZ(roll);
    this.world.claireEyesLight.color.setHex(0xef4444);
    this.world.claireEyesLight.intensity = eyeIntensity;

    this.players[0].flashlight.visible = true;
    this.players[0].flashlight.position.copy(this.jumpscareCamera.position);
    this.players[0].flashlightTarget.position.set(faceX, faceY - 0.16, faceZ);
    this.players[0].flashlight.intensity = 9.5;
    this.players[1].flashlight.intensity = 0;
  }

  private updateClaireRoomAndAI(
    dt: number,
    activeCount: number,
    inputs: ReadonlyArray<ReturnType<InputManager['poll']>[number]>,
  ): void {
    const room = this.world.claireRoom;
    // Animate emerald door beacon inside the school
    this.world.claireDoorBeaconMat.opacity = 0.56 + Math.sin(this.totalTime * 3.8) * 0.28;

    // 0. Update animated green ClaireDoor + player run-inside cutscene
    let doorTargetAngle = 0;
    let portalTargetOpacity = 0.14 + Math.sin(this.totalTime * 2.4) * 0.05;
    for (let i = 0; i < activeCount; i++) {
      const p = this.players[i];
      if (p.claireEnterSeqTimer <= 0) continue;

      p.claireEnterSeqTimer += dt;
      const t = p.claireEnterSeqTimer;
      const doorYaw = -Math.PI / 2; // faces +X straight into Claire's green door!

      if (t < 0.34) {
        // Phase 1: step up cleanly in front of the green door handle
        const u = Math.min(1, t / 0.34);
        const ease = 1 - Math.pow(1 - u, 3);
        p.x = THREE.MathUtils.lerp(p.claireEnterStartPos.x, 61.34, ease);
        p.z = THREE.MathUtils.lerp(p.claireEnterStartPos.z, SCHOOL_CLAIRE_DOOR_POS.z, ease);
        const dy = normalizeAngle(doorYaw - p.claireEnterStartPos.yaw);
        p.yaw = p.claireEnterStartPos.yaw + dy * ease;
        p.pitch = THREE.MathUtils.damp(p.pitch, 0.02, 10, dt);
        p.eyeY = THREE.MathUtils.damp(p.eyeY, 1.66, 10, dt);
        p.moveSpeed = 2.6;
        p.sprinting = false;
        p.bobPhase += dt * 9.5;
        p.interactAnim = 0.72;
        p.claireEnterStepAccum += dt;
        if (p.claireEnterStepAccum >= 0.34) {
          p.claireEnterStepAccum = 0;
          this.audio.playFootstep('walk', {
            speed: 2.6,
            noiseMult: getCharacterModifiers(p.characterId).noiseMult,
            surface: 'school',
          });
        }
      } else if (t < 0.98) {
        // Phase 2: reach out & swing the green door wide open, revealing the sunlit meadow portal!
        if (!p.claireEnterDoorOpened) {
          p.claireEnterDoorOpened = true;
          this.audio.playDoorSwing(true, 0);
          this.audio.playClaireDoorChime();
        }
        p.x = THREE.MathUtils.damp(p.x, 61.42, 8, dt);
        p.z = THREE.MathUtils.damp(p.z, SCHOOL_CLAIRE_DOOR_POS.z, 8, dt);
        p.yaw = doorYaw;
        p.pitch = THREE.MathUtils.damp(p.pitch, 0.01, 10, dt);
        p.moveSpeed = 0.35;
        p.sprinting = false;
        p.interactAnim = t < 0.72 ? 1.0 : 0.45;
        doorTargetAngle = 1.72; // swings inward (+X) into Claire's realm
        portalTargetOpacity = 0.96;
      } else {
        // Phase 3: sprint straight through the open green doorway into the sunlit meadow!
        const u = Math.min(1, (t - 0.98) / 0.85);
        const ease = u * u * (3 - 2 * u);
        p.x = THREE.MathUtils.lerp(61.42, 63.72, ease);
        p.z = SCHOOL_CLAIRE_DOOR_POS.z;
        p.yaw = doorYaw;
        p.pitch = THREE.MathUtils.damp(p.pitch, -0.02, 8, dt);
        p.eyeY = THREE.MathUtils.damp(p.eyeY, 1.68, 10, dt);
        p.moveSpeed = 6.2;
        p.sprinting = true;
        p.bobPhase += dt * 15.5;
        p.claireEnterStepAccum += dt;
        if (p.claireEnterStepAccum >= 0.23) {
          p.claireEnterStepAccum = 0;
          this.audio.playFootstep('sprint', {
            speed: 6.2,
            noiseMult: getCharacterModifiers(p.characterId).noiseMult,
            surface: 'school',
          });
        }
        doorTargetAngle = 1.72;
        portalTargetOpacity = 1.0;

        // Start smooth mint-white portal fade right as player dashes over the threshold
        if (t >= 1.38 && p.claireTransitionPhase === 'none' && room) {
          this.beginClaireTransition(p, 'good', 'enter');
        }
        // Failsafe if fade didn't start because room finished loading mid-run
        if (t >= 2.2 && !room) {
          p.claireEnterSeqTimer = 0;
          p.claireDoorCooldown = 1.5;
        }
      }
    }

    if (this.world.claireDoorPivot) {
      this.world.claireDoorPivot.rotation.y = THREE.MathUtils.damp(
        this.world.claireDoorPivot.rotation.y,
        doorTargetAngle,
        doorTargetAngle > 0.1 ? 6.8 : 4.2,
        dt,
      );
    }
    if (this.world.claireDoorPortalMat) {
      this.world.claireDoorPortalMat.opacity = THREE.MathUtils.damp(
        this.world.claireDoorPortalMat.opacity,
        portalTargetOpacity,
        7.5,
        dt,
      );
    }

    if (!room) return;

    // 1. Update smooth per-player enter/exit/demon_warp fade transitions
    for (let i = 0; i < activeCount; i++) {
      const p = this.players[i];
      if (p.claireTransitionPhase === 'none') continue;
      const speed = p.claireTransitionKind === 'demon_warp' ? 1.45 : 2.3;
      if (p.claireTransitionPhase === 'out') {
        p.claireTransitionAlpha = Math.min(1, p.claireTransitionAlpha + dt * speed);
        if (p.claireTransitionAlpha >= 1) {
          const target = p.claireTransitionTarget;
          if (target === 'good') {
            p.claireEnterSeqTimer = 0;
            p.claireEnterDoorOpened = false;
            p.claireEnterStepAccum = 0;
            p.claireDoorCooldown = 2.0;
            p.inClaireRoom = 'good';
            p.x = room.goodSpawnPos.x;
            p.z = room.goodSpawnPos.z;
            p.yaw = 0; // face -Z straight across the bright green meadow toward Claire!
            p.pitch = -0.02;
            p.eyeY = room.goodSpawnPos.y + 1.66;
            p.claireStayTimer = 0;
            const inCount = this.players
              .slice(0, activeCount)
              .filter((pl) => pl.inClaireRoom !== 'none').length;
            if (inCount === 1 && !this.claireIsDemon) {
              this.clairePos.x = room.goodClaireHomePos.x;
              this.clairePos.z = room.goodClaireHomePos.z;
              this.clairePos.y = room.getFloorHeight(this.clairePos.x, this.clairePos.z, 'good');
              this.claireAI.onPlayerEnter(false);
              this.audio.playClaireVoiceBlip(false);
            } else if (inCount === 2 && !this.claireIsDemon) {
              this.claireAI.onPlayerEnter(true);
              this.audio.playClaireVoiceBlip(false);
            }
          } else if (target === 'bad') {
            p.inClaireRoom = 'bad';
            p.x = room.badSpawnPos.x;
            p.z = room.badSpawnPos.z;
            p.yaw = 0; // face -Z straight toward Demon Claire in the bloody realm!
            p.pitch = 0.04;
            p.eyeY = room.badSpawnPos.y + 1.66;
            this.claireIsDemon = true;
            this.claireTransformingTimer = 0;
            this.clairePos.x = room.badClaireHomePos.x;
            this.clairePos.z = room.badClaireHomePos.z;
            this.clairePos.y = room.getFloorHeight(this.clairePos.x, this.clairePos.z, 'bad');
            this.claireTargetSlot = p.slot;
            this.input.vibrate(p.slot, 0.75, 0.85, 420);
          } else {
            p.claireEnterSeqTimer = 0;
            p.claireDoorCooldown = 2.8;
            p.inClaireRoom = 'none';
            p.x = p.claireSavedSchoolPos.x;
            p.z = p.claireSavedSchoolPos.z;
            p.yaw = p.claireSavedSchoolPos.yaw;
            p.pitch = 0;
            p.eyeY = 1.66;
            p.claireStayTimer = 0;
          }
          p.vx = 0;
          p.vz = 0;
          p.moveSpeed = 0;
          p.sprinting = false;
          p.claireTransitionPhase = 'in';
        }
      } else {
        p.claireTransitionAlpha = Math.max(0, p.claireTransitionAlpha - dt * (speed * 0.9));
        if (p.claireTransitionAlpha <= 0) {
          p.claireTransitionPhase = 'none';
          p.claireTransitionKind = null;
        }
      }
    }

    // 2. Check who is currently inside Claire's Room
    const insidePlayers: PlayerRuntime[] = [];
    for (let i = 0; i < activeCount; i++) {
      if (this.players[i].inClaireRoom !== 'none') insidePlayers.push(this.players[i]);
    }

    if (insidePlayers.length === 0) {
      // Everyone escaped back to school — calm Claire down and reset her form for next visit
      this.world.claireRoot.visible = false;
      this.world.claireEyesLight.intensity = 0;
      if (this.claireIsDemon || this.claireTransformingTimer > 0) {
        this.claireIsDemon = false;
        this.claireTransformingTimer = 0;
        this.claireWarpTriggered = false;
        this.claireTargetSlot = null;
        this.clairePrevYaw = this.claireYaw;
        this.claireAI.reset(true);
      }
      return;
    }

    // 3. Advance stay timer while in the sunny upper meadow
    for (const pl of insidePlayers) {
      if (pl.inClaireRoom === 'good' && !this.claireIsDemon && pl.claireTransitionPhase === 'none') {
        pl.claireStayTimer += dt;
        if (
          pl.claireStayTimer >= CLAIRE_MAX_STAY_SECONDS &&
          this.claireTransformingTimer <= 0 &&
          !this.claireWarpTriggered
        ) {
          this.claireTransformingTimer = 1.45;
          this.claireWarpTriggered = false;
          this.claireTargetSlot = pl.slot;
          this.claireAI.onTransformStart();
          this.audio.playClaireTransformRumble();
          this.audio.playClaireVoiceBlip(true);
          this.input.vibrate(pl.slot, 0.85, 0.9, 550);
          this.showToast('Клэр потеряла терпение… БЕГИТЕ!', 3.2);
        }
      }
    }

    // Transformation wind-up -> smooth warp into the bloody lower realm!
    if (this.claireTransformingTimer > 0) {
      this.claireTransformingTimer = Math.max(0, this.claireTransformingTimer - dt);
      if (this.claireTransformingTimer <= 0.45 && !this.claireWarpTriggered) {
        this.claireWarpTriggered = true;
        for (const pl of insidePlayers) {
          if (pl.inClaireRoom === 'good') {
            this.beginClaireTransition(pl, 'bad', 'demon_warp');
          }
        }
      }
    }

    // 4. Pick focus player (in Demon mode always chase closest active 'bad' player; otherwise stay target / first inside)
    let focus: PlayerRuntime = insidePlayers[0];
    if (this.claireIsDemon) {
      let bestBadDist = Infinity;
      for (const pl of insidePlayers) {
        if (pl.inClaireRoom === 'bad' && pl.claireTransitionPhase === 'none') {
          const pd = Math.hypot(pl.x - this.clairePos.x, pl.z - this.clairePos.z);
          if (pd < bestBadDist) {
            bestBadDist = pd;
            focus = pl;
          }
        }
      }
      this.claireTargetSlot = focus.slot;
    } else if (this.claireTargetSlot !== null) {
      const targeted = insidePlayers.find((pl) => pl.slot === this.claireTargetSlot);
      if (targeted) focus = targeted;
    }
    const zone: 'good' | 'bad' = this.claireIsDemon ? 'bad' : 'good';
    const dx = focus.x - this.clairePos.x;
    const dz = focus.z - this.clairePos.z;
    const dist = Math.hypot(dx, dz);

    // Determine player gaze / flashlight aim at Claire
    const fwdX = -Math.sin(focus.yaw);
    const fwdZ = -Math.cos(focus.yaw);
    const invD = dist > 0.01 ? 1 / dist : 0;
    const dotToClaire = -(dx * invD * fwdX + dz * invD * fwdZ);
    const lookingAtClaire = dotToClaire > 0.65;
    const shiningAtClaire = focus.flashlightOn && dotToClaire > 0.82 && dist < 14;
    const flashJustToggled = focus.flashlightOn !== focus.claireFlashlightPrev;
    focus.claireFlashlightPrev = focus.flashlightOn;
    const doorPos = zone === 'good' ? room.goodDoorPos : room.badDoorPos;
    const nearDoor = Math.hypot(focus.x - doorPos.x, focus.z - doorPos.z) < 9.5;

    // 5. Update smart personality AI (thinks, speaks & picks facial expression)
    const spoke = this.claireAI.update({
      dt,
      isDemon: this.claireIsDemon,
      playerCountInRoom: insidePlayers.length,
      hasReturnedBefore: true,
      timeInRoom: focus.claireStayTimer,
      maxTime: CLAIRE_MAX_STAY_SECONDS,
      playerDist: dist,
      playerSprinting: focus.sprinting,
      playerCrouching: focus.posture === 'crouching',
      flashlightOn: focus.flashlightOn,
      flashlightJustToggled: flashJustToggled,
      playerShiningAtClaire: shiningAtClaire,
      playerLookingAtClaire: lookingAtClaire,
      playerNearDoor: nearDoor,
      playerHasOreo: focus.oreoPacks > 0,
      examsCollected: this.examsCollected,
      demonSeesPlayer: this.claireIsDemon && dist < 38,
      isTransforming: this.claireTransformingTimer > 0,
    });
    if (spoke) {
      this.audio.playClaireVoiceBlip(this.claireIsDemon);
    }

    // 6. Claire movement: gentle curious roaming in meadow vs relentless hunt in bloody realm
    this.claireAttackCooldown = Math.max(0, this.claireAttackCooldown - dt);
    this.clairePauseTimer = Math.max(0, this.clairePauseTimer - dt);
    this.claireAttackAnim = Math.max(0, this.claireAttackAnim - dt * 2.2);

    if (this.claireIsDemon && focus.inClaireRoom === 'bad' && focus.claireTransitionPhase === 'none') {
      const chaseSpeed = 5.45;
      if (this.clairePauseTimer > 0) {
        this.claireSpeed = 0;
      } else if (dist > 0.5) {
        this.clairePos.x += (dx / dist) * chaseSpeed * dt;
        this.clairePos.z += (dz / dist) * chaseSpeed * dt;
        const cl = room.clampToRoom(this.clairePos.x, this.clairePos.z, 2.5);
        this.clairePos.x = cl.x;
        this.clairePos.z = cl.z;
        this.claireSpeed = chaseSpeed;
      } else {
        this.claireSpeed = 0;
      }
      this.claireYaw = Math.atan2(dx, dz);

      for (const pl of insidePlayers) {
        if (pl.inClaireRoom !== 'bad' || pl.claireTransitionPhase !== 'none') continue;
        const pd = Math.hypot(pl.x - this.clairePos.x, pl.z - this.clairePos.z);
        pl.threatLevel = Math.max(pl.threatLevel, THREE.MathUtils.clamp(1 - pd / 24, 0.25, 1));
        pl.hurtByChase = true;
        pl.enemyDist = pd;
        pl.enemyVisible = true;
        pl.nearestEnemyName = 'Swap Claire (Демон)';
      }

      if (this.claireAttackCooldown <= 0 && this.clairePauseTimer <= 0) {
        for (const pl of insidePlayers) {
          if (pl.inClaireRoom !== 'bad' || pl.claireTransitionPhase !== 'none' || pl.invulnTimer > 0) {
            continue;
          }
          const pd = Math.hypot(pl.x - this.clairePos.x, pl.z - this.clairePos.z);
          if (pd < 1.55) {
            this.claireAttackAnim = 1.0;
            this.clairePauseTimer = KILLER_HIT_RECOVERY_SECONDS;
            this.claireAttackCooldown = KILLER_HIT_RECOVERY_SECONDS + 0.6;
            const lethal = this.applyPlayerDamage(
              pl,
              'Swap Claire',
              this.clairePos.x,
              this.clairePos.z,
              true,
              'claire',
            );
            if (lethal) {
              this.triggerClaireJumpscare(pl);
              return;
            }
            break;
          }
        }
      }
    } else if (!this.claireIsDemon && this.claireTransformingTimer <= 0) {
      // Gentle curious Princess Claire drift — stays ~5.5–8m away or circles gracefully around home
      const targetDist = 6.2;
      if (dist > targetDist + 1.8 && dist < 34) {
        const stroll = 1.55;
        this.clairePos.x += (dx / dist) * stroll * dt;
        this.clairePos.z += (dz / dist) * stroll * dt;
        this.claireSpeed = stroll;
      } else {
        this.claireSpeed = 0;
      }
      this.claireYaw = Math.atan2(dx, dz);
    } else {
      this.claireSpeed = 0;
    }

    this.clairePos.y = room.getFloorHeight(this.clairePos.x, this.clairePos.z, zone);
    if (this.claireSpeed > 0.3 && dist < 18) {
      this.claireStepTimer -= dt;
      if (this.claireStepTimer <= 0) {
        if (this.claireIsDemon) {
          this.claireStepTimer = 0.32;
          this.audio.playEnemyFootstep('thavel', dist, 'CHASE');
        } else {
          this.claireStepTimer = 0.56;
          this.audio.playFootstep('walk', {
            speed: this.claireSpeed,
            distance: dist,
            surface: 'meadow',
          });
        }
      }
    } else {
      this.claireStepTimer = Math.min(this.claireStepTimer, 0.08);
    }
    this.world.claireRoot.visible = true;
    this.world.claireRoot.position.set(this.clairePos.x, this.clairePos.y, this.clairePos.z);
    this.world.claireRoot.rotation.y = this.claireYaw;

    const claireTurnRate =
      dt > 0.0001
        ? THREE.MathUtils.clamp(normalizeAngle(this.claireYaw - this.clairePrevYaw) / dt, -6, 6)
        : 0;
    this.clairePrevYaw = this.claireYaw;

    const pCtrl = this.world.clairePrincessCtrl;
    const dCtrl = this.world.claireDemonCtrl;
    if (this.claireIsDemon) {
      if (pCtrl) pCtrl.group.visible = false;
      if (dCtrl) {
        dCtrl.group.visible = true;
        dCtrl.setExpression(this.claireAI.eye, this.claireAI.mouth);
        dCtrl.updatePose({
          dt,
          speed: this.claireSpeed,
          mood: this.claireAI.mood,
          totalTime: this.totalTime,
          attackAnim: this.claireAttackAnim,
          turnRate: claireTurnRate,
        });
      }
      this.world.claireEyesLight.color.setHex(0xef4444);
      this.world.claireEyesLight.intensity = 4.6 + Math.sin(this.totalTime * 10) * 1.2;
    } else {
      if (dCtrl) dCtrl.group.visible = false;
      if (pCtrl) {
        pCtrl.group.visible = true;
        pCtrl.setExpression(this.claireAI.eye, this.claireAI.mouth);
        pCtrl.updatePose({
          dt,
          speed: this.claireSpeed,
          mood: this.claireAI.mood,
          totalTime: this.totalTime,
          attackAnim: 0,
          turnRate: claireTurnRate,
        });
      }
      this.world.claireEyesLight.intensity = 0;
    }

    // Consume unused inputs parameter cleanly
    void inputs;
  }

  private recoverStamina(p: PlayerRuntime, dt: number, rate: number): void {
    if (p.staminaRegenDelay > 0) {
      p.staminaRegenDelay = Math.max(0, p.staminaRegenDelay - dt);
      return;
    }
    if (p.stamina < 100) {
      p.stamina = Math.min(100, p.stamina + rate * dt);
    }
    if (p.staminaExhausted && p.stamina >= STAMINA_EXHAUST_RECOVER) {
      p.staminaExhausted = false;
    }
  }

  private createInitialSkillCheck(): DownedSkillCheckState & { timer: number; warned: boolean } {
    return {
      phase: 'waiting',
      needleAngle: 0,
      zoneStart: 120 + Math.random() * 135,
      zoneSize: 64,
      greatZoneSize: 15,
      progress: 0,
      hitsDone: 0,
      lastResult: 'none',
      timer: 0.78,
      warned: false,
    };
  }

  private alertNearestTeacherToNoise(x: number, z: number, label: string): void {
    const safePt = this.world.navGrid
      ? this.world.navGrid.findNearestClearPoint(x, z, ENEMY_RADIUS)
      : { x, z };
    let nearest: EnemyRuntime | null = null;
    let nearestDist = Infinity;
    for (const e of this.enemies) {
      if (!e.active || e.neutral) continue;
      const d = Math.hypot(safePt.x - e.x, safePt.z - e.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = e;
      }
    }
    if (!nearest || nearest.state === 'CHASE') return;
    nearest.state = 'INVESTIGATE';
    nearest.behaviorMode = 'inspect';
    nearest.behaviorLabel = label;
    nearest.targetPos = { x: safePt.x, z: safePt.z };
    nearest.lastGoalX = safePt.x;
    nearest.lastGoalZ = safePt.z;
    nearest.path = this.computeWaypointPath(nearest.x, nearest.z, safePt.x, safePt.z);
    nearest.repathTimer = 0.25;
    nearest.stateTimer = Math.max(nearest.stateTimer, 9.0);
  }

  private completeSelfRescue(p: PlayerRuntime): void {
    p.posture = 'normal';
    p.downedTimer = 0;
    p.rescueProgress = 0;
    p.downedSkillCheck = null;
    p.hearts = SELF_RESCUE_HEARTS;
    p.heartRegenTimer = HEART_REGEN_SECONDS;
    p.regenBoostTimer = SELF_RESCUE_REGEN_BOOST_SECONDS;
    p.invulnTimer = HIT_INVULN_SECONDS + 0.6;
    p.speedBoostTimer = 2.0;
    p.stamina = Math.max(p.stamina, 85);
    p.staminaExhausted = false;
    p.staminaRegenDelay = 0;
    this.rescuesCount++;
    this.audio.playTapeRip();
    this.audio.playHeartRegen();
    this.input.vibrate(p.slot, 0.45, 0.55, 220);
    this.showToast(
      `P${p.slot + 1} порвал скотч! +${formatHearts(SELF_RESCUE_HEARTS)} ❤ и ускоренная регенерация`,
      2.8,
    );
  }

  private updateDownedSkillCheck(
    p: PlayerRuntime,
    inp: ReturnType<InputManager['poll']>[0],
    dt: number,
  ): void {
    if (!p.downedSkillCheck) {
      p.downedSkillCheck = this.createInitialSkillCheck();
    }
    const sc = p.downedSkillCheck;

    const handleMiss = () => {
      sc.progress = Math.max(0, sc.progress - SELF_RESCUE_PROGRESS_MISS_PENALTY);
      p.downedTimer = Math.max(0, p.downedTimer - SELF_RESCUE_TIME_MISS_PENALTY);
      p.hitFlash = Math.max(p.hitFlash, 0.55);
      p.noiseLevel = 1.0;
      sc.lastResult = 'miss';
      sc.phase = 'feedback';
      sc.timer = 0.58;
      this.audio.playSkillCheckResult('miss');
      this.input.vibrate(p.slot, 0.85, 0.9, 280);
      this.spawnNoiseRing(p.x, p.z, 0xdc2626);
      this.alertNearestTeacherToNoise(p.x, p.z, 'Тревога: рывок скотча!');
    };

    if (sc.phase === 'waiting') {
      sc.timer -= dt;
      if (!sc.warned && sc.timer <= 0.36) {
        sc.warned = true;
        this.audio.playSkillCheckWarn();
      }
      if (sc.timer <= 0) {
        sc.phase = 'spinning';
        sc.needleAngle = 0;
        sc.lastResult = 'none';
      }
      return;
    }

    if (sc.phase === 'feedback') {
      sc.timer -= dt;
      if (sc.timer <= 0) {
        sc.phase = 'waiting';
        sc.timer = 0.55 + Math.random() * 0.42;
        sc.warned = false;
        sc.needleAngle = 0;
        sc.zoneStart = 105 + Math.random() * 155;
        sc.zoneSize = Math.max(46, 62 - sc.hitsDone * 6);
        sc.greatZoneSize = Math.max(11, 15 - sc.hitsDone * 1.5);
        sc.lastResult = 'none';
      }
      return;
    }

    // Spinning needle phase
    const speed = SKILL_CHECK_SPEED_DEG + sc.hitsDone * 22;
    sc.needleAngle += speed * dt;

    if (inp.interactJustPressed) {
      const inGreat =
        sc.needleAngle >= sc.zoneStart && sc.needleAngle <= sc.zoneStart + sc.greatZoneSize;
      const inGood =
        sc.needleAngle >= sc.zoneStart && sc.needleAngle <= sc.zoneStart + sc.zoneSize;

      if (inGreat) {
        sc.progress = Math.min(1, sc.progress + SELF_RESCUE_PROGRESS_GREAT);
        sc.hitsDone++;
        sc.lastResult = 'great';
        this.audio.playSkillCheckResult('great');
        this.input.vibrate(p.slot, 0.25, 0.65, 140);
        if (sc.progress >= 1) {
          this.completeSelfRescue(p);
          return;
        }
        sc.phase = 'feedback';
        sc.timer = 0.42;
      } else if (inGood) {
        sc.progress = Math.min(1, sc.progress + SELF_RESCUE_PROGRESS_GOOD);
        sc.hitsDone++;
        sc.lastResult = 'good';
        this.audio.playSkillCheckResult('good');
        this.input.vibrate(p.slot, 0.35, 0.25, 110);
        if (sc.progress >= 1) {
          this.completeSelfRescue(p);
          return;
        }
        sc.phase = 'feedback';
        sc.timer = 0.42;
      } else {
        handleMiss();
      }
      return;
    }

    if (sc.needleAngle > sc.zoneStart + sc.zoneSize + 10) {
      handleMiss();
    }
  }

  private startTeacherCarry(e: EnemyRuntime, p: PlayerRuntime): void {
    if (!isDetentionTeacherId(e.id)) return;
    const room = DETENTION_ROOMS[e.id];
    p.detentionCount = Math.min(MAX_DETENTION_ESCAPES, p.detentionCount + 1);
    p.posture = 'carried';
    p.carriedByEnemyId = e.id;
    p.detentionRoomId = e.id;
    p.hidingId = null;
    p.lockerSeqPhase = 'none';
    p.lockerDoorOpen = false;
    p.lockerSlatsAlpha = 0;
    p.tabletOpen = false;
    p.examQuiz = null;
    p.doorLockpickActive = false;
    p.downedSkillCheck = null;
    p.flashlightOn = false;
    p.heartRegenTimer = 0;
    p.regenBoostTimer = 0;
    p.invulnTimer = 2.0;

    e.carryingSlot = p.slot;
    e.carryTimer = 0;
    e.pauseTimer = 0;
    e.attackCooldown = 1.0;
    e.state = 'INVESTIGATE';
    e.behaviorMode = 'reprimand';
    e.behaviorLabel = `Несёт в «${room.shortName}»`;
    e.targetPos = { x: room.doorOutX, z: room.doorOutZ };
    e.path = this.computeWaypointPath(e.x, e.z, room.doorOutX, room.doorOutZ);
    e.repathTimer = 0.8;

    this.audio.playTapeRip();
    this.showToast(
      `${e.name} схватила P${p.slot + 1}! Несёт в «${room.roomName}» (${p.detentionCount}/${MAX_DETENTION_ESCAPES})`,
      3.8,
    );
    this.emitHud(true);
  }

  private lockPlayerInDetention(e: EnemyRuntime, p: PlayerRuntime): void {
    if (!isDetentionTeacherId(e.id)) return;
    const room = DETENTION_ROOMS[e.id];
    this.detentionLocked[e.id] = true;
    p.posture = 'detention';
    p.carriedByEnemyId = null;
    p.detentionRoomId = e.id;
    p.x = room.inX;
    p.y = 0;
    p.z = room.inZ;
    p.yaw = room.inYaw;
    p.pitch = 0;
    p.eyeY = 1.66;
    p.hearts = 1;
    p.doorLockpickActive = false;
    p.downedSkillCheck = null;
    p.invulnTimer = 1.2;
    p.stamina = Math.max(p.stamina, 75);
    p.staminaExhausted = false;

    e.carryingSlot = null;
    e.carryTimer = 0;
    e.attackAnim = 0.85;
    e.pauseTimer = 1.6;
    e.attackCooldown = 2.0;
    e.state = 'PATROL';
    e.behaviorMode = 'patrol';
    e.behaviorLabel = 'Заперла дверь';
    this.advancePatrolWaypoint(e);

    for (const d of this.world.animatedDoors) {
      if (Math.hypot(d.doorCx - room.doorX, d.doorCz - room.doorZ) < 2.4) {
        d.targetAngle = 0;
        d.angle = 0;
        d.wasOpen = false;
        d.pivot.rotation.y = 0;
      }
    }

    this.audio.playDoorLock();
    this.input.vibrate(p.slot, 0.7, 0.8, 280);
    const left = Math.max(0, MAX_DETENTION_ESCAPES - p.detentionCount);
    this.showToast(
      left > 0
        ? `${e.name} заперла P${p.slot + 1} в кабинете «${room.roomName}»! Взломайте дверь или ждите спасения (побегов осталось: ${left}).`
        : `${e.name} заперла P${p.slot + 1} в кабинете «${room.roomName}»! Это ПОСЛЕДНИЙ побег!`,
      4.5,
    );
    this.emitHud(true);
  }

  private unlockDetentionDoor(
    roomId: DetentionTeacherId,
    rescuer: PlayerRuntime | null,
    method: 'key' | 'lockpick' | 'quiz',
  ): void {
    const room = DETENTION_ROOMS[roomId];
    this.detentionLocked[roomId] = false;
    this.audio.playDoorUnlock();

    for (const d of this.world.animatedDoors) {
      if (Math.hypot(d.doorCx - room.doorX, d.doorCz - room.doorZ) < 2.4) {
        d.targetAngle = 1.45;
      }
    }

    let freedNames: string[] = [];
    for (const pl of this.players) {
      if (pl.posture === 'detention' && pl.detentionRoomId === roomId) {
        pl.posture = 'normal';
        pl.detentionRoomId = null;
        pl.doorLockpickActive = false;
        pl.downedSkillCheck = null;
        pl.hearts = Math.max(pl.hearts, 1.5);
        pl.heartRegenTimer = HEART_REGEN_SECONDS;
        pl.regenBoostTimer = SELF_RESCUE_REGEN_BOOST_SECONDS;
        pl.invulnTimer = HIT_INVULN_SECONDS + 1.0;
        pl.speedBoostTimer = 2.4;
        pl.stamina = Math.max(pl.stamina, 90);
        pl.staminaExhausted = false;
        this.rescuesCount++;
        freedNames.push(`P${pl.slot + 1}`);
        this.input.vibrate(pl.slot, 0.4, 0.55, 220);
      }
    }
    if (rescuer) {
      this.input.vibrate(rescuer.slot, 0.35, 0.45, 180);
    }

    const methodText =
      method === 'key' ? 'ключом' : method === 'quiz' ? 'коротким тестом' : 'взломом замка';
    this.showToast(
      freedNames.length > 0
        ? `Дверь «${room.roomName}» открыта ${methodText}! Свободны: ${freedNames.join(', ')}`
        : `Дверь «${room.roomName}» открыта ${methodText}!`,
      3.5,
    );
    this.emitHud(true);
  }

  private updateDoorLockpickSkillCheck(
    p: PlayerRuntime,
    roomId: DetentionTeacherId,
    inp: ReturnType<InputManager['poll']>[0],
    dt: number,
  ): void {
    if (!p.downedSkillCheck) {
      p.downedSkillCheck = this.createInitialSkillCheck();
    }
    const sc = p.downedSkillCheck;

    const handleMiss = () => {
      sc.progress = Math.max(0, sc.progress - DETENTION_LOCKPICK_MISS_PENALTY);
      p.hitFlash = Math.max(p.hitFlash, 0.55);
      p.noiseLevel = 1.0;
      sc.lastResult = 'miss';
      sc.phase = 'feedback';
      sc.timer = 0.56;
      this.audio.playSkillCheckResult('miss');
      this.input.vibrate(p.slot, 0.85, 0.9, 260);
      const room = DETENTION_ROOMS[roomId];
      this.spawnNoiseRing(room.doorOutX, room.doorOutZ, 0xdc2626);
      this.alertNearestTeacherToNoise(room.doorOutX, room.doorOutZ, 'Тревога: взлом двери!');
    };

    if (sc.phase === 'waiting') {
      sc.timer -= dt;
      if (!sc.warned && sc.timer <= 0.36) {
        sc.warned = true;
        this.audio.playSkillCheckWarn();
      }
      if (sc.timer <= 0) {
        sc.phase = 'spinning';
        sc.needleAngle = 0;
        sc.lastResult = 'none';
      }
      return;
    }

    if (sc.phase === 'feedback') {
      sc.timer -= dt;
      if (sc.timer <= 0) {
        sc.phase = 'waiting';
        sc.timer = 0.52 + Math.random() * 0.4;
        sc.warned = false;
        sc.needleAngle = 0;
        sc.zoneStart = 105 + Math.random() * 155;
        sc.zoneSize = Math.max(44, 62 - sc.hitsDone * 6);
        sc.greatZoneSize = Math.max(11, 15 - sc.hitsDone * 1.5);
        sc.lastResult = 'none';
      }
      return;
    }

    const speed = SKILL_CHECK_SPEED_DEG + sc.hitsDone * 20;
    sc.needleAngle += speed * dt;

    if (inp.interactJustPressed) {
      const inGreat =
        sc.needleAngle >= sc.zoneStart && sc.needleAngle <= sc.zoneStart + sc.greatZoneSize;
      const inGood =
        sc.needleAngle >= sc.zoneStart && sc.needleAngle <= sc.zoneStart + sc.zoneSize;

      if (inGreat || inGood) {
        sc.progress = Math.min(
          1,
          sc.progress + (inGreat ? DETENTION_LOCKPICK_GREAT : DETENTION_LOCKPICK_GOOD),
        );
        sc.hitsDone++;
        sc.lastResult = inGreat ? 'great' : 'good';
        this.audio.playSkillCheckResult(inGreat ? 'great' : 'good');
        this.input.vibrate(p.slot, 0.3, inGreat ? 0.65 : 0.25, 130);
        if (sc.progress >= 1) {
          this.unlockDetentionDoor(roomId, p, 'lockpick');
          return;
        }
        sc.phase = 'feedback';
        sc.timer = 0.4;
      } else {
        handleMiss();
      }
      return;
    }

    if (sc.needleAngle > sc.zoneStart + sc.zoneSize + 10) {
      handleMiss();
    }
  }

  private applyPlayerDamage(
    p: PlayerRuntime,
    attackerName: string,
    attackerX: number,
    attackerZ: number,
    inClaireRoom = false,
    attackerId?: EnemyId,
  ): boolean {
    p.hearts = Math.max(0, Math.round((p.hearts - 1) * 2) / 2);
    p.hitFlash = 1.0;
    p.tabletOpen = false;
    p.examQuiz = null;
    this.clearPlayerEmote(p, true);
    p.invulnTimer = HIT_INVULN_SECONDS;
    p.speedBoostTimer = HIT_SPEED_BOOST_SECONDS;
    this.audio.playPlayerHit(attackerId ?? attackerName);
    this.input.vibrate(p.slot, 0.85, 1.0, 320);

    if (p.hearts <= 0) {
      p.heartRegenTimer = 0;
      p.regenBoostTimer = 0;
      if (inClaireRoom) return true;
      return true;
    }

    // Reset 30-second auto-recovery timer after taking damage
    p.heartRegenTimer = HEART_REGEN_SECONDS;

    // Gentle push-back away from the killer so the player isn't body-blocked on impact
    const dx = p.x - attackerX;
    const dz = p.z - attackerZ;
    const len = Math.hypot(dx, dz);
    if (len > 0.001) {
      const pushDist = 0.72;
      const targetX = p.x + (dx / len) * pushDist;
      const targetZ = p.z + (dz / len) * pushDist;
      if (inClaireRoom && this.world.claireRoom) {
        const clamped = this.world.claireRoom.clampToRoom(targetX, targetZ, 2.5);
        p.x = clamped.x;
        p.z = clamped.z;
      } else {
        const resolved = this.resolveCollisions(targetX, targetZ, p.x, p.z, PLAYER_RADIUS, true, p.y);
        p.x = resolved.x;
        p.z = resolved.z;
      }
    }

    const hpText = formatHearts(p.hearts);
    this.showToast(
      this.mode === '2p'
        ? `P${p.slot + 1}: удар (${attackerName}) · ${hpText}/${MAX_HEARTS} ❤`
        : `Удар (${attackerName})! Осталось жизней: ${hpText}/${MAX_HEARTS}`,
      2.4,
    );
    return false;
  }

  private triggerJumpscare(killer: EnemyRuntime): void {
    this.phase = 'jumpscare';
    this.jumpscareTimer = 0;
    this.jumpscareKillerId = killer.id;
    this.jumpscareKillerName = killer.name;

    // Pick nearest active school player direction as preferred camera direction, then ensure wall-free sightline
    const activeCount = this.mode === '2p' ? 2 : 1;
    let targetPlayer = this.players[0];
    let bestPDist = Infinity;
    for (let i = 0; i < activeCount; i++) {
      const pl = this.players[i];
      if (pl.inClaireRoom !== 'none') continue;
      const d = Math.hypot(pl.x - killer.x, pl.z - killer.z);
      if (d < bestPDist) {
        bestPDist = d;
        targetPlayer = pl;
      }
    }

    const baseYaw = Math.atan2(targetPlayer.x - killer.x, targetPlayer.z - killer.z);
    const nav = this.world.navGrid;
    let chosenYaw = baseYaw;
    let bestClear = 0.55;

    for (let stepIdx = 0; stepIdx < 16; stepIdx++) {
      const sign = stepIdx % 2 === 0 ? 1 : -1;
      const offset = Math.ceil(stepIdx / 2) * ((Math.PI * 2) / 16) * sign;
      const yaw = baseYaw + offset;
      const sx = Math.sin(yaw);
      const sz = Math.cos(yaw);

      let clearDist = 0;
      for (let d = 0.35; d <= 1.85; d += 0.15) {
        const px = killer.x + sx * d;
        const pz = killer.z + sz * d;
        if (nav && (nav.isTallBlocker(px, pz) || !this.hasLineOfSight(killer.x, killer.z, px, pz))) {
          break;
        }
        clearDist = d;
      }

      if (clearDist > bestClear) {
        bestClear = clearDist;
        chosenYaw = yaw;
        if (clearDist >= 1.65) break;
      }
    }

    this.jumpscareYaw = chosenYaw;
    this.jumpscareMaxClearDist = Math.max(0.75, bestClear - 0.15);
    killer.yaw = chosenYaw;
    killer.attackAnim = 0;
    this.updateJumpscareStage(killer, 0, 0.016);

    this.audio.setCarriedScreamLevel(0);
    this.audio.playJumpscare(killer.id);
    if (this.hasSeparateP2Audio()) {
      this.audioP2.setCarriedScreamLevel(0);
      this.audioP2.playJumpscare(killer.id);
    }
    this.input.vibrate(0, 1.0, 1.0, 700);
    if (this.mode === '2p') this.input.vibrate(1, 1.0, 1.0, 700);
    this.emitHud(true);
  }

  private updateJumpscareStage(killer: EnemyRuntime, progress: number, _dt: number): void {
    const rig = this.world.enemyRigs[killer.id];
    killer.yaw = this.jumpscareYaw;
    rig.root.position.set(killer.x, killer.y, killer.z);
    rig.root.visible = true;
    rig.root.rotation.y = this.jumpscareYaw;

    if (rig.shadow) rig.shadow.visible = true;

    if (rig.is3dModel) {
      rig.bodyPlane.visible = false;
      rig.armPivot.visible = false;
      if (rig.teacherCtrl) {
        rig.teacherCtrl.group.visible = true;
        rig.teacherCtrl.updateJumpscarePose(progress, this.totalTime);
        rig.teacherCtrl.getHeadWorldPosition(_tmpTarget);
      } else if (rig.graceCtrl) {
        rig.graceCtrl.group.visible = true;
        rig.graceCtrl.updateJumpscarePose(progress, this.totalTime);
        rig.graceCtrl.getHeadWorldPosition(_tmpTarget);
      } else {
        _tmpTarget.set(killer.x, 2.3, killer.z);
      }
    } else {
      rig.bodyPlane.visible = true;
      rig.armPivot.visible = true;
      rig.root.rotation.y = this.jumpscareYaw;
      _tmpTarget.set(killer.x, rig.baseBodyY + 0.55, killer.z);
    }

    // Face center sits slightly above neck/head bone origin
    const faceY = _tmpTarget.y + (killer.id === 'bloomie' ? 0.14 : 0.18);
    const faceX = _tmpTarget.x;
    const faceZ = _tmpTarget.z;

    const fwdX = Math.sin(this.jumpscareYaw);
    const fwdZ = Math.cos(this.jumpscareYaw);

    let camDist = 1.3;
    let camYOffset = -0.08;
    let fov = 76;
    let shakeAmp = 0.025;
    let rollShake = 0;

    if (killer.id === 'circle') {
      // Towering giant compass slam: low angle looking up, heavy lunge & impact shudder
      const lunge = 1 - Math.pow(1 - Math.min(1, progress * 1.45), 3);
      camDist = THREE.MathUtils.lerp(1.62, 0.96, lunge);
      camYOffset = THREE.MathUtils.lerp(-0.22, -0.1, lunge);
      const impact = progress >= 0.28 && progress <= 0.62 ? (1 - (progress - 0.28) / 0.34) : 0;
      fov = 76 + impact * 12;
      shakeAmp = 0.018 + impact * 0.055;
      rollShake = Math.sin(this.totalTime * 46) * (0.04 + impact * 0.12);
    } else if (killer.id === 'thavel') {
      // Predator cross-slash: sudden close-up snap + frantic horizontal claw twitch
      const lunge = 1 - Math.pow(1 - Math.min(1, progress * 1.7), 3);
      camDist = THREE.MathUtils.lerp(1.68, 0.86, lunge);
      camYOffset = -0.06;
      const slashBurst = progress >= 0.24 && progress <= 0.55 ? 1 : 0;
      fov = progress < 0.24 ? 64 : 84 + slashBurst * 6;
      shakeAmp = 0.024 + slashBurst * 0.045;
      rollShake = Math.sin(this.totalTime * 54) * (0.05 + slashBurst * 0.1);
    } else if (killer.id === 'bloomie') {
      // Rapid double box-cutter jolt: tight maniac framing + staccato slashes
      const lunge = 1 - Math.pow(1 - Math.min(1, progress * 1.9), 3);
      camDist = THREE.MathUtils.lerp(1.48, 0.82, lunge);
      camYOffset = -0.04;
      const s1 = progress >= 0.15 && progress <= 0.35 ? 1 : 0;
      const s2 = progress >= 0.46 && progress <= 0.68 ? 1 : 0;
      const slash = Math.max(s1, s2);
      fov = 72 + slash * 14;
      shakeAmp = 0.022 + slash * 0.05;
      rollShake = (s1 ? -0.14 : s2 ? 0.14 : 0) + Math.sin(this.totalTime * 58) * 0.06;
    } else {
      const lunge = 1 - Math.pow(1 - Math.min(1, progress * 1.5), 3);
      camDist = THREE.MathUtils.lerp(1.55, 0.9, lunge);
      camYOffset = -0.08;
      fov = 74 + lunge * 8;
      shakeAmp = 0.022;
      rollShake = Math.sin(this.totalTime * 36) * 0.05;
    }

    camDist = Math.min(camDist, this.jumpscareMaxClearDist);

    const jx = Math.sin(this.totalTime * 61) * shakeAmp;
    const jy = Math.cos(this.totalTime * 53) * shakeAmp;

    const camX = faceX + fwdX * camDist + jx;
    const camY = Math.max(0.55, faceY + camYOffset + jy);
    const camZ = faceZ + fwdZ * camDist;

    this.jumpscareCamera.fov = fov;
    this.jumpscareCamera.position.set(camX, camY, camZ);
    this.jumpscareCamera.lookAt(faceX, faceY - 0.06, faceZ);
    this.jumpscareCamera.rotateZ(rollShake);

    // Dramatic pulsing eye light + flashlight illuminating corridor around killer
    const eyeHex =
      killer.id === 'bloomie'
        ? 0xfacc15
        : killer.id === 'grace'
          ? 0xa78bfa
          : 0xdc2626;
    rig.eyesLight.color.setHex(eyeHex);
    rig.eyesLight.intensity = 5.5 + Math.sin(this.totalTime * 44) * 2.5;

    this.players[0].flashlight.visible = true;
    this.players[0].flashlight.position.set(camX, camY, camZ);
    this.players[0].flashlightTarget.position.set(faceX, faceY - 0.25, faceZ);
    this.players[0].flashlight.intensity = 13.5;
    this.players[1].flashlight.intensity = 0;
  }

  private syncEnemyVisual(e: EnemyRuntime, dt: number, speedOverride?: number): void {
    const rig = this.world.enemyRigs[e.id];
    rig.root.position.set(e.x, e.y, e.z);
    // Keep rig.root.visible = true ALWAYS so eyesLight stays mounted in shader program; hide meshes & zero intensity instead
    rig.root.visible = true;

    if (!e.active) {
      rig.bodyPlane.visible = false;
      rig.armPivot.visible = false;
      if (rig.shadow) rig.shadow.visible = false;
      if (rig.graceCtrl) rig.graceCtrl.group.visible = false;
      if (rig.teacherCtrl) rig.teacherCtrl.group.visible = false;
      rig.eyesLight.intensity = 0;
      return;
    }

    if (rig.shadow) rig.shadow.visible = true;

    if (rig.is3dModel) {
      rig.bodyPlane.visible = false;
      rig.armPivot.visible = false;
      if (rig.graceCtrl) rig.graceCtrl.group.visible = true;
      if (rig.teacherCtrl) rig.teacherCtrl.group.visible = true;
      // Real 3D model faces true heading instead of flat billboarding
      rig.root.rotation.y = e.yaw;
      const moveSpeed =
        speedOverride !== undefined
          ? speedOverride
          : this.phase === 'menu' || e.state === 'SEARCH'
            ? 0
            : e.state === 'CHASE'
              ? e.chaseSpeed
              : e.state === 'INVESTIGATE'
                ? e.investigateSpeed
                : e.patrolSpeed;
      rig.graceCtrl?.updatePose(
        dt,
        moveSpeed,
        e.state,
        this.totalTime,
        e.id === 'grace' ? e.graceMood : undefined,
      );
      rig.teacherCtrl?.updatePose({
        dt,
        speed: moveSpeed,
        state: e.state,
        totalTime: this.totalTime,
        attackAnim: e.attackAnim,
        behaviorMode: e.distractTimer > 0 ? 'distracted' : e.behaviorMode,
        angerLevel: e.angerLevel,
      });
      const wantHex =
        e.state === 'CHASE'
          ? 0xdc2626
          : e.id === 'grace'
            ? 0xe0e7ff
            : e.id === 'bloomie'
              ? 0xfacc15
              : 0xf87171;
      if (rig.eyesLight.color.getHex() !== wantHex) {
        rig.eyesLight.color.setHex(wantHex);
      }
      rig.eyesLight.intensity = e.state === 'CHASE' ? 4.8 : e.id === 'grace' ? 2.8 : 2.1;
      return;
    }

    rig.bodyPlane.visible = true;
    rig.armPivot.visible = true;

    e.wobbleClock += dt;
    const steppedTime = Math.floor(e.wobbleClock * 9) / 9;
    const wobbleFreq = e.state === 'CHASE' ? 14 : 6.5;
    const tilt = Math.sin(steppedTime * wobbleFreq) * (e.state === 'CHASE' ? 0.11 : 0.055);
    const bounce = Math.abs(Math.sin(steppedTime * wobbleFreq)) * (e.state === 'CHASE' ? 0.14 : 0.06);

    rig.bodyPlane.rotation.z = tilt;
    rig.bodyPlane.position.y = rig.baseBodyY + bounce;

    e.swingPhase += dt * (e.state === 'CHASE' ? 9.5 : 3.2);
    const steppedSwing = Math.floor(e.swingPhase * 3) / 3;
    rig.armPivot.rotation.z = -0.35 + Math.sin(steppedSwing) * (e.state === 'CHASE' ? 0.65 : 0.18);
    rig.eyesLight.intensity = e.state === 'CHASE' ? 4.8 : 2.1;
  }

  private orientAllEnemiesToCamera(cam: THREE.Camera): void {
    for (const e of this.enemies) {
      if (!e.active) continue;
      const rig = this.world.enemyRigs[e.id];
      if (rig.is3dModel) continue;
      rig.root.rotation.y = Math.atan2(cam.position.x - e.x, cam.position.z - e.z);
    }
  }

  private renderFrame(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);

    const pickCamera = (p: PlayerRuntime) =>
      this.phase === 'playing' && p.tabletOpen && p.tabletMode === 'cctv'
        ? this.cctvCameras[p.cctvIndex]
        : p.camera;

    const applyViewportPlayerVisibility = (viewerSlot: PlayerSlot, isCctv: boolean) => {
      const viewer = this.players[viewerSlot];
      for (let i = 0; i < MAX_PLAYERS; i++) {
        const p = this.players[i];
        const active = this.isSlotActiveInMatch(i);
        const sameRealm = isCctv
          ? p.inClaireRoom === 'none'
          : p.inClaireRoom === viewer.inClaireRoom;
        const showLocalShowcase =
          Boolean(viewer.activeEmote) &&
          viewer.posture === 'normal' &&
          viewer.claireEnterSeqTimer <= 0;
        const canShow =
          this.phase !== 'menu' &&
          this.phase !== 'jumpscare' &&
          active &&
          sameRealm &&
          p.posture !== 'eliminated' &&
          (isCctv || this.cameraView === '3p' || showLocalShowcase || i !== viewerSlot);
        this.world.playerCutouts[i].visible = canShow;
        const hiddenInsideLocker =
          p.posture === 'hiding_locker' && p.lockerSeqPhase === 'inside';
        this.world.playerNameSprites[i].visible =
          canShow &&
          !hiddenInsideLocker &&
          (this.mode === 'online' || this.mode === '2p') &&
          i !== viewerSlot;
      }
    };

    const updateLockersForViewport = (viewerSlot: PlayerSlot, isCctv: boolean) => {
      const texs = this.world.lockerSpriteTexs;
      const lockers = this.world.schoolLockers;
      if (!texs || lockers.length === 0) return;

      const p = this.players[viewerSlot];
      const showInteractive =
        this.phase === 'playing' &&
        !isCctv &&
        p.inClaireRoom === 'none' &&
        p.claireEnterSeqTimer <= 0 &&
        p.y < 1.6 &&
        p.posture !== 'hiding_locker' &&
        p.posture !== 'downed';
      const devKind =
        this.mode === 'online'
          ? this.cachedDeviceKinds[0]
          : viewerSlot === 1
            ? this.cachedDeviceKinds[1]
            : this.cachedDeviceKinds[0];
      const keyTex =
        devKind !== 'keyboard'
          ? texs.handPad
          : this.mode === '1p' || this.mode === 'online'
            ? texs.handE
            : viewerSlot === 0
              ? texs.handSpace
              : texs.handEnter;
      const pulse = 0.5 + 0.5 * Math.sin(this.totalTime * 6.5);
      const bob = Math.sin(this.totalTime * 4.2) * 0.045;
      const occupiedLockers = this.occupiedLockerSet;
      occupiedLockers.clear();
      for (let idx = 0; idx < MAX_PLAYERS; idx++) {
        if (!this.isSlotActiveInMatch(idx)) continue;
        const pl = this.players[idx];
        if (pl.posture === 'hiding_locker' && pl.hidingId) {
          occupiedLockers.add(pl.hidingId);
        }
      }

      for (let i = 0; i < lockers.length; i++) {
        const lock = lockers[i];
        if (!showInteractive || this.mapId !== 'school') {
          lock.borderMesh.visible = false;
          lock.fillMesh.visible = false;
          lock.promptSprite.visible = false;
          continue;
        }

        const dx = p.x - lock.doorX;
        const dz = p.z - lock.doorZ;
        const distSq = dx * dx + dz * dz;

        if (occupiedLockers.has(lock.id) || lock.doorAngle > 0.08) {
          const openFade = Math.max(0, 1 - lock.doorAngle / 0.45);
          lock.borderMesh.visible = distSq < 100 && openFade > 0.04;
          lock.borderMat.opacity = 0.14 * openFade;
          lock.fillMesh.visible = false;
          lock.promptSprite.visible = false;
          continue;
        }

        if (distSq >= 6.76) {
          // Farther than 2.6m: hide fill & sprite completely, cull border meshes beyond 10m
          lock.borderMesh.visible = distSq < 100;
          if (lock.lastBorderHex !== 0x38bdf8) {
            lock.borderMat.color.setHex(0x38bdf8);
            lock.lastBorderHex = 0x38bdf8;
          }
          lock.borderMat.opacity = 0.1;
          lock.fillMesh.visible = false;
          lock.promptSprite.visible = false;
          continue;
        }

        lock.borderMesh.visible = true;
        const forwardDist = dx * lock.nx + dz * lock.nz;
        const lateralDist = Math.abs(-dx * lock.nz + dz * lock.nx);
        const canEnter = forwardDist >= -0.05 && forwardDist <= 0.96 && lateralDist <= 0.56;

        if (canEnter) {
          if (lock.lastBorderHex !== 0x7dd3fc) {
            lock.borderMat.color.setHex(0x7dd3fc);
            lock.lastBorderHex = 0x7dd3fc;
          }
          lock.borderMat.opacity = 0.85 + pulse * 0.15;
          lock.fillMesh.visible = true;
          lock.fillMat.opacity = 0.18 + pulse * 0.12;
          if (lock.promptMat.map !== keyTex) {
            lock.promptMat.map = keyTex;
            lock.promptMat.needsUpdate = true;
          }
          lock.promptMat.opacity = 1;
          lock.promptSprite.visible = true;
          lock.promptSprite.position.y = lock.baseSpriteY + bob;
          const sc = 0.54 + pulse * 0.04;
          lock.promptSprite.scale.set(sc, sc, 1);
        } else if (forwardDist >= -0.05) {
          const nearDist = Math.sqrt(distSq);
          const t = 1 - THREE.MathUtils.clamp((nearDist - 0.95) / 1.65, 0, 1);
          if (lock.lastBorderHex !== 0x38bdf8) {
            lock.borderMat.color.setHex(0x38bdf8);
            lock.lastBorderHex = 0x38bdf8;
          }
          lock.borderMat.opacity = 0.14 + t * 0.62;
          lock.fillMesh.visible = t > 0.03;
          lock.fillMat.opacity = t * 0.14;
          if (lock.promptMat.map !== texs.hand) {
            lock.promptMat.map = texs.hand;
            lock.promptMat.needsUpdate = true;
          }
          lock.promptMat.opacity = t * 0.9;
          lock.promptSprite.visible = t > 0.08;
          lock.promptSprite.position.y = lock.baseSpriteY + bob * 0.6;
          const sc = 0.34 + t * 0.1;
          lock.promptSprite.scale.set(sc, sc, 1);
        } else {
          if (lock.lastBorderHex !== 0x38bdf8) {
            lock.borderMat.color.setHex(0x38bdf8);
            lock.lastBorderHex = 0x38bdf8;
          }
          lock.borderMat.opacity = 0.1;
          lock.fillMesh.visible = false;
          lock.promptSprite.visible = false;
        }
      }
    };

    const applyViewportAtmosphere = (viewerSlot: PlayerSlot, isCctv: boolean) => {
      const viewer = this.players[viewerSlot];
      const inClaire: 'none' | 'good' | 'bad' = isCctv
        ? 'none'
        : this.phase === 'jumpscare'
          ? this.jumpscareKillerId === 'claire'
            ? 'bad'
            : 'none'
          : this.phase === 'menu'
            ? 'none'
            : viewer.inClaireRoom;

      const fog = this.world.scene.fog as THREE.FogExp2 | null;
      const bg = this.world.scene.background;
      const cam =
        this.phase === 'jumpscare'
          ? this.jumpscareCamera
          : isCctv
            ? this.cctvCameras[viewer.cctvIndex]
            : viewer.camera;

      const lampPool = this.world.lampPointLights;
      const zeroLampPool = () => {
        for (let i = 0; i < lampPool.length; i++) {
          lampPool[i].intensity = 0;
        }
      };

      if (this.mapId === 'danger_forest') {
        zeroLampPool();
        if (this.world.claireRoom) {
          this.world.claireRoom.group.visible = false;
        }
        if (fog) {
          fog.color.copy(_forestFogColor);
          fog.density = 0.0085;
        }
        if (bg instanceof THREE.Color) bg.copy(_forestBgColor);
        this.world.hemiLight.intensity = 1.15;
        this.world.moonKeyLight.intensity = 1.05;
        this.world.scene.environmentIntensity = 0.35;
        const targetFar = Math.max(260, this.settings.drawDistance);
        if (cam && Math.abs(cam.far - targetFar) > 1e-2) {
          cam.far = targetFar;
          cam.updateProjectionMatrix();
        }
        return;
      }

      if (this.world.claireRoom) {
        this.world.claireRoom.group.visible = inClaire !== 'none';
      }

      if (inClaire === 'good' && this.world.claireRoom) {
        zeroLampPool();
        this.world.claireRoom.setRealmView('good');
        this.world.claireRoom.updateExitBeacons(this.totalTime, 'good');
        if (fog) {
          fog.color.copy(_claireGoodFogColor);
          fog.density = 0.0042;
        }
        if (bg instanceof THREE.Color) bg.copy(_claireGoodBgColor);
        this.world.hemiLight.intensity = 1.35;
        this.world.moonKeyLight.intensity = 1.0;
        this.world.scene.environmentIntensity = 0.4;
        if (cam && cam.far !== 220) {
          cam.far = 220;
          cam.updateProjectionMatrix();
        }
        return;
      }

      if (inClaire === 'bad' && this.world.claireRoom) {
        zeroLampPool();
        this.world.claireRoom.setRealmView('bad');
        this.world.claireRoom.updateExitBeacons(this.totalTime, 'bad');
        if (fog) {
          fog.color.copy(_claireBadFogColor);
          fog.density = 0.022;
        }
        if (bg instanceof THREE.Color) bg.copy(_claireBadBgColor);
        this.world.hemiLight.intensity = 0.42;
        this.world.moonKeyLight.intensity = 0.28;
        this.world.scene.environmentIntensity = 0.08;
        if (cam && cam.far !== 190) {
          cam.far = 190;
          cam.updateProjectionMatrix();
        }
        return;
      }

      const targetFar = isCctv ? Math.min(48, this.settings.drawDistance) : this.settings.drawDistance;
      if (cam && Math.abs(cam.far - targetFar) > 1e-2) {
        cam.far = targetFar;
        cam.updateProjectionMatrix();
      }

      let darkness = 0;
      if (this.phase === 'playing') {
        if (isCctv) {
          const camDef = CCTV_CAMERAS[viewer.cctvIndex];
          const evtWing = this.schoolEvent.kind === 'breaker' ? this.schoolEvent.wing : null;
          if (camDef) {
            const camWing = getWingAt(camDef.x, camDef.z);
            if (
              (this.bloomieBlackoutWing !== null &&
                this.bloomieBlackoutTimer > 0 &&
                camWing === this.bloomieBlackoutWing) ||
              (evtWing !== null && camWing === evtWing)
            ) {
              darkness = 1;
            }
          }
        } else {
          darkness = viewer.blackoutFactor;
        }
      }
      if (fog) {
        fog.density = THREE.MathUtils.lerp(0.024, 0.155, darkness);
        fog.color.copy(_baseFogColor).lerp(_darkFogColor, darkness);
      }
      if (bg instanceof THREE.Color) {
        bg.copy(_baseBgColor).lerp(_darkBgColor, darkness);
      }
      this.world.hemiLight.intensity = THREE.MathUtils.lerp(0.09, 0.01, darkness);
      this.world.moonKeyLight.intensity = 0;
      this.world.scene.environmentIntensity = THREE.MathUtils.lerp(0.018, 0.002, darkness);

      // Update glowing ceiling lamp panels and position the PointLight pool strictly at the closest active ceiling lamps
      const lamps = this.world.ceilingLamps;
      if (lamps.length === 0 || lampPool.length === 0) {
        zeroLampPool();
        return;
      }

      const cx = cam ? cam.position.x : viewer.x;
      const cy = cam ? cam.position.y : 1.7;
      const cz = cam ? cam.position.z : viewer.z;
      const eventBlackoutWing = this.schoolEvent.kind === 'breaker' ? this.schoolEvent.wing : null;
      const blackoutActive =
        this.phase === 'playing' &&
        ((this.bloomieBlackoutWing !== null && this.bloomieBlackoutTimer > 0) ||
          eventBlackoutWing !== null);

      while (_lampSortBuf.length < lamps.length) {
        _lampSortBuf.push({ idx: 0, distSq: 0, power: 1 });
      }
      _lampSortBuf.length = lamps.length;

      for (let i = 0; i < lamps.length; i++) {
        const lamp = lamps[i];
        const dx = lamp.x - cx;
        const dy = lamp.y - cy;
        const dz = lamp.z - cz;
        const distSq = dx * dx + dy * dy + dz * dz;

        let power = 1.0;
        const lampWing = getWingAt(lamp.x, lamp.z);
        const wingOut =
          (this.bloomieBlackoutWing !== null &&
            this.bloomieBlackoutTimer > 0 &&
            lampWing === this.bloomieBlackoutWing) ||
          (eventBlackoutWing !== null && lampWing === eventBlackoutWing);
        if (blackoutActive && wingOut) {
          const flick = Math.sin(this.totalTime * 42 + lamp.x * 3.1) > 0.72 ? 0.28 : 0.03;
          lamp.panelMat.color.setRGB(0.14 + flick * 0.55, 0.17 + flick * 0.6, 0.23 + flick * 0.7);
          lamp.haloMat.opacity = flick * 0.26;
          power = flick * 0.2;
        } else {
          lamp.panelMat.color.setHex(0xffffff);
          lamp.haloMat.opacity = 0.52;
        }

        const entry = _lampSortBuf[i];
        entry.idx = i;
        entry.distSq = distSq;
        entry.power = power;
      }

      _lampSortBuf.sort((a, b) => a.distSq - b.distSq);

      const activeCount = Math.min(lampPool.length, _lampSortBuf.length);
      for (let i = 0; i < activeCount; i++) {
        const item = _lampSortBuf[i];
        const lamp = lamps[item.idx];
        const pl = lampPool[i];
        pl.position.set(lamp.x, lamp.isTall ? lamp.y - 0.35 : lamp.y - 0.24, lamp.z);
        pl.distance = lamp.isTall ? 13.5 : 9.0;
        pl.decay = lamp.isTall ? 1.45 : 1.55;
        pl.intensity = (lamp.isTall ? 40 : 21) * item.power;
      }
      for (let i = activeCount; i < lampPool.length; i++) {
        lampPool[i].intensity = 0;
      }
    };

    if (this.phase === 'jumpscare') {
      this.renderer.setScissorTest(false);
      this.syncCameraProjection(this.jumpscareCamera, w / h);
      this.renderer.setViewport(0, 0, w, h);
      applyViewportAtmosphere(0, false);
      applyViewportPlayerVisibility(0, false);
      updateLockersForViewport(0, false);
      this.orientAllEnemiesToCamera(this.jumpscareCamera);
      this.renderer.render(this.world.scene, this.jumpscareCamera);
    } else if (this.mode === '2p' && this.phase !== 'menu') {
      this.renderer.setScissorTest(true);

      if (this.splitOrientation === 'horizontal') {
        // P1 Top, P2 Bottom (remember WebGL viewport origin is bottom-left!)
        const halfH = Math.floor(h / 2);
        const topH = h - halfH;

        const isCctv0 = this.players[0].tabletOpen && this.players[0].tabletMode === 'cctv';
        const cam0 = pickCamera(this.players[0]);
        this.syncCameraProjection(cam0, w / topH, isCctv0 ? 68 : this.settings.fov);
        this.renderer.setViewport(0, halfH, w, topH);
        this.renderer.setScissor(0, halfH, w, topH);
        applyViewportAtmosphere(0, isCctv0);
        applyViewportPlayerVisibility(0, isCctv0);
        updateLockersForViewport(0, isCctv0);
        this.orientAllEnemiesToCamera(cam0);
        this.renderer.render(this.world.scene, cam0);

        const isCctv1 = this.players[1].tabletOpen && this.players[1].tabletMode === 'cctv';
        const cam1 = pickCamera(this.players[1]);
        this.syncCameraProjection(cam1, w / halfH, isCctv1 ? 68 : this.settings.fov);
        this.renderer.setViewport(0, 0, w, halfH);
        this.renderer.setScissor(0, 0, w, halfH);
        applyViewportAtmosphere(1, isCctv1);
        applyViewportPlayerVisibility(1, isCctv1);
        updateLockersForViewport(1, isCctv1);
        this.orientAllEnemiesToCamera(cam1);
        this.renderer.render(this.world.scene, cam1);
      } else {
        // Vertical: P1 Left, P2 Right
        const halfW = Math.floor(w / 2);
        const rightW = w - halfW;

        const isCctv0 = this.players[0].tabletOpen && this.players[0].tabletMode === 'cctv';
        const cam0 = pickCamera(this.players[0]);
        this.syncCameraProjection(cam0, halfW / h, isCctv0 ? 68 : this.settings.fov);
        this.renderer.setViewport(0, 0, halfW, h);
        this.renderer.setScissor(0, 0, halfW, h);
        applyViewportAtmosphere(0, isCctv0);
        applyViewportPlayerVisibility(0, isCctv0);
        updateLockersForViewport(0, isCctv0);
        this.orientAllEnemiesToCamera(cam0);
        this.renderer.render(this.world.scene, cam0);

        const isCctv1 = this.players[1].tabletOpen && this.players[1].tabletMode === 'cctv';
        const cam1 = pickCamera(this.players[1]);
        this.syncCameraProjection(cam1, rightW / h, isCctv1 ? 68 : this.settings.fov);
        this.renderer.setViewport(halfW, 0, rightW, h);
        this.renderer.setScissor(halfW, 0, rightW, h);
        applyViewportAtmosphere(1, isCctv1);
        applyViewportPlayerVisibility(1, isCctv1);
        updateLockersForViewport(1, isCctv1);
        this.orientAllEnemiesToCamera(cam1);
        this.renderer.render(this.world.scene, cam1);
      }

      this.renderer.setScissorTest(false);
    } else {
      this.renderer.setScissorTest(false);
      const viewerSlot: PlayerSlot =
        this.mode === 'online' && this.phase !== 'menu' ? this.mySlot : 0;
      const viewer = this.players[viewerSlot];
      const isCctv = this.phase === 'playing' && viewer.tabletOpen && viewer.tabletMode === 'cctv';
      const cam = pickCamera(viewer);
      this.syncCameraProjection(cam, w / h, isCctv ? 68 : this.settings.fov);
      this.renderer.setViewport(0, 0, w, h);
      applyViewportAtmosphere(viewerSlot, isCctv);
      applyViewportPlayerVisibility(viewerSlot, isCctv);
      updateLockersForViewport(viewerSlot, isCctv);
      this.orientAllEnemiesToCamera(cam);
      this.renderer.render(this.world.scene, cam);
    }
  }

  private emitHud(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudEmit < 68) return;
    this.lastHudEmit = now;

    const devices = this.input.getDeviceStatuses();
    const players: PlayerHudSnapshot[] = [];
    const teammates: TeammateHudInfo[] = [];

    const buildPlayerHudSnapshot = (
      p: PlayerRuntime,
      devKind: InputDeviceKind,
      padIndex: number | null,
    ): PlayerHudSnapshot => ({
      slot: p.slot,
      name: p.name,
      characterId: p.characterId,
      deviceKind: devKind,
      padIndex,
      x: p.x,
      z: p.z,
      yaw: p.yaw,
      stamina: p.stamina,
      staminaExhausted: p.staminaExhausted,
      battery: p.battery,
      flashlightOn: p.flashlightOn,
      paperBalls: p.paperBalls,
      paperBallsMax: getCharacterModifiers(p.characterId).paperBallsMax,
      oreoPacks: p.oreoPacks,
      smokeBombs: p.smokeBombs,
      inSmoke: p.inSmoke,
      inBlackout: p.inBlackout,
      posture: p.posture,
      lockerSlatsAlpha: this.cameraView === '1p' && !p.activeEmote ? p.lockerSlatsAlpha : 0,
      tabletOpen: p.tabletOpen,
      tabletMode: p.tabletMode,
      cctvIndex: p.cctvIndex,
      cctvLabel: CCTV_CAMERAS[p.cctvIndex]?.label ?? 'CAM 1',
      cctvEnemyDetected: p.cctvEnemyDetected,
      cctvDetectedNames: p.cctvDetectedNames,
      cctvThavelGlitch: p.cctvThavelGlitch,
      downedTimer: p.downedTimer,
      rescueProgress: p.rescueProgress,
      detentionCount: p.detentionCount,
      maxDetentionEscapes: MAX_DETENTION_ESCAPES,
      detentionRoomId: p.detentionRoomId,
      detentionRoomName: p.detentionRoomId ? DETENTION_ROOMS[p.detentionRoomId].roomName : null,
      carriedByEnemyName: p.carriedByEnemyId ? DETENTION_ROOMS[p.carriedByEnemyId].teacherName : null,
      keys: p.keys,
      doorLockpickActive: p.doorLockpickActive,
      downedSkillCheck: p.downedSkillCheck
        ? {
            phase: p.downedSkillCheck.phase,
            needleAngle: p.downedSkillCheck.needleAngle,
            zoneStart: p.downedSkillCheck.zoneStart,
            zoneSize: p.downedSkillCheck.zoneSize,
            greatZoneSize: p.downedSkillCheck.greatZoneSize,
            progress: p.downedSkillCheck.progress,
            hitsDone: p.downedSkillCheck.hitsDone,
            lastResult: p.downedSkillCheck.lastResult,
          }
        : null,
      threatLevel: p.threatLevel,
      nearestEnemyName: p.nearestEnemyName,
      enemyVisible: p.enemyVisible,
      enemyDist: p.enemyDist,
      prompt: p.prompt,
      examQuiz: p.examQuiz
        ? {
            examId: p.examQuiz.examId,
            roomLabel: p.examQuiz.roomLabel,
            subject: p.examQuiz.subject,
            miniGameKind: p.examQuiz.miniGameKind,
            pageCondition: p.examQuiz.pageCondition,
            blotCorner: p.examQuiz.blotCorner,
            tiltDeg: p.examQuiz.tiltDeg,
            payload: p.examQuiz.payload,
            failedReason: p.examQuiz.failedReason ?? null,
            failedFlash: p.examQuiz.failedFlash ?? 0,
            question: p.examQuiz.question,
            options: p.examQuiz.options,
            selectedIndex: p.examQuiz.selectedIndex,
            timeLeft: p.examQuiz.timeLeft,
            maxTime: p.examQuiz.maxTime,
            cursorMoved: p.examQuiz.cursorMoved,
            quizKind: p.examQuiz.quizKind,
            rescueRoomId: p.examQuiz.rescueRoomId,
          }
        : null,
      hitFlash: p.hitFlash,
      hearts: p.hearts,
      maxHearts: MAX_HEARTS,
      heartRegenTimer: p.heartRegenTimer,
      heartRegenMax: HEART_REGEN_SECONDS,
      regenBoostTimer: p.regenBoostTimer,
      hurtByChase: p.hurtByChase,
      noiseLevel: p.noiseLevel,
      inClaireRoom: p.inClaireRoom,
      claireTimeLeft: Math.max(0, CLAIRE_MAX_STAY_SECONDS - p.claireStayTimer),
      claireMaxTime: CLAIRE_MAX_STAY_SECONDS,
      claireDemon: this.claireIsDemon,
      claireMood: this.claireAI.mood,
      claireSpeech: p.inClaireRoom !== 'none' ? this.claireAI.speech : null,
      claireThought: p.inClaireRoom !== 'none' ? this.claireAI.thought : null,
      claireTransitionAlpha: p.claireTransitionAlpha,
      claireTransitionKind: p.claireTransitionKind,
      emoteWheelOpen: p.emoteWheelOpen,
      emoteWheelHoverIndex: p.emoteWheelHoverIndex,
      activeEmote: p.activeEmote,
    });

    if (this.mode === 'online') {
      const localP = this.players[this.mySlot];
      if (localP) {
        players.push(buildPlayerHudSnapshot(localP, devices[0].kind, devices[0].padIndex));
      }
      for (const pl of this.players) {
        if (!pl.connected || pl.slot === this.mySlot) continue;
        teammates.push({
          slot: pl.slot,
          name: pl.name,
          characterId: pl.characterId,
          connected: pl.connected,
          x: pl.x,
          y: pl.y,
          z: pl.z,
          yaw: pl.yaw,
          hearts: pl.hearts,
          maxHearts: MAX_HEARTS,
          posture: pl.posture,
          downedTimer: pl.downedTimer,
          rescueProgress: pl.rescueProgress,
          detentionCount: pl.detentionCount,
          detentionRoomId: pl.detentionRoomId,
          inClaireRoom: pl.inClaireRoom,
        });
      }
    } else {
      const activeCount = this.mode === '2p' ? 2 : 1;
      for (let i = 0; i < activeCount; i++) {
        players.push(buildPlayerHudSnapshot(this.players[i], devices[i].kind, devices[i].padIndex));
      }
    }

    const statePriority: Record<EnemyState, number> = {
      PATROL: 0,
      SEARCH: 1,
      INVESTIGATE: 2,
      CHASE: 3,
    };
    let topState: EnemyState = 'PATROL';
    const enemiesHud: EnemyHudPoint[] = this.enemies.map((e) => {
      if (e.active && !e.neutral && statePriority[e.state] > statePriority[topState]) {
        topState = e.state;
      }
      return {
        id: e.id,
        name: e.name,
        initial: e.initial,
        active: e.active,
        neutral: e.neutral,
        state: e.state,
        behaviorLabel: e.behaviorLabel,
        angerLevel: e.angerLevel,
        x: e.x,
        z: e.z,
        yaw: e.yaw,
      };
    });

    const gateSwitchesHud: GateSwitchHudState[] = this.gateSwitches.map((sw) => ({
      id: sw.id,
      label: sw.label,
      x: sw.x,
      z: sw.z,
      active: this.gateUnlocked || sw.active,
      progress: sw.progress,
      latchRemaining: sw.latchRemaining,
    }));

    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      mapId: this.mapId,
      splitOrientation: this.splitOrientation,
      selectedCharacters: [this.selectedCharacters[0], this.selectedCharacters[1]],
      cameraView: this.cameraView,
      examsCollected: this.examsCollected,
      examsTotal: EXAMS.length,
      gateUnlocked: this.gateUnlocked,
      gateSwitches: gateSwitchesHud,
      cctvPings: this.cctvPings.map((pg) => ({ ...pg })),
      elapsedSeconds: this.elapsedSeconds,
      enemyState: topState,
      enemies: enemiesHud,
      pointerLocked: this.input.isPointerLocked(),
      pausedByQuiz: this.pausedByQuiz,
      players,
      teammates,
      mySlot: this.mode === 'online' ? this.mySlot : 0,
      isOnlineHost:
        this.mode === 'online' && this.onlineLobby
          ? this.onlineLobby.hostSlot === this.mySlot
          : false,
      onlineRoomCode: this.mode === 'online' ? (this.onlineLobby?.code ?? null) : null,
      exams: this.world.exams.map((ex) => ({
        id: ex.id,
        x: ex.x,
        z: ex.z,
        collected: ex.collected,
        roomLabel: ex.roomLabel,
        subject: ex.subject,
      })),
      detentionRooms: DETENTION_ROOM_LIST.map((r): DetentionRoomHudState => ({
        teacherId: r.teacherId,
        roomName: r.roomName,
        teacherName: r.teacherName,
        doorX: r.doorX,
        doorZ: r.doorZ,
        locked: this.detentionLocked[r.teacherId],
        detainedSlots: this.players
          .filter(
            (pl) =>
              this.isSlotActiveInMatch(pl.slot) &&
              pl.posture === 'detention' &&
              pl.detentionRoomId === r.teacherId,
          )
          .map((pl) => pl.slot),
      })),
      keysOnMap: this.world.keyPickups.map((kp): KeyRadarPoint => ({
        id: kp.id,
        x: kp.x,
        z: kp.z,
        collected: kp.collected,
        roomLabel: kp.roomLabel,
      })),
      rescuesCount: this.rescuesCount,
      timesSpotted: this.timesSpotted,
      batteriesCollected: this.batteriesCollected,
      smokeUsed: this.smokeUsed,
      breakersReset: this.breakersReset,
      schoolEvent: {
        kind: this.schoolEvent.kind,
        wing: this.schoolEvent.wing,
        wingLabel: this.schoolEvent.wing ? WING_NAMES[this.schoolEvent.wing] : null,
        timeLeft: this.schoolEvent.timeLeft,
        maxTime: this.schoolEvent.maxTime,
      },
      jumpscareProgress: Math.min(
        1,
        this.jumpscareTimer / (this.jumpscareKillerId === 'claire' ? 2.15 : 1.5),
      ),
      jumpscareKillerName: this.jumpscareKillerName,
      jumpscareKillerId: this.jumpscareKillerId,
      toastMessage: this.toastMessage,
      devices,
      connectedPads: this.input.getConnectedPads(),
      muted: this.audio.isMuted(),
      mapLoaded: this.world.isMapLoaded(),
      forestLoaded: Boolean(this.forestWorld),
      fps: this.measuredFps,
    });
  }

  // =========================================================================
  // Online Multiplayer Client Match Loop, Actions & Server State Sync
  // =========================================================================

  private startOnlineMatchFromServer(state: OnlineGameStatePayload): void {
    this.audio.unlock();
    this.audio.playGameStart();
    this.audio.setAmbienceActive(true, false);
    if (this.mapId !== 'school') {
      this.mapId = 'school';
      if (this.forestWorld) this.forestWorld.group.visible = false;
      this.world.setSchoolVisible(true);
    }
    this.mode = 'online';
    this.onlineClairePrevRealm = 'none';
    this.onlineActiveQuizExamId = null;
    this.onlineGateSwitchLatchToast.clear();
    this.pendingOnlineNoiseRadius = 0;

    for (const pl of this.players) {
      pl.connected = false;
    }
    for (const np of state.players) {
      const pl = this.players[np.slot];
      if (pl) {
        pl.connected = np.connected;
        pl.name = np.name;
        pl.characterId = np.characterId;
      }
    }

    this.resetWorldState();
    this.applyOnlineGameState(state);
    this.phase = 'playing';
    this.input.clearTransient();
    if (this.shouldLockPointerForP1()) {
      this.input.requestPointerLock();
    }
    this.notifyOnlineListeners();
    this.emitHud(true);
  }

  private unlockMainGateVisual(): void {
    if (this.gateUnlocked) return;
    this.gateUnlocked = true;
    this.world.gateDoorMat.map = this.world.textures.gateDoorUnlocked;
    this.world.gateDoorMat.needsUpdate = true;
    this.world.gateDoorMat.emissive.setHex(0x0ea5e9);
    this.world.gateDoorMat.emissiveIntensity = 0.72;
    this.world.gateBeaconLight.color.setHex(0x0ea5e9);
    this.world.gateBeaconLight.intensity = 6.0;
    this.world.gateGroup.children[0].position.y = 1.7;
  }

  private applyOnlineGameState(state: OnlineGameStatePayload): void {
    if (this.mode !== 'online') return;

    const myP = this.players[this.mySlot];
    const room = this.world.claireRoom;

    this.elapsedSeconds = state.elapsedSeconds;
    this.examsCollected = state.examsCollected;
    this.rescuesCount = state.rescuesCount;
    this.timesSpotted = state.timesSpotted;
    this.batteriesCollected = state.batteriesCollected;
    this.smokeUsed = state.smokeUsed ?? this.smokeUsed;
    this.breakersReset = state.breakersReset ?? this.breakersReset;
    if (state.schoolEvent) {
      this.schoolEvent = {
        ...this.schoolEvent,
        kind: state.schoolEvent.kind,
        wing: state.schoolEvent.wing,
        timeLeft: state.schoolEvent.timeLeft,
        maxTime: state.schoolEvent.maxTime,
      };
    }
    if (state.smokeClouds) {
      this.smokeClouds = state.smokeClouds.map((c) => ({ ...c }));
    }
    this.bloomieBlackoutWing = state.bloomieBlackoutWing as WingId | null;
    this.bloomieBlackoutTimer = state.bloomieBlackoutTimer;
    this.pausedByQuiz = state.pausedByQuiz ?? null;
    this.cctvPings = state.cctvPings.map((pg) => ({ ...pg }));

    if (state.gateUnlocked && !this.gateUnlocked) {
      this.unlockMainGateVisual();
    }
    state.gateSwitches.forEach((swState, idx) => {
      const localSw = this.gateSwitches[idx];
      if (localSw) {
        localSw.active = swState.active;
        localSw.progress = swState.progress;
        localSw.latchRemaining = swState.latchRemaining;
      }
    });

    // Phase transitions from authoritative server
    if (state.phase === 'jumpscare' && this.phase !== 'jumpscare') {
      this.phase = 'jumpscare';
      this.jumpscareTimer = state.jumpscareProgress * (state.jumpscareKillerId === 'claire' ? 2.15 : 1.5);
      this.jumpscareKillerId = state.jumpscareKillerId;
      this.jumpscareKillerName = state.jumpscareKillerName;
      this.claireTargetSlot = state.jumpscareTargetSlot;
      const targetP = this.players[state.jumpscareTargetSlot] ?? this.players[this.mySlot];
      if (state.jumpscareKillerId === 'claire') {
        this.jumpscareYaw = Math.atan2(targetP.x - this.clairePos.x, targetP.z - this.clairePos.z);
        this.updateClaireJumpscareStage(state.jumpscareProgress);
      } else {
        const killer = this.enemies.find((en) => en.id === state.jumpscareKillerId);
        if (killer) {
          this.jumpscareYaw = Math.atan2(targetP.x - killer.x, targetP.z - killer.z);
          this.jumpscareMaxClearDist = 1.55;
          this.updateJumpscareStage(killer, state.jumpscareProgress, 0.016);
        }
      }
      this.audio.setCarriedScreamLevel(0);
      this.input.exitPointerLock();
      this.emitHud(true);
    } else if (state.phase === 'victory' && this.phase !== 'victory') {
      this.phase = 'victory';
      this.input.exitPointerLock();
      this.audio.stopLoops();
      this.audio.playGateUnlock();
      this.emitHud(true);
    } else if (state.phase === 'gameover' && this.phase !== 'gameover') {
      this.phase = 'gameover';
      this.input.exitPointerLock();
      this.audio.stopLoops();
      this.emitHud(true);
    }

    // Sync exams
    this.examCooldowns.clear();
    const busyExams = new Map<string, PlayerSlot>();
    for (const exNet of state.exams) {
      if (exNet.cooldown > 0) this.examCooldowns.set(exNet.id, exNet.cooldown);
      if (exNet.busyBySlot !== null) busyExams.set(exNet.id, exNet.busyBySlot);
      const localEx = this.world.exams.find((item) => item.id === exNet.id);
      if (localEx) {
        localEx.x = exNet.x;
        localEx.z = exNet.z;
        localEx.roomLabel = exNet.roomLabel;
        localEx.subject = exNet.subject;
        localEx.baseY = exNet.deskY + 0.25;
        localEx.collected = exNet.collected;
        localEx.mesh.visible = !exNet.collected;
        if (!exNet.collected) {
          localEx.mesh.position.x = exNet.x;
          localEx.mesh.position.z = exNet.z;
          const meta = EXAM_SUBJECT_META[exNet.subject];
          localEx.sheetMat.map =
            exNet.subject === 'math'
              ? this.world.textures.examSheetMath
              : exNet.subject === 'science'
                ? this.world.textures.examSheetScience
                : this.world.textures.examSheetLit;
          localEx.sheetMat.emissive.setHex(meta.threeHex);
          localEx.sheetMat.needsUpdate = true;
          localEx.ringMat.color.setHex(meta.threeHex);
          localEx.outlineMat.color.setHex(meta.threeHex);
        }
      }
    }
    void busyExams;

    // Sync pickups
    for (const bNet of state.batteries) {
      const localB = this.world.batteries.find((item) => item.id === bNet.id);
      if (localB) {
        localB.baseY = bNet.y;
        localB.collected = bNet.collected;
        localB.mesh.visible = !bNet.collected;
        if (!bNet.collected) {
          localB.mesh.position.x = bNet.x;
          localB.mesh.position.z = bNet.z;
        }
      }
    }
    for (const ppNet of state.paperPickups) {
      const localPp = this.world.paperPickups.find((item) => item.id === ppNet.id);
      if (localPp) {
        localPp.baseY = ppNet.y;
        localPp.collected = ppNet.collected;
        localPp.mesh.visible = !ppNet.collected;
        if (!ppNet.collected) {
          localPp.mesh.position.x = ppNet.x;
          localPp.mesh.position.z = ppNet.z;
        }
      }
    }
    for (const opNet of state.oreoPickups) {
      const localOp = this.world.oreoPickups.find((item) => item.id === opNet.id);
      if (localOp) {
        localOp.x = opNet.x;
        localOp.z = opNet.z;
        localOp.roomLabel = opNet.roomLabel;
        localOp.baseY = opNet.y;
        localOp.collected = opNet.collected;
        localOp.mesh.visible = !opNet.collected;
        if (!opNet.collected) {
          localOp.mesh.position.x = opNet.x;
          localOp.mesh.position.z = opNet.z;
        }
      }
    }
    if (state.smokePickups) {
      for (const smNet of state.smokePickups) {
        const localSm = this.smokePickups.find((item) => item.id === smNet.id);
        if (localSm) {
          localSm.x = smNet.x;
          localSm.z = smNet.z;
          localSm.y = smNet.y;
          localSm.baseY = smNet.y;
          localSm.roomLabel = smNet.roomLabel;
          localSm.collected = smNet.collected;
          localSm.mesh.visible = !smNet.collected;
          if (!smNet.collected) {
            localSm.mesh.position.set(smNet.x, smNet.y, smNet.z);
          }
        }
      }
    }
    if (state.keyPickups) {
      for (const kNet of state.keyPickups) {
        const localKp = this.world.keyPickups.find((item) => item.id === kNet.id);
        if (localKp) {
          localKp.x = kNet.x;
          localKp.z = kNet.z;
          localKp.roomLabel = kNet.roomLabel;
          localKp.baseY = kNet.y;
          localKp.collected = kNet.collected;
          localKp.mesh.visible = !kNet.collected;
          if (!kNet.collected) {
            localKp.mesh.position.x = kNet.x;
            localKp.mesh.position.z = kNet.z;
          }
        }
      }
    }
    if (state.detentionRooms) {
      for (const dr of state.detentionRooms) {
        this.detentionLocked[dr.teacherId] = dr.locked;
      }
    }

    // Sync enemies
    for (const ne of state.enemies) {
      const localE = this.enemies.find((e) => e.id === ne.id);
      if (!localE) continue;
      const prevState = localE.state;
      localE.active = ne.active;
      localE.neutral = ne.neutral;
      localE.state = ne.state;
      localE.behaviorLabel = ne.behaviorLabel;
      localE.angerLevel = ne.angerLevel;
      localE.x = ne.x;
      localE.y = ne.y;
      localE.z = ne.z;
      localE.yaw = ne.yaw;
      localE.actualMoveSpeed = ne.actualMoveSpeed;
      if (
        localE.id === 'circle' &&
        prevState !== 'SEARCH' &&
        ne.state === 'SEARCH' &&
        ne.distractTimer <= 0
      ) {
        const myP = this.players[this.mySlot];
        if (myP && myP.inClaireRoom === 'none') {
          this.audio.playCircleVoice('search', Math.hypot(myP.x - ne.x, myP.z - ne.z));
        }
      }
      localE.attackAnim = ne.attackAnim;
      localE.rage = ne.rage;
      localE.graceMood = ne.graceMood as GraceMood;
      localE.distractTimer = ne.distractTimer;
    }

    // Sync loafs
    for (const nlf of state.loafs) {
      const localLf = this.loafs.find((l) => l.id === nlf.id);
      if (!localLf) continue;
      localLf.x = nlf.x;
      localLf.z = nlf.z;
      localLf.yaw = nlf.yaw;
      localLf.hopPhase = nlf.hopPhase;
      localLf.hopHeight = nlf.hopHeight;
      localLf.squashY = nlf.squashY;
      localLf.excitedTimer = nlf.excitedTimer;
      localLf.pauseTimer = nlf.isMoving ? 0 : 1;
    }

    // Sync Claire's Room AI state
    this.claireIsDemon = state.claire.isDemon;
    this.claireTransformingTimer = state.claire.transformingTimer;
    this.clairePos.x = state.claire.x;
    this.clairePos.y = state.claire.y;
    this.clairePos.z = state.claire.z;
    this.claireYaw = state.claire.yaw;
    this.claireSpeed = state.claire.speed;
    this.claireAttackAnim = state.claire.attackAnim;
    this.claireAI.mood = state.claire.mood as typeof this.claireAI.mood;
    this.claireAI.eye = state.claire.eye as typeof this.claireAI.eye;
    this.claireAI.mouth = state.claire.mouth as typeof this.claireAI.mouth;
    this.claireAI.speech = state.claire.speech;
    this.claireAI.thought = state.claire.thought;

    // Sync thrown projectiles visually
    const seenProjIds = new Set<string>();
    for (const np of state.projectiles) {
      seenProjIds.add(np.id);
      let entry = this.onlineActiveProjectiles.get(np.id);
      if (!entry) {
        const projGeo =
          np.kind === 'oreo'
            ? this.oreoProjGeo
            : np.kind === 'smoke'
              ? this.smokeProjGeo
              : this.projectileGeo;
        const projMat =
          np.kind === 'oreo'
            ? this.oreoProjMat
            : np.kind === 'smoke'
              ? this.smokeProjMat
              : this.projectileMat;
        const mesh = new THREE.Mesh(projGeo, projMat);
        this.world.scene.add(mesh);
        entry = { id: np.id, kind: np.kind, mesh, x: np.x, y: np.y, z: np.z };
        this.onlineActiveProjectiles.set(np.id, entry);
      }
      entry.x = np.x;
      entry.y = np.y;
      entry.z = np.z;
      entry.mesh.position.set(np.x, np.y, np.z);
      entry.mesh.rotation.x += 0.25;
      entry.mesh.rotation.z += 0.18;
    }
    for (const [pid, entry] of this.onlineActiveProjectiles.entries()) {
      if (!seenProjIds.has(pid)) {
        this.world.scene.remove(entry.mesh);
        this.onlineActiveProjectiles.delete(pid);
      }
    }

    // Sync players
    const seenSlots = new Set<PlayerSlot>();
    for (const np of state.players) {
      seenSlots.add(np.slot);
      const pl = this.players[np.slot];
      if (!pl) continue;
      pl.name = np.name;
      pl.characterId = np.characterId;
      pl.connected = np.connected;
      pl.flashlight.distance = BASE_FLASHLIGHT_DISTANCE * getCharacterModifiers(np.characterId).flashlightRangeMult;

      if (np.slot === this.mySlot && myP) {
        const wasDowned = myP.posture === 'downed';
        const prevPosture = myP.posture;
        myP.hearts = np.hearts;
        myP.heartRegenTimer = np.heartRegenTimer;
        myP.regenBoostTimer = np.regenBoostTimer;
        myP.invulnTimer = np.invulnTimer;
        myP.hitFlash = Math.max(myP.hitFlash, np.hitFlash);
        myP.battery = np.battery;
        myP.flashlightOn = np.flashlightOn;
        myP.stamina = np.stamina;
        myP.staminaExhausted = np.staminaExhausted;
        myP.paperBalls = np.paperBalls;
        myP.oreoPacks = np.oreoPacks;
        myP.smokeBombs = np.smokeBombs ?? myP.smokeBombs;
        myP.downedTimer = np.downedTimer;
        myP.rescueProgress = np.rescueProgress;
        myP.detentionCount = np.detentionCount ?? myP.detentionCount;
        myP.detentionRoomId = np.detentionRoomId ?? null;
        myP.carriedByEnemyId = np.carriedByEnemyId ?? null;
        myP.keys = np.keys ?? myP.keys;
        myP.claireStayTimer = np.claireStayTimer;
        myP.hurtByChase = np.hurtByChase;
        myP.threatLevel = Math.max(myP.threatLevel, np.threatLevel);

        if (np.posture === 'carried') {
          myP.posture = 'carried';
          myP.x = np.x;
          myP.y = np.y;
          myP.z = np.z;
          myP.hidingId = null;
          myP.lockerSeqPhase = 'none';
          myP.lockerDoorOpen = false;
          myP.lockerSlatsAlpha = 0;
          myP.tabletOpen = false;
          myP.examQuiz = null;
          myP.doorLockpickActive = false;
          myP.downedSkillCheck = null;
        } else if (np.posture === 'detention' && prevPosture !== 'detention') {
          myP.posture = 'detention';
          myP.x = np.x;
          myP.y = np.y;
          myP.z = np.z;
          myP.yaw = np.yaw;
          myP.eyeY = np.y + 1.66;
          myP.doorLockpickActive = false;
          myP.downedSkillCheck = null;
          myP.tabletOpen = false;
        } else if (np.posture === 'eliminated') {
          myP.posture = 'eliminated';
          myP.hidingId = null;
          myP.tabletOpen = false;
          myP.examQuiz = null;
          myP.doorLockpickActive = false;
        } else if (np.posture === 'downed' && !wasDowned) {
          myP.posture = 'downed';
          myP.hidingId = null;
          myP.lockerSeqPhase = 'none';
          myP.lockerDoorOpen = false;
          myP.lockerSlatsAlpha = 0;
          myP.tabletOpen = false;
          myP.examQuiz = null;
          myP.downedSkillCheck = this.createInitialSkillCheck();
        } else if (
          np.posture !== 'downed' &&
          np.posture !== 'detention' &&
          (wasDowned || prevPosture === 'detention' || prevPosture === 'carried')
        ) {
          myP.posture = 'normal';
          myP.doorLockpickActive = false;
          myP.downedSkillCheck = null;
          myP.speedBoostTimer = 1.8;
        }

        if (np.inClaireRoom !== this.onlineClairePrevRealm) {
          this.onlineClairePrevRealm = np.inClaireRoom;
          myP.claireEnterSeqTimer = 0;
          myP.claireEnterDoorOpened = false;
          myP.inClaireRoom = np.inClaireRoom;
          myP.x = np.x;
          myP.z = np.z;
          myP.yaw = np.yaw;
          myP.y =
            np.inClaireRoom !== 'none' && room
              ? room.getFloorHeight(np.x, np.z, np.inClaireRoom)
              : np.y;
          myP.eyeY = myP.y + 1.66;
          myP.claireDoorCooldown = 2.4;
          myP.claireTransitionPhase = 'in';
          if (myP.claireTransitionAlpha < 0.35) {
            myP.claireTransitionAlpha = 0.85;
          }
        }
      } else {
        const distJump = Math.hypot(np.x - pl.x, np.z - pl.z);
        if (distJump > 12 || pl.inClaireRoom !== np.inClaireRoom) {
          pl.x = np.x;
          pl.y = np.y;
          pl.z = np.z;
          pl.yaw = np.yaw;
        }
        pl.remoteTargetX = np.x;
        pl.remoteTargetY = np.y;
        pl.remoteTargetZ = np.z;
        pl.remoteTargetYaw = np.yaw;
        pl.pitch = np.pitch;
        pl.vx = np.vx;
        pl.vz = np.vz;
        pl.moveSpeed = np.moveSpeed;
        pl.sprinting = np.sprinting;
        pl.flashlightOn = np.flashlightOn;
        pl.battery = np.battery;
        pl.posture = np.posture;
        pl.hidingId = np.hidingId;
        pl.lockerSeqPhase = np.lockerPhase ?? (np.posture === 'hiding_locker' ? 'inside' : 'none');
        pl.lockerDoorOpen = Boolean(np.lockerDoorOpen);
        pl.hearts = np.hearts;
        pl.downedTimer = np.downedTimer;
        pl.rescueProgress = np.rescueProgress;
        pl.detentionCount = np.detentionCount ?? pl.detentionCount;
        pl.detentionRoomId = np.detentionRoomId ?? null;
        pl.carriedByEnemyId = np.carriedByEnemyId ?? null;
        pl.keys = np.keys ?? pl.keys;
        pl.inClaireRoom = np.inClaireRoom;
        pl.claireStayTimer = np.claireStayTimer;
        pl.claireEnterSeqTimer = np.claireEnterSeqTimer;
        pl.interactAnim = np.interactAnim;
        const prevEmote = pl.activeEmote;
        const remoteEmote = isEmoteId(np.activeEmote) ? np.activeEmote : null;
        pl.activeEmote = remoteEmote;
        if (remoteEmote && remoteEmote !== prevEmote) {
          pl.emoteStartOrder = ++this.emoteOrderCounter;
        } else if (!remoteEmote) {
          pl.emoteStartOrder = 0;
        }
        pl.emoteTime = remoteEmote ? (np.emoteTime ?? pl.emoteTime) : 0;
        pl.emoteDuration = remoteEmote ? getEmoteDef(remoteEmote).duration : 0;
        if (remoteEmote !== prevEmote && this.players[this.mySlot]?.activeEmote) {
          this.syncEmoteAudioState();
        }
      }
    }
    for (let i = 0; i < MAX_PLAYERS; i++) {
      if (!seenSlots.has(i as PlayerSlot)) {
        this.players[i].connected = false;
      }
    }
  }

  private handleOnlineGameEvent(event: OnlineGameEvent): void {
    const myP = this.players[this.mySlot];
    const distFrom = (x?: number, z?: number): number => {
      if (x === undefined || z === undefined || !myP) return 0;
      return Math.hypot(myP.x - x, myP.z - z);
    };

    switch (event.type) {
      case 'toast':
        this.showToast(event.message, event.duration ?? 3.0);
        break;
      case 'noise_ring':
        this.spawnNoiseRing(event.x, event.z, event.color);
        break;
      case 'quiz_opened':
        if (event.slot === this.mySlot && myP) {
          this.onlineActiveQuizExamId = event.quiz.examId;
          myP.tabletOpen = false;
          myP.examQuiz = {
            ...event.quiz,
            correctIndex: 0,
            failedReason: null,
            failedFlash: 0,
          };
          this.input.exitPointerLock();
          this.audio.playCctvSwitch();
          this.emitHud(true);
        }
        break;
      case 'quiz_closed':
        if (event.slot === this.mySlot && myP) {
          this.onlineActiveQuizExamId = null;
          if (event.correct) {
            myP.examQuiz = null;
            this.audio.playQuizCorrect();
          } else {
            const subj = myP.examQuiz?.subject ?? 'math';
            if (myP.examQuiz) {
              myP.examQuiz.failedReason = myP.examQuiz.timeLeft <= 0.05 ? 'timeout' : 'wrong';
              myP.examQuiz.failedFlash = EXAM_QUIZ_FAIL_FLASH_DURATION;
            }
            this.audio.playQuizFailSubject(subj);
            this.input.vibrate(0, 0.85, 0.95, 340);
          }
          this.emitHud(true);
        }
        break;
      case 'damage':
        if (event.slot === this.mySlot && myP) {
          myP.hitFlash = 1.0;
          myP.tabletOpen = false;
          myP.examQuiz = null;
          this.clearPlayerEmote(myP, true);
          myP.speedBoostTimer = HIT_SPEED_BOOST_SECONDS;
          this.audio.playPlayerHit(event.byName);
          this.input.vibrate(0, 0.85, 1.0, 320);
        }
        break;
      case 'claire_warp':
        if (event.slot === this.mySlot && myP) {
          this.beginClaireTransition(myP, event.target, event.kind);
        }
        break;
      case 'sfx': {
        const d = distFrom(event.x, event.z);
        const isMe = event.slot === undefined || event.slot === this.mySlot;
        switch (event.sound) {
          case 'battery':
            if (isMe || d < 14) this.audio.playBatteryPickup();
            break;
          case 'paper_pickup':
          case 'paper_toss':
            if (isMe || d < 14) this.audio.playPaperToss();
            break;
          case 'paper_land':
            if (d < 18) this.audio.playPaperBounce();
            break;
          case 'oreo_pickup':
            if (isMe || d < 14) this.audio.playOreoPickup();
            break;
          case 'oreo_land':
            if (d < 22) this.audio.playOreoMunch();
            break;
          case 'locker_enter':
            if (isMe || d < 14) this.audio.playLockerDoor(true);
            break;
          case 'locker_exit':
            if (!isMe && d < 14) this.audio.playLockerDoor(false);
            break;
          case 'tape_rip':
            if (isMe || d < 16) this.audio.playTapeRip();
            break;
          case 'cctv_ping':
            this.audio.playCctvPing();
            break;
          case 'switch_on':
            this.audio.playFlashlightClick(true);
            break;
          case 'gate_unlock':
          case 'victory':
            this.audio.playGateUnlock();
            break;
          case 'exam_pickup':
            this.audio.playExamPickup();
            break;
          case 'quiz_fail': {
            const subj =
              event.param === 'science' || event.param === 'literature' || event.param === 'math'
                ? event.param
                : 'math';
            if (isMe || d < 18) this.audio.playQuizFailSubject(subj);
            break;
          }
          case 'power_outage':
            this.audio.playPowerOutage();
            break;
          case 'teacher_alert':
            this.audio.playTeacherAlert();
            break;
          case 'enemy_sig':
            this.audio.playEnemySignature((event.param as EnemyId) || 'circle', d);
            break;
          case 'decoy':
            if (d < 18) this.audio.playDecoySound('exam', Math.max(4, d * 0.72));
            break;
          case 'claire_voice':
            if (myP && myP.inClaireRoom !== 'none') {
              this.audio.playClaireVoiceBlip(Boolean(event.param));
            }
            break;
          case 'claire_transform':
            if (myP && myP.inClaireRoom !== 'none') {
              this.audio.playClaireTransformRumble();
              this.audio.playClaireVoiceBlip(true);
            }
            break;
          case 'jumpscare':
            this.audio.playJumpscare((event.param as EnemyId) || 'circle');
            this.input.vibrate(0, 1.0, 1.0, 700);
            break;
          case 'door_lock':
            this.audio.playDoorLock();
            break;
          case 'door_unlock':
            this.audio.playDoorUnlock();
            break;
          case 'key_pickup':
            if (isMe || d < 14) this.audio.playKeyPickup();
            break;
          case 'school_bell':
            this.audio.playSchoolBell();
            break;
          case 'chalk_smoke':
            this.audio.playChalkSmokePop();
            break;
          case 'breaker_reset':
            this.audio.playBreakerReset();
            break;
        }
        break;
      }
    }
  }

  private updatePlayingOnline(dt: number, pausedLocal: boolean): void {
    const myP = this.players[this.mySlot];
    const [rawIn] = this.input.poll('online');
    const neutralInput: ReturnType<InputManager['poll']>[0] = {
      ...rawIn,
      moveX: 0,
      moveY: 0,
      lookX: 0,
      lookY: 0,
      mouseDX: 0,
      mouseDY: 0,
      sprint: false,
      crouchHeld: false,
      crouchJustPressed: false,
      interactHeld: false,
      interactJustPressed: false,
      flashlightJustPressed: false,
      tabletJustPressed: false,
      tabletModeToggleJustPressed: false,
      tabletCamPrevJustPressed: false,
      tabletCamNextJustPressed: false,
      cctvPingJustPressed: false,
      throwJustPressed: false,
      oreoThrowJustPressed: false,
      smokeThrowJustPressed: false,
      cameraToggleJustPressed: false,
      pauseJustPressed: false,
      quizChoiceJustPressed: null,
      quizNavDelta: 0,
      quizConfirmJustPressed: false,
      emoteWheelJustPressed: false,
      emoteDigitJustPressed: null,
      mousePrimaryJustPressed: false,
    };

    if (!pausedLocal && rawIn.pauseJustPressed) {
      this.pauseGame();
      return;
    }

    const frozenByOtherQuiz = this.pausedByQuiz !== null && this.pausedByQuiz.slot !== this.mySlot;
    const inp = pausedLocal || frozenByOtherQuiz ? neutralInput : rawIn;
    const { rescuingSlot, holdingSwitchId } = this.updateLocalOnlinePlayer(myP, inp, dt);

    // Smoothly interpolate all remote online players & their flashlights
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const pl = this.players[i];
      if (!pl.connected) {
        this.syncPlayerVisual(pl, dt, false);
        pl.flashlight.intensity = 0;
        continue;
      }
      if (i !== this.mySlot) {
        pl.x = THREE.MathUtils.damp(pl.x, pl.remoteTargetX, 14, dt);
        pl.y = THREE.MathUtils.damp(pl.y, pl.remoteTargetY, 14, dt);
        pl.z = THREE.MathUtils.damp(pl.z, pl.remoteTargetZ, 14, dt);
        pl.yaw += normalizeAngle(pl.remoteTargetYaw - pl.yaw) * Math.min(1, dt * 14);
        if (pl.activeEmote) pl.emoteTime += dt;
        this.updateOnlineRemoteFlashlight(pl);

        const sameRealm = myP ? pl.inClaireRoom === myP.inClaireRoom : false;
        const canStep =
          sameRealm &&
          pl.moveSpeed > 0.45 &&
          pl.posture !== 'downed' &&
          pl.posture !== 'carried' &&
          pl.posture !== 'eliminated' &&
          pl.posture !== 'hiding_desk' &&
          !(pl.posture === 'hiding_locker' && pl.lockerSeqPhase === 'inside');
        if (canStep && myP) {
          const stepKind: 'crouch' | 'walk' | 'sprint' = pl.sprinting
            ? 'sprint'
            : pl.posture === 'crouching'
              ? 'crouch'
              : 'walk';
          pl.stepTimer -= dt;
          if (pl.stepTimer <= 0) {
            pl.stepTimer = this.computeStudentStepInterval(stepKind, pl.moveSpeed, false);
            const dist = Math.hypot(pl.x - myP.x, pl.z - myP.z) + Math.abs(pl.y - myP.y) * 1.4;
            if (dist < 18) {
              this.audio.playFootstep(stepKind, {
                speed: pl.moveSpeed,
                distance: dist,
                noiseMult: getCharacterModifiers(pl.characterId).noiseMult,
                surface: this.getPlayerSurface(pl),
              });
            }
          }
        } else {
          pl.stepTimer = Math.min(pl.stepTimer, 0.08);
        }
      }
      this.syncPlayerVisual(pl, dt, true);
    }

    // Update enemy & loaf visuals from authoritative server positions
    for (const en of this.enemies) {
      this.syncEnemyVisual(en, dt, en.actualMoveSpeed);
      // Client-side visual door lock trigger when Miss Bloomie passes a doorway
      if (en.id === 'bloomie' && en.active) {
        for (const d of this.world.animatedDoors) {
          const distToDoor = Math.hypot(en.x - d.doorCx, en.z - d.doorCz);
          const wasNear = this.bloomieNearDoors.has(d);
          if (distToDoor < 2.0) {
            this.bloomieNearDoors.add(d);
          } else if (wasNear && distToDoor > 2.35) {
            this.bloomieNearDoors.delete(d);
            this.doorLocks.set(d, 8.5 + en.angerLevel * 3.0);
            d.targetAngle = 0;
            d.wasOpen = false;
          }
        }
      }
    }
    for (const lf of this.loafs) {
      this.syncLoafVisual(lf, dt, lf.pauseTimer <= 0);
    }

    // Noise rings fade
    for (let i = this.noiseRings.length - 1; i >= 0; i--) {
      const r = this.noiseRings[i];
      r.age += dt;
      const t = r.age / r.maxAge;
      const scale = 0.8 + t * 11.5;
      r.mesh.scale.set(scale, scale, 1);
      r.mat.opacity = Math.max(0, (1 - t) * 0.88);
      if (r.age >= r.maxAge) {
        this.world.scene.remove(r.mesh);
        r.mat.dispose();
        this.noiseRings.splice(i, 1);
      }
    }

    this.syncClaireRoomVisualOnline(dt, myP);
    this.updateDoors(dt, MAX_PLAYERS);
    this.updateLockerDoors(dt);
    this.updateCctvDetections(MAX_PLAYERS);

    // Tension & carried scream audio from local/nearby carried players
    this.audio.updateTension(myP.threatLevel, myP.hurtByChase);
    let carriedLevel = 0;
    if (!pausedLocal && myP) {
      if (myP.posture === 'carried') {
        carriedLevel = 1;
      } else {
        for (let i = 0; i < MAX_PLAYERS; i++) {
          if (i === this.mySlot) continue;
          const pl = this.players[i];
          if (!pl.connected || pl.posture !== 'carried' || pl.inClaireRoom !== myP.inClaireRoom) continue;
          const dist = Math.hypot(pl.x - myP.x, pl.z - myP.z) + Math.abs(pl.y - myP.y) * 1.4;
          if (dist < 16) {
            carriedLevel = Math.max(carriedLevel, Math.max(0, 1 - dist / 16) * 0.55);
          }
        }
      }
    }
    this.audio.setCarriedScreamLevel(carriedLevel);

    // Stream local player state to server at ~22 Hz
    const now = performance.now();
    if (now - this.lastOnlineSendMs >= 45) {
      this.lastOnlineSendMs = now;
      const netPosture: 'normal' | 'crouching' | 'hiding_locker' | 'hiding_desk' | 'detention' =
        myP.posture === 'downed' || myP.posture === 'carried' || myP.posture === 'eliminated'
          ? 'normal'
          : myP.posture;
      this.mpClient.sendPlayerState({
        x: myP.x,
        y: myP.y,
        z: myP.z,
        yaw: myP.yaw,
        pitch: myP.pitch,
        vx: myP.vx,
        vz: myP.vz,
        moveSpeed: myP.moveSpeed,
        sprinting: myP.sprinting,
        flashlightOn: myP.flashlightOn,
        posture: netPosture,
        hidingId: myP.hidingId,
        lockerPhase: myP.lockerSeqPhase,
        lockerDoorOpen: myP.lockerDoorOpen,
        inClaireRoom: myP.inClaireRoom,
        claireEnterSeqTimer: myP.claireEnterSeqTimer,
        interactAnim: myP.interactAnim,
        activeEmote: myP.activeEmote,
        emoteTime: myP.emoteTime,
        noiseRadius: this.pendingOnlineNoiseRadius,
        rescuingSlot,
        holdingSwitchId,
      });
      this.pendingOnlineNoiseRadius = 0;
    }
  }

  private updateOnlineRemoteFlashlight(p: PlayerRuntime): void {
    const mods = getCharacterModifiers(p.characterId);
    const active = p.flashlightOn && p.battery > 0 && p.posture !== 'downed';
    p.flashlight.visible = true;
    p.flashlight.distance = BASE_FLASHLIGHT_DISTANCE * mods.flashlightRangeMult;
    if (!active) {
      p.flashlight.intensity = 0;
      return;
    }
    const sinY = Math.sin(p.yaw);
    const cosY = Math.cos(p.yaw);
    const cosP = Math.cos(p.pitch);
    const sinP = Math.sin(p.pitch);
    _tmpDir.set(-sinY * cosP, sinP, -cosY * cosP).normalize();
    const originY = p.y + (p.posture === 'crouching' ? 1.0 : 1.48);
    p.flashlight.position.set(p.x - sinY * 0.25, originY, p.z - cosY * 0.25);
    _tmpTarget.copy(p.flashlight.position).addScaledVector(_tmpDir, 7);
    p.flashlightTarget.position.copy(_tmpTarget);
    p.flashlight.intensity =
      BASE_FLASHLIGHT_INTENSITY *
      mods.flashlightIntensityMult *
      0.85 *
      (p.posture === 'hiding_locker' ? 0.45 : 1);
  }

  private updateLocalOnlinePlayer(
    p: PlayerRuntime,
    inp: ReturnType<InputManager['poll']>[0],
    dt: number,
  ): { rescuingSlot: PlayerSlot | null; holdingSwitchId: 'left' | 'right' | null } {
    const mods = getCharacterModifiers(p.characterId);
    p.prompt = null;
    p.hitFlash = Math.max(0, p.hitFlash - dt * 1.8);
    p.speedBoostTimer = Math.max(0, p.speedBoostTimer - dt);
    p.noiseLevel = Math.max(0, p.noiseLevel - dt * 1.6);
    p.hideTransitionTimer = Math.max(0, p.hideTransitionTimer - dt);
    p.claireDoorCooldown = Math.max(0, p.claireDoorCooldown - dt);
    p.thavelGlitchAudioCooldown = Math.max(0, p.thavelGlitchAudioCooldown - dt);

    const eventBlackoutWing =
      this.schoolEvent.kind === 'breaker' ? this.schoolEvent.wing : null;
    const playerWing = getWingAt(p.x, p.z);
    const inBlackoutWing =
      p.inClaireRoom === 'none' &&
      ((this.bloomieBlackoutWing !== null &&
        this.bloomieBlackoutTimer > 0 &&
        playerWing === this.bloomieBlackoutWing) ||
        (eventBlackoutWing !== null && playerWing === eventBlackoutWing));
    p.inBlackout = inBlackoutWing;
    p.blackoutFactor = THREE.MathUtils.damp(p.blackoutFactor, inBlackoutWing ? 1 : 0, 4.5, dt);
    p.inSmoke = p.inClaireRoom === 'none' && isPointInSmokeCloud(p.x, p.z, this.smokeClouds);

    // Claire transition fade animation
    if (p.claireTransitionPhase === 'out') {
      const speed = p.claireTransitionKind === 'demon_warp' ? 1.45 : 2.3;
      p.claireTransitionAlpha = Math.min(1, p.claireTransitionAlpha + dt * speed);
    } else if (p.claireTransitionPhase === 'in') {
      const speed = p.claireTransitionKind === 'demon_warp' ? 1.3 : 2.1;
      p.claireTransitionAlpha = Math.max(0, p.claireTransitionAlpha - dt * speed);
      if (p.claireTransitionAlpha <= 0) {
        p.claireTransitionPhase = 'none';
        p.claireTransitionKind = null;
      }
    }

    // Animated Claire's Door entry cutscene (runs locally then triggers server claire_enter)
    if (p.claireEnterSeqTimer > 0 && p.inClaireRoom === 'none') {
      p.claireEnterSeqTimer += dt;
      const t = p.claireEnterSeqTimer;
      const doorYaw = -Math.PI / 2;
      if (t < 0.34) {
        const u = Math.min(1, t / 0.34);
        const ease = 1 - Math.pow(1 - u, 3);
        p.x = THREE.MathUtils.lerp(p.claireEnterStartPos.x, 61.34, ease);
        p.z = THREE.MathUtils.lerp(p.claireEnterStartPos.z, SCHOOL_CLAIRE_DOOR_POS.z, ease);
        p.yaw = p.claireEnterStartPos.yaw + normalizeAngle(doorYaw - p.claireEnterStartPos.yaw) * ease;
        p.pitch = THREE.MathUtils.damp(p.pitch, 0.02, 10, dt);
        p.eyeY = THREE.MathUtils.damp(p.eyeY, 1.66, 10, dt);
        p.moveSpeed = 2.6;
        p.bobPhase += dt * 9.5;
        p.interactAnim = 0.72;
      } else if (t < 0.98) {
        if (!p.claireEnterDoorOpened) {
          p.claireEnterDoorOpened = true;
          this.audio.playDoorSwing(true, 0);
          this.audio.playClaireDoorChime();
        }
        p.x = THREE.MathUtils.damp(p.x, 61.42, 8, dt);
        p.z = THREE.MathUtils.damp(p.z, SCHOOL_CLAIRE_DOOR_POS.z, 8, dt);
        p.yaw = doorYaw;
        p.moveSpeed = 0.35;
        p.interactAnim = t < 0.72 ? 1.0 : 0.45;
      } else {
        const u = Math.min(1, (t - 0.98) / 0.85);
        const ease = u * u * (3 - 2 * u);
        p.x = THREE.MathUtils.lerp(61.42, 63.72, ease);
        p.z = SCHOOL_CLAIRE_DOOR_POS.z;
        p.yaw = doorYaw;
        p.moveSpeed = 6.2;
        p.sprinting = true;
        p.bobPhase += dt * 15.5;
        if (t >= 1.38 && !p.claireTransitionKind) {
          p.claireTransitionKind = 'enter';
          p.claireTransitionPhase = 'out';
          this.mpClient.sendPlayerAction({
            kind: 'claire_enter',
            startX: p.claireEnterStartPos.x,
            startZ: p.claireEnterStartPos.z,
            startYaw: p.claireEnterStartPos.yaw,
          });
        }
        if (t >= 3.0) {
          p.claireEnterSeqTimer = 0;
        }
      }
      this.syncPlayerCameraAndLight(p, Math.sin(p.bobPhase) * (p.sprinting ? 0.065 : 0.025));
      return { rescuingSlot: null, holdingSwitchId: null };
    }

    if (inp.cameraToggleJustPressed) {
      this.toggleCameraView();
    }

    p.interactAnim = Math.max(0, p.interactAnim - dt * 2.1 * mods.hideSpeedMult);
    p.throwAnim = Math.max(0, p.throwAnim - dt * 2.4);

    const canAct =
      p.posture !== 'downed' &&
      p.posture !== 'carried' &&
      p.posture !== 'eliminated' &&
      p.claireTransitionPhase === 'none';
    const inCctv = p.tabletOpen && p.tabletMode === 'cctv';
    let tabletToggleConsumedByPing = false;

    if (inCctv && p.cctvEnemyDetected && inp.cctvPingJustPressed && canAct) {
      for (const eid of p.cctvDetectedEnemyIds) {
        this.mpClient.sendPlayerAction({ kind: 'cctv_ping', enemyId: eid });
      }
      if (inp.deviceKind !== 'keyboard') {
        tabletToggleConsumedByPing = true;
      }
    }

    if (inp.tabletJustPressed && !tabletToggleConsumedByPing && canAct) {
      p.tabletOpen = !p.tabletOpen;
      this.audio.playTabletToggle(p.tabletOpen);
    }

    if (p.tabletOpen && canAct) {
      if (inp.tabletModeToggleJustPressed) {
        p.tabletMode = p.tabletMode === 'map' ? 'cctv' : 'map';
        this.audio.playCctvSwitch();
      }
      if (p.tabletMode === 'cctv') {
        if (inp.tabletCamPrevJustPressed) {
          p.cctvIndex = (p.cctvIndex - 1 + CCTV_CAMERAS.length) % CCTV_CAMERAS.length;
          this.audio.playCctvSwitch();
        } else if (inp.tabletCamNextJustPressed) {
          p.cctvIndex = (p.cctvIndex + 1) % CCTV_CAMERAS.length;
          this.audio.playCctvSwitch();
        }
      }
    }

    if (inp.flashlightJustPressed && !inCctv && canAct) {
      if (p.battery > 1) {
        p.flashlightOn = !p.flashlightOn;
        this.audio.playFlashlightClick(p.flashlightOn);
      } else {
        p.flashlightOn = false;
        this.audio.playFlashlightClick(false);
      }
    }

    if (
      canAct &&
      !p.tabletOpen &&
      !p.examQuiz &&
      p.posture !== 'hiding_locker' &&
      p.posture !== 'hiding_desk'
    ) {
      if (inp.smokeThrowJustPressed && p.smokeBombs > 0) {
        this.clearPlayerEmote(p, true);
        this.sendOnlineThrow(p, 'smoke');
      } else if (inp.oreoThrowJustPressed && p.oreoPacks > 0) {
        this.clearPlayerEmote(p, true);
        this.sendOnlineThrow(p, 'oreo');
      } else if (inp.throwJustPressed && p.paperBalls > 0) {
        this.clearPlayerEmote(p, true);
        this.sendOnlineThrow(p, 'paper');
      }
    }

    const canEmoteOnline =
      canAct &&
      !p.tabletOpen &&
      !p.examQuiz &&
      !p.doorLockpickActive &&
      p.posture === 'normal';
    this.updatePlayerEmoteState(p, inp, dt, canEmoteOnline);

    if (p.posture === 'eliminated') {
      p.flashlight.visible = true;
      p.flashlight.intensity = 0;
      const alive = this.players.find((pl) => pl.connected && pl.slot !== p.slot && pl.posture !== 'eliminated');
      if (alive) {
        const sinY = Math.sin(alive.yaw);
        const cosY = Math.cos(alive.yaw);
        p.camera.position.set(alive.x + sinY * 2.6, alive.y + 2.1, alive.z + cosY * 2.6);
        p.camera.lookAt(alive.x, alive.y + 1.2, alive.z);
      }
      return { rescuingSlot: null, holdingSwitchId: null };
    }

    if (p.posture === 'carried') {
      const carrier = p.carriedByEnemyId
        ? this.enemies.find((en) => en.id === p.carriedByEnemyId)
        : null;
      const sway = Math.sin(this.totalTime * 7.5) * 0.08;
      if (carrier) {
        p.yaw += normalizeAngle(carrier.yaw + Math.PI - p.yaw) * Math.min(1, dt * 8);
      }
      p.camera.position.set(p.x, p.y + 1.72 + Math.abs(sway) * 0.5, p.z);
      p.camera.rotation.set(-0.14 + sway * 0.5, p.yaw, 0.28 + sway * 0.65);
      p.flashlight.visible = true;
      p.flashlight.intensity = 0;
      return { rescuingSlot: null, holdingSwitchId: null };
    }

    if (p.posture === 'downed') {
      p.eyeY = THREE.MathUtils.damp(p.eyeY, 0.72, 6, dt);
      p.camera.position.set(p.x, p.eyeY, p.z);
      p.camera.rotation.set(-0.18, p.yaw, 0.22);
      p.flashlight.visible = true;
      p.flashlight.intensity = 0;
      this.updateOnlineDownedSkillCheck(p, inp, dt);
      return { rescuingSlot: null, holdingSwitchId: null };
    }

    if (p.posture === 'detention' && p.doorLockpickActive && p.detentionRoomId) {
      const room = DETENTION_ROOMS[p.detentionRoomId];
      if (!this.detentionLocked[p.detentionRoomId]) {
        p.doorLockpickActive = false;
        p.downedSkillCheck = null;
      } else {
        const targetYaw = Math.atan2(p.x - room.doorX, p.z - room.doorZ);
        p.yaw += normalizeAngle(targetYaw - p.yaw) * Math.min(1, dt * 8);
        p.pitch = THREE.MathUtils.damp(p.pitch, -0.05, 8, dt);
        p.eyeY = THREE.MathUtils.damp(p.eyeY, 1.48, 10, dt);
        this.syncPlayerCameraAndLight(p, 0);
        if (inp.crouchJustPressed || inp.tabletJustPressed) {
          p.doorLockpickActive = false;
          p.downedSkillCheck = null;
          return { rescuingSlot: null, holdingSwitchId: null };
        }
        this.updateOnlineDoorLockpickSkillCheck(p, room.teacherId, inp, dt);
        return { rescuingSlot: null, holdingSwitchId: null };
      }
    }

    if (p.examQuiz) {
      p.vx = 0;
      p.vz = 0;
      p.moveSpeed = 0;
      p.sprinting = false;
      if (p.examQuiz.failedReason) {
        p.examQuiz.failedFlash = Math.max(0, (p.examQuiz.failedFlash ?? 0) - dt);
        if (p.examQuiz.failedFlash <= 0) {
          p.examQuiz = null;
          this.emitHud(true);
        }
      } else {
        p.examQuiz.timeLeft = Math.max(0, p.examQuiz.timeLeft - dt);
      }
      const targetEye = p.posture === 'crouching' ? 1.02 : 1.66;
      p.eyeY = THREE.MathUtils.damp(p.eyeY, targetEye, 10, dt);
      this.syncPlayerCameraAndLight(p, 0);
      return { rescuingSlot: null, holdingSwitchId: null };
    }

    const blockKeyTurn = (p.tabletOpen && inp.deviceKind === 'keyboard') || p.emoteWheelOpen;
    const ySign = this.invertY ? -1 : 1;
    const stickTurnSpeed = 2.4 * this.padSensitivity;
    const mouseYawDelta =
      inp.deviceKind === 'keyboard' && !p.tabletOpen && !p.emoteWheelOpen
        ? inp.mouseDX * 0.0024 * this.mouseSensitivity
        : 0;
    const stickYawDelta = !blockKeyTurn ? inp.lookX * stickTurnSpeed * dt : 0;

    if (p.activeEmote && p.posture === 'normal') {
      p.emoteCamYaw -= stickYawDelta + mouseYawDelta;
    } else {
      if (!blockKeyTurn) {
        p.yaw -= stickYawDelta;
        p.pitch -= inp.lookY * 1.65 * this.padSensitivity * dt * ySign;
      }
      if (inp.deviceKind === 'keyboard' && !p.tabletOpen && !p.emoteWheelOpen) {
        p.yaw -= inp.mouseDX * 0.0024 * this.mouseSensitivity;
        p.pitch -= inp.mouseDY * 0.0022 * this.mouseSensitivity * ySign;
      }
    }

    const badge = getInteractBadge(p.slot, this.mode, inp.deviceKind);

    if (p.posture === 'hiding_locker' && p.hidingId) {
      this.updateLockerSequence(p, inp, dt, true);
      this.syncPlayerCameraAndLight(p, Math.sin(p.bobPhase) * (p.moveSpeed > 0.3 ? 0.024 : 0));
      return { rescuingSlot: null, holdingSwitchId: null };
    }
    p.lockerSlatsAlpha = THREE.MathUtils.damp(p.lockerSlatsAlpha, 0, 14, dt);

    p.pitch = THREE.MathUtils.clamp(p.pitch, -1.12, 1.12);

    if (p.posture === 'hiding_desk' && p.hidingId) {
      p.eyeY = THREE.MathUtils.damp(p.eyeY, 0.58, 10 * mods.hideSpeedMult, dt);
      p.prompt = { keyBadge: badge, text: 'Вылезти из-под парты', accent: 'cyan' };
      if (inp.interactJustPressed && !p.tabletOpen && p.hideTransitionTimer <= 0) {
        this.exitHiding(p);
        this.mpClient.sendPlayerAction({ kind: 'hide_exit' });
      }
      this.syncPlayerCameraAndLight(p, 0);
      return { rescuingSlot: null, holdingSwitchId: null };
    }

    if (inp.deviceKind === 'keyboard') {
      if (inp.crouchJustPressed) p.crouchToggled = !p.crouchToggled;
    } else {
      p.crouchToggled = inp.crouchHeld;
    }

    const moveActive = !(p.tabletOpen && p.tabletMode === 'cctv');
    const effMoveX = moveActive ? inp.moveX : 0;
    const effMoveY = moveActive ? inp.moveY : 0;
    const isMoving = Math.hypot(effMoveX, effMoveY) > 0.1;
    if (p.activeEmote && (Math.hypot(effMoveX, effMoveY) > 0.22 || p.crouchToggled)) {
      this.clearPlayerEmote(p, false);
    }
    const wantsSprint = inp.sprint && isMoving && !p.crouchToggled;
    const minStartStamina = p.sprinting ? 0.01 : STAMINA_MIN_START;
    const canSprint = wantsSprint && !p.staminaExhausted && p.stamina >= minStartStamina;
    const inDetentionOnline = p.posture === 'detention';
    p.posture = inDetentionOnline ? 'detention' : p.crouchToggled ? 'crouching' : 'normal';

    let speed = 3.85;
    if (canSprint) {
      speed = 6.2;
      p.noiseLevel = Math.max(p.noiseLevel, 1.0 * mods.noiseMult);
    } else if (p.posture === 'crouching') {
      speed = 2.1;
      if (isMoving) p.noiseLevel = Math.max(p.noiseLevel, 0.15 * mods.noiseMult);
    } else {
      if (p.staminaExhausted) speed *= STAMINA_EXHAUST_SPEED_MULT;
      if (isMoving) p.noiseLevel = Math.max(p.noiseLevel, 0.48 * mods.noiseMult);
    }
    if (p.hideTransitionTimer > 0) speed *= 0.6;
    if (p.speedBoostTimer > 0) speed *= HIT_SPEED_BOOST_MULT;

    const sinY = Math.sin(p.yaw);
    const cosY = Math.cos(p.yaw);
    let dx = -sinY * effMoveY + cosY * effMoveX;
    let dz = -cosY * effMoveY - sinY * effMoveX;
    const mag = Math.hypot(dx, dz);
    if (mag > 1) {
      dx /= mag;
      dz /= mag;
    }

    if (p.inClaireRoom !== 'none' && this.world.claireRoom) {
      const clamped = this.world.claireRoom.clampToRoom(p.x + dx * speed * dt, p.z + dz * speed * dt, 2.5);
      const movedX = clamped.x - p.x;
      const movedZ = clamped.z - p.z;
      p.vx = dt > 0.0001 ? movedX / dt : 0;
      p.vz = dt > 0.0001 ? movedZ / dt : 0;
      p.moveSpeed = dt > 0.0001 ? Math.hypot(movedX, movedZ) / dt : 0;
      p.sprinting = canSprint && p.moveSpeed > 0.4;
      p.x = clamped.x;
      p.z = clamped.z;
      p.onStairs = false;
      p.y = this.world.claireRoom.getFloorHeight(p.x, p.z, p.inClaireRoom);
    } else {
      const preSample = sampleSchoolElevation(p.x, p.z, p.y);
      const probeSample = sampleSchoolElevation(p.x + dx * speed * dt, p.z + dz * speed * dt, p.y);
      const slopeDelta = probeSample.y - preSample.y;
      const slopeSpeedMult =
        preSample.onSlope || probeSample.onSlope
          ? slopeDelta > 0.004
            ? 0.84
            : slopeDelta < -0.004
              ? 1.05
              : 0.94
          : 1.0;
      const resolved = this.resolveCollisions(
        p.x + dx * speed * slopeSpeedMult * dt,
        p.z + dz * speed * slopeSpeedMult * dt,
        p.x,
        p.z,
        PLAYER_RADIUS,
        true,
        p.y,
      );
      const movedX = resolved.x - p.x;
      const movedZ = resolved.z - p.z;
      p.vx = dt > 0.0001 ? movedX / dt : 0;
      p.vz = dt > 0.0001 ? movedZ / dt : 0;
      p.moveSpeed = dt > 0.0001 ? Math.hypot(movedX, movedZ) / dt : 0;
      p.sprinting = canSprint && p.moveSpeed > 0.4;
      p.x = resolved.x;
      p.z = resolved.z;
      const postSample = sampleSchoolElevation(p.x, p.z, p.y);
      p.onStairs = postSample.onSlope;
      p.y = THREE.MathUtils.damp(p.y, postSample.y, 16, dt);
      if (Math.abs(p.y - postSample.y) < 0.004) p.y = postSample.y;
    }

    if (mag > 0.12 && p.moveSpeed > 0.35) {
      const stepKind: 'crouch' | 'walk' | 'sprint' = canSprint
        ? 'sprint'
        : p.posture === 'crouching'
          ? 'crouch'
          : 'walk';
      const refSpeed = stepKind === 'sprint' ? 6.2 : stepKind === 'crouch' ? 2.1 : 3.85;
      const speedFactor = THREE.MathUtils.clamp(p.moveSpeed / refSpeed, 0.68, 1.48);
      const stairRate = p.onStairs ? 1.15 : 1.0;
      p.bobPhase += dt * (canSprint ? 13.5 : p.posture === 'crouching' ? 6.2 : 9.2) * speedFactor * stairRate;
      p.stepTimer -= dt;
      if (p.stepTimer <= 0) {
        p.stepTimer = this.computeStudentStepInterval(stepKind, p.moveSpeed, p.onStairs);
        this.audio.playFootstep(stepKind, {
          speed: p.moveSpeed,
          noiseMult: mods.noiseMult,
          onStairs: p.onStairs,
          surface: this.getPlayerSurface(p),
        });
        if (canSprint) {
          this.pendingOnlineNoiseRadius = Math.max(this.pendingOnlineNoiseRadius, 13.5 * mods.noiseMult);
        }
      }
    } else {
      p.vx = 0;
      p.vz = 0;
      p.stepTimer = Math.min(p.stepTimer, 0.06);
    }

    const groundY =
      p.inClaireRoom !== 'none' && this.world.claireRoom
        ? this.world.claireRoom.getFloorHeight(p.x, p.z, p.inClaireRoom)
        : p.y;
    const targetEye = groundY + (p.posture === 'crouching' ? 1.02 : 1.66);
    const eyeDamp = p.hideTransitionTimer > 0 ? 12 * mods.hideSpeedMult : p.onStairs ? 14 : 10;
    p.eyeY =
      p.inClaireRoom !== 'none' && Math.abs(p.eyeY - targetEye) > 6
        ? targetEye
        : THREE.MathUtils.damp(p.eyeY, targetEye, eyeDamp, dt);
    const bobOffset =
      this.headBob && mag > 0.12
        ? Math.sin(p.bobPhase) * (canSprint ? 0.065 : p.onStairs ? 0.044 : 0.032)
        : 0;

    this.syncPlayerCameraAndLight(p, bobOffset);

    if (p.tabletOpen) {
      return { rescuingSlot: null, holdingSwitchId: null };
    }
    return this.handleLocalOnlineInteractions(p, inp, dt);
  }

  private sendOnlineThrow(p: PlayerRuntime, item: 'paper' | 'oreo' | 'smoke'): void {
    p.throwAnim = 1.0;
    const sinY = Math.sin(p.yaw);
    const cosY = Math.cos(p.yaw);
    const pitchCos = Math.cos(p.pitch);
    _tmpDir.set(-sinY * pitchCos, Math.sin(p.pitch), -cosY * pitchCos).normalize();
    const startX = p.x + _tmpDir.x * 0.55;
    const startY = p.eyeY - 0.18;
    const startZ = p.z + _tmpDir.z * 0.55;
    const speed = item === 'oreo' ? 11.6 : item === 'smoke' ? 10.2 : 11.2;
    this.mpClient.sendPlayerAction({
      kind: 'throw',
      item,
      x: startX,
      y: startY,
      z: startZ,
      vx: _tmpDir.x * speed,
      vy: Math.max(2.5, _tmpDir.y * 8.5 + 3.0),
      vz: _tmpDir.z * speed,
    });
  }

  private updateOnlineDownedSkillCheck(
    p: PlayerRuntime,
    inp: ReturnType<InputManager['poll']>[0],
    dt: number,
  ): void {
    if (!p.downedSkillCheck) {
      p.downedSkillCheck = this.createInitialSkillCheck();
    }
    const sc = p.downedSkillCheck;

    const handleMiss = () => {
      sc.progress = Math.max(0, sc.progress - SELF_RESCUE_PROGRESS_MISS_PENALTY);
      p.hitFlash = Math.max(p.hitFlash, 0.55);
      sc.lastResult = 'miss';
      sc.phase = 'feedback';
      sc.timer = 0.58;
      this.audio.playSkillCheckResult('miss');
      this.input.vibrate(0, 0.85, 0.9, 280);
      this.mpClient.sendPlayerAction({ kind: 'self_rescue_miss' });
    };

    if (sc.phase === 'waiting') {
      sc.timer -= dt;
      if (!sc.warned && sc.timer <= 0.36) {
        sc.warned = true;
        this.audio.playSkillCheckWarn();
      }
      if (sc.timer <= 0) {
        sc.phase = 'spinning';
        sc.needleAngle = 0;
        sc.lastResult = 'none';
      }
      return;
    }

    if (sc.phase === 'feedback') {
      sc.timer -= dt;
      if (sc.timer <= 0) {
        sc.phase = 'waiting';
        sc.timer = 0.55 + Math.random() * 0.42;
        sc.warned = false;
        sc.needleAngle = 0;
        sc.zoneStart = 105 + Math.random() * 155;
        sc.zoneSize = Math.max(46, 62 - sc.hitsDone * 6);
        sc.greatZoneSize = Math.max(11, 15 - sc.hitsDone * 1.5);
        sc.lastResult = 'none';
      }
      return;
    }

    const speed = SKILL_CHECK_SPEED_DEG + sc.hitsDone * 22;
    sc.needleAngle += speed * dt;

    if (inp.interactJustPressed) {
      const inGreat = sc.needleAngle >= sc.zoneStart && sc.needleAngle <= sc.zoneStart + sc.greatZoneSize;
      const inGood = sc.needleAngle >= sc.zoneStart && sc.needleAngle <= sc.zoneStart + sc.zoneSize;
      if (inGreat || inGood) {
        sc.progress = Math.min(1, sc.progress + (inGreat ? SELF_RESCUE_PROGRESS_GREAT : SELF_RESCUE_PROGRESS_GOOD));
        sc.hitsDone++;
        sc.lastResult = inGreat ? 'great' : 'good';
        this.audio.playSkillCheckResult(inGreat ? 'great' : 'good');
        if (sc.progress >= 1) {
          this.mpClient.sendPlayerAction({ kind: 'self_rescue_complete' });
          return;
        }
        sc.phase = 'feedback';
        sc.timer = 0.42;
      } else {
        handleMiss();
      }
      return;
    }

    if (sc.needleAngle > sc.zoneStart + sc.zoneSize + 10) {
      handleMiss();
    }
  }

  private updateOnlineDoorLockpickSkillCheck(
    p: PlayerRuntime,
    roomId: DetentionTeacherId,
    inp: ReturnType<InputManager['poll']>[0],
    dt: number,
  ): void {
    if (!p.downedSkillCheck) {
      p.downedSkillCheck = this.createInitialSkillCheck();
    }
    const sc = p.downedSkillCheck;

    const handleMiss = () => {
      sc.progress = Math.max(0, sc.progress - DETENTION_LOCKPICK_MISS_PENALTY);
      p.hitFlash = Math.max(p.hitFlash, 0.55);
      sc.lastResult = 'miss';
      sc.phase = 'feedback';
      sc.timer = 0.56;
      this.audio.playSkillCheckResult('miss');
      this.input.vibrate(0, 0.85, 0.9, 260);
      this.mpClient.sendPlayerAction({ kind: 'detention_lockpick_miss', roomId });
    };

    if (sc.phase === 'waiting') {
      sc.timer -= dt;
      if (!sc.warned && sc.timer <= 0.36) {
        sc.warned = true;
        this.audio.playSkillCheckWarn();
      }
      if (sc.timer <= 0) {
        sc.phase = 'spinning';
        sc.needleAngle = 0;
        sc.lastResult = 'none';
      }
      return;
    }

    if (sc.phase === 'feedback') {
      sc.timer -= dt;
      if (sc.timer <= 0) {
        sc.phase = 'waiting';
        sc.timer = 0.52 + Math.random() * 0.4;
        sc.warned = false;
        sc.needleAngle = 0;
        sc.zoneStart = 105 + Math.random() * 155;
        sc.zoneSize = Math.max(44, 62 - sc.hitsDone * 6);
        sc.greatZoneSize = Math.max(11, 15 - sc.hitsDone * 1.5);
        sc.lastResult = 'none';
      }
      return;
    }

    const speed = SKILL_CHECK_SPEED_DEG + sc.hitsDone * 20;
    sc.needleAngle += speed * dt;

    if (inp.interactJustPressed) {
      const inGreat =
        sc.needleAngle >= sc.zoneStart && sc.needleAngle <= sc.zoneStart + sc.greatZoneSize;
      const inGood =
        sc.needleAngle >= sc.zoneStart && sc.needleAngle <= sc.zoneStart + sc.zoneSize;
      if (inGreat || inGood) {
        sc.progress = Math.min(
          1,
          sc.progress + (inGreat ? DETENTION_LOCKPICK_GREAT : DETENTION_LOCKPICK_GOOD),
        );
        sc.hitsDone++;
        sc.lastResult = inGreat ? 'great' : 'good';
        this.audio.playSkillCheckResult(inGreat ? 'great' : 'good');
        if (sc.progress >= 1) {
          p.doorLockpickActive = false;
          p.downedSkillCheck = null;
          this.mpClient.sendPlayerAction({ kind: 'detention_lockpick_complete', roomId });
          return;
        }
        sc.phase = 'feedback';
        sc.timer = 0.4;
      } else {
        handleMiss();
      }
      return;
    }

    if (sc.needleAngle > sc.zoneStart + sc.zoneSize + 10) {
      handleMiss();
    }
  }

  private handleLocalOnlineInteractions(
    p: PlayerRuntime,
    inp: ReturnType<InputManager['poll']>[0],
    dt: number,
  ): { rescuingSlot: PlayerSlot | null; holdingSwitchId: 'left' | 'right' | null } {
    const badge = getInteractBadge(p.slot, this.mode, inp.deviceKind);
    const room = this.world.claireRoom;
    const mods = getCharacterModifiers(p.characterId);

    // 0. Claire's Room Green Door portals
    if (p.claireTransitionPhase === 'none' && p.claireEnterSeqTimer <= 0) {
      if (p.inClaireRoom === 'none') {
        const ringX = SCHOOL_CLAIRE_DOOR_POS.x - 0.8;
        const ringZ = SCHOOL_CLAIRE_DOOR_POS.z;
        const distRing = Math.hypot(p.x - ringX, p.z - ringZ);
        const distClaireDoor = Math.hypot(p.x - SCHOOL_CLAIRE_DOOR_POS.x, p.z - SCHOOL_CLAIRE_DOOR_POS.z);
        if (distRing < 1.12 || distClaireDoor < 2.85) {
          if (!room) {
            p.prompt = { keyBadge: '...', text: 'Загрузка комнаты Клэр...', accent: 'cyan' };
            return { rescuingSlot: null, holdingSwitchId: null };
          }
          if (distRing < 1.05 && p.claireDoorCooldown <= 0) {
            this.beginClaireDoorCutscene(p);
            return { rescuingSlot: null, holdingSwitchId: null };
          }
          p.prompt = { keyBadge: badge, text: 'Войти в комнату Клэр', accent: 'cyan' };
          if (inp.interactJustPressed) {
            this.beginClaireDoorCutscene(p);
          }
          return { rescuingSlot: null, holdingSwitchId: null };
        }
      } else if (room) {
        const doorPos = p.inClaireRoom === 'good' ? room.goodDoorPos : room.badDoorPos;
        if (Math.hypot(p.x - doorPos.x, p.z - doorPos.z) < 3.6) {
          p.prompt = {
            keyBadge: badge,
            text: p.inClaireRoom === 'bad' ? 'СБЕЖАТЬ В ШКОЛУ!' : 'Выйти обратно в школу',
            accent: p.inClaireRoom === 'bad' ? 'red' : 'cyan',
          };
          if (inp.interactJustPressed && !p.claireTransitionKind) {
            p.claireTransitionKind = 'exit';
            p.claireTransitionPhase = 'out';
            this.mpClient.sendPlayerAction({ kind: 'claire_exit' });
          }
          return { rescuingSlot: null, holdingSwitchId: null };
        }
        return { rescuingSlot: null, holdingSwitchId: null };
      }
    } else if (p.inClaireRoom !== 'none' || p.claireEnterSeqTimer > 0) {
      return { rescuingSlot: null, holdingSwitchId: null };
    }

    // 0b. Detained inside a locked classroom -> lockpick or key!
    if (p.posture === 'detention' && p.detentionRoomId) {
      const room = DETENTION_ROOMS[p.detentionRoomId];
      if (this.detentionLocked[room.teacherId]) {
        const distDoor = Math.hypot(p.x - room.doorX, p.z - room.doorZ);
        if (distDoor < 3.4) {
          if (p.keys > 0) {
            p.prompt = {
              keyBadge: badge,
              text: `Открыть дверь «${room.roomName}» ключом`,
              accent: 'yellow',
            };
            if (inp.interactJustPressed) {
              this.mpClient.sendPlayerAction({ kind: 'detention_unlock_key', roomId: room.teacherId });
            }
          } else {
            p.prompt = {
              keyBadge: badge,
              text: `Взломать замок двери «${room.roomName}»`,
              accent: 'red',
            };
            if (inp.interactJustPressed) {
              p.doorLockpickActive = true;
              p.downedSkillCheck = this.createInitialSkillCheck();
              this.audio.playSkillCheckWarn();
              this.emitHud(true);
            }
          }
          return { rescuingSlot: null, holdingSwitchId: null };
        }
        p.prompt = {
          keyBadge: '!',
          text: `Подойдите к запертой двери «${room.roomName}»`,
          accent: 'red',
        };
        return { rescuingSlot: null, holdingSwitchId: null };
      }
    }

    // 0c. Rescue teammate locked inside a detention classroom (from outside)
    for (const room of DETENTION_ROOM_LIST) {
      if (!this.detentionLocked[room.teacherId]) continue;
      const distDoor = Math.hypot(p.x - room.doorX, p.z - room.doorZ);
      if (distDoor < 3.2) {
        if (p.keys > 0) {
          p.prompt = {
            keyBadge: badge,
            text: `Открыть «${room.roomName}» ключом (спасти)`,
            accent: 'yellow',
          };
          if (inp.interactJustPressed) {
            this.mpClient.sendPlayerAction({ kind: 'detention_unlock_key', roomId: room.teacherId });
          }
        } else {
          p.prompt = {
            keyBadge: badge,
            text: `Короткий тест — открыть «${room.roomName}»`,
            accent: room.subject === 'math' ? 'red' : room.subject === 'science' ? 'yellow' : 'cyan',
          };
          if (inp.interactJustPressed) {
            this.mpClient.sendPlayerAction({ kind: 'detention_rescue_quiz_start', roomId: room.teacherId });
          }
        }
        return { rescuingSlot: null, holdingSwitchId: null };
      }
    }

    // 1. Rescue any downed teammate nearby
    for (const partner of this.players) {
      if (!partner.connected || partner.slot === p.slot || partner.posture !== 'downed' || partner.inClaireRoom !== 'none') {
        continue;
      }
      const dist = Math.hypot(partner.x - p.x, partner.z - p.z);
      if (dist < 2.35 && Math.abs(partner.y - p.y) < 1.85) {
        p.prompt = {
          keyBadge: badge,
          text: `Удерживайте — спасти ${partner.name}`,
          accent: 'red',
          holdProgress: partner.rescueProgress,
        };
        return {
          rescuingSlot: inp.interactHeld ? partner.slot : null,
          holdingSwitchId: null,
        };
      }
    }

    // 2. Exit Gate Victory notification when unlocked
    if (
      this.gateUnlocked &&
      p.inClaireRoom === 'none' &&
      p.x >= EXIT_GATE_CENTER.x + 1.0 &&
      Math.abs(p.z - EXIT_GATE_CENTER.z) < 5.0
    ) {
      this.mpClient.sendPlayerAction({ kind: 'exit_gate_reached' });
    }

    // 3. Exam sheets
    for (const ex of this.world.exams) {
      if (ex.collected) continue;
      const dist = Math.hypot(ex.mesh.position.x - p.x, ex.mesh.position.z - p.z);
      if (dist < 2.4 && Math.abs(ex.mesh.position.y - (p.y + 0.9)) < 1.8) {
        const cooldown = this.examCooldowns.get(ex.id) ?? 0;
        if (cooldown > 0) {
          p.prompt = { keyBadge: '!', text: `Повтор через ${cooldown.toFixed(1)}с`, accent: 'red' };
          return { rescuingSlot: null, holdingSwitchId: null };
        }
        const subjMeta = EXAM_SUBJECT_META[ex.subject];
        const effectHint =
          ex.subject === 'math'
            ? 'ошибка злит Miss Circle'
            : ex.subject === 'science'
              ? 'ошибка злит Miss Bloomie'
              : 'ошибка злит Miss Thavel';
        p.prompt = {
          keyBadge: badge,
          text: `${subjMeta.label} · ${effectHint}`,
          accent: ex.subject === 'math' ? 'red' : ex.subject === 'science' ? 'yellow' : 'cyan',
        };
        if (inp.interactJustPressed) {
          this.mpClient.sendPlayerAction({ kind: 'exam_start', examId: ex.id });
        }
        return { rescuingSlot: null, holdingSwitchId: null };
      }
    }

    // 4. Batteries
    for (const b of this.world.batteries) {
      if (b.collected) continue;
      const dist = Math.hypot(b.mesh.position.x - p.x, b.mesh.position.z - p.z);
      if (dist < 1.95 && Math.abs(b.mesh.position.y - (p.y + 0.65)) < 1.8) {
        p.prompt = { keyBadge: badge, text: 'Взять батарейку (+45%)', accent: 'yellow' };
        if (inp.interactJustPressed) {
          this.mpClient.sendPlayerAction({ kind: 'pickup_battery', batteryId: b.id });
        }
        return { rescuingSlot: null, holdingSwitchId: null };
      }
    }

    // 5. Paper balls
    if (p.paperBalls < mods.paperBallsMax) {
      for (const pp of this.world.paperPickups) {
        if (pp.collected) continue;
        const dist = Math.hypot(pp.mesh.position.x - p.x, pp.mesh.position.z - p.z);
        if (dist < 1.95 && Math.abs(pp.mesh.position.y - (p.y + 0.65)) < 1.8) {
          p.prompt = { keyBadge: badge, text: 'Подобрать бумажку (+1)', accent: 'white' };
          if (inp.interactJustPressed) {
            this.mpClient.sendPlayerAction({ kind: 'pickup_paper', paperId: pp.id });
          }
          return { rescuingSlot: null, holdingSwitchId: null };
        }
      }
    }

    // 6. Oreo packs
    if (p.oreoPacks < 2) {
      for (const op of this.world.oreoPickups) {
        if (op.collected) continue;
        const dist = Math.hypot(op.mesh.position.x - p.x, op.mesh.position.z - p.z);
        if (dist < 2.05 && Math.abs(op.mesh.position.y - (p.y + 0.65)) < 1.8) {
          p.prompt = { keyBadge: badge, text: 'Взять печенье Oreo', accent: 'cyan' };
          if (inp.interactJustPressed) {
            this.mpClient.sendPlayerAction({ kind: 'pickup_oreo', oreoId: op.id });
          }
          return { rescuingSlot: null, holdingSwitchId: null };
        }
      }
    }

    // 6b. Golden School Key pickups
    if (p.keys < MAX_PLAYER_KEYS) {
      for (const kp of this.world.keyPickups) {
        if (kp.collected) continue;
        const dist = Math.hypot(kp.mesh.position.x - p.x, kp.mesh.position.z - p.z);
        if (dist < 2.05 && Math.abs(kp.mesh.position.y - (p.y + 0.65)) < 1.8) {
          p.prompt = { keyBadge: badge, text: 'Взять ключ от кабинета', accent: 'yellow' };
          if (inp.interactJustPressed) {
            this.mpClient.sendPlayerAction({ kind: 'pickup_key', keyId: kp.id });
          }
          return { rescuingSlot: null, holdingSwitchId: null };
        }
      }
    }

    // 6c. Chalk Smoke Bomb pickups
    if (p.smokeBombs < CHALK_SMOKE_MAX) {
      for (const sp of this.smokePickups) {
        if (sp.collected) continue;
        const dist = Math.hypot(sp.x - p.x, sp.z - p.z);
        if (dist < 2.1 && Math.abs(sp.y - (p.y + 0.65)) < 1.8) {
          p.prompt = { keyBadge: badge, text: 'Взять меловую шашку', accent: 'white' };
          if (inp.interactJustPressed) {
            this.mpClient.sendPlayerAction({ kind: 'pickup_smoke', smokeId: sp.id });
          }
          return { rescuingSlot: null, holdingSwitchId: null };
        }
      }
    }

    // 6d. Active wing Breaker Switch (online)
    if (this.schoolEvent.kind === 'breaker' && this.schoolEvent.wing) {
      const brk = getBreakerForWing(this.schoolEvent.wing);
      if (brk && Math.hypot(brk.x - p.x, brk.z - p.z) < 2.6 && p.y < 1.8) {
        if (inp.interactHeld) {
          p.breakerHoldTimer += dt;
          p.interactAnim = Math.max(p.interactAnim, 0.35);
          if (p.breakerHoldTimer >= BREAKER_HOLD_DURATION) {
            p.breakerHoldTimer = 0;
            this.mpClient.sendPlayerAction({ kind: 'reset_breaker' });
          }
        } else {
          p.breakerHoldTimer = Math.max(0, p.breakerHoldTimer - dt * 1.5);
        }
        p.prompt = {
          keyBadge: badge,
          text: `${brk.label} — удерж. для сброса`,
          accent: 'yellow',
          holdProgress: Math.min(1, p.breakerHoldTimer / BREAKER_HOLD_DURATION),
        };
        return { rescuingSlot: null, holdingSwitchId: null };
      }
    }
    p.breakerHoldTimer = 0;

    // 7. Co-op Exit Gate Side Lever Switches (when 2+ players in room)
    const connectedCount = this.players.filter((pl) => pl.connected).length;
    if (connectedCount >= 2 && !this.gateUnlocked && p.y < 1.6) {
      for (const sw of this.gateSwitches) {
        const dist = Math.hypot(sw.x - p.x, sw.z - p.z);
        if (dist < 2.45) {
          if (this.examsCollected < EXAMS.length) {
            p.prompt = {
              keyBadge: '!',
              text: `${sw.label}: соберите все тесты (${this.examsCollected}/${EXAMS.length})`,
              accent: 'red',
            };
            return { rescuingSlot: null, holdingSwitchId: null };
          }
          if (sw.active) {
            p.prompt = {
              keyBadge: badge,
              text: `${sw.label} включён (${Math.ceil(sw.latchRemaining)}с) — нужен второй`,
              accent: 'cyan',
              holdProgress: sw.latchRemaining / GATE_SWITCH_LATCH_SEC,
            };
            return {
              rescuingSlot: null,
              holdingSwitchId: inp.interactHeld ? sw.id : null,
            };
          }
          p.prompt = {
            keyBadge: badge,
            text: `Удерживайте — ${sw.label} ворот`,
            accent: 'yellow',
            holdProgress: sw.progress,
          };
          return {
            rescuingSlot: null,
            holdingSwitchId: inp.interactHeld ? sw.id : null,
          };
        }
      }
    }

    // 8. Lockers
    if (p.y < 1.6) {
      for (const lock of this.world.schoolLockers) {
        const dx = p.x - lock.doorX;
        const dz = p.z - lock.doorZ;
        const forwardDist = dx * lock.nx + dz * lock.nz;
        const lateralDist = Math.abs(-dx * lock.nz + dz * lock.nx);
        if (forwardDist >= -0.05 && forwardDist <= 0.96 && lateralDist <= 0.56) {
          const alreadyUsed = this.players.some(
            (pl) => pl.connected && pl.hidingId === lock.id && pl.posture === 'hiding_locker',
          );
          if (!alreadyUsed) {
            if (inp.interactJustPressed) {
              this.startEnterLocker(p, lock, true);
            }
            return { rescuingSlot: null, holdingSwitchId: null };
          }
        }
      }
    }

    // 9. Desks
    if (p.y < 1.6) {
      for (const d of DESKS) {
        if (!d.hideable) continue;
        const dist = Math.hypot(d.x - p.x, d.z - p.z);
        if (dist < Math.max(d.w, d.d) * 0.5 + 1.1) {
          const alreadyUsed = this.players.some(
            (pl) => pl.connected && pl.hidingId === d.id && pl.posture === 'hiding_desk',
          );
          if (!alreadyUsed) {
            p.prompt = { keyBadge: badge, text: 'Спрятаться под парту', accent: 'yellow' };
            if (inp.interactJustPressed) {
              p.savedPos = { x: p.x, z: p.z, yaw: p.yaw };
              p.x = d.x;
              p.z = d.z;
              p.posture = 'hiding_desk';
              p.hidingId = d.id;
              p.hideTransitionTimer = BASE_HIDE_TRANSITION / mods.hideSpeedMult;
              p.interactAnim = 1.0;
              p.tabletOpen = false;
              this.audio.playFootstep('crouch', {
                speed: 2.1,
                noiseMult: mods.noiseMult,
                surface: this.getPlayerSurface(p),
              });
              this.mpClient.sendPlayerAction({
                kind: 'hide_enter',
                hideType: 'desk',
                hidingId: d.id,
              });
            }
            return { rescuingSlot: null, holdingSwitchId: null };
          }
        }
      }
    }

    // 10. Bloomie locked doors warning
    if (!p.prompt && p.y < 1.6 && this.doorLocks.size > 0) {
      for (const [door, remaining] of this.doorLocks.entries()) {
        if (remaining <= 0) continue;
        const dist = Math.hypot(door.doorCx - p.x, door.doorCz - p.z);
        if (dist < 1.85) {
          p.prompt = {
            keyBadge: '!',
            text: `Дверь закрыта Miss Bloomie (${Math.ceil(remaining)}с) — ищите обход`,
            accent: 'red',
          };
          return { rescuingSlot: null, holdingSwitchId: null };
        }
      }
    }

    return { rescuingSlot: null, holdingSwitchId: null };
  }

  private syncClaireRoomVisualOnline(dt: number, viewer: PlayerRuntime): void {
    this.world.claireDoorBeaconMat.opacity = 0.56 + Math.sin(this.totalTime * 3.8) * 0.28;

    const enteringDoor = this.players.some(
      (pl) => pl.connected && pl.inClaireRoom === 'none' && pl.claireEnterSeqTimer > 0.34,
    );
    const doorTargetAngle = enteringDoor ? 1.72 : 0;
    const portalTargetOpacity = enteringDoor ? 0.96 : 0.14 + Math.sin(this.totalTime * 2.4) * 0.05;
    if (this.world.claireDoorPivot) {
      this.world.claireDoorPivot.rotation.y = THREE.MathUtils.damp(
        this.world.claireDoorPivot.rotation.y,
        doorTargetAngle,
        doorTargetAngle > 0.1 ? 6.8 : 4.2,
        dt,
      );
    }
    if (this.world.claireDoorPortalMat) {
      this.world.claireDoorPortalMat.opacity = THREE.MathUtils.damp(
        this.world.claireDoorPortalMat.opacity,
        portalTargetOpacity,
        7.5,
        dt,
      );
    }

    const anyInside = this.players.some((pl) => pl.connected && pl.inClaireRoom !== 'none');
    if (!anyInside || viewer.inClaireRoom === 'none') {
      this.world.claireRoot.visible = false;
      this.world.claireEyesLight.intensity = 0;
      return;
    }

    const room = this.world.claireRoom;
    const zone: 'good' | 'bad' = this.claireIsDemon ? 'bad' : 'good';
    const floorY = room ? room.getFloorHeight(this.clairePos.x, this.clairePos.z, zone) : this.clairePos.y;
    const claireDist = Math.hypot(this.clairePos.x - viewer.x, this.clairePos.z - viewer.z);
    if (this.claireSpeed > 0.3 && claireDist < 18) {
      this.claireStepTimer -= dt;
      if (this.claireStepTimer <= 0) {
        if (this.claireIsDemon) {
          this.claireStepTimer = 0.32;
          this.audio.playEnemyFootstep('thavel', claireDist, 'CHASE');
        } else {
          this.claireStepTimer = 0.56;
          this.audio.playFootstep('walk', {
            speed: this.claireSpeed,
            distance: claireDist,
            surface: 'meadow',
          });
        }
      }
    } else {
      this.claireStepTimer = Math.min(this.claireStepTimer, 0.08);
    }
    this.world.claireRoot.visible = true;
    this.world.claireRoot.position.set(this.clairePos.x, floorY, this.clairePos.z);
    this.world.claireRoot.rotation.y = this.claireYaw;

    const claireTurnRate =
      dt > 0.0001
        ? THREE.MathUtils.clamp(normalizeAngle(this.claireYaw - this.clairePrevYaw) / dt, -6, 6)
        : 0;
    this.clairePrevYaw = this.claireYaw;

    const pCtrl = this.world.clairePrincessCtrl;
    const dCtrl = this.world.claireDemonCtrl;
    if (this.claireIsDemon) {
      if (pCtrl) pCtrl.group.visible = false;
      if (dCtrl) {
        dCtrl.group.visible = true;
        dCtrl.setExpression(this.claireAI.eye, this.claireAI.mouth);
        dCtrl.updatePose({
          dt,
          speed: this.claireSpeed,
          mood: this.claireAI.mood,
          totalTime: this.totalTime,
          attackAnim: this.claireAttackAnim,
          turnRate: claireTurnRate,
        });
      }
      this.world.claireEyesLight.color.setHex(0xef4444);
      this.world.claireEyesLight.intensity = 4.6 + Math.sin(this.totalTime * 10) * 1.2;
    } else {
      if (dCtrl) dCtrl.group.visible = false;
      if (pCtrl) {
        pCtrl.group.visible = true;
        pCtrl.setExpression(this.claireAI.eye, this.claireAI.mouth);
        pCtrl.updatePose({
          dt,
          speed: this.claireSpeed,
          mood: this.claireAI.mood,
          totalTime: this.totalTime,
          attackAnim: 0,
          turnRate: claireTurnRate,
        });
      }
      this.world.claireEyesLight.intensity = 0;
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.mpClient.disconnect();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();
    const canvas = this.renderer.domElement;
    if (this.contextLostHandler) {
      canvas.removeEventListener('webglcontextlost', this.contextLostHandler);
      this.contextLostHandler = null;
    }
    if (this.contextRestoredHandler) {
      canvas.removeEventListener('webglcontextrestored', this.contextRestoredHandler);
      this.contextRestoredHandler = null;
    }
    this.input.detach();
    this.audio.dispose();
    this.audioP2.dispose();
    this.clearProjectilesAndRings();
    this.projectileGeo.dispose();
    this.projectileMat.dispose();
    this.oreoProjGeo.dispose();
    this.oreoProjMat.dispose();
    this.smokeProjGeo.dispose();
    this.smokeProjMat.dispose();
    this.smokePuffGeo.dispose();
    this.clearSmokeClouds();
    this.ringGeo.dispose();
    this.forestWorld?.dispose();
    this.world.dispose();
    this.renderer.dispose();
    if (canvas.parentNode === this.container) {
      this.container.removeChild(canvas);
    }
  }

  private buildSchoolEventMeshes(): void {
    // 4 chalk smoke canisters spawned from verified classroom/hallway pool
    const bandGeo = new THREE.CylinderGeometry(0.112, 0.112, 0.06, 12);
    const bandMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.7 });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xfacc15,
      emissiveIntensity: 0.25,
      roughness: 0.5,
    });
    const capGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.05, 10);

    for (let i = 0; i < 4; i++) {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(this.smokeProjGeo, this.smokeProjMat);
      grp.add(body);
      const band = new THREE.Mesh(bandGeo, bandMat);
      grp.add(band);
      const cap = new THREE.Mesh(capGeo, stripeMat);
      cap.position.y = 0.16;
      grp.add(cap);
      grp.visible = false;
      this.world.scene.add(grp);
      this.smokePickups.push({
        id: `smoke_slot_${i}`,
        x: 0,
        z: 0,
        y: 0.9,
        baseY: 0.9,
        roomLabel: '',
        collected: true,
        mesh: grp,
      });
    }

    // 5 hallway breaker switch boxes (one per wing)
    const boxGeo = new THREE.BoxGeometry(0.46, 0.62, 0.24);
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.55, metalness: 0.35 });
    const trimGeo = new THREE.BoxGeometry(0.48, 0.1, 0.26);
    const bulbGeo = new THREE.SphereGeometry(0.075, 10, 10);
    const leverGeo = new THREE.BoxGeometry(0.08, 0.24, 0.06);
    const standGeo = new THREE.BoxGeometry(0.16, 1.15, 0.16);

    for (const def of BREAKER_SWITCHES) {
      const grp = new THREE.Group();
      grp.position.set(def.x, 0, def.z);
      const stand = new THREE.Mesh(standGeo, boxMat);
      stand.position.y = 0.575;
      grp.add(stand);
      const body = new THREE.Mesh(boxGeo, boxMat);
      body.position.y = 1.32;
      grp.add(body);
      const trim = new THREE.Mesh(trimGeo, stripeMat);
      trim.position.y = 1.56;
      grp.add(trim);
      const bulbMat = new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x22c55e,
        emissiveIntensity: 0.55,
        roughness: 0.3,
      });
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(0, 1.44, 0.14);
      grp.add(bulb);
      const leverPivot = new THREE.Group();
      leverPivot.position.set(0.12, 1.24, 0.13);
      const lever = new THREE.Mesh(leverGeo, stripeMat);
      lever.position.y = 0.1;
      leverPivot.add(lever);
      grp.add(leverPivot);
      this.world.scene.add(grp);
      this.breakerVisuals.push({
        wing: def.wing,
        label: def.label,
        x: def.x,
        z: def.z,
        group: grp,
        bulbMat,
        leverPivot,
      });
    }
  }

  private detonateChalkSmoke(x: number, floorY: number, z: number): void {
    const cloud: SmokeCloudState = {
      id: `smc_${++this.smokeCloudCounter}`,
      x,
      y: floorY,
      z,
      radius: CHALK_SMOKE_RADIUS,
      timeLeft: CHALK_SMOKE_DURATION,
      maxTime: CHALK_SMOKE_DURATION,
    };
    this.smokeClouds.push(cloud);
    this.smokeUsed += 1;
    this.audio.playChalkSmokePop();
    this.spawnNoiseRing(x, z, 0xf4f1ea, floorY + 0.06);
  }

  private clearSmokeClouds(): void {
    this.smokeClouds = [];
    for (const vis of this.smokeCloudVisuals.values()) {
      this.world.scene.remove(vis.group);
      vis.mat.dispose();
    }
    this.smokeCloudVisuals.clear();
  }

  private stepLocalSchoolEvents(dt: number): void {
    const res = stepSchoolEventState(this.schoolEvent, dt);
    this.schoolEvent = res.state;
    if (res.started === 'breaker' && res.state.wing) {
      this.audio.playPowerOutage();
      this.showToast(
        `Сбой щитка: ${WING_NAMES[res.state.wing]}! Найдите и сбросьте [E] щиток.`,
        4.2,
      );
    } else if (res.started === 'bell') {
      this.audio.playSchoolBell();
      this.showToast('Звонок на перемену! Учителя слышат намного дальше (18с).', 4.0);
    } else if (res.ended === 'breaker') {
      this.audio.playBreakerReset();
      this.showToast('Аварийное питание восстановлено.', 2.8);
    }

    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      this.smokeClouds[i].timeLeft -= dt;
      if (this.smokeClouds[i].timeLeft <= 0) {
        this.smokeClouds.splice(i, 1);
      }
    }
  }

  private updateSchoolEventVisuals(dt: number): void {
    const inSchool = this.mapId === 'school';
    for (const sp of this.smokePickups) {
      if (sp.collected || !inSchool) {
        sp.mesh.visible = false;
        continue;
      }
      sp.mesh.visible = true;
      sp.mesh.position.y = sp.baseY + Math.sin(this.totalTime * 2.9 + sp.x) * 0.06;
      sp.mesh.rotation.y += dt * 1.1;
    }

    const activeWing = this.schoolEvent.kind === 'breaker' ? this.schoolEvent.wing : null;
    const pulse = 0.5 + 0.5 * Math.sin(this.totalTime * 8.5);
    for (const bv of this.breakerVisuals) {
      bv.group.visible = inSchool;
      if (!inSchool) continue;
      const isTripped = activeWing === bv.wing;
      if (isTripped) {
        bv.bulbMat.color.setHex(0xdc2626);
        bv.bulbMat.emissive.setHex(0xfacc15);
        bv.bulbMat.emissiveIntensity = 0.7 + pulse * 1.25;
        bv.leverPivot.rotation.x = 0.65;
      } else {
        bv.bulbMat.color.setHex(0x22c55e);
        bv.bulbMat.emissive.setHex(0x22c55e);
        bv.bulbMat.emissiveIntensity = 0.35;
        bv.leverPivot.rotation.x = -0.35;
      }
    }

    const seenIds = new Set<string>();
    const puffOffsets: Array<[number, number, number, number]> = [
      [0, 1.0, 0, 0.56],
      [-0.36, 0.85, 0.28, 0.44],
      [0.38, 0.9, -0.25, 0.46],
      [0.24, 1.35, 0.22, 0.38],
      [-0.25, 1.3, -0.28, 0.4],
      [0.05, 0.65, 0.42, 0.36],
      [-0.1, 0.7, -0.4, 0.36],
    ];
    for (const c of this.smokeClouds) {
      seenIds.add(c.id);
      let vis = this.smokeCloudVisuals.get(c.id);
      if (!vis) {
        const group = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({
          color: 0xebe8df,
          roughness: 0.98,
          metalness: 0.0,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        });
        const puffs: THREE.Mesh[] = [];
        for (let k = 0; k < puffOffsets.length; k++) {
          const m = new THREE.Mesh(this.smokePuffGeo, mat);
          const off = puffOffsets[k]!;
          m.position.set(off[0], off[1], off[2]);
          m.scale.setScalar(off[3]);
          group.add(m);
          puffs.push(m);
        }
        this.world.scene.add(group);
        vis = { group, puffs, mat };
        this.smokeCloudVisuals.set(c.id, vis);
      }
      vis.group.visible = inSchool;
      vis.group.position.set(c.x, c.y, c.z);
      const effR = getEffectiveSmokeRadius(c);
      const scaleNorm = Math.max(0.05, effR);
      vis.group.scale.set(scaleNorm, Math.min(2.3, 0.55 + scaleNorm * 0.42), scaleNorm);
      vis.group.rotation.y += dt * 0.14;
      const fade = c.timeLeft < 1.2 ? Math.max(0, c.timeLeft / 1.2) : 1.0;
      vis.mat.opacity = 0.84 * fade;
    }
    for (const [id, vis] of this.smokeCloudVisuals.entries()) {
      if (!seenIds.has(id)) {
        this.world.scene.remove(vis.group);
        vis.mat.dispose();
        this.smokeCloudVisuals.delete(id);
      }
    }
  }
}

export const GATE_COORDS = EXIT_GATE_CENTER;

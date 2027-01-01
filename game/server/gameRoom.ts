import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { WebSocket } from 'ws';
import { getCharacterModifiers } from '../src/game/characters.ts';
import { ClairePersonalityAI } from '../src/game/claireAI.ts';
import {
  computeAngeredTeacherStats,
  getFailAngerMessage,
  getNeutralTeacherLabel,
  getPassReactionMessage,
  getTeacherForSubject,
} from '../src/game/teacherAnger.ts';
import {
  CLAIRE_BAD_DOOR_FALLBACK,
  CLAIRE_BAD_HOME_FALLBACK,
  CLAIRE_BAD_SPAWN_FALLBACK,
  CLAIRE_GOOD_DOOR_FALLBACK,
  CLAIRE_GOOD_HOME_FALLBACK,
  CLAIRE_GOOD_SPAWN_FALLBACK,
  clampToClaireRoomBounds,
  SCHOOL_CLAIRE_DOOR_POS,
  SCHOOL_CLAIRE_EXIT_RETURN_POS,
} from '../src/game/claireRoomZones.ts';
import {
  CCTV_CAMERAS,
  EXAM_SUBJECT_META,
  EXIT_GATE_CENTER,
  EXIT_GATE_SWITCHES,
  EXAMS,
  PATROL_BLOOMIE,
  PATROL_CIRCLE,
  PATROL_GRACE,
  PATROL_THAVEL,
  PLAYER_SPAWNS,
  ROOM_LABELS,
  WAYPOINTS,
  WING_NAMES,
  ENEMY_SPAWNS,
  getWingAt,
  pickRandomBatterySpawns,
  pickRandomExamSpawns,
  pickRandomOreoSpawns,
  pickRandomPaperSpawns,
} from '../src/game/mapData.ts';
import { buildNavGrid, type SchoolNavGrid } from '../src/game/navGrid.ts';
import {
  EXAM_QUIZ_FAIL_FLASH_DURATION,
  EXAM_QUIZ_RETRY_COOLDOWN,
  type GeneratedMiniGameSolution,
  generateExamMiniGame,
  validateMiniGameSubmission,
} from '../src/game/quizData.ts';
import { getLibraryStairWaypoint, isElevatedSpotWalkable, sampleSchoolElevation } from '../src/game/stairs.ts';
import {
  DETENTION_CARRY_MAX_SECONDS,
  DETENTION_CARRY_SPEED,
  DETENTION_ROOM_LIST,
  DETENTION_ROOMS,
  type DetentionTeacherId,
  isDetentionTeacherId,
  isPointInBarrierRect,
  MAX_DETENTION_ESCAPES,
  MAX_PLAYER_KEYS,
  pickRandomKeySpawns,
} from '../src/game/detentionRooms.ts';
import { isEmoteId, type EmoteId } from '../src/game/emotes.ts';
import {
  BELL_HEARING_MULT,
  CHALK_SMOKE_DURATION,
  CHALK_SMOKE_MAX,
  CHALK_SMOKE_RADIUS,
  createInitialSchoolEventState,
  getBreakerForWing,
  isLineBlockedBySmoke,
  pickRandomSmokeSpawns,
  resetBreakerEvent,
  type SchoolEventState,
  type SmokeCloudState,
  stepSchoolEventState,
} from '../src/game/schoolEvents.ts';
import {
  MAX_PLAYERS,
  type CctvPing,
  type CharacterId,
  type ClientToServerMessage,
  type DetentionRoomHudState,
  type EnemyId,
  type EnemyState,
  type ExamMiniGameKind,
  type ExamMiniGamePayload,
  type ExamQuizState,
  type ExamSubject,
  type GateSwitchHudState,
  type LockerAnimPhase,
  type NetClaireState,
  type NetEnemyState,
  type NetLoafState,
  type NetPlayerState,
  type NetProjectileState,
  type OnlineGameEvent,
  type OnlineGameStatePayload,
  type OnlineLobbyState,
  type PausedByQuizInfo,
  type PlayerPosture,
  type PlayerSlot,
  type QuizPageCondition,
  type RoomSummary,
  type ServerToClientMessage,
} from '../src/game/types.ts';

const PLAYER_RADIUS = 0.27;
const ENEMY_RADIUS = 0.30;
const LOAF_RADIUS = 0.24;
const HEART_REGEN_SECONDS = 30.0;
const HEART_REGEN_CROUCH_MULT = 2.5;
const HIT_INVULN_SECONDS = 1.8;
const KILLER_HIT_RECOVERY_SECONDS = 2.0;
const DOWNED_SECONDS = 20.0;
const RESCUE_HOLD_SECONDS = 2.0;
const GATE_SWITCH_HOLD_SEC = 1.6;
const GATE_SWITCH_LATCH_SEC = 12.0;
const EXAM_COUNT = 5;
const CLAIRE_MAX_STAY_SECONDS = 32;
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

let sharedNavGrid: SchoolNavGrid | null = null;

function getSharedNavGrid(): SchoolNavGrid | null {
  if (sharedNavGrid) return sharedNavGrid;
  try {
    const binPath = path.resolve(process.cwd(), 'public/models/fpe_school_nav.bin');
    if (fs.existsSync(binPath)) {
      const buf = fs.readFileSync(binPath);
      sharedNavGrid = buildNavGrid(buf);
    }
  } catch (err) {
    console.warn('Could not load fpe_school_nav.bin for server AI:', err);
  }
  return sharedNavGrid;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function sanitizePlayerName(raw: unknown, fallbackSlot: number): string {
  if (typeof raw !== 'string') return `Ученик ${fallbackSlot + 1}`;
  const cleaned = raw.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 18);
  return cleaned.length > 0 ? cleaned : `Ученик ${fallbackSlot + 1}`;
}

function sanitizeCharacterId(raw: unknown): CharacterId {
  return raw === 'bubble' || raw === 'zip' ? raw : 'abbie';
}

function isValidRoomCode(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[A-Z0-9]{4,8}$/.test(raw.toUpperCase());
}

function isFiniteCoord(v: unknown, min = -600, max = 600): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
}

interface ServerPlayer {
  slot: PlayerSlot;
  token: string;
  ws: WebSocket | null;
  name: string;
  characterId: CharacterId;
  ready: boolean;
  connected: boolean;
  lastSeenAt: number;

  // Match runtime
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  vx: number;
  vz: number;
  moveSpeed: number;
  sprinting: boolean;
  flashlightOn: boolean;
  battery: number;
  stamina: number;
  staminaExhausted: boolean;
  staminaRegenDelay: number;
  paperBalls: number;
  oreoPacks: number;
  smokeBombs: number;
  posture: PlayerPosture;
  hidingId: string | null;
  lockerPhase: LockerAnimPhase;
  lockerDoorOpen: boolean;
  hearts: number;
  maxHearts: number;
  heartRegenTimer: number;
  regenBoostTimer: number;
  invulnTimer: number;
  hitFlash: number;
  downedTimer: number;
  rescueProgress: number;
  detentionCount: number;
  detentionRoomId: DetentionTeacherId | null;
  carriedByEnemyId: DetentionTeacherId | null;
  keys: number;
  activeRescueQuizRoomId: DetentionTeacherId | null;
  activeRescueQuizCorrectIndex: number;
  activeRescueQuiz: ServerActiveQuiz | null;
  hurtByChase: boolean;
  threatLevel: number;
  interactAnim: number;
  activeEmote: EmoteId | null;
  emoteTime: number;

  inClaireRoom: 'none' | 'good' | 'bad';
  claireStayTimer: number;
  claireEnterSeqTimer: number;
  claireDoorCooldown: number;
  claireSavedSchoolPos: { x: number; z: number; yaw: number };
  claireFlashlightPrev: boolean;
  claireTransitionTarget: 'none' | 'good' | 'bad';
  claireTransitionDoneAt: number;

  rescuingSlot: PlayerSlot | null;
  holdingSwitchId: 'left' | 'right' | null;
}

interface ServerEnemy {
  id: EnemyId;
  name: string;
  initial: string;
  active: boolean;
  neutral: boolean;
  personality: 'perfectionist' | 'acoustic_stalker' | 'apex_predator' | 'principal';
  state: EnemyState;
  behaviorLabel: string;
  angerLevel: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  patrolSpeed: number;
  investigateSpeed: number;
  chaseSpeed: number;
  actualMoveSpeed: number;
  hearingMult: number;
  baseVisionRange: number;
  flashlightVisionMult: number;
  patrolOrder: number[];
  patrolIndex: number;
  targetPos: { x: number; z: number };
  targetY: number;
  path: Array<{ x: number; z: number }>;
  repathTimer: number;
  stateTimer: number;
  pauseTimer: number;
  attackCooldown: number;
  attackAnim: number;
  attackLungeCooldown: number;
  rage: number;
  sawPlayerSlot: PlayerSlot | null;
  lastCheckX: number;
  lastCheckZ: number;
  stuckTimer: number;
  stuckCount: number;
  lastKnownDirX: number;
  lastKnownDirZ: number;
  searchScanPhase: number;
  distractTimer: number;
  decoyCooldown: number;
  graceMood: string;
  graceReactTimer: number;
  graceWarnCooldown: number;
  carryingSlot: PlayerSlot | null;
  carryTimer: number;
}

interface ServerLoaf {
  id: 'circle_loaf' | 'thavel_loaf' | 'bloomie_loaf';
  x: number;
  z: number;
  yaw: number;
  patrolOrder: number[];
  patrolIndex: number;
  path: Array<{ x: number; z: number }>;
  repathTimer: number;
  pauseTimer: number;
  hopCycle: number;
  hopPhase: number;
  hopHeightAmp: number;
  hopHeight: number;
  squashY: number;
  hopFreq: number;
  baseSpeed: number;
  excitedTimer: number;
  greetCooldown: number;
  stuckTimer: number;
  lastCheckX: number;
  lastCheckZ: number;
  stuckCount: number;
}

interface ServerActiveQuiz {
  examId: string;
  roomLabel: string;
  subject: ExamSubject;
  quizKind: 'exam' | 'detention_rescue';
  rescueRoomId?: DetentionTeacherId;
  miniGameKind: ExamMiniGameKind;
  pageCondition: QuizPageCondition;
  blotCorner: 'none' | 'top_right' | 'bottom_left';
  tiltDeg: number;
  payload: ExamMiniGamePayload;
  solution: GeneratedMiniGameSolution;
  question: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
  selectedIndex: number;
  timeLeft: number;
  maxTime: number;
  failedReason?: 'wrong' | 'timeout' | null;
  failedFlash?: number;
}

interface ServerExam {
  id: string;
  x: number;
  z: number;
  roomLabel: string;
  deskY: number;
  subject: ExamSubject;
  collected: boolean;
  cooldown: number;
  busyBySlot: PlayerSlot | null;
  quiz: ServerActiveQuiz | null;
}

interface ServerProjectile {
  id: string;
  kind: 'paper' | 'oreo' | 'smoke';
  ownerSlot: PlayerSlot;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  bounces: number;
  ttl: number;
}

interface ClientSession {
  roomCode: string;
  slot: PlayerSlot;
  token: string;
  msgWindowStart: number;
  msgCount: number;
}

export class GameRoom {
  public readonly code: string;
  public isPublic: boolean;
  public phase: 'lobby' | 'playing' | 'jumpscare' | 'victory' | 'gameover' = 'lobby';
  public hostSlot: PlayerSlot = 0;
  public players: Array<ServerPlayer | null> = [null, null, null, null];

  private enemies: ServerEnemy[] = [];
  private loafs: ServerLoaf[] = [];
  private exams: ServerExam[] = [];
  private batteries: Array<{ id: string; x: number; z: number; y: number; collected: boolean }> = [];
  private paperPickups: Array<{ id: string; x: number; z: number; y: number; collected: boolean }> = [];
  private oreoPickups: Array<{ id: string; x: number; z: number; y: number; roomLabel: string; collected: boolean }> = [];
  private smokePickups: Array<{ id: string; x: number; z: number; y: number; roomLabel: string; collected: boolean }> = [];
  private smokeClouds: SmokeCloudState[] = [];
  private smokeCloudCounter = 0;
  private schoolEvent: SchoolEventState = createInitialSchoolEventState();
  private smokeUsed = 0;
  private breakersReset = 0;
  private keyPickups: Array<{ id: string; x: number; z: number; y: number; roomLabel: string; collected: boolean }> = [];
  private detentionLocked: Record<DetentionTeacherId, boolean> = {
    circle: false,
    bloomie: false,
    thavel: false,
  };
  private gateSwitches: GateSwitchHudState[] = [];
  private cctvPings: CctvPing[] = [];
  private projectiles: ServerProjectile[] = [];

  private elapsedSeconds = 0;
  private totalTime = 0;
  private examsCollected = 0;
  private testsTakenInRun = 0;
  private lastQuizKindBySubject: Partial<Record<ExamSubject, ExamMiniGameKind>> = {};
  private batteriesCollected = 0;
  private rescuesCount = 0;
  private timesSpotted = 0;
  private gateUnlocked = false;
  private bloomieBlackoutWing: string | null = null;
  private bloomieBlackoutTimer = 0;
  private jumpscareTimer = 0;
  private jumpscareKillerId: EnemyId = 'circle';
  private jumpscareKillerName = 'Miss Circle';
  private jumpscareTargetSlot: PlayerSlot = 0;

  private claireAI = new ClairePersonalityAI();
  private claireIsDemon = false;
  private claireTransformingTimer = 0;
  private claireWarpTriggered = false;
  private claireTargetSlot: PlayerSlot | null = null;
  private clairePos: { x: number; y: number; z: number } = {
    x: CLAIRE_GOOD_HOME_FALLBACK.x,
    y: CLAIRE_GOOD_HOME_FALLBACK.y,
    z: CLAIRE_GOOD_HOME_FALLBACK.z,
  };
  private claireYaw = 0;
  private claireSpeed = 0;
  private claireAttackAnim = 0;
  private claireAttackCooldown = 0;
  private clairePauseTimer = 0;

  public lastActivityAt = Date.now();
  private projCounter = 0;

  constructor(code: string, isPublic: boolean) {
    this.code = code;
    this.isPublic = isPublic;
  }

  public getConnectedCount(): number {
    return this.players.filter((p) => p && p.connected).length;
  }

  public getOccupiedCount(): number {
    return this.players.filter((p) => p !== null).length;
  }

  public getHostName(): string {
    return this.players[this.hostSlot]?.name ?? this.players.find((p) => p !== null)?.name ?? 'Игрок';
  }

  public toSummary(): RoomSummary {
    return {
      code: this.code,
      hostName: this.getHostName(),
      playerCount: this.getConnectedCount(),
      maxPlayers: MAX_PLAYERS,
      phase: this.phase === 'lobby' ? 'lobby' : 'playing',
      isPublic: this.isPublic,
    };
  }

  public toLobbyState(mySlot: PlayerSlot): OnlineLobbyState {
    return {
      code: this.code,
      isPublic: this.isPublic,
      phase: this.phase,
      hostSlot: this.hostSlot,
      mySlot,
      players: this.players
        .filter((p): p is ServerPlayer => p !== null)
        .map((p) => ({
          slot: p.slot,
          name: p.name,
          characterId: p.characterId,
          ready: p.ready,
          connected: p.connected,
          isHost: p.slot === this.hostSlot,
        })),
    };
  }

  public sendTo(ws: WebSocket | null, msg: ServerToClientMessage): void {
    if (!ws || ws.readyState !== 1) return;
    ws.send(JSON.stringify(msg));
  }

  public broadcastLobby(): void {
    for (const p of this.players) {
      if (p && p.connected && p.ws) {
        this.sendTo(p.ws, { type: 'lobby_state', lobby: this.toLobbyState(p.slot) });
      }
    }
  }

  public broadcastEvent(event: OnlineGameEvent): void {
    const payload = JSON.stringify({ type: 'game_event', event } satisfies ServerToClientMessage);
    for (const p of this.players) {
      if (p && p.connected && p.ws && p.ws.readyState === 1) {
        p.ws.send(payload);
      }
    }
  }

  private toClientQuiz(q: ServerActiveQuiz): ExamQuizState {
    return {
      examId: q.examId,
      roomLabel: q.roomLabel,
      subject: q.subject,
      miniGameKind: q.miniGameKind,
      pageCondition: q.pageCondition,
      blotCorner: q.blotCorner,
      tiltDeg: q.tiltDeg,
      payload: q.payload,
      question: q.question,
      options: q.options,
      selectedIndex: q.selectedIndex,
      timeLeft: q.timeLeft,
      maxTime: q.maxTime,
      cursorMoved: false,
      failedReason: q.failedReason ?? null,
      failedFlash: q.failedFlash ?? 0,
      quizKind: q.quizKind,
      rescueRoomId: q.rescueRoomId,
    };
  }

  private getActivePausedQuiz(): PausedByQuizInfo | null {
    for (const ex of this.exams) {
      if (ex.quiz && ex.busyBySlot !== null) {
        const pl = this.players[ex.busyBySlot];
        return {
          slot: ex.busyBySlot,
          name: pl?.name ?? `Игрок ${ex.busyBySlot + 1}`,
          subject: ex.subject,
          roomLabel: ex.roomLabel,
        };
      }
    }
    for (const pl of this.players) {
      if (pl && pl.activeRescueQuiz) {
        return {
          slot: pl.slot,
          name: pl.name,
          subject: pl.activeRescueQuiz.subject,
          roomLabel: pl.activeRescueQuiz.roomLabel,
        };
      }
    }
    return null;
  }

  public broadcastState(type: 'game_started' | 'game_state' = 'game_state'): void {
    const baseState = this.buildGameStatePayload();
    for (const p of this.players) {
      if (p && p.connected && p.ws && p.ws.readyState === 1) {
        const myExam = this.exams.find((ex) => ex.busyBySlot === p.slot && ex.quiz);
        const myQuiz = myExam?.quiz ?? p.activeRescueQuiz ?? null;
        const personalized: OnlineGameStatePayload = {
          ...baseState,
          activeQuiz: myQuiz
            ? {
                slot: p.slot,
                quiz: this.toClientQuiz(myQuiz),
              }
            : null,
        };
        p.ws.send(JSON.stringify({ type, state: personalized } satisfies ServerToClientMessage));
      }
    }
  }

  public addPlayer(ws: WebSocket, name: string, charId: CharacterId): ServerPlayer | null {
    const freeIdx = this.players.findIndex((p) => p === null);
    if (freeIdx === -1) return null;
    const slot = freeIdx as PlayerSlot;
    const sp = PLAYER_SPAWNS[slot];
    const mods = getCharacterModifiers(charId);
    const player: ServerPlayer = {
      slot,
      token: crypto.randomBytes(16).toString('hex'),
      ws,
      name: sanitizePlayerName(name, slot),
      characterId: sanitizeCharacterId(charId),
      ready: slot === this.hostSlot,
      connected: true,
      lastSeenAt: Date.now(),
      x: sp.x,
      y: 0,
      z: sp.z,
      yaw: sp.yaw,
      pitch: 0,
      vx: 0,
      vz: 0,
      moveSpeed: 0,
      sprinting: false,
      flashlightOn: true,
      battery: 100,
      stamina: 100,
      staminaExhausted: false,
      staminaRegenDelay: 0,
      paperBalls: mods.paperBallsStart,
      oreoPacks: 0,
      smokeBombs: 0,
      posture: 'normal',
      hidingId: null,
      lockerPhase: 'none',
      lockerDoorOpen: false,
      hearts: 3,
      maxHearts: 3,
      heartRegenTimer: 0,
      regenBoostTimer: 0,
      invulnTimer: 0,
      hitFlash: 0,
      downedTimer: 0,
      rescueProgress: 0,
      detentionCount: 0,
      detentionRoomId: null,
      carriedByEnemyId: null,
      keys: 0,
      activeRescueQuizRoomId: null,
      activeRescueQuizCorrectIndex: 0,
      activeRescueQuiz: null,
      hurtByChase: false,
      threatLevel: 0,
      interactAnim: 0,
      activeEmote: null,
      emoteTime: 0,
      inClaireRoom: 'none',
      claireStayTimer: 0,
      claireEnterSeqTimer: 0,
      claireDoorCooldown: 0,
      claireSavedSchoolPos: { ...SCHOOL_CLAIRE_EXIT_RETURN_POS },
      claireFlashlightPrev: true,
      claireTransitionTarget: 'none',
      claireTransitionDoneAt: 0,
      rescuingSlot: null,
      holdingSwitchId: null,
    };
    this.players[slot] = player;
    if (this.getConnectedCount() === 1) {
      this.hostSlot = slot;
      player.ready = true;
    }
    this.lastActivityAt = Date.now();
    return player;
  }

  public removePlayer(slot: PlayerSlot, permanent: boolean): void {
    const p = this.players[slot];
    if (!p) return;
    p.ws = null;
    p.connected = false;
    p.rescuingSlot = null;
    p.holdingSwitchId = null;

    if (permanent || this.phase === 'lobby') {
      this.players[slot] = null;
    }

    // Clear quiz busy flag if disconnected mid-quiz
    for (const ex of this.exams) {
      if (ex.busyBySlot === slot) {
        ex.busyBySlot = null;
        ex.quiz = null;
      }
    }

    // Migrate host if needed
    if (this.hostSlot === slot || !this.players[this.hostSlot]?.connected) {
      const nextHost = this.players.find((pl) => pl && pl.connected);
      if (nextHost) {
        this.hostSlot = nextHost.slot;
        nextHost.ready = true;
        if (this.phase !== 'lobby') {
          this.broadcastEvent({ type: 'toast', message: `${nextHost.name} теперь хост комнаты`, duration: 2.5 });
        }
      }
    }

    this.lastActivityAt = Date.now();
    this.broadcastLobby();
  }

  public startGame(): void {
    const nav = getSharedNavGrid();
    const isClear = nav ? (x: number, z: number) => nav.isClear(x, z, 0.35) : undefined;

    const chosenExams = pickRandomExamSpawns(EXAM_COUNT, isClear);
    this.exams = chosenExams.map((pt) => ({
      id: pt.id,
      x: pt.x,
      z: pt.z,
      roomLabel: pt.roomLabel,
      deskY: pt.deskY,
      subject: pt.subject,
      collected: false,
      cooldown: 0,
      busyBySlot: null,
      quiz: null,
    }));

    const avoidPts = chosenExams.map((e) => ({ x: e.x, z: e.z }));
    const chosenBats = pickRandomBatterySpawns(6, isClear, avoidPts);
    this.batteries = chosenBats.map((b) => ({ id: b.id, x: b.x, z: b.z, y: b.y, collected: false }));

    const avoidMore = [...avoidPts, ...chosenBats];
    const chosenPapers = pickRandomPaperSpawns(8, isClear, avoidMore);
    this.paperPickups = chosenPapers.map((pp) => ({ id: pp.id, x: pp.x, z: pp.z, y: pp.y, collected: false }));

    const chosenOreos = pickRandomOreoSpawns(isClear);
    this.oreoPickups = chosenOreos.map((op) => ({
      id: op.id,
      x: op.x,
      z: op.z,
      y: op.y,
      roomLabel: op.roomLabel,
      collected: false,
    }));

    const chosenSmokes = pickRandomSmokeSpawns(4, isClear);
    this.smokePickups = chosenSmokes.map((sp, i) => ({
      id: `smoke_slot_${i}`,
      x: sp.x,
      z: sp.z,
      y: sp.y,
      roomLabel: sp.roomLabel,
      collected: false,
    }));
    this.smokeClouds = [];
    this.schoolEvent = createInitialSchoolEventState();
    this.smokeUsed = 0;
    this.breakersReset = 0;

    const chosenKeys = pickRandomKeySpawns(2, isClear);
    this.keyPickups = chosenKeys.map((kp) => ({
      id: kp.id,
      x: kp.x,
      z: kp.z,
      y: kp.y,
      roomLabel: kp.roomLabel,
      collected: false,
    }));
    this.detentionLocked = { circle: false, bloomie: false, thavel: false };

    this.gateSwitches = EXIT_GATE_SWITCHES.map((sw) => ({
      id: sw.id,
      label: sw.label,
      x: sw.x,
      z: sw.z,
      active: false,
      progress: 0,
      latchRemaining: 0,
    }));

    this.cctvPings = [];
    this.projectiles = [];
    this.elapsedSeconds = 0;
    this.totalTime = 0;
    this.examsCollected = 0;
    this.testsTakenInRun = 0;
    this.lastQuizKindBySubject = {};
    this.batteriesCollected = 0;
    this.rescuesCount = 0;
    this.timesSpotted = 0;
    this.gateUnlocked = false;
    this.bloomieBlackoutWing = null;
    this.bloomieBlackoutTimer = 0;
    this.jumpscareTimer = 0;

    this.claireAI.reset(false);
    this.claireIsDemon = false;
    this.claireTransformingTimer = 0;
    this.claireWarpTriggered = false;
    this.claireTargetSlot = null;
    this.clairePos = { ...CLAIRE_GOOD_HOME_FALLBACK };
    this.claireYaw = 0;
    this.claireSpeed = 0;
    this.claireAttackAnim = 0;
    this.claireAttackCooldown = 0;
    this.clairePauseTimer = 0;

    for (let i = 0; i < MAX_PLAYERS; i++) {
      const p = this.players[i];
      if (!p) continue;
      const sp = PLAYER_SPAWNS[i];
      const mods = getCharacterModifiers(p.characterId);
      p.x = sp.x;
      p.y = 0;
      p.z = sp.z;
      p.yaw = sp.yaw;
      p.pitch = 0;
      p.vx = 0;
      p.vz = 0;
      p.moveSpeed = 0;
      p.sprinting = false;
      p.flashlightOn = true;
      p.battery = 100;
      p.stamina = 100;
      p.staminaExhausted = false;
      p.staminaRegenDelay = 0;
      p.paperBalls = mods.paperBallsStart;
      p.oreoPacks = 0;
      p.smokeBombs = 0;
      p.posture = 'normal';
      p.hidingId = null;
      p.lockerPhase = 'none';
      p.lockerDoorOpen = false;
      p.hearts = 3;
      p.maxHearts = 3;
      p.heartRegenTimer = 0;
      p.regenBoostTimer = 0;
      p.invulnTimer = 0;
      p.hitFlash = 0;
      p.downedTimer = 0;
      p.rescueProgress = 0;
      p.detentionCount = 0;
      p.detentionRoomId = null;
      p.carriedByEnemyId = null;
      p.keys = 0;
      p.activeRescueQuizRoomId = null;
      p.activeRescueQuizCorrectIndex = 0;
      p.activeRescueQuiz = null;
      p.hurtByChase = false;
      p.threatLevel = 0;
      p.interactAnim = 0;
      p.activeEmote = null;
      p.emoteTime = 0;
      p.inClaireRoom = 'none';
      p.claireStayTimer = 0;
      p.claireEnterSeqTimer = 0;
      p.claireDoorCooldown = 0;
      p.claireTransitionTarget = 'none';
      p.claireTransitionDoneAt = 0;
      p.rescuingSlot = null;
      p.holdingSwitchId = null;
    }

    this.enemies = [
      {
        id: 'circle',
        name: 'Miss Circle',
        initial: 'C',
        active: true,
        neutral: true,
        personality: 'perfectionist',
        state: 'PATROL',
        behaviorLabel: getNeutralTeacherLabel('circle'),
        angerLevel: 0,
        x: ENEMY_SPAWNS.circle.x,
        y: 0,
        z: ENEMY_SPAWNS.circle.z,
        yaw: 0,
        patrolSpeed: 2.8,
        investigateSpeed: 3.45,
        chaseSpeed: 4.5,
        actualMoveSpeed: 0,
        hearingMult: 1.0,
        baseVisionRange: 10.6,
        flashlightVisionMult: 1.32,
        patrolOrder: [...PATROL_CIRCLE],
        patrolIndex: 0,
        targetPos: { x: WAYPOINTS[PATROL_CIRCLE[0]].x, z: WAYPOINTS[PATROL_CIRCLE[0]].z },
        targetY: 0,
        path: [],
        repathTimer: 0,
        stateTimer: 0,
        pauseTimer: 0,
        attackCooldown: 0,
        attackAnim: 0,
        attackLungeCooldown: 0,
        rage: 0,
        sawPlayerSlot: null,
        lastCheckX: ENEMY_SPAWNS.circle.x,
        lastCheckZ: ENEMY_SPAWNS.circle.z,
        stuckTimer: 0,
        stuckCount: 0,
        lastKnownDirX: 0,
        lastKnownDirZ: 1,
        searchScanPhase: 0,
        distractTimer: 0,
        decoyCooldown: 99,
        graceMood: 'calm',
        graceReactTimer: 0,
        graceWarnCooldown: 0,
        carryingSlot: null,
        carryTimer: 0,
      },
      {
        id: 'bloomie',
        name: 'Miss Bloomie',
        initial: 'B',
        active: true,
        neutral: true,
        personality: 'acoustic_stalker',
        state: 'PATROL',
        behaviorLabel: getNeutralTeacherLabel('bloomie'),
        angerLevel: 0,
        x: ENEMY_SPAWNS.bloomie.x,
        y: 0,
        z: ENEMY_SPAWNS.bloomie.z,
        yaw: Math.PI,
        patrolSpeed: 2.75,
        investigateSpeed: 3.55,
        chaseSpeed: 4.35,
        actualMoveSpeed: 0,
        hearingMult: 1.65,
        baseVisionRange: 9.2,
        flashlightVisionMult: 1.24,
        patrolOrder: [...PATROL_BLOOMIE],
        patrolIndex: 0,
        targetPos: { x: WAYPOINTS[PATROL_BLOOMIE[0]].x, z: WAYPOINTS[PATROL_BLOOMIE[0]].z },
        targetY: 0,
        path: [],
        repathTimer: 0.4,
        stateTimer: 0,
        pauseTimer: 0,
        attackCooldown: 0,
        attackAnim: 0,
        attackLungeCooldown: 0,
        rage: 0,
        sawPlayerSlot: null,
        lastCheckX: ENEMY_SPAWNS.bloomie.x,
        lastCheckZ: ENEMY_SPAWNS.bloomie.z,
        stuckTimer: 0,
        stuckCount: 0,
        lastKnownDirX: 0,
        lastKnownDirZ: 1,
        searchScanPhase: 0,
        distractTimer: 0,
        decoyCooldown: 99,
        graceMood: 'calm',
        graceReactTimer: 0,
        graceWarnCooldown: 0,
        carryingSlot: null,
        carryTimer: 0,
      },
      {
        id: 'thavel',
        name: 'Miss Thavel',
        initial: 'T',
        active: true,
        neutral: true,
        personality: 'apex_predator',
        state: 'PATROL',
        behaviorLabel: getNeutralTeacherLabel('thavel'),
        angerLevel: 0,
        x: ENEMY_SPAWNS.thavel.x,
        y: 0,
        z: ENEMY_SPAWNS.thavel.z,
        yaw: 0,
        patrolSpeed: 2.7,
        investigateSpeed: 3.5,
        chaseSpeed: 4.65,
        actualMoveSpeed: 0,
        hearingMult: 1.15,
        baseVisionRange: 12.4,
        flashlightVisionMult: 1.4,
        patrolOrder: [...PATROL_THAVEL],
        patrolIndex: 0,
        targetPos: { x: WAYPOINTS[PATROL_THAVEL[0]].x, z: WAYPOINTS[PATROL_THAVEL[0]].z },
        targetY: 0,
        path: [],
        repathTimer: 0.7,
        stateTimer: 0,
        pauseTimer: 0,
        attackCooldown: 0,
        attackAnim: 0,
        attackLungeCooldown: 0,
        rage: 0,
        sawPlayerSlot: null,
        lastCheckX: ENEMY_SPAWNS.thavel.x,
        lastCheckZ: ENEMY_SPAWNS.thavel.z,
        stuckTimer: 0,
        stuckCount: 0,
        lastKnownDirX: 0,
        lastKnownDirZ: 1,
        searchScanPhase: 0,
        distractTimer: 0,
        decoyCooldown: 7.5,
        graceMood: 'calm',
        graceReactTimer: 0,
        graceWarnCooldown: 0,
        carryingSlot: null,
        carryTimer: 0,
      },
      {
        id: 'grace',
        name: 'Miss Grace',
        initial: 'G',
        active: true,
        neutral: true,
        personality: 'principal',
        state: 'PATROL',
        behaviorLabel: 'Обход школы',
        angerLevel: 0,
        x: ENEMY_SPAWNS.grace.x,
        y: 0,
        z: ENEMY_SPAWNS.grace.z,
        yaw: Math.PI / 2,
        patrolSpeed: 1.45,
        investigateSpeed: 1.65,
        chaseSpeed: 1.65,
        actualMoveSpeed: 0,
        hearingMult: 0.35,
        baseVisionRange: 7.5,
        flashlightVisionMult: 1.0,
        patrolOrder: [...PATROL_GRACE],
        patrolIndex: 0,
        targetPos: { x: WAYPOINTS[PATROL_GRACE[0]].x, z: WAYPOINTS[PATROL_GRACE[0]].z },
        targetY: 0,
        path: [],
        repathTimer: 0.5,
        stateTimer: 0,
        pauseTimer: 0,
        attackCooldown: 999,
        attackAnim: 0,
        attackLungeCooldown: 999,
        rage: 0,
        sawPlayerSlot: null,
        lastCheckX: ENEMY_SPAWNS.grace.x,
        lastCheckZ: ENEMY_SPAWNS.grace.z,
        stuckTimer: 0,
        stuckCount: 0,
        lastKnownDirX: 0,
        lastKnownDirZ: 1,
        searchScanPhase: 0,
        distractTimer: 0,
        decoyCooldown: 99,
        graceMood: 'calm',
        graceReactTimer: 0,
        graceWarnCooldown: 0,
        carryingSlot: null,
        carryTimer: 0,
      },
    ];

    this.loafs = [
      {
        id: 'circle_loaf',
        x: 6.5,
        z: -1.0,
        yaw: -Math.PI / 2,
        patrolOrder: [2, 0, 1, 3, 5, 4],
        patrolIndex: 0,
        path: [],
        repathTimer: 0.1,
        pauseTimer: 0.6,
        hopCycle: 0,
        hopPhase: 0,
        hopHeightAmp: 0.22,
        hopHeight: 0,
        squashY: 1,
        hopFreq: 2.35,
        baseSpeed: 1.95,
        excitedTimer: 0,
        greetCooldown: 0,
        stuckTimer: 0,
        lastCheckX: 6.5,
        lastCheckZ: -1.0,
        stuckCount: 0,
      },
      {
        id: 'thavel_loaf',
        x: 15.0,
        z: -31.0,
        yaw: Math.PI / 2,
        patrolOrder: [4, 5, 8, 10, 11, 13],
        patrolIndex: 0,
        path: [],
        repathTimer: 0.4,
        pauseTimer: 0.2,
        hopCycle: 0.33,
        hopPhase: 1.4,
        hopHeightAmp: 0.25,
        hopHeight: 0,
        squashY: 1,
        hopFreq: 2.75,
        baseSpeed: 2.15,
        excitedTimer: 0,
        greetCooldown: 0,
        stuckTimer: 0,
        lastCheckX: 15.0,
        lastCheckZ: -31.0,
        stuckCount: 0,
      },
      {
        id: 'bloomie_loaf',
        x: 41.3,
        z: -24.0,
        yaw: 0,
        patrolOrder: [7, 12, 15, 13, 4, 2],
        patrolIndex: 0,
        path: [],
        repathTimer: 0.6,
        pauseTimer: 0.9,
        hopCycle: 0.66,
        hopPhase: 2.8,
        hopHeightAmp: 0.20,
        hopHeight: 0,
        squashY: 1,
        hopFreq: 2.55,
        baseSpeed: 1.85,
        excitedTimer: 0,
        greetCooldown: 0,
        stuckTimer: 0,
        lastCheckX: 41.3,
        lastCheckZ: -24.0,
        stuckCount: 0,
      },
    ];

    this.phase = 'playing';
    this.lastActivityAt = Date.now();
    this.broadcastLobby();
    this.broadcastState('game_started');
    this.broadcastEvent({
      type: 'toast',
      message: 'Соберите 5 экзаменов F. Опасайтесь Miss Circle, Miss Bloomie и Miss Thavel!',
      duration: 4.5,
    });
  }

  public returnToLobby(): void {
    this.phase = 'lobby';
    for (const p of this.players) {
      if (p) {
        p.ready = p.slot === this.hostSlot;
      }
    }
    this.broadcastLobby();
  }

  public handlePlayerState(slot: PlayerSlot, msg: Extract<ClientToServerMessage, { type: 'player_state' }>): void {
    if (this.phase !== 'playing') return;
    const p = this.players[slot];
    if (!p || !p.connected) return;
    p.lastSeenAt = Date.now();
    this.lastActivityAt = Date.now();

    if (p.posture === 'downed' || p.posture === 'carried' || p.posture === 'eliminated') {
      if (isFiniteCoord(msg.yaw, -100, 100)) p.yaw = msg.yaw;
      if (isFiniteCoord(msg.pitch, -2, 2)) p.pitch = msg.pitch;
      p.activeEmote = null;
      p.emoteTime = 0;
      p.rescuingSlot = null;
      p.holdingSwitchId = null;
      return;
    }

    if (
      isFiniteCoord(msg.x, -120, 520) &&
      isFiniteCoord(msg.y, -60, 30) &&
      isFiniteCoord(msg.z, -160, 160)
    ) {
      // Guard against corrupted coordinates or invalid jumps outside transitions
      if (p.claireTransitionTarget === 'none') {
        if (p.posture === 'detention' && p.detentionRoomId && this.detentionLocked[p.detentionRoomId]) {
          const b = DETENTION_ROOMS[p.detentionRoomId].interiorBounds;
          p.x = clamp(msg.x, b.minX, b.maxX);
          p.y = msg.y;
          p.z = clamp(msg.z, b.minZ, b.maxZ);
        } else {
          p.x = msg.x;
          p.y = msg.y;
          p.z = msg.z;
        }
      }
    }
    if (isFiniteCoord(msg.yaw, -100, 100)) p.yaw = msg.yaw;
    if (isFiniteCoord(msg.pitch, -2, 2)) p.pitch = msg.pitch;
    if (isFiniteCoord(msg.vx, -20, 20)) p.vx = msg.vx;
    if (isFiniteCoord(msg.vz, -20, 20)) p.vz = msg.vz;
    if (isFiniteCoord(msg.moveSpeed, 0, 20)) p.moveSpeed = msg.moveSpeed;

    p.sprinting = Boolean(msg.sprinting) && !p.staminaExhausted;
    p.flashlightOn = Boolean(msg.flashlightOn) && p.battery > 0;
    if (
      p.posture !== 'detention' &&
      (msg.posture === 'normal' ||
        msg.posture === 'crouching' ||
        msg.posture === 'hiding_locker' ||
        msg.posture === 'hiding_desk')
    ) {
      if (msg.posture === 'normal' || msg.posture === 'crouching') {
        p.hidingId = null;
        p.lockerPhase = 'none';
        p.lockerDoorOpen = false;
      }
      p.posture = msg.posture;
    }
    if (
      msg.lockerPhase === 'none' ||
      msg.lockerPhase === 'entering' ||
      msg.lockerPhase === 'inside' ||
      msg.lockerPhase === 'exiting'
    ) {
      p.lockerPhase = msg.lockerPhase;
      if (msg.lockerPhase === 'none') {
        p.lockerDoorOpen = false;
      }
    }
    if (typeof msg.lockerDoorOpen === 'boolean') {
      p.lockerDoorOpen = msg.lockerDoorOpen;
    }
    if (
      p.posture === 'hiding_locker' &&
      typeof msg.hidingId === 'string' &&
      msg.hidingId.startsWith('school_lock_')
    ) {
      p.hidingId = msg.hidingId.slice(0, 48);
    }
    if (typeof msg.interactAnim === 'number' && Number.isFinite(msg.interactAnim)) {
      p.interactAnim = clamp(msg.interactAnim, 0, 1);
    }
    if (msg.activeEmote === null) {
      p.activeEmote = null;
      p.emoteTime = 0;
    } else if (isEmoteId(msg.activeEmote)) {
      p.activeEmote = msg.activeEmote;
      p.emoteTime =
        typeof msg.emoteTime === 'number' && Number.isFinite(msg.emoteTime)
          ? clamp(msg.emoteTime, 0, 600)
          : 0;
    }
    if (isFiniteCoord(msg.claireEnterSeqTimer, 0, 5)) {
      p.claireEnterSeqTimer = msg.claireEnterSeqTimer;
    }
    if (typeof msg.noiseRadius === 'number' && Number.isFinite(msg.noiseRadius) && msg.noiseRadius > 0.5) {
      const safeRadius = clamp(msg.noiseRadius, 0, 24);
      this.notifyNoise(p.x, p.z, safeRadius, false, 'player');
    }

    p.rescuingSlot =
      msg.rescuingSlot === 0 || msg.rescuingSlot === 1 || msg.rescuingSlot === 2 || msg.rescuingSlot === 3
        ? msg.rescuingSlot
        : null;
    p.holdingSwitchId = msg.holdingSwitchId === 'left' || msg.holdingSwitchId === 'right' ? msg.holdingSwitchId : null;
  }

  public handlePlayerAction(slot: PlayerSlot, action: Extract<ClientToServerMessage, { type: 'player_action' }>['action']): void {
    if (this.phase !== 'playing') return;
    const p = this.players[slot];
    if (!p || !p.connected) return;
    p.lastSeenAt = Date.now();
    this.lastActivityAt = Date.now();

    switch (action.kind) {
      case 'exam_start': {
        if (p.posture === 'downed' || p.inClaireRoom !== 'none') return;
        if (this.getActivePausedQuiz() !== null) return;
        const ex = this.exams.find((item) => item.id === action.examId);
        if (!ex || ex.collected || ex.cooldown > 0 || ex.busyBySlot !== null) return;
        if (Math.hypot(ex.x - p.x, ex.z - p.z) > 4.0) return;

        this.testsTakenInRun += 1;
        const prevKind = this.lastQuizKindBySubject[ex.subject] ?? null;
        const gen = generateExamMiniGame(ex.subject, this.testsTakenInRun, prevKind);
        this.lastQuizKindBySubject[ex.subject] = gen.miniGameKind;
        ex.busyBySlot = slot;
        ex.quiz = {
          examId: ex.id,
          roomLabel: ex.roomLabel,
          subject: ex.subject,
          quizKind: 'exam',
          miniGameKind: gen.miniGameKind,
          pageCondition: gen.pageCondition,
          blotCorner: gen.blotCorner,
          tiltDeg: gen.tiltDeg,
          payload: gen.payload,
          solution: gen.solution,
          question: gen.question,
          options: gen.options,
          correctIndex: gen.correctIndex,
          selectedIndex: 0,
          timeLeft: gen.maxTime,
          maxTime: gen.maxTime,
          failedReason: null,
          failedFlash: 0,
        };
        this.sendTo(p.ws, {
          type: 'game_event',
          event: {
            type: 'quiz_opened',
            slot,
            quiz: this.toClientQuiz(ex.quiz),
          },
        });
        this.broadcastState('game_state');
        break;
      }

      case 'exam_answer': {
        const ex = this.exams.find((item) => item.id === action.examId && item.busyBySlot === slot);
        if (!ex || !ex.quiz || ex.collected || ex.quiz.failedReason) return;
        const ok = action.submission
          ? validateMiniGameSubmission(ex.quiz.miniGameKind, ex.quiz.solution, action.submission)
          : Math.floor(action.choiceIndex) === ex.quiz.correctIndex;
        if (ok) {
          ex.quiz = null;
          ex.busyBySlot = null;
          this.sendTo(p.ws, { type: 'game_event', event: { type: 'quiz_closed', slot, correct: true } });
          this.completeExamCollection(p, ex);
          this.broadcastState('game_state');
        } else {
          this.failExamQuiz(p, ex, 'wrong');
        }
        break;
      }

      case 'exam_cancel': {
        const ex = this.exams.find((item) => item.id === action.examId && item.busyBySlot === slot);
        if (ex) {
          ex.quiz = null;
          ex.busyBySlot = null;
        }
        break;
      }

      case 'pickup_battery': {
        if (p.posture === 'downed') return;
        const b = this.batteries.find((item) => item.id === action.batteryId);
        if (!b || b.collected) return;
        if (Math.hypot(b.x - p.x, b.z - p.z) > 3.2) return;
        b.collected = true;
        p.battery = Math.min(100, p.battery + 45);
        p.interactAnim = 1.0;
        this.batteriesCollected++;
        this.broadcastEvent({ type: 'sfx', sound: 'battery', x: b.x, z: b.z, slot });
        break;
      }

      case 'pickup_paper': {
        if (p.posture === 'downed') return;
        const mods = getCharacterModifiers(p.characterId);
        if (p.paperBalls >= mods.paperBallsMax) return;
        const pp = this.paperPickups.find((item) => item.id === action.paperId);
        if (!pp || pp.collected) return;
        if (Math.hypot(pp.x - p.x, pp.z - p.z) > 3.2) return;
        pp.collected = true;
        p.paperBalls = Math.min(mods.paperBallsMax, p.paperBalls + 1);
        p.interactAnim = 1.0;
        this.broadcastEvent({ type: 'sfx', sound: 'paper_pickup', x: pp.x, z: pp.z, slot });
        break;
      }

      case 'pickup_oreo': {
        if (p.posture === 'downed' || p.oreoPacks >= 2) return;
        const op = this.oreoPickups.find((item) => item.id === action.oreoId);
        if (!op || op.collected) return;
        if (Math.hypot(op.x - p.x, op.z - p.z) > 3.4) return;
        op.collected = true;
        p.oreoPacks = Math.min(2, p.oreoPacks + 1);
        p.interactAnim = 1.0;
        this.broadcastEvent({ type: 'sfx', sound: 'oreo_pickup', x: op.x, z: op.z, slot });
        this.sendTo(p.ws, {
          type: 'game_event',
          event: { type: 'toast', message: 'Печенье Oreo взято! Бросьте в Miss Circle, чтобы отвлечь её.', duration: 3.2 },
        });
        break;
      }

      case 'pickup_smoke': {
        if (
          p.posture === 'downed' ||
          p.posture === 'carried' ||
          p.posture === 'eliminated' ||
          p.smokeBombs >= CHALK_SMOKE_MAX
        ) {
          return;
        }
        const sp = this.smokePickups.find((item) => item.id === action.smokeId);
        if (!sp || sp.collected) return;
        if (Math.hypot(sp.x - p.x, sp.z - p.z) > 3.6) return;
        sp.collected = true;
        p.smokeBombs = Math.min(CHALK_SMOKE_MAX, p.smokeBombs + 1);
        p.interactAnim = 1.0;
        this.broadcastEvent({ type: 'sfx', sound: 'paper_toss', x: sp.x, z: sp.z, slot });
        this.sendTo(p.ws, {
          type: 'game_event',
          event: {
            type: 'toast',
            message: `Меловая шашка взята (${p.smokeBombs}/${CHALK_SMOKE_MAX}). Бросок: Z`,
            duration: 3.0,
          },
        });
        break;
      }

      case 'reset_breaker': {
        if (this.schoolEvent.kind !== 'breaker' || !this.schoolEvent.wing) return;
        const brk = getBreakerForWing(this.schoolEvent.wing);
        if (!brk) return;
        if (Math.hypot(brk.x - p.x, brk.z - p.z) > 3.8) return;
        this.schoolEvent = resetBreakerEvent(this.schoolEvent);
        this.breakersReset += 1;
        this.broadcastEvent({ type: 'sfx', sound: 'breaker_reset', x: brk.x, z: brk.z, slot });
        this.broadcastEvent({
          type: 'toast',
          message: `Питание восстановлено (${WING_NAMES[brk.wing]})!`,
          duration: 3.2,
        });
        break;
      }

      case 'pickup_key': {
        if (
          p.posture === 'downed' ||
          p.posture === 'carried' ||
          p.posture === 'eliminated' ||
          p.keys >= MAX_PLAYER_KEYS
        ) {
          return;
        }
        const kp = this.keyPickups.find((item) => item.id === action.keyId);
        if (!kp || kp.collected) return;
        if (Math.hypot(kp.x - p.x, kp.z - p.z) > 3.6) return;
        kp.collected = true;
        p.keys = Math.min(MAX_PLAYER_KEYS, p.keys + 1);
        p.interactAnim = 1.0;
        this.broadcastEvent({ type: 'sfx', sound: 'key_pickup', x: kp.x, z: kp.z, slot });
        this.sendTo(p.ws, {
          type: 'game_event',
          event: {
            type: 'toast',
            message: `Ключ от класса найден! (${p.keys}/${MAX_PLAYER_KEYS}) — открывает дверь отработки.`,
            duration: 3.2,
          },
        });
        break;
      }

      case 'detention_unlock_key': {
        if (!isDetentionTeacherId(action.roomId)) return;
        if (!this.detentionLocked[action.roomId] || p.keys <= 0) return;
        const room = DETENTION_ROOMS[action.roomId];
        if (Math.hypot(p.x - room.doorX, p.z - room.doorZ) > 4.2) return;
        p.keys = Math.max(0, p.keys - 1);
        this.unlockDetentionDoor(action.roomId, p, 'key');
        break;
      }

      case 'detention_lockpick_complete': {
        if (!isDetentionTeacherId(action.roomId)) return;
        if (p.posture !== 'detention' || p.detentionRoomId !== action.roomId) return;
        if (!this.detentionLocked[action.roomId]) return;
        this.unlockDetentionDoor(action.roomId, p, 'lockpick');
        break;
      }

      case 'detention_lockpick_miss': {
        if (!isDetentionTeacherId(action.roomId)) return;
        if (p.posture !== 'detention' || p.detentionRoomId !== action.roomId) return;
        const room = DETENTION_ROOMS[action.roomId];
        this.notifyNoise(room.doorOutX, room.doorOutZ, 14.5, false, 'self_rescue_miss');
        this.broadcastEvent({ type: 'noise_ring', x: room.doorOutX, z: room.doorOutZ, color: 0xdc2626 });
        break;
      }

      case 'detention_rescue_quiz_start': {
        if (!isDetentionTeacherId(action.roomId)) return;
        if (!this.detentionLocked[action.roomId]) return;
        if (this.getActivePausedQuiz() !== null) return;
        if (p.posture === 'carried' || p.posture === 'eliminated' || p.posture === 'detention') return;
        const room = DETENTION_ROOMS[action.roomId];
        if (Math.hypot(p.x - room.doorX, p.z - room.doorZ) > 4.2) return;
        this.testsTakenInRun += 1;
        const prevKind = this.lastQuizKindBySubject[room.subject] ?? null;
        const gen = generateExamMiniGame(room.subject, this.testsTakenInRun, prevKind);
        this.lastQuizKindBySubject[room.subject] = gen.miniGameKind;
        const quizObj: ServerActiveQuiz = {
          examId: `rescue_${room.teacherId}`,
          roomLabel: room.roomName,
          subject: room.subject,
          quizKind: 'detention_rescue',
          rescueRoomId: room.teacherId,
          miniGameKind: gen.miniGameKind,
          pageCondition: gen.pageCondition,
          blotCorner: gen.blotCorner,
          tiltDeg: gen.tiltDeg,
          payload: gen.payload,
          solution: gen.solution,
          question: gen.question,
          options: gen.options,
          correctIndex: gen.correctIndex,
          selectedIndex: 0,
          timeLeft: gen.maxTime,
          maxTime: gen.maxTime,
          failedReason: null,
          failedFlash: 0,
        };
        p.activeRescueQuizRoomId = action.roomId;
        p.activeRescueQuizCorrectIndex = gen.correctIndex;
        p.activeRescueQuiz = quizObj;
        this.sendTo(p.ws, {
          type: 'game_event',
          event: {
            type: 'quiz_opened',
            slot,
            quiz: this.toClientQuiz(quizObj),
          },
        });
        this.broadcastState('game_state');
        break;
      }

      case 'detention_rescue_quiz_answer': {
        if (!isDetentionTeacherId(action.roomId)) return;
        const rq = p.activeRescueQuiz;
        if (p.activeRescueQuizRoomId !== action.roomId || !rq || rq.failedReason) return;
        const ok = action.submission
          ? validateMiniGameSubmission(rq.miniGameKind, rq.solution, action.submission)
          : Math.floor(action.choiceIndex) === rq.correctIndex;
        if (ok && this.detentionLocked[action.roomId]) {
          p.activeRescueQuizRoomId = null;
          p.activeRescueQuiz = null;
          this.sendTo(p.ws, { type: 'game_event', event: { type: 'quiz_closed', slot, correct: true } });
          this.unlockDetentionDoor(action.roomId, p, 'quiz');
          this.broadcastState('game_state');
        } else {
          this.failRescueQuiz(p, action.roomId, 'wrong');
        }
        break;
      }

      case 'detention_rescue_quiz_cancel': {
        p.activeRescueQuizRoomId = null;
        p.activeRescueQuiz = null;
        break;
      }

      case 'throw': {
        if (p.posture !== 'normal' && p.posture !== 'crouching') return;
        if (action.item === 'paper') {
          if (p.paperBalls <= 0) return;
          p.paperBalls--;
        } else if (action.item === 'smoke') {
          if (p.smokeBombs <= 0) return;
          p.smokeBombs--;
        } else {
          if (p.oreoPacks <= 0) return;
          p.oreoPacks--;
        }
        if (
          !isFiniteCoord(action.x) ||
          !isFiniteCoord(action.y, -60, 40) ||
          !isFiniteCoord(action.z) ||
          !isFiniteCoord(action.vx, -40, 40) ||
          !isFiniteCoord(action.vy, -30, 30) ||
          !isFiniteCoord(action.vz, -40, 40)
        ) {
          return;
        }
        this.projectiles.push({
          id: `proj_${++this.projCounter}`,
          kind: action.item,
          ownerSlot: slot,
          x: action.x,
          y: action.y,
          z: action.z,
          vx: action.vx,
          vy: action.vy,
          vz: action.vz,
          bounces: 0,
          ttl: action.item === 'smoke' ? 0.9 : 5.5,
        });
        this.broadcastEvent({ type: 'sfx', sound: 'paper_toss', x: p.x, z: p.z, slot });
        break;
      }

      case 'hide_enter': {
        if (p.posture === 'downed' || p.inClaireRoom !== 'none') return;
        const safeId = typeof action.hidingId === 'string' ? action.hidingId.slice(0, 48) : '';
        if (!safeId) return;
        const taken = this.players.some(
          (pl) =>
            pl &&
            pl.connected &&
            pl.slot !== slot &&
            pl.hidingId === safeId &&
            (pl.posture === 'hiding_locker' || pl.posture === 'hiding_desk'),
        );
        if (taken) return;
        p.hidingId = safeId;
        p.posture = action.hideType === 'desk' ? 'hiding_desk' : 'hiding_locker';
        if (action.hideType === 'locker') {
          p.lockerPhase = 'entering';
          p.lockerDoorOpen = true;
          const mods = getCharacterModifiers(p.characterId);
          this.broadcastEvent({ type: 'sfx', sound: 'locker_enter', x: p.x, z: p.z, slot });
          this.notifyNoise(p.x, p.z, 9.5 * mods.noiseMult, false, 'locker');
        }
        break;
      }

      case 'hide_exit': {
        if (p.posture === 'hiding_locker' || p.posture === 'hiding_desk') {
          const wasLocker = p.posture === 'hiding_locker';
          p.posture = 'normal';
          p.hidingId = null;
          p.lockerPhase = 'none';
          p.lockerDoorOpen = false;
          if (wasLocker) {
            const mods = getCharacterModifiers(p.characterId);
            this.broadcastEvent({ type: 'sfx', sound: 'locker_exit', x: p.x, z: p.z, slot });
            this.notifyNoise(p.x, p.z, 7.5 * mods.noiseMult, false, 'locker');
          }
        }
        break;
      }

      case 'self_rescue_complete': {
        if (p.posture !== 'downed') return;
        this.revivePlayer(p, false);
        this.broadcastEvent({ type: 'sfx', sound: 'tape_rip', x: p.x, z: p.z, slot });
        this.broadcastEvent({ type: 'toast', message: `${p.name} разорвал(а) скотч и вырвался(лась)!`, duration: 2.5 });
        break;
      }

      case 'self_rescue_miss': {
        if (p.posture !== 'downed') return;
        p.downedTimer = Math.max(0.5, p.downedTimer - 2.0);
        this.notifyNoise(p.x, p.z, 13.5, false, 'self_rescue_miss');
        break;
      }

      case 'cctv_ping': {
        const en = this.enemies.find((item) => item.id === action.enemyId && item.active);
        if (!en) return;
        const loc = this.getLocationLabelAt(en.x, en.z);
        const existing = this.cctvPings.find((pg) => pg.enemyId === en.id && pg.bySlot === slot);
        if (existing) {
          existing.x = en.x;
          existing.z = en.z;
          existing.locationLabel = loc;
          existing.timeLeft = 10.0;
        } else {
          this.cctvPings.push({
            id: `${en.id}_${slot}_${Date.now()}`,
            enemyId: en.id,
            enemyName: en.name,
            initial: en.initial,
            x: en.x,
            z: en.z,
            locationLabel: loc,
            bySlot: slot,
            timeLeft: 10.0,
            maxTime: 10.0,
          });
        }
        this.broadcastEvent({ type: 'sfx', sound: 'cctv_ping', slot });
        this.broadcastEvent({
          type: 'toast',
          message: `P${slot + 1} (${p.name}) отметил ${en.name}: ${loc} (10с)`,
          duration: 3.0,
        });
        break;
      }

      case 'claire_enter': {
        if (p.posture === 'downed' || p.inClaireRoom !== 'none' || p.claireDoorCooldown > 0) return;
        if (Math.hypot(p.x - SCHOOL_CLAIRE_DOOR_POS.x, p.z - SCHOOL_CLAIRE_DOOR_POS.z) > 5.0) return;
        p.claireSavedSchoolPos = {
          x: SCHOOL_CLAIRE_EXIT_RETURN_POS.x,
          z: SCHOOL_CLAIRE_EXIT_RETURN_POS.z,
          yaw: SCHOOL_CLAIRE_EXIT_RETURN_POS.yaw,
        };
        p.claireTransitionTarget = 'good';
        p.claireTransitionDoneAt = this.totalTime + 0.55;
        this.broadcastEvent({ type: 'claire_warp', slot, target: 'good', kind: 'enter' });
        break;
      }

      case 'claire_exit': {
        if (p.inClaireRoom === 'none') return;
        p.claireTransitionTarget = 'none';
        p.claireTransitionDoneAt = this.totalTime + 0.55;
        this.broadcastEvent({ type: 'claire_warp', slot, target: 'none', kind: 'exit' });
        break;
      }

      case 'exit_gate_reached': {
        if (!this.gateUnlocked || p.posture === 'downed' || p.inClaireRoom !== 'none') return;
        if (p.x >= EXIT_GATE_CENTER.x + 1.0 && Math.abs(p.z - EXIT_GATE_CENTER.z) < 5.2) {
          this.triggerVictory();
        }
        break;
      }
    }
  }

  public tick(dt: number): void {
    if (this.phase === 'jumpscare') {
      this.totalTime += dt;
      this.jumpscareTimer += dt;
      if (this.jumpscareTimer >= 2.3) {
        this.phase = 'gameover';
      }
      this.broadcastState('game_state');
      return;
    }

    if (this.phase !== 'playing') return;

    // World Pause: freeze clock, teachers, loafs, Claire, doors, projectiles & other players while any test is active
    const activeExamQuiz = this.exams.find((ex) => ex.quiz !== null && ex.busyBySlot !== null);
    if (activeExamQuiz && activeExamQuiz.quiz && activeExamQuiz.busyBySlot !== null) {
      const q = activeExamQuiz.quiz;
      if (q.failedReason) {
        q.failedFlash = Math.max(0, (q.failedFlash ?? 0) - dt);
        if (q.failedFlash <= 0) {
          activeExamQuiz.quiz = null;
          activeExamQuiz.busyBySlot = null;
        }
      } else {
        q.timeLeft = Math.max(0, q.timeLeft - dt);
        if (q.timeLeft <= 0) {
          const pl = this.players[activeExamQuiz.busyBySlot];
          if (pl) {
            this.failExamQuiz(pl, activeExamQuiz, 'timeout');
          } else {
            activeExamQuiz.quiz = null;
            activeExamQuiz.busyBySlot = null;
          }
        }
      }
      this.broadcastState('game_state');
      return;
    }

    const activeRescuePl = this.players.find((pl) => pl && pl.activeRescueQuiz !== null);
    if (activeRescuePl && activeRescuePl.activeRescueQuiz && activeRescuePl.activeRescueQuizRoomId) {
      const q = activeRescuePl.activeRescueQuiz;
      if (q.failedReason) {
        q.failedFlash = Math.max(0, (q.failedFlash ?? 0) - dt);
        if (q.failedFlash <= 0) {
          activeRescuePl.activeRescueQuiz = null;
          activeRescuePl.activeRescueQuizRoomId = null;
        }
      } else {
        q.timeLeft = Math.max(0, q.timeLeft - dt);
        if (q.timeLeft <= 0) {
          this.failRescueQuiz(activeRescuePl, activeRescuePl.activeRescueQuizRoomId, 'timeout');
        }
      }
      this.broadcastState('game_state');
      return;
    }

    this.totalTime += dt;
    this.elapsedSeconds += dt;

    // 1. Exam cooldowns
    for (const ex of this.exams) {
      if (ex.cooldown > 0) ex.cooldown = Math.max(0, ex.cooldown - dt);
    }

    // 2. Update CCTV ping TTLs
    for (let i = this.cctvPings.length - 1; i >= 0; i--) {
      this.cctvPings[i].timeLeft -= dt;
      if (this.cctvPings[i].timeLeft <= 0) {
        this.cctvPings.splice(i, 1);
      }
    }

    // 3. Update active players timers, battery, stamina, rescue, downed
    const connectedPlayers = this.players.filter((p): p is ServerPlayer => p !== null && p.connected);
    const activeCount = connectedPlayers.length;

    for (const p of connectedPlayers) {
      p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      p.hitFlash = Math.max(0, p.hitFlash - dt * 1.6);
      p.regenBoostTimer = Math.max(0, p.regenBoostTimer - dt);
      p.claireDoorCooldown = Math.max(0, p.claireDoorCooldown - dt);

      if (p.flashlightOn) {
        p.battery = Math.max(0, p.battery - 4.8 * dt);
        if (p.battery <= 0) p.flashlightOn = false;
      } else {
        p.battery = Math.min(100, p.battery + 1.6 * dt);
      }

      if (p.sprinting && p.moveSpeed > 0.3 && p.posture === 'normal') {
        p.stamina = Math.max(0, p.stamina - 22.0 * dt);
        p.staminaRegenDelay = 0.7;
        if (p.stamina <= 0) {
          p.staminaExhausted = true;
          p.sprinting = false;
        }
      } else {
        if (p.staminaRegenDelay > 0) p.staminaRegenDelay -= dt;
        if (p.staminaRegenDelay <= 0) {
          p.stamina = Math.min(100, p.stamina + 17.0 * dt);
          if (p.staminaExhausted && p.stamina >= 35) p.staminaExhausted = false;
        }
      }

      // Passive heart regen
      if (
        p.posture !== 'downed' &&
        p.posture !== 'carried' &&
        p.posture !== 'detention' &&
        p.posture !== 'eliminated' &&
        p.hearts < p.maxHearts
      ) {
        if (p.heartRegenTimer <= 0) p.heartRegenTimer = HEART_REGEN_SECONDS;
        const speedMult =
          p.posture === 'crouching' || p.posture === 'hiding_locker' || p.posture === 'hiding_desk'
            ? HEART_REGEN_CROUCH_MULT
            : 1.0;
        p.heartRegenTimer -= dt * speedMult;
        if (p.heartRegenTimer <= 0) {
          p.hearts = Math.min(p.maxHearts, p.hearts + 1);
          p.heartRegenTimer = p.hearts < p.maxHearts ? HEART_REGEN_SECONDS : 0;
        }
      }

      // Complete Claire room fade transition when due
      if (p.claireTransitionDoneAt > 0 && this.totalTime >= p.claireTransitionDoneAt) {
        const target = p.claireTransitionTarget;
        p.claireTransitionDoneAt = 0;
        p.claireTransitionTarget = 'none';
        if (target === 'good') {
          p.claireEnterSeqTimer = 0;
          p.claireDoorCooldown = 2.0;
          p.inClaireRoom = 'good';
          p.x = CLAIRE_GOOD_SPAWN_FALLBACK.x;
          p.y = CLAIRE_GOOD_SPAWN_FALLBACK.y;
          p.z = CLAIRE_GOOD_SPAWN_FALLBACK.z;
          p.yaw = 0;
          p.claireStayTimer = 0;
          const insideCount = connectedPlayers.filter((pl) => pl.inClaireRoom !== 'none').length;
          if (insideCount === 1 && !this.claireIsDemon) {
            this.clairePos = { ...CLAIRE_GOOD_HOME_FALLBACK };
            this.claireAI.onPlayerEnter(false);
            this.broadcastEvent({ type: 'sfx', sound: 'claire_voice', param: 0, slot: p.slot });
          } else if (insideCount >= 2 && !this.claireIsDemon) {
            this.claireAI.onPlayerEnter(true);
            this.broadcastEvent({ type: 'sfx', sound: 'claire_voice', param: 0, slot: p.slot });
          }
        } else if (target === 'bad') {
          p.inClaireRoom = 'bad';
          p.x = CLAIRE_BAD_SPAWN_FALLBACK.x;
          p.y = CLAIRE_BAD_SPAWN_FALLBACK.y;
          p.z = CLAIRE_BAD_SPAWN_FALLBACK.z;
          p.yaw = 0;
          this.claireIsDemon = true;
          this.claireTransformingTimer = 0;
          this.clairePos = { ...CLAIRE_BAD_HOME_FALLBACK };
          this.claireTargetSlot = p.slot;
        } else {
          p.claireEnterSeqTimer = 0;
          p.claireDoorCooldown = 2.8;
          p.inClaireRoom = 'none';
          p.x = p.claireSavedSchoolPos.x;
          p.y = 0;
          p.z = p.claireSavedSchoolPos.z;
          p.yaw = p.claireSavedSchoolPos.yaw;
          p.claireStayTimer = 0;
        }
      }

      // Check victory position directly
      if (
        this.gateUnlocked &&
        p.posture !== 'downed' &&
        p.inClaireRoom === 'none' &&
        p.x >= EXIT_GATE_CENTER.x + 1.4 &&
        Math.abs(p.z - EXIT_GATE_CENTER.z) < 4.5
      ) {
        this.triggerVictory();
        return;
      }
    }

    // 4. Downed timers & co-op rescue progress
    for (const p of connectedPlayers) {
      if (p.posture !== 'downed') {
        p.rescueProgress = 0;
        continue;
      }
      p.downedTimer -= dt;
      if (p.downedTimer <= 0) {
        const hunter = this.enemies.find((e) => !e.neutral && e.active) ?? this.enemies[0];
        this.triggerJumpscare(hunter.id, hunter.name, p.slot);
        return;
      }

      const rescuer = connectedPlayers.find(
        (other) =>
          other.slot !== p.slot &&
          other.posture !== 'downed' &&
          other.rescuingSlot === p.slot &&
          Math.hypot(other.x - p.x, other.z - p.z) < 2.6,
      );
      if (rescuer) {
        p.rescueProgress = Math.min(1, p.rescueProgress + dt / RESCUE_HOLD_SECONDS);
        if (p.rescueProgress >= 1) {
          this.revivePlayer(p, true);
          this.rescuesCount++;
          this.broadcastEvent({ type: 'sfx', sound: 'tape_rip', x: p.x, z: p.z });
          this.broadcastEvent({ type: 'toast', message: `${rescuer.name} спас(ла) ${p.name}!`, duration: 2.5 });
        }
      } else {
        p.rescueProgress = Math.max(0, p.rescueProgress - dt * 0.5);
      }
    }

    // If all connected players are eliminated -> team wipe jumpscare
    if (activeCount > 0 && connectedPlayers.every((p) => p.posture === 'eliminated')) {
      const hunter = this.enemies.find((e) => !e.neutral && e.active) ?? this.enemies[0];
      this.triggerJumpscare(hunter.id, hunter.name, connectedPlayers[0].slot);
      return;
    }

    // 5. Dual Gate Switch logic (when 2+ players connected and 5/5 exams collected)
    if (!this.gateUnlocked && this.examsCollected >= EXAMS.length) {
      if (activeCount <= 1) {
        this.unlockMainGate();
      } else {
        for (const sw of this.gateSwitches) {
          const holder = connectedPlayers.find(
            (p) =>
              p.posture !== 'downed' &&
              p.inClaireRoom === 'none' &&
              p.holdingSwitchId === sw.id &&
              Math.hypot(sw.x - p.x, sw.z - p.z) < 2.8,
          );
          if (sw.active) {
            if (holder) {
              sw.latchRemaining = GATE_SWITCH_LATCH_SEC;
            } else {
              sw.latchRemaining = Math.max(0, sw.latchRemaining - dt);
              if (sw.latchRemaining <= 0) {
                sw.active = false;
                sw.progress = 0;
              }
            }
          } else if (holder) {
            sw.progress = Math.min(1, sw.progress + dt / GATE_SWITCH_HOLD_SEC);
            if (sw.progress >= 1) {
              sw.active = true;
              sw.latchRemaining = GATE_SWITCH_LATCH_SEC;
              this.broadcastEvent({ type: 'sfx', sound: 'switch_on', x: sw.x, z: sw.z });
              if (!this.gateSwitches.every((item) => item.active)) {
                this.broadcastEvent({
                  type: 'toast',
                  message: `${sw.label} активирован! Включите второй рычаг у ворот!`,
                  duration: 2.6,
                });
              }
            }
          } else {
            sw.progress = Math.max(0, sw.progress - dt * 0.9);
          }
        }
        if (this.gateSwitches.every((sw) => sw.active)) {
          this.unlockMainGate();
          this.broadcastEvent({ type: 'toast', message: 'ОБА РЫЧАГА ВКЛЮЧЕНЫ! ВОРОТА ОТКРЫТЫ!', duration: 4.0 });
        }
      }
    }

    // 5b. School Alarm Events & Smoke Cloud expiry
    const evtRes = stepSchoolEventState(this.schoolEvent, dt);
    this.schoolEvent = evtRes.state;
    if (evtRes.started === 'breaker' && evtRes.state.wing) {
      this.broadcastEvent({ type: 'sfx', sound: 'power_outage' });
      this.broadcastEvent({
        type: 'toast',
        message: `Сбой щитка: ${WING_NAMES[evtRes.state.wing]}! Найдите и сбросьте [E] щиток.`,
        duration: 4.2,
      });
    } else if (evtRes.started === 'bell') {
      this.broadcastEvent({ type: 'sfx', sound: 'school_bell' });
      this.broadcastEvent({
        type: 'toast',
        message: 'Звонок на перемену! Учителя слышат намного дальше (18с).',
        duration: 4.0,
      });
    } else if (evtRes.ended === 'breaker') {
      this.broadcastEvent({ type: 'sfx', sound: 'breaker_reset' });
      this.broadcastEvent({ type: 'toast', message: 'Аварийное питание восстановлено.', duration: 2.8 });
    }
    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      this.smokeClouds[i].timeLeft -= dt;
      if (this.smokeClouds[i].timeLeft <= 0) {
        this.smokeClouds.splice(i, 1);
      }
    }

    // 6. Thrown projectiles (paper / oreo / smoke)
    this.updateProjectiles(dt);

    // 7. Claire Room AI
    this.updateClaireRoomAndAI(dt, connectedPlayers);
    if (this.phase !== 'playing') return;

    // 8. Enemies AI & Loafs
    this.updateEnemiesAI(dt, connectedPlayers);
    if (this.phase !== 'playing') return;
    this.updateLoafs(dt, connectedPlayers);

    // Broadcast authoritative snapshot at 20 Hz
    this.broadcastState('game_state');
  }

  private revivePlayer(p: ServerPlayer, byPartner: boolean): void {
    p.posture = 'normal';
    p.rescueProgress = 0;
    p.downedTimer = 0;
    p.hearts = byPartner ? 1 : 2;
    p.heartRegenTimer = p.hearts < p.maxHearts ? HEART_REGEN_SECONDS : 0;
    p.regenBoostTimer = byPartner ? 0 : 8.0;
    p.invulnTimer = HIT_INVULN_SECONDS;
    p.stamina = byPartner ? 70 : 100;
    p.staminaExhausted = false;
    p.staminaRegenDelay = 0;
  }

  private unlockMainGate(): void {
    if (this.gateUnlocked) return;
    this.gateUnlocked = true;
    this.broadcastEvent({ type: 'sfx', sound: 'gate_unlock' });
  }

  private triggerVictory(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'victory';
    this.broadcastEvent({ type: 'sfx', sound: 'victory' });
    this.broadcastState('game_state');
  }

  private triggerJumpscare(killerId: EnemyId, killerName: string, targetSlot: PlayerSlot): void {
    if (this.phase !== 'playing') return;
    this.phase = 'jumpscare';
    this.jumpscareTimer = 0;
    this.jumpscareKillerId = killerId;
    this.jumpscareKillerName = killerName;
    this.jumpscareTargetSlot = targetSlot;
    this.broadcastEvent({ type: 'sfx', sound: 'jumpscare', param: killerId });
    this.broadcastState('game_state');
  }

  private completeExamCollection(p: ServerPlayer, ex: ServerExam): void {
    ex.collected = true;
    p.interactAnim = 1.0;
    this.examsCollected++;
    this.broadcastEvent({ type: 'sfx', sound: 'exam_pickup', x: ex.x, z: ex.z, slot: p.slot });

    const reactionToast = getPassReactionMessage(ex.subject);

    if (this.examsCollected >= this.exams.length) {
      if (this.getConnectedCount() <= 1) {
        this.unlockMainGate();
        this.broadcastEvent({ type: 'toast', message: `5/5! Ворота открыты! ${reactionToast}`, duration: 4.2 });
      } else {
        this.broadcastEvent({ type: 'sfx', sound: 'teacher_alert' });
        this.broadcastEvent({
          type: 'toast',
          message: `ВСЕ 5 ЛИСТОВ! Активируйте ОБА рычага у ворот! ${reactionToast}`,
          duration: 5.0,
        });
      }
    } else {
      this.broadcastEvent({ type: 'toast', message: `${reactionToast} (${this.examsCollected}/5)`, duration: 3.4 });
    }
  }

  private failRescueQuiz(
    p: ServerPlayer,
    roomId: DetentionTeacherId,
    reason: 'wrong' | 'timeout',
  ): void {
    const rq = p.activeRescueQuiz;
    if (!rq || rq.failedReason) return;
    rq.failedReason = reason;
    rq.failedFlash = EXAM_QUIZ_FAIL_FLASH_DURATION;
    const room = DETENTION_ROOMS[roomId];
    p.hitFlash = Math.max(p.hitFlash, 0.6);
    this.sendTo(p.ws, { type: 'game_event', event: { type: 'quiz_closed', slot: p.slot, correct: false } });
    this.broadcastEvent({
      type: 'sfx',
      sound: 'quiz_fail',
      param: room.subject,
      x: room.doorOutX,
      z: room.doorOutZ,
      slot: p.slot,
    });
    this.broadcastEvent({ type: 'noise_ring', x: room.doorOutX, z: room.doorOutZ, color: 0xdc2626 });

    const nav = getSharedNavGrid();
    const safePt = nav ? nav.findNearestClearPoint(room.doorOutX, room.doorOutZ, ENEMY_RADIUS) : { x: room.doorOutX, z: room.doorOutZ };
    const teacherId = getTeacherForSubject(room.subject);
    const teacher = this.enemies.find((e) => e.id === teacherId);
    if (teacher) {
      if (!teacher.active) {
        if (teacher.id === 'thavel') this.activateThavelSafely(teacher);
        else teacher.active = true;
      }
      teacher.neutral = false;
      teacher.angerLevel += 1;
      const stats = computeAngeredTeacherStats(teacherId, teacher.angerLevel);
      teacher.patrolSpeed = stats.patrolSpeed;
      teacher.investigateSpeed = stats.investigateSpeed;
      teacher.chaseSpeed = stats.chaseSpeed;
      teacher.baseVisionRange = stats.baseVisionRange;
      if (stats.hearingMult !== undefined) teacher.hearingMult = stats.hearingMult;
      teacher.rage = 1.0;
      teacher.pauseTimer = 0;
      teacher.repathTimer = 0.25;
      teacher.state = 'INVESTIGATE';
      teacher.behaviorLabel = 'Тревога: спасение';
      teacher.targetPos = { x: safePt.x, z: safePt.z };
      teacher.path = nav ? nav.findPath(teacher.x, teacher.z, safePt.x, safePt.z) : [safePt];
      teacher.stateTimer = Math.max(teacher.stateTimer, 12.0);
    }
    this.broadcastEvent({
      type: 'toast',
      message: `${p.name}: ${getFailAngerMessage(room.subject, teacher?.angerLevel ?? 1, reason)}`,
      duration: 3.4,
    });
  }

  private failExamQuiz(
    p: ServerPlayer,
    ex: ServerExam,
    reason: 'wrong' | 'timeout' = 'wrong',
  ): void {
    if (!ex.quiz || ex.quiz.failedReason) return;
    ex.quiz.failedReason = reason;
    ex.quiz.failedFlash = EXAM_QUIZ_FAIL_FLASH_DURATION;
    ex.cooldown = EXAM_QUIZ_RETRY_COOLDOWN;
    p.hitFlash = Math.max(p.hitFlash, 0.6);
    this.sendTo(p.ws, { type: 'game_event', event: { type: 'quiz_closed', slot: p.slot, correct: false } });
    this.broadcastEvent({
      type: 'sfx',
      sound: 'quiz_fail',
      param: ex.subject,
      x: ex.x,
      z: ex.z,
      slot: p.slot,
    });
    this.broadcastEvent({ type: 'noise_ring', x: ex.x, z: ex.z, color: 0xdc2626 });

    const nav = getSharedNavGrid();
    const safePt = nav ? nav.findNearestClearPoint(ex.x, ex.z, ENEMY_RADIUS) : { x: ex.x, z: ex.z };
    const teacherId = getTeacherForSubject(ex.subject);
    const targetTeacher = this.enemies.find((e) => e.id === teacherId) ?? null;

    let msg = '';
    if (targetTeacher) {
      if (!targetTeacher.active) {
        if (targetTeacher.id === 'thavel') this.activateThavelSafely(targetTeacher);
        else targetTeacher.active = true;
      }
      targetTeacher.neutral = false;
      targetTeacher.angerLevel += 1;
      const stats = computeAngeredTeacherStats(teacherId, targetTeacher.angerLevel);
      targetTeacher.patrolSpeed = stats.patrolSpeed;
      targetTeacher.investigateSpeed = stats.investigateSpeed;
      targetTeacher.chaseSpeed = stats.chaseSpeed;
      targetTeacher.baseVisionRange = stats.baseVisionRange;
      if (stats.hearingMult !== undefined) targetTeacher.hearingMult = stats.hearingMult;
      targetTeacher.rage = 1.0;
      targetTeacher.pauseTimer = 0;
      targetTeacher.repathTimer = 0.25;
      targetTeacher.state = 'INVESTIGATE';
      targetTeacher.behaviorLabel =
        targetTeacher.angerLevel >= 2 ? 'В БЕШЕНСТВЕ: провал!' : 'Разозлена: провал!';
      targetTeacher.targetPos = { x: safePt.x, z: safePt.z };
      targetTeacher.path = nav ? nav.findPath(targetTeacher.x, targetTeacher.z, safePt.x, safePt.z) : [safePt];
      targetTeacher.stateTimer = Math.max(targetTeacher.stateTimer, 12.5);
      if (targetTeacher.id === 'bloomie') {
        this.bloomieBlackoutWing = getWingAt(ex.x, ex.z);
        this.bloomieBlackoutTimer = 6.0;
        this.broadcastEvent({ type: 'sfx', sound: 'power_outage' });
      }
      this.broadcastEvent({ type: 'sfx', sound: 'enemy_sig', param: targetTeacher.id, x: targetTeacher.x, z: targetTeacher.z });
      msg = getFailAngerMessage(ex.subject, targetTeacher.angerLevel, reason);
    }
    this.broadcastEvent({
      type: 'toast',
      message: `${p.name}: ${msg || 'ошибка в тесте!'}`,
      duration: 3.6,
    });
  }

  private activateThavelSafely(thavel: ServerEnemy): void {
    thavel.active = true;
    let bestPt = { x: ENEMY_SPAWNS.thavel.x, z: ENEMY_SPAWNS.thavel.z };
    let bestMinPlayerDist = -1;
    const nav = getSharedNavGrid();
    for (const wp of WAYPOINTS) {
      const candidate = nav ? nav.findNearestClearPoint(wp.x, wp.z, ENEMY_RADIUS) : { x: wp.x, z: wp.z };
      let minPd = Infinity;
      for (const pl of this.players) {
        if (!pl || !pl.connected || pl.inClaireRoom !== 'none') continue;
        const d = Math.hypot(pl.x - candidate.x, pl.z - candidate.z);
        if (d < minPd) minPd = d;
      }
      if (minPd > bestMinPlayerDist) {
        bestMinPlayerDist = minPd;
        bestPt = candidate;
      }
    }
    thavel.x = bestPt.x;
    thavel.z = bestPt.z;
    thavel.lastCheckX = bestPt.x;
    thavel.lastCheckZ = bestPt.z;
  }

  private notifyNoise(x: number, z: number, radius: number, spawnVisualRing = false, source: 'player' | 'paper' | 'locker' | 'oreo' | 'self_rescue_miss' = 'player'): void {
    if (spawnVisualRing) {
      this.broadcastEvent({ type: 'noise_ring', x, z, color: source === 'oreo' ? 0x38bdf8 : 0x0ea5e9 });
    }
    const nav = getSharedNavGrid();
    const safePt = nav ? nav.findNearestClearPoint(x, z, ENEMY_RADIUS) : { x, z };
    for (const e of this.enemies) {
      if (!e.active || e.neutral || e.distractTimer > 0) continue;
      if (source === 'oreo' && e.id === 'circle') {
        const dOreo = Math.hypot(x - e.x, z - e.z);
        if (dOreo < 28) {
          e.distractTimer = 8.0;
          e.state = 'SEARCH';
          e.behaviorLabel = 'Танцует с Oreo!';
          e.sawPlayerSlot = null;
          e.actualMoveSpeed = 0;
          this.broadcastEvent({ type: 'toast', message: 'Miss Circle получила Oreo и пустилась в пляс (8с)!', duration: 3.0 });
          continue;
        }
      }
      const d = Math.hypot(x - e.x, z - e.z);
      const bellMult = this.schoolEvent.kind === 'bell' ? BELL_HEARING_MULT : 1.0;
      const effectiveRadius = radius * bellMult * e.hearingMult;
      if (d <= effectiveRadius && e.state !== 'CHASE') {
        e.state = 'INVESTIGATE';
        e.behaviorLabel = source === 'paper' ? 'Отвлечена бумагой' : 'На звук';
        e.targetPos = { x: safePt.x, z: safePt.z };
        e.path = nav ? nav.findPath(e.x, e.z, safePt.x, safePt.z) : [safePt];
        e.stateTimer = source === 'paper' ? 9.0 : 6.5;
        e.pauseTimer = 0;
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const nav = getSharedNavGrid();
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.ttl -= dt;
      if (pr.ttl <= 0) {
        if (pr.kind === 'smoke') {
          this.detonateSmokeCloud(pr.x, Math.max(0, pr.y - 0.14), pr.z);
        }
        this.projectiles.splice(i, 1);
        continue;
      }
      pr.vy -= 14.0 * dt;
      const nx = pr.x + pr.vx * dt;
      const ny = pr.y + pr.vy * dt;
      const nz = pr.z + pr.vz * dt;
      if (nav && nav.isWall(nx, nz)) {
        if (pr.kind === 'smoke') {
          this.detonateSmokeCloud(pr.x, 0, pr.z);
          this.projectiles.splice(i, 1);
          continue;
        }
        pr.vx *= -0.45;
        pr.vz *= -0.45;
      } else {
        pr.x = nx;
        pr.z = nz;
      }
      if (ny <= 0.14) {
        pr.y = 0.14;
        if (pr.kind === 'smoke') {
          this.detonateSmokeCloud(pr.x, 0, pr.z);
          this.projectiles.splice(i, 1);
          continue;
        }
        if (Math.abs(pr.vy) > 1.2 && pr.bounces < 2) {
          pr.vy = Math.abs(pr.vy) * 0.42;
          pr.vx *= 0.65;
          pr.vz *= 0.65;
          pr.bounces++;
          if (pr.bounces === 1) {
            if (pr.kind === 'oreo') {
              this.broadcastEvent({ type: 'sfx', sound: 'oreo_land', x: pr.x, z: pr.z });
              this.notifyNoise(pr.x, pr.z, 26, true, 'oreo');
            } else {
              this.broadcastEvent({ type: 'sfx', sound: 'paper_land', x: pr.x, z: pr.z });
              this.notifyNoise(pr.x, pr.z, 18.5, true, 'paper');
            }
          }
        } else {
          pr.vy = 0;
          pr.vx *= 0.85;
          pr.vz *= 0.85;
          if (pr.bounces === 0) {
            pr.bounces = 1;
            this.notifyNoise(pr.x, pr.z, pr.kind === 'oreo' ? 26 : 18.5, true, pr.kind === 'oreo' ? 'oreo' : 'paper');
          }
        }
      } else {
        pr.y = ny;
      }
    }
  }

  private detonateSmokeCloud(x: number, y: number, z: number): void {
    this.smokeClouds.push({
      id: `smc_${++this.smokeCloudCounter}`,
      x,
      y,
      z,
      radius: CHALK_SMOKE_RADIUS,
      timeLeft: CHALK_SMOKE_DURATION,
      maxTime: CHALK_SMOKE_DURATION,
    });
    this.smokeUsed += 1;
    this.broadcastEvent({ type: 'sfx', sound: 'chalk_smoke', x, z });
    this.broadcastEvent({ type: 'noise_ring', x, z, color: 0xf4f1ea });
  }

  private resolveCollision(nx: number, nz: number, ox: number, oz: number, radius: number, curY: number): { x: number; z: number } {
    const blockedByDetention = (x: number, z: number): boolean => {
      if (curY > 1.2) return false;
      for (const room of DETENTION_ROOM_LIST) {
        if (!this.detentionLocked[room.teacherId]) continue;
        if (isPointInBarrierRect(x, z, room.barrier, Math.max(0.18, radius * 0.65))) {
          return true;
        }
      }
      return false;
    };
    if (curY > 0.35) {
      if (isElevatedSpotWalkable(nx, nz, curY, radius * 0.6)) return { x: nx, z: nz };
      if (isElevatedSpotWalkable(nx, oz, curY, radius * 0.6)) return { x: nx, z: oz };
      if (isElevatedSpotWalkable(ox, nz, curY, radius * 0.6)) return { x: ox, z: nz };
      return { x: ox, z: oz };
    }
    const nav = getSharedNavGrid();
    if (!nav) {
      if (!blockedByDetention(nx, nz)) return { x: nx, z: nz };
      return { x: ox, z: oz };
    }
    if (nav.isClear(nx, nz, radius) && !blockedByDetention(nx, nz)) return { x: nx, z: nz };
    if (nav.isClear(nx, oz, radius) && !blockedByDetention(nx, oz)) return { x: nx, z: oz };
    if (nav.isClear(ox, nz, radius) && !blockedByDetention(ox, nz)) return { x: ox, z: nz };
    return { x: ox, z: oz };
  }

  private updateEnemiesAI(dt: number, connectedPlayers: ServerPlayer[]): void {
    const nav = getSharedNavGrid();
    for (const p of connectedPlayers) {
      p.hurtByChase = false;
      p.threatLevel = 0;
    }

    if (this.bloomieBlackoutTimer > 0) {
      this.bloomieBlackoutTimer = Math.max(0, this.bloomieBlackoutTimer - dt);
      if (this.bloomieBlackoutTimer <= 0) this.bloomieBlackoutWing = null;
    }

    for (const e of this.enemies) {
      if (!e.active) continue;

      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      e.attackAnim = Math.max(0, e.attackAnim - dt * 2.1);
      e.attackLungeCooldown = Math.max(0, e.attackLungeCooldown - dt);
      e.graceWarnCooldown = Math.max(0, e.graceWarnCooldown - dt);
      if (e.graceReactTimer > 0) {
        e.graceReactTimer = Math.max(0, e.graceReactTimer - dt);
        if (e.graceReactTimer === 0) e.graceMood = 'calm';
      }

      // Teacher carrying caught student directly to her classroom
      if (e.carryingSlot !== null && isDetentionTeacherId(e.id)) {
        const room = DETENTION_ROOMS[e.id];
        const captive = this.players[e.carryingSlot];
        if (!captive || !captive.connected || captive.posture !== 'carried' || captive.carriedByEnemyId !== e.id) {
          e.carryingSlot = null;
          e.carryTimer = 0;
        } else {
          e.carryTimer += dt;
          e.state = 'INVESTIGATE';
          e.behaviorLabel = `Несёт в «${room.shortName}»`;
          e.targetPos = { x: room.doorOutX, z: room.doorOutZ };
          e.pauseTimer = 0;
          e.actualMoveSpeed = this.moveEnemySteered(e, DETENTION_CARRY_SPEED, dt);
          const sinY = Math.sin(e.yaw);
          const cosY = Math.cos(e.yaw);
          captive.x = e.x + cosY * 0.42 + sinY * 0.25;
          captive.y = e.y;
          captive.z = e.z - sinY * 0.42 + cosY * 0.25;
          const distToDoor = Math.hypot(e.x - room.doorOutX, e.z - room.doorOutZ);
          if (distToDoor < 1.8 || e.carryTimer >= DETENTION_CARRY_MAX_SECONDS) {
            this.lockPlayerInDetention(e, captive);
          }
          continue;
        }
      }

      if (e.distractTimer > 0) {
        e.distractTimer = Math.max(0, e.distractTimer - dt);
        e.state = 'SEARCH';
        e.behaviorLabel = 'Танцует с Oreo!';
        e.sawPlayerSlot = null;
        e.actualMoveSpeed = 0;
        if (e.distractTimer <= 0) {
          e.state = 'PATROL';
          e.behaviorLabel = 'Патруль';
          e.path = [];
        }
        continue;
      }

      if (e.id === 'bloomie' && !e.neutral) {
        const wing = getWingAt(e.x, e.z);
        this.bloomieBlackoutTimer = 3.0;
        if (wing !== this.bloomieBlackoutWing) {
          this.bloomieBlackoutWing = wing;
          const anyInWing = connectedPlayers.some((pl) => pl.inClaireRoom === 'none' && getWingAt(pl.x, pl.z) === wing);
          if (anyInWing) {
            this.broadcastEvent({ type: 'sfx', sound: 'power_outage' });
            this.broadcastEvent({ type: 'toast', message: `Miss Bloomie отключила свет (${WING_NAMES[wing]})!`, duration: 3.0 });
          }
        }
      }

      if (e.id === 'thavel' && !e.neutral && e.state !== 'CHASE') {
        e.decoyCooldown -= dt;
        if (e.decoyCooldown <= 0) {
          e.decoyCooldown = 9.0 + Math.random() * 5.0;
          const near = connectedPlayers.some((pl) => pl.inClaireRoom === 'none' && Math.hypot(pl.x - e.x, pl.z - e.z) < 18);
          if (near) {
            this.broadcastEvent({ type: 'sfx', sound: 'decoy', x: e.x, z: e.z });
            e.behaviorLabel = 'Ложный звук';
          }
        }
      }

      let spottedSlot: PlayerSlot | null = null;
      let bestSpotDist = Infinity;

      if (!e.neutral) {
        for (const p of connectedPlayers) {
          if (p.inClaireRoom !== 'none' || p.claireEnterSeqTimer > 0) continue;
          const dist = Math.hypot(p.x - e.x, p.z - e.z);
          const isHidden = p.posture === 'hiding_locker' || p.posture === 'hiding_desk';
          const isDown =
            p.posture === 'downed' ||
            p.posture === 'carried' ||
            p.posture === 'detention' ||
            p.posture === 'eliminated';
          const baseRange = p.posture === 'crouching' ? e.baseVisionRange * 0.72 : e.baseVisionRange;
          const detectRange = p.flashlightOn ? baseRange * e.flashlightVisionMult : baseRange;
          const verticalBlocked = Math.abs(p.y - e.y) > 5.0;
          const smokeBlocked = isLineBlockedBySmoke(e.x, e.z, p.x, p.z, this.smokeClouds);
          const los =
            !verticalBlocked &&
            !smokeBlocked &&
            dist < detectRange &&
            (!nav || nav.hasLineOfSight(e.x, e.z, p.x, p.z));
          const angToPlayer = Math.atan2(p.x - e.x, p.z - e.z);
          const angDiff = Math.abs(normalizeAngle(angToPlayer - e.yaw));
          const coneHalf = e.personality === 'apex_predator' ? 1.28 : 1.15;
          const inCone = angDiff < coneHalf || dist < 3.6;

          const proximityThreat = clamp(1 - dist / 15, 0, 1);
          const tVal = e.state === 'CHASE' && e.sawPlayerSlot === p.slot ? Math.max(0.68, proximityThreat) : proximityThreat * (isHidden ? 0.55 : 0.85);
          if (tVal > p.threatLevel) p.threatLevel = tVal;
          if (e.state === 'CHASE' && e.sawPlayerSlot === p.slot) p.hurtByChase = true;

          if (!isHidden && !isDown && los && inCone && dist < bestSpotDist) {
            bestSpotDist = dist;
            spottedSlot = p.slot;
          }
        }

        if (spottedSlot !== null) {
          const sp = this.players[spottedSlot]!;
          if (e.state !== 'CHASE') {
            this.timesSpotted++;
            this.broadcastEvent({ type: 'sfx', sound: 'enemy_sig', param: e.id, x: e.x, z: e.z });
            if (e.personality === 'apex_predator' && bestSpotDist > 7.5 && e.pauseTimer <= 0) {
              e.pauseTimer = 0.52;
              e.behaviorLabel = 'Выслеживает!';
            }
          }
          e.state = 'CHASE';
          e.sawPlayerSlot = spottedSlot;
          e.rage = Math.min(1, e.rage + dt * (e.personality === 'perfectionist' ? 0.28 : 0.18));
          const pSpd = Math.hypot(sp.vx, sp.vz);
          if (pSpd > 0.35) {
            e.lastKnownDirX = sp.vx / pSpd;
            e.lastKnownDirZ = sp.vz / pSpd;
          }
          e.targetY = sp.y;
          e.targetPos = { x: sp.x, z: sp.z };
          e.stateTimer = e.personality === 'perfectionist' ? 4.8 : 4.2;
        } else {
          const rageFloor = e.angerLevel > 0 ? Math.min(0.85, e.angerLevel * 0.4) : 0;
          e.rage = Math.max(rageFloor, e.rage - dt * 0.08);
        }
      } else {
        // Miss Grace neutral reactions
        let nearestStudent: ServerPlayer | null = null;
        let nearestDist = 4.3;
        for (const p of connectedPlayers) {
          if (p.posture === 'hiding_locker' || p.posture === 'hiding_desk' || p.inClaireRoom !== 'none') continue;
          const d = Math.hypot(p.x - e.x, p.z - e.z);
          if (Math.abs(p.y - e.y) < 2.2 && d < nearestDist && (!nav || nav.hasLineOfSight(e.x, e.z, p.x, p.z))) {
            nearestDist = d;
            nearestStudent = p;
          }
        }
        if (nearestStudent) {
          if (e.personality === 'principal' && nearestStudent.sprinting && nearestStudent.moveSpeed > 4.0) {
            e.graceMood = 'annoyed';
            e.graceReactTimer = 2.4;
            e.behaviorLabel = 'Недовольна бегом';
            if (e.graceWarnCooldown <= 0) {
              this.broadcastEvent({ type: 'toast', message: 'Miss Grace недовольно хмурится: не бегайте по коридорам!', duration: 2.5 });
              e.graceWarnCooldown = 18;
            }
          }
          if (nearestDist < 2.8) {
            const lookYaw = Math.atan2(nearestStudent.x - e.x, nearestStudent.z - e.z);
            e.yaw += normalizeAngle(lookYaw - e.yaw) * Math.min(1, dt * 4.5);
            e.behaviorLabel =
              e.personality === 'principal' && e.graceMood === 'annoyed'
                ? 'Замечание'
                : getNeutralTeacherLabel(e.id);
            e.actualMoveSpeed = 0;
            continue;
          }
        }
      }

      let desiredSpeed = e.patrolSpeed;
      if (e.pauseTimer > 0) {
        e.pauseTimer = Math.max(0, e.pauseTimer - dt);
        desiredSpeed = 0;
        if (e.state === 'CHASE' && spottedSlot !== null) {
          const sp = this.players[spottedSlot]!;
          e.yaw += normalizeAngle(Math.atan2(sp.x - e.x, sp.z - e.z) - e.yaw) * Math.min(1, dt * 10);
        }
      } else if (e.state === 'CHASE') {
        const rageBoost = e.personality === 'perfectionist' ? e.rage * 0.48 : e.rage * 0.25;
        desiredSpeed = e.chaseSpeed + rageBoost;
        e.behaviorLabel = e.personality === 'perfectionist' && e.rage > 0.45 ? 'В ярости!' : 'Охота!';
        if (spottedSlot === null) {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'SEARCH';
            e.behaviorLabel = 'Ищет рядом';
            e.stateTimer = 3.0;
            e.searchScanPhase = 0;
          }
        }
      } else if (e.state === 'INVESTIGATE') {
        desiredSpeed = e.investigateSpeed;
        e.stateTimer -= dt;
        if (Math.hypot(e.targetPos.x - e.x, e.targetPos.z - e.z) < 0.85 || e.stateTimer <= 0) {
          e.state = 'SEARCH';
          e.behaviorLabel = 'Осматривается';
          e.stateTimer = 2.5;
          e.searchScanPhase = 0;
        }
      } else if (e.state === 'SEARCH') {
        desiredSpeed = 0;
        e.stateTimer -= dt;
        e.searchScanPhase += dt * 2.5;
        e.yaw += Math.sin(e.searchScanPhase) * dt * 2.0;
        if (e.stateTimer <= 0) {
          e.state = 'PATROL';
          e.behaviorLabel = 'Патруль';
          e.sawPlayerSlot = null;
          e.path = [];
        }
      } else {
        desiredSpeed = e.patrolSpeed;
        if (!e.neutral) {
          e.behaviorLabel = e.angerLevel >= 2 ? 'В БЕШЕНСТВЕ!' : e.angerLevel >= 1 ? 'Разъярена' : 'Патруль';
        } else if (e.graceReactTimer <= 0) {
          e.behaviorLabel = getNeutralTeacherLabel(e.id);
          e.graceMood = 'calm';
        }
        const wp = WAYPOINTS[e.patrolOrder[e.patrolIndex]];
        e.targetPos = { x: wp.x, z: wp.z };
        e.targetY = 0;
        if (Math.hypot(wp.x - e.x, wp.z - e.z) < 0.85) {
          e.patrolIndex = (e.patrolIndex + 1) % e.patrolOrder.length;
          e.path = [];
        }
      }

      if (desiredSpeed > 0) {
        e.actualMoveSpeed = this.moveEnemySteered(e, desiredSpeed, dt);
      } else {
        e.actualMoveSpeed = 0;
      }

      // Catch/Attack check
      if (!e.neutral && e.attackCooldown <= 0) {
        for (const p of connectedPlayers) {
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
          if (sameLevel && dist < 1.3 && (!nav || nav.hasLineOfSight(e.x, e.z, p.x, p.z))) {
            e.attackAnim = 1.0;
            const lethal = this.applyPlayerDamage(p, e.name, e.x, e.z, connectedPlayers.length > 1);
            if (!lethal) {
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
            p.detentionCount = MAX_DETENTION_ESCAPES;
            if (connectedPlayers.length <= 1) {
              this.triggerJumpscare(e.id, e.name, p.slot);
              return;
            }
            p.posture = 'eliminated';
            p.hidingId = null;
            p.activeEmote = null;
            p.emoteTime = 0;
            p.activeRescueQuizRoomId = null;
            p.activeRescueQuiz = null;
            e.state = 'SEARCH';
            e.pauseTimer = KILLER_HIT_RECOVERY_SECONDS;
            e.attackCooldown = KILLER_HIT_RECOVERY_SECONDS + 0.8;
            e.stateTimer = 2.6;
            this.broadcastEvent({ type: 'sfx', sound: 'jumpscare', param: e.id, x: p.x, z: p.z });
            this.broadcastEvent({
              type: 'toast',
              message: `${p.name} пойман(а) после 3 побегов! ${e.name} исключила игрока.`,
              duration: 4.0,
            });
            if (connectedPlayers.every((pl) => pl.posture === 'eliminated')) {
              this.triggerJumpscare(e.id, e.name, p.slot);
              return;
            }
          }
        }
      }
    }
  }

  private startTeacherCarry(e: ServerEnemy, p: ServerPlayer): void {
    if (!isDetentionTeacherId(e.id)) return;
    const room = DETENTION_ROOMS[e.id];
    p.detentionCount = Math.min(MAX_DETENTION_ESCAPES, p.detentionCount + 1);
    p.posture = 'carried';
    p.carriedByEnemyId = e.id;
    p.detentionRoomId = e.id;
    p.hidingId = null;
    p.activeEmote = null;
    p.emoteTime = 0;
    p.lockerPhase = 'none';
    p.lockerDoorOpen = false;
    p.flashlightOn = false;
    p.activeRescueQuizRoomId = null;
    p.activeRescueQuiz = null;
    p.heartRegenTimer = 0;
    p.regenBoostTimer = 0;
    p.invulnTimer = 2.0;

    e.carryingSlot = p.slot;
    e.carryTimer = 0;
    e.pauseTimer = 0;
    e.attackCooldown = 1.0;
    e.state = 'INVESTIGATE';
    e.behaviorLabel = `Несёт в «${room.shortName}»`;
    e.targetPos = { x: room.doorOutX, z: room.doorOutZ };
    e.path = [];
    e.repathTimer = 0;

    this.broadcastEvent({ type: 'sfx', sound: 'tape_rip', x: p.x, z: p.z });
    this.broadcastEvent({
      type: 'toast',
      message: `${e.name} схватила ${p.name}! Несёт в «${room.roomName}» (${p.detentionCount}/${MAX_DETENTION_ESCAPES})`,
      duration: 3.8,
    });
  }

  private lockPlayerInDetention(e: ServerEnemy, p: ServerPlayer): void {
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
    p.hearts = 1;
    p.invulnTimer = 1.2;
    p.stamina = Math.max(p.stamina, 75);
    p.staminaExhausted = false;

    e.carryingSlot = null;
    e.carryTimer = 0;
    e.attackAnim = 0.85;
    e.pauseTimer = 1.6;
    e.attackCooldown = 2.0;
    e.state = 'PATROL';
    e.behaviorLabel = 'Заперла дверь';
    e.patrolIndex = (e.patrolIndex + 1) % e.patrolOrder.length;
    const wp = WAYPOINTS[e.patrolOrder[e.patrolIndex]];
    e.targetPos = { x: wp.x, z: wp.z };
    e.path = [];

    this.broadcastEvent({ type: 'sfx', sound: 'door_lock', x: room.doorX, z: room.doorZ });
    const left = Math.max(0, MAX_DETENTION_ESCAPES - p.detentionCount);
    this.broadcastEvent({
      type: 'toast',
      message:
        left > 0
          ? `${e.name} заперла ${p.name} в «${room.roomName}»! Побегов осталось: ${left}.`
          : `${e.name} заперла ${p.name} в «${room.roomName}»! ПОСЛЕДНИЙ побег!`,
      duration: 4.5,
    });
  }

  private unlockDetentionDoor(
    roomId: DetentionTeacherId,
    _rescuer: ServerPlayer | null,
    method: 'key' | 'lockpick' | 'quiz',
  ): void {
    const room = DETENTION_ROOMS[roomId];
    this.detentionLocked[roomId] = false;
    this.broadcastEvent({ type: 'sfx', sound: 'door_unlock', x: room.doorX, z: room.doorZ });

    const freedNames: string[] = [];
    for (const pl of this.players) {
      if (!pl || !pl.connected) continue;
      if (pl.posture === 'detention' && pl.detentionRoomId === roomId) {
        pl.posture = 'normal';
        pl.detentionRoomId = null;
        pl.hearts = Math.max(pl.hearts, 1.5);
        pl.heartRegenTimer = HEART_REGEN_SECONDS;
        pl.regenBoostTimer = 10.0;
        pl.invulnTimer = HIT_INVULN_SECONDS + 1.0;
        pl.stamina = Math.max(pl.stamina, 90);
        pl.staminaExhausted = false;
        this.rescuesCount++;
        freedNames.push(pl.name);
      }
    }

    const methodText =
      method === 'key' ? 'ключом' : method === 'quiz' ? 'коротким тестом' : 'взломом замка';
    this.broadcastEvent({
      type: 'toast',
      message:
        freedNames.length > 0
          ? `Дверь «${room.roomName}» открыта ${methodText}! Свободны: ${freedNames.join(', ')}`
          : `Дверь «${room.roomName}» открыта ${methodText}!`,
      duration: 3.5,
    });
  }

  private applyPlayerDamage(p: ServerPlayer, attackerName: string, srcX: number, srcZ: number, _coopCanDown: boolean): boolean {
    if (
      p.invulnTimer > 0 ||
      p.posture === 'downed' ||
      p.posture === 'carried' ||
      p.posture === 'eliminated'
    ) {
      return false;
    }
    p.hearts = Math.max(0, p.hearts - 1);
    p.invulnTimer = HIT_INVULN_SECONDS;
    p.hitFlash = 1.0;
    p.heartRegenTimer = HEART_REGEN_SECONDS;
    p.regenBoostTimer = 0;

    this.broadcastEvent({ type: 'damage', slot: p.slot, byName: attackerName, srcX, srcZ });

    if (p.hearts <= 0) {
      return true;
    }
    return false;
  }

  private moveEnemySteered(e: ServerEnemy, speed: number, dt: number): number {
    const nav = getSharedNavGrid();
    const stairWp = getLibraryStairWaypoint(e.x, e.z, e.y, e.targetPos.x, e.targetPos.z, e.targetY);
    const goalX = stairWp ? stairWp.x : e.targetPos.x;
    const goalZ = stairWp ? stairWp.z : e.targetPos.z;

    e.repathTimer -= dt;
    if (e.repathTimer <= 0 || e.path.length === 0) {
      e.repathTimer = e.state === 'CHASE' ? 0.35 : 0.9;
      if (e.y > 0.35 || stairWp) {
        e.path = [{ x: goalX, z: goalZ }];
      } else if (nav) {
        e.path = nav.findPath(e.x, e.z, goalX, goalZ);
      } else {
        e.path = [{ x: goalX, z: goalZ }];
      }
    }

    let nextX = goalX;
    let nextZ = goalZ;
    if (e.path.length > 0) {
      while (e.path.length > 0 && Math.hypot(e.path[0].x - e.x, e.path[0].z - e.z) < 0.55) {
        e.path.shift();
      }
      if (e.path.length > 0) {
        nextX = e.path[0].x;
        nextZ = e.path[0].z;
      }
    }

    const dx = nextX - e.x;
    const dz = nextZ - e.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) return 0;

    const dirX = dx / dist;
    const dirZ = dz / dist;
    const step = speed * dt;
    const res = this.resolveCollision(e.x + dirX * step, e.z + dirZ * step, e.x, e.z, ENEMY_RADIUS, e.y);
    const moved = Math.hypot(res.x - e.x, res.z - e.z);
    e.x = res.x;
    e.z = res.z;
    e.y = sampleSchoolElevation(e.x, e.z, e.y).y;
    e.yaw += normalizeAngle(Math.atan2(dirX, dirZ) - e.yaw) * Math.min(1, dt * 8);

    e.stuckTimer += dt;
    if (e.stuckTimer >= 0.7) {
      const net = Math.hypot(e.x - e.lastCheckX, e.z - e.lastCheckZ);
      e.lastCheckX = e.x;
      e.lastCheckZ = e.z;
      e.stuckTimer = 0;
      if (net < 0.14) {
        e.stuckCount++;
        e.path = [];
        if (e.stuckCount >= 3) {
          e.stuckCount = 0;
          e.patrolIndex = (e.patrolIndex + 1) % e.patrolOrder.length;
          e.state = 'PATROL';
        }
      } else {
        e.stuckCount = 0;
      }
    }

    return moved / Math.max(0.001, dt);
  }

  private updateLoafs(dt: number, connectedPlayers: ServerPlayer[]): void {
    const nav = getSharedNavGrid();
    for (const lf of this.loafs) {
      lf.greetCooldown = Math.max(0, lf.greetCooldown - dt);
      lf.excitedTimer = Math.max(0, lf.excitedTimer - dt);

      for (const p of connectedPlayers) {
        if (p.inClaireRoom !== 'none' || p.posture === 'hiding_locker' || p.posture === 'hiding_desk') continue;
        if (Math.hypot(p.x - lf.x, p.z - lf.z) < 2.2 && lf.greetCooldown <= 0) {
          lf.excitedTimer = 1.65;
          lf.greetCooldown = 6.0;
          lf.pauseTimer = 0.75;
          lf.yaw = Math.atan2(p.x - lf.x, p.z - lf.z);
          break;
        }
      }

      if (lf.pauseTimer > 0) {
        lf.pauseTimer -= dt;
        if (lf.excitedTimer > 0) {
          lf.hopCycle = (lf.hopCycle + dt * lf.hopFreq * 1.45) % 1;
          lf.hopPhase += dt * lf.hopFreq * Math.PI * 2;
        }
        continue;
      }

      const wp = WAYPOINTS[lf.patrolOrder[lf.patrolIndex]];
      if (Math.hypot(wp.x - lf.x, wp.z - lf.z) < 0.95) {
        lf.patrolIndex = (lf.patrolIndex + 1) % lf.patrolOrder.length;
        lf.path = [];
      }

      lf.repathTimer -= dt;
      if (lf.repathTimer <= 0 || lf.path.length === 0) {
        lf.repathTimer = 1.1;
        lf.path = nav ? nav.findPath(lf.x, lf.z, wp.x, wp.z) : [{ x: wp.x, z: wp.z }];
      }

      let gx = wp.x;
      let gz = wp.z;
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
      lf.hopCycle = (lf.hopCycle + dt * lf.hopFreq) % 1;
      lf.hopPhase += dt * lf.hopFreq * Math.PI * 2;
      const airT = lf.hopCycle >= 0.2 && lf.hopCycle < 0.84 ? Math.sin(((lf.hopCycle - 0.2) / 0.64) * Math.PI) : 0;
      lf.hopHeight = airT * lf.hopHeightAmp;
      lf.squashY = 1 + airT * 0.14;

      if (dist > 0.12) {
        const dirX = dx / dist;
        const dirZ = dz / dist;
        const step = lf.baseSpeed * dt * 1.25;
        const res = this.resolveCollision(lf.x + dirX * step, lf.z + dirZ * step, lf.x, lf.z, LOAF_RADIUS, 0);
        lf.x = res.x;
        lf.z = res.z;
        lf.yaw += normalizeAngle(Math.atan2(dirX, dirZ) - lf.yaw) * Math.min(1, dt * 9);
      }

      lf.stuckTimer += dt;
      if (lf.stuckTimer >= 0.7) {
        if (Math.hypot(lf.x - lf.lastCheckX, lf.z - lf.lastCheckZ) < 0.12) {
          lf.stuckCount++;
          if (lf.stuckCount >= 2) {
            lf.stuckCount = 0;
            lf.patrolIndex = (lf.patrolIndex + 1) % lf.patrolOrder.length;
            lf.path = [];
          }
        } else {
          lf.stuckCount = 0;
        }
        lf.lastCheckX = lf.x;
        lf.lastCheckZ = lf.z;
        lf.stuckTimer = 0;
      }
    }
  }

  private updateClaireRoomAndAI(dt: number, connectedPlayers: ServerPlayer[]): void {
    const insidePlayers = connectedPlayers.filter((pl) => pl.inClaireRoom !== 'none');
    if (insidePlayers.length === 0) {
      if (this.claireIsDemon || this.claireTransformingTimer > 0) {
        this.claireIsDemon = false;
        this.claireTransformingTimer = 0;
        this.claireWarpTriggered = false;
        this.claireTargetSlot = null;
        this.claireAI.reset(true);
      }
      return;
    }

    for (const pl of insidePlayers) {
      if (pl.inClaireRoom === 'good' && !this.claireIsDemon && pl.claireTransitionTarget === 'none') {
        pl.claireStayTimer += dt;
        if (pl.claireStayTimer >= CLAIRE_MAX_STAY_SECONDS && this.claireTransformingTimer <= 0 && !this.claireWarpTriggered) {
          this.claireTransformingTimer = 1.45;
          this.claireTargetSlot = pl.slot;
          this.claireAI.onTransformStart();
          this.broadcastEvent({ type: 'sfx', sound: 'claire_transform', slot: pl.slot });
          this.broadcastEvent({ type: 'toast', message: 'Клэр потеряла терпение… БЕГИТЕ!', duration: 3.2 });
        }
      }
    }

    if (this.claireTransformingTimer > 0) {
      this.claireTransformingTimer = Math.max(0, this.claireTransformingTimer - dt);
      if (this.claireTransformingTimer <= 0.45 && !this.claireWarpTriggered) {
        this.claireWarpTriggered = true;
        for (const pl of insidePlayers) {
          if (pl.inClaireRoom === 'good') {
            pl.claireTransitionTarget = 'bad';
            pl.claireTransitionDoneAt = this.totalTime + 0.65;
            this.broadcastEvent({ type: 'claire_warp', slot: pl.slot, target: 'bad', kind: 'demon_warp' });
          }
        }
      }
    }

    let focus = insidePlayers[0];
    if (this.claireIsDemon) {
      let bestDist = Infinity;
      for (const pl of insidePlayers) {
        if (pl.inClaireRoom === 'bad' && pl.claireTransitionTarget === 'none') {
          const pd = Math.hypot(pl.x - this.clairePos.x, pl.z - this.clairePos.z);
          if (pd < bestDist) {
            bestDist = pd;
            focus = pl;
          }
        }
      }
      this.claireTargetSlot = focus.slot;
    }

    const dx = focus.x - this.clairePos.x;
    const dz = focus.z - this.clairePos.z;
    const dist = Math.hypot(dx, dz);
    const doorPos = this.claireIsDemon ? CLAIRE_BAD_DOOR_FALLBACK : CLAIRE_GOOD_DOOR_FALLBACK;
    const nearDoor = Math.hypot(focus.x - doorPos.x, focus.z - doorPos.z) < 9.5;
    const flashJustToggled = focus.flashlightOn !== focus.claireFlashlightPrev;
    focus.claireFlashlightPrev = focus.flashlightOn;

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
      playerShiningAtClaire: false,
      playerLookingAtClaire: true,
      playerNearDoor: nearDoor,
      playerHasOreo: focus.oreoPacks > 0,
      examsCollected: this.examsCollected,
      demonSeesPlayer: this.claireIsDemon && dist < 38,
      isTransforming: this.claireTransformingTimer > 0,
    });
    if (spoke) {
      this.broadcastEvent({ type: 'sfx', sound: 'claire_voice', param: this.claireIsDemon ? 1 : 0 });
    }

    this.claireAttackCooldown = Math.max(0, this.claireAttackCooldown - dt);
    this.clairePauseTimer = Math.max(0, this.clairePauseTimer - dt);
    this.claireAttackAnim = Math.max(0, this.claireAttackAnim - dt * 2.2);

    if (this.claireIsDemon && focus.inClaireRoom === 'bad' && focus.claireTransitionTarget === 'none') {
      const chaseSpeed = 5.45;
      if (this.clairePauseTimer > 0) {
        this.claireSpeed = 0;
      } else if (dist > 0.5) {
        this.clairePos.x += (dx / dist) * chaseSpeed * dt;
        this.clairePos.z += (dz / dist) * chaseSpeed * dt;
        const cl = clampToClaireRoomBounds(this.clairePos.x, this.clairePos.z, 2.5);
        this.clairePos.x = cl.x;
        this.clairePos.z = cl.z;
        this.claireSpeed = chaseSpeed;
      } else {
        this.claireSpeed = 0;
      }
      this.claireYaw = Math.atan2(dx, dz);

      if (this.claireAttackCooldown <= 0 && this.clairePauseTimer <= 0) {
        for (const pl of insidePlayers) {
          if (pl.inClaireRoom !== 'bad' || pl.claireTransitionTarget !== 'none' || pl.invulnTimer > 0) continue;
          if (Math.hypot(pl.x - this.clairePos.x, pl.z - this.clairePos.z) < 1.55) {
            this.claireAttackAnim = 1.0;
            this.clairePauseTimer = KILLER_HIT_RECOVERY_SECONDS;
            this.claireAttackCooldown = KILLER_HIT_RECOVERY_SECONDS + 0.6;
            const lethal = this.applyPlayerDamage(pl, 'Swap Claire', this.clairePos.x, this.clairePos.z, connectedPlayers.length > 1);
            if (lethal) {
              if (connectedPlayers.length <= 1 || connectedPlayers.every((cp) => cp.posture === 'downed')) {
                this.triggerJumpscare('claire', 'Swap Claire (Демон)', pl.slot);
                return;
              }
              this.broadcastEvent({ type: 'toast', message: `${pl.name} схвачен(а) Swap Claire!`, duration: 3.0 });
            }
            break;
          }
        }
      }
    } else if (!this.claireIsDemon && this.claireTransformingTimer <= 0) {
      this.claireYaw = Math.atan2(dx, dz);
    }
  }

  private getLocationLabelAt(x: number, z: number): string {
    for (const r of ROOM_LABELS) {
      if (Math.abs(x - r.x) <= r.w * 0.5 && Math.abs(z - r.z) <= r.d * 0.5) {
        return r.name.replace(/\n/g, ' ');
      }
    }
    for (const cam of CCTV_CAMERAS) {
      if (Math.hypot(x - cam.x, z - cam.z) < 10) return cam.label.replace(/^CAM \d+:\s*/, '');
    }
    return WING_NAMES[getWingAt(x, z)];
  }

  private buildGameStatePayload(): OnlineGameStatePayload {
    return {
      roomCode: this.code,
      phase: this.phase === 'lobby' ? 'playing' : this.phase,
      elapsedSeconds: this.elapsedSeconds,
      examsCollected: this.examsCollected,
      examsTotal: this.exams.length,
      gateUnlocked: this.gateUnlocked,
      rescuesCount: this.rescuesCount,
      timesSpotted: this.timesSpotted,
      batteriesCollected: this.batteriesCollected,
      bloomieBlackoutWing: this.bloomieBlackoutWing,
      bloomieBlackoutTimer: this.bloomieBlackoutTimer,
      jumpscareProgress: this.phase === 'jumpscare' ? clamp(this.jumpscareTimer / 2.3, 0, 1) : 0,
      jumpscareKillerId: this.jumpscareKillerId,
      jumpscareKillerName: this.jumpscareKillerName,
      jumpscareTargetSlot: this.jumpscareTargetSlot,
      players: this.players
        .filter((p): p is ServerPlayer => p !== null)
        .map(
          (p): NetPlayerState => ({
            slot: p.slot,
            name: p.name,
            characterId: p.characterId,
            connected: p.connected,
            x: p.x,
            y: p.y,
            z: p.z,
            yaw: p.yaw,
            pitch: p.pitch,
            vx: p.vx,
            vz: p.vz,
            moveSpeed: p.moveSpeed,
            sprinting: p.sprinting,
            flashlightOn: p.flashlightOn,
            battery: p.battery,
            stamina: p.stamina,
            staminaExhausted: p.staminaExhausted,
            paperBalls: p.paperBalls,
            oreoPacks: p.oreoPacks,
            smokeBombs: p.smokeBombs,
            posture: p.posture,
            hidingId: p.hidingId,
            lockerPhase: p.lockerPhase,
            lockerDoorOpen: p.lockerDoorOpen,
            hearts: p.hearts,
            maxHearts: p.maxHearts,
            heartRegenTimer: p.heartRegenTimer,
            regenBoostTimer: p.regenBoostTimer,
            invulnTimer: p.invulnTimer,
            hitFlash: p.hitFlash,
            downedTimer: p.downedTimer,
            rescueProgress: p.rescueProgress,
            detentionCount: p.detentionCount,
            detentionRoomId: p.detentionRoomId,
            carriedByEnemyId: p.carriedByEnemyId,
            keys: p.keys,
            inClaireRoom: p.inClaireRoom,
            claireStayTimer: p.claireStayTimer,
            claireEnterSeqTimer: p.claireEnterSeqTimer,
            hurtByChase: p.hurtByChase,
            threatLevel: p.threatLevel,
            interactAnim: p.interactAnim,
            activeEmote: p.activeEmote,
            emoteTime: p.emoteTime,
          }),
        ),
      enemies: this.enemies.map(
        (e): NetEnemyState => ({
          id: e.id,
          name: e.name,
          initial: e.initial,
          active: e.active,
          neutral: e.neutral,
          state: e.state,
          behaviorLabel: e.behaviorLabel,
          angerLevel: e.angerLevel,
          x: e.x,
          y: e.y,
          z: e.z,
          yaw: e.yaw,
          actualMoveSpeed: e.actualMoveSpeed,
          attackAnim: e.attackAnim,
          rage: e.rage,
          graceMood: e.graceMood,
          distractTimer: e.distractTimer,
        }),
      ),
      loafs: this.loafs.map(
        (lf): NetLoafState => ({
          id: lf.id,
          x: lf.x,
          z: lf.z,
          yaw: lf.yaw,
          hopPhase: lf.hopPhase,
          hopHeight: lf.hopHeight,
          squashY: lf.squashY,
          excitedTimer: lf.excitedTimer,
          isMoving: lf.pauseTimer <= 0,
        }),
      ),
      exams: this.exams.map((ex) => ({
        id: ex.id,
        x: ex.x,
        z: ex.z,
        roomLabel: ex.roomLabel,
        deskY: ex.deskY,
        subject: ex.subject,
        collected: ex.collected,
        cooldown: ex.cooldown,
        busyBySlot: ex.busyBySlot,
      })),
      batteries: this.batteries,
      paperPickups: this.paperPickups,
      oreoPickups: this.oreoPickups,
      smokePickups: this.smokePickups,
      smokeClouds: this.smokeClouds,
      smokeUsed: this.smokeUsed,
      breakersReset: this.breakersReset,
      schoolEvent: {
        kind: this.schoolEvent.kind,
        wing: this.schoolEvent.wing,
        timeLeft: this.schoolEvent.timeLeft,
        maxTime: this.schoolEvent.maxTime,
      },
      keyPickups: this.keyPickups,
      detentionRooms: DETENTION_ROOM_LIST.map((r): DetentionRoomHudState => ({
        teacherId: r.teacherId,
        roomName: r.roomName,
        teacherName: r.teacherName,
        doorX: r.doorX,
        doorZ: r.doorZ,
        locked: this.detentionLocked[r.teacherId],
        detainedSlots: this.players
          .filter(
            (pl): pl is ServerPlayer =>
              pl !== null &&
              pl.connected &&
              pl.posture === 'detention' &&
              pl.detentionRoomId === r.teacherId,
          )
          .map((pl) => pl.slot),
      })),
      gateSwitches: this.gateSwitches,
      cctvPings: this.cctvPings,
      projectiles: this.projectiles.map(
        (pr): NetProjectileState => ({
          id: pr.id,
          kind: pr.kind,
          x: pr.x,
          y: pr.y,
          z: pr.z,
          vx: pr.vx,
          vy: pr.vy,
          vz: pr.vz,
        }),
      ),
      doorLocks: [],
      claire: {
        isDemon: this.claireIsDemon,
        transformingTimer: this.claireTransformingTimer,
        x: this.clairePos.x,
        y: this.clairePos.y,
        z: this.clairePos.z,
        yaw: this.claireYaw,
        speed: this.claireSpeed,
        attackAnim: this.claireAttackAnim,
        mood: this.claireAI.mood,
        eye: this.claireAI.eye,
        mouth: this.claireAI.mouth,
        speech: this.claireAI.speech,
        thought: this.claireAI.thought,
      } satisfies NetClaireState,
      activeQuiz: null,
      pausedByQuiz: this.getActivePausedQuiz(),
    };
  }
}

export class RoomManager {
  private rooms = new Map<string, GameRoom>();
  private sessions = new Map<WebSocket, ClientSession>();

  constructor() {
    getSharedNavGrid();
    // Global 20 Hz simulation tick across all active rooms
    setInterval(() => {
      const now = Date.now();
      for (const [code, room] of this.rooms.entries()) {
        if (room.phase === 'playing' || room.phase === 'jumpscare') {
          room.tick(0.05);
        }
        // Clean up empty abandoned rooms after 45s
        if (room.getConnectedCount() === 0 && now - room.lastActivityAt > 45_000) {
          this.rooms.delete(code);
        }
      }
    }, 50);
  }

  public getPublicRooms(): RoomSummary[] {
    const out: RoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (room.isPublic && room.getConnectedCount() > 0 && room.phase === 'lobby' && room.getConnectedCount() < MAX_PLAYERS) {
        out.push(room.toSummary());
      }
    }
    return out;
  }

  private generateUniqueCode(): string {
    for (let attempt = 0; attempt < 24; attempt++) {
      let code = '';
      for (let i = 0; i < 5; i++) {
        code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return String(Date.now()).slice(-5);
  }

  public handleConnection(ws: WebSocket): void {
    const sendErr = (message: string, code?: string) => {
      if (ws.readyState === 1) {
        ws.send(JSON.stringify({ type: 'error', message, code } satisfies ServerToClientMessage));
      }
    };

    ws.on('message', (rawBuf) => {
      let msg: ClientToServerMessage;
      try {
        const str = typeof rawBuf === 'string' ? rawBuf : rawBuf.toString('utf8');
        if (str.length > 8192) {
          sendErr('Слишком большое сообщение');
          return;
        }
        msg = JSON.parse(str) as ClientToServerMessage;
      } catch {
        sendErr('Неверный формат сообщения');
        return;
      }

      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

      // Basic rate-limiting per socket (max 90 messages per 1000ms)
      const existingSession = this.sessions.get(ws);
      if (existingSession) {
        const now = Date.now();
        if (now - existingSession.msgWindowStart > 1000) {
          existingSession.msgWindowStart = now;
          existingSession.msgCount = 1;
        } else {
          existingSession.msgCount++;
          if (existingSession.msgCount > 90) return;
        }
      }

      if (msg.type === 'list_rooms') {
        if (ws.readyState === 1) {
          ws.send(JSON.stringify({ type: 'rooms_list', rooms: this.getPublicRooms() } satisfies ServerToClientMessage));
        }
        return;
      }

      if (msg.type === 'create_room') {
        this.detachSocket(ws, true);
        const code = this.generateUniqueCode();
        const isPublic = msg.isPublic !== false;
        const room = new GameRoom(code, isPublic);
        const player = room.addPlayer(ws, msg.name, msg.characterId);
        if (!player) {
          sendErr('Не удалось создать комнату');
          return;
        }
        this.rooms.set(code, room);
        this.sessions.set(ws, {
          roomCode: code,
          slot: player.slot,
          token: player.token,
          msgWindowStart: Date.now(),
          msgCount: 1,
        });
        room.sendTo(ws, {
          type: 'room_joined',
          code,
          mySlot: player.slot,
          playerToken: player.token,
          lobby: room.toLobbyState(player.slot),
        });
        return;
      }

      if (msg.type === 'join_room') {
        if (!isValidRoomCode(msg.code)) {
          sendErr('Некорректный код комнаты');
          return;
        }
        const code = msg.code.toUpperCase();
        const room = this.rooms.get(code);
        if (!room) {
          sendErr(`Комната ${code} не найдена`);
          return;
        }
        if (room.phase !== 'lobby') {
          sendErr('Матч в этой комнате уже идёт');
          return;
        }
        this.detachSocket(ws, true);
        const player = room.addPlayer(ws, msg.name, msg.characterId);
        if (!player) {
          sendErr('Комната заполнена (максимум 4 игрока)');
          return;
        }
        this.sessions.set(ws, {
          roomCode: code,
          slot: player.slot,
          token: player.token,
          msgWindowStart: Date.now(),
          msgCount: 1,
        });
        room.sendTo(ws, {
          type: 'room_joined',
          code,
          mySlot: player.slot,
          playerToken: player.token,
          lobby: room.toLobbyState(player.slot),
        });
        room.broadcastLobby();
        return;
      }

      if (msg.type === 'reconnect_room') {
        if (!isValidRoomCode(msg.code) || typeof msg.token !== 'string') {
          sendErr('Неверные данные переподключения');
          return;
        }
        const code = msg.code.toUpperCase();
        const room = this.rooms.get(code);
        if (!room) {
          sendErr('Комната больше не существует');
          return;
        }
        const target = room.players.find((p) => p !== null && p.token === msg.token);
        if (!target) {
          sendErr('Сессия игрока не найдена');
          return;
        }
        target.ws = ws;
        target.connected = true;
        target.lastSeenAt = Date.now();
        this.sessions.set(ws, {
          roomCode: code,
          slot: target.slot,
          token: target.token,
          msgWindowStart: Date.now(),
          msgCount: 1,
        });
        room.sendTo(ws, {
          type: 'room_joined',
          code,
          mySlot: target.slot,
          playerToken: target.token,
          lobby: room.toLobbyState(target.slot),
        });
        room.broadcastLobby();
        if (room.phase !== 'lobby') {
          room.broadcastState('game_started');
        }
        return;
      }

      const session = this.sessions.get(ws);
      if (!session) {
        sendErr('Вы не подключены к комнате');
        return;
      }
      const room = this.rooms.get(session.roomCode);
      if (!room) {
        this.sessions.delete(ws);
        sendErr('Комната закрыта');
        return;
      }
      const player = room.players[session.slot];
      if (!player || player.token !== session.token) {
        sendErr('Ошибка авторизации игрока');
        return;
      }

      if (msg.type === 'leave_room') {
        this.detachSocket(ws, true);
        return;
      }

      if (msg.type === 'update_profile') {
        if (room.phase !== 'lobby') return;
        if (typeof msg.name === 'string') {
          player.name = sanitizePlayerName(msg.name, player.slot);
        }
        if (msg.characterId !== undefined) {
          player.characterId = sanitizeCharacterId(msg.characterId);
        }
        room.lastActivityAt = Date.now();
        room.broadcastLobby();
        return;
      }

      if (msg.type === 'set_ready') {
        if (room.phase !== 'lobby') return;
        player.ready = Boolean(msg.ready) || player.slot === room.hostSlot;
        room.lastActivityAt = Date.now();
        room.broadcastLobby();
        return;
      }

      if (msg.type === 'start_game' || msg.type === 'restart_game') {
        if (player.slot !== room.hostSlot) {
          sendErr('Только хост может запустить матч');
          return;
        }
        room.startGame();
        return;
      }

      if (msg.type === 'return_to_lobby') {
        if (player.slot !== room.hostSlot) {
          sendErr('Только хост может вернуть в лобби');
          return;
        }
        room.returnToLobby();
        return;
      }

      if (msg.type === 'player_state') {
        room.handlePlayerState(player.slot, msg);
        return;
      }

      if (msg.type === 'player_action') {
        room.handlePlayerAction(player.slot, msg.action);
        return;
      }
    });

    ws.on('close', () => {
      this.detachSocket(ws, false);
    });
  }

  private detachSocket(ws: WebSocket, permanent: boolean): void {
    const session = this.sessions.get(ws);
    if (!session) return;
    this.sessions.delete(ws);
    const room = this.rooms.get(session.roomCode);
    if (!room) return;
    room.removePlayer(session.slot, permanent);
    if (room.getOccupiedCount() === 0) {
      this.rooms.delete(session.roomCode);
    }
  }
}

import type { EmoteId } from './emotes';
export type { EmoteId } from './emotes';
import type { EventWingId, SchoolEventKind, SmokeCloudState } from './schoolEvents';
export type { EventWingId, SchoolEventKind, SmokeCloudState } from './schoolEvents';

export type GameMode = '1p' | '2p' | 'online';
export type MapId = 'school' | 'danger_forest';
export type PlayerSlot = 0 | 1 | 2 | 3;
export const MAX_PLAYERS = 4;

export type SplitOrientation = 'horizontal' | 'vertical';
export type GamePhase = 'menu' | 'playing' | 'paused' | 'jumpscare' | 'victory' | 'gameover';
export type TabletMode = 'map' | 'cctv';

export type EnemyId = 'circle' | 'bloomie' | 'thavel' | 'grace' | 'claire';
export type EnemyState = 'PATROL' | 'INVESTIGATE' | 'CHASE' | 'SEARCH';
export type ExamSubject = 'math' | 'science' | 'literature';

export type CharacterId = 'abbie' | 'bubble' | 'zip';
export type CameraViewMode = '1p' | '3p';

export type PlayerPosture =
  | 'normal'
  | 'crouching'
  | 'hiding_locker'
  | 'hiding_desk'
  | 'downed'
  | 'carried'
  | 'detention'
  | 'eliminated';
export type LockerAnimPhase = 'none' | 'entering' | 'inside' | 'exiting';

export type InputDeviceKind = 'keyboard' | 'xbox' | 'ps4' | 'gamepad';

export interface ConnectedPadInfo {
  index: number;
  id: string;
  label: string;
  kind: InputDeviceKind;
}

export interface PlayerDeviceStatus {
  slot: 0 | 1;
  label: string;
  kind: InputDeviceKind;
  padIndex: number | null;
}

export interface Rect2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WallSegment {
  x: number;
  z: number;
  w: number;
  d: number;
  h?: number;
  style?: 'ruled' | 'cardboard' | 'courtyard' | 'locker_backing' | 'gate_post';
  label?: string;
}

export interface LockerDef {
  id: string;
  x: number;
  z: number;
  facingYaw: number;
  width: number;
  depth: number;
  colorTint: number;
}

export interface DeskDef {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  facingYaw: number;
  hideable: boolean;
  isTeacher?: boolean;
}

export interface ExamDef {
  id: string;
  x: number;
  z: number;
  roomLabel: string;
  deskY: number;
  subject: ExamSubject;
}

export interface BatteryDef {
  id: string;
  x: number;
  z: number;
  y: number;
}

export interface PaperPickupDef {
  id: string;
  x: number;
  z: number;
  y: number;
}

export interface OreoPickupDef {
  id: string;
  x: number;
  z: number;
  y: number;
  roomLabel: string;
}

export interface CctvCameraDef {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  baseYaw: number;
  pitch: number;
  panAmplitude: number;
  panSpeed: number;
}

export interface ChalkboardDef {
  x: number;
  z: number;
  y: number;
  w: number;
  h: number;
  rotY: number;
  title: string;
  formula: string;
  gradeMark?: string;
}

export interface RoomLabelDef {
  id: string;
  name: string;
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface WaypointNode {
  id: number;
  x: number;
  z: number;
  neighbors: number[];
}

export interface InteractionPrompt {
  keyBadge: string;
  text: string;
  accent: 'cyan' | 'yellow' | 'red' | 'white';
  holdProgress?: number;
}

export interface EnemyHudPoint {
  id: EnemyId;
  name: string;
  initial: string;
  active: boolean;
  neutral?: boolean;
  state: EnemyState;
  behaviorLabel?: string;
  angerLevel?: number;
  x: number;
  z: number;
  yaw: number;
}

export type ExamMiniGameKind =
  | 'math_find_error'
  | 'math_compass_angle'
  | 'math_compare_reflex'
  | 'science_pour_flask'
  | 'science_connect_wires'
  | 'science_balance_scale'
  | 'lit_order_strips'
  | 'lit_odd_word'
  | 'lit_ink_blot';

export type QuizPageCondition = 0 | 1 | 2;

export type ExamMiniGamePayload =
  | {
      kind: 'math_find_error';
      prompt: string;
      lines: string[];
    }
  | {
      kind: 'math_compass_angle';
      prompt: string;
      targetAngle: number;
      tolerance: number;
    }
  | {
      kind: 'math_compare_reflex';
      prompt: string;
      leftExpr: string;
      rightExpr: string;
    }
  | {
      kind: 'science_pour_flask';
      prompt: string;
      targetMin: number;
      targetMax: number;
      fillSpeed: number;
    }
  | {
      kind: 'science_connect_wires';
      prompt: string;
      nodes: Array<{ id: string; pairKey: string; label: string; color: string; x: number; y: number }>;
    }
  | {
      kind: 'science_balance_scale';
      prompt: string;
      objectLabel: string;
      targetWeight: number;
      weights: [number, number, number];
    }
  | {
      kind: 'lit_order_strips';
      prompt: string;
      strips: string[];
    }
  | {
      kind: 'lit_odd_word';
      prompt: string;
      tokens: string[];
    }
  | {
      kind: 'lit_ink_blot';
      prompt: string;
      before: string;
      after: string;
      hintPeek: string;
      choices: string[];
    };

export interface ExamQuizSubmission {
  kind: ExamMiniGameKind;
  index?: number;
  indices?: number[];
  angle?: number;
  level?: number;
  comparison?: '<' | '=' | '>';
  totalWeight?: number;
  connections?: Array<[string, string]>;
  crossed?: boolean;
  letter?: string;
}

export interface PausedByQuizInfo {
  slot: PlayerSlot;
  name: string;
  subject: ExamSubject;
  roomLabel: string;
}

export interface ExamQuizState {
  examId: string;
  roomLabel: string;
  subject: ExamSubject;
  miniGameKind: ExamMiniGameKind;
  pageCondition: QuizPageCondition;
  blotCorner: 'none' | 'top_right' | 'bottom_left';
  tiltDeg: number;
  payload: ExamMiniGamePayload;
  timeLeft: number;
  maxTime: number;
  failedReason?: 'wrong' | 'timeout' | null;
  failedFlash?: number;
  failedMarkLabel?: string;
  question: string;
  options: [string, string, string];
  selectedIndex: number;
  cursorMoved: boolean;
  quizKind?: 'exam' | 'detention_rescue';
  rescueRoomId?: 'circle' | 'bloomie' | 'thavel';
}

export type SkillCheckPhase = 'waiting' | 'spinning' | 'feedback';
export type SkillCheckResult = 'none' | 'good' | 'great' | 'miss';

export interface DownedSkillCheckState {
  phase: SkillCheckPhase;
  needleAngle: number;
  zoneStart: number;
  zoneSize: number;
  greatZoneSize: number;
  progress: number;
  hitsDone: number;
  lastResult: SkillCheckResult;
}

export interface TeammateHudInfo {
  slot: PlayerSlot;
  name: string;
  characterId: CharacterId;
  connected: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hearts: number;
  maxHearts: number;
  posture: PlayerPosture;
  downedTimer: number;
  rescueProgress: number;
  detentionCount: number;
  detentionRoomId: 'circle' | 'bloomie' | 'thavel' | null;
  inClaireRoom: 'none' | 'good' | 'bad';
}

export interface DetentionRoomHudState {
  teacherId: 'circle' | 'bloomie' | 'thavel';
  roomName: string;
  teacherName: string;
  doorX: number;
  doorZ: number;
  locked: boolean;
  detainedSlots: PlayerSlot[];
}

export interface KeyRadarPoint {
  id: string;
  x: number;
  z: number;
  collected: boolean;
  roomLabel: string;
}

export interface PlayerHudSnapshot {
  slot: PlayerSlot;
  name?: string;
  characterId: CharacterId;
  deviceKind: InputDeviceKind;
  padIndex?: number | null;
  x: number;
  z: number;
  yaw: number;
  stamina: number;
  staminaExhausted: boolean;
  battery: number;
  flashlightOn: boolean;
  paperBalls: number;
  paperBallsMax: number;
  oreoPacks: number;
  smokeBombs: number;
  inSmoke: boolean;
  inBlackout: boolean;
  posture: PlayerPosture;
  lockerSlatsAlpha: number;
  tabletOpen: boolean;
  tabletMode: TabletMode;
  cctvIndex: number;
  cctvLabel: string;
  cctvEnemyDetected: boolean;
  cctvDetectedNames: string[];
  cctvThavelGlitch: number;
  downedTimer: number;
  rescueProgress: number;
  detentionCount: number;
  maxDetentionEscapes: number;
  detentionRoomId: 'circle' | 'bloomie' | 'thavel' | null;
  detentionRoomName: string | null;
  carriedByEnemyName: string | null;
  keys: number;
  doorLockpickActive: boolean;
  downedSkillCheck: DownedSkillCheckState | null;
  threatLevel: number;
  nearestEnemyName: string;
  enemyVisible: boolean;
  enemyDist: number;
  prompt: InteractionPrompt | null;
  examQuiz: ExamQuizState | null;
  hitFlash: number;
  hearts: number;
  maxHearts: number;
  heartRegenTimer: number;
  heartRegenMax: number;
  regenBoostTimer: number;
  hurtByChase: boolean;
  noiseLevel: number;
  inClaireRoom: 'none' | 'good' | 'bad';
  claireTimeLeft: number;
  claireMaxTime: number;
  claireDemon: boolean;
  claireMood: string;
  claireSpeech: string | null;
  claireThought: string | null;
  claireTransitionAlpha: number;
  claireTransitionKind: 'enter' | 'exit' | 'demon_warp' | null;
  emoteWheelOpen: boolean;
  emoteWheelHoverIndex: number | null;
  activeEmote: EmoteId | null;
}

export interface ExamRadarPoint {
  id: string;
  x: number;
  z: number;
  collected: boolean;
  roomLabel: string;
  subject: ExamSubject;
}

export interface CctvPing {
  id: string;
  enemyId: EnemyId;
  enemyName: string;
  initial: string;
  x: number;
  z: number;
  locationLabel: string;
  bySlot: PlayerSlot;
  timeLeft: number;
  maxTime: number;
}

export interface GateSwitchHudState {
  id: 'left' | 'right';
  label: string;
  x: number;
  z: number;
  active: boolean;
  progress: number;
  latchRemaining: number;
}

export interface GameHudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  mapId: MapId;
  splitOrientation: SplitOrientation;
  selectedCharacters: [CharacterId, CharacterId];
  cameraView: CameraViewMode;
  examsCollected: number;
  examsTotal: number;
  gateUnlocked: boolean;
  gateSwitches: GateSwitchHudState[];
  cctvPings: CctvPing[];
  elapsedSeconds: number;
  enemyState: EnemyState; // highest-alert state across active enemies
  enemies: EnemyHudPoint[];
  pointerLocked: boolean;
  players: PlayerHudSnapshot[];
  teammates: TeammateHudInfo[];
  mySlot: PlayerSlot;
  isOnlineHost: boolean;
  onlineRoomCode: string | null;
  exams: ExamRadarPoint[];
  detentionRooms: DetentionRoomHudState[];
  keysOnMap: KeyRadarPoint[];
  rescuesCount: number;
  timesSpotted: number;
  batteriesCollected: number;
  smokeUsed: number;
  breakersReset: number;
  schoolEvent: {
    kind: SchoolEventKind;
    wing: EventWingId | null;
    wingLabel: string | null;
    timeLeft: number;
    maxTime: number;
    breakerX?: number;
    breakerZ?: number;
    breakerLabel?: string;
  };
  jumpscareProgress: number;
  jumpscareKillerName: string;
  jumpscareKillerId: EnemyId;
  toastMessage: string | null;
  devices: [PlayerDeviceStatus, PlayerDeviceStatus];
  connectedPads: ConnectedPadInfo[];
  muted: boolean;
  pausedByQuiz?: PausedByQuizInfo | null;
  mapLoaded?: boolean;
  forestLoaded?: boolean;
  fps?: number;
}

// =========================================================================
// Online Multiplayer Protocol Types (Authoritative Express + WebSocket)
// =========================================================================

export interface LobbyPlayerInfo {
  slot: PlayerSlot;
  name: string;
  characterId: CharacterId;
  ready: boolean;
  connected: boolean;
  isHost: boolean;
}

export interface RoomSummary {
  code: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  phase: 'lobby' | 'playing';
  isPublic: boolean;
}

export interface OnlineLobbyState {
  code: string;
  isPublic: boolean;
  phase: 'lobby' | 'playing' | 'jumpscare' | 'victory' | 'gameover';
  hostSlot: PlayerSlot;
  mySlot: PlayerSlot;
  players: LobbyPlayerInfo[];
}

export interface NetPlayerState {
  slot: PlayerSlot;
  name: string;
  characterId: CharacterId;
  connected: boolean;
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
  paperBalls: number;
  oreoPacks: number;
  smokeBombs?: number;
  posture: PlayerPosture;
  hidingId: string | null;
  lockerPhase?: LockerAnimPhase;
  lockerDoorOpen?: boolean;
  hearts: number;
  maxHearts: number;
  heartRegenTimer: number;
  regenBoostTimer: number;
  invulnTimer: number;
  hitFlash: number;
  downedTimer: number;
  rescueProgress: number;
  detentionCount?: number;
  detentionRoomId?: 'circle' | 'bloomie' | 'thavel' | null;
  carriedByEnemyId?: 'circle' | 'bloomie' | 'thavel' | null;
  keys?: number;
  inClaireRoom: 'none' | 'good' | 'bad';
  claireStayTimer: number;
  claireEnterSeqTimer: number;
  hurtByChase: boolean;
  threatLevel: number;
  interactAnim: number;
  activeEmote?: EmoteId | null;
  emoteTime?: number;
}

export interface NetEnemyState {
  id: EnemyId;
  name: string;
  initial: string;
  active: boolean;
  neutral: boolean;
  state: EnemyState;
  behaviorLabel: string;
  angerLevel: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  actualMoveSpeed: number;
  attackAnim: number;
  rage: number;
  graceMood: string;
  distractTimer: number;
}

export interface NetLoafState {
  id: 'circle_loaf' | 'thavel_loaf' | 'bloomie_loaf';
  x: number;
  z: number;
  yaw: number;
  hopPhase: number;
  hopHeight: number;
  squashY: number;
  excitedTimer: number;
  isMoving: boolean;
}

export interface NetProjectileState {
  id: string;
  kind: 'paper' | 'oreo' | 'smoke';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export interface NetDoorLockState {
  doorIndex: number;
  remaining: number;
}

export interface NetClaireState {
  isDemon: boolean;
  transformingTimer: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  attackAnim: number;
  mood: string;
  eye: string;
  mouth: string;
  speech: string | null;
  thought: string | null;
}

export interface OnlineGameStatePayload {
  roomCode: string;
  phase: 'playing' | 'jumpscare' | 'victory' | 'gameover';
  elapsedSeconds: number;
  examsCollected: number;
  examsTotal: number;
  gateUnlocked: boolean;
  rescuesCount: number;
  timesSpotted: number;
  batteriesCollected: number;
  bloomieBlackoutWing: string | null;
  bloomieBlackoutTimer: number;
  jumpscareProgress: number;
  jumpscareKillerId: EnemyId;
  jumpscareKillerName: string;
  jumpscareTargetSlot: PlayerSlot;
  players: NetPlayerState[];
  enemies: NetEnemyState[];
  loafs: NetLoafState[];
  exams: Array<{ id: string; x: number; z: number; roomLabel: string; deskY: number; subject: ExamSubject; collected: boolean; cooldown: number; busyBySlot: PlayerSlot | null }>;
  batteries: Array<{ id: string; x: number; z: number; y: number; collected: boolean }>;
  paperPickups: Array<{ id: string; x: number; z: number; y: number; collected: boolean }>;
  oreoPickups: Array<{ id: string; x: number; z: number; y: number; roomLabel: string; collected: boolean }>;
  smokePickups?: Array<{ id: string; x: number; z: number; y: number; roomLabel: string; collected: boolean }>;
  smokeClouds?: SmokeCloudState[];
  smokeUsed?: number;
  breakersReset?: number;
  schoolEvent?: {
    kind: SchoolEventKind;
    wing: EventWingId | null;
    timeLeft: number;
    maxTime: number;
  };
  keyPickups?: Array<{ id: string; x: number; z: number; y: number; roomLabel: string; collected: boolean }>;
  detentionRooms?: DetentionRoomHudState[];
  gateSwitches: GateSwitchHudState[];
  cctvPings: CctvPing[];
  projectiles: NetProjectileState[];
  doorLocks: NetDoorLockState[];
  claire: NetClaireState;
  activeQuiz: {
    slot: PlayerSlot;
    quiz: ExamQuizState;
  } | null;
  pausedByQuiz?: PausedByQuizInfo | null;
}

export type OnlineGameEvent =
  | { type: 'toast'; message: string; duration?: number }
  | { type: 'sfx'; sound: string; x?: number; z?: number; slot?: PlayerSlot; param?: string | number }
  | { type: 'noise_ring'; x: number; z: number; color: number }
  | { type: 'damage'; slot: PlayerSlot; byName: string; srcX: number; srcZ: number }
  | { type: 'quiz_opened'; slot: PlayerSlot; quiz: ExamQuizState }
  | { type: 'quiz_closed'; slot: PlayerSlot; correct: boolean }
  | { type: 'claire_warp'; slot: PlayerSlot; target: 'good' | 'bad' | 'none'; kind: 'enter' | 'exit' | 'demon_warp' };

export type ClientToServerMessage =
  | { type: 'list_rooms' }
  | { type: 'create_room'; name: string; characterId: CharacterId; isPublic?: boolean }
  | { type: 'join_room'; code: string; name: string; characterId: CharacterId }
  | { type: 'reconnect_room'; code: string; token: string }
  | { type: 'leave_room' }
  | { type: 'update_profile'; name?: string; characterId?: CharacterId }
  | { type: 'set_ready'; ready: boolean }
  | { type: 'start_game' }
  | { type: 'restart_game' }
  | { type: 'return_to_lobby' }
  | {
      type: 'player_state';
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
      posture: 'normal' | 'crouching' | 'hiding_locker' | 'hiding_desk' | 'detention';
      hidingId: string | null;
      lockerPhase?: LockerAnimPhase;
      lockerDoorOpen?: boolean;
      inClaireRoom: 'none' | 'good' | 'bad';
      claireEnterSeqTimer: number;
      interactAnim: number;
      noiseRadius: number;
      rescuingSlot: PlayerSlot | null;
      holdingSwitchId: 'left' | 'right' | null;
      doorOpenX?: number;
      doorOpenZ?: number;
      activeEmote?: EmoteId | null;
      emoteTime?: number;
    }
  | {
      type: 'player_action';
      action:
        | { kind: 'exam_start'; examId: string }
        | { kind: 'exam_answer'; examId: string; choiceIndex: number; submission?: ExamQuizSubmission }
        | { kind: 'exam_cancel'; examId: string }
        | { kind: 'pickup_battery'; batteryId: string }
        | { kind: 'pickup_paper'; paperId: string }
        | { kind: 'pickup_oreo'; oreoId: string }
        | { kind: 'pickup_smoke'; smokeId: string }
        | { kind: 'pickup_key'; keyId: string }
        | { kind: 'reset_breaker' }
        | { kind: 'throw'; item: 'paper' | 'oreo' | 'smoke'; x: number; y: number; z: number; vx: number; vy: number; vz: number }
        | { kind: 'hide_enter'; hideType: 'locker' | 'desk'; hidingId: string }
        | { kind: 'hide_exit' }
        | { kind: 'self_rescue_complete' }
        | { kind: 'self_rescue_miss' }
        | { kind: 'detention_lockpick_complete'; roomId: 'circle' | 'bloomie' | 'thavel' }
        | { kind: 'detention_lockpick_miss'; roomId: 'circle' | 'bloomie' | 'thavel' }
        | { kind: 'detention_unlock_key'; roomId: 'circle' | 'bloomie' | 'thavel' }
        | { kind: 'detention_rescue_quiz_start'; roomId: 'circle' | 'bloomie' | 'thavel' }
        | { kind: 'detention_rescue_quiz_answer'; roomId: 'circle' | 'bloomie' | 'thavel'; choiceIndex: number; submission?: ExamQuizSubmission }
        | { kind: 'detention_rescue_quiz_cancel'; roomId: 'circle' | 'bloomie' | 'thavel' }
        | { kind: 'cctv_ping'; enemyId: EnemyId }
        | { kind: 'claire_enter'; startX: number; startZ: number; startYaw: number }
        | { kind: 'claire_exit' }
        | { kind: 'exit_gate_reached' };
    };

export type ServerToClientMessage =
  | { type: 'rooms_list'; rooms: RoomSummary[] }
  | { type: 'room_joined'; code: string; mySlot: PlayerSlot; playerToken: string; lobby: OnlineLobbyState }
  | { type: 'lobby_state'; lobby: OnlineLobbyState }
  | { type: 'game_started'; state: OnlineGameStatePayload }
  | { type: 'game_state'; state: OnlineGameStatePayload }
  | { type: 'game_event'; event: OnlineGameEvent }
  | { type: 'error'; message: string; code?: string };

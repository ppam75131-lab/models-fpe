import type {
  BatteryDef,
  CctvCameraDef,
  ChalkboardDef,
  DeskDef,
  ExamDef,
  ExamSubject,
  LockerDef,
  OreoPickupDef,
  PaperPickupDef,
  Rect2D,
  RoomLabelDef,
  WallSegment,
  WaypointNode,
} from './types.ts';

export const EXAM_SUBJECT_META: Record<
  ExamSubject,
  {
    label: string;
    shortLabel: string;
    badge: string;
    teacherId: 'circle' | 'bloomie' | 'thavel';
    teacherName: string;
    colorHex: string;
    threeHex: number;
  }
> = {
  math: {
    label: 'Математика',
    shortLabel: 'Матем.',
    badge: 'М',
    teacherId: 'circle',
    teacherName: 'Miss Circle',
    colorHex: '#dc2626',
    threeHex: 0xdc2626,
  },
  science: {
    label: 'Наука',
    shortLabel: 'Наука',
    badge: 'Н',
    teacherId: 'bloomie',
    teacherName: 'Miss Bloomie',
    colorHex: '#eab308',
    threeHex: 0xfacc15,
  },
  literature: {
    label: 'Литература',
    shortLabel: 'Лит-ра',
    badge: 'Л',
    teacherId: 'thavel',
    teacherName: 'Miss Thavel',
    colorHex: '#9333ea',
    threeHex: 0xa855f7,
  },
};

// World layout coordinates verified directly against public/models/fpe_school_nav.bin (FPESchool.glb)
export const WALL_HEIGHT = 4.0;
export const WALL_THICKNESS = 0.4;

// Players spawn inside the iconic South Main Hallway looking West straight toward neutral Miss Grace
export const P1_SPAWN = { x: -2, z: -1, yaw: Math.PI / 2 };
export const P2_SPAWN = { x: -2, z: 0.4, yaw: Math.PI / 2 };
export const P3_SPAWN = { x: -0.6, z: -1, yaw: Math.PI / 2 };
export const P4_SPAWN = { x: -0.6, z: 0.4, yaw: Math.PI / 2 };
export const PLAYER_SPAWNS = [P1_SPAWN, P2_SPAWN, P3_SPAWN, P4_SPAWN] as const;
export const ENEMY_SPAWN = { x: -22, z: -31 };

// Escape exit at the Alice / Demon Door wing in the far East of FPESchool.glb
export const EXIT_GATE_CENTER = { x: 52, z: -60 };
export const EXIT_GATE_WIDTH = 4.8;
export const EXIT_TRIGGER_Z = -60;
export const EXIT_GATE_SWITCHES: ReadonlyArray<{ id: 'left' | 'right'; label: string; x: number; z: number }> = [
  { id: 'left', label: 'Рычаг A', x: 50.2, z: -63.4 },
  { id: 'right', label: 'Рычаг B', x: 50.2, z: -56.6 },
];

export const ROOM_LABELS: RoomLabelDef[] = [
  { id: 'corridor', name: 'Главный коридор', x: 0, z: 0, w: 53.4, d: 6.4 },
  { id: 'mid', name: 'Холл', x: 0, z: -30.5, w: 53.4, d: 5.4 },
  { id: 'math', name: 'Математика', x: 0, z: -66.5, w: 11.2, d: 15.0 },
  { id: 'sci', name: 'Наука', x: 0, z: -50.0, w: 11.2, d: 15.0 },
  { id: 'lang', name: 'Языки', x: 19.5, z: -63.75, w: 11.2, d: 15.5 },
  { id: 'hist', name: 'История', x: -19.5, z: -63.0, w: 11.2, d: 15.0 },
  { id: 'music', name: 'Музыка', x: -22.0, z: -80.0, w: 16.0, d: 15.0 },
  { id: 'art', name: 'ИЗО', x: -13.75, z: -96.75, w: 23.4, d: 15.4 },
  { id: 'lib', name: 'Библиотека', x: 5.0, z: -96.75, w: 11.2, d: 15.4 },
  { id: 'archive', name: 'Архив', x: 35.5, z: -95.5, w: 19.0, d: 13.0 },
  { id: 'cafe', name: 'Кафетерий', x: 47.75, z: -25.75, w: 27.5, d: 57.5 },
  { id: 'staff', name: 'Учительская', x: 11.5, z: -9.5, w: 15.2, d: 11.2 },
  { id: 'gym', name: 'Спортзал', x: -41.5, z: -8.5, w: 28.0, d: 22.8 },
  { id: 'gym_locker', name: 'Раздевалка', x: -61.5, z: -8.5, w: 11.0, d: 24.0 },
  { id: 'pool', name: 'Бассейн', x: -41.5, z: -40.5, w: 28.0, d: 28.0 },
  { id: 'pool_girls', name: 'Раздевалка\n(девочки)', x: -61.5, z: -47.75, w: 11.0, d: 14.5 },
  { id: 'pool_boys', name: 'Раздевалка\n(мальчики)', x: -61.5, z: -33.25, w: 11.0, d: 14.5 },
  { id: 'yard', name: 'Выход', x: 48.0, z: -59.5, w: 28.5, d: 8.2 },
];

// Fallback placeholders (real walls & collisions now come from FPESchool.glb + fpe_school_nav.bin)
export const WALL_SEGMENTS: WallSegment[] = [];
export const STAIR_COLLIDER = { x: -200, z: -200, w: 0, d: 0 };

// Real hiding lockers are auto-extracted from every 5-locker bank in FPESchool.glb (col_lockers)
export const LOCKERS: LockerDef[] = [];

export const DESKS: DeskDef[] = [];
export const CHALKBOARDS: ChalkboardDef[] = [];

// 5 Default Exam sheets ("F") used for initial scene construction (randomized on every game start)
export const EXAMS: ExamDef[] = [
  { id: 'exam_1', x: -2, z: -31, roomLabel: 'Холл', deskY: 1.0, subject: 'math' },
  { id: 'exam_2', x: -0.8, z: -50.8, roomLabel: 'Наука', deskY: 1.0, subject: 'science' },
  { id: 'exam_3', x: -1.3, z: -67.3, roomLabel: 'Математика', deskY: 1.0, subject: 'math' },
  { id: 'exam_4', x: 17.3, z: -64.8, roomLabel: 'Языки', deskY: 1.0, subject: 'literature' },
  { id: 'exam_5', x: 41.3, z: -16.8, roomLabel: 'Кафетерий', deskY: 1.0, subject: 'science' },
];

// 6 Default Yellow battery pickups
export const BATTERIES: BatteryDef[] = [
  { id: 'bat_1', x: -14, z: -1, y: 0.75 },
  { id: 'bat_2', x: 14, z: -1, y: 0.75 },
  { id: 'bat_3', x: -22, z: -46, y: 0.75 },
  { id: 'bat_4', x: 38, z: -60, y: 0.75 },
  { id: 'bat_5', x: -42, z: -10, y: 0.75 },
  { id: 'bat_6', x: 0, z: -84, y: 0.75 },
];

// 8 Default Crumpled paper ball pickups
export const PAPER_PICKUPS: PaperPickupDef[] = [
  { id: 'pp_1', x: -8, z: -1, y: 0.52 },
  { id: 'pp_2', x: 8, z: -1, y: 0.52 },
  { id: 'pp_3', x: -16, z: -31, y: 0.52 },
  { id: 'pp_4', x: 18, z: -31, y: 0.52 },
  { id: 'pp_5', x: -22, z: -66, y: 0.52 },
  { id: 'pp_6', x: 22, z: -84, y: 0.52 },
  { id: 'pp_7', x: 41.3, z: -36.8, y: 0.52 },
  { id: 'pp_8', x: -16.5, z: -83, y: 0.52 },
];

// 2 Rare Oreo packs hidden in Staff Room («Учительская») and Cafeteria («Кафетерий»)
export const OREO_PICKUPS: OreoPickupDef[] = [
  { id: 'oreo_staff', x: 12.0, z: -14.0, y: 0.72, roomLabel: 'Учительская' },
  { id: 'oreo_cafe', x: 39.5, z: -17.0, y: 0.72, roomLabel: 'Кафетерий' },
];

export const OREO_STAFF_POOL: OreoPickupDef[] = [
  { id: 'oreo_staff_1', x: 12.0, z: -14.0, y: 0.72, roomLabel: 'Учительская' },
  { id: 'oreo_staff_2', x: 13.5, z: -13.5, y: 0.72, roomLabel: 'Учительская' },
  { id: 'oreo_staff_3', x: 10.0, z: -10.5, y: 0.72, roomLabel: 'Учительская' },
];

export const OREO_CAFE_POOL: OreoPickupDef[] = [
  { id: 'oreo_cafe_1', x: 39.5, z: -17.0, y: 0.72, roomLabel: 'Кафетерий' },
  { id: 'oreo_cafe_2', x: 40.0, z: -28.0, y: 0.72, roomLabel: 'Кафетерий' },
  { id: 'oreo_cafe_3', x: 38.0, z: -11.5, y: 0.72, roomLabel: 'Кафетерий' },
];

export type WingId = 'center' | 'east' | 'west' | 'north' | 'south';

export const WING_NAMES: Record<WingId, string> = {
  south: 'Южный коридор',
  center: 'Центральный корпус',
  east: 'Восточное крыло',
  west: 'Западное крыло',
  north: 'Северное крыло',
};

export function getWingAt(x: number, z: number): WingId {
  if (x >= 26 && z >= -74) return 'east';
  if (x <= -24 && z >= -86) return 'west';
  if (z <= -74) return 'north';
  if (z >= -20) return 'south';
  return 'center';
}

export interface ExamSpawnPoint extends Omit<ExamDef, 'subject'> {
  wing: WingId;
  roomKey: string;
  preferredSubject?: ExamSubject;
}

// Verified reachable & wall/spawn-clear pools against public/models/fpe_school_nav.bin
export const EXAM_SPAWN_POOL: ExamSpawnPoint[] = [
  { id: 'pool_ex_mid', x: -2.0, z: -31.0, roomLabel: 'Холл', roomKey: 'mid', wing: 'center', deskY: 1.0 },
  { id: 'pool_ex_sci_1', x: -0.8, z: -50.8, roomLabel: 'Наука', roomKey: 'sci', wing: 'center', deskY: 1.0, preferredSubject: 'science' },
  { id: 'pool_ex_sci_2', x: 0.0, z: -53.0, roomLabel: 'Наука', roomKey: 'sci', wing: 'center', deskY: 1.0, preferredSubject: 'science' },
  { id: 'pool_ex_math', x: -1.3, z: -67.3, roomLabel: 'Математика', roomKey: 'math', wing: 'center', deskY: 1.0, preferredSubject: 'math' },
  { id: 'pool_ex_lang_1', x: 17.3, z: -64.8, roomLabel: 'Языки', roomKey: 'lang', wing: 'east', deskY: 1.0, preferredSubject: 'literature' },
  { id: 'pool_ex_lang_2', x: 21.5, z: -69.0, roomLabel: 'Языки', roomKey: 'lang', wing: 'east', deskY: 1.0, preferredSubject: 'literature' },
  { id: 'pool_ex_cafe_1', x: 41.3, z: -16.8, roomLabel: 'Кафетерий', roomKey: 'cafe', wing: 'east', deskY: 1.0 },
  { id: 'pool_ex_cafe_2', x: 41.3, z: -36.8, roomLabel: 'Кафетерий', roomKey: 'cafe', wing: 'east', deskY: 1.0 },
  { id: 'pool_ex_east_cab', x: 39.0, z: -75.0, roomLabel: 'Кабинет Вост.', roomKey: 'east_cab', wing: 'east', deskY: 1.0 },
  { id: 'pool_ex_east_wing', x: 40.0, z: -60.0, roomLabel: 'Восточное крыло', roomKey: 'east_wing', wing: 'east', deskY: 1.0 },
  { id: 'pool_ex_art_1', x: -14.0, z: -102.0, roomLabel: 'ИЗО', roomKey: 'art', wing: 'north', deskY: 1.0 },
  { id: 'pool_ex_art_2', x: -24.0, z: -102.0, roomLabel: 'ИЗО', roomKey: 'art', wing: 'north', deskY: 1.0 },
  { id: 'pool_ex_hist', x: -21.0, z: -64.0, roomLabel: 'История', roomKey: 'history', wing: 'west', deskY: 1.0, preferredSubject: 'literature' },
  { id: 'pool_ex_gym', x: -42.0, z: -10.0, roomLabel: 'Спортзал', roomKey: 'gym', wing: 'west', deskY: 1.0 },
  { id: 'pool_ex_pool', x: -40.0, z: -40.0, roomLabel: 'Бассейн', roomKey: 'pool', wing: 'west', deskY: 1.0 },
  { id: 'pool_ex_lib_1', x: 4.0, z: -103.0, roomLabel: 'Библиотека', roomKey: 'lib', wing: 'north', deskY: 1.0, preferredSubject: 'literature' },
  { id: 'pool_ex_lib_2', x: 8.0, z: -103.0, roomLabel: 'Библиотека', roomKey: 'lib', wing: 'north', deskY: 1.0, preferredSubject: 'literature' },
  { id: 'pool_ex_music', x: -20.5, z: -82.0, roomLabel: 'Музыка', roomKey: 'music', wing: 'west', deskY: 1.0 },
  { id: 'pool_ex_archive', x: 35.0, z: -95.0, roomLabel: 'Архив', roomKey: 'archive', wing: 'north', deskY: 1.0 },
  { id: 'pool_ex_north_hall', x: 0.0, z: -84.0, roomLabel: 'Сев. холл', roomKey: 'north_hall', wing: 'north', deskY: 1.0 },
  { id: 'pool_ex_south_w', x: -16.0, z: -1.0, roomLabel: 'Коридор Зап.', roomKey: 'south_w', wing: 'south', deskY: 1.0 },
  { id: 'pool_ex_south_e', x: 16.0, z: -1.0, roomLabel: 'Коридор Вост.', roomKey: 'south_e', wing: 'south', deskY: 1.0 },
];

export const BATTERY_SPAWN_POOL: BatteryDef[] = [
  { id: 'pool_bat_1', x: -14.0, z: -1.0, y: 0.75 },
  { id: 'pool_bat_2', x: 14.0, z: -1.0, y: 0.75 },
  { id: 'pool_bat_3', x: -22.0, z: -46.0, y: 0.75 },
  { id: 'pool_bat_4', x: 38.0, z: -60.0, y: 0.75 },
  { id: 'pool_bat_5', x: -42.0, z: -10.0, y: 0.75 },
  { id: 'pool_bat_6', x: 0.0, z: -84.0, y: 0.75 },
  { id: 'pool_bat_7', x: 44.0, z: -10.0, y: 0.75 },
  { id: 'pool_bat_8', x: -44.0, z: -16.0, y: 0.75 },
  { id: 'pool_bat_9', x: -36.0, z: -36.0, y: 0.75 },
  { id: 'pool_bat_10', x: 16.0, z: -42.0, y: 0.75 },
  { id: 'pool_bat_11', x: 39.0, z: -68.0, y: 0.75 },
  { id: 'pool_bat_12', x: -18.0, z: -76.0, y: 0.75 },
  { id: 'pool_bat_13', x: 14.0, z: -96.0, y: 0.75 },
  { id: 'pool_bat_14', x: 32.0, z: -94.0, y: 0.75 },
];

export const PAPER_SPAWN_POOL: PaperPickupDef[] = [
  { id: 'pool_pp_1', x: -8.0, z: -1.0, y: 0.52 },
  { id: 'pool_pp_2', x: 8.0, z: -1.0, y: 0.52 },
  { id: 'pool_pp_3', x: -16.0, z: -31.0, y: 0.52 },
  { id: 'pool_pp_4', x: 18.0, z: -31.0, y: 0.52 },
  { id: 'pool_pp_5', x: -22.0, z: -66.0, y: 0.52 },
  { id: 'pool_pp_6', x: 22.0, z: -84.0, y: 0.52 },
  { id: 'pool_pp_7', x: 41.3, z: -36.8, y: 0.52 },
  { id: 'pool_pp_8', x: -16.5, z: -83.0, y: 0.52 },
  { id: 'pool_pp_9', x: -24.0, z: -1.0, y: 0.52 },
  { id: 'pool_pp_10', x: 24.0, z: -1.0, y: 0.52 },
  { id: 'pool_pp_11', x: -10.0, z: -31.0, y: 0.52 },
  { id: 'pool_pp_12', x: 8.0, z: -31.0, y: 0.52 },
  { id: 'pool_pp_13', x: -45.0, z: -45.0, y: 0.52 },
  { id: 'pool_pp_14', x: 18.0, z: -68.0, y: 0.52 },
  { id: 'pool_pp_15', x: -8.0, z: -94.0, y: 0.52 },
  { id: 'pool_pp_16', x: 4.0, z: -46.0, y: 0.52 },
];

function shuffleCopy<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function isSafeFromPlayerSpawns(x: number, z: number): boolean {
  return PLAYER_SPAWNS.every((sp) => Math.hypot(x - sp.x, z - sp.z) >= 5.0);
}

export interface ResolvedExamSpawn extends ExamDef {
  wing: WingId;
  roomKey: string;
}

export function pickRandomExamSpawns(
  count: number,
  isClearFn?: (x: number, z: number) => boolean,
): ResolvedExamSpawn[] {
  const candidates = shuffleCopy(EXAM_SPAWN_POOL).filter(
    (pt) => isSafeFromPlayerSpawns(pt.x, pt.z) && (!isClearFn || isClearFn(pt.x, pt.z)),
  );
  const pool = candidates.length >= count ? candidates : shuffleCopy(EXAM_SPAWN_POOL);

  const chosen: ExamSpawnPoint[] = [];
  const usedIds = new Set<string>();
  const usedRooms = new Set<string>();
  const wingCounts = new Map<WingId, number>();

  const trySelect = (maxPerWing: number, minDist: number): void => {
    for (const pt of pool) {
      if (chosen.length >= count) break;
      if (usedIds.has(pt.id) || usedRooms.has(pt.roomKey)) continue;
      if ((wingCounts.get(pt.wing) ?? 0) >= maxPerWing) continue;
      if (chosen.some((c) => Math.hypot(c.x - pt.x, c.z - pt.z) < minDist)) continue;
      chosen.push(pt);
      usedIds.add(pt.id);
      usedRooms.add(pt.roomKey);
      wingCounts.set(pt.wing, (wingCounts.get(pt.wing) ?? 0) + 1);
    }
  };

  // Pass 1: ideally 1 exam per wing & well separated across rooms
  trySelect(1, 10);
  // Pass 2: allow up to 2 per wing in distinct rooms
  trySelect(2, 8);
  // Pass 3: relax spacing if needed while still respecting max 2 per wing & distinct rooms
  trySelect(2, 0);
  // Pass 4: absolute fallback if count > distinct rooms
  if (chosen.length < count) {
    for (const pt of pool) {
      if (chosen.length >= count) break;
      if (usedIds.has(pt.id)) continue;
      chosen.push(pt);
      usedIds.add(pt.id);
    }
  }

  // Build balanced subject deck: always guarantee Math, Science, and Literature + random extras
  const baseSubjects: ExamSubject[] = ['math', 'science', 'literature'];
  const extraSubjects = shuffleCopy(baseSubjects);
  const subjectDeck: ExamSubject[] = [];
  for (let i = 0; i < chosen.length; i++) {
    if (i < baseSubjects.length) {
      subjectDeck.push(baseSubjects[i]);
    } else {
      subjectDeck.push(extraSubjects[(i - baseSubjects.length) % extraSubjects.length]);
    }
  }
  const remaining = shuffleCopy(subjectDeck);
  const assigned = new Array<ExamSubject | null>(chosen.length).fill(null);

  // First match rooms that naturally belong to a subject (Математика, Наука, Языки/Библиотека)
  for (let i = 0; i < chosen.length; i++) {
    const pref = chosen[i].preferredSubject;
    if (!pref) continue;
    const deckIdx = remaining.indexOf(pref);
    if (deckIdx !== -1) {
      assigned[i] = pref;
      remaining.splice(deckIdx, 1);
    }
  }

  // Fill remaining rooms from shuffled deck
  for (let i = 0; i < chosen.length; i++) {
    if (!assigned[i]) {
      assigned[i] = remaining.pop() ?? baseSubjects[i % baseSubjects.length];
    }
  }

  return chosen.map((pt, i) => ({
    id: pt.id,
    x: pt.x,
    z: pt.z,
    roomLabel: pt.roomLabel,
    deskY: pt.deskY,
    wing: pt.wing,
    roomKey: pt.roomKey,
    subject: assigned[i]!,
  }));
}

export function pickRandomBatterySpawns(
  count: number,
  isClearFn?: (x: number, z: number) => boolean,
  avoidPoints: Array<{ x: number; z: number }> = [],
): BatteryDef[] {
  const candidates = shuffleCopy(BATTERY_SPAWN_POOL).filter(
    (pt) => isSafeFromPlayerSpawns(pt.x, pt.z) && (!isClearFn || isClearFn(pt.x, pt.z)),
  );
  const pool = candidates.length >= count ? candidates : shuffleCopy(BATTERY_SPAWN_POOL);

  const chosen: BatteryDef[] = [];
  const usedIds = new Set<string>();

  const tryPick = (minSelfDist: number, minAvoidDist: number): void => {
    for (const pt of pool) {
      if (chosen.length >= count) break;
      if (usedIds.has(pt.id)) continue;
      if (chosen.some((c) => Math.hypot(c.x - pt.x, c.z - pt.z) < minSelfDist)) continue;
      if (avoidPoints.some((a) => Math.hypot(a.x - pt.x, a.z - pt.z) < minAvoidDist)) continue;
      chosen.push(pt);
      usedIds.add(pt.id);
    }
  };

  tryPick(8, 2.5);
  tryPick(4, 1.0);
  tryPick(0, 0);
  return chosen;
}

export function pickRandomPaperSpawns(
  count: number,
  isClearFn?: (x: number, z: number) => boolean,
  avoidPoints: Array<{ x: number; z: number }> = [],
): PaperPickupDef[] {
  const candidates = shuffleCopy(PAPER_SPAWN_POOL).filter(
    (pt) => isSafeFromPlayerSpawns(pt.x, pt.z) && (!isClearFn || isClearFn(pt.x, pt.z)),
  );
  const pool = candidates.length >= count ? candidates : shuffleCopy(PAPER_SPAWN_POOL);

  const chosen: PaperPickupDef[] = [];
  const usedIds = new Set<string>();

  const tryPick = (minSelfDist: number, minAvoidDist: number): void => {
    for (const pt of pool) {
      if (chosen.length >= count) break;
      if (usedIds.has(pt.id)) continue;
      if (chosen.some((c) => Math.hypot(c.x - pt.x, c.z - pt.z) < minSelfDist)) continue;
      if (avoidPoints.some((a) => Math.hypot(a.x - pt.x, a.z - pt.z) < minAvoidDist)) continue;
      chosen.push(pt);
      usedIds.add(pt.id);
    }
  };

  tryPick(6, 2.2);
  tryPick(3, 1.0);
  tryPick(0, 0);
  return chosen;
}

export function pickRandomOreoSpawns(isClearFn?: (x: number, z: number) => boolean): OreoPickupDef[] {
  const pickFrom = (pool: OreoPickupDef[]): OreoPickupDef => {
    const valid = shuffleCopy(pool).filter(
      (pt) => isSafeFromPlayerSpawns(pt.x, pt.z) && (!isClearFn || isClearFn(pt.x, pt.z)),
    );
    return valid[0] ?? pool[Math.floor(Math.random() * pool.length)];
  };
  return [pickFrom(OREO_STAFF_POOL), pickFrom(OREO_CAFE_POOL)];
}


// Waypoint list used as patrol loop targets (pathfinding uses the real 1m coarse BFS grid!)
export const WAYPOINTS: WaypointNode[] = [
  { id: 0, x: -2, z: -1, neighbors: [1, 2] },       // South Hall Center
  { id: 1, x: -20, z: -1, neighbors: [0, 3] },      // South Hall West
  { id: 2, x: 20, z: -1, neighbors: [0, 4] },       // South Hall East
  { id: 3, x: -22, z: -31, neighbors: [1, 5, 6] },  // Mid Hall West
  { id: 4, x: 20, z: -31, neighbors: [2, 5, 7] },   // Mid Hall East
  { id: 5, x: -2, z: -31, neighbors: [3, 4, 8] },   // Mid Hall Center
  { id: 6, x: -22, z: -50, neighbors: [3, 9] },     // West Spine Mid
  { id: 7, x: 41.3, z: -16.8, neighbors: [4, 12] }, // Cafeteria
  { id: 8, x: -0.8, z: -50.8, neighbors: [5, 10] }, // Science Class
  { id: 9, x: -20.8, z: -83.8, neighbors: [6, 11] },// North Hall West
  { id: 10, x: -1.3, z: -67.3, neighbors: [8, 11, 13] }, // Math Class
  { id: 11, x: 0, z: -84, neighbors: [9, 10, 14] }, // North Hall Center
  { id: 12, x: 41.3, z: -36.8, neighbors: [7, 15] },// Cafe North
  { id: 13, x: 17.3, z: -64.8, neighbors: [10, 15] },// Language Class
  { id: 14, x: 20.8, z: -96.3, neighbors: [11] },   // Library
  { id: 15, x: 42, z: -60, neighbors: [12, 13] },   // East Wing / Exit Approach
];

export const PATROL_ORDER = [0, 1, 3, 5, 4, 2];
export const PATROL_CIRCLE = [3, 5, 4, 2, 0, 1];
export const PATROL_BLOOMIE = [4, 7, 12, 15, 13, 5];
export const PATROL_THAVEL = [14, 11, 9, 6, 8, 10, 13];
export const PATROL_GRACE = [1, 0, 2, 4, 5, 3];

export const ENEMY_SPAWNS = {
  circle: { x: -22, z: -31 },
  bloomie: { x: 10, z: -31 },
  thavel: { x: 20.8, z: -96.3 },
  grace: { x: -11, z: -1 },
};

// 6 live CCTV cameras inside iconic FPESchool.glb hallways & rooms
export const CCTV_CAMERAS: CctvCameraDef[] = [
  {
    id: 'cam_1',
    label: 'CAM 1: Главный коридор',
    x: -20,
    y: 3.1,
    z: -1,
    baseYaw: -Math.PI / 2,
    pitch: -0.18,
    panAmplitude: 0.35,
    panSpeed: 0.4,
  },
  {
    id: 'cam_2',
    label: 'CAM 2: Центральный холл',
    x: -2,
    y: 3.1,
    z: -31,
    baseYaw: Math.PI / 2,
    pitch: -0.18,
    panAmplitude: 0.55,
    panSpeed: 0.35,
  },
  {
    id: 'cam_3',
    label: 'CAM 3: Математика',
    x: 0,
    y: 3.1,
    z: -64,
    baseYaw: 0,
    pitch: -0.22,
    panAmplitude: 0.45,
    panSpeed: 0.38,
  },
  {
    id: 'cam_4',
    label: 'CAM 4: Кафетерий',
    x: 42,
    y: 3.1,
    z: -16,
    baseYaw: 0.3,
    pitch: -0.2,
    panAmplitude: 0.5,
    panSpeed: 0.36,
  },
  {
    id: 'cam_5',
    label: 'CAM 5: Спортзал',
    x: -42,
    y: 3.3,
    z: -10,
    baseYaw: -0.5,
    pitch: -0.2,
    panAmplitude: 0.55,
    panSpeed: 0.34,
  },
  {
    id: 'cam_6',
    label: 'CAM 6: Дверь выхода',
    x: 46,
    y: 3.1,
    z: -60,
    baseYaw: -Math.PI / 2,
    pitch: -0.16,
    panAmplitude: 0.3,
    panSpeed: 0.36,
  },
];

export function buildSolidColliders(_gateLocked: boolean): { wallBoxes: Rect2D[]; lowBoxes: Rect2D[] } {
  // Real collision comes from FPESchool.glb's binary nav grid (public/models/fpe_school_nav.bin)
  return { wallBoxes: [], lowBoxes: [] };
}

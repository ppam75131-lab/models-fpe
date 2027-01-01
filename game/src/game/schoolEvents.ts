export type SchoolEventKind = 'none' | 'breaker' | 'bell';
export type EventWingId = 'center' | 'east' | 'west' | 'north' | 'south';

export const CHALK_SMOKE_MAX = 2;
export const CHALK_SMOKE_RADIUS = 3.6;
export const CHALK_SMOKE_DURATION = 6.0;
export const BREAKER_EVENT_DURATION = 34.0;
export const BREAKER_HOLD_DURATION = 1.6;
export const BELL_EVENT_DURATION = 18.0;
export const BELL_HEARING_MULT = 1.65;
export const SCHOOL_EVENT_INITIAL_DELAY = 38.0;
export const SCHOOL_EVENT_COOLDOWN_MIN = 58.0;
export const SCHOOL_EVENT_COOLDOWN_MAX = 78.0;

export interface BreakerSwitchDef {
  id: string;
  wing: EventWingId;
  label: string;
  x: number;
  z: number;
}

export interface ChalkSmokePickupDef {
  id: string;
  x: number;
  z: number;
  y: number;
  roomLabel: string;
}

export interface SmokeCloudState {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  timeLeft: number;
  maxTime: number;
}

export interface SchoolEventState {
  kind: SchoolEventKind;
  wing: EventWingId | null;
  timeLeft: number;
  maxTime: number;
  nextEventIn: number;
  lastKind: Exclude<SchoolEventKind, 'none'> | null;
  lastWing: EventWingId | null;
}

export interface SchoolEventStepResult {
  state: SchoolEventState;
  started: SchoolEventKind | null;
  ended: Exclude<SchoolEventKind, 'none'> | null;
}

// Verified hallway coordinates across all 5 wings of FPESchool.glb
export const BREAKER_SWITCHES: readonly BreakerSwitchDef[] = [
  { id: 'brk_south', wing: 'south', label: 'Щиток · Южный коридор', x: -12.5, z: -2.0 },
  { id: 'brk_center', wing: 'center', label: 'Щиток · Холл', x: 10.0, z: -31.0 },
  { id: 'brk_east', wing: 'east', label: 'Щиток · Кафетерий', x: 40.5, z: -25.0 },
  { id: 'brk_west', wing: 'west', label: 'Щиток · Западное крыло', x: -24.5, z: -48.0 },
  { id: 'brk_north', wing: 'north', label: 'Щиток · Северный коридор', x: 0.0, z: -83.5 },
] as const;

export const EVENT_WINGS: readonly EventWingId[] = [
  'center',
  'east',
  'west',
  'north',
  'south',
] as const;

export const CHALK_SMOKE_SPAWN_POOL: readonly ChalkSmokePickupDef[] = [
  { id: 'smk_sci', x: 1.5, z: -50.2, y: 0.92, roomLabel: 'Наука' },
  { id: 'smk_math', x: -2.2, z: -65.5, y: 0.92, roomLabel: 'Математика' },
  { id: 'smk_mid', x: 4.5, z: -31.2, y: 0.45, roomLabel: 'Холл' },
  { id: 'smk_lang', x: 18.8, z: -64.2, y: 0.92, roomLabel: 'Языки' },
  { id: 'smk_cafe', x: 43.0, z: -18.5, y: 0.92, roomLabel: 'Кафетерий' },
  { id: 'smk_hist', x: -19.2, z: -63.5, y: 0.92, roomLabel: 'История' },
  { id: 'smk_lib', x: 19.2, z: -96.0, y: 0.92, roomLabel: 'Библиотека' },
  { id: 'smk_hall_w', x: -18.5, z: -1.6, y: 0.45, roomLabel: 'Главный коридор' },
] as const;

export function getBreakerForWing(wing: EventWingId | null): BreakerSwitchDef | null {
  if (!wing) return null;
  return BREAKER_SWITCHES.find((b) => b.wing === wing) ?? null;
}

export function pickRandomSmokeSpawns(
  count: number,
  isClearFn?: (x: number, z: number) => boolean,
  rng: () => number = Math.random,
): ChalkSmokePickupDef[] {
  const arr = [...CHALK_SMOKE_SPAWN_POOL];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j]!;
    arr[j] = tmp!;
  }
  const filtered = isClearFn ? arr.filter((pt) => isClearFn(pt.x, pt.z)) : arr;
  const pool = filtered.length >= count ? filtered : arr;
  return pool.slice(0, Math.max(0, Math.min(count, pool.length)));
}

export function createInitialSchoolEventState(
  initialDelay = SCHOOL_EVENT_INITIAL_DELAY,
): SchoolEventState {
  return {
    kind: 'none',
    wing: null,
    timeLeft: 0,
    maxTime: 0,
    nextEventIn: Math.max(1, initialDelay),
    lastKind: null,
    lastWing: null,
  };
}

function nextCooldown(rng: () => number): number {
  const r = Math.max(0, Math.min(0.9999, rng()));
  return (
    SCHOOL_EVENT_COOLDOWN_MIN +
    r * (SCHOOL_EVENT_COOLDOWN_MAX - SCHOOL_EVENT_COOLDOWN_MIN)
  );
}

export function stepSchoolEventState(
  current: SchoolEventState,
  dt: number,
  rng: () => number = Math.random,
): SchoolEventStepResult {
  const safeDt = Math.max(0, dt);

  if (current.kind !== 'none') {
    const remaining = current.timeLeft - safeDt;
    if (remaining <= 0) {
      return {
        state: {
          kind: 'none',
          wing: null,
          timeLeft: 0,
          maxTime: 0,
          nextEventIn: nextCooldown(rng),
          lastKind: current.kind,
          lastWing: current.wing ?? current.lastWing,
        },
        started: null,
        ended: current.kind,
      };
    }
    return {
      state: { ...current, timeLeft: remaining },
      started: null,
      ended: null,
    };
  }

  const nextTimer = current.nextEventIn - safeDt;
  if (nextTimer > 0) {
    return {
      state: { ...current, nextEventIn: nextTimer },
      started: null,
      ended: null,
    };
  }

  // Alternate cleanly between breaker outage and bell rush so runs stay varied
  const pickKind: Exclude<SchoolEventKind, 'none'> =
    current.lastKind === 'breaker'
      ? 'bell'
      : current.lastKind === 'bell'
        ? 'breaker'
        : rng() < 0.52
          ? 'breaker'
          : 'bell';

  if (pickKind === 'breaker') {
    const candidates = EVENT_WINGS.filter((w) => w !== current.lastWing);
    const wing = candidates[Math.floor(Math.max(0, Math.min(0.9999, rng())) * candidates.length)]!;
    return {
      state: {
        kind: 'breaker',
        wing,
        timeLeft: BREAKER_EVENT_DURATION,
        maxTime: BREAKER_EVENT_DURATION,
        nextEventIn: 0,
        lastKind: 'breaker',
        lastWing: wing,
      },
      started: 'breaker',
      ended: null,
    };
  }

  return {
    state: {
      kind: 'bell',
      wing: null,
      timeLeft: BELL_EVENT_DURATION,
      maxTime: BELL_EVENT_DURATION,
      nextEventIn: 0,
      lastKind: 'bell',
      lastWing: current.lastWing,
    },
    started: 'bell',
    ended: null,
  };
}

export function resetBreakerEvent(
  current: SchoolEventState,
  rng: () => number = Math.random,
): SchoolEventState {
  if (current.kind !== 'breaker') return current;
  return {
    kind: 'none',
    wing: null,
    timeLeft: 0,
    maxTime: 0,
    nextEventIn: nextCooldown(rng),
    lastKind: 'breaker',
    lastWing: current.wing ?? current.lastWing,
  };
}

export function isPointInSmokeCloud(
  x: number,
  z: number,
  clouds: ReadonlyArray<SmokeCloudState>,
): boolean {
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i]!;
    if (c.timeLeft <= 0.15) continue;
    const effectiveR = getEffectiveSmokeRadius(c);
    if (Math.hypot(x - c.x, z - c.z) <= effectiveR) {
      return true;
    }
  }
  return false;
}

export function getEffectiveSmokeRadius(cloud: SmokeCloudState): number {
  const age = Math.max(0, cloud.maxTime - cloud.timeLeft);
  const expand = age < 0.4 ? 0.35 + (age / 0.4) * 0.65 : 1.0;
  const fade = cloud.timeLeft < 1.1 ? Math.max(0, cloud.timeLeft / 1.1) : 1.0;
  return cloud.radius * expand * fade;
}

/**
 * 2D segment-circle intersection check so teachers immediately lose line-of-sight
 * whenever a student stands inside or behind an active chalk smoke cloud.
 */
export function isLineBlockedBySmoke(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  clouds: ReadonlyArray<SmokeCloudState>,
): boolean {
  if (clouds.length === 0) return false;
  const abx = bx - ax;
  const abz = bz - az;
  const abLenSq = abx * abx + abz * abz;

  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i]!;
    if (c.timeLeft <= 0.15) continue;
    const r = getEffectiveSmokeRadius(c);
    if (r <= 0.25) continue;
    const rSq = r * r;

    if (abLenSq < 1e-6) {
      const dx = ax - c.x;
      const dz = az - c.z;
      if (dx * dx + dz * dz <= rSq) return true;
      continue;
    }

    const tRaw = ((c.x - ax) * abx + (c.z - az) * abz) / abLenSq;
    const t = tRaw < 0 ? 0 : tRaw > 1 ? 1 : tRaw;
    const px = ax + abx * t;
    const pz = az + abz * t;
    const dx = px - c.x;
    const dz = pz - c.z;
    if (dx * dx + dz * dz <= rSq) {
      return true;
    }
  }
  return false;
}

// =========================================================================
// Local Escape Records & Challenge Medals (stored client-side in localStorage)
// =========================================================================

export interface EscapeRunStats {
  victory: boolean;
  elapsedSeconds: number;
  timesSpotted: number;
  smokeUsed: number;
  breakersReset: number;
  rescuesCount: number;
}

export type EscapeMedalId = 'shadow' | 'electrician' | 'smoke_artist' | 'speed_runner';

export interface EscapeMedalInfo {
  id: EscapeMedalId;
  title: string;
  hint: string;
  unlocked: boolean;
}

export interface EscapeRecords {
  bestTimeSeconds: number | null;
  totalWins: number;
  unlockedMedals: EscapeMedalId[];
}

export interface EscapeRunSummary {
  isNewBest: boolean;
  previousBestSeconds: number | null;
  records: EscapeRecords;
  runMedals: EscapeMedalInfo[];
}

const RECORDS_STORAGE_KEY = 'fpe_night_detention_records_v1';

const MEDAL_DEFS: ReadonlyArray<{ id: EscapeMedalId; title: string; hint: string }> = [
  { id: 'shadow', title: 'Тень', hint: 'Побег без обнаружений' },
  { id: 'electrician', title: 'Электрик', hint: 'Сброшен щиток вручную' },
  { id: 'smoke_artist', title: 'Меловая завеса', hint: 'Применена шашка дыма' },
  { id: 'speed_runner', title: 'Отличник', hint: 'Побег быстрее 4:00' },
];

export function evaluateRunMedals(stats: EscapeRunStats): EscapeMedalInfo[] {
  return MEDAL_DEFS.map((m) => {
    let unlocked = false;
    switch (m.id) {
      case 'shadow':
        unlocked = stats.victory && stats.timesSpotted === 0;
        break;
      case 'electrician':
        unlocked = stats.breakersReset > 0;
        break;
      case 'smoke_artist':
        unlocked = stats.smokeUsed > 0;
        break;
      case 'speed_runner':
        unlocked = stats.victory && stats.elapsedSeconds > 0 && stats.elapsedSeconds <= 240;
        break;
    }
    return { ...m, unlocked };
  });
}

function getSafeStorage(override?: Storage | null): Storage | null {
  if (override !== undefined) return override;
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadEscapeRecords(storage?: Storage | null): EscapeRecords {
  const s = getSafeStorage(storage);
  if (!s) {
    return { bestTimeSeconds: null, totalWins: 0, unlockedMedals: [] };
  }
  try {
    const raw = s.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return { bestTimeSeconds: null, totalWins: 0, unlockedMedals: [] };
    const parsed = JSON.parse(raw) as Partial<EscapeRecords>;
    const validIds = new Set<EscapeMedalId>(MEDAL_DEFS.map((m) => m.id));
    const medals = Array.isArray(parsed.unlockedMedals)
      ? parsed.unlockedMedals.filter((id): id is EscapeMedalId => validIds.has(id as EscapeMedalId))
      : [];
    return {
      bestTimeSeconds:
        typeof parsed.bestTimeSeconds === 'number' && Number.isFinite(parsed.bestTimeSeconds) && parsed.bestTimeSeconds > 0
          ? parsed.bestTimeSeconds
          : null,
      totalWins: typeof parsed.totalWins === 'number' && parsed.totalWins >= 0 ? Math.floor(parsed.totalWins) : 0,
      unlockedMedals: Array.from(new Set(medals)),
    };
  } catch {
    return { bestTimeSeconds: null, totalWins: 0, unlockedMedals: [] };
  }
}

export function recordEscapeRun(
  stats: EscapeRunStats,
  storage?: Storage | null,
): EscapeRunSummary {
  const prev = loadEscapeRecords(storage);
  const runMedals = evaluateRunMedals(stats);
  const newlyUnlocked = runMedals.filter((m) => m.unlocked).map((m) => m.id);
  const mergedMedals = Array.from(new Set<EscapeMedalId>([...prev.unlockedMedals, ...newlyUnlocked]));

  const isNewBest =
    stats.victory &&
    stats.elapsedSeconds > 0 &&
    (prev.bestTimeSeconds === null || stats.elapsedSeconds < prev.bestTimeSeconds);

  const nextRecords: EscapeRecords = {
    bestTimeSeconds: isNewBest
      ? stats.elapsedSeconds
      : prev.bestTimeSeconds,
    totalWins: stats.victory ? prev.totalWins + 1 : prev.totalWins,
    unlockedMedals: mergedMedals,
  };

  const s = getSafeStorage(storage);
  if (s) {
    try {
      s.setItem(RECORDS_STORAGE_KEY, JSON.stringify(nextRecords));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }

  return {
    isNewBest,
    previousBestSeconds: prev.bestTimeSeconds,
    records: nextRecords,
    runMedals,
  };
}

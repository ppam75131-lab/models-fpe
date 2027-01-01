import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BELL_EVENT_DURATION,
  BREAKER_EVENT_DURATION,
  CHALK_SMOKE_DURATION,
  CHALK_SMOKE_RADIUS,
  createInitialSchoolEventState,
  evaluateRunMedals,
  isLineBlockedBySmoke,
  isPointInSmokeCloud,
  recordEscapeRun,
  resetBreakerEvent,
  stepSchoolEventState,
  type SmokeCloudState,
} from './schoolEvents.ts';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

test('school event scheduler alternates breaker outage and bell rush and resets cleanly', () => {
  let state = createInitialSchoolEventState(5);
  const res1 = stepSchoolEventState(state, 5.1, () => 0.2);
  assert.equal(res1.started, 'breaker');
  assert.equal(res1.state.kind, 'breaker');
  assert.ok(res1.state.wing !== null);
  assert.equal(res1.state.timeLeft, BREAKER_EVENT_DURATION);

  // Manual breaker reset ends outage early and schedules cooldown
  const reset = resetBreakerEvent(res1.state, () => 0.5);
  assert.equal(reset.kind, 'none');
  assert.equal(reset.wing, null);
  assert.ok(reset.nextEventIn >= 58 && reset.nextEventIn <= 78);

  // Next event alternates to hallway bell rush
  const res2 = stepSchoolEventState(reset, reset.nextEventIn + 0.1, () => 0.1);
  assert.equal(res2.started, 'bell');
  assert.equal(res2.state.kind, 'bell');
  assert.equal(res2.state.timeLeft, BELL_EVENT_DURATION);

  // Bell expires naturally
  const res3 = stepSchoolEventState(res2.state, BELL_EVENT_DURATION + 0.1, () => 0.4);
  assert.equal(res3.ended, 'bell');
  assert.equal(res3.state.kind, 'none');
});

test('chalk smoke ray-sphere check blocks line of sight through or inside active clouds only', () => {
  const active: SmokeCloudState = {
    id: 's1',
    x: 0,
    y: 0.9,
    z: 0,
    radius: CHALK_SMOKE_RADIUS,
    timeLeft: CHALK_SMOKE_DURATION - 1,
    maxTime: CHALK_SMOKE_DURATION,
  };
  const fading: SmokeCloudState = {
    ...active,
    id: 's2',
    timeLeft: 0.05,
  };

  assert.equal(isPointInSmokeCloud(1, 1, [active]), true);
  assert.equal(isPointInSmokeCloud(10, 10, [active]), false);
  // Straight through cloud center
  assert.equal(isLineBlockedBySmoke(-8, 0, 8, 0, [active]), true);
  // Far to the side misses cloud
  assert.equal(isLineBlockedBySmoke(-8, 8, 8, 8, [active]), false);
  // Nearly dissipated cloud does not block LoS
  assert.equal(isLineBlockedBySmoke(-8, 0, 8, 0, [fading]), false);
});

test('escape records persist best victory time and unlock medals accurately', () => {
  const storage = createMemoryStorage();
  const slowWin = recordEscapeRun(
    {
      victory: true,
      elapsedSeconds: 310,
      timesSpotted: 0,
      smokeUsed: 1,
      breakersReset: 1,
      rescuesCount: 0,
    },
    storage,
  );
  assert.equal(slowWin.isNewBest, true);
  assert.equal(slowWin.records.bestTimeSeconds, 310);
  assert.deepEqual(
    slowWin.runMedals.filter((m) => m.unlocked).map((m) => m.id).sort(),
    ['electrician', 'shadow', 'smoke_artist'],
  );

  const fastWin = recordEscapeRun(
    {
      victory: true,
      elapsedSeconds: 195,
      timesSpotted: 2,
      smokeUsed: 0,
      breakersReset: 0,
      rescuesCount: 1,
    },
    storage,
  );
  assert.equal(fastWin.isNewBest, true);
  assert.equal(fastWin.previousBestSeconds, 310);
  assert.equal(fastWin.records.bestTimeSeconds, 195);
  assert.equal(fastWin.records.totalWins, 2);
  assert.equal(
    evaluateRunMedals({
      victory: true,
      elapsedSeconds: 195,
      timesSpotted: 2,
      smokeUsed: 0,
      breakersReset: 0,
      rescuesCount: 1,
    }).find((m) => m.id === 'speed_runner')?.unlocked,
    true,
  );
});

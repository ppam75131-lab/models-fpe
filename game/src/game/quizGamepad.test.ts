import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyPlayStationOrXbox,
  createQuizPadTracker,
  getPadGlyphs,
  stepQuizPadTracker,
  wrapFocusIndex,
} from './quizGamepad';

test('getPadGlyphs returns Xbox and PlayStation DualShock/DualSense button glyphs', () => {
  const xb = getPadGlyphs('xbox');
  assert.equal(xb.confirm, 'A');
  assert.equal(xb.back, 'B');
  assert.equal(xb.alt, 'X');
  assert.equal(xb.top, 'Y');
  assert.equal(xb.prev, 'LB');
  assert.equal(xb.next, 'RB');

  const ps = getPadGlyphs('ps4');
  assert.equal(ps.confirm, '✕');
  assert.equal(ps.back, '○');
  assert.equal(ps.alt, '□');
  assert.equal(ps.top, '△');
  assert.equal(ps.prev, 'L1');
  assert.equal(ps.next, 'R1');
});

test('stepQuizPadTracker suppresses confirm until initially held button is released', () => {
  const tr = createQuizPadTracker();
  const held = { buttons: [true, false, false, false, false, false], axes: [0, 0] };
  const f1 = stepQuizPadTracker(tr, held);
  assert.equal(f1.confirmJust, false);
  assert.equal(f1.confirmHeld, false);

  const released = { buttons: [false, false, false, false, false, false], axes: [0, 0] };
  const f2 = stepQuizPadTracker(tr, released);
  assert.equal(f2.confirmReleased, false);

  const pressedAgain = { buttons: [true, false, false, false, false, false], axes: [0, 0] };
  const f3 = stepQuizPadTracker(tr, pressedAgain);
  assert.equal(f3.confirmJust, true);
  assert.equal(f3.confirmHeld, true);

  const f4 = stepQuizPadTracker(tr, released);
  assert.equal(f4.confirmReleased, true);
});

test('stepQuizPadTracker detects stick/D-Pad edge presses and wraps focus index cleanly', () => {
  const tr = createQuizPadTracker();
  const f1 = stepQuizPadTracker(tr, { buttons: [], axes: [0.8, 0] });
  assert.equal(f1.rightJust, true);
  assert.equal(f1.rightHeld, true);

  const f2 = stepQuizPadTracker(tr, { buttons: [], axes: [0.85, 0] });
  assert.equal(f2.rightJust, false);
  assert.equal(f2.rightHeld, true);

  assert.equal(wrapFocusIndex(0, -1, 4), 3);
  assert.equal(wrapFocusIndex(3, 1, 4), 0);

  assert.equal(classifyPlayStationOrXbox('DualSense Wireless Controller (054c-0ce6)').label, 'DualSense (PS5)');
  assert.equal(classifyPlayStationOrXbox('Wireless Controller (054c-09cc)').label, 'DualShock 4 (PS4)');
  assert.equal(classifyPlayStationOrXbox('Xbox 360 Controller (XInput)').label, 'Xbox Controller');
});

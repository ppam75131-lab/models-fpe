import assert from 'node:assert/strict';
import test from 'node:test';
import { DAI_DAI_KIRAI_DURATION, sampleDaiDaiKiraiPose } from './daiDaiKiraiEmote';

function assertUnitVec(v: { x: number; y: number; z: number }, label: string) {
  const len = Math.hypot(v.x, v.y, v.z);
  assert.ok(Number.isFinite(len), `${label} must be finite`);
  assert.ok(Math.abs(len - 1) < 1e-3, `${label} must be unit length, got ${len}`);
}

test('sampleDaiDaiKiraiPose produces finite normalized poses across full 18s timeline', () => {
  for (let i = 0; i <= 360; i++) {
    const t = (i / 360) * DAI_DAI_KIRAI_DURATION;
    const p = sampleDaiDaiKiraiPose(t);
    assert.ok(Number.isFinite(p.rootYaw), 'rootYaw');
    assert.ok(Number.isFinite(p.hipOffsetY), 'hipOffsetY');
    assertUnitVec(p.upperArmL, 'upperArmL');
    assertUnitVec(p.foreArmL, 'foreArmL');
    assertUnitVec(p.upperArmR, 'upperArmR');
    assertUnitVec(p.foreArmR, 'foreArmR');
    assertUnitVec(p.thighL, 'thighL');
    assertUnitVec(p.shinL, 'shinL');
    assertUnitVec(p.thighR, 'thighR');
    assertUnitVec(p.shinR, 'shinR');
  }
  assert.equal(sampleDaiDaiKiraiPose(1.5).phase, 'pose_a');
  assert.equal(sampleDaiDaiKiraiPose(4.0).phase, 'pose_b');
  assert.equal(sampleDaiDaiKiraiPose(5.5).phase, 'pose_c');
  assert.equal(sampleDaiDaiKiraiPose(14.3).expression, 'grin');
  assert.equal(sampleDaiDaiKiraiPose(15.2).phase, 'finale_slash');
  assert.equal(sampleDaiDaiKiraiPose(Number.NaN).phase, 'intro');
});

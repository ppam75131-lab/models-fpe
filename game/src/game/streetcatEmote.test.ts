import assert from 'node:assert/strict';
import test from 'node:test';
import { sampleStreetcatPose, STREETCAT_CYCLE_DURATION } from './streetcatEmote';

function assertUnitVec(v: { x: number; y: number; z: number }, label: string) {
  const len = Math.hypot(v.x, v.y, v.z);
  assert.ok(Number.isFinite(len), `${label} must be finite`);
  assert.ok(Math.abs(len - 1) < 1e-3, `${label} must be unit length, got ${len}`);
}

test('sampleStreetcatPose produces finite normalized poses across multiple loops', () => {
  for (let i = 0; i <= 250; i++) {
    const t = (i / 250) * STREETCAT_CYCLE_DURATION * 2.2;
    const pose = sampleStreetcatPose(t);
    assert.ok(Number.isFinite(pose.rootYaw), 'rootYaw');
    assert.ok(Number.isFinite(pose.hipOffsetY), 'hipOffsetY');
    assert.ok(Number.isFinite(pose.tailSweep), 'tailSweep');
    assert.ok(Math.abs(pose.tailSweep) <= 1.01, 'tailSweep bounds');
    assert.ok(pose.tailLift >= 0 && pose.tailLift <= 1.01, 'tailLift bounds');
    assertUnitVec(pose.upperArmL, 'upperArmL');
    assertUnitVec(pose.foreArmL, 'foreArmL');
    assertUnitVec(pose.upperArmR, 'upperArmR');
    assertUnitVec(pose.foreArmR, 'foreArmR');
    assertUnitVec(pose.thighL, 'thighL');
    assertUnitVec(pose.shinL, 'shinL');
    assertUnitVec(pose.thighR, 'thighR');
    assertUnitVec(pose.shinR, 'shinR');
  }
  assert.equal(sampleStreetcatPose(Number.NaN).phase, 'kick_shield');
  assert.equal(sampleStreetcatPose(-3).phase, 'kick_shield');
});

test('streetcat choreography hits all reference phases and loops seamlessly', () => {
  assert.equal(sampleStreetcatPose(0.2).phase, 'kick_shield');
  assert.equal(sampleStreetcatPose(1.5).phase, 'stomp_dip');
  assert.equal(sampleStreetcatPose(2.4).phase, 'kick_forward');
  assert.equal(sampleStreetcatPose(3.5).phase, 'tilt_kick');
  assert.equal(sampleStreetcatPose(4.7).phase, 'high_knee_up');
  assert.equal(sampleStreetcatPose(5.6).phase, 'drop_in');
  assert.equal(sampleStreetcatPose(6.5).phase, 'paw_groove_l');
  assert.equal(sampleStreetcatPose(7.8).phase, 'paw_groove_r');
  assert.equal(sampleStreetcatPose(11.0).phase, 'pop_reset');

  const end = sampleStreetcatPose(STREETCAT_CYCLE_DURATION - 0.001);
  const start = sampleStreetcatPose(0);
  assert.ok(Math.abs(end.hipOffsetY - start.hipOffsetY) < 0.05);
  assert.ok(Math.abs(end.tailSweep - start.tailSweep) < 0.08);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeAngeredTeacherStats,
  getFailAngerMessage,
  getNeutralTeacherLabel,
  getPassReactionMessage,
  getTeacherForSubject,
} from './teacherAnger';

test('getTeacherForSubject maps math, science, and literature to their specific teachers', () => {
  assert.equal(getTeacherForSubject('math'), 'circle');
  assert.equal(getTeacherForSubject('science'), 'bloomie');
  assert.equal(getTeacherForSubject('literature'), 'thavel');
});

test('neutral labels and pass messages reflect calm teachers', () => {
  assert.match(getNeutralTeacherLabel('circle'), /Спокойна/);
  assert.match(getNeutralTeacherLabel('bloomie'), /Спокойна/);
  assert.match(getNeutralTeacherLabel('thavel'), /Спокойна/);
  assert.match(getPassReactionMessage('math'), /Miss Circle/);
  assert.match(getPassReactionMessage('science'), /Miss Bloomie/);
  assert.match(getPassReactionMessage('literature'), /Miss Thavel/);
});

test('fail anger messages name only the matching subject teacher and scale stats', () => {
  assert.match(getFailAngerMessage('math', 1, 'wrong'), /Miss Circle/);
  assert.match(getFailAngerMessage('science', 1, 'timeout'), /Miss Bloomie/);
  assert.match(getFailAngerMessage('literature', 2, 'wrong'), /Miss Thavel/);

  const c1 = computeAngeredTeacherStats('circle', 1);
  const c2 = computeAngeredTeacherStats('circle', 2);
  assert.ok(c2.chaseSpeed > c1.chaseSpeed);

  const b1 = computeAngeredTeacherStats('bloomie', 1);
  assert.ok((b1.hearingMult ?? 0) > 1.65);

  const t1 = computeAngeredTeacherStats('thavel', 1);
  const t2 = computeAngeredTeacherStats('thavel', 2);
  assert.ok(t2.baseVisionRange > t1.baseVisionRange);
});

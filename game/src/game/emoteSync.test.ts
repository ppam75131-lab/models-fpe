import assert from 'node:assert/strict';
import test from 'node:test';
import {
  areEmoteRigsCompatible,
  findNearbyEmoteLeader,
  isEmoteCompatibleWithChar,
  pickAudioEmoteLeader,
  type EmoteSyncCandidate,
} from './emoteSync.ts';

function makeCandidate(overrides: Partial<EmoteSyncCandidate>): EmoteSyncCandidate {
  return {
    slot: 0,
    characterId: 'abbie',
    x: 0,
    y: 0,
    z: 0,
    inClaireRoom: 'none',
    activeEmote: null,
    emoteTime: 0,
    emoteDuration: 0,
    emoteStartOrder: 0,
    active: true,
    ...overrides,
  };
}

test('findNearbyEmoteLeader picks the player who started their music emote first within range', () => {
  const p1 = makeCandidate({ slot: 0, activeEmote: 'wave', emoteTime: 3.2, emoteStartOrder: 1 });
  const p2 = makeCandidate({ slot: 1, x: 3, activeEmote: 'dance', emoteTime: 0.4, emoteStartOrder: 2 });
  const p3 = makeCandidate({ slot: 2, x: 2, activeEmote: 'dance', emoteTime: 1.5, emoteStartOrder: 3 });

  const leaderForP2 = findNearbyEmoteLeader(p2, [p1, p2, p3]);
  assert.equal(leaderForP2?.slot, 0);

  const leaderForP1 = findNearbyEmoteLeader(p1, [p1, p2, p3]);
  assert.equal(leaderForP1?.slot, 2);
});

test('findNearbyEmoteLeader ignores distant players, different rooms, and non-music emotes', () => {
  const p1 = makeCandidate({ slot: 0, activeEmote: 'sit', emoteTime: 5.0, emoteStartOrder: 1 });
  const p2 = makeCandidate({ slot: 1, x: 20, activeEmote: 'dance', emoteTime: 4.0, emoteStartOrder: 2 });
  const p3 = makeCandidate({ slot: 2, x: 1, inClaireRoom: 'good', activeEmote: 'wave', emoteTime: 4.0, emoteStartOrder: 3 });
  const actor = makeCandidate({ slot: 3, x: 1, z: 1 });

  assert.equal(findNearbyEmoteLeader(actor, [p1, p2, p3, actor]), null);
});

test('pickAudioEmoteLeader chooses earliest start order on simultaneous tie and respects compatibility', () => {
  const p1 = makeCandidate({ slot: 0, characterId: 'zip', activeEmote: 'zip_akage', emoteTime: 1.0, emoteStartOrder: 5 });
  const p2 = makeCandidate({ slot: 1, characterId: 'zip', activeEmote: 'zip_static', emoteTime: 1.02, emoteStartOrder: 2 });

  assert.equal(pickAudioEmoteLeader([p1, p2])?.slot, 1);
  assert.equal(areEmoteRigsCompatible('abbie', 'bubble'), true);
  assert.equal(areEmoteRigsCompatible('abbie', 'zip'), false);
  assert.equal(isEmoteCompatibleWithChar('zip_akage', 'zip'), true);
  assert.equal(isEmoteCompatibleWithChar('zip_akage', 'abbie'), false);
});

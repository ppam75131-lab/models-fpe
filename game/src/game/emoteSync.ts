import { isMusicEmote, isZipEmote, type EmoteId } from './emotes.ts';
import type { CharacterId, PlayerSlot } from './types.ts';

export const EMOTE_SYNC_RADIUS = 11.0;
export const EMOTE_SYNC_VERTICAL_MAX = 3.2;

export interface EmoteSyncCandidate {
  slot: PlayerSlot;
  characterId: CharacterId;
  x: number;
  y: number;
  z: number;
  inClaireRoom: 'none' | 'good' | 'bad';
  activeEmote: EmoteId | null;
  emoteTime: number;
  emoteDuration: number;
  emoteStartOrder: number;
  active: boolean;
}

export function areEmoteRigsCompatible(a: CharacterId, b: CharacterId): boolean {
  return (a === 'zip') === (b === 'zip');
}

export function isEmoteCompatibleWithChar(emoteId: EmoteId, characterId: CharacterId): boolean {
  return isZipEmote(emoteId) ? characterId === 'zip' : characterId !== 'zip';
}

export function arePlayersInEmoteRange(
  a: Pick<EmoteSyncCandidate, 'x' | 'y' | 'z' | 'inClaireRoom'>,
  b: Pick<EmoteSyncCandidate, 'x' | 'y' | 'z' | 'inClaireRoom'>,
  radius = EMOTE_SYNC_RADIUS,
): boolean {
  if (a.inClaireRoom !== b.inClaireRoom) return false;
  if (Math.abs(a.y - b.y) > EMOTE_SYNC_VERTICAL_MAX) return false;
  return Math.hypot(a.x - b.x, a.z - b.z) <= radius;
}

/**
 * Returns the earliest-started active music-emoting player within range of `actor`
 * (excluding `actor` itself), or `null` if nobody nearby is playing a music emote.
 *
 * Leader priority:
 * 1) Larger `emoteTime` (started earlier; works cleanly across both local & online players)
 * 2) Smaller `emoteStartOrder` (tie-breaker for simultaneous starts)
 * 3) Smaller `slot`
 */
export function findNearbyEmoteLeader(
  actor: EmoteSyncCandidate,
  candidates: readonly EmoteSyncCandidate[],
  radius = EMOTE_SYNC_RADIUS,
): EmoteSyncCandidate | null {
  let leader: EmoteSyncCandidate | null = null;
  for (const c of candidates) {
    if (!c.active || c.slot === actor.slot) continue;
    if (!c.activeEmote || !isMusicEmote(c.activeEmote)) continue;
    if (!arePlayersInEmoteRange(actor, c, radius)) continue;

    if (!leader) {
      leader = c;
      continue;
    }

    const timeDiff = c.emoteTime - leader.emoteTime;
    if (timeDiff > 0.08) {
      leader = c;
    } else if (Math.abs(timeDiff) <= 0.08) {
      if (
        c.emoteStartOrder < leader.emoteStartOrder ||
        (c.emoteStartOrder === leader.emoteStartOrder && c.slot < leader.slot)
      ) {
        leader = c;
      }
    }
  }
  return leader;
}

/**
 * Picks the single global music leader among a set of active local players (used when
 * both split-screen viewports share one audio output, so tracks never clash or double).
 */
export function pickAudioEmoteLeader(
  candidates: readonly EmoteSyncCandidate[],
): EmoteSyncCandidate | null {
  let leader: EmoteSyncCandidate | null = null;
  for (const c of candidates) {
    if (!c.active || !c.activeEmote || !isMusicEmote(c.activeEmote)) continue;
    if (!leader) {
      leader = c;
      continue;
    }
    const timeDiff = c.emoteTime - leader.emoteTime;
    if (timeDiff > 0.08) {
      leader = c;
    } else if (Math.abs(timeDiff) <= 0.08) {
      if (
        c.emoteStartOrder < leader.emoteStartOrder ||
        (c.emoteStartOrder === leader.emoteStartOrder && c.slot < leader.slot)
      ) {
        leader = c;
      }
    }
  }
  return leader;
}

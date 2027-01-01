import { DAI_DAI_KIRAI_DURATION } from './daiDaiKiraiEmote';
import type { CharacterId } from './types';

export type EmoteId =
  | 'wave'
  | 'dance'
  | 'cheer'
  | 'panic'
  | 'sit'
  | 'shrug'
  | 'zip_akage'
  | 'zip_running'
  | 'zip_static';

export interface EmoteDef {
  id: EmoteId;
  index: 0 | 1 | 2 | 3 | 4 | 5;
  label: string;
  shortLabel: string;
  loop: boolean;
  /** Duration in seconds for one-shot emotes (0 = loops until cancelled) */
  duration: number;
  accentHex: string;
}

/**
 * 6 student emotes shown in the radial Emote Wheel (B / R3) for Abbie & Bubble.
 * Existing EmoteId string keys are kept intact for multiplayer protocol compatibility.
 */
export const EMOTE_SLOTS: readonly EmoteDef[] = [
  {
    id: 'wave',
    index: 0,
    label: 'Dai Dai Dai Kirai',
    shortLabel: 'Dai Dai',
    loop: false,
    duration: DAI_DAI_KIRAI_DURATION,
    accentHex: '#ef4444',
  },
  {
    id: 'dance',
    index: 1,
    label: 'Streetcat',
    shortLabel: 'Streetcat',
    loop: true,
    duration: 0,
    accentHex: '#facc15',
  },
  {
    id: 'cheer',
    index: 2,
    label: 'Радость (Ура!)',
    shortLabel: 'Ура!',
    loop: false,
    duration: 2.2,
    accentHex: '#22c55e',
  },
  {
    id: 'panic',
    index: 3,
    label: 'Паника',
    shortLabel: 'Паника',
    loop: true,
    duration: 0,
    accentHex: '#dc2626',
  },
  {
    id: 'sit',
    index: 4,
    label: 'Сесть на пол',
    shortLabel: 'Сесть',
    loop: true,
    duration: 0,
    accentHex: '#a855f7',
  },
  {
    id: 'shrug',
    index: 5,
    label: 'Пожать плечами',
    shortLabel: 'Не знаю',
    loop: false,
    duration: 2.3,
    accentHex: '#f97316',
  },
] as const;

/**
 * Zip's dedicated 3-slot emote wheel using her custom GLB animations synced to music.
 */
export const ZIP_EMOTE_SLOTS: readonly EmoteDef[] = [
  {
    id: 'zip_akage',
    index: 0,
    label: 'AKAGE meme',
    shortLabel: 'AKAGE',
    loop: true,
    duration: 0,
    accentHex: '#ef4444',
  },
  {
    id: 'zip_running',
    index: 1,
    label: 'Running',
    shortLabel: 'Running',
    loop: true,
    duration: 0,
    accentHex: '#38bdf8',
  },
  {
    id: 'zip_static',
    index: 2,
    label: 'STATIC',
    shortLabel: 'STATIC',
    loop: true,
    duration: 0,
    accentHex: '#facc15',
  },
] as const;

const ALL_EMOTES: readonly EmoteDef[] = [...EMOTE_SLOTS, ...ZIP_EMOTE_SLOTS];
const EMOTE_ID_SET = new Set<string>(ALL_EMOTES.map((e) => e.id));

export function getEmoteSlotsForCharacter(characterId?: CharacterId): readonly EmoteDef[] {
  return characterId === 'zip' ? ZIP_EMOTE_SLOTS : EMOTE_SLOTS;
}

export function isEmoteId(value: unknown): value is EmoteId {
  return typeof value === 'string' && EMOTE_ID_SET.has(value);
}

export function isZipEmote(id: EmoteId | null | undefined): id is 'zip_akage' | 'zip_running' | 'zip_static' {
  return id === 'zip_akage' || id === 'zip_running' || id === 'zip_static';
}

export function isMusicEmote(id: EmoteId | null | undefined): boolean {
  return (
    id === 'wave' ||
    id === 'dance' ||
    id === 'zip_akage' ||
    id === 'zip_running' ||
    id === 'zip_static'
  );
}

export function getEmoteDef(id: EmoteId): EmoteDef {
  return ALL_EMOTES.find((e) => e.id === id) ?? EMOTE_SLOTS[0];
}

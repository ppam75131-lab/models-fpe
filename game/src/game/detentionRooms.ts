import type { ExamSubject, Rect2D } from './types.ts';

export type DetentionTeacherId = 'circle' | 'bloomie' | 'thavel';

export const MAX_DETENTION_ESCAPES = 3;
export const MAX_PLAYER_KEYS = 2;
export const DETENTION_CARRY_SPEED = 3.85;
export const DETENTION_CARRY_MAX_SECONDS = 18.0;
export const DETENTION_LOCKPICK_GOOD = 0.34;
export const DETENTION_LOCKPICK_GREAT = 0.56;
export const DETENTION_LOCKPICK_MISS_PENALTY = 0.14;

export interface DetentionRoomDef {
  teacherId: DetentionTeacherId;
  teacherName: string;
  subject: ExamSubject;
  roomName: string;
  shortName: string;
  colorHex: string;
  threeHex: number;
  // Center of the doorway in world XZ
  doorX: number;
  doorZ: number;
  // Outward unit normal pointing into the corridor (away from classroom interior)
  doorNx: number;
  doorNz: number;
  // Walkable point right outside the door in the corridor
  doorOutX: number;
  doorOutZ: number;
  // Walkable drop spot inside the classroom (clear of desks)
  inX: number;
  inZ: number;
  // Facing yaw when dropped inside (facing toward the locked door)
  inYaw: number;
  // Solid doorway barrier rect when locked (blocks both player & teachers)
  barrier: Rect2D;
  // Visual seal rotation around Y axis so seal lies flat across doorway
  sealRotY: number;
  sealWidth: number;
  // Classroom interior bounds (used to keep carried/detained players safely inside)
  interiorBounds: Rect2D;
}

// Verified directly against public/models/fpe_school_nav.bin (0.2m cell grid):
// - Math (Miss Circle): single East doorway at x=6.2, z=[-73.2..-70.2]
// - Science (Miss Bloomie): single East doorway at x=6.2, z=[-56.6..-53.6]
// - Literature/Languages (Miss Thavel): single West doorway at x=13.7, z=[-67.6..-64.6]
export const DETENTION_ROOMS: Record<DetentionTeacherId, DetentionRoomDef> = {
  circle: {
    teacherId: 'circle',
    teacherName: 'Miss Circle',
    subject: 'math',
    roomName: 'Математика',
    shortName: 'Матем.',
    colorHex: '#dc2626',
    threeHex: 0xdc2626,
    doorX: 6.2,
    doorZ: -71.7,
    doorNx: 1,
    doorNz: 0,
    doorOutX: 8.4,
    doorOutZ: -71.7,
    inX: 2.0,
    inZ: -70.0,
    inYaw: -Math.PI / 2,
    barrier: { minX: 5.55, maxX: 6.95, minZ: -73.8, maxZ: -69.6 },
    sealRotY: Math.PI / 2,
    sealWidth: 3.1,
    interiorBounds: { minX: -5.4, maxX: 5.5, minZ: -74.5, maxZ: -59.0 },
  },
  bloomie: {
    teacherId: 'bloomie',
    teacherName: 'Miss Bloomie',
    subject: 'science',
    roomName: 'Наука',
    shortName: 'Наука',
    colorHex: '#eab308',
    threeHex: 0xfacc15,
    doorX: 6.2,
    doorZ: -55.1,
    doorNx: 1,
    doorNz: 0,
    doorOutX: 8.4,
    doorOutZ: -55.1,
    inX: 0.0,
    inZ: -53.5,
    inYaw: -Math.PI / 2,
    barrier: { minX: 5.55, maxX: 6.95, minZ: -57.2, maxZ: -53.0 },
    sealRotY: Math.PI / 2,
    sealWidth: 3.1,
    interiorBounds: { minX: -5.4, maxX: 5.5, minZ: -57.5, maxZ: -42.2 },
  },
  thavel: {
    teacherId: 'thavel',
    teacherName: 'Miss Thavel',
    subject: 'literature',
    roomName: 'Литература',
    shortName: 'Лит-ра',
    colorHex: '#9333ea',
    threeHex: 0xa855f7,
    doorX: 13.7,
    doorZ: -66.1,
    doorNx: -1,
    doorNz: 0,
    doorOutX: 11.4,
    doorOutZ: -66.1,
    inX: 16.5,
    inZ: -66.0,
    inYaw: Math.PI / 2,
    barrier: { minX: 12.95, maxX: 14.35, minZ: -68.2, maxZ: -64.0 },
    sealRotY: Math.PI / 2,
    sealWidth: 3.1,
    interiorBounds: { minX: 14.3, maxX: 25.4, minZ: -71.5, maxZ: -56.0 },
  },
};

export const DETENTION_ROOM_LIST: ReadonlyArray<DetentionRoomDef> = [
  DETENTION_ROOMS.circle,
  DETENTION_ROOMS.bloomie,
  DETENTION_ROOMS.thavel,
];

export interface SchoolKeyDef {
  id: string;
  x: number;
  z: number;
  y: number;
  roomLabel: string;
}

export const KEY_SPAWN_POOL: ReadonlyArray<SchoolKeyDef> = [
  { id: 'key_staff', x: 11.0, z: -12.0, y: 0.78, roomLabel: 'Учительская' },
  { id: 'key_cafe', x: 40.5, z: -22.0, y: 0.78, roomLabel: 'Кафетерий' },
  { id: 'key_archive', x: 34.0, z: -94.0, y: 0.78, roomLabel: 'Архив' },
  { id: 'key_mid', x: 14.0, z: -31.0, y: 0.78, roomLabel: 'Холл' },
  { id: 'key_gym', x: -38.0, z: -12.0, y: 0.78, roomLabel: 'Спортзал' },
];

export function pickRandomKeySpawns(
  count = 2,
  isClearFn?: (x: number, z: number) => boolean,
): SchoolKeyDef[] {
  const copy = [...KEY_SPAWN_POOL];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  const clear = copy.filter((k) => !isClearFn || isClearFn(k.x, k.z));
  const pool = clear.length >= count ? clear : copy;
  return pool.slice(0, count);
}

export function isDetentionTeacherId(id: string): id is DetentionTeacherId {
  return id === 'circle' || id === 'bloomie' || id === 'thavel';
}

export function isPointInBarrierRect(
  x: number,
  z: number,
  rect: Rect2D,
  pad: number,
): boolean {
  return (
    x >= rect.minX - pad &&
    x <= rect.maxX + pad &&
    z >= rect.minZ - pad &&
    z <= rect.maxZ + pad
  );
}

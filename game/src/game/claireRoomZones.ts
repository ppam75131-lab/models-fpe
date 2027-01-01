export type ClaireVariant = 'princess' | 'demon';
export type ClairePoseMood =
  | 'calm'
  | 'curious'
  | 'playful'
  | 'wary'
  | 'annoyed'
  | 'transforming'
  | 'demon_hunt'
  | 'demon_search';

// Place Claire's Room far from FPESchool.glb (school spans x ∈ [-68..64], z ∈ [-108..6])
export const CLAIRE_WORLD_OFFSET_POS = { x: 420, y: 0, z: 0 } as const;

// Exact green "Claire" door inside FPESchool.glb (verified from col_schoolDemonDoor -> ClaireDoor)
export const SCHOOL_CLAIRE_DOOR_POS = { x: 62.55, y: 0, z: -59.67 } as const;
export const SCHOOL_CLAIRE_EXIT_RETURN_POS = { x: 60.4, z: -59.67, yaw: Math.PI / 2 } as const;

// Pure coordinate fallbacks used by authoritative server simulation
export const CLAIRE_GOOD_MIN_Y = 0;
export const CLAIRE_BAD_MIN_Y = -39.06;
export const CLAIRE_GOOD_DOOR_FALLBACK = { x: 420, y: 0, z: 64.58 } as const;
export const CLAIRE_GOOD_SPAWN_FALLBACK = { x: 420, y: 0, z: 59.38 } as const;
export const CLAIRE_GOOD_HOME_FALLBACK = { x: 421.2, y: 0, z: 46.08 } as const;
export const CLAIRE_BAD_DOOR_FALLBACK = { x: 420, y: -39.06, z: 63.58 } as const;
export const CLAIRE_BAD_SPAWN_FALLBACK = { x: 418, y: -39.06, z: 24.0 } as const;
export const CLAIRE_BAD_HOME_FALLBACK = { x: 421.5, y: -39.06, z: 9.0 } as const;

export function clampToClaireRoomBounds(
  worldX: number,
  worldZ: number,
  margin = 2.5,
): { x: number; z: number } {
  const maxR = 62.5 - margin;
  const minX = CLAIRE_WORLD_OFFSET_POS.x - maxR;
  const maxX = CLAIRE_WORLD_OFFSET_POS.x + maxR;
  const minZ = CLAIRE_WORLD_OFFSET_POS.z - maxR;
  const maxZ = CLAIRE_WORLD_OFFSET_POS.z + maxR;
  return {
    x: worldX < minX ? minX : worldX > maxX ? maxX : worldX,
    z: worldZ < minZ ? minZ : worldZ > maxZ ? maxZ : worldZ,
  };
}

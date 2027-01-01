import type { CharacterId } from './types.ts';

export interface CharacterModifiers {
  /** Multiplier applied to step/sprint noise level and hearing radius (e.g. 0.7 = -30% noise) */
  noiseMult: number;
  /** Multiplier applied to locker & desk enter/exit speed (e.g. 1.25 = +25% faster) */
  hideSpeedMult: number;
  /** Starting count of crumpled paper balls */
  paperBallsStart: number;
  /** Maximum carry capacity of crumpled paper balls */
  paperBallsMax: number;
  /** Multiplier applied to flashlight beam distance (e.g. 1.2 = +20% range) */
  flashlightRangeMult: number;
  /** Multiplier applied to flashlight brightness intensity (e.g. 1.2 = +20% intensity) */
  flashlightIntensityMult: number;
}

export const CHARACTER_PERK_CONFIG: Record<CharacterId, CharacterModifiers> = {
  abbie: {
    noiseMult: 0.7,
    hideSpeedMult: 1.25,
    paperBallsStart: 3,
    paperBallsMax: 6,
    flashlightRangeMult: 1.0,
    flashlightIntensityMult: 1.0,
  },
  bubble: {
    noiseMult: 1.0,
    hideSpeedMult: 1.0,
    paperBallsStart: 4,
    paperBallsMax: 8,
    flashlightRangeMult: 1.2,
    flashlightIntensityMult: 1.2,
  },
  zip: {
    noiseMult: 0.85,
    hideSpeedMult: 1.15,
    paperBallsStart: 3,
    paperBallsMax: 7,
    flashlightRangeMult: 1.1,
    flashlightIntensityMult: 1.05,
  },
};

export interface CharacterDef {
  id: CharacterId;
  name: string;
  perkTitle: string;
  perkSummary: string;
  subtitle: string;
  is3d: boolean;
  modelUrl: string;
  accentColor: string;
  modifiers: CharacterModifiers;
}

export const CHARACTER_ROSTER: CharacterDef[] = [
  {
    id: 'abbie',
    name: 'Abbie',
    perkTitle: 'Тихоня',
    perkSummary: '−30% шум шагов/бега · +25% скорость укрытий',
    subtitle: '3D модель',
    is3d: true,
    modelUrl: '/models/abbie.glb',
    accentColor: '#0ea5e9',
    modifiers: CHARACTER_PERK_CONFIG.abbie,
  },
  {
    id: 'bubble',
    name: 'Bubble',
    perkTitle: 'Наблюдатель',
    perkSummary: '4/8 бумажек · +20% дальность и яркость фонарика',
    subtitle: '3D модель',
    is3d: true,
    modelUrl: '/models/bubble.glb',
    accentColor: '#38bdf8',
    modifiers: CHARACTER_PERK_CONFIG.bubble,
  },
  {
    id: 'zip',
    name: 'Zip',
    perkTitle: 'Ловкач',
    perkSummary: '−15% шум · +15% скорость укрытий · свои эмоции',
    subtitle: '3D модель',
    is3d: true,
    modelUrl: '/models/zip.glb',
    accentColor: '#facc15',
    modifiers: CHARACTER_PERK_CONFIG.zip,
  },
];

export function getCharacterDef(id: CharacterId): CharacterDef {
  return CHARACTER_ROSTER.find((c) => c.id === id) ?? CHARACTER_ROSTER[0];
}

export function getCharacterModifiers(id: CharacterId): CharacterModifiers {
  return CHARACTER_PERK_CONFIG[id] ?? CHARACTER_PERK_CONFIG.abbie;
}

import { CameraViewMode, SplitOrientation } from './types';

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';
export type EffectsQuality = 'low' | 'medium' | 'high';

export interface GameSettings {
  // Graphics
  graphicsPreset: GraphicsPreset;
  renderScale: number; // 0.65 | 0.85 | 1.0 | 1.25
  drawDistance: number; // 32 | 44 | 58
  fpsLimit: 0 | 30 | 60; // 0 = unlimited / display VSync
  effectsQuality: EffectsQuality;
  fov: number; // 60..95
  showFps: boolean;

  // Controls
  mouseSensitivity: number; // 0.3..2.5
  padSensitivity: number; // 0.3..2.5
  invertY: boolean;
  headBob: boolean;
  cameraView: CameraViewMode;
  gamepadDeadzone: number; // 0.08..0.32
  vibration: boolean;

  // Audio
  muted: boolean;
  masterVolume: number; // 0..100
  musicVolume: number; // 0..100
  ambienceVolume: number; // 0..100
  sfxVolume: number; // 0..100
  audioSinkP1: string; // 'default' or MediaDeviceInfo.deviceId
  audioSinkP2: string; // 'default' or MediaDeviceInfo.deviceId

  // Gameplay
  splitOrientation: SplitOrientation;
  showHints: boolean;
  playerName: string;
}

export const SETTINGS_STORAGE_KEY = 'fpe_night_detention_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsPreset: 'high',
  renderScale: 1.0,
  drawDistance: 44,
  fpsLimit: 60,
  effectsQuality: 'medium',
  fov: 72,
  showFps: true,

  mouseSensitivity: 1.0,
  padSensitivity: 1.0,
  invertY: false,
  headBob: true,
  cameraView: '3p',
  gamepadDeadzone: 0.15,
  vibration: true,

  muted: false,
  masterVolume: 85,
  musicVolume: 70,
  ambienceVolume: 75,
  sfxVolume: 90,
  audioSinkP1: 'default',
  audioSinkP2: 'default',

  splitOrientation: 'horizontal',
  showHints: true,
  playerName: 'Ученик',
};

export const GRAPHICS_PRESETS: Record<
  GraphicsPreset,
  Pick<GameSettings, 'renderScale' | 'drawDistance' | 'effectsQuality' | 'fpsLimit'>
> = {
  low: {
    renderScale: 0.65,
    drawDistance: 32,
    effectsQuality: 'low',
    fpsLimit: 60,
  },
  medium: {
    renderScale: 0.85,
    drawDistance: 40,
    effectsQuality: 'medium',
    fpsLimit: 60,
  },
  high: {
    renderScale: 1.0,
    drawDistance: 48,
    effectsQuality: 'medium',
    fpsLimit: 60,
  },
  ultra: {
    renderScale: 1.25,
    drawDistance: 58,
    effectsQuality: 'high',
    fpsLimit: 0,
  },
};

function clamp(v: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, v));
}

export function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const preset: GraphicsPreset =
      parsed.graphicsPreset === 'low' ||
      parsed.graphicsPreset === 'medium' ||
      parsed.graphicsPreset === 'high' ||
      parsed.graphicsPreset === 'ultra'
        ? parsed.graphicsPreset
        : DEFAULT_SETTINGS.graphicsPreset;
    const eff: EffectsQuality =
      parsed.effectsQuality === 'low' ||
      parsed.effectsQuality === 'medium' ||
      parsed.effectsQuality === 'high'
        ? parsed.effectsQuality
        : DEFAULT_SETTINGS.effectsQuality;
    const fpsLimit: 0 | 30 | 60 =
      parsed.fpsLimit === 0 || parsed.fpsLimit === 30 || parsed.fpsLimit === 60
        ? parsed.fpsLimit
        : DEFAULT_SETTINGS.fpsLimit;

    return {
      graphicsPreset: preset,
      renderScale: clamp(Number(parsed.renderScale), 0.5, 1.5, DEFAULT_SETTINGS.renderScale),
      drawDistance: clamp(Number(parsed.drawDistance), 26, 70, DEFAULT_SETTINGS.drawDistance),
      fpsLimit,
      effectsQuality: eff,
      fov: clamp(Math.round(Number(parsed.fov)), 60, 95, DEFAULT_SETTINGS.fov),
      showFps: typeof parsed.showFps === 'boolean' ? parsed.showFps : DEFAULT_SETTINGS.showFps,

      mouseSensitivity: clamp(
        Number(parsed.mouseSensitivity),
        0.3,
        2.5,
        DEFAULT_SETTINGS.mouseSensitivity,
      ),
      padSensitivity: clamp(
        Number(parsed.padSensitivity),
        0.3,
        2.5,
        DEFAULT_SETTINGS.padSensitivity,
      ),
      invertY: typeof parsed.invertY === 'boolean' ? parsed.invertY : DEFAULT_SETTINGS.invertY,
      headBob: typeof parsed.headBob === 'boolean' ? parsed.headBob : DEFAULT_SETTINGS.headBob,
      cameraView: parsed.cameraView === '1p' ? '1p' : '3p',
      gamepadDeadzone: clamp(
        Number(parsed.gamepadDeadzone),
        0.08,
        0.32,
        DEFAULT_SETTINGS.gamepadDeadzone,
      ),
      vibration:
        typeof parsed.vibration === 'boolean' ? parsed.vibration : DEFAULT_SETTINGS.vibration,

      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_SETTINGS.muted,
      masterVolume: clamp(
        Math.round(Number(parsed.masterVolume)),
        0,
        100,
        DEFAULT_SETTINGS.masterVolume,
      ),
      musicVolume: clamp(
        Math.round(Number(parsed.musicVolume)),
        0,
        100,
        DEFAULT_SETTINGS.musicVolume,
      ),
      ambienceVolume: clamp(
        Math.round(Number(parsed.ambienceVolume)),
        0,
        100,
        DEFAULT_SETTINGS.ambienceVolume,
      ),
      sfxVolume: clamp(
        Math.round(Number(parsed.sfxVolume)),
        0,
        100,
        DEFAULT_SETTINGS.sfxVolume,
      ),
      audioSinkP1:
        typeof parsed.audioSinkP1 === 'string' && parsed.audioSinkP1.trim().length > 0
          ? parsed.audioSinkP1.trim().slice(0, 160)
          : DEFAULT_SETTINGS.audioSinkP1,
      audioSinkP2:
        typeof parsed.audioSinkP2 === 'string' && parsed.audioSinkP2.trim().length > 0
          ? parsed.audioSinkP2.trim().slice(0, 160)
          : DEFAULT_SETTINGS.audioSinkP2,

      splitOrientation: parsed.splitOrientation === 'vertical' ? 'vertical' : 'horizontal',
      showHints:
        typeof parsed.showHints === 'boolean' ? parsed.showHints : DEFAULT_SETTINGS.showHints,
      playerName:
        typeof parsed.playerName === 'string' && parsed.playerName.trim().length > 0
          ? parsed.playerName.trim().slice(0, 18)
          : DEFAULT_SETTINGS.playerName,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

import type { InputDeviceKind } from './types';

export interface PadGlyphSet {
  isPad: boolean;
  family: 'keyboard' | 'xbox' | 'ps';
  confirm: string;
  back: string;
  alt: string;
  top: string;
  prev: string;
  next: string;
  dpad: string;
  leftArrow: string;
  rightArrow: string;
  upArrow: string;
  downArrow: string;
}

export function getPadGlyphs(deviceKind: InputDeviceKind): PadGlyphSet {
  if (deviceKind === 'ps4') {
    return {
      isPad: true,
      family: 'ps',
      confirm: '✕',
      back: '○',
      alt: '□',
      top: '△',
      prev: 'L1',
      next: 'R1',
      dpad: 'D-Pad',
      leftArrow: '←',
      rightArrow: '→',
      upArrow: '↑',
      downArrow: '↓',
    };
  }
  if (deviceKind === 'xbox' || deviceKind === 'gamepad') {
    return {
      isPad: true,
      family: 'xbox',
      confirm: 'A',
      back: 'B',
      alt: 'X',
      top: 'Y',
      prev: 'LB',
      next: 'RB',
      dpad: 'D-Pad',
      leftArrow: '←',
      rightArrow: '→',
      upArrow: '↑',
      downArrow: '↓',
    };
  }
  return {
    isPad: false,
    family: 'keyboard',
    confirm: 'Enter',
    back: 'Esc',
    alt: 'A',
    top: 'W',
    prev: 'Q',
    next: 'E',
    dpad: 'Стрелки',
    leftArrow: '←',
    rightArrow: '→',
    upArrow: '↑',
    downArrow: '↓',
  };
}

export interface QuizPadRawState {
  buttons: boolean[];
  axes: number[];
}

export interface QuizPadEvents {
  leftJust: boolean;
  rightJust: boolean;
  upJust: boolean;
  downJust: boolean;
  leftHeld: boolean;
  rightHeld: boolean;
  confirmJust: boolean;
  confirmHeld: boolean;
  confirmReleased: boolean;
  backJust: boolean;
  altJust: boolean;
  topJust: boolean;
  prevJust: boolean;
  nextJust: boolean;
}

export interface QuizPadTrackerState {
  prevButtons: boolean[];
  prevDirX: -1 | 0 | 1;
  prevDirY: -1 | 0 | 1;
  /** Guard so holding A / Cross when opening a test never clicks immediately on frame 1 */
  waitConfirmRelease: boolean;
}

export function createQuizPadTracker(): QuizPadTrackerState {
  return {
    prevButtons: [],
    prevDirX: 0,
    prevDirY: 0,
    waitConfirmRelease: true,
  };
}

export function stepQuizPadTracker(
  tracker: QuizPadTrackerState,
  raw: QuizPadRawState | null,
  deadzone = 0.45,
): QuizPadEvents {
  const empty: QuizPadEvents = {
    leftJust: false,
    rightJust: false,
    upJust: false,
    downJust: false,
    leftHeld: false,
    rightHeld: false,
    confirmJust: false,
    confirmHeld: false,
    confirmReleased: false,
    backJust: false,
    altJust: false,
    topJust: false,
    prevJust: false,
    nextJust: false,
  };
  if (!raw) {
    tracker.waitConfirmRelease = false;
    return empty;
  }

  const btns = raw.buttons;
  const ax0 = raw.axes[0] ?? 0;
  const ax1 = raw.axes[1] ?? 0;
  const prevB = tracker.prevButtons;
  const wasBtn = (i: number) => Boolean(prevB[i]);
  const isBtn = (i: number) => Boolean(btns[i]);
  const justBtn = (i: number) => isBtn(i) && !wasBtn(i);

  const wasWaitingConfirmRelease = tracker.waitConfirmRelease;
  const rawConfirmHeld = isBtn(0);
  if (tracker.waitConfirmRelease) {
    if (!rawConfirmHeld) {
      tracker.waitConfirmRelease = false;
    }
  }

  const confirmHeld = !wasWaitingConfirmRelease && rawConfirmHeld;
  const confirmJust = !wasWaitingConfirmRelease && justBtn(0);
  const confirmReleased = !wasWaitingConfirmRelease && !rawConfirmHeld && wasBtn(0);

  const dLeft = isBtn(14);
  const dRight = isBtn(15);
  const dUp = isBtn(12);
  const dDown = isBtn(13);

  const dirX: -1 | 0 | 1 =
    dLeft || ax0 < -deadzone ? -1 : dRight || ax0 > deadzone ? 1 : 0;
  const dirY: -1 | 0 | 1 =
    dUp || ax1 < -deadzone ? -1 : dDown || ax1 > deadzone ? 1 : 0;

  const leftJust = dirX === -1 && tracker.prevDirX !== -1;
  const rightJust = dirX === 1 && tracker.prevDirX !== 1;
  const upJust = dirY === -1 && tracker.prevDirY !== -1;
  const downJust = dirY === 1 && tracker.prevDirY !== 1;

  const out: QuizPadEvents = {
    leftJust,
    rightJust,
    upJust,
    downJust,
    leftHeld: dirX === -1,
    rightHeld: dirX === 1,
    confirmJust,
    confirmHeld,
    confirmReleased,
    backJust: justBtn(1),
    altJust: justBtn(2),
    topJust: justBtn(3),
    prevJust: justBtn(4),
    nextJust: justBtn(5),
  };

  tracker.prevButtons = btns.slice();
  tracker.prevDirX = dirX;
  tracker.prevDirY = dirY;
  return out;
}

export function wrapFocusIndex(current: number, delta: number, count: number): number {
  if (count <= 0) return 0;
  return ((current + delta) % count + count) % count;
}

export function classifyPlayStationOrXbox(id: string): {
  kind: InputDeviceKind;
  label: string;
} {
  const lower = id.toLowerCase();
  if (lower.includes('dualsense') || lower.includes('ps5') || lower.includes('0ce6')) {
    return { kind: 'ps4', label: 'DualSense (PS5)' };
  }
  if (
    lower.includes('dualshock') ||
    lower.includes('wireless controller') ||
    lower.includes('054c') ||
    lower.includes('ps4') ||
    lower.includes('09cc') ||
    lower.includes('05c4')
  ) {
    return { kind: 'ps4', label: 'DualShock 4 (PS4)' };
  }
  if (
    lower.includes('xbox') ||
    lower.includes('xinput') ||
    lower.includes('045e') ||
    lower.includes('360')
  ) {
    return { kind: 'xbox', label: 'Xbox Controller' };
  }
  return {
    kind: 'gamepad',
    label: id.length > 26 ? `${id.slice(0, 26)}…` : id || 'Gamepad',
  };
}

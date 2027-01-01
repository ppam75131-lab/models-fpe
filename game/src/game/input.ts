import { ConnectedPadInfo, GameMode, InputDeviceKind, PlayerDeviceStatus, PlayerSlot } from './types';
import { classifyPlayStationOrXbox } from './quizGamepad';

export interface PlayerInputState {
  moveX: number; // -1 left .. +1 right
  moveY: number; // -1 back .. +1 forward
  lookX: number; // continuous yaw rate (-1..1) from stick/keys
  lookY: number; // continuous pitch rate (-1..1) from stick
  mouseDX: number;
  mouseDY: number;
  sprint: boolean;
  crouchHeld: boolean;
  crouchJustPressed: boolean;
  interactHeld: boolean;
  interactJustPressed: boolean;
  flashlightJustPressed: boolean;
  tabletJustPressed: boolean;
  tabletModeToggleJustPressed: boolean;
  tabletCamPrevJustPressed: boolean;
  tabletCamNextJustPressed: boolean;
  cctvPingJustPressed: boolean;
  throwJustPressed: boolean;
  oreoThrowJustPressed: boolean;
  smokeThrowJustPressed: boolean;
  cameraToggleJustPressed: boolean;
  pauseJustPressed: boolean;
  quizChoiceJustPressed: 0 | 1 | 2 | null;
  quizNavDelta: -1 | 0 | 1;
  quizConfirmJustPressed: boolean;
  emoteWheelJustPressed: boolean;
  emoteDigitJustPressed: 0 | 1 | 2 | 3 | 4 | 5 | null;
  mousePrimaryJustPressed: boolean;
  deviceKind: InputDeviceKind;
}

const DEFAULT_DEADZONE = 0.15;

// Radial deadzone preserves smooth diagonal direction on Xbox 360 / DualShock 4 sticks
function applyRadialDeadzone(rawX: number, rawY: number, deadzone = DEFAULT_DEADZONE): [number, number] {
  const mag = Math.hypot(rawX, rawY);
  if (mag <= deadzone) return [0, 0];
  const clamped = Math.min(1, mag);
  const scaled = (clamped - deadzone) / (1 - deadzone);
  return [(rawX / mag) * scaled, (rawY / mag) * scaled];
}

function classifyGamepad(id: string): { kind: InputDeviceKind; label: string } {
  return classifyPlayStationOrXbox(id);
}

export class InputManager {
  private keys = new Set<string>();
  private justPressedKeys = new Set<string>();
  private prevPadButtons: Map<number, boolean[]> = new Map();
  private mouseDX = 0;
  private mouseDY = 0;
  private justPressedMouseLeft = false;
  private pointerLocked = false;
  private isDraggingMouse = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private connectedPads: ConnectedPadInfo[] = [];
  private slotPadIndices: [number | null, number | null] = [null, null];
  private onDeviceChange?: () => void;
  private targetCanvas: HTMLElement | null = null;
  private boundHandlers: Array<() => void> = [];
  private deadzone = DEFAULT_DEADZONE;
  private vibrationEnabled = true;
  private lastGamepadRefreshMs = 0;

  public setDeadzone(val: number): void {
    this.deadzone = Math.min(0.32, Math.max(0.08, val));
  }

  public setVibrationEnabled(enabled: boolean): void {
    this.vibrationEnabled = enabled;
  }

  public attach(canvas: HTMLElement, onDeviceChange?: () => void): void {
    this.targetCanvas = canvas;
    this.onDeviceChange = onDeviceChange;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
      if (!this.keys.has(e.code)) {
        this.justPressedKeys.add(e.code);
      }
      this.keys.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    const onMouseMove = (e: MouseEvent) => {
      if (this.pointerLocked) {
        this.mouseDX += e.movementX;
        this.mouseDY += e.movementY;
      } else if (this.isDraggingMouse) {
        this.mouseDX += (e.clientX - this.lastDragX) * 1.4;
        this.mouseDY += (e.clientY - this.lastDragY) * 1.4;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
      }
    };

    const onPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === this.targetCanvas;
      this.onDeviceChange?.();
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0) {
        this.justPressedMouseLeft = true;
      }
      if (e.button === 0 && !this.pointerLocked) {
        this.isDraggingMouse = true;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
      }
    };

    const onMouseUp = () => {
      this.isDraggingMouse = false;
    };

    const onBlur = () => {
      this.keys.clear();
      this.isDraggingMouse = false;
    };

    const onGamepadConnected = () => this.refreshGamepads();
    const onGamepadDisconnected = () => this.refreshGamepads();

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('gamepadconnected', onGamepadConnected);
    window.addEventListener('gamepaddisconnected', onGamepadDisconnected);

    this.boundHandlers = [
      () => window.removeEventListener('keydown', onKeyDown),
      () => window.removeEventListener('keyup', onKeyUp),
      () => window.removeEventListener('mousemove', onMouseMove),
      () => window.removeEventListener('mousedown', onMouseDown),
      () => window.removeEventListener('mouseup', onMouseUp),
      () => window.removeEventListener('blur', onBlur),
      () => document.removeEventListener('pointerlockchange', onPointerLockChange),
      () => window.removeEventListener('gamepadconnected', onGamepadConnected),
      () => window.removeEventListener('gamepaddisconnected', onGamepadDisconnected),
    ];

    this.refreshGamepads();
  }

  public detach(): void {
    this.boundHandlers.forEach((fn) => fn());
    this.boundHandlers = [];
    this.targetCanvas = null;
  }

  public requestPointerLock(): void {
    if (this.targetCanvas && document.pointerLockElement !== this.targetCanvas) {
      try {
        const res = this.targetCanvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // Fallback drag / Q-E look still works smoothly
      }
    }
  }

  public exitPointerLock(): void {
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    }
  }

  public isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  public refreshGamepads(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastGamepadRefreshMs < 250) return;
    this.lastGamepadRefreshMs = now;
    const raw = navigator.getGamepads ? navigator.getGamepads() : [];
    const list: ConnectedPadInfo[] = [];
    for (let i = 0; i < raw.length; i++) {
      const gp = raw[i];
      if (!gp || !gp.connected) continue;
      const info = classifyGamepad(gp.id);
      list.push({ index: gp.index, id: gp.id, label: info.label, kind: info.kind });
    }

    const validIndices = new Set(list.map((p) => p.index));
    if (this.slotPadIndices[0] !== null && !validIndices.has(this.slotPadIndices[0])) {
      this.slotPadIndices[0] = null;
    }
    if (this.slotPadIndices[1] !== null && !validIndices.has(this.slotPadIndices[1])) {
      this.slotPadIndices[1] = null;
    }

    for (const pad of list) {
      if (this.slotPadIndices[0] === pad.index || this.slotPadIndices[1] === pad.index) continue;
      if (this.slotPadIndices[0] === null) {
        this.slotPadIndices[0] = pad.index;
      } else if (this.slotPadIndices[1] === null) {
        this.slotPadIndices[1] = pad.index;
      }
    }

    const changed =
      list.length !== this.connectedPads.length ||
      list.some((p, i) => p.index !== this.connectedPads[i]?.index || p.id !== this.connectedPads[i]?.id);

    this.connectedPads = list;
    if (changed) {
      this.onDeviceChange?.();
    }
  }

  public swapSlots(): void {
    this.slotPadIndices = [this.slotPadIndices[1], this.slotPadIndices[0]];
    this.onDeviceChange?.();
  }

  public getConnectedPads(): ConnectedPadInfo[] {
    return this.connectedPads;
  }

  public getDeviceStatuses(): [PlayerDeviceStatus, PlayerDeviceStatus] {
    const resolve = (slot: 0 | 1): PlayerDeviceStatus => {
      const idx = this.slotPadIndices[slot];
      const pad = idx !== null ? this.connectedPads.find((p) => p.index === idx) : undefined;
      if (pad) {
        return { slot, label: pad.label, kind: pad.kind, padIndex: pad.index };
      }
      return {
        slot,
        label: slot === 0 ? 'Клавиатура / Мышь' : 'Клавиатура (Стрелки)',
        kind: 'keyboard',
        padIndex: null,
      };
    };
    return [resolve(0), resolve(1)];
  }

  public vibrate(slot: PlayerSlot, weak: number, strong: number, durationMs = 140): void {
    if (!this.vibrationEnabled) return;
    const padIdx = slot === 0 || slot === 1 ? this.slotPadIndices[slot] : null;
    if (padIdx === null || !navigator.getGamepads) return;
    const gp = navigator.getGamepads()[padIdx];
    const actuator = (gp as unknown as {
      vibrationActuator?: {
        playEffect?: (
          type: string,
          opts: { duration: number; strongMagnitude: number; weakMagnitude: number },
        ) => Promise<void>;
      };
    })?.vibrationActuator;
    if (actuator?.playEffect) {
      actuator
        .playEffect('dual-rumble', {
          duration: durationMs,
          strongMagnitude: Math.min(1, Math.max(0, strong)),
          weakMagnitude: Math.min(1, Math.max(0, weak)),
        })
        .catch(() => {});
    }
  }

  public poll(mode: GameMode): [PlayerInputState, PlayerInputState] {
    this.refreshGamepads();
    const rawPads = navigator.getGamepads ? navigator.getGamepads() : [];

    const readPad = (padIndex: number | null) => {
      if (padIndex === null) return null;
      const gp = rawPads[padIndex];
      if (!gp || !gp.connected) return null;
      const prev = this.prevPadButtons.get(padIndex) ?? [];
      const cur = gp.buttons.map((b) => b.pressed || b.value > 0.45);
      const just = (i: number) => Boolean(cur[i] && !prev[i]);
      this.prevPadButtons.set(padIndex, cur);
      const info = classifyGamepad(gp.id);
      const [moveX, rawMoveY] = applyRadialDeadzone(gp.axes[0] ?? 0, gp.axes[1] ?? 0, this.deadzone);
      const [lookX, lookY] = applyRadialDeadzone(gp.axes[2] ?? 0, gp.axes[3] ?? 0, this.deadzone);
      return {
        kind: info.kind,
        moveX,
        moveY: -rawMoveY,
        lookX,
        lookY,
        interactHeld: Boolean(cur[0]),
        interactJust: just(0), // A / Cross
        crouchHeld: Boolean(cur[1] || cur[7]), // B / Circle or R2 / RT
        crouchJust: just(1) || just(7),
        flashlightJust: just(2) || just(5), // X / Square or R1 / RB
        tabletJust: just(3), // Y / Triangle
        throwJust: just(4), // LB / L1
        sprint: Boolean(cur[6] || cur[10]), // L2 / LT or L3
        dpadUpJust: just(12), // Toggle Map / CCTV
        dpadDownJust: just(13), // Throw Oreo (when tablet & quiz are closed)
        dpadLeftJust: just(14), // Previous CCTV
        dpadRightJust: just(15), // Next CCTV
        cameraToggleJust: just(8), // Select / Share / Back -> toggle 1P / 3P view
        pauseJust: just(9), // Start / Options
        quizChoiceJust: (just(0) ? 0 : just(2) ? 1 : just(1) ? 2 : null) as 0 | 1 | 2 | null,
        quizNavDelta: ((just(12) || just(14)) ? -1 : (just(13) || just(15)) ? 1 : 0) as -1 | 0 | 1,
        quizConfirmJust: just(0),
        emoteWheelJust: just(11), // R3 (Right Stick Press) — free button on Xbox / DualShock
      };
    };

    const pad0 = readPad(this.slotPadIndices[0]);
    const pad1 = readPad(this.slotPadIndices[1]);

    const jp = (code: string) => this.justPressedKeys.has(code);
    const dn = (code: string) => this.keys.has(code);

    const kbdDigitChoice: 0 | 1 | 2 | null = jp('Digit1')
      ? 0
      : jp('Digit2')
        ? 1
        : jp('Digit3')
          ? 2
          : null;
    const kbdNumpadChoice: 0 | 1 | 2 | null = jp('Numpad1')
      ? 0
      : jp('Numpad2')
        ? 1
        : jp('Numpad3')
          ? 2
          : null;
    const kbdEmoteDigit: 0 | 1 | 2 | 3 | 4 | 5 | null = jp('Digit1')
      ? 0
      : jp('Digit2')
        ? 1
        : jp('Digit3')
          ? 2
          : jp('Digit4')
            ? 3
            : jp('Digit5')
              ? 4
              : jp('Digit6')
                ? 5
                : null;
    const kbdNumpadEmoteDigit: 0 | 1 | 2 | 3 | 4 | 5 | null = jp('Numpad1')
      ? 0
      : jp('Numpad2')
        ? 1
        : jp('Numpad3')
          ? 2
          : jp('Numpad4')
            ? 3
            : jp('Numpad5')
              ? 4
              : jp('Numpad6')
                ? 5
                : null;
    const kbdNavDelta: -1 | 0 | 1 =
      jp('ArrowUp') || jp('ArrowLeft') ? -1 : jp('ArrowDown') || jp('ArrowRight') ? 1 : 0;
    const kbdConfirm = jp('Enter') || jp('NumpadEnter');

    // Player 1 keyboard fallback
    const p1MoveX = (dn('KeyD') ? 1 : 0) - (dn('KeyA') ? 1 : 0);
    const p1MoveY = (dn('KeyW') ? 1 : 0) - (dn('KeyS') ? 1 : 0);
    let p1LookX = 0;
    let p1InteractHeld = false;
    let p1InteractJust = false;

    const singleScreen = mode === '1p' || mode === 'online';
    if (singleScreen) {
      p1LookX = (dn('ArrowRight') ? 1 : 0) - (dn('ArrowLeft') ? 1 : 0);
      if (dn('KeyQ')) p1LookX -= 1;
      if (dn('KeyR')) p1LookX += 1;
      p1InteractHeld = dn('KeyE') || dn('Space');
      p1InteractJust = jp('KeyE') || jp('Space');
    } else {
      // 2P: cleanly separate Space (interact) and G (paper ball throw)
      p1LookX = (dn('KeyE') ? 1 : 0) - (dn('KeyQ') ? 1 : 0);
      p1InteractHeld = dn('Space');
      p1InteractJust = jp('Space');
    }

    const p1UsesSharedArrows = singleScreen || pad1 !== null;
    const p1KbdQuizNav: -1 | 0 | 1 =
      jp('KeyA') || jp('KeyW') ? -1 : jp('KeyD') || jp('KeyS') ? 1 : 0;
    const p2KbdQuizNav: -1 | 0 | 1 =
      kbdNavDelta !== 0 ? kbdNavDelta : jp('KeyJ') ? -1 : jp('KeyL') ? 1 : 0;

    const p1: PlayerInputState = {
      moveX: pad0 ? (Math.hypot(pad0.moveX, pad0.moveY) > 0.01 ? pad0.moveX : p1MoveX) : p1MoveX,
      moveY: pad0 ? (Math.hypot(pad0.moveX, pad0.moveY) > 0.01 ? pad0.moveY : p1MoveY) : p1MoveY,
      lookX: pad0 ? (Math.hypot(pad0.lookX, pad0.lookY) > 0.01 ? pad0.lookX : p1LookX) : p1LookX,
      lookY: pad0 ? pad0.lookY : 0,
      mouseDX: this.mouseDX,
      mouseDY: this.mouseDY,
      sprint: Boolean(pad0?.sprint || dn('ShiftLeft')),
      crouchHeld: Boolean(pad0?.crouchHeld || dn('KeyC') || dn('ControlLeft')),
      crouchJustPressed: Boolean(pad0?.crouchJust || jp('KeyC') || jp('ControlLeft')),
      interactHeld: Boolean(pad0?.interactHeld || p1InteractHeld),
      interactJustPressed: Boolean(pad0?.interactJust || p1InteractJust),
      flashlightJustPressed: Boolean(pad0?.flashlightJust || jp('KeyF')),
      tabletJustPressed: Boolean(pad0?.tabletJust || jp('Tab')),
      tabletModeToggleJustPressed: Boolean(pad0?.dpadUpJust || jp('KeyR')),
      tabletCamPrevJustPressed: Boolean(
        pad0?.dpadLeftJust || jp('KeyQ') || (singleScreen && jp('ArrowLeft')),
      ),
      tabletCamNextJustPressed: Boolean(
        pad0?.dpadRightJust || jp('KeyE') || (singleScreen && jp('ArrowRight')),
      ),
      cctvPingJustPressed: Boolean(pad0?.tabletJust || jp('KeyF')),
      throwJustPressed: Boolean(pad0?.throwJust || jp('KeyG')),
      oreoThrowJustPressed: Boolean(pad0?.dpadDownJust || jp('KeyX')),
      smokeThrowJustPressed: jp('KeyZ'),
      cameraToggleJustPressed: Boolean(pad0?.cameraToggleJust || jp('KeyV')),
      pauseJustPressed: Boolean(pad0?.pauseJust || jp('Escape')),
      quizChoiceJustPressed:
        pad0?.quizChoiceJust ?? kbdDigitChoice ?? (p1UsesSharedArrows ? kbdNumpadChoice : null),
      quizNavDelta: pad0 ? pad0.quizNavDelta : p1UsesSharedArrows ? kbdNavDelta : p1KbdQuizNav,
      quizConfirmJustPressed: Boolean(
        pad0?.quizConfirmJust || (p1UsesSharedArrows ? kbdConfirm : jp('Space')),
      ),
      emoteWheelJustPressed: Boolean(pad0?.emoteWheelJust || jp('KeyB')),
      emoteDigitJustPressed: kbdEmoteDigit,
      mousePrimaryJustPressed: this.justPressedMouseLeft,
      deviceKind: pad0 ? pad0.kind : 'keyboard',
    };

    // Player 2 (Arrows + J/L turn + Enter/O interact + RShift sprint + K crouch + U flashlight + P tablet + M throw)
    const p2MoveX = (dn('ArrowRight') ? 1 : 0) - (dn('ArrowLeft') ? 1 : 0);
    const p2MoveY = (dn('ArrowUp') ? 1 : 0) - (dn('ArrowDown') ? 1 : 0);
    const p2LookX = (dn('KeyL') || dn('Numpad6') ? 1 : 0) - (dn('KeyJ') || dn('Numpad4') ? 1 : 0);

    const p2: PlayerInputState = {
      moveX: pad1 ? (Math.hypot(pad1.moveX, pad1.moveY) > 0.01 ? pad1.moveX : p2MoveX) : p2MoveX,
      moveY: pad1 ? (Math.hypot(pad1.moveX, pad1.moveY) > 0.01 ? pad1.moveY : p2MoveY) : p2MoveY,
      lookX: pad1 ? (Math.hypot(pad1.lookX, pad1.lookY) > 0.01 ? pad1.lookX : p2LookX) : p2LookX,
      lookY: pad1 ? pad1.lookY : 0,
      mouseDX: 0,
      mouseDY: 0,
      sprint: Boolean(pad1?.sprint || dn('ShiftRight')),
      crouchHeld: Boolean(pad1?.crouchHeld || dn('KeyK') || dn('Numpad2')),
      crouchJustPressed: Boolean(pad1?.crouchJust || jp('KeyK') || jp('Numpad2')),
      interactHeld: Boolean(pad1?.interactHeld || dn('Enter') || dn('KeyO') || dn('Numpad5')),
      interactJustPressed: Boolean(pad1?.interactJust || jp('Enter') || jp('KeyO') || jp('Numpad5')),
      flashlightJustPressed: Boolean(pad1?.flashlightJust || jp('KeyU') || jp('Numpad8')),
      tabletJustPressed: Boolean(pad1?.tabletJust || jp('KeyP') || jp('Numpad0')),
      tabletModeToggleJustPressed: Boolean(pad1?.dpadUpJust || jp('KeyI') || jp('Numpad9')),
      tabletCamPrevJustPressed: Boolean(pad1?.dpadLeftJust || jp('ArrowLeft') || jp('KeyJ') || jp('Numpad4')),
      tabletCamNextJustPressed: Boolean(pad1?.dpadRightJust || jp('ArrowRight') || jp('KeyL') || jp('Numpad6')),
      cctvPingJustPressed: Boolean(
        pad1?.tabletJust || jp('KeyU') || jp('Numpad8') || (pad0 !== null && jp('KeyF')),
      ),
      throwJustPressed: Boolean(pad1?.throwJust || jp('KeyM') || jp('Numpad1')),
      oreoThrowJustPressed: Boolean(pad1?.dpadDownJust || jp('KeyN') || jp('Numpad3')),
      smokeThrowJustPressed: jp('Comma'),
      cameraToggleJustPressed: Boolean(pad1?.cameraToggleJust),
      pauseJustPressed: Boolean(pad1?.pauseJust),
      quizChoiceJustPressed:
        pad1?.quizChoiceJust ?? kbdNumpadChoice ?? (pad0 !== null ? kbdDigitChoice : null),
      quizNavDelta: pad1 ? pad1.quizNavDelta : p2KbdQuizNav,
      quizConfirmJustPressed: Boolean(pad1?.quizConfirmJust || kbdConfirm),
      emoteWheelJustPressed: Boolean(pad1?.emoteWheelJust || jp('Slash') || jp('Numpad7')),
      emoteDigitJustPressed: kbdNumpadEmoteDigit,
      mousePrimaryJustPressed: false,
      deviceKind: pad1 ? pad1.kind : 'keyboard',
    };

    this.justPressedKeys.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.justPressedMouseLeft = false;

    return [p1, p2];
  }

  public clearTransient(): void {
    this.justPressedKeys.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.justPressedMouseLeft = false;
  }
}

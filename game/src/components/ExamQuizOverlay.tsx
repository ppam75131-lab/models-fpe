import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EXAM_SUBJECT_META } from '../game/mapData';
import {
  createQuizPadTracker,
  getPadGlyphs,
  PadGlyphSet,
  QuizPadEvents,
  stepQuizPadTracker,
  wrapFocusIndex,
} from '../game/quizGamepad';
import type {
  ExamQuizState,
  ExamQuizSubmission,
  GameMode,
  InputDeviceKind,
  PlayerSlot,
} from '../game/types';

interface ExamQuizOverlayProps {
  quiz: ExamQuizState;
  slot: PlayerSlot;
  mode: GameMode;
  deviceKind: InputDeviceKind;
  padIndex?: number | null;
  compact: boolean;
  onSubmit: (submission: ExamQuizSubmission) => void;
  onTickSfx?: () => void;
}

const MINIGAME_TITLES: Record<ExamQuizState['miniGameKind'], string> = {
  math_find_error: 'Найди ошибку в строке',
  math_compass_angle: 'Угол циркуля',
  math_compare_reflex: 'Рефлекс < / = / >',
  science_pour_flask: 'Не перелей колбу',
  science_connect_wires: 'Соедини контакты',
  science_balance_scale: 'Весы',
  lit_order_strips: 'Склей обрывок фразы',
  lit_odd_word: 'Найди «чужое» слово',
  lit_ink_blot: 'Заклей кляксу',
};

function getQuizPadLegend(kind: ExamQuizState['miniGameKind'], g: PadGlyphSet): string {
  if (!g.isPad) return '';
  switch (kind) {
    case 'math_find_error':
    case 'lit_odd_word':
    case 'lit_ink_blot':
      return `${g.dpad}/LS: выбор · ${g.confirm}: ответ`;
    case 'math_compass_angle':
      return `${g.dpad}/LS: угол · ${g.prev}/${g.next}: ±5° · ${g.confirm}: ОК`;
    case 'math_compare_reflex':
      return `←/${g.alt}: < · ↓/${g.confirm}: = · →/${g.back}: >`;
    case 'science_pour_flask':
      return `Удерживай ${g.confirm}: лить · Отпусти в зелёной зоне`;
    case 'science_connect_wires':
      return `${g.dpad}/LS: клемма · ${g.confirm}: соединить · ${g.back}: отмена`;
    case 'science_balance_scale':
      return `${g.dpad}/LS: гиря · ${g.confirm}: +вес · ${g.back}: сброс · ${g.alt}: ОК`;
    case 'lit_order_strips':
      return `${g.dpad}/LS: выбор · ${g.confirm}: склеить · ${g.back}: назад`;
  }
}

function useQuizPadLoop(
  padIndex: number | null | undefined,
  active: boolean,
  onFrame: (events: QuizPadEvents, dt: number) => void,
) {
  const cbRef = useRef(onFrame);
  cbRef.current = onFrame;

  useEffect(() => {
    if (!active || padIndex === null || padIndex === undefined) return;
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;

    const tracker = createQuizPadTracker();
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const gp = navigator.getGamepads()[padIndex];
      const raw =
        gp && gp.connected
          ? {
              buttons: gp.buttons.map((b) => b.pressed || b.value > 0.45),
              axes: [gp.axes[0] ?? 0, gp.axes[1] ?? 0],
            }
          : null;
      const ev = stepQuizPadTracker(tracker, raw);
      cbRef.current(ev, dt);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [padIndex, active]);
}

// 2D segment proper intersection test (excludes shared endpoints)
function segmentsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): boolean {
  const ccw = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) =>
    (ry - py) * (qx - px) > (qy - py) * (rx - px);
  return (
    ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
    ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy)
  );
}

// =========================================================================
// MATH 1: Find the error line (red pen strikethrough)
// =========================================================================
function MathFindErrorGame({
  lines,
  disabled,
  compact,
  padIndex,
  glyphs,
  onSubmit,
}: {
  lines: string[];
  disabled: boolean;
  compact: boolean;
  padIndex: number | null;
  glyphs: PadGlyphSet;
  onSubmit: (sub: ExamQuizSubmission) => void;
}) {
  const [struck, setStruck] = useState<number | null>(null);
  const [focus, setFocus] = useState(0);

  useQuizPadLoop(padIndex, !disabled && struck === null, (ev) => {
    if (ev.upJust || ev.leftJust || ev.prevJust) {
      setFocus((f) => wrapFocusIndex(f, -1, lines.length));
    } else if (ev.downJust || ev.rightJust || ev.nextJust) {
      setFocus((f) => wrapFocusIndex(f, 1, lines.length));
    }
    if (ev.confirmJust) {
      setStruck(focus);
      onSubmit({ kind: 'math_find_error', index: focus });
    }
  });

  return (
    <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
      {lines.map((line, i) => {
        const isStruck = struck === i;
        const isFocused = glyphs.isPad && focus === i && !isStruck;
        return (
          <button
            key={i}
            type="button"
            disabled={disabled || struck !== null}
            onClick={() => {
              setStruck(i);
              onSubmit({ kind: 'math_find_error', index: i });
            }}
            className={`group relative flex w-full cursor-pointer items-center justify-between border-2 px-2.5 text-left font-mono-num font-bold transition-colors ${
              compact ? 'py-1.5 text-xs' : 'py-2 text-sm sm:text-base'
            } ${
              isStruck
                ? 'border-[#dc2626] bg-[#fee2e2] text-[#991b1b]'
                : isFocused
                  ? 'border-[#0ea5e9] bg-[#e0f2fe] text-[#141414] ring-2 ring-[#0ea5e9]/60'
                  : 'border-[#141414]/80 bg-white/85 text-[#141414] hover:border-[#dc2626] hover:bg-[#fef2f2]'
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center border border-[#141414]/40 bg-[#f4f1ea] text-[10px] font-black text-[#52525b]">
                {i + 1}
              </span>
              <span className="relative">
                {line}
                {isStruck && (
                  <span className="pointer-events-none absolute -left-1 -right-1 top-1/2 h-[3.5px] -translate-y-1/2 -rotate-1 rounded bg-[#dc2626]" />
                )}
              </span>
            </span>
            <span
              className={`text-[10px] font-black uppercase tracking-wider ${
                isFocused
                  ? 'text-[#0284c7] opacity-100'
                  : 'text-[#dc2626] opacity-0 transition-opacity group-hover:opacity-100'
              }`}
            >
              {isFocused ? glyphs.confirm : '✕ зачеркнуть'}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// =========================================================================
// MATH 2: Compass Angle Protractor
// =========================================================================
function MathCompassAngleGame({
  targetAngle,
  disabled,
  compact,
  padIndex,
  glyphs,
  onSubmit,
}: {
  targetAngle: number;
  disabled: boolean;
  compact: boolean;
  padIndex: number | null;
  glyphs: PadGlyphSet;
  onSubmit: (sub: ExamQuizSubmission) => void;
}) {
  const [angle, setAngle] = useState(25);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);
  const angleFloatRef = useRef(25);

  const updateAngleFromClient = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg || disabled) return;
    const rect = svg.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.84;
    const dx = clientX - cx;
    const dy = cy - clientY;
    let deg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
    if (deg < 5) deg = dx < 0 ? 175 : 5;
    deg = Math.max(5, Math.min(175, deg));
    angleFloatRef.current = deg;
    setAngle(deg);
  };

  useQuizPadLoop(padIndex, !disabled, (ev, dt) => {
    let changed = false;
    if (ev.prevJust) {
      angleFloatRef.current = Math.min(175, Math.round(angleFloatRef.current) + 5);
      changed = true;
    } else if (ev.nextJust) {
      angleFloatRef.current = Math.max(5, Math.round(angleFloatRef.current) - 5);
      changed = true;
    } else if (ev.leftHeld) {
      angleFloatRef.current = Math.min(175, angleFloatRef.current + 92 * dt);
      changed = true;
    } else if (ev.rightHeld) {
      angleFloatRef.current = Math.max(5, angleFloatRef.current - 92 * dt);
      changed = true;
    }
    if (changed) {
      setAngle(Math.round(angleFloatRef.current));
    }
    if (ev.confirmJust) {
      onSubmit({ kind: 'math_compass_angle', angle: Math.round(angleFloatRef.current) });
    }
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (disabled) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        setAngle((a) => {
          const next = Math.min(175, a + 5);
          angleFloatRef.current = next;
          return next;
        });
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        setAngle((a) => {
          const next = Math.max(5, a - 5);
          angleFloatRef.current = next;
          return next;
        });
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onSubmit({ kind: 'math_compass_angle', angle });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [angle, disabled, onSubmit]);

  const rad = (angle * Math.PI) / 180;
  const cx = 140;
  const cy = 128;
  const r = 98;
  const tipX = cx + Math.cos(rad) * r;
  const tipY = cy - Math.sin(rad) * r;

  const arcR = 36;
  const wx = cx + Math.cos(rad) * arcR;
  const wy = cy - Math.sin(rad) * arcR;
  const wedgePath = `M ${cx} ${cy} L ${cx + arcR} ${cy} A ${arcR} ${arcR} 0 0 0 ${wx} ${wy} Z`;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="flex w-full items-center justify-between border border-[#141414]/25 bg-white/75 px-2.5 py-1">
        <span className="text-xs font-bold text-[#3f3f46]">
          Цель:{' '}
          <span className="font-mono-num text-sm font-black text-[#dc2626] sm:text-base">
            {targetAngle}°
          </span>
        </span>
        <span className="font-mono-num text-xs font-black text-[#141414]">
          Сейчас: {angle}°
        </span>
      </div>

      <svg
        ref={svgRef}
        viewBox="0 0 280 152"
        className={`w-full cursor-crosshair select-none touch-none border border-[#141414]/25 bg-[#fdfbf6] ${
          compact ? 'max-w-[215px]' : 'max-w-[300px]'
        }`}
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateAngleFromClient(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) updateAngleFromClient(e.clientX, e.clientY);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
      >
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="#94a3b8"
          strokeWidth="2"
          strokeDasharray="4 4"
        />
        {Array.from({ length: 13 }).map((_, idx) => {
          const deg = idx * 15;
          const tr = (deg * Math.PI) / 180;
          const major = deg % 45 === 0;
          const r1 = major ? r - 12 : r - 6;
          return (
            <line
              key={deg}
              x1={cx + Math.cos(tr) * r1}
              y1={cy - Math.sin(tr) * r1}
              x2={cx + Math.cos(tr) * r}
              y2={cy - Math.sin(tr) * r}
              stroke={major ? '#141414' : '#64748b'}
              strokeWidth={major ? 2.2 : 1.1}
            />
          );
        })}
        <path d={wedgePath} fill="#dc2626" fillOpacity="0.16" />
        <line x1={cx} y1={cy} x2={cx + r} y2={cy} stroke="#141414" strokeWidth="3.2" strokeLinecap="round" />
        <line x1={cx} y1={cy} x2={tipX} y2={tipY} stroke="#dc2626" strokeWidth="3.8" strokeLinecap="round" />
        <circle cx={tipX} cy={tipY} r="9" fill="#facc15" stroke="#141414" strokeWidth="2.5" />
        <circle cx={cx} cy={cy} r="5.5" fill="#141414" />
      </svg>

      <div className="flex w-full items-center gap-2">
        <input
          type="range"
          min={5}
          max={175}
          step={1}
          disabled={disabled}
          value={angle}
          onChange={(e) => {
            const val = Number(e.target.value);
            angleFloatRef.current = val;
            setAngle(val);
          }}
          className="h-2 flex-1 cursor-pointer accent-[#dc2626]"
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => onSubmit({ kind: 'math_compass_angle', angle })}
          className="ink-box cursor-pointer bg-[#dc2626] px-3 py-1 text-xs font-black uppercase tracking-wider text-white hover:bg-[#b91c1c]"
        >
          {glyphs.isPad ? `Готово (${glyphs.confirm})` : 'Готово'}
        </button>
      </div>
    </div>
  );
}

// =========================================================================
// MATH 3: Reflex < / = / >
// =========================================================================
function MathCompareReflexGame({
  leftExpr,
  rightExpr,
  disabled,
  compact,
  padIndex,
  glyphs,
  onSubmit,
}: {
  leftExpr: string;
  rightExpr: string;
  disabled: boolean;
  compact: boolean;
  padIndex: number | null;
  glyphs: PadGlyphSet;
  onSubmit: (sub: ExamQuizSubmission) => void;
}) {
  useQuizPadLoop(padIndex, !disabled, (ev) => {
    if (ev.leftJust || ev.altJust) {
      onSubmit({ kind: 'math_compare_reflex', comparison: '<' });
    } else if (ev.downJust || ev.confirmJust) {
      onSubmit({ kind: 'math_compare_reflex', comparison: '=' });
    } else if (ev.rightJust || ev.backJust) {
      onSubmit({ kind: 'math_compare_reflex', comparison: '>' });
    }
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (disabled) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'Digit1') {
        e.preventDefault();
        onSubmit({ kind: 'math_compare_reflex', comparison: '<' });
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Digit2') {
        e.preventDefault();
        onSubmit({ kind: 'math_compare_reflex', comparison: '=' });
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Digit3') {
        e.preventDefault();
        onSubmit({ kind: 'math_compare_reflex', comparison: '>' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disabled, onSubmit]);

  const opts = [
    { sym: '<' as const, hint: glyphs.isPad ? `← / ${glyphs.alt}` : '← / A' },
    { sym: '=' as const, hint: glyphs.isPad ? `↓ / ${glyphs.confirm}` : '↓ / S' },
    { sym: '>' as const, hint: glyphs.isPad ? `→ / ${glyphs.back}` : '→ / D' },
  ];

  return (
    <div className={compact ? 'space-y-2' : 'space-y-3'}>
      <div
        className={`flex items-center justify-center gap-2.5 border-2 border-[#141414] bg-white px-3 font-mono-num font-black text-[#141414] ${
          compact ? 'py-2.5 text-lg' : 'py-4 text-xl sm:text-2xl'
        }`}
      >
        <span>{leftExpr}</span>
        <span
          className={`inline-flex items-center justify-center border-2 border-dashed border-[#dc2626] bg-[#fef2f2] text-[#dc2626] ${
            compact ? 'h-7 w-7 text-base' : 'h-9 w-9'
          }`}
        >
          ?
        </span>
        <span>{rightExpr}</span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {opts.map((opt) => (
          <button
            key={opt.sym}
            type="button"
            disabled={disabled}
            onClick={() => onSubmit({ kind: 'math_compare_reflex', comparison: opt.sym })}
            className={`ink-box flex cursor-pointer flex-col items-center justify-center bg-[#f4f1ea] text-[#141414] transition-transform hover:scale-[1.03] hover:bg-[#dc2626] hover:text-white active:scale-[0.98] ${
              compact ? 'py-1.5' : 'py-2.5'
            }`}
          >
            <span className={`font-mono-num font-black leading-none ${compact ? 'text-xl' : 'text-2xl'}`}>
              {opt.sym}
            </span>
            <span className="mt-0.5 text-[9px] font-bold opacity-75">{opt.hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// =========================================================================
// SCIENCE 1: Pour Flask without Overfilling
// =========================================================================
function SciencePourFlaskGame({
  targetMin,
  targetMax,
  fillSpeed,
  disabled,
  compact,
  padIndex,
  glyphs,
  onSubmit,
}: {
  targetMin: number;
  targetMax: number;
  fillSpeed: number;
  disabled: boolean;
  compact: boolean;
  padIndex: number | null;
  glyphs: PadGlyphSet;
  onSubmit: (sub: ExamQuizSubmission) => void;
}) {
  const [level, setLevel] = useState(0);
  const [pouring, setPouring] = useState(false);
  const [underMsg, setUnderMsg] = useState(false);
  const levelRef = useRef(0);
  const pouringRef = useRef(false);
  const doneRef = useRef(false);

  const handleRelease = useCallback(() => {
    if (doneRef.current || disabled) return;
    if (!pouringRef.current) return;
    pouringRef.current = false;
    setPouring(false);
    const cur = levelRef.current;
    if (cur >= targetMin && cur <= targetMax) {
      doneRef.current = true;
      onSubmit({ kind: 'science_pour_flask', level: cur });
    } else if (cur > targetMax) {
      doneRef.current = true;
      onSubmit({ kind: 'science_pour_flask', level: cur });
    } else {
      setUnderMsg(true);
    }
  }, [disabled, onSubmit, targetMax, targetMin]);

  useQuizPadLoop(padIndex, !disabled, (ev) => {
    if (doneRef.current) return;
    if (ev.confirmJust) {
      setUnderMsg(false);
      pouringRef.current = true;
      setPouring(true);
    }
    if (ev.confirmReleased) {
      handleRelease();
    }
  });

  useEffect(() => {
    pouringRef.current = pouring;
  }, [pouring]);

  useEffect(() => {
    if (disabled) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (pouringRef.current && !doneRef.current) {
        const next = Math.min(100, levelRef.current + fillSpeed * dt);
        levelRef.current = next;
        setLevel(next);
        if (next > targetMax) {
          doneRef.current = true;
          pouringRef.current = false;
          setPouring(false);
          onSubmit({ kind: 'science_pour_flask', level: next });
          return;
        }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [disabled, fillSpeed, targetMax, onSubmit]);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (disabled || doneRef.current) return;
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setUnderMsg(false);
        pouringRef.current = true;
        setPouring(true);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        handleRelease();
      }
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [disabled, handleRelease]);

  const bandTop = 100 - targetMax;
  const bandHeight = Math.max(4, targetMax - targetMin);
  const liquidTop = 100 - level;
  const overflow = level > targetMax;
  const inZone = level >= targetMin && level <= targetMax;

  return (
    <div className={`flex items-center ${compact ? 'gap-3' : 'gap-4'}`}>
      <div
        className={`relative shrink-0 overflow-hidden rounded-b-2xl border-[3px] border-[#141414] bg-[#eef2f6] ${
          compact ? 'h-28 w-16' : 'h-40 w-24'
        }`}
      >
        <div
          className="absolute inset-x-0 z-10 border-y-2 border-dashed border-[#15803d] bg-[#22c55e]/25"
          style={{ top: `${bandTop}%`, height: `${bandHeight}%` }}
        />
        <div
          className={`absolute inset-x-0 bottom-0 transition-colors duration-75 ${
            overflow ? 'bg-[#dc2626]' : inZone ? 'bg-[#16a34a]' : 'bg-[#0284c7]'
          }`}
          style={{ top: `${liquidTop}%` }}
        />
        {[20, 40, 60, 80].map((m) => (
          <div
            key={m}
            className="absolute right-0 z-20 flex items-center gap-0.5 pr-1 text-[8px] font-bold text-[#141414]/65"
            style={{ top: `${100 - m}%`, transform: 'translateY(-50%)' }}
          >
            <span>{m}</span>
            <span className="h-[1.5px] w-2 bg-[#141414]/60" />
          </div>
        ))}
      </div>

      <div className="flex flex-1 flex-col gap-1.5">
        <div className="text-xs font-bold text-[#27272a]">
          Зона: <span className="font-mono-num text-[#15803d]">{targetMin}–{targetMax} мл</span>
        </div>
        <div className={`font-mono-num font-black text-[#141414] ${compact ? 'text-lg' : 'text-xl'}`}>
          {Math.round(level)} мл
        </div>
        {underMsg && (
          <div className="text-[11px] font-bold text-[#ca8a04]">
            Недолил — долей ещё!
          </div>
        )}
        <button
          type="button"
          disabled={disabled}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setUnderMsg(false);
            pouringRef.current = true;
            setPouring(true);
          }}
          onPointerUp={handleRelease}
          onPointerCancel={handleRelease}
          className={`ink-box cursor-pointer select-none text-xs font-black uppercase tracking-wider transition-transform ${
            compact ? 'px-3 py-2' : 'px-4 py-3'
          } ${
            pouring
              ? 'scale-[0.98] bg-[#16a34a] text-white'
              : 'bg-[#facc15] text-[#141414] hover:bg-[#eab308]'
          }`}
        >
          {pouring
            ? 'Льётся… отпусти!'
            : glyphs.isPad
              ? `Удерживай ${glyphs.confirm}`
              : 'Удерживай / Пробел'}
        </button>
      </div>
    </div>
  );
}

// =========================================================================
// SCIENCE 2: Connect Terminals Without Crossing Wires
// =========================================================================
function ScienceConnectWiresGame({
  nodes,
  disabled,
  compact,
  padIndex,
  glyphs,
  onSubmit,
}: {
  nodes: Array<{ id: string; pairKey: string; label: string; color: string; x: number; y: number }>;
  disabled: boolean;
  compact: boolean;
  padIndex: number | null;
  glyphs: PadGlyphSet;
  onSubmit: (sub: ExamQuizSubmission) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [connections, setConnections] = useState<Array<[string, string]>>([]);
  const [cursorPt, setCursorPt] = useState<{ x: number; y: number } | null>(null);
  const [focusIdx, setFocusIdx] = useState(0);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const nodeMap = useMemo(() => {
    const m = new Map<string, (typeof nodes)[number]>();
    for (const n of nodes) m.set(n.id, n);
    return m;
  }, [nodes]);

  const connectedIds = useMemo(() => {
    const s = new Set<string>();
    for (const [a, b] of connections) {
      s.add(a);
      s.add(b);
    }
    return s;
  }, [connections]);

  const totalPairs = nodes.length / 2;

  const handleNodeClick = useCallback(
    (nodeId: string) => {
      if (disabled || connectedIds.has(nodeId)) return;
      if (!selectedId) {
        setSelectedId(nodeId);
        return;
      }
      if (selectedId === nodeId) {
        setSelectedId(null);
        return;
      }
      const a = nodeMap.get(selectedId);
      const b = nodeMap.get(nodeId);
      if (!a || !b) {
        setSelectedId(null);
        return;
      }
      if (a.pairKey !== b.pairKey) {
        onSubmit({
          kind: 'science_connect_wires',
          crossed: true,
          connections: [...connections, [a.id, b.id]],
        });
        return;
      }
      let crossed = false;
      for (const [exA, exB] of connections) {
        const p1 = nodeMap.get(exA);
        const p2 = nodeMap.get(exB);
        if (p1 && p2 && segmentsIntersect(a.x, a.y, b.x, b.y, p1.x, p1.y, p2.x, p2.y)) {
          crossed = true;
          break;
        }
      }
      const nextConns: Array<[string, string]> = [...connections, [a.id, b.id]];
      setConnections(nextConns);
      setSelectedId(null);
      if (crossed) {
        onSubmit({ kind: 'science_connect_wires', crossed: true, connections: nextConns });
      } else if (nextConns.length >= totalPairs) {
        onSubmit({ kind: 'science_connect_wires', crossed: false, connections: nextConns });
      }
    },
    [connectedIds, connections, disabled, nodeMap, onSubmit, selectedId, totalPairs],
  );

  useQuizPadLoop(padIndex, !disabled, (ev) => {
    const available = nodes
      .map((n, idx) => ({ n, idx }))
      .filter((x) => !connectedIds.has(x.n.id));
    if (available.length === 0) return;

    const findNext = (step: number) => {
      const curPos = available.findIndex((x) => x.idx === focusIdx);
      const nextPos = curPos < 0 ? 0 : wrapFocusIndex(curPos, step, available.length);
      return available[nextPos].idx;
    };

    if (ev.leftJust || ev.upJust || ev.prevJust) {
      setFocusIdx(findNext(-1));
    } else if (ev.rightJust || ev.downJust || ev.nextJust) {
      setFocusIdx(findNext(1));
    }
    if (ev.backJust) {
      setSelectedId(null);
    }
    if (ev.confirmJust) {
      const target = nodes[focusIdx] ?? available[0].n;
      if (target) handleNodeClick(target.id);
    }
  });

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] font-bold text-[#3f3f46]">
        <span>
          {glyphs.isPad
            ? `Выбери две клеммы одного цвета (${glyphs.confirm})`
            : 'Кликни две клеммы одного цвета'}
        </span>
        <span className="font-mono-num text-[#141414]">
          {connections.length}/{totalPairs}
        </span>
      </div>
      <svg
        ref={svgRef}
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid meet"
        className={`w-full border-2 border-[#141414] bg-[#f8fafc] ${compact ? 'h-28' : 'h-44'}`}
        onPointerMove={(e) => {
          if (!selectedId || !svgRef.current) return;
          const r = svgRef.current.getBoundingClientRect();
          setCursorPt({
            x: ((e.clientX - r.left) / r.width) * 100,
            y: ((e.clientY - r.top) / r.height) * 100,
          });
        }}
      >
        {[20, 40, 60, 80].map((g) => (
          <g key={g} opacity="0.25">
            <line x1={g} y1={0} x2={g} y2={100} stroke="#64748b" strokeWidth="0.4" />
            <line x1={0} y1={g} x2={100} y2={g} stroke="#64748b" strokeWidth="0.4" />
          </g>
        ))}

        {connections.map(([aId, bId], i) => {
          const a = nodeMap.get(aId);
          const b = nodeMap.get(bId);
          if (!a || !b) return null;
          return (
            <line
              key={i}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={a.color}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          );
        })}

        {selectedId && (cursorPt || glyphs.isPad) && (() => {
          const a = nodeMap.get(selectedId);
          const target = glyphs.isPad ? nodes[focusIdx] : null;
          const tx = target && target.id !== selectedId ? target.x : cursorPt?.x;
          const ty = target && target.id !== selectedId ? target.y : cursorPt?.y;
          if (!a || tx === undefined || ty === undefined) return null;
          return (
            <line
              x1={a.x}
              y1={a.y}
              x2={tx}
              y2={ty}
              stroke="#141414"
              strokeWidth="1.6"
              strokeDasharray="2.5 2"
            />
          );
        })()}

        {nodes.map((n, idx) => {
          const isSel = selectedId === n.id;
          const isDone = connectedIds.has(n.id);
          const isFocused = glyphs.isPad && focusIdx === idx && !isDone;
          return (
            <g
              key={n.id}
              className="cursor-pointer"
              onClick={() => handleNodeClick(n.id)}
            >
              {isFocused && (
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={10.8}
                  fill="none"
                  stroke="#0ea5e9"
                  strokeWidth="2.2"
                  strokeDasharray="3 2"
                />
              )}
              <circle
                cx={n.x}
                cy={n.y}
                r={isSel ? 8.2 : 6.6}
                fill={n.color}
                stroke={isSel ? '#facc15' : '#141414'}
                strokeWidth={isSel ? 2.4 : 1.5}
                opacity={isDone ? 0.85 : 1}
              />
              <text
                x={n.x}
                y={n.y + 2.3}
                textAnchor="middle"
                fontSize="6"
                fontWeight="900"
                fill="#ffffff"
              >
                {n.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// =========================================================================
// SCIENCE 3: Balance Scale (1, 2, 5 weights)
// =========================================================================
function ScienceBalanceScaleGame({
  objectLabel,
  targetWeight,
  weights,
  disabled,
  compact,
  padIndex,
  glyphs,
  onSubmit,
}: {
  objectLabel: string;
  targetWeight: number;
  weights: [number, number, number];
  disabled: boolean;
  compact: boolean;
  padIndex: number | null;
  glyphs: PadGlyphSet;
  onSubmit: (sub: ExamQuizSubmission) => void;
}) {
  const [added, setAdded] = useState<number[]>([]);
  const [focusIdx, setFocusIdx] = useState(0);
  const total = added.reduce((sum, w) => sum + w, 0);
  const diff = total - targetWeight;
  const tiltDeg = Math.max(-16, Math.min(16, diff * 2.8));
  const balanced = diff === 0;

  useQuizPadLoop(padIndex, !disabled, (ev) => {
    if (ev.leftJust || ev.prevJust) {
      setFocusIdx((f) => wrapFocusIndex(f, -1, weights.length));
    } else if (ev.rightJust || ev.nextJust) {
      setFocusIdx((f) => wrapFocusIndex(f, 1, weights.length));
    }
    if (ev.confirmJust) {
      setAdded((prev) => [...prev, weights[focusIdx]]);
    } else if (ev.backJust) {
      setAdded([]);
    } else if (ev.altJust || ev.topJust) {
      onSubmit({ kind: 'science_balance_scale', totalWeight: total });
    }
  });

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2.5'}>
      <div
        className={`relative flex flex-col items-center border border-[#141414]/25 bg-[#fdfbf6] ${
          compact ? 'pb-2 pt-1.5' : 'pb-3 pt-2'
        }`}
      >
        <div
          className={`mb-1 text-xs font-black ${
            balanced ? 'text-[#16a34a]' : 'text-[#dc2626]'
          }`}
        >
          {balanced ? '▼ БАЛАНС!' : diff < 0 ? '◄ Лёгкая чаша' : 'Перевес ►'}
        </div>

        <div
          className={`relative flex items-center justify-between border-t-4 border-[#141414] pt-2 transition-transform duration-200 ${
            compact ? 'w-52' : 'w-60'
          }`}
          style={{ transform: `rotate(${tiltDeg}deg)` }}
        >
          <div className="flex w-20 flex-col items-center border-x-2 border-b-4 border-[#141414] bg-white px-1.5 py-1 sm:w-24 sm:px-2 sm:py-1.5">
            <span className="truncate text-[10px] font-black text-[#141414] sm:text-[11px]">
              {objectLabel}
            </span>
            <span className="font-mono-num text-[10px] font-bold text-[#71717a]">? г</span>
          </div>
          <div className="flex w-20 flex-col items-center border-x-2 border-b-4 border-[#141414] bg-[#fef9c3] px-1.5 py-1 sm:w-24 sm:px-2 sm:py-1.5">
            <span className="font-mono-num text-xs font-black text-[#141414] sm:text-sm">
              {total} г
            </span>
            <span className="max-w-full truncate text-[9px] font-bold text-[#52525b]">
              {added.length ? added.join('+') : 'пусто'}
            </span>
          </div>
        </div>
        <div className="-mt-1 h-0 w-0 border-x-[10px] border-b-[14px] border-x-transparent border-b-[#141414]" />
      </div>

      <div className="flex items-center gap-1.5">
        {weights.map((w, idx) => {
          const isFocused = glyphs.isPad && focusIdx === idx;
          return (
            <button
              key={w}
              type="button"
              disabled={disabled}
              onClick={() => setAdded((prev) => [...prev, w])}
              className={`ink-box flex-1 cursor-pointer font-mono-num text-sm font-black ${
                compact ? 'py-1.5' : 'py-2'
              } ${
                isFocused
                  ? 'bg-[#0ea5e9] text-white ring-2 ring-[#0ea5e9]/60'
                  : 'bg-[#f4f1ea] text-[#141414] hover:bg-[#facc15]'
              }`}
            >
              +{w}
            </button>
          );
        })}
        <button
          type="button"
          disabled={disabled}
          onClick={() => setAdded([])}
          className={`cursor-pointer border-2 border-[#141414]/40 bg-white px-2 text-[11px] font-bold text-[#52525b] hover:bg-[#fee2e2] ${
            compact ? 'py-1.5' : 'py-2'
          }`}
        >
          {glyphs.isPad ? glyphs.back : 'Сброс'}
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onSubmit({ kind: 'science_balance_scale', totalWeight: total })}
          className={`ink-box cursor-pointer px-3 text-xs font-black uppercase text-white ${
            compact ? 'py-1.5' : 'py-2'
          } ${
            balanced ? 'bg-[#16a34a] hover:bg-[#15803d]' : 'bg-[#141414] hover:bg-[#3f3f46]'
          }`}
        >
          {glyphs.isPad ? `ОК (${glyphs.alt})` : 'Ок'}
        </button>
      </div>
    </div>
  );
}

// =========================================================================
// LITERATURE 1: Order Torn Phrase Strips
// =========================================================================
function LitOrderStripsGame({
  strips,
  disabled,
  compact,
  padIndex,
  glyphs,
  onSubmit,
}: {
  strips: string[];
  disabled: boolean;
  compact: boolean;
  padIndex: number | null;
  glyphs: PadGlyphSet;
  onSubmit: (sub: ExamQuizSubmission) => void;
}) {
  const [order, setOrder] = useState<number[]>([]);
  const [focusIdx, setFocusIdx] = useState(0);

  const handlePick = useCallback(
    (idx: number) => {
      if (disabled || order.includes(idx)) return;
      const next = [...order, idx];
      setOrder(next);
      if (next.length === strips.length) {
        onSubmit({ kind: 'lit_order_strips', indices: next });
      }
    },
    [disabled, onSubmit, order, strips.length],
  );

  useQuizPadLoop(padIndex, !disabled, (ev) => {
    const unused = strips.map((_, idx) => idx).filter((idx) => !order.includes(idx));
    if (ev.backJust && order.length > 0) {
      setOrder((prev) => prev.slice(0, -1));
      return;
    }
    if (unused.length === 0) return;
    const findNext = (step: number) => {
      const curPos = unused.indexOf(focusIdx);
      const nextPos = curPos < 0 ? 0 : wrapFocusIndex(curPos, step, unused.length);
      return unused[nextPos];
    };
    if (ev.leftJust || ev.upJust || ev.prevJust) {
      setFocusIdx(findNext(-1));
    } else if (ev.rightJust || ev.downJust || ev.nextJust) {
      setFocusIdx(findNext(1));
    }
    if (ev.confirmJust) {
      const targetIdx = unused.includes(focusIdx) ? focusIdx : unused[0];
      handlePick(targetIdx);
    }
  });

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2.5'}>
      <div className="flex min-h-[36px] flex-wrap items-center gap-1 border-2 border-dashed border-[#141414]/50 bg-[#fffef9] p-1.5">
        {order.length === 0 ? (
          <span className="text-[11px] font-semibold italic text-[#71717a]">
            {glyphs.isPad
              ? `Склей обрывки по порядку (${glyphs.confirm})`
              : 'Нажимай на обрывки по порядку…'}
          </span>
        ) : (
          order.map((idx, pos) => (
            <button
              key={idx}
              type="button"
              disabled={disabled}
              onClick={() => setOrder((prev) => prev.filter((_, i) => i !== pos))}
              className="cursor-pointer border border-[#141414] bg-[#fef08a] px-2 py-0.5 text-xs font-bold text-[#141414] shadow-sm hover:bg-[#fde047]"
            >
              {pos + 1}. {strips[idx]}
            </button>
          ))
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {strips.map((text, idx) => {
          const used = order.includes(idx);
          const isFocused = glyphs.isPad && focusIdx === idx && !used;
          return (
            <button
              key={idx}
              type="button"
              disabled={disabled || used}
              onClick={() => handlePick(idx)}
              className={`ink-box cursor-pointer font-bold transition-all ${
                compact ? 'px-2 py-1 text-xs' : 'px-3 py-2 text-xs sm:text-sm'
              } ${
                used
                  ? 'border-[#141414]/25 bg-[#e5e7eb] text-[#9ca3af] opacity-50'
                  : isFocused
                    ? 'bg-[#0ea5e9] text-white ring-2 ring-[#0ea5e9]/60'
                    : 'bg-[#f4f1ea] text-[#141414] hover:-translate-y-0.5 hover:bg-[#e0f2fe]'
              }`}
              style={{ transform: !used ? `rotate(${(idx % 2 === 0 ? -1 : 1) * 1.4}deg)` : undefined }}
            >
              {text}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// =========================================================================
// LITERATURE 2: Find the Odd / Typo Word
// =========================================================================
function LitOddWordGame({
  tokens,
  disabled,
  compact,
  padIndex,
  glyphs,
  onSubmit,
}: {
  tokens: string[];
  disabled: boolean;
  compact: boolean;
  padIndex: number | null;
  glyphs: PadGlyphSet;
  onSubmit: (sub: ExamQuizSubmission) => void;
}) {
  const [struck, setStruck] = useState<number | null>(null);
  const [focusIdx, setFocusIdx] = useState(0);

  useQuizPadLoop(padIndex, !disabled && struck === null, (ev) => {
    if (ev.leftJust || ev.prevJust || ev.upJust) {
      setFocusIdx((f) => wrapFocusIndex(f, -1, tokens.length));
    } else if (ev.rightJust || ev.nextJust || ev.downJust) {
      setFocusIdx((f) => wrapFocusIndex(f, 1, tokens.length));
    }
    if (ev.confirmJust) {
      setStruck(focusIdx);
      onSubmit({ kind: 'lit_odd_word', index: focusIdx });
    }
  });

  return (
    <div
      className={`flex flex-wrap gap-x-1.5 gap-y-1.5 border-2 border-[#141414]/30 bg-white/85 leading-relaxed ${
        compact ? 'p-2' : 'p-3'
      }`}
    >
      {tokens.map((tok, idx) => {
        const isStruck = struck === idx;
        const isFocused = glyphs.isPad && focusIdx === idx && !isStruck;
        return (
          <button
            key={idx}
            type="button"
            disabled={disabled || struck !== null}
            onClick={() => {
              setStruck(idx);
              onSubmit({ kind: 'lit_odd_word', index: idx });
            }}
            className={`relative cursor-pointer rounded px-1.5 py-0.5 font-bold transition-colors ${
              compact ? 'text-xs' : 'text-sm sm:text-base'
            } ${
              isStruck
                ? 'bg-[#fee2e2] text-[#991b1b]'
                : isFocused
                  ? 'bg-[#0ea5e9] text-white ring-2 ring-[#0ea5e9]/60'
                  : 'text-[#141414] hover:bg-[#fef2f2] hover:text-[#dc2626]'
            }`}
          >
            {tok}
            {isStruck && (
              <span className="pointer-events-none absolute -left-0.5 -right-0.5 top-1/2 h-[3px] -translate-y-1/2 -rotate-2 bg-[#dc2626]" />
            )}
          </button>
        );
      })}
    </div>
  );
}

// =========================================================================
// LITERATURE 3: Ink Blot Missing Letter
// =========================================================================
function LitInkBlotGame({
  before,
  after,
  hintPeek,
  choices,
  disabled,
  compact,
  padIndex,
  glyphs,
  onSubmit,
}: {
  before: string;
  after: string;
  hintPeek: string;
  choices: string[];
  disabled: boolean;
  compact: boolean;
  padIndex: number | null;
  glyphs: PadGlyphSet;
  onSubmit: (sub: ExamQuizSubmission) => void;
}) {
  const [focusIdx, setFocusIdx] = useState(0);

  useQuizPadLoop(padIndex, !disabled, (ev) => {
    if (ev.leftJust || ev.prevJust || ev.upJust) {
      setFocusIdx((f) => wrapFocusIndex(f, -1, choices.length));
    } else if (ev.rightJust || ev.nextJust || ev.downJust) {
      setFocusIdx((f) => wrapFocusIndex(f, 1, choices.length));
    }
    if (ev.confirmJust) {
      onSubmit({ kind: 'lit_ink_blot', letter: choices[focusIdx] });
    }
  });

  return (
    <div className={compact ? 'space-y-2' : 'space-y-3'}>
      <div
        className={`flex flex-wrap items-center justify-center gap-0.5 border-2 border-[#141414] bg-white px-3 font-serif font-black text-[#141414] ${
          compact ? 'py-2.5 text-lg' : 'py-4 text-xl sm:text-2xl'
        }`}
      >
        <span>{before}</span>
        <span
          className={`relative mx-0.5 inline-flex items-center justify-center rounded-full bg-[#09090b] text-xs font-bold text-white/35 shadow-[0_0_0_3px_rgba(9,9,11,0.28)] ${
            compact ? 'h-7 w-7' : 'h-8 w-8'
          }`}
        >
          <span className="select-none">{hintPeek}</span>
        </span>
        <span>{after}</span>
      </div>

      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
        {choices.map((letter, idx) => {
          const isFocused = glyphs.isPad && focusIdx === idx;
          return (
            <button
              key={letter}
              type="button"
              disabled={disabled}
              onClick={() => onSubmit({ kind: 'lit_ink_blot', letter })}
              className={`ink-box cursor-pointer font-black uppercase ${
                compact ? 'py-1.5 text-base' : 'py-2.5 text-lg'
              } ${
                isFocused
                  ? 'bg-[#0ea5e9] text-white ring-2 ring-[#0ea5e9]/60'
                  : 'bg-[#f4f1ea] text-[#141414] hover:bg-[#0ea5e9] hover:text-white'
              }`}
            >
              {letter}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// =========================================================================
// Main Notebook Overlay
// =========================================================================
export function ExamQuizOverlay({
  quiz,
  slot,
  mode,
  deviceKind,
  padIndex = null,
  compact,
  onSubmit,
  onTickSfx,
}: ExamQuizOverlayProps) {
  const ratio = Math.max(0, Math.min(1, quiz.timeLeft / Math.max(0.1, quiz.maxTime)));
  const urgent = ratio < 0.3;
  const meta = EXAM_SUBJECT_META[quiz.subject];
  const isRescue = quiz.quizKind === 'detention_rescue';
  const failed = Boolean(quiz.failedReason);
  const lastSecRef = useRef<number>(Math.ceil(quiz.timeLeft));
  const glyphs = useMemo(() => getPadGlyphs(deviceKind), [deviceKind]);
  const padLegend = getQuizPadLegend(quiz.miniGameKind, glyphs);

  useEffect(() => {
    const s = Math.ceil(quiz.timeLeft);
    if (!failed && s <= 3 && s > 0 && s < lastSecRef.current) {
      onTickSfx?.();
    }
    lastSecRef.current = s;
  }, [quiz.timeLeft, failed, onTickSfx]);

  const accentBar =
    quiz.subject === 'math'
      ? 'bg-[#dc2626]'
      : quiz.subject === 'science'
        ? 'bg-[#ca8a04]'
        : 'bg-[#0284c7]';

  const cardWidth = compact ? 'max-w-[350px]' : 'max-w-[460px]';
  const showTear = quiz.pageCondition >= 1;
  const showCornerBlot = quiz.pageCondition >= 2 && quiz.blotCorner !== 'none';

  const widgetKey = `${quiz.examId}:${quiz.miniGameKind}:${quiz.maxTime}:${quiz.payload.prompt}`;

  return (
    <div
      className={`pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/42 ${
        compact ? 'p-1.5' : 'p-3 pb-10'
      }`}
    >
      <div
        className={`ink-box relative max-h-full w-full overflow-y-auto overflow-x-hidden bg-[#f7f3ea] text-[#141414] shadow-[8px_8px_0_#0a0a0a] ${cardWidth} ${
          compact ? 'px-3 py-2' : 'px-5 py-4'
        }`}
        style={{
          transform: compact ? undefined : `rotate(${quiz.tiltDeg}deg)`,
          backgroundImage:
            'repeating-linear-gradient(to bottom, transparent 0px, transparent 22px, rgba(59,130,246,0.16) 22px, rgba(59,130,246,0.16) 23px)',
          clipPath: showTear
            ? 'polygon(0 0, 94% 0, 100% 8%, 100% 100%, 4% 100%, 0 95%)'
            : undefined,
        }}
      >
        {/* Red notebook margin line */}
        <div className="pointer-events-none absolute bottom-0 left-6 top-0 w-[2px] bg-[#ef4444]/40 sm:left-7" />

        {showTear && (
          <div className="pointer-events-none absolute inset-x-0 top-[48%] h-[2px] -rotate-1 bg-[#141414]/10" />
        )}

        {showCornerBlot && (
          <svg
            viewBox="0 0 80 80"
            className={`pointer-events-none absolute h-14 w-14 opacity-80 sm:h-16 sm:w-16 ${
              quiz.blotCorner === 'top_right' ? '-right-2 -top-2' : '-bottom-3 -left-2'
            }`}
          >
            <path
              d="M42,8 C58,6 70,18 68,36 C74,48 64,66 48,64 C32,74 14,62 16,44 C6,30 18,12 34,14 Z"
              fill="#09090b"
            />
            <circle cx="14" cy="68" r="3" fill="#09090b" />
            <circle cx="68" cy="14" r="2.2" fill="#09090b" />
          </svg>
        )}

        {/* Subject header */}
        <div className="relative z-10 mb-1.5 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {mode === '2p' && (
              <span
                className={`border border-[#141414] px-1.5 py-0.5 text-[10px] font-black text-white ${
                  slot === 0 ? 'bg-[#0ea5e9]' : 'bg-[#dc2626]'
                }`}
              >
                P{slot + 1}
              </span>
            )}
            <span
              className={`border border-[#141414] px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white ${accentBar}`}
            >
              {isRescue ? 'СПАСЕНИЕ' : meta.label}
            </span>
            <span className="text-[10px] font-bold text-[#52525b]">
              {MINIGAME_TITLES[quiz.miniGameKind]}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {glyphs.isPad && (
              <span className="border border-[#141414]/40 bg-[#141414] px-1.5 py-0.5 text-[9px] font-black uppercase text-[#facc15]">
                {glyphs.family === 'ps' ? 'PS' : 'Xbox'}
              </span>
            )}
            <span
              className={`font-mono-num text-xs font-black ${
                urgent ? 'text-[#dc2626]' : 'text-[#141414]'
              }`}
            >
              {Math.max(0, quiz.timeLeft).toFixed(1)}с
            </span>
          </div>
        </div>

        {/* Countdown bar */}
        <div className="relative z-10 mb-2 h-1.5 w-full overflow-hidden border border-[#141414] bg-white sm:h-2">
          <div
            className={`h-full transition-all duration-75 ${
              failed ? 'bg-[#dc2626]' : urgent ? 'bg-[#dc2626]' : accentBar
            }`}
            style={{ width: `${ratio * 100}%` }}
          />
        </div>

        {/* Task prompt */}
        <div
          className={`relative z-10 mb-2 text-center font-black tracking-tight text-[#141414] ${
            compact ? 'text-xs' : 'text-xs sm:text-sm'
          }`}
        >
          {quiz.payload.prompt}
        </div>

        {/* Active mini-game widget */}
        <div className="relative z-10">
          {quiz.payload.kind === 'math_find_error' && (
            <MathFindErrorGame
              key={widgetKey}
              lines={quiz.payload.lines}
              disabled={failed}
              compact={compact}
              padIndex={padIndex}
              glyphs={glyphs}
              onSubmit={onSubmit}
            />
          )}
          {quiz.payload.kind === 'math_compass_angle' && (
            <MathCompassAngleGame
              key={widgetKey}
              targetAngle={quiz.payload.targetAngle}
              disabled={failed}
              compact={compact}
              padIndex={padIndex}
              glyphs={glyphs}
              onSubmit={onSubmit}
            />
          )}
          {quiz.payload.kind === 'math_compare_reflex' && (
            <MathCompareReflexGame
              key={widgetKey}
              leftExpr={quiz.payload.leftExpr}
              rightExpr={quiz.payload.rightExpr}
              disabled={failed}
              compact={compact}
              padIndex={padIndex}
              glyphs={glyphs}
              onSubmit={onSubmit}
            />
          )}
          {quiz.payload.kind === 'science_pour_flask' && (
            <SciencePourFlaskGame
              key={widgetKey}
              targetMin={quiz.payload.targetMin}
              targetMax={quiz.payload.targetMax}
              fillSpeed={quiz.payload.fillSpeed}
              disabled={failed}
              compact={compact}
              padIndex={padIndex}
              glyphs={glyphs}
              onSubmit={onSubmit}
            />
          )}
          {quiz.payload.kind === 'science_connect_wires' && (
            <ScienceConnectWiresGame
              key={widgetKey}
              nodes={quiz.payload.nodes}
              disabled={failed}
              compact={compact}
              padIndex={padIndex}
              glyphs={glyphs}
              onSubmit={onSubmit}
            />
          )}
          {quiz.payload.kind === 'science_balance_scale' && (
            <ScienceBalanceScaleGame
              key={widgetKey}
              objectLabel={quiz.payload.objectLabel}
              targetWeight={quiz.payload.targetWeight}
              weights={quiz.payload.weights}
              disabled={failed}
              compact={compact}
              padIndex={padIndex}
              glyphs={glyphs}
              onSubmit={onSubmit}
            />
          )}
          {quiz.payload.kind === 'lit_order_strips' && (
            <LitOrderStripsGame
              key={widgetKey}
              strips={quiz.payload.strips}
              disabled={failed}
              compact={compact}
              padIndex={padIndex}
              glyphs={glyphs}
              onSubmit={onSubmit}
            />
          )}
          {quiz.payload.kind === 'lit_odd_word' && (
            <LitOddWordGame
              key={widgetKey}
              tokens={quiz.payload.tokens}
              disabled={failed}
              compact={compact}
              padIndex={padIndex}
              glyphs={glyphs}
              onSubmit={onSubmit}
            />
          )}
          {quiz.payload.kind === 'lit_ink_blot' && (
            <LitInkBlotGame
              key={widgetKey}
              before={quiz.payload.before}
              after={quiz.payload.after}
              hintPeek={quiz.payload.hintPeek}
              choices={quiz.payload.choices}
              disabled={failed}
              compact={compact}
              padIndex={padIndex}
              glyphs={glyphs}
              onSubmit={onSubmit}
            />
          )}
        </div>

        {/* Gamepad controls bar */}
        {glyphs.isPad && padLegend && (
          <div className="relative z-10 mt-2 border border-[#141414]/25 bg-[#141414] px-2 py-1 text-center text-[10px] font-bold text-[#f4f1ea]">
            {padLegend}
          </div>
        )}

        {/* Footer note */}
        <div className="relative z-10 mt-1.5 flex items-center justify-between gap-2 text-[10px] font-bold text-[#52525b]">
          <span className="truncate">{quiz.roomLabel}</span>
          <span className="shrink-0 text-[#dc2626]">
            {compact ? 'Пауза' : 'Мир на паузе · ошибка злит учителя!'}
          </span>
        </div>

        {/* Red pen failure strikethrough / splatter overlay */}
        {failed && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#dc2626]/18">
            <svg viewBox="0 0 300 200" className="absolute inset-0 h-full w-full">
              <line x1="20" y1="22" x2="280" y2="178" stroke="#dc2626" strokeWidth="14" strokeLinecap="round" opacity="0.88" />
              <line x1="278" y1="24" x2="24" y2="176" stroke="#b91c1c" strokeWidth="12" strokeLinecap="round" opacity="0.8" />
            </svg>
            <div className="ink-box -rotate-6 bg-[#dc2626] px-4 py-1.5 text-lg font-black uppercase tracking-widest text-white shadow-[4px_4px_0_#0a0a0a]">
              {quiz.failedReason === 'timeout' ? 'ВРЕМЯ ВЫШЛО!' : 'ОШИБКА!'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

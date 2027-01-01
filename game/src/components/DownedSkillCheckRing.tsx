import { DownedSkillCheckState, GameMode, InputDeviceKind, PlayerSlot } from '../game/types';

interface DownedSkillCheckRingProps {
  skillCheck: DownedSkillCheckState;
  slot: PlayerSlot;
  mode?: GameMode;
  deviceKind: InputDeviceKind;
  compact: boolean;
  modeVariant?: 'tape' | 'lock';
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function getActionKeyLabel(slot: PlayerSlot, mode: GameMode, deviceKind: InputDeviceKind): string {
  if (deviceKind === 'ps4') return '×';
  if (deviceKind === 'xbox' || deviceKind === 'gamepad') return 'A';
  return mode !== '2p' || slot === 0 ? 'Space' : 'Enter';
}

export function DownedSkillCheckRing({
  skillCheck,
  slot,
  mode = '1p',
  deviceKind,
  compact,
  modeVariant = 'tape',
}: DownedSkillCheckRingProps) {
  const isLock = modeVariant === 'lock';
  const cx = 60;
  const cy = 60;
  const r = 44;
  const goodEnd = skillCheck.zoneStart + skillCheck.zoneSize;
  const greatEnd = skillCheck.zoneStart + skillCheck.greatZoneSize;

  const goodArc = describeArc(cx, cy, r, skillCheck.zoneStart, goodEnd);
  const greatArc = describeArc(cx, cy, r, skillCheck.zoneStart, greatEnd);
  const needleOuter = polarToCartesian(cx, cy, r + 9, skillCheck.needleAngle);
  const needleInner = polarToCartesian(cx, cy, r - 10, skillCheck.needleAngle);

  const keyLabel = getActionKeyLabel(slot, mode, deviceKind);
  const progressPct = Math.round(Math.max(0, Math.min(1, skillCheck.progress)) * 100);

  const ringSize = compact ? 'h-[98px] w-[98px]' : 'h-[126px] w-[126px]';
  const isFeedback = skillCheck.phase === 'feedback';
  const isWaiting = skillCheck.phase === 'waiting';

  const feedbackText =
    skillCheck.lastResult === 'great'
      ? isLock
        ? 'ЩЁЛК!'
        : 'ОТЛИЧНО!'
      : skillCheck.lastResult === 'good'
        ? 'ЕСТЬ!'
        : skillCheck.lastResult === 'miss'
          ? isLock
            ? 'ШУМ!'
            : 'ШУМ! -2с'
          : '';

  const feedbackColor =
    skillCheck.lastResult === 'great'
      ? 'bg-[#facc15] text-[#141414]'
      : skillCheck.lastResult === 'good'
        ? 'bg-[#22c55e] text-[#141414]'
        : 'bg-[#dc2626] text-white';

  return (
    <div className="flex flex-col items-center">
      <div className={`relative ${ringSize}`}>
        <svg viewBox="0 0 120 120" className="h-full w-full overflow-visible">
          {/* Paper backing circle for crisp readability over the 3D scene */}
          <circle
            cx={cx}
            cy={cy}
            r={r + 8}
            fill="rgba(20, 20, 20, 0.86)"
            stroke="#f4f1ea"
            strokeWidth="2.5"
          />

          {/* Base track ring */}
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="rgba(244, 241, 234, 0.34)"
            strokeWidth="8"
          />

          {/* Good target zone */}
          <path
            d={goodArc}
            fill="none"
            stroke={isFeedback && skillCheck.lastResult === 'miss' ? '#dc2626' : '#f4f1ea'}
            strokeWidth="9"
            strokeLinecap="butt"
          />

          {/* Great target zone (golden leading edge) */}
          <path
            d={greatArc}
            fill="none"
            stroke="#facc15"
            strokeWidth="12"
            strokeLinecap="butt"
          />

          {/* Subtle tick marks around ring */}
          {[0, 90, 180, 270].map((deg) => {
            const p1 = polarToCartesian(cx, cy, r - 6, deg);
            const p2 = polarToCartesian(cx, cy, r + 6, deg);
            return (
              <line
                key={deg}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke="rgba(20,20,20,0.65)"
                strokeWidth="2"
              />
            );
          })}

          {/* Rotating needle (crimson marker line) */}
          <line
            x1={needleInner.x}
            y1={needleInner.y}
            x2={needleOuter.x}
            y2={needleOuter.y}
            stroke={
              isFeedback && skillCheck.lastResult === 'great'
                ? '#facc15'
                : isFeedback && skillCheck.lastResult === 'good'
                  ? '#4ade80'
                  : '#ef4444'
            }
            strokeWidth={isWaiting ? '3.5' : '5'}
            strokeLinecap="round"
            opacity={isWaiting ? 0.55 : 1}
          />
        </svg>

        {/* Center key badge or hit/miss feedback */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          {isFeedback && feedbackText ? (
            <span
              className={`font-marker border-2 border-[#141414] px-1.5 py-0.5 text-[11px] font-bold leading-none shadow-[2px_2px_0_#090909] ${feedbackColor}`}
            >
              {feedbackText}
            </span>
          ) : (
            <>
              <span
                className={`font-mono-num border-2 border-[#141414] px-2 py-0.5 font-bold leading-none shadow-[2px_2px_0_#090909] ${
                  skillCheck.phase === 'spinning'
                    ? 'bg-[#facc15] text-[#141414]'
                    : 'bg-[#f4f1ea] text-[#141414]'
                } ${compact ? 'text-[10px]' : 'text-xs'}`}
              >
                {keyLabel}
              </span>
              <span className="mt-1 text-[9px] font-bold uppercase tracking-wide text-[#f4f1ea]/85">
                {isWaiting ? 'готовься' : isLock ? 'взлом!' : 'рви скотч!'}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Tape-rip / door-lock progress bar */}
      <div className={`mt-1.5 ${compact ? 'w-[126px]' : 'w-[164px]'}`}>
        <div className="mb-0.5 flex items-center justify-between text-[10px] font-bold uppercase leading-none text-[#f4f1ea]">
          <span style={{ textShadow: '1px 1px 0 #090909' }}>{isLock ? 'ЗАМОК' : 'СКОТЧ'}</span>
          <span
            className="font-mono-num text-[#facc15]"
            style={{ textShadow: '1px 1px 0 #090909' }}
          >
            {progressPct}%
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden border-2 border-[#141414] bg-[#2a2c30] shadow-[2px_2px_0_#090909]">
          <div
            className="h-full transition-[width] duration-150"
            style={{
              width: `${progressPct}%`,
              background: 'linear-gradient(90deg, #facc15 0%, #4ade80 100%)',
            }}
          />
        </div>
      </div>
    </div>
  );
}

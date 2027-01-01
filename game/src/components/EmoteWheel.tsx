import { useState } from 'react';
import {
  AlertTriangle,
  Cat,
  Flame,
  Footprints,
  HelpCircle,
  Sparkles,
  Tv,
  UserRoundCheck,
  X,
} from 'lucide-react';
import { EmoteId, getEmoteDef, getEmoteSlotsForCharacter } from '../game/emotes';
import { CharacterId, GameMode, InputDeviceKind, PlayerSlot } from '../game/types';

interface EmoteWheelProps {
  slot: PlayerSlot;
  mode: GameMode;
  characterId?: CharacterId;
  deviceKind: InputDeviceKind;
  hoverIndex: number | null;
  activeEmote: EmoteId | null;
  compact?: boolean;
  onSelectEmote: (slotIndex: number | null) => void;
  onClose: () => void;
}

function polarToCartesian(r: number, deg: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180;
  return { x: r * Math.cos(rad), y: r * Math.sin(rad) };
}

function describeSectorPath(
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number,
): string {
  const p1 = polarToCartesian(rOuter, startDeg);
  const p2 = polarToCartesian(rOuter, endDeg);
  const p3 = polarToCartesian(rInner, endDeg);
  const p4 = polarToCartesian(rInner, startDeg);
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function renderEmoteIcon(id: EmoteId, className: string) {
  switch (id) {
    case 'wave':
      return <Flame className={className} />;
    case 'dance':
      return <Cat className={className} />;
    case 'cheer':
      return <Sparkles className={className} />;
    case 'panic':
      return <AlertTriangle className={className} />;
    case 'sit':
      return <UserRoundCheck className={className} />;
    case 'shrug':
      return <HelpCircle className={className} />;
    case 'zip_akage':
      return <Flame className={className} />;
    case 'zip_running':
      return <Footprints className={className} />;
    case 'zip_static':
      return <Tv className={className} />;
  }
}

function isLightAccent(id: EmoteId): boolean {
  return (
    id === 'dance' ||
    id === 'cheer' ||
    id === 'shrug' ||
    id === 'zip_running' ||
    id === 'zip_static'
  );
}

export function EmoteWheel({
  slot,
  mode,
  characterId,
  deviceKind,
  hoverIndex,
  activeEmote,
  compact = false,
  onSelectEmote,
  onClose,
}: EmoteWheelProps) {
  const [pointerHover, setPointerHover] = useState<number | null>(null);
  const slots = getEmoteSlotsForCharacter(characterId);
  const slotCount = slots.length;
  const sectorSpan = 360 / slotCount;
  const baseStartDeg = -90 - sectorSpan / 2;

  const effectiveHover = pointerHover ?? hoverIndex;
  const hoveredDef = effectiveHover !== null ? slots[effectiveHover] ?? null : null;
  const activeDef = activeEmote ? getEmoteDef(activeEmote) : null;

  const isPad = deviceKind !== 'keyboard';
  const toggleKey = isPad ? 'R3' : mode === '2p' && slot === 1 ? '/' : 'B';
  const digitRange = `1–${slotCount}`;
  const confirmKey =
    deviceKind === 'ps4' ? '✕ / R3' : isPad ? 'A / R3' : `ЛКМ / ${digitRange}`;
  const wheelTitle = characterId === 'zip' ? 'Эмоции Zip' : 'Эмоции';

  const wheelSizeClass = compact
    ? 'h-[244px] w-[244px]'
    : mode === '2p'
      ? 'h-[282px] w-[282px]'
      : 'h-[328px] w-[328px]';

  return (
    <div
      className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#090909]/28 select-none"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className={`relative flex items-center justify-center ${wheelSizeClass}`}
        onClick={(e) => e.stopPropagation()}
      >
        <svg
          viewBox="-176 -176 352 352"
          className="h-full w-full overflow-visible drop-shadow-[5px_5px_0_#090909]"
          role="menu"
          aria-label={wheelTitle}
        >
          {/* Hard ink backdrop ring */}
          <circle cx="0" cy="0" r="158" fill="#141414" />

          {slots.map((emote, idx) => {
            const startDeg = baseStartDeg + idx * sectorSpan;
            const endDeg = startDeg + sectorSpan;
            const midDeg = startDeg + sectorSpan / 2;
            const isHovered = effectiveHover === idx;
            const isCurrent = activeEmote === emote.id;
            const rInner = 52;
            const rOuter = isHovered ? 156 : 150;
            const pathD = describeSectorPath(rInner, rOuter, startDeg, endDeg);
            const labelPos = polarToCartesian(slotCount === 3 ? 100 : 104, midDeg);
            const numPos = polarToCartesian(136, midDeg);

            const fillHex = isHovered
              ? emote.accentHex
              : isCurrent
                ? '#fef08a'
                : '#f4f1ea';
            const useDarkText = isHovered ? isLightAccent(emote.id) : true;
            const textHex = useDarkText ? '#141414' : '#ffffff';

            return (
              <g
                key={emote.id}
                className="cursor-pointer"
                onMouseEnter={() => setPointerHover(idx)}
                onMouseLeave={() => setPointerHover((prev) => (prev === idx ? null : prev))}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectEmote(idx);
                }}
              >
                <path
                  d={pathD}
                  fill={fillHex}
                  stroke="#141414"
                  strokeWidth={isHovered ? 4 : 3}
                  strokeLinejoin="round"
                />

                {/* Slot number badge */}
                <g transform={`translate(${numPos.x.toFixed(1)}, ${numPos.y.toFixed(1)})`}>
                  <rect
                    x="-9"
                    y="-8"
                    width="18"
                    height="16"
                    rx="2"
                    fill="#141414"
                  />
                  <text
                    x="0"
                    y="3.5"
                    textAnchor="middle"
                    fill="#f4f1ea"
                    fontSize="10"
                    fontWeight="800"
                    fontFamily="monospace"
                  >
                    {idx + 1}
                  </text>
                </g>

                {/* Icon + Short label centered in wedge */}
                <g transform={`translate(${labelPos.x.toFixed(1)}, ${labelPos.y.toFixed(1)})`}>
                  <foreignObject x="-44" y="-26" width="88" height="52" className="pointer-events-none">
                    <div
                      className="flex h-full w-full flex-col items-center justify-center gap-1 text-center"
                      style={{ color: textHex }}
                    >
                      {renderEmoteIcon(emote.id, slotCount === 3 ? 'h-6 w-6 shrink-0' : 'h-5 w-5 shrink-0')}
                      <span
                        className={`font-display font-extrabold leading-none tracking-tight ${
                          slotCount === 3 ? 'text-[13px]' : 'text-[11px]'
                        }`}
                      >
                        {emote.shortLabel}
                      </span>
                    </div>
                  </foreignObject>
                </g>
              </g>
            );
          })}

          {/* Center Cancel / Status Hub */}
          <g
            className="cursor-pointer"
            onMouseEnter={() => setPointerHover(null)}
            onClick={(e) => {
              e.stopPropagation();
              if (activeEmote) {
                onSelectEmote(null);
              } else {
                onClose();
              }
            }}
          >
            <circle
              cx="0"
              cy="0"
              r="46"
              fill={hoveredDef ? '#141414' : '#f4f1ea'}
              stroke="#141414"
              strokeWidth="4"
            />
            <foreignObject x="-40" y="-36" width="80" height="72" className="pointer-events-none">
              <div className="flex h-full w-full flex-col items-center justify-center px-1 text-center">
                {hoveredDef ? (
                  <>
                    <span
                      className="font-display text-[11px] font-extrabold uppercase leading-tight"
                      style={{ color: hoveredDef.accentHex }}
                    >
                      {hoveredDef.label}
                    </span>
                    <span className="mt-1 font-mono-num text-[9px] font-bold text-[#d4d4d8]">
                      {confirmKey}
                    </span>
                  </>
                ) : activeDef ? (
                  <>
                    <X className="h-4 w-4 text-[#dc2626]" />
                    <span className="mt-0.5 font-display text-[10px] font-extrabold uppercase leading-tight text-[#141414]">
                      Сбросить
                    </span>
                    <span className="font-mono-num text-[9px] font-bold text-[#4a4d52]">
                      {activeDef.shortLabel}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-display text-[11px] font-extrabold uppercase tracking-wider text-[#141414]">
                      {wheelTitle}
                    </span>
                    <span className="mt-1 rounded-[2px] bg-[#141414] px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-[#facc15]">
                      {toggleKey}
                    </span>
                  </>
                )}
              </div>
            </foreignObject>
          </g>
        </svg>

        {/* Bottom hint strip */}
        <div className="ink-box pointer-events-none absolute -bottom-7 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#141414] px-2.5 py-0.5 font-mono-num text-[10px] font-bold text-[#f4f1ea]">
          {isPad
            ? `Правый стик — выбор · ${confirmKey} — пуск · ${toggleKey} — закрыть`
            : `Мышь / ${digitRange} — выбор · ${toggleKey} — закрыть`}
        </div>
      </div>
    </div>
  );
}

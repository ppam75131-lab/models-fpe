import { CCTV_CAMERAS, EXAM_SUBJECT_META, EXIT_GATE_CENTER, ROOM_LABELS } from '../game/mapData';
import wallData from '../game/fpeSchoolWalls.json';
import {
  CctvPing,
  DetentionRoomHudState,
  EnemyHudPoint,
  EnemyState,
  ExamRadarPoint,
  GameMode,
  GateSwitchHudState,
  KeyRadarPoint,
  PlayerHudSnapshot,
  TeammateHudInfo,
} from '../game/types';

interface TabletRadarProps {
  player: PlayerHudSnapshot;
  partner: PlayerHudSnapshot | null;
  teammates?: TeammateHudInfo[];
  mode: GameMode;
  examsCollected: number;
  examsTotal: number;
  exams: ExamRadarPoint[];
  detentionRooms?: DetentionRoomHudState[];
  keysOnMap?: KeyRadarPoint[];
  enemies: EnemyHudPoint[];
  enemyState: EnemyState;
  gateUnlocked: boolean;
  gateSwitches: GateSwitchHudState[];
  cctvPings: CctvPing[];
  compact: boolean;
}

// Tight, uniform 1:1 world-scale viewport centered on the actual school walls (not the padded nav grid)
const VIEW_PAD = 4.5;
const SEG_BOUNDS = wallData.segs.reduce(
  (acc, s) => ({
    minX: Math.min(acc.minX, s[0], s[2]),
    maxX: Math.max(acc.maxX, s[0], s[2]),
    minZ: Math.min(acc.minZ, s[1], s[3]),
    maxZ: Math.max(acc.maxZ, s[1], s[3]),
  }),
  { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity },
);
const MIN_X = SEG_BOUNDS.minX - VIEW_PAD;
const MAX_X = SEG_BOUNDS.maxX + VIEW_PAD;
const MIN_Z = SEG_BOUNDS.minZ - VIEW_PAD;
const MAX_Z = SEG_BOUNDS.maxZ + VIEW_PAD;
const SVG_SCALE = 4;
const SVG_W = Math.round((MAX_X - MIN_X) * SVG_SCALE);
const SVG_H = Math.round((MAX_Z - MIN_Z) * SVG_SCALE);

const TEACHER_ICON_MAP: Record<string, string> = {
  circle: '/assets/aistudio/Icon-MissCircles_45c2c7e1.png',
  bloomie: '/assets/aistudio/Icon-MissBloomie_032cf428.png',
  thavel: '/assets/aistudio/Icon-MissThavel_93be2faf.png',
  grace: '/assets/aistudio/Code_Generated_Image_f41a391b.png',
};

function toSvgX(wx: number): number {
  return (wx - MIN_X) * SVG_SCALE;
}

function toSvgY(wz: number): number {
  return (wz - MIN_Z) * SVG_SCALE;
}

export function TabletRadar({
  player,
  partner,
  teammates = [],
  mode,
  examsCollected,
  examsTotal,
  exams,
  detentionRooms = [],
  keysOnMap = [],
  enemies,
  enemyState,
  gateUnlocked,
  gateSwitches,
  cctvPings,
  compact,
}: TabletRadarProps) {
  const distM = Math.round(player.enemyDist);
  const px = toSvgX(player.x);
  const py = toSvgY(player.z);
  const facingDeg = (-player.yaw * 180) / Math.PI;
  const closeAlert = player.enemyDist < 12 || enemyState === 'CHASE';
  const isPad = player.deviceKind !== 'keyboard';
  const usePrimaryKbd = mode !== '2p' || player.slot === 0;

  const modeHint = isPad ? 'D-Pad ↑ Схема/CCTV' : usePrimaryKbd ? 'R Схема/CCTV' : 'I Схема/CCTV';
  const camHint = isPad
    ? 'D-Pad ←/→ Камеры'
    : usePrimaryKbd
      ? 'Q/E Камеры'
      : '←/→ Камеры';
  const closeHint =
    player.deviceKind === 'ps4'
      ? '△ Закрыть'
      : isPad
        ? 'Y Закрыть'
        : usePrimaryKbd
          ? 'Tab Закрыть'
          : 'P Закрыть';
  const pingKey =
    player.deviceKind === 'ps4'
      ? '△'
      : isPad
        ? 'Y'
        : usePrimaryKbd
          ? 'F'
          : 'U';

  const activeOwnPing = cctvPings.find(
    (pg) => pg.bySlot === player.slot && player.cctvDetectedNames.includes(pg.enemyName),
  );
  const ownPingIsFresh = Boolean(activeOwnPing && activeOwnPing.timeLeft > 7.0);

  // Live 3D CCTV Overlay (transparent center so the rendered 3D camera shows right through!)
  if (player.tabletMode === 'cctv') {
    const glitch = Math.min(1, Math.max(0, player.cctvThavelGlitch));
    const hasGlitch = glitch > 0.05;
    return (
      <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between p-2.5">
        <div className="cctv-scanlines absolute inset-0" />
        {/* Miss Thavel CCTV interference: black ink scribbles & static noise bars */}
        {hasGlitch && (
          <div
            className="pointer-events-none absolute inset-2 z-20 overflow-hidden"
            style={{ opacity: Math.min(0.95, 0.25 + glitch * 0.72) }}
          >
            <svg
              viewBox="0 0 800 500"
              preserveAspectRatio="none"
              className="animate-paper-shake absolute inset-0 h-full w-full"
            >
              {/* Static interference horizontal bars */}
              <rect x="0" y="48" width="800" height="10" fill="#090909" opacity="0.72" />
              <rect x="0" y="132" width="800" height="6" fill="#f4f1ea" opacity="0.32" />
              <rect x="0" y="218" width="800" height="16" fill="#090909" opacity="0.82" />
              <rect x="0" y="310" width="800" height="7" fill="#dc2626" opacity="0.35" />
              <rect x="0" y="394" width="800" height="14" fill="#090909" opacity="0.78" />

              {/* Chaotic black ink scribbles */}
              <g fill="none" stroke="#080808" strokeLinecap="round" strokeLinejoin="round">
                <path
                  d="M35,85 C110,15 160,195 250,70 C330,180 390,30 480,140 C560,25 650,185 760,55"
                  strokeWidth="12"
                />
                <path
                  d="M25,295 C140,180 185,390 295,215 C380,410 475,180 570,365 C655,205 725,380 785,260"
                  strokeWidth="14"
                />
                <path
                  d="M45,445 C155,335 235,480 340,350 C435,485 520,340 620,460 C690,360 740,460 785,405"
                  strokeWidth="11"
                />
                {/* Erratic spirals & scratch clusters */}
                <path
                  d="M170,150 C210,115 245,190 195,220 C145,245 115,175 165,140 C225,105 275,205 215,250 C145,290 95,185 150,120"
                  strokeWidth="7"
                />
                <path
                  d="M590,145 C640,110 680,185 625,220 C570,255 535,180 585,135 C650,90 705,210 635,260"
                  strokeWidth="8"
                />
                <path
                  d="M355,245 L455,315 M455,245 L355,315 M380,225 L430,335 M335,280 L475,280"
                  strokeWidth="9"
                />
                <path
                  d="M95,330 L175,410 M175,330 L95,410 M625,320 L710,415 M710,320 L625,415"
                  strokeWidth="8"
                />
              </g>

              {/* Red ink scratch accents */}
              <g fill="none" stroke="#dc2626" strokeLinecap="round" opacity={0.45 + glitch * 0.45}>
                <path d="M195,175 L295,245 M210,235 L290,165" strokeWidth="4" />
                <path d="M510,190 L615,265 M615,190 L510,265" strokeWidth="4" />
                <path d="M295,360 C370,325 430,395 515,355" strokeWidth="3.5" />
              </g>
            </svg>

            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <div className="ink-box -rotate-2 bg-[#090909] px-3 py-1.5 text-center text-[#f4f1ea]">
                <div className="font-display text-xs font-bold tracking-widest text-[#ef4444]">
                  ПОМЕХИ CCTV · MISS THAVEL
                </div>
                <div className="font-mono-num text-[10px] text-[#f4f1ea]/80">
                  КАМЕРА ЗАЧЁРКНУТА КАРАКУЛЯМИ
                </div>
              </div>
            </div>
          </div>
        )}
        {/* Crisp security monitor corner bezel */}
        <div className="absolute inset-2 border-2 border-[#4ade80]/70 shadow-[inset_0_0_0_1px_#0a0a0a]" />
        <div className="absolute left-2 top-2 h-5 w-5 border-l-4 border-t-4 border-[#f4f1ea]" />
        <div className="absolute right-2 top-2 h-5 w-5 border-r-4 border-t-4 border-[#f4f1ea]" />
        <div className="absolute bottom-2 left-2 h-5 w-5 border-b-4 border-l-4 border-[#f4f1ea]" />
        <div className="absolute bottom-2 right-2 h-5 w-5 border-b-4 border-r-4 border-[#f4f1ea]" />

        {/* Top VHS telemetry strip */}
        <div className="relative z-10 flex items-start justify-between gap-2 px-2 pt-1.5">
          <div className="ink-box flex items-center gap-2 bg-[#0d110e]/90 px-2.5 py-1 text-[#f4f1ea]">
            <span className="animate-rec-blink inline-block h-2.5 w-2.5 rounded-full bg-[#dc2626]" />
            <span className="font-mono-num text-xs font-bold text-[#dc2626]">REC</span>
            <span className="text-[#f4f1ea]/40">|</span>
            <span className="font-display text-xs font-bold tracking-wide text-[#4ade80]">
              {player.cctvLabel}
            </span>
          </div>

          <div className="flex flex-col items-end gap-1">
            <div className="flex items-center gap-1.5">
              {player.cctvEnemyDetected && (
                <div className="ink-box bg-[#dc2626] px-2.5 py-1 text-xs font-bold tracking-wide text-white">
                  ОБНАРУЖЕН ВРАГ: {player.cctvDetectedNames.join(', ')}
                </div>
              )}
              <div className="ink-box bg-[#141414]/90 px-2 py-1 font-mono-num text-[10px] font-bold text-[#f4f1ea]">
                {modeHint}
              </div>
            </div>
            {player.cctvEnemyDetected && (
              <div
                className={`ink-box px-2.5 py-0.5 font-mono-num text-[11px] font-bold ${
                  ownPingIsFresh
                    ? 'bg-[#0ea5e9] text-white'
                    : 'bg-[#facc15] text-[#141414]'
                }`}
              >
                {ownPingIsFresh && activeOwnPing
                  ? `Метка отправлена (${Math.ceil(activeOwnPing.timeLeft)}с)`
                  : `${pingKey} — Поставить метку (10с)`}
              </div>
            )}
          </div>
        </div>

        {/* Bottom camera selector & control hints */}
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-2 px-2 pb-1.5">
          <div className="flex items-center gap-1">
            {CCTV_CAMERAS.map((c, idx) => (
              <div
                key={c.id}
                className={`border px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                  idx === player.cctvIndex
                    ? 'border-[#f4f1ea] bg-[#4ade80] text-[#0a0a0a]'
                    : 'border-[#f4f1ea]/40 bg-[#0d110e]/85 text-[#f4f1ea]/75'
                }`}
              >
                {idx + 1}
              </div>
            ))}
          </div>

          <div className="ink-box flex items-center gap-2 bg-[#0d110e]/90 px-2.5 py-1 font-mono-num text-[10px] font-bold text-[#f4f1ea]/90">
            {player.cctvEnemyDetected && (
              <>
                <span className="text-[#facc15]">{pingKey} Метка</span>
                <span className="text-[#f4f1ea]/40">·</span>
              </>
            )}
            <span>{camHint}</span>
            <span className="text-[#f4f1ea]/40">·</span>
            <span>{closeHint}</span>
          </div>
        </div>
      </div>
    );
  }

  // Shared live schematic SVG rendered directly onto the clean chalkboard grid of both frames
  const mapSvg = (
    <svg
      viewBox={`0 0 ${SVG_W} ${SVG_H}`}
      preserveAspectRatio="xMidYMid meet"
      className="block h-full w-full"
    >
      {ROOM_LABELS.map((r) => {
        const lines = r.name.split('\n');
        const fill =
          r.id === 'yard'
            ? 'rgba(56,189,248,0.16)'
            : r.id === 'pool_girls'
              ? 'rgba(244,114,182,0.12)'
              : r.id === 'pool_boys'
                ? 'rgba(56,189,248,0.12)'
                : 'rgba(244,241,234,0.06)';
        const fontSize = lines.length > 1 ? 8.2 : r.w < 12 ? 9.2 : 11;
        return (
          <g key={r.id}>
            <rect
              x={toSvgX(r.x - r.w / 2)}
              y={toSvgY(r.z - r.d / 2)}
              width={toSvgX(r.x + r.w / 2) - toSvgX(r.x - r.w / 2)}
              height={toSvgY(r.z + r.d / 2) - toSvgY(r.z - r.d / 2)}
              fill={fill}
            />
            <text
              x={toSvgX(r.x)}
              y={toSvgY(r.z) - (lines.length > 1 ? 4 : 0)}
              fill="rgba(244,241,234,0.82)"
              fontSize={fontSize}
              fontWeight="600"
              textAnchor="middle"
              dominantBaseline="middle"
              fontFamily="Oswald, sans-serif"
              style={{ paintOrder: 'stroke', stroke: '#1b1d1c', strokeWidth: 3 }}
            >
              {lines.length === 1
                ? r.name
                : lines.map((ln, li) => (
                    <tspan key={li} x={toSvgX(r.x)} dy={li === 0 ? 0 : 10}>
                      {ln}
                    </tspan>
                  ))}
            </text>
          </g>
        );
      })}

      <g stroke="#f4f1ea" strokeWidth="2.1" strokeLinecap="square" strokeOpacity="0.96">
        {wallData.segs.map((s, idx) => (
          <line
            key={idx}
            x1={toSvgX(s[0])}
            y1={toSvgY(s[1])}
            x2={toSvgX(s[2])}
            y2={toSvgY(s[3])}
          />
        ))}
      </g>

      <rect
        x={toSvgX(EXIT_GATE_CENTER.x) - 9}
        y={toSvgY(EXIT_GATE_CENTER.z) - 9}
        width={18}
        height={18}
        fill={gateUnlocked ? '#0ea5e9' : '#dc2626'}
        stroke="#111111"
        strokeWidth={2}
      />
      <text
        x={toSvgX(EXIT_GATE_CENTER.x)}
        y={toSvgY(EXIT_GATE_CENTER.z) - 15}
        fill={gateUnlocked ? '#38bdf8' : '#ef4444'}
        fontSize="11"
        fontWeight="700"
        textAnchor="middle"
        fontFamily="IBM Plex Mono, monospace"
        style={{ paintOrder: 'stroke', stroke: '#1b1d1c', strokeWidth: 3 }}
      >
        {gateUnlocked ? 'ОТКРЫТО' : 'ВЫХОД'}
      </text>

      {/* CCTV positions */}
      {CCTV_CAMERAS.map((c, idx) => (
        <text
          key={c.id}
          x={toSvgX(c.x)}
          y={toSvgY(c.z)}
          fill="#4ade80"
          fontSize="11"
          fontWeight="700"
          textAnchor="middle"
          fontFamily="IBM Plex Mono, monospace"
          style={{ paintOrder: 'stroke', stroke: '#1b1d1c', strokeWidth: 3 }}
        >
          C{idx + 1}
        </text>
      ))}

      {/* Golden School Keys on schematic map */}
      {keysOnMap.map((kp) => {
        if (kp.collected) return null;
        return (
          <g key={kp.id} transform={`translate(${toSvgX(kp.x)}, ${toSvgY(kp.z)})`}>
            <circle r={9} fill="#facc15" stroke="#141414" strokeWidth={2.2} />
            <circle cx={-2.5} cy={0} r={2.8} fill="none" stroke="#141414" strokeWidth={1.8} />
            <line x1={0.5} y1={0} x2={5.5} y2={0} stroke="#141414" strokeWidth={2} />
            <line x1={4} y1={0} x2={4} y2={2.8} stroke="#141414" strokeWidth={1.8} />
          </g>
        );
      })}

      {/* Locked detention classroom door alerts */}
      {detentionRooms.map((dr) => {
        if (!dr.locked) return null;
        return (
          <g key={dr.teacherId} transform={`translate(${toSvgX(dr.doorX)}, ${toSvgY(dr.doorZ)})`}>
            <circle r={14} fill="rgba(220, 38, 38, 0.28)" stroke="#dc2626" strokeWidth={2.2} />
            <rect x={-7} y={-2} width={14} height={10} rx={1.5} fill="#dc2626" stroke="#141414" strokeWidth={2} />
            <path d="M -4 -2 V -6 A 4 4 0 0 1 4 -6 V -2" fill="none" stroke="#fef08a" strokeWidth={2.2} />
          </g>
        );
      })}

      {exams.map((exItem) => {
        if (exItem.collected) return null;
        const meta = EXAM_SUBJECT_META[exItem.subject];
        return (
          <g key={exItem.id} transform={`translate(${toSvgX(exItem.x)}, ${toSvgY(exItem.z)})`}>
            <rect x={-10} y={-11} width={20} height={22} fill="#f4f1ea" stroke={meta.colorHex} strokeWidth={2.6} />
            <text
              x={0}
              y={5}
              fill={meta.colorHex}
              fontSize="13"
              fontWeight="900"
              textAnchor="middle"
              fontFamily="IBM Plex Mono, monospace"
            >
              {meta.badge}
            </text>
          </g>
        );
      })}

      {/* Co-op Double-Lock Gate Side Switches (shown once 5/5 exams collected) */}
      {(mode === '2p' || (mode === 'online' && teammates.length > 0)) &&
        examsCollected >= examsTotal &&
        !gateUnlocked && (
        <g>
          {gateSwitches.map((sw, idx) => (
            <g key={sw.id} transform={`translate(${toSvgX(sw.x)}, ${toSvgY(sw.z)})`}>
              <rect
                x={-7}
                y={-7}
                width={14}
                height={14}
                fill={sw.active ? '#22c55e' : '#facc15'}
                stroke="#111111"
                strokeWidth={2}
              />
              <text
                y={3.5}
                fill="#111111"
                fontSize="9"
                fontWeight="900"
                textAnchor="middle"
                fontFamily="IBM Plex Mono, monospace"
              >
                {idx === 0 ? 'A' : 'B'}
              </text>
            </g>
          ))}
        </g>
      )}

      {/* All active teachers on radar */}
      {enemies.map((en) => {
        if (!en.active) return null;
        const iconSrc = TEACHER_ICON_MAP[en.id];
        const accentColor = en.neutral
          ? '#5a8a70'
          : en.id === 'bloomie'
            ? '#ca8a04'
            : en.id === 'thavel'
              ? '#9333ea'
              : '#dc2626';
        const ringStroke =
          en.id === 'bloomie' ? '#facc15' : en.id === 'thavel' ? '#c084fc' : '#dc2626';
        return (
          <g key={en.id} transform={`translate(${toSvgX(en.x)}, ${toSvgY(en.z)})`}>
            {!en.neutral && (
              <circle
                r={en.state === 'CHASE' ? 26 : 19}
                fill={
                  en.id === 'bloomie'
                    ? 'rgba(250,204,21,0.14)'
                    : en.id === 'thavel'
                      ? 'rgba(192,132,252,0.16)'
                      : 'rgba(220,38,38,0.16)'
                }
                stroke={ringStroke}
                strokeWidth={1.8}
                strokeDasharray="4 3"
              />
            )}
            <circle r={12} fill={accentColor} stroke="#f4f1ea" strokeWidth={2} />
            {iconSrc ? (
              <image
                href={iconSrc}
                x={-8.5}
                y={-8.5}
                width={17}
                height={17}
                preserveAspectRatio="xMidYMid meet"
              />
            ) : (
              <text
                y={4}
                fill="#ffffff"
                fontSize="10"
                fontWeight="900"
                textAnchor="middle"
                fontFamily="IBM Plex Mono, monospace"
              >
                {en.initial}
              </text>
            )}
          </g>
        );
      })}

      {/* 10s CCTV Tactical Ping Markers */}
      {cctvPings.map((pg) => {
        const sx = toSvgX(pg.x);
        const sy = toSvgY(pg.z);
        const isFromPartner = pg.bySlot !== player.slot;
        const ringColor = isFromPartner ? '#facc15' : '#38bdf8';
        return (
          <g key={pg.id} transform={`translate(${sx}, ${sy})`}>
            <circle
              r={21}
              fill="rgba(250,204,21,0.12)"
              stroke={ringColor}
              strokeWidth={2}
              strokeDasharray="5 3"
            />
            <circle r={11} fill="none" stroke="#ef4444" strokeWidth={2} />
            <line x1={-25} y1={0} x2={-13} y2={0} stroke={ringColor} strokeWidth={2} />
            <line x1={13} y1={0} x2={25} y2={0} stroke={ringColor} strokeWidth={2} />
            <line x1={0} y1={-25} x2={0} y2={-13} stroke={ringColor} strokeWidth={2} />
            <line x1={0} y1={13} x2={0} y2={25} stroke={ringColor} strokeWidth={2} />
            <rect
              x={-44}
              y={-38}
              width={88}
              height={15}
              fill="#141414"
              stroke={ringColor}
              strokeWidth={1.4}
            />
            <text
              x={0}
              y={-27}
              fill={ringColor}
              fontSize="9.5"
              fontWeight="800"
              textAnchor="middle"
              fontFamily="IBM Plex Mono, monospace"
            >
              {`P${pg.bySlot + 1}:${pg.initial} ${Math.ceil(pg.timeLeft)}с`}
            </text>
          </g>
        );
      })}

      {teammates.length > 0
        ? teammates.map((tm) => {
            if (!tm.connected) return null;
            const label =
              tm.posture === 'downed'
                ? 'SOS'
                : mode === 'online'
                  ? tm.name.slice(0, 10)
                  : `P${tm.slot + 1}`;
            return (
              <g key={tm.slot} transform={`translate(${toSvgX(tm.x)}, ${toSvgY(tm.z)})`}>
                <circle
                  r={7}
                  fill={tm.posture === 'downed' ? '#dc2626' : '#facc15'}
                  stroke="#111111"
                  strokeWidth={2}
                />
                <text
                  y={-11}
                  fill={tm.posture === 'downed' ? '#ef4444' : '#facc15'}
                  fontSize="10.5"
                  fontWeight="700"
                  textAnchor="middle"
                  fontFamily="IBM Plex Mono, monospace"
                  style={{ paintOrder: 'stroke', stroke: '#1b1d1c', strokeWidth: 2.5 }}
                >
                  {label}
                </text>
              </g>
            );
          })
        : partner && (
            <g transform={`translate(${toSvgX(partner.x)}, ${toSvgY(partner.z)})`}>
              <circle
                r={7}
                fill={partner.posture === 'downed' ? '#dc2626' : '#facc15'}
                stroke="#111111"
                strokeWidth={2}
              />
              <text
                y={-11}
                fill={partner.posture === 'downed' ? '#ef4444' : '#facc15'}
                fontSize="11"
                fontWeight="700"
                textAnchor="middle"
                fontFamily="IBM Plex Mono, monospace"
              >
                {partner.posture === 'downed' ? 'SOS' : `P${partner.slot + 1}`}
              </text>
            </g>
          )}

      <g transform={`translate(${px}, ${py}) rotate(${facingDeg})`}>
        <polygon points="0,-24 -12,0 12,0" fill="rgba(56,189,248,0.32)" />
        <circle r={7} fill="#0ea5e9" stroke="#f4f1ea" strokeWidth={2} />
      </g>
    </svg>
  );

  // Split-screen wide chalkboard map (2P mode — optimized for dual horizontal & vertical screens)
  if (mode === '2p') {
    const modeParts = modeHint.split(' ');
    const modeKeyLabel = modeParts.slice(0, -1).join(' ');
    const modeText = modeParts[modeParts.length - 1];
    const closeParts = closeHint.split(' ');
    const closeKeyLabel = closeParts.slice(0, -1).join(' ');
    const closeText = closeParts[closeParts.length - 1];

    return (
      <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center p-2">
        <div
          className={`relative aspect-[1493/640] select-none ${
            compact ? 'h-[94%] max-w-[97%]' : 'w-[96%] max-w-[820px] max-h-[94%]'
          }`}
        >
          <img
            src="/assets/aistudio/map_frame_2p.png"
            alt=""
            aria-label="Расширенная карта школы"
            className="absolute inset-0 block h-full w-full object-contain drop-shadow-[0_10px_24px_rgba(0,0,0,0.65)]"
            draggable={false}
          />

          {/* Live schematic SVG positioned inside the exact measured left chalkboard rectangle */}
          <div
            className="absolute overflow-hidden"
            style={{ left: '5.6%', top: '11.0%', width: '63.3%', height: '78.0%' }}
          >
            {mapSvg}

            {/* Proximity alert badge tucked top-right on the chalkboard */}
            <div
              className={`absolute right-1.5 top-1.5 border px-1.5 py-0.5 font-mono-num font-bold leading-tight ${
                compact ? 'text-[9px]' : 'text-[10px]'
              } ${
                closeAlert
                  ? 'border-[#fecaca] bg-[#7f1d1d]/90 text-[#fecaca]'
                  : 'border-[#7dd3fc]/60 bg-[#14181a]/88 text-[#7dd3fc]'
              }`}
            >
              {enemyState === 'CHASE' ? 'ПОГОНЯ!' : `${player.nearestEnemyName}: ${distM} м`}
            </div>

            {cctvPings.length > 0 && (
              <div className="absolute bottom-1 left-1 right-1 flex flex-wrap gap-1 border border-[#facc15]/80 bg-[#141414]/90 px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-[#facc15]">
                {cctvPings.map((pg) => (
                  <span key={pg.id}>
                    P{pg.bySlot + 1}: {pg.enemyName} ({Math.ceil(pg.timeLeft)}с)
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Right paper sidebar: dynamic tabs, legend, active teachers & controls */}
          <div
            className="absolute flex flex-col justify-between text-[#141414]"
            style={{ left: '70.8%', top: '12.8%', width: '20.2%', height: '74.4%' }}
          >
            {/* Dynamic Sketch Tabs */}
            <div className="flex items-stretch justify-center gap-1.5 pt-1">
              <div className="relative flex-1 border-[1.8px] border-[#141414] bg-[#f4f1ea]/90 py-0.5 text-center font-display font-bold leading-tight shadow-[1px_1px_0_rgba(20,20,20,0.45)]">
                <span className={compact ? 'text-[10px]' : 'text-[12px]'}>Схема</span>
                <span className="absolute -bottom-1 left-0.5 right-0.5 h-[4px] bg-[#9ec2d6]/90" />
              </div>
              <div className="flex-1 border-[1.5px] border-[#141414]/45 bg-[#ebeae6]/70 py-0.5 text-center font-display font-semibold leading-tight text-[#5c6066]">
                <span className={compact ? 'text-[10px]' : 'text-[12px]'}>CCTV</span>
              </div>
            </div>

            {/* Vertical Subject Legend + compact active teachers */}
            <div className="flex flex-col items-center justify-center gap-1">
              <div
                className={`flex flex-col items-start font-mono-num font-bold leading-snug text-[#141414] ${
                  compact ? 'gap-0.5 text-[9px]' : 'gap-1 text-[11px]'
                }`}
              >
                <span className="whitespace-nowrap">
                  <strong className="text-[#dc2626]">М</strong> Матем. → Circle
                </span>
                <span className="whitespace-nowrap">
                  <strong className="text-[#d97706]">Н</strong> Наука → Bloomie
                </span>
                <span className="whitespace-nowrap">
                  <strong className="text-[#7e22ce]">Л</strong> Лит-ра → Thavel
                </span>
              </div>

              <div className="mt-1 flex flex-wrap items-center justify-center gap-1">
                {enemies
                  .filter((en) => en.active)
                  .map((en) => {
                    const iconSrc = TEACHER_ICON_MAP[en.id];
                    const badgeBg = en.neutral
                      ? 'bg-[#5a8a70]'
                      : en.id === 'bloomie'
                        ? 'bg-[#ca8a04]'
                        : en.id === 'thavel'
                          ? 'bg-[#9333ea]'
                          : 'bg-[#dc2626]';
                    return (
                      <span
                        key={en.id}
                        className="inline-flex items-center gap-0.5 font-mono-num text-[8px] font-bold text-[#141414]/90"
                        title={`${en.name}${en.behaviorLabel ? ` (${en.behaviorLabel})` : ''}`}
                      >
                        {iconSrc && (
                          <span
                            className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#141414]/80 ${badgeBg}`}
                          >
                            <img
                              src={iconSrc}
                              alt=""
                              className="h-3 w-3 object-contain"
                              draggable={false}
                            />
                          </span>
                        )}
                        {en.angerLevel && en.angerLevel > 0 ? `×${en.angerLevel}` : ''}
                      </span>
                    );
                  })}
              </div>
            </div>

            {/* Dynamic Control Hints */}
            <div
              className={`flex flex-col items-center pb-0.5 font-mono-num font-bold leading-snug text-[#141414] ${
                compact ? 'text-[8.5px]' : 'text-[10.5px]'
              }`}
            >
              <span className="whitespace-nowrap">
                {modeKeyLabel} – {modeText}
              </span>
              <span className="whitespace-nowrap">
                {closeKeyLabel} – {closeText}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Single-player square chalkboard map (1P mode)
  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center p-2.5">
      <div className="relative aspect-square h-[min(86vh,680px)] max-w-[94vw] select-none">
        <img
          src="/assets/aistudio/map_frame_1p.png"
          alt=""
          aria-label="Карта школы"
          className="absolute inset-0 block h-full w-full object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.65)]"
          draggable={false}
        />

        {/* Top paper strip: dynamic Схема | CCTV tabs + proximity badge */}
        <div
          className="absolute flex items-center justify-between gap-2 text-[#141414]"
          style={{ left: '10.0%', top: '8.1%', width: '79.8%', height: '5.6%' }}
        >
          <div className="flex h-full items-stretch gap-1.5">
            <div className="relative flex items-center border-[1.8px] border-[#141414] bg-[#f4f1ea]/95 px-3 font-display text-sm font-bold leading-none shadow-[1px_1px_0_rgba(20,20,20,0.45)]">
              <span>Схема</span>
              <span className="absolute -bottom-[3px] left-0.5 right-0.5 h-[5px] bg-[#9ec2d6]/90" />
            </div>
            <div className="flex items-center border-[1.5px] border-[#141414]/45 bg-[#ebeae6]/75 px-3 font-display text-sm font-semibold leading-none text-[#5c6066]">
              CCTV
            </div>
          </div>

          <span
            className={`mr-12 rounded-[2px] border px-2 py-0.5 font-mono-num text-[11px] font-bold leading-none ${
              closeAlert
                ? 'border-[#7f1d1d] bg-[#dc2626] text-white'
                : 'border-[#141414]/40 bg-[#f4f1ea]/85 text-[#0369a1]'
            }`}
          >
            {enemyState === 'CHASE' ? 'ПОГОНЯ!' : `${player.nearestEnemyName}: ${distM} м`}
          </span>
        </div>

        {/* Live schematic SVG positioned inside the exact measured chalkboard rectangle */}
        <div
          className="absolute overflow-hidden"
          style={{ left: '9.4%', top: '14.2%', width: '81.0%', height: '69.1%' }}
        >
          {mapSvg}

          {cctvPings.length > 0 && (
            <div className="absolute bottom-1.5 left-1.5 right-1.5 flex flex-wrap items-center gap-2 border border-[#facc15]/80 bg-[#141414]/92 px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#facc15]">
              {cctvPings.map((pg) => (
                <span key={pg.id}>
                  Метка P{pg.bySlot + 1}: {pg.enemyName} — {pg.locationLabel} ({Math.ceil(pg.timeLeft)}с)
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Bottom paper footer: subject legend + active teacher mini-icons + controls */}
        <div
          className="absolute flex flex-col justify-between text-[#141414]"
          style={{ left: '9.8%', top: '84.8%', width: '76.5%', height: '8.8%' }}
        >
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 font-mono-num text-[12px] font-bold leading-tight">
            <span>
              <strong className="text-[#dc2626]">М</strong> Матем. → Circle
            </span>
            <span aria-hidden="true" className="text-[#141414]/35">
              –
            </span>
            <span>
              <strong className="text-[#d97706]">Н</strong> Наука → Bloomie
            </span>
            <span aria-hidden="true" className="text-[#141414]/35">
              –
            </span>
            <span>
              <strong className="text-[#7e22ce]">Л</strong> Лит-ра → Thavel
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 font-mono-num text-[10.5px] font-bold leading-none">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {enemies
                .filter((en) => en.active)
                .map((en) => {
                  const iconSrc = TEACHER_ICON_MAP[en.id];
                  const badgeBg = en.neutral
                    ? 'bg-[#5a8a70]'
                    : en.id === 'bloomie'
                      ? 'bg-[#ca8a04]'
                      : en.id === 'thavel'
                        ? 'bg-[#9333ea]'
                        : 'bg-[#dc2626]';
                  return (
                    <span key={en.id} className="inline-flex items-center gap-1">
                      {iconSrc ? (
                        <span
                          className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#141414]/80 ${badgeBg}`}
                        >
                          <img
                            src={iconSrc}
                            alt=""
                            className="h-3 w-3 object-contain"
                            draggable={false}
                          />
                        </span>
                      ) : (
                        <strong>{en.initial}</strong>
                      )}
                      <span>
                        {en.name.replace('Miss ', '')}
                        {en.angerLevel && en.angerLevel > 0 ? ` ×${en.angerLevel}` : ''}
                      </span>
                    </span>
                  );
                })}
            </div>
            <span className="shrink-0 whitespace-nowrap text-[#141414]">
              {modeHint} · {closeHint}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

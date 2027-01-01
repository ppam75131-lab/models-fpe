import { useMemo } from 'react';
import { Cloud, Cookie, EyeOff, KeyRound, Lock, Scroll, Smile } from 'lucide-react';
import {
  CctvPing,
  DetentionRoomHudState,
  EnemyHudPoint,
  EnemyId,
  EnemyState,
  ExamQuizSubmission,
  ExamRadarPoint,
  GameMode,
  GateSwitchHudState,
  KeyRadarPoint,
  MapId,
  PausedByQuizInfo,
  PlayerHudSnapshot,
  SplitOrientation,
  TeammateHudInfo,
} from '../game/types';
import { TabletRadar } from './TabletRadar';
import { ExamQuizOverlay } from './ExamQuizOverlay';
import { DownedSkillCheckRing } from './DownedSkillCheckRing';
import { EmoteWheel } from './EmoteWheel';
import { getEmoteDef } from '../game/emotes';
import { EffectsQuality } from '../game/settings';

const HUD_ASSETS = {
  notebook: '/assets/aistudio/NotebookCollecting_dd485921.png',
  timer: '/assets/aistudio/TimerIcon_2d3193e0.png',
  healthBg: '/assets/aistudio/Health-BG_09082276.png',
  healthFill: '/assets/aistudio/Health-Fill_94feaf58.png',
  staminaBg: '/assets/aistudio/stamina_corn_a8613318.png',
  staminaFill: '/assets/aistudio/stamina_bar_232189af.png',
  itemsSlots: '/assets/aistudio/items_slots_177a9d61.png',
  flashlight: '/assets/aistudio/flashlight_1a409a44.png',
  mapHud: '/assets/aistudio/map_hud_b4c8ad5c.png',
  blood1: '/assets/aistudio/Blood1_460b0523.png',
  blood2: '/assets/aistudio/Blood2_4c5a8ecc.png',
  splat: '/assets/aistudio/SplatBG_3c834ef9.png',
  circle: '/assets/aistudio/Icon-MissCircles_45c2c7e1.png',
  bloomie: '/assets/aistudio/Icon-MissBloomie_032cf428.png',
  thavel: '/assets/aistudio/Icon-MissThavel_93be2faf.png',
} as const;

export function getTeacherIconSrc(id: EnemyId): string | null {
  if (id === 'circle') return HUD_ASSETS.circle;
  if (id === 'bloomie') return HUD_ASSETS.bloomie;
  if (id === 'thavel') return HUD_ASSETS.thavel;
  return null;
}

function formatClock(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface PlayerHudProps {
  player: PlayerHudSnapshot;
  partner: PlayerHudSnapshot | null;
  teammates?: TeammateHudInfo[];
  onlineRoomCode?: string | null;
  mode: GameMode;
  mapId?: MapId;
  splitOrientation: SplitOrientation;
  elapsedSeconds: number;
  examsCollected: number;
  examsTotal: number;
  gateUnlocked: boolean;
  gateSwitches: GateSwitchHudState[];
  cctvPings: CctvPing[];
  exams: ExamRadarPoint[];
  detentionRooms?: DetentionRoomHudState[];
  keysOnMap?: KeyRadarPoint[];
  enemies: EnemyHudPoint[];
  enemyState: EnemyState;
  pointerLocked: boolean;
  effectsQuality?: EffectsQuality;
  showFps?: boolean;
  fps?: number;
  showHints?: boolean;
  pausedByQuiz?: PausedByQuizInfo | null;
  onRequestLock: () => void;
  onSubmitQuiz: (submission: ExamQuizSubmission) => void;
  onQuizTickSfx?: () => void;
  onSelectEmote?: (slotIndex: number | null) => void;
  onCloseEmoteWheel?: () => void;
}

export function PlayerHud({
  player,
  partner,
  teammates = [],
  onlineRoomCode = null,
  mode,
  mapId = 'school',
  splitOrientation,
  elapsedSeconds,
  examsCollected,
  examsTotal,
  gateUnlocked,
  gateSwitches,
  cctvPings,
  exams,
  detentionRooms = [],
  keysOnMap = [],
  enemies,
  enemyState,
  pointerLocked,
  effectsQuality = 'medium',
  showFps = false,
  fps = 60,
  showHints = true,
  pausedByQuiz = null,
  onRequestLock,
  onSubmitQuiz,
  onQuizTickSfx,
  onSelectEmote,
  onCloseEmoteWheel,
}: PlayerHudProps) {
  const isSplit = mode === '2p';
  const isForest = mapId === 'danger_forest';
  const compactTablet = isSplit && splitOrientation === 'horizontal';
  const isPad = player.deviceKind !== 'keyboard';
  const usePrimaryKbd = mode !== '2p' || player.slot === 0;

  const tabletKey =
    player.deviceKind === 'ps4'
      ? '△'
      : isPad
        ? 'Y'
        : usePrimaryKbd
          ? 'Tab'
          : 'P';
  const flashKey =
    player.deviceKind === 'ps4'
      ? '□'
      : isPad
        ? 'X'
        : usePrimaryKbd
          ? 'F'
          : 'U';
  const throwKey =
    player.deviceKind === 'ps4'
      ? 'L1'
      : isPad
        ? 'LB'
        : usePrimaryKbd
          ? 'G'
          : 'M';
  const oreoKey = isPad ? '↓' : usePrimaryKbd ? 'X' : 'N';
  const smokeKey = isPad ? '—' : usePrimaryKbd ? 'Z' : ',';
  const emoteKey = isPad ? 'R3' : usePrimaryKbd ? 'B' : '/';

  const activeChaser = useMemo(() => {
    if (!player.nearestEnemyName) return null;
    return enemies.find((en) => en.name === player.nearestEnemyName) ?? null;
  }, [enemies, player.nearestEnemyName]);

  const chaserIcon = activeChaser ? getTeacherIconSrc(activeChaser.id) : null;

  const dangerAlpha = Math.min(0.72, player.threatLevel * (player.hurtByChase ? 0.78 : 0.36));
  const bloodEdgeOpacity = Math.min(
    0.88,
    Math.max(player.hitFlash * 0.95, player.hurtByChase ? dangerAlpha * 1.15 : dangerAlpha * 0.55),
  );
  const inkEdgeOpacity = player.inBlackout ? 0.58 : Math.min(0.45, player.threatLevel * 0.25);

  // Real 3-heart health state synced to player damage, half-hearts & auto-regeneration
  const maxHearts = player.maxHearts || 3;
  const heartsFilled =
    player.posture === 'downed' ? 0 : Math.max(0, Math.min(maxHearts, player.hearts));
  const isRegenBoosted = player.posture !== 'downed' && player.regenBoostTimer > 0 && heartsFilled < maxHearts;
  const isRegenerating =
    player.posture !== 'downed' && heartsFilled < maxHearts && player.heartRegenTimer > 0;
  const regenProgress = isRegenerating
    ? Math.max(0, Math.min(1, 1 - player.heartRegenTimer / Math.max(1, player.heartRegenMax || 30)))
    : 0;
  const regenDisplaySec = isRegenBoosted
    ? Math.ceil(player.heartRegenTimer / 2.5)
    : Math.ceil(player.heartRegenTimer);

  const hideStandardHud = player.tabletOpen && player.tabletMode === 'cctv';
  const staminaPct = Math.max(0, Math.min(100, player.stamina));
  const batteryPct = Math.max(0, Math.min(100, player.battery));
  const visiblePings = cctvPings.filter((pg) =>
    isSplit ? pg.bySlot !== player.slot : !player.tabletOpen,
  );

  const diamondClusterW = compactTablet
    ? 'w-[126px]'
    : isSplit
      ? 'w-[144px]'
      : 'w-[178px]';
  const toolIconClass = compactTablet
    ? 'h-[50px] w-[50px]'
    : isSplit
      ? 'h-[60px] w-[60px]'
      : 'h-[76px] w-[76px]';

  return (
    <div
      className={`pointer-events-none relative h-full w-full overflow-hidden ${
        player.hitFlash > 0.45 ? 'animate-hit-shake' : ''
      }`}
    >
      {/* Wing blackout dark edge vignette (Miss Bloomie / Power Breaker outage) */}
      {!hideStandardHud && player.inBlackout && (
        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            background:
              'radial-gradient(circle, rgba(5,7,11,0.12) 28%, rgba(5,7,11,0.88) 100%)',
          }}
        />
      )}

      {/* Chalk smoke cloud cover overlay */}
      {!hideStandardHud && player.inSmoke && (
        <div
          className="absolute inset-0 transition-opacity duration-200"
          style={{
            background:
              'radial-gradient(circle, rgba(244,241,234,0.42) 15%, rgba(226,222,213,0.72) 100%)',
          }}
        >
          <div className="ink-box absolute bottom-24 left-1/2 flex -translate-x-1/2 items-center gap-1.5 bg-[#f4f1ea]/95 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#141414]">
            <Cloud className="h-3.5 w-3.5" />
            <span>В меловой завесе</span>
          </div>
        </div>
      )}

      {/* Hand-drawn Ink Edge Splatter (skip on low effects for max FPS) */}
      {!hideStandardHud && effectsQuality !== 'low' && inkEdgeOpacity > 0.04 && (
        <img
          src={HUD_ASSETS.blood1}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          style={{
            opacity: effectsQuality === 'high' ? inkEdgeOpacity : inkEdgeOpacity * 0.65,
          }}
        />
      )}

      {/* Danger crimson edge vignette (pure GPU compositor radial gradient — zero filter stall!) */}
      {!hideStandardHud && dangerAlpha > 0.02 && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle, rgba(220,38,38,0) 38%, rgba(185,28,28,0.88) 100%)',
            opacity: dangerAlpha,
          }}
        />
      )}

      {/* Fast crimson splatter layer (no costly 6-stage CSS filter over WebGL!) */}
      {!hideStandardHud && effectsQuality !== 'low' && bloodEdgeOpacity > 0.06 && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 ${
            player.hurtByChase && effectsQuality === 'high' ? 'animate-danger-breath' : ''
          }`}
          style={{
            background:
              'radial-gradient(circle at 12% 18%, rgba(185,28,28,0.48) 0%, transparent 34%), radial-gradient(circle at 88% 82%, rgba(153,27,27,0.5) 0%, transparent 38%), radial-gradient(circle, rgba(220,38,38,0) 44%, rgba(127,29,29,0.72) 100%)',
            opacity: effectsQuality === 'high' ? bloodEdgeOpacity : bloodEdgeOpacity * 0.65,
          }}
        />
      )}

      {/* Hit-flash explosive ink/crimson burst */}
      {!hideStandardHud && player.hitFlash > 0.08 && (
        <div
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            background:
              'radial-gradient(circle, rgba(220,38,38,0) 32%, rgba(220,38,38,0.68) 100%)',
            opacity: player.hitFlash * 0.85,
          }}
        />
      )}

      {/* Smooth Claire room portal & Demon Warp transition veil */}
      {player.claireTransitionAlpha > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0 z-40"
          style={{
            background:
              player.claireTransitionKind === 'demon_warp'
                ? 'radial-gradient(circle, #dc2626 0%, #3b0409 48%, #070102 100%)'
                : 'radial-gradient(circle, #f0fdf4 0%, #bbf7d0 55%, #14532d 100%)',
            opacity: Math.min(1, player.claireTransitionAlpha),
          }}
        />
      )}

      {/* Desk crouch shadow framing */}
      {!hideStandardHud && player.posture === 'hiding_desk' && (
        <div
          className="absolute inset-0 z-10"
          style={{
            boxShadow: 'inset 0 85px 55px rgba(8,8,8,0.92), inset 0 -50px 45px rgba(8,8,8,0.75)',
          }}
        />
      )}

      {/* Carried by teacher to her classroom */}
      {player.posture === 'carried' && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#450a0a]/42 p-3 text-center">
          <div className="ink-box -rotate-1 border-[#141414] bg-[#dc2626] px-4 py-2 text-white shadow-[4px_4px_0_#090909]">
            <div className="font-display text-base font-bold tracking-wider sm:text-lg">
              ПОЙМАНА! {player.carriedByEnemyName ?? 'Учитель'}
            </div>
            <div className="mt-0.5 text-[11px] font-bold text-[#fef08a]">
              Несёт в кабинет «{player.detentionRoomName ?? 'Отработка'}» ({player.detentionCount}/{player.maxDetentionEscapes})
            </div>
          </div>
        </div>
      )}

      {/* Eliminated after exceeding 3 detention escapes */}
      {player.posture === 'eliminated' && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/50 p-3 text-center">
          <div className="ink-box bg-[#141414] px-5 py-3 text-[#f4f1ea]">
            <div className="font-display text-lg font-bold tracking-wider text-[#dc2626]">
              ВЫБЫЛ ИЗ МАТЧА
            </div>
            <div className="mt-1 text-xs font-medium text-[#d4d4d8]">
              Пойман после {player.maxDetentionEscapes} побегов · наблюдение за командой
            </div>
          </div>
        </div>
      )}

      {/* Door lockpick skill-check mini-game when trapped inside detention classroom */}
      {player.posture === 'detention' && player.doorLockpickActive && player.downedSkillCheck && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/48 p-2.5 text-center">
          <div className="ink-box mb-2 flex items-center gap-1.5 bg-[#f4f1ea] px-3 py-1 text-xs font-bold text-[#141414]">
            <Lock className="h-3.5 w-3.5 text-[#dc2626]" />
            <span>ВЗЛОМ ДВЕРИ · {player.detentionRoomName ?? 'ОТРАБОТКА'}</span>
          </div>
          <DownedSkillCheckRing
            skillCheck={player.downedSkillCheck}
            slot={player.slot}
            mode={mode}
            deviceKind={player.deviceKind}
            compact={compactTablet}
            modeVariant="lock"
          />
          <div className="mt-2 font-mono-num text-[10px] font-bold text-[#f4f1ea]" style={{ textShadow: '1px 1px 0 #090909' }}>
            {player.deviceKind === 'keyboard' ? 'C / Tab — отмена' : 'Отмена — присесть'}
          </div>
        </div>
      )}

      {/* Duct-tape downed overlay (legacy fallback) */}
      {player.posture === 'downed' && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/58 p-2.5 text-center">
          <img
            src={HUD_ASSETS.splat}
            alt=""
            aria-hidden="true"
            className="fpe-blood-tint animate-splat-burst pointer-events-none absolute h-64 w-64 object-contain opacity-60"
          />
          <div
            className={`tape-strip relative z-10 w-[82%] max-w-[330px] -rotate-2 font-bold tracking-wide text-[#141414] ${
              compactTablet ? 'mb-1.5 py-0.5 text-xs' : 'mb-2 py-1 text-sm sm:text-base'
            }`}
          >
            ПРИКЛЕЕН СКОТЧЕМ!
          </div>

          <div
            className={`relative z-10 flex items-center justify-center ${
              compactTablet ? 'gap-3' : 'flex-col gap-2'
            }`}
          >
            {player.downedSkillCheck && (
              <DownedSkillCheckRing
                skillCheck={player.downedSkillCheck}
                slot={player.slot}
                mode={mode}
                deviceKind={player.deviceKind}
                compact={compactTablet}
              />
            )}

            <div className="ink-box bg-[#f4f1ea] px-3.5 py-1.5 text-[#141414]">
              <div
                className={`font-mono-num font-bold text-[#dc2626] ${
                  compactTablet ? 'text-xl' : 'text-2xl'
                }`}
              >
                {player.downedTimer.toFixed(1)} с
              </div>
              <div className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-[#4a4d52]">
                Порви скотч или жди напарника
              </div>
              {player.rescueProgress > 0 && (
                <div className="mt-1.5 h-2 w-full overflow-hidden border border-[#141414] bg-[#dedad0]">
                  <div
                    className="h-full bg-[#0ea5e9]"
                    style={{ width: `${Math.round(player.rescueProgress * 100)}%` }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* --- TOP-LEFT: Authentic FPE 3-Heart Composure Meter + Active Teacher Alerts --- */}
      {!hideStandardHud && (
        <div className="absolute left-2.5 top-2.5 z-20 flex flex-col items-start gap-1.5">
          <div className="flex items-center gap-1">
            {isSplit && (
              <span className="font-display mr-1 text-xs font-bold tracking-wider text-[#f4f1ea] drop-shadow-[2px_2px_0_#090909]">
                P{player.slot + 1}
              </span>
            )}
            {Array.from({ length: maxHearts }, (_, idx) => {
              const fillAmt = Math.max(0, Math.min(1, heartsFilled - idx));
              const isFull = fillAmt >= 0.99;
              const isHalf = !isFull && fillAmt >= 0.49;
              const isNextRegen = isRegenerating && !isFull && idx === Math.floor(heartsFilled);
              const isDanger = (isFull || isHalf) && (heartsFilled <= 1.0 || player.hitFlash > 0.25);
              return (
                <div
                  key={idx}
                  className={`relative ${isSplit ? 'h-7 w-7' : 'h-10 w-10'} ${
                    isDanger ? 'animate-heart-panic' : ''
                  }`}
                >
                  <img
                    src={HUD_ASSETS.healthBg}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 h-full w-full object-contain drop-shadow-[2px_2px_0_rgba(9,9,9,0.85)]"
                  />
                  {isNextRegen && (
                    <img
                      src={HUD_ASSETS.healthFill}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 h-full w-full object-contain opacity-65 transition-[clip-path] duration-150"
                      style={{
                        transform: 'scale(0.84)',
                        clipPath: `inset(${Math.round((1 - regenProgress) * 100)}% 0 0 0)`,
                        filter: isRegenBoosted
                          ? 'brightness(1.25) sepia(1) saturate(4) hue-rotate(80deg)'
                          : undefined,
                      }}
                    />
                  )}
                  {(isFull || isHalf) && (
                    <img
                      src={HUD_ASSETS.healthFill}
                      alt=""
                      aria-hidden="true"
                      className={`absolute inset-0 h-full w-full object-contain transition-all duration-200 ${
                        isDanger ? 'fpe-heart-crimson' : ''
                      }`}
                      style={{
                        transform: 'scale(0.84)',
                        clipPath: isHalf ? 'inset(0 50% 0 0)' : undefined,
                      }}
                    />
                  )}
                </div>
              );
            })}
            {isRegenerating && (
              <span
                className={`font-marker ml-1 leading-none ${
                  isRegenBoosted ? 'text-[#86efac]' : 'text-[#f4f1ea]'
                } ${isSplit ? 'text-xs' : 'text-sm'}`}
                style={{
                  textShadow:
                    '-1px -1px 0 #141414, 1px -1px 0 #141414, -1px 1px 0 #141414, 1px 1px 0 #141414, 1px 2px 0 #090909',
                }}
                title={isRegenBoosted ? 'Ускоренная регенерация (2.5×)' : 'Восстановление сердца'}
              >
                {isRegenBoosted ? `⚡+${regenDisplaySec}с` : `+${regenDisplaySec}с`}
              </span>
            )}
          </div>

          {/* Remaining detention escapes indicator (school mode only) */}
          {!isForest && (() => {
            const maxEsc = player.maxDetentionEscapes || 3;
            const left = Math.max(0, maxEsc - (player.detentionCount || 0));
            const lastChance = left <= 0;
            return (
              <div
                className={`ink-box flex items-center gap-1.5 px-2 py-0.5 font-mono-num text-[10px] font-bold ${
                  lastChance
                    ? 'bg-[#dc2626] text-white'
                    : left === 1
                      ? 'bg-[#facc15] text-[#141414]'
                      : 'bg-[#141414]/88 text-[#f4f1ea]'
                }`}
              >
                <Lock className="h-3 w-3 shrink-0" />
                <span>
                  {lastChance ? 'ПОБЕГОВ: 0/3 · ПОСЛЕДНИЙ ШАНС' : `ПОБЕГОВ: ${left}/${maxEsc}`}
                </span>
              </div>
            );
          })()}

          {!isForest && player.posture === 'detention' && !player.doorLockpickActive && (
            <div className="ink-box flex items-center gap-1.5 bg-[#dc2626] px-2.5 py-0.5 text-[10px] font-bold text-white">
              <Lock className="h-3 w-3" />
              <span>ОТРАБОТКА: {player.detentionRoomName ?? 'Класс'}</span>
            </div>
          )}

          {/* Active angered teacher silhouette strip (school mode only) */}
          {!isForest && <div className="flex items-center gap-1.5 pl-0.5">
            {enemies.map((en) => {
              const src = getTeacherIconSrc(en.id);
              const anger = en.angerLevel ?? 0;
              if (!src || (!en.active && anger <= 0)) return null;
              const isChasing = en.state === 'CHASE' && en.active;
              return (
                <div
                  key={en.id}
                  title={`${en.name} (${en.behaviorLabel})`}
                  className={`relative flex h-8 w-8 items-center justify-center ${
                    isChasing ? 'animate-heart-panic' : ''
                  }`}
                >
                  {isChasing && (
                    <img
                      src={HUD_ASSETS.splat}
                      alt=""
                      aria-hidden="true"
                      className="fpe-blood-tint absolute -inset-1.5 h-11 w-11 object-contain opacity-90"
                    />
                  )}
                  <img
                    src={src}
                    alt=""
                    aria-label={en.name}
                    className={`relative h-7 w-7 object-contain transition-opacity ${
                      isChasing
                        ? 'fpe-icon-crimson'
                        : anger > 0
                          ? 'fpe-icon-amber'
                          : 'opacity-55 drop-shadow-[1px_1px_0_#090909]'
                    }`}
                  />
                </div>
              );
            })}
          </div>}

          {/* Blackout / Crouch / Chase / Partner Downed / CCTV Ping warnings */}
          {player.inBlackout && (
            <div className="ink-box flex items-center gap-1.5 bg-[#090909] px-2 py-0.5 text-[10px] font-bold text-[#facc15]">
              <img
                src={HUD_ASSETS.bloomie}
                alt=""
                aria-hidden="true"
                className="fpe-icon-amber h-4 w-4 object-contain"
              />
              <span>ОБЕСТОЧЕНО</span>
            </div>
          )}
          {player.posture === 'crouching' && (
            <div className="ink-box flex items-center gap-1 bg-[#141414] px-2 py-0.5 text-[10px] font-bold text-[#facc15]">
              <EyeOff className="h-3 w-3" />
              <span>ТИХО</span>
            </div>
          )}
          {player.hurtByChase && (
            <div className="relative flex items-center gap-1.5">
              <div className="ink-box flex items-center gap-1.5 bg-[#dc2626] px-2.5 py-0.5 text-[11px] font-bold text-white">
                {chaserIcon && (
                  <img
                    src={chaserIcon}
                    alt=""
                    aria-hidden="true"
                    className="h-5 w-5 object-contain drop-shadow-[1px_1px_0_#090909]"
                  />
                )}
                <span>ПОГОНЯ: {player.nearestEnemyName}</span>
              </div>
            </div>
          )}
          {partner?.posture === 'detention' && mode === '2p' && (
            <div className="ink-box flex items-center gap-1 bg-[#dc2626] px-2 py-0.5 text-[10px] font-bold text-white">
              <Lock className="h-3 w-3" />
              <span>P{partner.slot + 1} В «{partner.detentionRoomName ?? 'Классе'}»</span>
            </div>
          )}
          {partner?.posture === 'downed' && player.posture !== 'downed' && mode === '2p' && (
            <div className="ink-box bg-[#dc2626] px-2 py-0.5 text-[10px] font-bold text-white">
              P{partner.slot + 1} В БЕДЕ · {Math.ceil(partner.downedTimer)}с
            </div>
          )}
          {mode === 'online' && (teammates.length > 0 || onlineRoomCode) && (
            <div className="flex flex-col items-start gap-1">
              {onlineRoomCode && (
                <div className="ink-box bg-[#141414]/90 px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#f4f1ea]">
                  КОМНАТА {onlineRoomCode} · P{player.slot + 1}
                </div>
              )}
              {teammates.map((tm) => {
                if (!tm.connected) return null;
                const isDowned = tm.posture === 'downed';
                const isCarried = tm.posture === 'carried';
                const isDetained = tm.posture === 'detention';
                const isOut = tm.posture === 'eliminated';
                const lockedRoom = isDetained
                  ? detentionRooms.find((r) => r.teacherId === tm.detentionRoomId)?.roomName ?? 'Класс'
                  : '';
                return (
                  <div
                    key={tm.slot}
                    className={`ink-box flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-bold ${
                      isDowned || isCarried || isDetained
                        ? 'bg-[#dc2626] text-white'
                        : isOut
                          ? 'bg-[#27272a] text-[#a1a1aa]'
                          : 'bg-[#f4f1ea]/95 text-[#141414]'
                    }`}
                  >
                    <span className="font-mono-num text-[9px] opacity-75">P{tm.slot + 1}</span>
                    <span className="max-w-[96px] truncate">{tm.name}</span>
                    {isOut ? (
                      <span className="font-mono-num text-[9px] text-[#fca5a5]">ВЫБЫЛ</span>
                    ) : isCarried ? (
                      <span className="font-mono-num text-[#fef08a]">СХВАЧЕН</span>
                    ) : isDetained ? (
                      <span className="inline-flex items-center gap-0.5 font-mono-num text-[#fef08a]">
                        <Lock className="h-2.5 w-2.5" />
                        {lockedRoom}
                      </span>
                    ) : isDowned ? (
                      <span className="font-mono-num text-[#fef08a]">
                        SOS {Math.ceil(tm.downedTimer)}с
                      </span>
                    ) : (
                      <span className="font-mono-num text-[#dc2626]">
                        ♥{Math.max(0, Math.ceil(tm.hearts))}
                      </span>
                    )}
                    {!isDowned && !isDetained && !isCarried && !isOut && tm.inClaireRoom !== 'none' && (
                      <span className="bg-[#16a34a] px-1 text-[9px] text-white">Клэр</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {visiblePings.map((pg) => {
            const pIcon = getTeacherIconSrc(pg.enemyId);
            return (
              <div
                key={pg.id}
                className="ink-box flex items-center gap-1.5 bg-[#facc15] px-2.5 py-1 text-[11px] font-bold text-[#141414]"
              >
                <span className="bg-[#dc2626] px-1 py-0.5 font-mono-num text-[10px] text-white">
                  P{pg.bySlot + 1}
                </span>
                {pIcon && (
                  <img
                    src={pIcon}
                    alt=""
                    aria-hidden="true"
                    className="fpe-icon-ink h-4 w-4 object-contain"
                  />
                )}
                <span>
                  {pg.enemyName} — {pg.locationLabel}
                </span>
                <span className="font-mono-num text-[#141414]/75">
                  {Math.ceil(pg.timeLeft)}с
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* --- TOP-RIGHT: Authentic FPE Notebook Collecting Banner + Clock Timer --- */}
      {!hideStandardHud && (
        <div className="absolute right-0 top-0 z-20 flex flex-col items-end pr-2.5 pt-1">
          {isForest ? (
            <div className="ink-box mt-1.5 bg-[#141414]/90 px-3 py-1 text-right">
              <div className="font-display text-xs font-bold uppercase tracking-wider text-[#38bdf8]">
                Опасный лес · Тест
              </div>
              <div className="text-[10px] font-semibold text-[#cbd5e1]">
                Без учителей · свободная прогулка
              </div>
            </div>
          ) : (
            <div
              className={`relative aspect-[637/324] select-none ${
                compactTablet ? 'w-[168px]' : isSplit ? 'w-[196px]' : 'w-[248px]'
              }`}
            >
              <img
                src={HUD_ASSETS.notebook}
                alt=""
                aria-label="Тетрадь экзаменов"
                className="absolute inset-0 block h-full w-full object-contain drop-shadow-[3px_3px_0_rgba(9,9,9,0.55)]"
              />
              {/* Hand-written score counter placed right inside the open notebook page */}
              <div
                className={`font-hand pointer-events-none absolute flex items-center justify-center font-bold leading-none tracking-tight ${
                  compactTablet ? 'text-[22px]' : isSplit ? 'text-[26px]' : 'text-[34px]'
                } ${gateUnlocked ? 'text-[#0284c7]' : 'text-[#141414]'}`}
                style={{
                  left: '50%',
                  top: '29%',
                  width: '28%',
                  height: '32%',
                  transform: 'rotate(-8deg)',
                  textShadow: '0 1px 0 rgba(255,255,255,0.85)',
                }}
              >
                {examsCollected}/{examsTotal}
              </div>
            </div>
          )}

          {/* Hand-drawn Clock Timer */}
          <div className="-mt-1 flex items-center gap-2 pr-1">
            <span
              className={`font-hand font-bold leading-none text-[#f4f1ea] drop-shadow-[2px_2px_0_#090909] ${
                isSplit ? 'text-xl' : 'text-2xl'
              }`}
            >
              {formatClock(elapsedSeconds)}
            </span>
            <img
              src={HUD_ASSETS.timer}
              alt=""
              aria-label="Время"
              className={`${
                isSplit ? 'h-6 w-6' : 'h-8 w-8'
              } object-contain drop-shadow-[2px_2px_0_rgba(9,9,9,0.85)]`}
            />
          </div>

          {showFps && player.slot === (mode === 'online' ? player.slot : 0) && (
            <div
              className={`font-mono-num mt-0.5 pr-1 text-[11px] font-bold tracking-wider ${
                fps >= 55 ? 'text-[#86efac]' : fps >= 35 ? 'text-[#fde047]' : 'text-[#fca5a5]'
              }`}
              style={{ textShadow: '1px 1px 0 #090909, -1px -1px 0 #090909' }}
            >
              {fps} FPS
            </div>
          )}

          {/* Exit gate unlocked / 2P dual switch status */}
          {gateUnlocked && (
            <div className="ink-box mt-1 bg-[#0ea5e9] px-2.5 py-0.5 text-[10px] font-bold text-white">
              ВОРОТА ОТКРЫТЫ ➔ ДВОР
            </div>
          )}
          {(isSplit || (mode === 'online' && teammates.length > 0)) &&
            !gateUnlocked &&
            examsCollected >= examsTotal && (
              <div className="ink-box mt-1 bg-[#f4f1ea] px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#141414]">
                РЫЧАГИ:{' '}
                {gateSwitches.map((sw, idx) => (
                  <span
                    key={sw.id}
                    className={sw.active ? 'text-[#0284c7]' : 'text-[#dc2626]'}
                  >
                    {idx > 0 ? ' · ' : ''}
                    {idx === 0 ? 'A' : 'B'}:{sw.active ? '✓' : '○'}
                  </span>
                ))}
              </div>
            )}
        </div>
      )}

      {/* Claire's Room top-center stay timer / escape alert */}
      {!hideStandardHud && player.inClaireRoom !== 'none' && (
        <div className="pointer-events-none absolute left-1/2 top-11 z-20 -translate-x-1/2">
          {player.inClaireRoom === 'good' && !player.claireDemon ? (
            <div
              className={`ink-box flex flex-col items-center px-3 py-1 text-xs font-bold ${
                player.claireTimeLeft <= 8
                  ? 'bg-[#dc2626] text-white'
                  : player.claireTimeLeft <= 15
                    ? 'bg-[#facc15] text-[#141414]'
                    : 'bg-[#f0fdf4] text-[#14532d]'
              }`}
            >
              <div className="flex items-center gap-2 whitespace-nowrap">
                <span>КОМНАТА КЛЭР</span>
                <span className="font-mono-num">{Math.ceil(player.claireTimeLeft)}с</span>
              </div>
              <div className="mt-1 h-1.5 w-32 overflow-hidden border border-[#141414] bg-white/80">
                <div
                  className={`h-full transition-all duration-150 ${
                    player.claireTimeLeft <= 8
                      ? 'bg-[#fef08a]'
                      : player.claireTimeLeft <= 15
                        ? 'bg-[#dc2626]'
                        : 'bg-[#16a34a]'
                  }`}
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(
                        100,
                        (player.claireTimeLeft / Math.max(1, player.claireMaxTime)) * 100,
                      ),
                    )}%`,
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="ink-box bg-[#7f1d1d] px-3.5 py-1 text-xs font-bold tracking-wide text-[#fef2f2]">
              СБЕГИТЕ К ЗЕЛЁНОЙ ДВЕРИ ОТ КЛЭР!
            </div>
          )}
        </div>
      )}

      {/* Claire's spoken line + inner thought paper card */}
      {!hideStandardHud &&
        player.inClaireRoom !== 'none' &&
        (player.claireSpeech || player.claireThought) && (
          <div
            className={`pointer-events-none absolute left-1/2 z-20 w-[92%] max-w-[520px] -translate-x-1/2 ${
              isSplit ? 'bottom-16' : 'bottom-20'
            }`}
          >
            <div
              className={`ink-box px-3.5 py-2 text-[#141414] ${
                player.claireDemon
                  ? 'border-[#dc2626] bg-[#1a0507] text-[#fef2f2]'
                  : 'bg-[#f4f1ea] text-[#141414]'
              }`}
            >
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
                <span
                  className={`px-1.5 py-0.5 ${
                    player.claireDemon ? 'bg-[#dc2626] text-white' : 'bg-[#16a34a] text-white'
                  }`}
                >
                  {player.claireDemon ? 'Swap Claire · Демон' : 'Princess Claire'}
                </span>
                <span className={player.claireDemon ? 'text-[#fca5a5]' : 'text-[#4a4d52]'}>
                  {player.claireDemon
                    ? 'охота'
                    : player.claireMood === 'annoyed'
                      ? 'раздражена'
                      : player.claireMood === 'wary'
                        ? 'настороже'
                        : player.claireMood === 'curious'
                          ? 'любопытна'
                          : player.claireMood === 'playful'
                            ? 'игрива'
                            : player.claireMood === 'transforming'
                              ? 'превращение!'
                              : 'спокойна'}
                </span>
              </div>
              {player.claireSpeech && (
                <div className="mt-1 text-xs font-bold leading-snug sm:text-sm">
                  «{player.claireSpeech}»
                </div>
              )}
              {player.claireThought && (
                <div
                  className={`mt-0.5 text-[11px] italic leading-snug ${
                    player.claireDemon ? 'text-[#fca5a5]/90' : 'text-[#4a4d52]'
                  }`}
                >
                  Мысли: ({player.claireThought})
                </div>
              )}
            </div>
          </div>
        )}

      {/* Subtle crosshair center dot */}
      {!hideStandardHud &&
        player.posture !== 'downed' &&
        !player.tabletOpen &&
        !player.examQuiz &&
        !player.emoteWheelOpen && (
          <div className="pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2">
            <div
              className={`h-2 w-2 border border-[#141414] transition-transform ${
                player.prompt ? 'scale-150 bg-[#0ea5e9]' : 'bg-[#f4f1ea]/85'
              }`}
            />
          </div>
        )}

      {/* Contextual interaction prompt */}
      {!hideStandardHud && player.prompt && player.posture !== 'downed' && !player.examQuiz && (
        <div className="absolute left-1/2 top-[58%] z-20 -translate-x-1/2">
          <div className="ink-box flex flex-col items-center bg-[#f4f1ea] px-3 py-1 text-[#141414]">
            <div className="flex items-center gap-2 whitespace-nowrap text-xs font-bold">
              <span
                className={`px-1.5 py-0.5 font-mono-num text-[11px] text-white ${
                  player.prompt.accent === 'red'
                    ? 'bg-[#dc2626]'
                    : player.prompt.accent === 'yellow'
                      ? 'bg-[#ca8a04]'
                      : player.prompt.accent === 'white'
                        ? 'bg-[#141414]'
                        : 'bg-[#0284c7]'
                }`}
              >
                {player.prompt.keyBadge}
              </span>
              <span>{player.prompt.text}</span>
            </div>
            {typeof player.prompt.holdProgress === 'number' && player.prompt.holdProgress > 0 && (
              <div className="mt-1 h-1.5 w-full overflow-hidden border border-[#141414] bg-[#dedad0]">
                <div
                  className="h-full bg-[#dc2626]"
                  style={{ width: `${Math.round(player.prompt.holdProgress * 100)}%` }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Quick Quiz paper mini-game overlay */}
      {!hideStandardHud && player.posture !== 'downed' && player.examQuiz && (
        <ExamQuizOverlay
          quiz={player.examQuiz}
          slot={player.slot}
          mode={mode}
          deviceKind={player.deviceKind}
          padIndex={player.padIndex ?? null}
          compact={isSplit}
          onSubmit={onSubmitQuiz}
          onTickSfx={onQuizTickSfx}
        />
      )}

      {/* World-pause banner for non-solving players while a teammate is taking a test */}
      {!hideStandardHud && !player.examQuiz && pausedByQuiz && pausedByQuiz.slot !== player.slot && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/35 p-4">
          <div className="ink-box max-w-[340px] -rotate-1 bg-[#f7f3ea] px-5 py-3 text-center text-[#141414] shadow-[6px_6px_0_#0a0a0a]">
            <div className="text-[11px] font-black uppercase tracking-widest text-[#dc2626]">
              ПАУЗА
            </div>
            <div className="mt-1 text-sm font-black">
              {pausedByQuiz.name} решает тест
            </div>
            <div className="mt-0.5 text-[11px] font-semibold text-[#52525b]">
              {pausedByQuiz.roomLabel}
            </div>
          </div>
        </div>
      )}

      {/* Click-to-lock pointer hint for keyboard/mouse */}
      {!hideStandardHud &&
        showHints &&
        !player.examQuiz &&
        (mode === 'online' || player.slot === 0) &&
        player.deviceKind === 'keyboard' &&
        !pointerLocked && (
          <button
            type="button"
            onClick={onRequestLock}
            className="pointer-events-auto ink-box absolute bottom-20 left-1/2 z-20 -translate-x-1/2 cursor-pointer whitespace-nowrap bg-[#f4f1ea]/95 px-3 py-1 text-[11px] font-semibold text-[#141414] hover:bg-[#facc15]"
          >
            {mode === '2p'
              ? 'Кликните — захват мыши (P1)'
              : 'Кликните, чтобы захватить мышь (или Q / R)'}
          </button>
        )}

      {/* --- BOTTOM-LEFT: Wide Sketched Stamina Bar + Standalone Flashlight Widget --- */}
      {!hideStandardHud && (
        <div className="absolute bottom-2 left-2 z-20 flex items-end gap-3">
          <div
            className={`relative aspect-[1152/525] shrink-0 select-none ${
              compactTablet ? 'w-[216px]' : isSplit ? 'w-[258px]' : 'w-[348px]'
            }`}
          >
            {/* Hollow inner window behind the sketched frame: empty light paper + chalkboard grid fill */}
            <div
              className="pointer-events-none absolute overflow-hidden bg-[#f4f1ea]/92"
              style={{
                left: '8.0%',
                top: '51.5%',
                width: '84.4%',
                height: '29.2%',
                clipPath: 'polygon(2.8% 0%, 100% 0%, 97.6% 100%, 0% 100%)',
              }}
            >
              <div
                className={`relative h-full w-full ${
                  player.staminaExhausted ? 'animate-pulse opacity-85' : ''
                }`}
                style={{
                  clipPath: `inset(0 ${Math.round((100 - staminaPct) * 10) / 10}% 0 0)`,
                }}
              >
                <img
                  src={HUD_ASSETS.staminaFill}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute max-w-none select-none"
                  style={{
                    left: '-8.3%',
                    top: '-48.4%',
                    width: '116.6%',
                    height: '206.9%',
                    filter: player.staminaExhausted
                      ? 'brightness(0.95) sepia(1) saturate(6) hue-rotate(-52deg)'
                      : staminaPct < 25
                        ? 'brightness(1.05) sepia(1) saturate(4) hue-rotate(-45deg)'
                        : undefined,
                  }}
                />
              </div>

              {/* 35% recovery threshold mark when exhausted */}
              {player.staminaExhausted && (
                <div
                  aria-hidden="true"
                  className="absolute bottom-0 top-0 w-[2.5px] bg-[#facc15] shadow-[1px_0_0_#141414,-1px_0_0_#141414]"
                  style={{ left: '35%' }}
                />
              )}
            </div>

            {/* Hand-drawn paper frame with tape, star & Miss Circle Loaf on top */}
            <img
              src={HUD_ASSETS.staminaBg}
              alt=""
              aria-label="Выносливость"
              className="absolute inset-0 z-10 block h-full w-full object-contain drop-shadow-[3px_3px_0_rgba(9,9,9,0.75)]"
            />

            {/* Stylized marker percentage centered along the right side of the bar */}
            <div
              className={`font-marker pointer-events-none absolute z-20 flex items-center justify-end pr-2 leading-none tracking-wide ${
                player.staminaExhausted
                  ? 'text-[#fca5a5]'
                  : staminaPct < 18
                    ? 'text-[#fde68a]'
                    : 'text-[#f4f1ea]'
              } ${compactTablet ? 'text-[15px]' : isSplit ? 'text-[18px]' : 'text-[23px]'}`}
              style={{
                left: '10%',
                top: '51.5%',
                width: '80%',
                height: '29.2%',
                textShadow:
                  '-1.5px -1.5px 0 #141414, 1.5px -1.5px 0 #141414, -1.5px 1.5px 0 #141414, 1.5px 1.5px 0 #141414, 2px 3px 0 #090909',
              }}
            >
              {Math.round(staminaPct)}%
            </div>

            {/* Stylized marker label tucked cleanly under the bar */}
            <div
              className={`font-marker pointer-events-none absolute z-20 flex items-center gap-2 uppercase leading-none tracking-wider ${
                player.staminaExhausted ? 'text-[#fca5a5]' : 'text-[#f4f1ea]'
              } ${compactTablet ? 'text-[10px]' : isSplit ? 'text-[11px]' : 'text-[13px]'}`}
              style={{
                left: '10%',
                top: '83.5%',
                textShadow:
                  '-1px -1px 0 #141414, 1px -1px 0 #141414, -1px 1px 0 #141414, 1px 1px 0 #141414, 2px 2px 0 #090909',
              }}
            >
              <span>{player.staminaExhausted ? 'ОДЫШКА!' : 'БЕГ'}</span>
              {!player.staminaExhausted && player.posture === 'normal' && player.noiseLevel > 0.72 && (
                <span className="text-[#facc15]">· рывок</span>
              )}
              {!player.staminaExhausted && staminaPct < 18 && (
                <span className="text-[#fde68a]">· отдых</span>
              )}
            </div>
          </div>

          {/* Standalone Flashlight HUD Widget (moved cleanly away from item slots!) */}
          <div
            className={`relative flex shrink-0 flex-col items-center select-none ${
              compactTablet ? 'mb-1.5' : isSplit ? 'mb-2.5' : 'mb-4'
            }`}
            title={`Фонарик (${flashKey})`}
          >
            <div className={`relative ${toolIconClass}`}>
              <img
                src={HUD_ASSETS.flashlight}
                alt=""
                aria-label="Фонарик"
                className={`h-full w-full scale-[1.25] object-contain transition-all duration-150 ${
                  player.flashlightOn
                    ? 'brightness-105'
                    : 'opacity-65 grayscale-[0.45]'
                }`}
                style={{
                  filter: player.flashlightOn
                    ? 'drop-shadow(0 0 8px rgba(250,204,21,0.85)) drop-shadow(2px 2px 0 rgba(9,9,9,0.75))'
                    : 'drop-shadow(2px 2px 0 rgba(9,9,9,0.65))',
                }}
              />
              <span
                className={`font-mono-num absolute -left-1 -top-1 border border-[#141414] px-1 text-[9px] font-bold leading-tight shadow-[1px_1px_0_#090909] ${
                  player.flashlightOn
                    ? 'bg-[#facc15] text-[#141414]'
                    : 'bg-[#141414] text-[#f4f1ea]'
                }`}
              >
                {flashKey}
              </span>
            </div>
            {/* Compact battery bar + marker percentage */}
            <div className="mt-1 flex flex-col items-center gap-0.5">
              <div
                className={`h-1.5 overflow-hidden border border-[#141414] bg-[#16181c]/90 shadow-[1px_1px_0_#090909] ${
                  compactTablet ? 'w-12' : isSplit ? 'w-14' : 'w-16'
                }`}
              >
                <div
                  className="h-full transition-[width] duration-100"
                  style={{
                    width: `${batteryPct}%`,
                    backgroundColor:
                      batteryPct < 22
                        ? '#ef4444'
                        : player.flashlightOn
                          ? '#facc15'
                          : '#94a3b8',
                  }}
                />
              </div>
              <span
                className={`font-marker leading-none ${
                  batteryPct < 22
                    ? 'text-[#fca5a5]'
                    : player.flashlightOn
                      ? 'text-[#fde047]'
                      : 'text-[#f4f1ea]'
                } ${compactTablet ? 'text-[10px]' : 'text-[12px]'}`}
                style={{
                  textShadow:
                    '-1px -1px 0 #141414, 1px -1px 0 #141414, -1px 1px 0 #141414, 1px 1px 0 #141414, 1px 2px 0 #090909',
                }}
              >
                {Math.round(batteryPct)}%
              </span>
            </div>
          </div>
        </div>
      )}

      {/* --- BOTTOM-RIGHT: Chalk Smoke Badge + Standalone Map Button + 3-Slot Diamond Paper Inventory (school mode only) --- */}
      {!hideStandardHud && !isForest && (
        <div className="absolute bottom-2 right-2 z-20 flex items-end gap-2.5">
          {/* Chalk Smoke Bomb quick counter */}
          <div
            className={`ink-box relative flex shrink-0 flex-col items-center justify-center select-none px-2 py-1.5 ${
              compactTablet ? 'mb-2 min-w-[44px]' : isSplit ? 'mb-3 min-w-[50px]' : 'mb-4 min-w-[58px]'
            } ${
              player.smokeBombs > 0
                ? 'bg-[#f4f1ea] text-[#141414]'
                : 'bg-[#2a2d32]/85 text-[#a1a1aa]'
            }`}
            title={`Меловая шашка (${smokeKey})`}
          >
            <Cloud className={compactTablet ? 'h-4 w-4' : 'h-5 w-5'} />
            <span
              className={`font-mono-num mt-0.5 font-bold leading-none ${
                compactTablet ? 'text-xs' : 'text-sm'
              }`}
            >
              {player.smokeBombs}
            </span>
            <span className="font-mono-num mt-0.5 bg-[#141414] px-1 text-[9px] font-bold leading-tight text-[#facc15]">
              {smokeKey}
            </span>
          </div>

          {/* Standalone Hand-Drawn Map Button */}
          <div
            className={`relative flex shrink-0 flex-col items-center select-none ${
              compactTablet ? 'mb-2' : isSplit ? 'mb-3' : 'mb-4'
            }`}
            title={`Карта / Планшет (${tabletKey})`}
          >
            <div className={`relative ${toolIconClass}`}>
              <img
                src={HUD_ASSETS.mapHud}
                alt=""
                aria-label="Карта"
                className={`h-full w-full scale-[1.25] object-contain transition-all duration-150 ${
                  player.tabletOpen ? 'brightness-110' : 'opacity-95'
                }`}
                style={{
                  filter: player.tabletOpen
                    ? 'drop-shadow(0 0 8px rgba(56,189,248,0.9)) drop-shadow(2px 2px 0 rgba(9,9,9,0.75))'
                    : 'drop-shadow(2px 2px 0 rgba(9,9,9,0.75))',
                }}
              />
              <span
                className={`font-mono-num absolute -left-1 -top-1 border border-[#141414] px-1 text-[9px] font-bold leading-tight shadow-[1px_1px_0_#090909] ${
                  player.tabletOpen
                    ? 'bg-[#38bdf8] text-[#141414]'
                    : 'bg-[#141414] text-[#f4f1ea]'
                }`}
              >
                {tabletKey}
              </span>
            </div>
            <span
              className={`font-marker mt-0.5 uppercase leading-none tracking-wide ${
                player.tabletOpen ? 'text-[#7dd3fc]' : 'text-[#f4f1ea]'
              } ${compactTablet ? 'text-[10px]' : 'text-[12px]'}`}
              style={{
                textShadow:
                  '-1px -1px 0 #141414, 1px -1px 0 #141414, -1px 1px 0 #141414, 1px 1px 0 #141414, 1px 2px 0 #090909',
              }}
            >
              КАРТА
            </span>
          </div>

          {/* 3-Slot Diamond Paper Inventory Cluster (1 = Бумажки, 2 = Oreo, 3 = свободно) */}
          <div className={`relative aspect-[672/756] shrink-0 select-none ${diamondClusterW}`}>
            <img
              src={HUD_ASSETS.itemsSlots}
              alt=""
              aria-label="Инвентарь"
              className="absolute inset-0 block h-full w-full object-contain drop-shadow-[3px_3px_0_rgba(9,9,9,0.75)]"
            />

            {/* Slot 1 (top-right diamond): Paper Balls */}
            <div
              className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center"
              style={{ left: '63.1%', top: '25.7%' }}
              title={`Бумажки (${throwKey})`}
            >
              <Scroll
                className={`${compactTablet ? 'h-3.5 w-3.5' : 'h-5 w-5'} ${
                  player.paperBalls > 0 ? 'text-[#141414]' : 'text-[#8c9099]'
                }`}
              />
              <span
                className={`font-marker leading-none ${
                  player.paperBalls > 0 ? 'text-[#141414]' : 'text-[#8c9099]'
                } ${compactTablet ? 'text-[10px]' : 'text-[13px]'}`}
              >
                {player.paperBalls}
              </span>
              <span className="font-mono-num -mt-0.5 rounded-[2px] bg-[#141414] px-1 text-[8px] font-bold leading-tight text-[#facc15]">
                {throwKey}
              </span>
            </div>

            {/* Slot 2 (mid-left diamond): Oreo Packs */}
            <div
              className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center"
              style={{ left: '40.7%', top: '50.2%' }}
              title={`Пачка Oreo — отвлекает Miss Circle (${oreoKey})`}
            >
              <Cookie
                className={`${compactTablet ? 'h-3.5 w-3.5' : 'h-5 w-5'} ${
                  player.oreoPacks > 0 ? 'text-[#0284c7]' : 'text-[#8c9099]'
                }`}
              />
              <span
                className={`font-marker leading-none ${
                  player.oreoPacks > 0 ? 'text-[#0284c7]' : 'text-[#8c9099]'
                } ${compactTablet ? 'text-[10px]' : 'text-[13px]'}`}
              >
                {player.oreoPacks}
              </span>
              <span className="font-mono-num -mt-0.5 rounded-[2px] bg-[#141414] px-1 text-[8px] font-bold leading-tight text-[#38bdf8]">
                {oreoKey}
              </span>
            </div>

            {/* Slot 3 (bottom-right diamond): Golden School Keys */}
            <div
              className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center"
              style={{ left: '63.3%', top: '73.3%' }}
              title="Ключ от кабинета отработки"
            >
              <KeyRound
                className={`${compactTablet ? 'h-3.5 w-3.5' : 'h-5 w-5'} ${
                  player.keys > 0 ? 'text-[#ca8a04]' : 'text-[#8c9099]'
                }`}
              />
              <span
                className={`font-marker leading-none ${
                  player.keys > 0 ? 'text-[#a16207]' : 'text-[#8c9099]'
                } ${compactTablet ? 'text-[10px]' : 'text-[13px]'}`}
              >
                {player.keys}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Compact Emote Wheel shortcut / active emote chip */}
      {!hideStandardHud &&
        !player.tabletOpen &&
        !player.examQuiz &&
        player.posture === 'normal' &&
        !player.emoteWheelOpen &&
        (showHints || player.activeEmote) && (
          <div className="pointer-events-none absolute bottom-2.5 left-1/2 z-20 -translate-x-1/2">
            {player.activeEmote ? (
              <div className="ink-box flex items-center gap-1.5 whitespace-nowrap bg-[#facc15] px-2.5 py-0.5 text-[10px] font-bold text-[#141414]">
                <Smile className="h-3.5 w-3.5 shrink-0" />
                <span>{getEmoteDef(player.activeEmote).label}</span>
                <span className="font-mono-num rounded-[2px] bg-[#141414] px-1 text-[9px] text-[#f4f1ea]">
                  {emoteKey}
                </span>
              </div>
            ) : (
              <div className="ink-box flex items-center gap-1 whitespace-nowrap bg-[#141414]/88 px-2 py-0.5 text-[10px] font-bold text-[#f4f1ea]">
                <span className="font-mono-num rounded-[2px] bg-[#facc15] px-1 text-[9px] text-[#141414]">
                  {emoteKey}
                </span>
                <span>Эмоции</span>
              </div>
            )}
          </div>
        )}

      {/* Radial 6-slot Emote Wheel Overlay */}
      {!hideStandardHud &&
        !player.tabletOpen &&
        !player.examQuiz &&
        player.posture === 'normal' &&
        player.emoteWheelOpen && (
          <EmoteWheel
            slot={player.slot}
            mode={mode}
            characterId={player.characterId}
            deviceKind={player.deviceKind}
            hoverIndex={player.emoteWheelHoverIndex}
            activeEmote={player.activeEmote}
            compact={compactTablet}
            onSelectEmote={(idx) => onSelectEmote?.(idx)}
            onClose={() => onCloseEmoteWheel?.()}
          />
        )}

      {/* Tablet Schematic / Live CCTV Overlay */}
      {player.tabletOpen && (
        <TabletRadar
          player={player}
          partner={partner}
          teammates={teammates}
          mode={mode}
          examsCollected={examsCollected}
          examsTotal={examsTotal}
          exams={exams}
          detentionRooms={detentionRooms}
          keysOnMap={keysOnMap}
          enemies={enemies}
          enemyState={enemyState}
          gateUnlocked={gateUnlocked}
          gateSwitches={gateSwitches}
          cctvPings={cctvPings}
          compact={compactTablet}
        />
      )}
    </div>
  );
}

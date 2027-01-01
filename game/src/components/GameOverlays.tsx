import { useRef } from 'react';
import { Award, Check } from 'lucide-react';
import { recordEscapeRun, type EscapeRunSummary } from '../game/schoolEvents';
import {
  CameraViewMode,
  EnemyId,
  GameHudSnapshot,
  GameMode,
  SplitOrientation,
} from '../game/types';
import { getTeacherIconSrc } from './PlayerHud';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function JumpscareOverlay({
  progress,
  killerId,
  killerName,
}: {
  progress: number;
  killerId: EnemyId;
  killerName: string;
}) {
  const pulse = Math.floor(progress * 18) % 2 === 0;

  const vignetteBg =
    killerId === 'bloomie'
      ? pulse
        ? 'radial-gradient(circle at 50% 48%, transparent 34%, rgba(250, 204, 21, 0.28) 72%, rgba(9, 9, 9, 0.94) 100%)'
        : 'radial-gradient(circle at 50% 48%, transparent 32%, rgba(220, 38, 38, 0.45) 70%, rgba(9, 9, 9, 0.96) 100%)'
      : killerId === 'thavel'
        ? pulse
          ? 'radial-gradient(circle at 50% 46%, transparent 30%, rgba(185, 28, 28, 0.48) 68%, rgba(5, 5, 5, 0.97) 100%)'
          : 'radial-gradient(circle at 50% 46%, rgba(244, 241, 234, 0.14) 0%, transparent 40%, rgba(127, 29, 29, 0.62) 76%, rgba(0, 0, 0, 0.98) 100%)'
        : killerId === 'grace'
          ? 'radial-gradient(circle at 50% 48%, transparent 34%, rgba(124, 58, 237, 0.36) 72%, rgba(9, 9, 9, 0.95) 100%)'
          : killerId === 'claire'
            ? pulse
              ? 'radial-gradient(circle at 50% 46%, transparent 28%, rgba(220, 38, 38, 0.56) 66%, rgba(10, 2, 4, 0.98) 100%)'
              : 'radial-gradient(circle at 50% 46%, rgba(244, 63, 94, 0.18) 0%, transparent 40%, rgba(136, 19, 55, 0.68) 74%, rgba(4, 0, 2, 0.98) 100%)'
            : pulse
              ? 'radial-gradient(circle at 50% 48%, transparent 34%, rgba(220, 38, 38, 0.44) 72%, rgba(9, 9, 9, 0.95) 100%)'
              : 'radial-gradient(circle at 50% 48%, rgba(244, 241, 234, 0.18) 0%, transparent 44%, rgba(220, 38, 38, 0.56) 76%, rgba(9, 9, 9, 0.96) 100%)';

  const nameAccent =
    killerId === 'bloomie'
      ? 'text-[#facc15]'
      : killerId === 'grace'
        ? 'text-[#c4b5fd]'
        : killerId === 'thavel'
          ? 'text-[#fca5a5]'
          : killerId === 'claire'
            ? 'text-[#fb7185]'
            : 'text-[#f87171]';

  // Impact flash windows synced to each teacher's 3D attack animation
  const circleSlamOpacity =
    killerId === 'circle' && progress >= 0.27
      ? Math.max(0.28, 1 - (progress - 0.27) * 0.85)
      : 0;
  const thavelSlashOpacity =
    killerId === 'thavel' && progress >= 0.25
      ? Math.max(0.32, 1 - (progress - 0.25) * 0.75)
      : 0;
  const bloomieSlash1Opacity =
    killerId === 'bloomie' && progress >= 0.15
      ? Math.max(0, 1 - (progress - 0.15) * 2.2)
      : 0;
  const bloomieSlash2Opacity =
    killerId === 'bloomie' && progress >= 0.47
      ? Math.max(0.25, 1 - (progress - 0.47) * 1.4)
      : 0;

  const teacherIcon = getTeacherIconSrc(killerId);

  return (
    <div
      className="animate-paper-shake pointer-events-none fixed inset-0 z-50 overflow-hidden"
      style={{ background: vignetteBg }}
    >
      {/* Authentic FPE ink & crimson splatter framing synced to jumpscare */}
      <img
        src={progress > 0.35 ? '/assets/aistudio/Blood2_4c5a8ecc.png' : '/assets/aistudio/Blood1_460b0523.png'}
        alt=""
        aria-hidden="true"
        className="fpe-blood-tint pointer-events-none absolute inset-0 h-full w-full object-cover"
        style={{ opacity: Math.min(0.92, 0.45 + progress * 0.5) }}
      />
      {/* Miss Circle: Giant Compass Slam Crack + F-Grade Paper Marks */}
      {killerId === 'circle' && (
        <svg
          viewBox="0 0 1200 800"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
        >
          {/* Corner ink bursts framing 3D Miss Circle */}
          <polygon points="0,0 240,0 75,165 0,240" fill="#090909" opacity="0.86" />
          <polygon points="1200,0 960,0 1125,165 1200,240" fill="#090909" opacity="0.86" />
          {circleSlamOpacity > 0 && (
            <g opacity={circleSlamOpacity}>
              <polyline
                points="600,0 560,165 620,255 585,390 615,540 570,800"
                fill="none"
                stroke="#f4f1ea"
                strokeWidth="9"
                strokeLinejoin="round"
              />
              <polyline
                points="585,390 420,470 250,590"
                fill="none"
                stroke="#dc2626"
                strokeWidth="7"
              />
              <polyline
                points="585,390 770,455 960,575"
                fill="none"
                stroke="#dc2626"
                strokeWidth="7"
              />
              <circle
                cx="592"
                cy="390"
                r="140"
                fill="none"
                stroke="#dc2626"
                strokeWidth="5"
                strokeDasharray="18 14"
              />
            </g>
          )}
          <text
            x="72"
            y="120"
            className="font-hand"
            fill="#dc2626"
            fontSize="74"
            fontWeight="700"
            transform="rotate(-11 72 120)"
          >
            F-
          </text>
          <text
            x="1025"
            y="135"
            className="font-display"
            fill="#f4f1ea"
            fontSize="44"
            fontWeight="700"
            transform="rotate(9 1025 135)"
          >
            πr² = F
          </text>
        </svg>
      )}

      {/* Miss Thavel: Twin Claw X-Slash Gouges + Wendigo Antler Silhouette Corners */}
      {killerId === 'thavel' && (
        <svg
          viewBox="0 0 1200 800"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
        >
          {/* Jagged antler border silhouettes at top corners */}
          <g stroke="#090909" strokeWidth="22" strokeLinecap="round" opacity="0.9">
            <line x1="0" y1="0" x2="210" y2="175" />
            <line x1="95" y1="80" x2="150" y2="10" />
            <line x1="1200" y1="0" x2="990" y2="175" />
            <line x1="1105" y1="80" x2="1050" y2="10" />
          </g>
          {thavelSlashOpacity > 0 && (
            <g opacity={thavelSlashOpacity} strokeLinecap="round">
              {/* Triple diagonal claw gouges top-left -> bottom-right */}
              <line x1="180" y1="60" x2="1010" y2="730" stroke="#090909" strokeWidth="28" />
              <line x1="180" y1="60" x2="1010" y2="730" stroke="#dc2626" strokeWidth="14" />
              <line x1="250" y1="25" x2="1075" y2="680" stroke="#f4f1ea" strokeWidth="10" />
              <line x1="120" y1="115" x2="940" y2="775" stroke="#dc2626" strokeWidth="10" />
              {/* Cross-slash top-right -> bottom-left */}
              <line x1="1020" y1="65" x2="195" y2="735" stroke="#090909" strokeWidth="28" />
              <line x1="1020" y1="65" x2="195" y2="735" stroke="#dc2626" strokeWidth="14" />
              <line x1="950" y1="25" x2="135" y2="680" stroke="#f4f1ea" strokeWidth="10" />
            </g>
          )}
        </svg>
      )}

      {/* Miss Bloomie: Rapid Double Box-Cutter Slices + Electric Amber Strobes */}
      {killerId === 'bloomie' && (
        <svg
          viewBox="0 0 1200 800"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
        >
          {bloomieSlash1Opacity > 0 && (
            <g opacity={bloomieSlash1Opacity} strokeLinecap="round">
              <line x1="80" y1="620" x2="1120" y2="140" stroke="#090909" strokeWidth="24" />
              <line x1="80" y1="620" x2="1120" y2="140" stroke="#facc15" strokeWidth="10" />
              <line x1="95" y1="628" x2="1135" y2="148" stroke="#ffffff" strokeWidth="4" />
            </g>
          )}
          {bloomieSlash2Opacity > 0 && (
            <g opacity={bloomieSlash2Opacity} strokeLinecap="round">
              <line x1="110" y1="150" x2="1100" y2="640" stroke="#090909" strokeWidth="26" />
              <line x1="110" y1="150" x2="1100" y2="640" stroke="#dc2626" strokeWidth="12" />
              <line x1="120" y1="142" x2="1110" y2="632" stroke="#facc15" strokeWidth="5" />
            </g>
          )}
          <polygon points="0,0 165,0 0,165" fill="#facc15" opacity="0.24" />
          <polygon points="1200,0 1035,0 1200,165" fill="#facc15" opacity="0.24" />
        </svg>
      )}

      {/* Miss Grace: Formal Disciplinary Stamp */}
      {killerId === 'grace' && (
        <div className="absolute right-8 top-8 -rotate-6 border-4 border-[#dc2626] bg-[#141414]/85 px-4 py-1.5 font-display text-xl font-bold tracking-widest text-[#dc2626]">
          НАРУШЕНИЕ ДИСЦИПЛИНЫ
        </div>
      )}

      {/* Swap Claire (Demon Princess): Shattered Crown & Crimson Petal Framing */}
      {killerId === 'claire' && (
        <svg
          viewBox="0 0 1200 800"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
        >
          <polygon
            points="430,28 490,118 600,18 710,118 770,28 745,138 455,138"
            fill="#140205"
            stroke="#fb7185"
            strokeWidth="6"
            opacity="0.88"
          />
          <polyline
            points="600,18 575,92 612,138"
            fill="none"
            stroke="#f4f1ea"
            strokeWidth="4"
          />
          <polygon points="0,0 180,0 45,195 0,240" fill="#2a0308" opacity="0.82" />
          <polygon points="1200,0 1020,0 1155,195 1200,240" fill="#2a0308" opacity="0.82" />
          <text
            x="64"
            y="112"
            className="font-hand"
            fill="#fb7185"
            fontSize="48"
            fontWeight="700"
            transform="rotate(-9 64 112)"
          >
            ВРЕМЯ ВЫШЛО
          </text>
        </svg>
      )}

      {/* Killer Name & F Grade Banner with hand-drawn ink blot + teacher icon */}
      <div className="absolute inset-x-0 bottom-7 flex flex-col items-center text-center">
        <div className="relative flex flex-col items-center">
          <img
            src="/assets/aistudio/SplatBG_3c834ef9.png"
            alt=""
            aria-hidden="true"
            className="animate-splat-burst pointer-events-none absolute -top-10 h-44 w-44 object-contain opacity-80"
          />
          {teacherIcon && (
            <img
              src={teacherIcon}
              alt=""
              aria-label={killerName}
              className="fpe-icon-crimson relative mb-1 h-16 w-16 object-contain"
            />
          )}
          <div
            className={`relative font-display text-2xl font-bold uppercase tracking-widest drop-shadow-[3px_3px_0_#000] ${nameAccent}`}
          >
            {killerName}
          </div>
          <div className="relative font-display mt-0.5 text-6xl font-bold tracking-widest text-white drop-shadow-[4px_4px_0_#000]">
            {killerId === 'claire' ? 'КОРОЛЕВА ДЕМОНОВ' : 'ОЦЕНКА: F'}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PauseModal({
  mode,
  splitOrientation,
  cameraView,
  isOnlineHost = false,
  onSplitOrientationChange,
  onCameraViewChange,
  onResume,
  onRestart,
  onRestartOnline,
  onOpenSettings,
  onMenu,
}: {
  mode: GameMode;
  splitOrientation: SplitOrientation;
  cameraView: CameraViewMode;
  isOnlineHost?: boolean;
  onSplitOrientationChange: (ori: SplitOrientation) => void;
  onCameraViewChange: (view: CameraViewMode) => void;
  onResume: () => void;
  onRestart: () => void;
  onRestartOnline?: () => void;
  onOpenSettings: () => void;
  onMenu: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4">
      <div className="notebook-sheet w-full max-w-[600px] p-6 pl-[70px] text-[#141414]">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-hand text-5xl font-bold leading-none">Пауза</h2>
          {mode === 'online' && (
            <span className="bg-[#141414] px-2 py-0.5 text-[11px] font-bold text-[#facc15]">
              Онлайн-матч продолжается в реальном времени
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="text-[#4a4d52]">Камера:</span>
          <button
            type="button"
            onClick={() => onCameraViewChange('3p')}
            className={`ink-box cursor-pointer px-3 py-1 ${
              cameraView === '3p'
                ? 'bg-[#0ea5e9] text-white'
                : 'bg-white text-[#141414] hover:bg-[#e5e0d4]'
            }`}
          >
            3-е лицо (V)
          </button>
          <button
            type="button"
            onClick={() => onCameraViewChange('1p')}
            className={`ink-box cursor-pointer px-3 py-1 ${
              cameraView === '1p'
                ? 'bg-[#141414] text-[#f4f1ea]'
                : 'bg-white text-[#141414] hover:bg-[#e5e0d4]'
            }`}
          >
            1-е лицо (V)
          </button>
        </div>

        {mode === '2p' && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="text-[#4a4d52]">Split-Screen:</span>
            <button
              type="button"
              onClick={() => onSplitOrientationChange('horizontal')}
              className={`ink-box cursor-pointer px-3 py-1 ${
                splitOrientation === 'horizontal'
                  ? 'bg-[#0ea5e9] text-white'
                  : 'bg-white text-[#141414] hover:bg-[#e5e0d4]'
              }`}
            >
              Горизонтальный (сверху/снизу)
            </button>
            <button
              type="button"
              onClick={() => onSplitOrientationChange('vertical')}
              className={`ink-box cursor-pointer px-3 py-1 ${
                splitOrientation === 'vertical'
                  ? 'bg-[#0ea5e9] text-white'
                  : 'bg-white text-[#141414] hover:bg-[#e5e0d4]'
              }`}
            >
              Вертикальный (слева/справа)
            </button>
          </div>
        )}

        {/* Compact Control Cheat Sheet */}
        <div className="mt-4 grid grid-cols-1 gap-2 border-y-2 border-dashed border-[#141414]/35 py-3 text-[11px] leading-snug sm:grid-cols-2">
          <div>
            <div className="font-display text-xs font-bold uppercase text-[#141414]">
              {mode === '2p' ? 'Клавиатура (P1 / P2)' : 'Клавиатура / Мышь'}
            </div>
            {mode === '2p' ? (
              <>
                <div>Шаг: WASD / Стрелки</div>
                <div>Действие / шкафчик: Space / Enter</div>
                <div>Фонарик / Присед: F, C / U, K</div>
                <div>Бросок бумаги / Oreo / Дым: <strong>G, X, Z</strong> / <strong>M, N, ,</strong></div>
                <div>Вид камеры 1P / 3P: <strong>V</strong></div>
                <div>Планшет и CCTV: Tab (<strong>R</strong>, Q/E, <strong>F</strong>) / P (<strong>I</strong>, ←/→, <strong>U</strong>)</div>
              </>
            ) : (
              <>
                <div>Шаг / Бег / Присед: WASD · Shift · C</div>
                <div>Действие / шкафчик / тест: E / Space</div>
                <div>Фонарик / Бумага / Oreo / Дым: F · <strong>G</strong> · <strong>X</strong> · <strong>Z</strong></div>
                <div>Вид камеры 1P / 3P: <strong>V</strong></div>
                <div>Планшет / CCTV / Метка: Tab (<strong>R</strong>, Q/E, метка <strong>F</strong>)</div>
              </>
            )}
          </div>
          <div>
            <div className="font-display text-xs font-bold uppercase text-[#0284c7]">
              Xbox 360 / DualShock 4
            </div>
            <div>Шаг / Обзор: LS / RS (радиальная зона)</div>
            <div>Действие / спасение: A / Cross</div>
            <div>Присед / Бег: B, RT / LT, L3</div>
            <div>Фонарик / Бумага / Oreo / Вид: X / <strong>LB</strong> / <strong>D-Pad ↓</strong> / <strong>Share</strong></div>
            <div>Планшет / CCTV / Метка: Y (△) · <strong>D-Pad ↑, ←/→</strong></div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onResume}
            className="ink-box cursor-pointer bg-[#141414] px-6 py-2.5 text-sm font-bold text-[#f4f1ea] hover:bg-[#2a2d32]"
          >
            Продолжить
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="ink-box cursor-pointer bg-[#0ea5e9] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0284c7]"
          >
            Настройки
          </button>
          {mode === 'online' ? (
            <>
              {isOnlineHost && onRestartOnline && (
                <button
                  type="button"
                  onClick={onRestartOnline}
                  className="ink-box cursor-pointer bg-[#facc15] px-5 py-2.5 text-sm font-bold text-[#141414] hover:bg-[#eab308]"
                >
                  Перезапустить (хост)
                </button>
              )}
              <button
                type="button"
                onClick={onMenu}
                className="ink-box cursor-pointer bg-[#f4f1ea] px-5 py-2.5 text-sm font-bold text-[#dc2626] hover:bg-[#fee2e2]"
              >
                Выйти из комнаты
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onRestart}
                className="ink-box cursor-pointer bg-[#facc15] px-5 py-2.5 text-sm font-bold text-[#141414] hover:bg-[#eab308]"
              >
                Начать заново
              </button>
              <button
                type="button"
                onClick={onMenu}
                className="ink-box cursor-pointer bg-[#f4f1ea] px-5 py-2.5 text-sm font-bold text-[#141414] hover:bg-[#e5e0d4]"
              >
                В главное меню
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function EndReportModal({
  snapshot,
  victory,
  isOnlineHost = false,
  onRestart,
  onRestartOnline,
  onReturnOnlineLobby,
  onMenu,
}: {
  snapshot: GameHudSnapshot;
  victory: boolean;
  isOnlineHost?: boolean;
  onRestart: () => void;
  onRestartOnline?: () => void;
  onReturnOnlineLobby?: () => void;
  onMenu: () => void;
}) {
  const isCoop = snapshot.mode === '2p' || snapshot.mode === 'online';
  const onlineCount = 1 + snapshot.teammates.length;
  const modeLabel =
    snapshot.mode === 'online'
      ? `Онлайн (${onlineCount} игр.)`
      : snapshot.mode === '2p'
        ? '2 Игрока'
        : '1 Игрок';

  const summaryRef = useRef<{ key: string; value: EscapeRunSummary } | null>(null);
  const runKey = `${victory ? 'win' : 'lose'}|${Math.round(snapshot.elapsedSeconds * 10)}|${snapshot.timesSpotted}|${snapshot.smokeUsed ?? 0}|${snapshot.breakersReset ?? 0}`;
  if (!summaryRef.current || summaryRef.current.key !== runKey) {
    summaryRef.current = {
      key: runKey,
      value: recordEscapeRun({
        victory,
        elapsedSeconds: snapshot.elapsedSeconds,
        timesSpotted: snapshot.timesSpotted,
        smokeUsed: snapshot.smokeUsed ?? 0,
        breakersReset: snapshot.breakersReset ?? 0,
        rescuesCount: snapshot.rescuesCount,
      }),
    };
  }
  const runSummary = summaryRef.current.value;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="notebook-sheet relative w-full max-w-[540px] p-7 pl-[76px] text-[#141414]">
        {!victory && (
          <img
            src="/assets/aistudio/SplatBG_3c834ef9.png"
            alt=""
            aria-hidden="true"
            className="fpe-blood-tint pointer-events-none absolute right-0 top-0 h-36 w-36 object-contain opacity-30"
          />
        )}
        <div
          className={`absolute right-6 top-6 flex h-20 w-20 -rotate-12 items-center justify-center rounded-full border-4 font-display text-4xl font-bold ${
            victory ? 'border-[#0ea5e9] text-[#0ea5e9]' : 'border-[#dc2626] text-[#dc2626]'
          }`}
        >
          {victory ? 'A+' : 'F'}
        </div>

        <div className="text-xs font-semibold uppercase tracking-wider text-[#4a4d52]">
          Табель успеваемости · {modeLabel}
        </div>
        <h2
          className={`font-hand mt-1 text-5xl font-bold ${
            victory ? 'text-[#0284c7]' : 'text-[#dc2626]'
          }`}
        >
          {victory ? 'Сбежали!' : 'Пойманы!'}
        </h2>
        <div className="font-display mt-1 text-xl font-bold tracking-wide">
          {victory ? 'ОЦЕНКА: A+' : `ПОЙМАЛА: ${snapshot.jumpscareKillerName} · ОЦЕНКА: F`}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 border-t-2 border-dashed border-[#141414]/35 pt-4 text-sm">
          <div>
            <div className="text-[11px] text-[#4a4d52]">Время</div>
            <div className="font-mono-num text-lg font-bold">{formatTime(snapshot.elapsedSeconds)}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#4a4d52]">Собрано листов F</div>
            <div className="font-mono-num text-lg font-bold">
              {snapshot.examsCollected} / {snapshot.examsTotal}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#4a4d52]">Обнаружений</div>
            <div className="font-mono-num text-lg font-bold">{snapshot.timesSpotted}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#4a4d52]">
              {isCoop ? 'Спасений команды' : 'Батареек взято'}
            </div>
            <div className="font-mono-num text-lg font-bold">
              {isCoop ? snapshot.rescuesCount : snapshot.batteriesCollected}
            </div>
          </div>
        </div>

        {/* Local Escape Record & 4 Medals */}
        <div className="mt-4 border-t-2 border-dashed border-[#141414]/35 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 font-bold uppercase tracking-wide text-[#141414]">
              <Award className="h-3.5 w-3.5 text-[#0284c7]" />
              <span>Личный рекорд:</span>
              <span className="font-mono-num text-sm">
                {runSummary.records.bestTimeSeconds !== null
                  ? formatTime(runSummary.records.bestTimeSeconds)
                  : '—:—'}
              </span>
            </div>
            {runSummary.isNewBest && (
              <span className="border-2 border-[#141414] bg-[#facc15] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#141414]">
                Новый рекорд
              </span>
            )}
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {runSummary.runMedals.map((medal) => {
              const owned = medal.unlocked || runSummary.records.unlockedMedals.includes(medal.id);
              return (
                <div
                  key={medal.id}
                  className={`flex items-start gap-2 border-2 px-2.5 py-1.5 text-[11px] ${
                    medal.unlocked
                      ? 'border-[#141414] bg-[#facc15]/35 text-[#141414]'
                      : owned
                        ? 'border-[#141414]/55 bg-[#e7e5de] text-[#141414]'
                        : 'border-[#141414]/20 bg-transparent text-[#6b7280]'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border ${
                      owned
                        ? 'border-[#141414] bg-[#141414] text-[#facc15]'
                        : 'border-[#141414]/30 text-transparent'
                    }`}
                  >
                    <Check className="h-3 w-3" />
                  </span>
                  <div className="min-w-0 leading-tight">
                    <div className="font-bold">{medal.title}</div>
                    <div className="text-[10px] opacity-80">{medal.hint}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {snapshot.mode === 'online' ? (
            <>
              {isOnlineHost ? (
                <>
                  {onRestartOnline && (
                    <button
                      type="button"
                      onClick={onRestartOnline}
                      className={`ink-box cursor-pointer px-5 py-2.5 text-sm font-bold text-white ${
                        victory ? 'bg-[#0ea5e9] hover:bg-[#0284c7]' : 'bg-[#dc2626] hover:bg-[#b91c1c]'
                      }`}
                    >
                      Играть снова
                    </button>
                  )}
                  {onReturnOnlineLobby && (
                    <button
                      type="button"
                      onClick={onReturnOnlineLobby}
                      className="ink-box cursor-pointer bg-[#facc15] px-4 py-2.5 text-sm font-bold text-[#141414] hover:bg-[#eab308]"
                    >
                      В лобби комнаты
                    </button>
                  )}
                </>
              ) : (
                <span className="text-xs font-bold text-[#4a4d52]">
                  Ожидаем решения хоста…
                </span>
              )}
              <button
                type="button"
                onClick={onMenu}
                className="ink-box cursor-pointer bg-[#f4f1ea] px-4 py-2.5 text-sm font-bold text-[#dc2626] hover:bg-[#fee2e2]"
              >
                Выйти из комнаты
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onRestart}
                className={`ink-box cursor-pointer px-6 py-2.5 text-sm font-bold text-white ${
                  victory ? 'bg-[#0ea5e9] hover:bg-[#0284c7]' : 'bg-[#dc2626] hover:bg-[#b91c1c]'
                }`}
              >
                Играть снова
              </button>
              <button
                type="button"
                onClick={onMenu}
                className="ink-box cursor-pointer bg-[#f4f1ea] px-5 py-2.5 text-sm font-bold text-[#141414] hover:bg-[#e5e0d4]"
              >
                В главное меню
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

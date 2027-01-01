import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Pause, Zap } from 'lucide-react';
import { EndReportModal, JumpscareOverlay, PauseModal } from './components/GameOverlays';
import { PlayerHud } from './components/PlayerHud';
import { SettingsModal } from './components/SettingsModal';
import { OnlineUiSnapshot, StartScreen } from './components/StartScreen';
import { FpeGameEngine } from './game/engine';
import { readInviteRoomCodeFromUrl } from './game/multiplayerClient';
import { DEFAULT_SETTINGS, GameSettings, loadSettings } from './game/settings';
import {
  CameraViewMode,
  CharacterId,
  GameHudSnapshot,
  GameMode,
  SplitOrientation,
} from './game/types';

const INITIAL_ONLINE_SNAPSHOT: OnlineUiSnapshot = {
  connected: false,
  lobby: null,
  rooms: [],
  error: null,
  playerName: 'Ученик',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FpeGameEngine | null>(null);
  const [hud, setHud] = useState<GameHudSnapshot | null>(null);
  const [onlineState, setOnlineState] = useState<OnlineUiSnapshot>(INITIAL_ONLINE_SNAPSHOT);
  const [initialInviteCode, setInitialInviteCode] = useState<string | null>(null);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    const engine = new FpeGameEngine(container, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    setSettings(engine.getSettings());
    setOnlineState(engine.getOnlineSnapshot());

    const unsubscribeOnline = engine.subscribeOnline(() => {
      setOnlineState(engine.getOnlineSnapshot());
    });

    const inviteCode = readInviteRoomCodeFromUrl();
    if (inviteCode) {
      setInitialInviteCode(inviteCode);
      engine.setMode('online');
    } else if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        engine.startGame();
      }
    }

    const handleFirstGesture = () => {
      engine.unlockAudio();
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });

    return () => {
      unsubscribeOnline();
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      engineRef.current?.applySettings(patch);
      return next;
    });
  }, []);

  const handleResetSettings = useCallback(() => {
    const next = { ...DEFAULT_SETTINGS };
    setSettings(next);
    engineRef.current?.applySettings(next);
  }, []);

  const handleModeChange = (mode: GameMode) => {
    engineRef.current?.setMode(mode);
  };

  const handleSplitOrientationChange = (ori: SplitOrientation) => {
    handleUpdateSettings({ splitOrientation: ori });
  };

  const handleCharacterChange = (slot: 0 | 1, characterId: CharacterId) => {
    engineRef.current?.setCharacter(slot, characterId);
  };

  const handleCameraViewChange = (view: CameraViewMode) => {
    handleUpdateSettings({ cameraView: view });
  };

  const handleStart = () => {
    setSettingsOpen(false);
    engineRef.current?.startGame();
  };

  const isSplit = hud?.mode === '2p' && hud.phase === 'playing';
  const isHorizSplit = isSplit && hud?.splitOrientation === 'horizontal';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#111111]">
      {/* Isolated WebGL canvas mount */}
      <div
        ref={mountRef}
        onClick={() => engineRef.current?.requestLock()}
        className="absolute inset-0 h-full w-full"
      />

      {/* Gameplay Split-Screen or Full-Screen HUD */}
      {hud && hud.phase === 'playing' && (
        <div
          className={`pointer-events-none absolute inset-0 z-10 flex ${
            isHorizSplit ? 'flex-col' : 'flex-row'
          }`}
        >
          {isSplit ? (
            <>
              <div className={isHorizSplit ? 'relative h-1/2 w-full' : 'relative h-full w-1/2'}>
                <PlayerHud
                  player={hud.players[0]}
                  partner={hud.players[1] ?? null}
                  mode={hud.mode}
                  mapId={hud.mapId}
                  splitOrientation={hud.splitOrientation}
                  elapsedSeconds={hud.elapsedSeconds}
                  examsCollected={hud.examsCollected}
                  examsTotal={hud.examsTotal}
                  gateUnlocked={hud.gateUnlocked}
                  gateSwitches={hud.gateSwitches}
                  cctvPings={hud.cctvPings}
                  exams={hud.exams}
                  detentionRooms={hud.detentionRooms}
                  keysOnMap={hud.keysOnMap}
                  enemies={hud.enemies}
                  enemyState={hud.enemyState}
                  pointerLocked={hud.pointerLocked}
                  effectsQuality={settings.effectsQuality}
                  showFps={settings.showFps}
                  fps={hud.fps ?? 60}
                  showHints={settings.showHints}
                  pausedByQuiz={hud.pausedByQuiz}
                  onRequestLock={() => engineRef.current?.requestLock()}
                  onSubmitQuiz={(submission) => engineRef.current?.submitExamQuiz(0, submission)}
                  onQuizTickSfx={() => engineRef.current?.playQuizTickSfx()}
                  onSelectEmote={(idx) => engineRef.current?.selectEmoteSlot(0, idx)}
                  onCloseEmoteWheel={() => engineRef.current?.closeEmoteWheel(0)}
                />
              </div>
              {/* Crisp black ink split-screen divider */}
              <div
                className={
                  isHorizSplit
                    ? 'z-30 h-[4px] w-full shrink-0 bg-[#0a0a0a] shadow-[0_0_0_1px_#f4f1ea]'
                    : 'z-30 h-full w-[4px] shrink-0 bg-[#0a0a0a] shadow-[0_0_0_1px_#f4f1ea]'
                }
              />
              <div className={isHorizSplit ? 'relative h-1/2 w-full' : 'relative h-full w-1/2'}>
                {hud.players[1] && (
                  <PlayerHud
                    player={hud.players[1]}
                    partner={hud.players[0]}
                    mode={hud.mode}
                    mapId={hud.mapId}
                    splitOrientation={hud.splitOrientation}
                    elapsedSeconds={hud.elapsedSeconds}
                    examsCollected={hud.examsCollected}
                    examsTotal={hud.examsTotal}
                    gateUnlocked={hud.gateUnlocked}
                    gateSwitches={hud.gateSwitches}
                    cctvPings={hud.cctvPings}
                    exams={hud.exams}
                    detentionRooms={hud.detentionRooms}
                    keysOnMap={hud.keysOnMap}
                    enemies={hud.enemies}
                    enemyState={hud.enemyState}
                    pointerLocked={hud.pointerLocked}
                    effectsQuality={settings.effectsQuality}
                    showFps={false}
                    fps={hud.fps ?? 60}
                    showHints={settings.showHints}
                    pausedByQuiz={hud.pausedByQuiz}
                    onRequestLock={() => engineRef.current?.requestLock()}
                    onSubmitQuiz={(submission) => engineRef.current?.submitExamQuiz(1, submission)}
                    onQuizTickSfx={() => engineRef.current?.playQuizTickSfx()}
                    onSelectEmote={(idx) => engineRef.current?.selectEmoteSlot(1, idx)}
                    onCloseEmoteWheel={() => engineRef.current?.closeEmoteWheel(1)}
                  />
                )}
              </div>
            </>
          ) : (
            <div className="relative h-full w-full">
              {hud.players[0] && (
                <PlayerHud
                  player={hud.players[0]}
                  partner={null}
                  teammates={hud.teammates}
                  onlineRoomCode={hud.onlineRoomCode}
                  mode={hud.mode}
                  mapId={hud.mapId}
                  splitOrientation={hud.splitOrientation}
                  elapsedSeconds={hud.elapsedSeconds}
                  examsCollected={hud.examsCollected}
                  examsTotal={hud.examsTotal}
                  gateUnlocked={hud.gateUnlocked}
                  gateSwitches={hud.gateSwitches}
                  cctvPings={hud.cctvPings}
                  exams={hud.exams}
                  detentionRooms={hud.detentionRooms}
                  keysOnMap={hud.keysOnMap}
                  enemies={hud.enemies}
                  enemyState={hud.enemyState}
                  pointerLocked={hud.pointerLocked}
                  effectsQuality={settings.effectsQuality}
                  showFps={settings.showFps}
                  fps={hud.fps ?? 60}
                  showHints={settings.showHints}
                  pausedByQuiz={hud.pausedByQuiz}
                  onRequestLock={() => engineRef.current?.requestLock()}
                  onSubmitQuiz={(submission) =>
                    engineRef.current?.submitExamQuiz(hud.players[0].slot, submission)
                  }
                  onQuizTickSfx={() => engineRef.current?.playQuizTickSfx()}
                  onSelectEmote={(idx) =>
                    engineRef.current?.selectEmoteSlot(hud.players[0].slot, idx)
                  }
                  onCloseEmoteWheel={() =>
                    engineRef.current?.closeEmoteWheel(hud.players[0].slot)
                  }
                />
              )}
            </div>
          )}

          {/* Subtle top-center pause button */}
          <button
            type="button"
            onClick={() => engineRef.current?.pauseGame()}
            aria-label="Пауза"
            className="pointer-events-auto ink-box absolute left-1/2 top-2.5 z-40 flex -translate-x-1/2 cursor-pointer items-center gap-1 bg-[#f4f1ea] px-2.5 py-1 text-xs font-bold text-[#141414] hover:bg-[#facc15]"
          >
            <Pause className="h-3.5 w-3.5" />
            <span>Пауза</span>
          </button>

          {/* Active School Alarm Event strip (single shared banner across 1P/2P/Online) */}
          {hud.schoolEvent && hud.schoolEvent.kind !== 'none' && (
            <div
              className={`ink-box absolute left-1/2 top-11 z-40 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap px-3.5 py-1 text-xs font-bold tracking-wide ${
                hud.schoolEvent.kind === 'bell'
                  ? 'bg-[#dc2626] text-[#f4f1ea]'
                  : 'bg-[#facc15] text-[#141414]'
              }`}
              role="status"
              aria-live="polite"
            >
              {hud.schoolEvent.kind === 'bell' ? (
                <>
                  <Bell className="h-3.5 w-3.5 shrink-0" />
                  <span>ЗВОНОК · Тихий час</span>
                </>
              ) : (
                <>
                  <Zap className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    СБОЙ ЩИТКА{hud.schoolEvent.wingLabel ? ` · ${hud.schoolEvent.wingLabel}` : ''}
                  </span>
                  <span className="border border-[#141414] bg-[#f4f1ea] px-1 text-[10px] font-bold text-[#141414]">
                    E
                  </span>
                </>
              )}
              <span className="font-mono-num ml-0.5 text-xs font-bold">
                {Math.max(0, Math.ceil(hud.schoolEvent.timeLeft))}с
              </span>
            </div>
          )}

          {/* Objective toast banner */}
          {hud.toastMessage && (
            <div
              className={`ink-box absolute left-1/2 z-40 -translate-x-1/2 whitespace-nowrap bg-[#141414] px-4 py-1 text-xs font-bold text-[#facc15] ${
                hud.schoolEvent && hud.schoolEvent.kind !== 'none' ? 'top-20' : 'top-12'
              }`}
            >
              {hud.toastMessage}
            </div>
          )}
        </div>
      )}

      {hud && hud.phase === 'menu' && (
        <StartScreen
          mode={hud.mode}
          mapId={hud.mapId}
          splitOrientation={settings.splitOrientation}
          selectedCharacters={hud.selectedCharacters}
          cameraView={settings.cameraView}
          onModeChange={handleModeChange}
          onMapChange={(mapId) => engineRef.current?.setMap(mapId)}
          onSplitOrientationChange={handleSplitOrientationChange}
          onCharacterChange={handleCharacterChange}
          onCameraViewChange={handleCameraViewChange}
          devices={hud.devices}
          onSwapSlots={() => engineRef.current?.swapGamepadSlots()}
          onStart={handleStart}
          onOpenSettings={() => setSettingsOpen(true)}
          muted={settings.muted}
          onToggleMute={() => handleUpdateSettings({ muted: !settings.muted })}
          showFps={settings.showFps}
          fps={hud.fps ?? 60}
          mapLoaded={hud.mapLoaded}
          forestLoaded={hud.forestLoaded}
          onlineState={onlineState}
          mySlot={hud.mySlot}
          initialInviteCode={initialInviteCode}
          onOnlinePlayerNameChange={(name) => handleUpdateSettings({ playerName: name })}
          onRefreshOnlineRooms={() => {
            void engineRef.current?.refreshOnlineRooms();
          }}
          onCreateOnlineRoom={(isPub) => {
            void engineRef.current?.createOnlineRoom(isPub);
          }}
          onJoinOnlineRoom={(code) => {
            void engineRef.current?.joinOnlineRoom(code);
          }}
          onLeaveOnlineRoom={() => engineRef.current?.leaveOnlineRoom()}
          onSetOnlineReady={(ready) => engineRef.current?.setOnlineReady(ready)}
          onStartOnlineGame={() => engineRef.current?.startOnlineGame()}
        />
      )}

      {hud && hud.phase === 'paused' && (
        <PauseModal
          mode={hud.mode}
          splitOrientation={settings.splitOrientation}
          cameraView={settings.cameraView}
          isOnlineHost={hud.isOnlineHost}
          onSplitOrientationChange={handleSplitOrientationChange}
          onCameraViewChange={handleCameraViewChange}
          onResume={() => {
            setSettingsOpen(false);
            engineRef.current?.resumeGame();
          }}
          onRestart={() => {
            setSettingsOpen(false);
            engineRef.current?.startGame();
          }}
          onRestartOnline={() => {
            setSettingsOpen(false);
            engineRef.current?.restartOnlineGame();
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onMenu={() => {
            setSettingsOpen(false);
            engineRef.current?.returnToMenu();
          }}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleUpdateSettings}
          onReset={handleResetSettings}
          onClose={() => setSettingsOpen(false)}
          onTestAudioOutput={(slot) => engineRef.current?.testAudioOutput(slot)}
        />
      )}

      {hud && hud.phase === 'jumpscare' && (
        <JumpscareOverlay
          progress={hud.jumpscareProgress}
          killerId={hud.jumpscareKillerId}
          killerName={hud.jumpscareKillerName}
        />
      )}

      {hud && hud.phase === 'victory' && (
        <EndReportModal
          snapshot={hud}
          victory
          isOnlineHost={hud.isOnlineHost}
          onRestart={() => engineRef.current?.startGame()}
          onRestartOnline={() => engineRef.current?.restartOnlineGame()}
          onReturnOnlineLobby={() => engineRef.current?.returnOnlineToLobby()}
          onMenu={() => engineRef.current?.returnToMenu()}
        />
      )}
      {hud && hud.phase === 'gameover' && (
        <EndReportModal
          snapshot={hud}
          victory={false}
          isOnlineHost={hud.isOnlineHost}
          onRestart={() => engineRef.current?.startGame()}
          onRestartOnline={() => engineRef.current?.restartOnlineGame()}
          onReturnOnlineLobby={() => engineRef.current?.returnOnlineToLobby()}
          onMenu={() => engineRef.current?.returnToMenu()}
        />
      )}
    </div>
  );
}

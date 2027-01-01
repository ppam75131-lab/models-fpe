import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Crown,
  Eye,
  Gamepad2,
  HelpCircle,
  Keyboard,
  LogOut,
  Plus,
  RefreshCw,
  Settings,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CHARACTER_ROSTER } from '../game/characters';
import { buildInviteUrl } from '../game/multiplayerClient';
import {
  CameraViewMode,
  CharacterId,
  GameMode,
  MapId,
  OnlineLobbyState,
  PlayerDeviceStatus,
  PlayerSlot,
  RoomSummary,
  SplitOrientation,
} from '../game/types';

export interface OnlineUiSnapshot {
  connected: boolean;
  lobby: OnlineLobbyState | null;
  rooms: RoomSummary[];
  error: string | null;
  playerName: string;
}

interface StartScreenProps {
  mode: GameMode;
  mapId: MapId;
  splitOrientation: SplitOrientation;
  selectedCharacters: [CharacterId, CharacterId];
  cameraView: CameraViewMode;
  onModeChange: (mode: GameMode) => void;
  onMapChange: (mapId: MapId) => void;
  onSplitOrientationChange: (ori: SplitOrientation) => void;
  onCharacterChange: (slot: 0 | 1, characterId: CharacterId) => void;
  onCameraViewChange: (view: CameraViewMode) => void;
  devices: [PlayerDeviceStatus, PlayerDeviceStatus];
  onSwapSlots: () => void;
  onStart: () => void;
  onOpenSettings: () => void;
  muted: boolean;
  onToggleMute: () => void;
  showFps?: boolean;
  fps?: number;
  mapLoaded?: boolean;
  forestLoaded?: boolean;
  onlineState: OnlineUiSnapshot;
  mySlot: PlayerSlot;
  initialInviteCode?: string | null;
  onOnlinePlayerNameChange: (name: string) => void;
  onRefreshOnlineRooms: () => void;
  onCreateOnlineRoom: (isPublic: boolean) => void;
  onJoinOnlineRoom: (code: string) => void;
  onLeaveOnlineRoom: () => void;
  onSetOnlineReady: (ready: boolean) => void;
  onStartOnlineGame: () => void;
}

export function StartScreen({
  mode,
  mapId,
  splitOrientation,
  selectedCharacters,
  cameraView,
  onModeChange,
  onMapChange,
  onSplitOrientationChange,
  onCharacterChange,
  onCameraViewChange,
  devices,
  onSwapSlots,
  onStart,
  onOpenSettings,
  muted,
  onToggleMute,
  showFps = false,
  fps = 60,
  mapLoaded = true,
  forestLoaded = false,
  onlineState,
  mySlot,
  initialInviteCode = null,
  onOnlinePlayerNameChange,
  onRefreshOnlineRooms,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onLeaveOnlineRoom,
  onSetOnlineReady,
  onStartOnlineGame,
}: StartScreenProps) {
  const [roomCodeInput, setRoomCodeInput] = useState(initialInviteCode ?? '');
  const [isPublicRoom, setIsPublicRoom] = useState(true);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [showControls, setShowControls] = useState(false);

  useEffect(() => {
    if (initialInviteCode) {
      setRoomCodeInput(initialInviteCode);
    }
  }, [initialInviteCode]);

  useEffect(() => {
    if (!showControls) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowControls(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showControls]);

  const lobby = onlineState.lobby;
  const isHost = Boolean(lobby && lobby.hostSlot === mySlot);
  const myLobbyPlayer = lobby?.players.find((pl) => pl.slot === mySlot) ?? null;
  const localOnlineChar: CharacterId = myLobbyPlayer?.characterId ?? selectedCharacters[0];
  const everyoneReady = Boolean(
    lobby && lobby.players.every((pl) => pl.slot === lobby.hostSlot || pl.ready),
  );

  const handleCopyInvite = async () => {
    if (!lobby) return;
    const url = buildInviteUrl(lobby.code);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      setCopiedInvite(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-gradient-to-r from-[#0b0d12]/94 via-[#0b0d12]/66 to-[#0b0d12]/16 lg:flex-row lg:overflow-hidden">
      {/* LEFT ATMOSPHERIC MENU RAIL */}
      <aside className="flex w-full shrink-0 flex-col justify-between px-6 py-7 text-[#f4f1ea] sm:px-9 sm:py-9 lg:h-full lg:w-[430px] lg:overflow-y-auto">
        <div className="flex flex-col gap-5">
          {/* Title & Red F Stamp */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#cbd5e1]">
                Ночная смена · Стелс-хоррор
              </div>
              <h1 className="font-hand mt-1 text-5xl font-bold leading-[0.94] text-[#f4f1ea] drop-shadow-[3px_3px_0_#090909] sm:text-6xl">
                FPE: Night Detention
              </h1>
            </div>
            <div
              aria-hidden="true"
              className="mt-1 flex h-13 w-13 shrink-0 rotate-6 items-center justify-center rounded-full border-[3px] border-[#dc2626] bg-[#141414]/70 font-display text-3xl font-bold text-[#dc2626] shadow-[2px_2px_0_#090909]"
            >
              F
            </div>
          </div>

          {/* Primary Play Action (1P / 2P) */}
          {mode !== 'online' && (
            <button
              type="button"
              onClick={onStart}
              className="ink-box-light w-full cursor-pointer bg-[#dc2626] px-7 py-3.5 text-center font-display text-xl font-bold uppercase tracking-[0.14em] text-white transition-transform hover:bg-[#b91c1c] active:translate-y-0.5"
            >
              {mapId === 'danger_forest'
                ? mode === '2p'
                  ? 'Тест леса (2 игрока)'
                  : 'Тест леса'
                : mode === '2p'
                  ? 'Начать (2 игрока)'
                  : 'Начать игру'}
            </button>
          )}

          {/* Map Selector */}
          <div>
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#94a3b8]">
              Карта
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onMapChange('school')}
                className={`ink-box cursor-pointer whitespace-nowrap px-2.5 py-2 text-xs font-bold transition-colors ${
                  mapId === 'school'
                    ? 'bg-[#f4f1ea] text-[#141414]'
                    : 'bg-[#161920]/90 text-[#e2e8f0] hover:bg-[#232833]'
                }`}
              >
                Школа
              </button>
              <button
                type="button"
                onClick={() => onMapChange('danger_forest')}
                className={`ink-box cursor-pointer whitespace-nowrap px-2.5 py-2 text-xs font-bold transition-colors ${
                  mapId === 'danger_forest'
                    ? 'bg-[#0ea5e9] text-white'
                    : 'bg-[#161920]/90 text-[#e2e8f0] hover:bg-[#232833]'
                }`}
              >
                Опасный лес · Тест
              </button>
            </div>
            {mapId === 'danger_forest' && (
              <div className="mt-1.5 text-[11px] leading-snug text-[#94a3b8]">
                Пустая карта для проверки перед добавлением Fen, Agetha и других персонажей.
              </div>
            )}
          </div>

          {/* Mode Selector */}
          <div>
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#94a3b8]">
              Режим игры
            </div>
            <div className={`grid gap-1.5 ${mapId === 'danger_forest' ? 'grid-cols-2' : 'grid-cols-3'}`}>
              <button
                type="button"
                onClick={() => onModeChange('1p')}
                className={`ink-box cursor-pointer whitespace-nowrap px-2.5 py-2 text-xs font-bold transition-colors ${
                  mode === '1p'
                    ? 'bg-[#f4f1ea] text-[#141414]'
                    : 'bg-[#161920]/90 text-[#e2e8f0] hover:bg-[#232833]'
                }`}
              >
                1 Игрок
              </button>
              <button
                type="button"
                onClick={() => onModeChange('2p')}
                className={`ink-box cursor-pointer whitespace-nowrap px-2.5 py-2 text-xs font-bold transition-colors ${
                  mode === '2p'
                    ? 'bg-[#0ea5e9] text-white'
                    : 'bg-[#161920]/90 text-[#e2e8f0] hover:bg-[#232833]'
                }`}
              >
                2 Игрока
              </button>
              {mapId === 'school' && (
                <button
                  type="button"
                  onClick={() => onModeChange('online')}
                  className={`ink-box flex cursor-pointer items-center justify-center gap-1 whitespace-nowrap px-2.5 py-2 text-xs font-bold transition-colors ${
                    mode === 'online'
                      ? 'bg-[#16a34a] text-white'
                      : 'bg-[#161920]/90 text-[#e2e8f0] hover:bg-[#232833]'
                  }`}
                >
                  <Users className="h-3.5 w-3.5 shrink-0" />
                  <span>Онлайн</span>
                </button>
              )}
            </div>
          </div>

          {/* Local Character Picker (1P / 2P) */}
          {mode !== 'online' && (
            <div className="space-y-3">
              {(mode === '2p' ? [0, 1] : [0]).map((idx) => {
                const slot = idx as 0 | 1;
                const dev = devices[slot];
                const activeChar = selectedCharacters[slot];
                return (
                  <div key={slot}>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#94a3b8]">
                        {mode === '2p' ? `Игрок ${slot + 1} · Персонаж` : 'Персонаж'}
                      </span>
                      <span className="flex items-center gap-1 text-[11px] font-medium text-[#cbd5e1]">
                        {dev.kind === 'keyboard' ? (
                          <Keyboard className="h-3.5 w-3.5" />
                        ) : (
                          <Gamepad2 className="h-3.5 w-3.5 text-[#38bdf8]" />
                        )}
                        <span className="max-w-[140px] truncate">{dev.label}</span>
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {CHARACTER_ROSTER.map((ch) => {
                        const selected = activeChar === ch.id;
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => onCharacterChange(slot, ch.id)}
                            className={`ink-box flex cursor-pointer flex-col items-start px-3 py-2 text-left transition-colors ${
                              selected
                                ? 'bg-[#f4f1ea] text-[#141414]'
                                : 'bg-[#161920]/88 text-[#e2e8f0] hover:bg-[#232833]'
                            }`}
                          >
                            <span className="text-xs font-bold leading-tight">{ch.name}</span>
                            <span
                              className={`mt-0.5 text-[10px] font-semibold ${
                                selected ? 'text-[#0284c7]' : 'text-[#7dd3fc]'
                              }`}
                            >
                              {ch.perkTitle}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* 2P quick helpers */}
              {mode === '2p' && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={onSwapSlots}
                    className="ink-box flex cursor-pointer items-center gap-1.5 bg-[#facc15] px-3 py-1.5 text-[11px] font-bold text-[#141414] hover:bg-[#eab308]"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                    <span>Поменять P1/P2</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSplitOrientationChange(
                        splitOrientation === 'horizontal' ? 'vertical' : 'horizontal',
                      )
                    }
                    className="ink-box cursor-pointer bg-[#161920]/90 px-3 py-1.5 text-[11px] font-bold text-[#e2e8f0] hover:bg-[#232833]"
                  >
                    Экран: {splitOrientation === 'horizontal' ? 'Горизонт.' : 'Вертикал.'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Online quick helper blurb on left rail */}
          {mode === 'online' && (
            <div className="border-l-2 border-[#16a34a] pl-3 text-xs leading-relaxed text-[#cbd5e1]">
              До 4 игроков в браузере: создайте открытую комнату или поделитесь кодом приглашения
              в панели справа.
            </div>
          )}

          {/* Secondary Actions: Settings & Controls */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={onOpenSettings}
              className="ink-box flex cursor-pointer items-center justify-center gap-2 bg-[#161920]/92 px-3.5 py-2.5 text-sm font-bold text-[#f4f1ea] transition-colors hover:bg-[#facc15] hover:text-[#141414]"
            >
              <Settings className="h-4 w-4" />
              <span>Настройки</span>
            </button>
            <button
              type="button"
              onClick={() => setShowControls(true)}
              className="ink-box flex cursor-pointer items-center justify-center gap-2 bg-[#161920]/92 px-3.5 py-2.5 text-sm font-bold text-[#f4f1ea] transition-colors hover:bg-[#2a313f]"
            >
              <HelpCircle className="h-4 w-4" />
              <span>Управление</span>
            </button>
          </div>
        </div>

        {/* Bottom Quiet Utility Bar */}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Включить звук' : 'Выключить звук'}
              className="flex cursor-pointer items-center gap-1.5 text-[#cbd5e1] transition-colors hover:text-white"
            >
              {muted ? (
                <VolumeX className="h-4 w-4 text-[#f87171]" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#f4f1ea]" />
              )}
              <span className="font-semibold">{muted ? 'Без звука' : 'Звук'}</span>
            </button>

            <span className="text-white/25">·</span>

            <button
              type="button"
              onClick={() => onCameraViewChange(cameraView === '3p' ? '1p' : '3p')}
              className="flex cursor-pointer items-center gap-1.5 text-[#cbd5e1] transition-colors hover:text-white"
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="font-semibold">{cameraView === '3p' ? '3-е лицо' : '1-е лицо'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 text-[11px] font-medium text-[#94a3b8]">
            <span>
              {mapId === 'danger_forest'
                ? forestLoaded
                  ? 'Лес готов'
                  : 'Загрузка леса…'
                : mapLoaded
                  ? 'Школа готова'
                  : 'Загрузка карты…'}
            </span>
            {showFps && (
              <span
                className={`font-mono-num font-bold ${
                  fps >= 55 ? 'text-[#86efac]' : fps >= 35 ? 'text-[#fde047]' : 'text-[#fca5a5]'
                }`}
              >
                {fps} FPS
              </span>
            )}
          </div>
        </div>
      </aside>

      {/* RIGHT STAGE: Live 3D Hallway (1P/2P) OR Online Lobby Notebook Sheet */}
      <main className="flex flex-1 items-center justify-center p-5 lg:p-10">
        {mode === 'online' ? (
          <div className="notebook-sheet w-full max-w-[600px] p-5 pl-[66px] text-[#141414] sm:p-6 sm:pl-[76px]">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-dashed border-[#141414]/25 pb-2">
              <h2 className="font-hand text-4xl font-bold leading-none">Онлайн-комната (до 4)</h2>
              <span className="font-mono-num text-[11px] font-bold text-[#4a4d52]">
                {onlineState.connected ? 'Подключено' : 'Подключение…'}
              </span>
            </div>

            {onlineState.error && (
              <div className="ink-box mb-3 bg-[#dc2626] px-3 py-1.5 text-xs font-bold text-white">
                {onlineState.error}
              </div>
            )}

            {!lobby ? (
              <div className="space-y-3">
                {/* Profile Name + Character Choice */}
                <div className="ink-box grid grid-cols-1 gap-3 bg-white p-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-[#4a4d52]">
                      Имя ученика
                    </label>
                    <input
                      type="text"
                      maxLength={18}
                      value={onlineState.playerName}
                      onChange={(e) => onOnlinePlayerNameChange(e.target.value)}
                      placeholder="Ученик"
                      className="ink-box mt-1 w-full bg-[#f4f1ea] px-2.5 py-1.5 text-sm font-bold text-[#141414] outline-none focus:bg-white"
                    />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold uppercase text-[#4a4d52]">
                      Ваш персонаж
                    </div>
                    <div className="mt-1 grid grid-cols-3 gap-1.5">
                      {CHARACTER_ROSTER.map((ch) => {
                        const selected = selectedCharacters[0] === ch.id;
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => onCharacterChange(0, ch.id)}
                            className={`ink-box cursor-pointer px-2 py-1 text-left transition-colors ${
                              selected
                                ? 'bg-[#141414] text-[#f4f1ea]'
                                : 'bg-[#f4f1ea] text-[#141414] hover:bg-[#e5e0d4]'
                            }`}
                          >
                            <div className="text-xs font-bold leading-tight">{ch.name}</div>
                            <div
                              className={`text-[10px] font-semibold ${
                                selected ? 'text-[#38bdf8]' : 'text-[#0284c7]'
                              }`}
                            >
                              {ch.perkTitle}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Create Room + Join by Code */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="ink-box flex flex-col justify-between gap-2 bg-white p-3">
                    <div>
                      <div className="font-display text-sm font-bold uppercase text-[#141414]">
                        Создать комнату
                      </div>
                      <label className="mt-1.5 flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#33363b]">
                        <input
                          type="checkbox"
                          checked={isPublicRoom}
                          onChange={(e) => setIsPublicRoom(e.target.checked)}
                          className="h-3.5 w-3.5 accent-[#141414]"
                        />
                        <span>Показывать в открытом списке</span>
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCreateOnlineRoom(isPublicRoom)}
                      className="ink-box flex cursor-pointer items-center justify-center gap-1.5 bg-[#16a34a] px-4 py-2 text-sm font-bold text-white hover:bg-[#15803d]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Создать комнату</span>
                    </button>
                  </div>

                  <div className="ink-box flex flex-col justify-between gap-2 bg-white p-3">
                    <div>
                      <div className="font-display text-sm font-bold uppercase text-[#141414]">
                        Войти по коду
                      </div>
                      <div className="mt-1.5 flex gap-2">
                        <input
                          type="text"
                          maxLength={8}
                          value={roomCodeInput}
                          onChange={(e) =>
                            setRoomCodeInput(
                              e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                            )
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && roomCodeInput.trim().length >= 4) {
                              onJoinOnlineRoom(roomCodeInput.trim());
                            }
                          }}
                          placeholder="AB12CD"
                          className="ink-box font-mono-num min-w-0 flex-1 bg-[#f4f1ea] px-2.5 py-1.5 text-sm font-bold uppercase tracking-wider text-[#141414] outline-none focus:bg-white"
                        />
                        <button
                          type="button"
                          disabled={roomCodeInput.trim().length < 4}
                          onClick={() => onJoinOnlineRoom(roomCodeInput.trim())}
                          className="ink-box cursor-pointer bg-[#0ea5e9] px-4 py-1.5 text-sm font-bold text-white hover:bg-[#0284c7] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Войти
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Public Rooms List */}
                <div className="ink-box bg-white p-3">
                  <div className="flex items-center justify-between gap-2 border-b border-dashed border-[#141414]/25 pb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-bold uppercase">
                        Открытые комнаты
                      </span>
                      <span className="font-mono-num bg-[#f4f1ea] px-1.5 py-0.5 text-[10px] font-bold">
                        {onlineState.rooms.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onRefreshOnlineRooms}
                      className="ink-box flex cursor-pointer items-center gap-1 bg-[#f4f1ea] px-2.5 py-1 text-[11px] font-bold hover:bg-[#e5e0d4]"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Обновить</span>
                    </button>
                  </div>

                  {onlineState.rooms.length === 0 ? (
                    <div className="py-3 text-center text-xs font-medium text-[#4a4d52]">
                      Открытых комнат пока нет — создайте свою или введите код приглашения.
                    </div>
                  ) : (
                    <div className="mt-2 grid max-h-[140px] grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                      {onlineState.rooms.map((rm) => {
                        const joinable = rm.phase === 'lobby' && rm.playerCount < rm.maxPlayers;
                        return (
                          <div
                            key={rm.code}
                            className="ink-box flex items-center justify-between gap-2 bg-[#f4f1ea] px-2.5 py-1.5"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono-num text-xs font-bold text-[#141414]">
                                  {rm.code}
                                </span>
                                <span className="truncate text-xs font-semibold text-[#33363b]">
                                  {rm.hostName}
                                </span>
                              </div>
                              <div className="font-mono-num text-[10px] text-[#4a4d52]">
                                {rm.playerCount}/{rm.maxPlayers} игр. ·{' '}
                                {rm.phase === 'playing' ? 'в игре' : 'в лобби'}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={!joinable}
                              onClick={() => onJoinOnlineRoom(rm.code)}
                              className="ink-box shrink-0 cursor-pointer bg-[#0ea5e9] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0284c7] disabled:cursor-not-allowed disabled:bg-[#9ca3af]"
                            >
                              {joinable ? 'Войти' : 'Занято'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Inside Room Lobby */
              <div className="ink-box space-y-3 bg-white p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-dashed border-[#141414]/25 pb-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-bold uppercase text-[#4a4d52]">
                      Код:
                    </span>
                    <span className="ink-box font-mono-num bg-[#facc15] px-2.5 py-0.5 text-base font-bold tracking-widest text-[#141414]">
                      {lobby.code}
                    </span>
                    <span className="bg-[#f4f1ea] px-2 py-0.5 text-[10px] font-bold text-[#4a4d52]">
                      {lobby.isPublic ? 'Открытая' : 'По ссылке'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyInvite}
                      className="ink-box flex cursor-pointer items-center gap-1 bg-[#f4f1ea] px-2.5 py-1 text-xs font-bold hover:bg-[#e5e0d4]"
                    >
                      {copiedInvite ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#16a34a]" />
                          <span>Скопировано!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Ссылка</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={onLeaveOnlineRoom}
                      className="ink-box flex cursor-pointer items-center gap-1 bg-[#f4f1ea] px-2.5 py-1 text-xs font-bold text-[#dc2626] hover:bg-[#fee2e2]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Выйти</span>
                    </button>
                  </div>
                </div>

                {/* 4-Slot Roster */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {([0, 1, 2, 3] as PlayerSlot[]).map((slotIdx) => {
                    const member = lobby.players.find((pl) => pl.slot === slotIdx) ?? null;
                    const isMe = member?.slot === mySlot;
                    const memberIsHost = member?.slot === lobby.hostSlot;
                    const charMeta = member
                      ? CHARACTER_ROSTER.find((c) => c.id === member.characterId)
                      : null;

                    return (
                      <div
                        key={slotIdx}
                        className={`ink-box flex items-center justify-between gap-2 px-3 py-2 ${
                          member
                            ? isMe
                              ? 'bg-[#e0f2fe]'
                              : 'bg-[#f4f1ea]'
                            : 'bg-[#f4f1ea]/50 opacity-60'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono-num text-[11px] font-bold text-[#4a4d52]">
                              P{slotIdx + 1}
                            </span>
                            {memberIsHost && (
                              <Crown className="h-3.5 w-3.5 shrink-0 text-[#d97706]" />
                            )}
                            <span className="truncate text-sm font-bold text-[#141414]">
                              {member ? member.name : 'Свободный слот'}
                            </span>
                            {isMe && (
                              <span className="bg-[#141414] px-1 text-[9px] font-bold text-[#f4f1ea]">
                                ВЫ
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-semibold text-[#4a4d52]">
                            {charMeta ? `${charMeta.name} (${charMeta.perkTitle})` : 'Ожидание…'}
                          </div>
                        </div>

                        {member && (
                          <span
                            className={`ink-box shrink-0 px-2 py-0.5 text-[10px] font-bold ${
                              memberIsHost
                                ? 'bg-[#facc15] text-[#141414]'
                                : member.ready
                                  ? 'bg-[#16a34a] text-white'
                                  : 'bg-white text-[#4a4d52]'
                            }`}
                          >
                            {memberIsHost ? 'Хост' : member.ready ? 'Готов' : 'Ждёт'}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Local player's character selector inside room */}
                <div className="grid grid-cols-1 gap-2 border-t border-dashed border-[#141414]/25 pt-2.5 sm:grid-cols-3">
                  {CHARACTER_ROSTER.map((ch) => {
                    const selected = localOnlineChar === ch.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => onCharacterChange(0, ch.id)}
                        className={`ink-box flex cursor-pointer flex-col items-start px-3 py-1.5 text-left transition-colors ${
                          selected
                            ? 'bg-[#141414] text-[#f4f1ea]'
                            : 'bg-[#f4f1ea] text-[#141414] hover:bg-[#e5e0d4]'
                        }`}
                      >
                        <div className="flex w-full items-baseline justify-between gap-1">
                          <span className="text-xs font-bold leading-tight">{ch.name}</span>
                          <span
                            className={`text-[10px] font-bold ${
                              selected ? 'text-[#38bdf8]' : 'text-[#0284c7]'
                            }`}
                          >
                            {ch.perkTitle}
                          </span>
                        </div>
                        <div
                          className={`mt-0.5 text-[10px] leading-snug ${
                            selected ? 'text-[#f4f1ea]/80' : 'text-[#4a4d52]'
                          }`}
                        >
                          {ch.perkSummary}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Ready / Start Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  {!isHost && (
                    <button
                      type="button"
                      onClick={() => onSetOnlineReady(!myLobbyPlayer?.ready)}
                      className={`ink-box cursor-pointer px-5 py-2 text-sm font-bold ${
                        myLobbyPlayer?.ready
                          ? 'bg-[#facc15] text-[#141414] hover:bg-[#eab308]'
                          : 'bg-[#16a34a] text-white hover:bg-[#15803d]'
                      }`}
                    >
                      {myLobbyPlayer?.ready ? 'Снять готовность' : 'Готов к смене!'}
                    </button>
                  )}

                  {isHost ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={onStartOnlineGame}
                        className="ink-box cursor-pointer bg-[#dc2626] px-7 py-2 font-display text-base font-bold tracking-wider text-white hover:bg-[#b91c1c]"
                      >
                        Начать матч ({lobby.players.length}/4)
                      </button>
                      {!everyoneReady && (
                        <span className="text-[11px] font-semibold text-[#b45309]">
                          Не все нажали «Готов»
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs font-bold text-[#4a4d52]">
                      Ожидаем запуска от хоста…
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="hidden lg:block" aria-hidden="true" />
        )}
      </main>

      {/* Expandable Controls Reference Modal */}
      {showControls && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e1015]/84 p-4"
          onClick={() => setShowControls(false)}
        >
          <div
            className="notebook-sheet w-full max-w-[600px] p-6 pl-[70px] text-[#141414]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b-2 border-[#141414] pb-3">
              <h2 className="font-hand text-4xl font-bold leading-none">Управление и цель</h2>
              <button
                type="button"
                onClick={() => setShowControls(false)}
                aria-label="Закрыть справку"
                className="ink-box flex h-9 w-9 cursor-pointer items-center justify-center bg-white hover:bg-[#facc15]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#33363b]">
              Соберите 5 экзаменов <strong className="text-[#dc2626]">F</strong>, отвлекайте{' '}
              <strong>Miss Circle</strong>, <strong>Miss Bloomie</strong> и{' '}
              <strong>Miss Thavel</strong> скомканной бумагой и пачками Oreo, следите за коридорами
              через 6 CCTV-камер и сбегите через Главные Ворота.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-4 border-t-2 border-dashed border-[#141414]/25 pt-3 text-xs leading-relaxed sm:grid-cols-2">
              <div>
                <div className="font-display mb-1 text-xs font-bold uppercase text-[#141414]">
                  Клавиатура и мышь
                </div>
                <div>Шаг / Бег / Присед: <strong>WASD · Shift · C</strong></div>
                <div>Действие / шкафчик: <strong>E / Space</strong></div>
                <div>Фонарик / Бумага / Oreo: <strong>F · G · X</strong></div>
                <div>Вид камеры 1P / 3P: <strong>V</strong></div>
                <div>Планшет / CCTV: <strong>Tab</strong> (R, Q/E, метка F)</div>
              </div>
              <div>
                <div className="font-display mb-1 text-xs font-bold uppercase text-[#0284c7]">
                  Геймпад (Xbox / PS4)
                </div>
                <div>Шаг / Обзор: <strong>LS / RS</strong></div>
                <div>Действие / шкафчик: <strong>A / Cross</strong></div>
                <div>Присед / Бег: <strong>B, RT / LT, L3</strong></div>
                <div>Фонарик / Бумага / Oreo: <strong>X · LB · D-Pad ↓</strong></div>
                <div>Планшет / Вид: <strong>Y (△) · Share</strong></div>
              </div>
            </div>

            {mode === '2p' && (
              <div className="mt-3 border-t border-dashed border-[#141414]/25 pt-2.5 text-[11px] text-[#33363b]">
                <strong>2 игрока (одна клавиатура):</strong> P1 — WASD, Space, F/C, G/X, Tab · P2 —
                Стрелки, Enter, U/K, M/N, P
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowControls(false)}
                className="ink-box cursor-pointer bg-[#141414] px-6 py-2 text-sm font-bold text-[#f4f1ea] hover:bg-[#2a2d32]"
              >
                Понятно
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

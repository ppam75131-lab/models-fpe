import { useCallback, useEffect, useState } from 'react';
import {
  Gamepad2,
  Monitor,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Speaker,
  Volume2,
  X,
} from 'lucide-react';
import { ProceduralAudioEngine } from '../game/audio';
import {
  DEFAULT_SETTINGS,
  EffectsQuality,
  GameSettings,
  GRAPHICS_PRESETS,
  GraphicsPreset,
} from '../game/settings';

type SettingsTab = 'graphics' | 'controls' | 'audio' | 'gameplay';

interface AudioOutputOption {
  deviceId: string;
  label: string;
}

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onReset: () => void;
  onClose: () => void;
  onTestAudioOutput?: (slot: 0 | 1) => void;
}

const PRESET_LABELS: { id: GraphicsPreset; label: string; hint: string }[] = [
  { id: 'low', label: 'Низкая', hint: 'Макс. FPS' },
  { id: 'medium', label: 'Средняя', hint: 'Баланс' },
  { id: 'high', label: 'Высокая', hint: 'Чётко 60 FPS' },
  { id: 'ultra', label: 'Ультра', hint: 'Полное кач.' },
];

const SCALE_OPTIONS = [
  { value: 0.65, label: '65%' },
  { value: 0.85, label: '85%' },
  { value: 1.0, label: '100%' },
  { value: 1.25, label: '125%' },
];

const DRAW_DISTANCE_OPTIONS = [
  { value: 32, label: '32 м' },
  { value: 44, label: '44 м' },
  { value: 58, label: '58 м' },
];

const FPS_OPTIONS: { value: 0 | 30 | 60; label: string }[] = [
  { value: 30, label: '30 FPS' },
  { value: 60, label: '60 FPS' },
  { value: 0, label: 'Без лимита' },
];

const EFFECTS_OPTIONS: { value: EffectsQuality; label: string }[] = [
  { value: 'low', label: 'Низкое' },
  { value: 'medium', label: 'Среднее' },
  { value: 'high', label: 'Высокое' },
];

function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-[#141414]/20 py-2.5 last:border-b-0">
      <div className="min-w-0">
        <div className="text-sm font-bold leading-tight text-[#141414]">{label}</div>
        {description && (
          <div className="mt-0.5 text-[11px] leading-snug text-[#4a4d52]">{description}</div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  );
}

function ToggleButton({
  checked,
  onToggle,
  onLabel = 'Вкл.',
  offLabel = 'Выкл.',
}: {
  checked: boolean;
  onToggle: () => void;
  onLabel?: string;
  offLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={checked}
      className={`ink-box min-w-[78px] cursor-pointer px-3 py-1 text-xs font-bold transition-colors ${
        checked
          ? 'bg-[#0ea5e9] text-white hover:bg-[#0284c7]'
          : 'bg-[#e5e0d4] text-[#4a4d52] hover:bg-[#d8d2c3]'
      }`}
    >
      {checked ? onLabel : offLabel}
    </button>
  );
}

function SliderControl({
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (val: number) => void;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="fpe-slider w-32 sm:w-40"
      />
      <span className="font-mono-num w-12 text-right text-xs font-bold text-[#141414]">
        {display}
      </span>
    </div>
  );
}

export function SettingsModal({
  settings,
  onChange,
  onReset,
  onClose,
  onTestAudioOutput,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>('graphics');
  const [audioOutputs, setAudioOutputs] = useState<AudioOutputOption[]>([]);
  const [loadingOutputs, setLoadingOutputs] = useState(false);
  const supportsOutputRouting = ProceduralAudioEngine.supportsOutputSelection();

  const refreshAudioOutputs = useCallback(async (requestLabels = false) => {
    const mediaDevices = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    if (!mediaDevices?.enumerateDevices) {
      setAudioOutputs([]);
      return;
    }
    setLoadingOutputs(true);
    try {
      let devices = await mediaDevices.enumerateDevices();
      const hasBlankLabels = devices.some((d) => d.kind === 'audiooutput' && !d.label);
      if (requestLabels && hasBlankLabels && mediaDevices.getUserMedia) {
        try {
          const stream = await mediaDevices.getUserMedia({ audio: true });
          for (const track of stream.getTracks()) track.stop();
          devices = await mediaDevices.enumerateDevices();
        } catch {
          // User denied mic permission or no mic exists; keep generic device labels
        }
      }
      const outs = devices
        .filter((d) => d.kind === 'audiooutput' && d.deviceId && d.deviceId !== 'default')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label?.trim() || `Аудиовыход ${idx + 1}`,
        }));
      setAudioOutputs(outs);
    } catch {
      setAudioOutputs([]);
    } finally {
      setLoadingOutputs(false);
    }
  }, []);

  useEffect(() => {
    if (tab !== 'audio') return;
    void refreshAudioOutputs(false);
    const mediaDevices = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    if (!mediaDevices?.addEventListener) return;
    const handleChange = () => void refreshAudioOutputs(false);
    mediaDevices.addEventListener('devicechange', handleChange);
    return () => mediaDevices.removeEventListener('devicechange', handleChange);
  }, [tab, refreshAudioOutputs]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const applyPreset = (preset: GraphicsPreset) => {
    const p = GRAPHICS_PRESETS[preset];
    onChange({
      graphicsPreset: preset,
      renderScale: p.renderScale,
      drawDistance: p.drawDistance,
      effectsQuality: p.effectsQuality,
      fpsLimit: p.fpsLimit,
    });
  };

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'graphics', label: 'Графика', icon: <Monitor className="h-3.5 w-3.5" /> },
    { id: 'controls', label: 'Управление', icon: <Gamepad2 className="h-3.5 w-3.5" /> },
    { id: 'audio', label: 'Звук', icon: <Volume2 className="h-3.5 w-3.5" /> },
    { id: 'gameplay', label: 'Игра', icon: <SlidersHorizontal className="h-3.5 w-3.5" /> },
  ];

  const isDefault = JSON.stringify(settings) === JSON.stringify(DEFAULT_SETTINGS);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0e1015]/84 p-4"
      onClick={onClose}
    >
      <div
        className="notebook-sheet relative flex max-h-[90vh] w-full max-w-[680px] flex-col text-[#141414]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b-2 border-[#141414] px-6 pb-3.5 pt-5 pl-[70px]">
          <div>
            <h2 className="font-hand text-4xl font-bold leading-none text-[#141414]">Настройки</h2>
            <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#4a4d52]">
              Сохраняются автоматически в браузере
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть настройки"
            className="ink-box flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center bg-white text-[#141414] hover:bg-[#facc15]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab strip */}
        <div className="flex gap-1.5 overflow-x-auto border-b-2 border-dashed border-[#141414]/25 px-6 py-2.5 pl-[70px]">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`ink-box flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? 'bg-[#141414] text-[#f4f1ea]'
                    : 'bg-white text-[#141414] hover:bg-[#e5e0d4]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-3 pl-[70px]">
          {tab === 'graphics' && (
            <div>
              <div className="mb-3">
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#4a4d52]">
                  Профиль графики
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {PRESET_LABELS.map((pr) => {
                    const active = settings.graphicsPreset === pr.id;
                    return (
                      <button
                        key={pr.id}
                        type="button"
                        onClick={() => applyPreset(pr.id)}
                        className={`ink-box cursor-pointer px-2.5 py-1.5 text-left transition-colors ${
                          active
                            ? 'bg-[#dc2626] text-white'
                            : 'bg-white text-[#141414] hover:bg-[#e5e0d4]'
                        }`}
                      >
                        <div className="text-xs font-bold leading-tight">{pr.label}</div>
                        <div
                          className={`text-[10px] font-semibold ${
                            active ? 'text-[#fef08a]' : 'text-[#4a4d52]'
                          }`}
                        >
                          {pr.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <SettingRow
                label="Масштаб рендера"
                description="Меньше значение — значительно выше и стабильнее FPS на слабых GPU"
              >
                <div className="flex flex-wrap gap-1">
                  {SCALE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChange({ renderScale: opt.value })}
                      className={`ink-box font-mono-num cursor-pointer px-2.5 py-1 text-xs font-bold ${
                        Math.abs(settings.renderScale - opt.value) < 0.02
                          ? 'bg-[#141414] text-[#f4f1ea]'
                          : 'bg-white text-[#141414] hover:bg-[#e5e0d4]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </SettingRow>

              <SettingRow label="Дальность прорисовки" description="Расстояние видимости коридоров">
                <div className="flex flex-wrap gap-1">
                  {DRAW_DISTANCE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChange({ drawDistance: opt.value })}
                      className={`ink-box font-mono-num cursor-pointer px-2.5 py-1 text-xs font-bold ${
                        Math.abs(settings.drawDistance - opt.value) <= 4
                          ? 'bg-[#141414] text-[#f4f1ea]'
                          : 'bg-white text-[#141414] hover:bg-[#e5e0d4]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </SettingRow>

              <SettingRow
                label="Лимит FPS"
                description="60 FPS даёт ровный фреймпейсинг без лишней нагрузки"
              >
                <div className="flex flex-wrap gap-1">
                  {FPS_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChange({ fpsLimit: opt.value })}
                      className={`ink-box cursor-pointer px-2.5 py-1 text-xs font-bold ${
                        settings.fpsLimit === opt.value
                          ? 'bg-[#0ea5e9] text-white'
                          : 'bg-white text-[#141414] hover:bg-[#e5e0d4]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </SettingRow>

              <SettingRow
                label="Качество эффектов"
                description="Полноэкранные брызги чернил и виньетки при погоне"
              >
                <div className="flex flex-wrap gap-1">
                  {EFFECTS_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChange({ effectsQuality: opt.value })}
                      className={`ink-box cursor-pointer px-2.5 py-1 text-xs font-bold ${
                        settings.effectsQuality === opt.value
                          ? 'bg-[#141414] text-[#f4f1ea]'
                          : 'bg-white text-[#141414] hover:bg-[#e5e0d4]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </SettingRow>

              <SettingRow label="Поле зрения (FOV)" description="Ширина обзора камеры игрока">
                <SliderControl
                  value={settings.fov}
                  min={60}
                  max={95}
                  step={1}
                  display={`${settings.fov}°`}
                  onChange={(v) => onChange({ fov: Math.round(v) })}
                />
              </SettingRow>

              <SettingRow label="Счётчик FPS" description="Показывать текущий FPS в углу экрана">
                <ToggleButton
                  checked={settings.showFps}
                  onToggle={() => onChange({ showFps: !settings.showFps })}
                />
              </SettingRow>
            </div>
          )}

          {tab === 'controls' && (
            <div>
              <SettingRow label="Чувствительность мыши" description="Скорость поворота камеры мышью">
                <SliderControl
                  value={settings.mouseSensitivity}
                  min={0.3}
                  max={2.5}
                  step={0.1}
                  display={settings.mouseSensitivity.toFixed(1)}
                  onChange={(v) => onChange({ mouseSensitivity: Number(v.toFixed(1)) })}
                />
              </SettingRow>

              <SettingRow
                label="Чувствительность стиков"
                description="Для геймпадов Xbox / PlayStation и клавиш поворота"
              >
                <SliderControl
                  value={settings.padSensitivity}
                  min={0.3}
                  max={2.5}
                  step={0.1}
                  display={settings.padSensitivity.toFixed(1)}
                  onChange={(v) => onChange({ padSensitivity: Number(v.toFixed(1)) })}
                />
              </SettingRow>

              <SettingRow label="Мёртвая зона стиков" description="Убирает дрейф старых геймпадов">
                <SliderControl
                  value={settings.gamepadDeadzone}
                  min={0.08}
                  max={0.32}
                  step={0.02}
                  display={`${Math.round(settings.gamepadDeadzone * 100)}%`}
                  onChange={(v) => onChange({ gamepadDeadzone: Number(v.toFixed(2)) })}
                />
              </SettingRow>

              <SettingRow label="Инверсия оси Y" description="Обратное направление обзора вверх/вниз">
                <ToggleButton
                  checked={settings.invertY}
                  onToggle={() => onChange({ invertY: !settings.invertY })}
                />
              </SettingRow>

              <SettingRow label="Покачивание камеры" description="Лёгкий шаг камеры при беге и ходьбе">
                <ToggleButton
                  checked={settings.headBob}
                  onToggle={() => onChange({ headBob: !settings.headBob })}
                />
              </SettingRow>

              <SettingRow label="Вид камеры по умолчанию" description="Можно менять в игре клавишей V">
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => onChange({ cameraView: '3p' })}
                    className={`ink-box cursor-pointer px-3 py-1 text-xs font-bold ${
                      settings.cameraView === '3p'
                        ? 'bg-[#0ea5e9] text-white'
                        : 'bg-white text-[#141414] hover:bg-[#e5e0d4]'
                    }`}
                  >
                    3-е лицо
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ cameraView: '1p' })}
                    className={`ink-box cursor-pointer px-3 py-1 text-xs font-bold ${
                      settings.cameraView === '1p'
                        ? 'bg-[#141414] text-[#f4f1ea]'
                        : 'bg-white text-[#141414] hover:bg-[#e5e0d4]'
                    }`}
                  >
                    1-е лицо
                  </button>
                </div>
              </SettingRow>

              <SettingRow label="Вибрация геймпада" description="Отдача при ударах и одышке">
                <ToggleButton
                  checked={settings.vibration}
                  onToggle={() => onChange({ vibration: !settings.vibration })}
                />
              </SettingRow>

              <SettingRow
                label="Колесо эмоций (6 шт.)"
                description="Быстрый выбор мышью / 1–6 или правым стиком"
              >
                <div className="flex items-center gap-1.5 font-mono-num text-xs font-bold">
                  <span className="ink-box bg-[#facc15] px-2 py-0.5 text-[#141414]">B</span>
                  <span className="text-[#4a4d52]">/</span>
                  <span className="ink-box bg-[#141414] px-2 py-0.5 text-[#f4f1ea]">R3</span>
                </div>
              </SettingRow>
            </div>
          )}

          {tab === 'audio' && (
            <div>
              <SettingRow label="Звук игры" description="Быстрое отключение всего аудио">
                <ToggleButton
                  checked={!settings.muted}
                  onLabel="Вкл."
                  offLabel="Выкл."
                  onToggle={() => onChange({ muted: !settings.muted })}
                />
              </SettingRow>

              <SettingRow label="Общая громкость">
                <SliderControl
                  value={settings.masterVolume}
                  min={0}
                  max={100}
                  step={5}
                  display={`${settings.masterVolume}%`}
                  onChange={(v) => onChange({ masterVolume: Math.round(v) })}
                />
              </SettingRow>

              <SettingRow label="Музыка меню">
                <SliderControl
                  value={settings.musicVolume}
                  min={0}
                  max={100}
                  step={5}
                  display={`${settings.musicVolume}%`}
                  onChange={(v) => onChange({ musicVolume: Math.round(v) })}
                />
              </SettingRow>

              <SettingRow label="Атмосфера и сердцебиение" description="Фоновый гул школы и напряжение погони">
                <SliderControl
                  value={settings.ambienceVolume}
                  min={0}
                  max={100}
                  step={5}
                  display={`${settings.ambienceVolume}%`}
                  onChange={(v) => onChange({ ambienceVolume: Math.round(v) })}
                />
              </SettingRow>

              <SettingRow label="Эффекты (SFX)" description="Шаги, дверцы шкафчиков, броски, тесты">
                <SliderControl
                  value={settings.sfxVolume}
                  min={0}
                  max={100}
                  step={5}
                  display={`${settings.sfxVolume}%`}
                  onChange={(v) => onChange({ sfxVolume: Math.round(v) })}
                />
              </SettingRow>

              <div className="mt-4 border-t-2 border-dashed border-[#141414]/25 pt-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Speaker className="h-4 w-4 text-[#141414]" />
                    <span className="text-xs font-bold uppercase tracking-wider text-[#141414]">
                      Вывод звука (Split-Screen / 2 монитора)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {settings.audioSinkP1 !== settings.audioSinkP2 && (
                      <span className="ink-box bg-[#16a34a] px-2 py-0.5 text-[10px] font-bold text-white">
                        2 отдельных канала активны
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={loadingOutputs}
                      onClick={() => void refreshAudioOutputs(true)}
                      className="ink-box flex cursor-pointer items-center gap-1 bg-white px-2.5 py-1 text-[11px] font-bold text-[#141414] hover:bg-[#facc15] disabled:opacity-55"
                    >
                      <RefreshCw className={`h-3 w-3 ${loadingOutputs ? 'animate-spin' : ''}`} />
                      <span>Обновить устройства</span>
                    </button>
                  </div>
                </div>

                {!supportsOutputRouting && (
                  <div className="ink-box mb-2.5 bg-[#fef9c3] px-3 py-2 text-[11px] font-semibold leading-snug text-[#713f12]">
                    Раздельный выбор аудиовыходов работает в браузерах Chrome и Edge. В текущем браузере звук обоих экранов идёт в системный выход.
                  </div>
                )}

                <SettingRow
                  label="Экран 1 (Игрок 1)"
                  description="Динамики или HDMI-аудиовыход первого монитора"
                >
                  <select
                    value={settings.audioSinkP1}
                    disabled={!supportsOutputRouting}
                    onChange={(e) => onChange({ audioSinkP1: e.target.value })}
                    className="ink-box max-w-[210px] bg-white px-2 py-1 text-xs font-bold text-[#141414] outline-none disabled:opacity-50"
                  >
                    <option value="default">По умолчанию (система)</option>
                    {settings.audioSinkP1 !== 'default' &&
                      !audioOutputs.some((d) => d.deviceId === settings.audioSinkP1) && (
                        <option value={settings.audioSinkP1}>Сохранённое устройство (недоступно)</option>
                      )}
                    {audioOutputs.map((dev) => (
                      <option key={dev.deviceId} value={dev.deviceId}>
                        {dev.label}
                      </option>
                    ))}
                  </select>
                  {onTestAudioOutput && (
                    <button
                      type="button"
                      onClick={() => onTestAudioOutput(0)}
                      className="ink-box cursor-pointer bg-[#0ea5e9] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#0284c7]"
                    >
                      Тест
                    </button>
                  )}
                </SettingRow>

                <SettingRow
                  label="Экран 2 (Игрок 2)"
                  description="Динамики или HDMI-аудиовыход второго монитора"
                >
                  <select
                    value={settings.audioSinkP2}
                    disabled={!supportsOutputRouting}
                    onChange={(e) => onChange({ audioSinkP2: e.target.value })}
                    className="ink-box max-w-[210px] bg-white px-2 py-1 text-xs font-bold text-[#141414] outline-none disabled:opacity-50"
                  >
                    <option value="default">По умолчанию (система)</option>
                    {settings.audioSinkP2 !== 'default' &&
                      !audioOutputs.some((d) => d.deviceId === settings.audioSinkP2) && (
                        <option value={settings.audioSinkP2}>Сохранённое устройство (недоступно)</option>
                      )}
                    {audioOutputs.map((dev) => (
                      <option key={dev.deviceId} value={dev.deviceId}>
                        {dev.label}
                      </option>
                    ))}
                  </select>
                  {onTestAudioOutput && (
                    <button
                      type="button"
                      onClick={() => onTestAudioOutput(1)}
                      className="ink-box cursor-pointer bg-[#0ea5e9] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#0284c7]"
                    >
                      Тест
                    </button>
                  )}
                </SettingRow>
              </div>
            </div>
          )}

          {tab === 'gameplay' && (
            <div>
              <SettingRow
                label="Никнейм в онлайне"
                description="Отображается в лобби и над головой в мультиплеере"
              >
                <input
                  type="text"
                  maxLength={18}
                  value={settings.playerName}
                  onChange={(e) => onChange({ playerName: e.target.value })}
                  placeholder="Ученик"
                  className="ink-box w-40 bg-white px-2.5 py-1 text-sm font-bold text-[#141414] outline-none focus:bg-[#fefce8]"
                />
              </SettingRow>

              <SettingRow
                label="Split-Screen (2 игрока)"
                description="Расположение двух экранов в локальном режиме"
              >
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => onChange({ splitOrientation: 'horizontal' })}
                    className={`ink-box cursor-pointer px-3 py-1 text-xs font-bold ${
                      settings.splitOrientation === 'horizontal'
                        ? 'bg-[#0ea5e9] text-white'
                        : 'bg-white text-[#141414] hover:bg-[#e5e0d4]'
                    }`}
                  >
                    Горизонт.
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ splitOrientation: 'vertical' })}
                    className={`ink-box cursor-pointer px-3 py-1 text-xs font-bold ${
                      settings.splitOrientation === 'vertical'
                        ? 'bg-[#0ea5e9] text-white'
                        : 'bg-white text-[#141414] hover:bg-[#e5e0d4]'
                    }`}
                  >
                    Вертикал.
                  </button>
                </div>
              </SettingRow>

              <SettingRow
                label="Подсказки управления"
                description="Показывать напоминание о захвате мыши и подписи кнопок"
              >
                <ToggleButton
                  checked={settings.showHints}
                  onToggle={() => onChange({ showHints: !settings.showHints })}
                />
              </SettingRow>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-[#141414] px-6 py-3.5 pl-[70px]">
          <button
            type="button"
            disabled={isDefault}
            onClick={onReset}
            className="ink-box flex cursor-pointer items-center gap-1.5 bg-white px-3.5 py-2 text-xs font-bold text-[#141414] hover:bg-[#fee2e2] hover:text-[#dc2626] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Сбросить</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="ink-box cursor-pointer bg-[#141414] px-6 py-2 text-sm font-bold text-[#f4f1ea] hover:bg-[#2a2d32]"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
}

import type { EmoteId, EnemyId, EnemyState } from './types';

type SfxKey =
  | 'battery_pickup'
  | 'bloomie_cutter'
  | 'carried_scream'
  | 'cctv_switch'
  | 'circle_chase_1'
  | 'circle_fail_math'
  | 'circle_oreo'
  | 'circle_search'
  | 'circle_step_1'
  | 'circle_step_2'
  | 'claire_transform'
  | 'claire_warp'
  | 'correct_answer'
  | 'door_lock'
  | 'door_unlock'
  | 'doors_close'
  | 'doors_open'
  | 'emote_dai_dai'
  | 'emote_streetcat'
  | 'emote_zip_akage'
  | 'emote_zip_running'
  | 'emote_zip_static'
  | 'exam_pickup_1'
  | 'exam_pickup_2'
  | 'flashlight_click'
  | 'game_start'
  | 'gate_unlock'
  | 'grace_heels'
  | 'heartbeat_loop'
  | 'hit_bloomie'
  | 'hit_circle'
  | 'hit_claire'
  | 'hit_grace'
  | 'hit_thavel'
  | 'intercom_beep'
  | 'jumpscare'
  | 'key_pickup'
  | 'locker_enter'
  | 'locker_exit'
  | 'main_menu'
  | 'paper_throw'
  | 'power_outage'
  | 'quiz_fail_literature'
  | 'quiz_fail_math'
  | 'quiz_fail_science'
  | 'quiz_tick_1'
  | 'quiz_tick_2'
  | 'school_ambience'
  | 'skill_check_good'
  | 'skill_check_great'
  | 'skill_check_miss'
  | 'skill_check_warn'
  | 'stamina_exhausted_1'
  | 'stamina_exhausted_2'
  | 'stamina_exhausted_3'
  | 'stamina_exhausted_4'
  | 'student_step_1'
  | 'student_step_2'
  | 'student_step_3'
  | 'student_step_4'
  | 'tablet_open'
  | 'tape_rip_1'
  | 'tape_rip_2'
  | 'thavel_claws'
  | 'wrong_answer';

export interface StudentFootstepOptions {
  speed?: number;
  distance?: number;
  noiseMult?: number;
  onStairs?: boolean;
  surface?: 'school' | 'forest' | 'meadow' | 'locker';
}

const STUDENT_STEP_KEYS: readonly SfxKey[] = [
  'student_step_1',
  'student_step_2',
  'student_step_3',
  'student_step_4',
];

const STAMINA_EXHAUSTED_KEYS: readonly SfxKey[] = [
  'stamina_exhausted_1',
  'stamina_exhausted_2',
  'stamina_exhausted_3',
  'stamina_exhausted_4',
];

const SFX_FILES: Record<SfxKey, string> = {
  battery_pickup: '/sfx/sfx_battery_pickup.mp3',
  bloomie_cutter: '/sfx/sfx_bloomie_cutter.mp3',
  carried_scream: '/sfx/ayyy-ayyy-ayyy-scream.mp3',
  cctv_switch: '/sfx/sfx_cctv_switch.mp3',
  circle_chase_1: '/sfx/circle_chase_1.mp3',
  circle_fail_math: '/sfx/circle_fail_math.mp3',
  circle_oreo: '/sfx/circle_oreo.mp3',
  circle_search: '/sfx/circle_search.mp3',
  circle_step_1: '/sfx/sfx_circle_step_1.mp3',
  circle_step_2: '/sfx/sfx_circle_step_2.mp3',
  claire_transform: '/sfx/sfx_claire_transform.mp3',
  claire_warp: '/sfx/sfx_claire_warp.mp3',
  correct_answer: '/sfx/correct_answer.mp3',
  door_lock: '/sfx/sfx_door_lock.mp3',
  door_unlock: '/sfx/sfx_door_unlock.mp3',
  doors_close: '/sfx/doors_close.mp3',
  doors_open: '/sfx/doors_open.mp3',
  emote_dai_dai: '/sfx/emote_dai_dai.mp3',
  emote_streetcat: '/sfx/emote_streetcat.mp3',
  emote_zip_akage: '/sfx/emote_zip_akage.mp3',
  emote_zip_running: '/sfx/emote_zip_running.mp3',
  emote_zip_static: '/sfx/emote_zip_static.mp3',
  exam_pickup_1: '/sfx/sfx_exam_pickup_1.mp3',
  exam_pickup_2: '/sfx/sfx_exam_pickup_2.mp3',
  flashlight_click: '/sfx/sfx_flashlight_click.mp3',
  game_start: '/sfx/game_start.mp3',
  gate_unlock: '/sfx/sfx_gate_unlock.mp3',
  grace_heels: '/sfx/sfx_grace_heels.mp3',
  heartbeat_loop: '/sfx/sfx_heartbeat_loop.mp3',
  hit_bloomie: '/sfx/sfx_hit_bloomie.mp3',
  hit_circle: '/sfx/sfx_hit_circle.mp3',
  hit_claire: '/sfx/sfx_hit_claire.mp3',
  hit_grace: '/sfx/sfx_hit_grace.mp3',
  hit_thavel: '/sfx/sfx_hit_thavel.mp3',
  intercom_beep: '/sfx/sfx_intercom_beep.mp3',
  jumpscare: '/sfx/sfx_jumpscare.mp3',
  key_pickup: '/sfx/sfx_key_pickup.mp3',
  locker_enter: '/sfx/sfx_locker_enter.mp3',
  locker_exit: '/sfx/sfx_locker_exit.mp3',
  main_menu: '/sfx/main_menu.mp3',
  paper_throw: '/sfx/sfx_paper_throw.mp3',
  power_outage: '/sfx/sfx_power_outage.mp3',
  quiz_fail_literature: '/sfx/sfx_quiz_fail_literature.mp3',
  quiz_fail_math: '/sfx/sfx_quiz_fail_math.mp3',
  quiz_fail_science: '/sfx/sfx_quiz_fail_science.mp3',
  quiz_tick_1: '/sfx/sfx_quiz_tick_1.mp3',
  quiz_tick_2: '/sfx/sfx_quiz_tick_2.mp3',
  school_ambience: '/sfx/sfx_school_ambience.mp3',
  skill_check_good: '/sfx/sfx_skill_check_good.mp3',
  skill_check_great: '/sfx/sfx_skill_check_great.mp3',
  skill_check_miss: '/sfx/sfx_skill_check_miss.mp3',
  skill_check_warn: '/sfx/sfx_skill_check_warn.mp3',
  stamina_exhausted_1: '/sfx/male_stamina_exhausted_1.mp3',
  stamina_exhausted_2: '/sfx/male_stamina_exhausted_2.mp3',
  stamina_exhausted_3: '/sfx/male_stamina_exhausted_3.mp3',
  stamina_exhausted_4: '/sfx/male_stamina_exhausted_4.mp3',
  student_step_1: '/sfx/StudentFootstep_1.mp3',
  student_step_2: '/sfx/StudentFootstep_2.mp3',
  student_step_3: '/sfx/StudentFootstep_3.mp3',
  student_step_4: '/sfx/StudentFootstep_4.mp3',
  tablet_open: '/sfx/sfx_tablet_open.mp3',
  tape_rip_1: '/sfx/sfx_tape_rip_1.mp3',
  tape_rip_2: '/sfx/sfx_tape_rip_2.mp3',
  thavel_claws: '/sfx/sfx_thavel_claws.mp3',
  wrong_answer: '/sfx/wrong_answer.mp3',
};

export class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private ambienceBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private buffers = new Map<SfxKey, AudioBuffer>();
  private studentStepOnsets = new Map<SfxKey, number>();
  private loadingStarted = false;
  private muted = false;
  private masterVolume = 0.85;
  private musicVolume = 0.7;
  private ambienceVolume = 0.75;
  private sfxVolume = 0.9;
  private sinkId = 'default';
  private lastHeartbeat = 0;
  private lastScrape = 0;
  private circleStepFlip = false;
  private bloomieStepFlip = false;
  private examFlip = false;
  private tapeRipFlip = false;
  private quizTickFlip = false;
  private lastStudentStepIdx = -1;
  private lastStaminaIdx = -1;
  private lastStaminaAt = 0;
  private lastCircleVoiceAt = 0;
  private lastCircleChaseVoiceAt = 0;
  private lastCircleSearchVoiceAt = 0;

  // Persistent looping stems
  private menuMusicSrc: AudioBufferSourceNode | null = null;
  private menuMusicGain: GainNode | null = null;
  private menuMusicWanted = true;
  private pendingGameStart = false;

  private ambienceSrc: AudioBufferSourceNode | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceWanted = false;

  private heartbeatSrc: AudioBufferSourceNode | null = null;
  private heartbeatGain: GainNode | null = null;

  private carriedScreamSrc: AudioBufferSourceNode | null = null;
  private carriedScreamGain: GainNode | null = null;
  private carriedScreamWanted = 0;

  // One-shot / looping emote music track playback
  private emoteTrackSrc: AudioBufferSourceNode | null = null;
  private emoteTrackGain: GainNode | null = null;
  private emoteTrackId: EmoteId | null = null;
  private emoteTrackLoop = false;
  private emoteTrackPaused = false;
  private emoteTrackStartedAt = 0;
  private emoteTrackOffset = 0;
  private static readonly EMOTE_TRACK_KEYS: Partial<Record<EmoteId, SfxKey>> = {
    wave: 'emote_dai_dai',
    dance: 'emote_streetcat',
    zip_akage: 'emote_zip_akage',
    zip_running: 'emote_zip_running',
    zip_static: 'emote_zip_static',
  };
  private static readonly REMOTE_FALLBACK_URLS: Partial<Record<SfxKey, string>> = {
    carried_scream: '/ayyy-ayyy-ayyy-scream.mp3',
    emote_dai_dai:
      'https://raw.githubusercontent.com/ppam75131-lab/models-fpe/main/emote-sfx/dai%20dai%20dai%20kirai%20UNDERTALE.mp3',
    emote_streetcat:
      'https://raw.githubusercontent.com/ppam75131-lab/models-fpe/main/emote-sfx/Streetcat%20animation%20REVAMP%20_%20Roblox%20animation_128k.mp3',
    emote_zip_akage:
      'https://raw.githubusercontent.com/ppam75131-lab/models-fpe/main/emote-sfx/%E3%80%90%E9%87%8D%E9%9F%B3%E3%83%86%E3%83%88%E3%80%91AKAGE%20meme_128k.mp3',
    emote_zip_running:
      'https://raw.githubusercontent.com/ppam75131-lab/models-fpe/main/emote-sfx/GRIZZLY%20NI%20OSOWARETARA%20YCH%20ANIMATION!!!%20%5BCLOSED%5D_320k.mp3',
    emote_zip_static:
      'https://raw.githubusercontent.com/ppam75131-lab/models-fpe/main/emote-sfx/STATIC%20%5BOC%5D_128k.mp3',
  };

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
      this.masterGain.connect(this.ctx.destination);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicVolume;
      this.musicBus.connect(this.masterGain);

      this.ambienceBus = this.ctx.createGain();
      this.ambienceBus.gain.value = this.ambienceVolume;
      this.ambienceBus.connect(this.masterGain);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.sfxVolume;
      this.sfxBus.connect(this.masterGain);

      this.buildNoiseBuffer();
      if (this.sinkId && this.sinkId !== 'default') {
        void this.applySinkIdToContext(this.sinkId);
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(() => {
        if (this.menuMusicWanted) this.ensureMenuMusicLoop();
      }).catch(() => {});
    } else if (this.menuMusicWanted) {
      this.ensureMenuMusicLoop();
    }
    if (!this.loadingStarted) {
      this.loadingStarted = true;
      void this.preloadAllSamples();
    }
  }

  private async preloadAllSamples(): Promise<void> {
    if (!this.ctx) return;
    const entries = Object.entries(SFX_FILES) as Array<[SfxKey, string]>;
    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          let resp = await fetch(url);
          const fallbackUrl = ProceduralAudioEngine.REMOTE_FALLBACK_URLS[key];
          if ((!resp.ok || (resp.headers.get('content-type') || '').includes('text/html')) && fallbackUrl) {
            resp = await fetch(fallbackUrl);
          }
          if (!resp.ok) return;
          const ct = resp.headers.get('content-type') || '';
          if (ct.includes('text/html')) return;
          const arr = await resp.arrayBuffer();
          if (!this.ctx) return;
          const decoded = await this.ctx.decodeAudioData(arr);
          this.buffers.set(key, decoded);
          if (key.startsWith('student_step_')) {
            this.studentStepOnsets.set(key, this.detectAudioOnset(decoded));
          }
          if (key === 'main_menu') this.ensureMenuMusicLoop();
          if (key === 'school_ambience') this.ensureAmbienceLoop();
          if (key === 'heartbeat_loop') this.ensureHeartbeatLoop();
          if (key === 'carried_scream') this.ensureCarriedScreamLoop();
          if (this.emoteTrackId && !this.emoteTrackPaused) {
            const wantedKey = ProceduralAudioEngine.EMOTE_TRACK_KEYS[this.emoteTrackId];
            if (wantedKey === key && !this.emoteTrackSrc) {
              this.startEmoteTrackNode(this.emoteTrackId, this.emoteTrackOffset, this.emoteTrackLoop);
            }
          }
          if (key === 'game_start' && this.pendingGameStart) {
            this.pendingGameStart = false;
            this.playSample('game_start', 0.68, 1.0);
          }
        } catch {
          // Graceful procedural fallback remains active if network/decode fails
        }
      }),
    );
  }

  private detectAudioOnset(buf: AudioBuffer): number {
    const ch0 = buf.getChannelData(0);
    const ch1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : null;
    const maxCheck = Math.min(ch0.length, Math.floor(buf.sampleRate * 0.5));
    const threshold = 0.015;
    for (let i = 0; i < maxCheck; i++) {
      const amp = ch1 ? Math.max(Math.abs(ch0[i]), Math.abs(ch1[i])) : Math.abs(ch0[i]);
      if (amp >= threshold) {
        return Math.max(0, i / buf.sampleRate - 0.008);
      }
    }
    return 0;
  }

  private ensureMenuMusicLoop(): void {
    const ctx = this.ctx;
    const dest = this.musicBus ?? this.masterGain;
    const buf = this.buffers.get('main_menu');
    if (!ctx || !dest || !buf || this.menuMusicSrc) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = ctx.createGain();
    g.gain.value = this.menuMusicWanted ? 0.28 : 0;
    src.connect(g);
    g.connect(dest);
    src.start(0);
    this.menuMusicSrc = src;
    this.menuMusicGain = g;
  }

  private ensureAmbienceLoop(): void {
    const ctx = this.ctx;
    const dest = this.ambienceBus ?? this.masterGain;
    const buf = this.buffers.get('school_ambience');
    if (!ctx || !dest || !buf || this.ambienceSrc) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = ctx.createGain();
    g.gain.value = this.ambienceWanted ? 0.16 : 0;
    src.connect(g);
    g.connect(dest);
    src.start(0);
    this.ambienceSrc = src;
    this.ambienceGain = g;
  }

  private ensureHeartbeatLoop(): void {
    const ctx = this.ctx;
    const dest = this.ambienceBus ?? this.masterGain;
    const buf = this.buffers.get('heartbeat_loop');
    if (!ctx || !dest || !buf || this.heartbeatSrc) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(g);
    g.connect(dest);
    src.start(0);
    this.heartbeatSrc = src;
    this.heartbeatGain = g;
  }

  private ensureCarriedScreamLoop(): void {
    const ctx = this.ctx;
    const dest = this.sfxBus ?? this.masterGain;
    const buf = this.buffers.get('carried_scream');
    if (!ctx || !dest || !buf || this.carriedScreamSrc) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = ctx.createGain();
    g.gain.value = !this.muted && this.carriedScreamWanted > 0 ? this.carriedScreamWanted * 0.68 : 0;
    src.connect(g);
    g.connect(dest);
    src.start(0);
    this.carriedScreamSrc = src;
    this.carriedScreamGain = g;
  }

  public setCarriedScreamLevel(level: number): void {
    const clamped = Math.max(0, Math.min(1, level));
    this.carriedScreamWanted = clamped;
    if (!this.ctx) return;
    if (clamped > 0.01) {
      this.ensureCarriedScreamLoop();
    }
    if (this.carriedScreamGain) {
      const target = this.muted ? 0 : clamped * 0.68;
      this.carriedScreamGain.gain.setTargetAtTime(target, this.ctx.currentTime, clamped > 0.01 ? 0.05 : 0.08);
    }
  }

  public setMenuMusicActive(active: boolean): void {
    const changed = this.menuMusicWanted !== active;
    this.menuMusicWanted = active;
    if (!active) this.pendingGameStart = false;
    if (!this.ctx) return;
    if (active) this.ensureMenuMusicLoop();
    if (changed && this.menuMusicGain) {
      this.menuMusicGain.gain.setTargetAtTime(active ? 0.28 : 0, this.ctx.currentTime, active ? 0.35 : 0.18);
    }
  }

  public playGameStart(): void {
    this.setMenuMusicActive(false);
    if (this.buffers.has('game_start')) {
      this.pendingGameStart = false;
      this.playSample('game_start', 0.68, 1.0);
    } else {
      this.pendingGameStart = true;
    }
  }

  public setAmbienceActive(active: boolean, dimmed = false): void {
    this.ambienceWanted = active;
    if (!this.ctx || !this.ambienceGain) return;
    if (this.ambienceWanted) this.ensureAmbienceLoop();
    const target = active ? (dimmed ? 0.04 : 0.16) : 0;
    this.ambienceGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
  }

  public stopLoops(): void {
    this.ambienceWanted = false;
    this.menuMusicWanted = false;
    this.pendingGameStart = false;
    this.carriedScreamWanted = 0;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.menuMusicGain) {
      this.menuMusicGain.gain.setTargetAtTime(0, now, 0.12);
    }
    if (this.ambienceGain) {
      this.ambienceGain.gain.setTargetAtTime(0, now, 0.08);
    }
    if (this.heartbeatGain) {
      this.heartbeatGain.gain.setTargetAtTime(0, now, 0.08);
    }
    if (this.carriedScreamGain) {
      this.carriedScreamGain.gain.setTargetAtTime(0, now, 0.06);
    }
    this.stopEmoteTrack();
  }

  private startEmoteTrackNode(emoteId: EmoteId, offsetSec: number, loop: boolean): void {
    const key = ProceduralAudioEngine.EMOTE_TRACK_KEYS[emoteId];
    if (!key || !this.ctx || !this.musicBus) return;
    const buf = this.buffers.get(key);
    if (!buf) return;

    this.stopEmoteTrackNodeImmediate();
    const safeOffset = loop
      ? ((Math.max(0, offsetSec) % buf.duration) + buf.duration) % buf.duration
      : Math.max(0, Math.min(buf.duration - 0.02, offsetSec));
    if (!loop && safeOffset >= buf.duration - 0.05) return;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.68, now + 0.04);
    src.connect(gain);
    gain.connect(this.musicBus);
    src.onended = () => {
      if (this.emoteTrackSrc === src) {
        this.emoteTrackSrc = null;
        this.emoteTrackGain = null;
        if (!this.emoteTrackPaused) {
          this.emoteTrackId = null;
          this.emoteTrackOffset = 0;
        }
      }
    };
    this.emoteTrackSrc = src;
    this.emoteTrackGain = gain;
    this.emoteTrackStartedAt = now;
    this.emoteTrackOffset = safeOffset;
    src.start(now, safeOffset);
  }

  private stopEmoteTrackNodeImmediate(): void {
    const src = this.emoteTrackSrc;
    const gain = this.emoteTrackGain;
    this.emoteTrackSrc = null;
    this.emoteTrackGain = null;
    if (gain && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
        gain.gain.linearRampToValueAtTime(0.0001, now + 0.08);
      } catch {
        // Ignore WebAudio scheduling edge cases during rapid teardown
      }
    }
    if (src && this.ctx) {
      try {
        src.onended = null;
        src.stop(this.ctx.currentTime + 0.09);
      } catch {
        // Already stopped
      }
    }
  }

  public playEmoteTrack(emoteId: EmoteId, offsetSec = 0, loop = false): void {
    const key = ProceduralAudioEngine.EMOTE_TRACK_KEYS[emoteId];
    if (!key) {
      this.stopEmoteTrack();
      return;
    }
    this.emoteTrackId = emoteId;
    this.emoteTrackLoop = loop;
    this.emoteTrackPaused = false;
    this.emoteTrackOffset = Math.max(0, offsetSec);
    if (!this.ctx) return;
    if (this.buffers.has(key)) {
      this.startEmoteTrackNode(emoteId, this.emoteTrackOffset, loop);
    }
  }

  public setEmoteTrackPaused(paused: boolean): void {
    if (!this.emoteTrackId || this.emoteTrackPaused === paused) return;
    this.emoteTrackPaused = paused;
    if (paused) {
      if (this.ctx && this.emoteTrackSrc) {
        this.emoteTrackOffset += Math.max(0, this.ctx.currentTime - this.emoteTrackStartedAt);
      }
      this.stopEmoteTrackNodeImmediate();
    } else if (this.ctx) {
      this.startEmoteTrackNode(this.emoteTrackId, this.emoteTrackOffset, this.emoteTrackLoop);
    }
  }

  public stopEmoteTrack(): void {
    this.emoteTrackId = null;
    this.emoteTrackLoop = false;
    this.emoteTrackPaused = false;
    this.emoteTrackOffset = 0;
    this.stopEmoteTrackNodeImmediate();
  }

  public getEmoteTrackTime(emoteId: EmoteId): number | null {
    if (
      !this.ctx ||
      this.emoteTrackId !== emoteId ||
      !this.emoteTrackSrc ||
      this.emoteTrackPaused
    ) {
      return null;
    }
    return Math.max(0, this.emoteTrackOffset + (this.ctx.currentTime - this.emoteTrackStartedAt));
  }

  public getEmoteTrackId(): EmoteId | null {
    return this.emoteTrackId;
  }

  public isEmoteTrackPlaying(emoteId?: EmoteId): boolean {
    if (!this.emoteTrackSrc || this.emoteTrackPaused || !this.emoteTrackId) return false;
    return emoteId ? this.emoteTrackId === emoteId : true;
  }

  public static supportsOutputSelection(): boolean {
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return false;
    return typeof (AudioContext.prototype as unknown as { setSinkId?: unknown }).setSinkId === 'function';
  }

  private async applySinkIdToContext(nextSinkId: string): Promise<boolean> {
    if (!this.ctx) return false;
    const ctxWithSink = this.ctx as AudioContext & {
      setSinkId?: (id: string) => Promise<void>;
    };
    if (typeof ctxWithSink.setSinkId !== 'function') return false;
    try {
      const target = !nextSinkId || nextSinkId === 'default' ? '' : nextSinkId;
      await ctxWithSink.setSinkId(target);
      return true;
    } catch {
      try {
        await ctxWithSink.setSinkId('');
      } catch {
        // Ignore fallback failure
      }
      return false;
    }
  }

  public async setSinkId(sinkId: string): Promise<boolean> {
    const clean = typeof sinkId === 'string' && sinkId.trim().length > 0 ? sinkId.trim() : 'default';
    if (clean === this.sinkId && !this.ctx) return true;
    this.sinkId = clean;
    if (!this.ctx) return true;
    return this.applySinkIdToContext(clean);
  }

  public getSinkId(): string {
    return this.sinkId;
  }

  public playOutputTestChime(pitchMult = 1): void {
    this.unlock();
    const ctx = this.ctx;
    const dest = this.masterGain ?? ctx?.destination;
    if (!ctx || !dest) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const now = ctx.currentTime;
    const notes = [523.25 * pitchMult, 659.25 * pitchMult];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.02);
    }
    if (this.ctx && this.carriedScreamGain) {
      this.carriedScreamGain.gain.setTargetAtTime(
        muted ? 0 : this.carriedScreamWanted * 0.68,
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  public setVolumes(opts: {
    master: number;
    music: number;
    ambience: number;
    sfx: number;
    muted?: boolean;
  }): void {
    this.masterVolume = Math.max(0, Math.min(1, opts.master));
    this.musicVolume = Math.max(0, Math.min(1, opts.music));
    this.ambienceVolume = Math.max(0, Math.min(1, opts.ambience));
    this.sfxVolume = Math.max(0, Math.min(1, opts.sfx));
    if (typeof opts.muted === 'boolean') this.muted = opts.muted;

    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, now, 0.03);
      }
      if (this.musicBus) {
        this.musicBus.gain.setTargetAtTime(this.musicVolume, now, 0.03);
      }
      if (this.ambienceBus) {
        this.ambienceBus.gain.setTargetAtTime(this.ambienceVolume, now, 0.03);
      }
      if (this.sfxBus) {
        this.sfxBus.gain.setTargetAtTime(this.sfxVolume, now, 0.03);
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private buildNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private ready(): AudioContext | null {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  private out(): AudioNode | null {
    return this.sfxBus ?? this.masterGain ?? this.ctx?.destination ?? null;
  }

  private playSample(
    key: SfxKey,
    volume = 0.5,
    rate = 1.0,
    offset = 0,
    maxDur?: number,
    delay = 0,
  ): boolean {
    const ctx = this.ready();
    const dest = this.out();
    const buf = this.buffers.get(key);
    if (!ctx || !dest || !buf) return false;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain);
    gain.connect(dest);
    const startAt = ctx.currentTime + delay;
    if (maxDur !== undefined) {
      src.start(startAt, offset, maxDur);
    } else {
      src.start(startAt, offset);
    }
    return true;
  }

  private pickStudentStepKey(): SfxKey {
    const count = STUDENT_STEP_KEYS.length;
    let idx = Math.floor(Math.random() * count);
    if (idx === this.lastStudentStepIdx) {
      idx = (idx + 1 + Math.floor(Math.random() * (count - 1))) % count;
    }
    this.lastStudentStepIdx = idx;
    return STUDENT_STEP_KEYS[idx];
  }

  private playStudentSample(
    kind: 'crouch' | 'walk' | 'sprint',
    opts: StudentFootstepOptions = {},
  ): boolean {
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return false;

    const key = this.pickStudentStepKey();
    const buf = this.buffers.get(key);
    if (!buf) return false;

    const distance = opts.distance ?? 0;
    if (distance >= 18) return true;
    const distAtt =
      distance <= 0.05 ? 1 : Math.pow(Math.max(0.03, Math.min(1, 1 - distance / 18)), 1.45);

    const speed = opts.speed;
    const noiseMult = opts.noiseMult ?? 1;
    const perkVol = 0.72 + 0.28 * Math.max(0.5, Math.min(1.2, noiseMult));
    const stairPitch = opts.onStairs ? 0.05 : 0;
    const jitter = (Math.random() - 0.5) * 0.07;

    let rate = 1.0;
    let baseVol = 0.42;
    let sliceDur = 0.36;
    let lpFreq = 7200;

    if (kind === 'crouch') {
      const spRatio = speed ? Math.max(0.75, Math.min(1.15, speed / 2.1)) : 1;
      rate = 0.8 * spRatio + stairPitch + jitter * 0.6;
      baseVol = 0.2;
      sliceDur = 0.34;
      lpFreq = 1550;
    } else if (kind === 'sprint') {
      const spRatio = speed ? Math.max(0.92, Math.min(1.28, speed / 6.2)) : 1;
      rate = 1.24 * spRatio + stairPitch + jitter;
      baseVol = 0.58;
      // Shorter, snappier step slice when sprinting so rapid steps stay crisp
      sliceDur = Math.max(0.2, 0.3 / Math.max(1, spRatio));
      lpFreq = 9800;
    } else {
      const spRatio = speed ? Math.max(0.8, Math.min(1.2, speed / 3.85)) : 1;
      rate = 0.99 * spRatio + stairPitch + jitter;
      baseVol = 0.4;
      sliceDur = 0.38;
      lpFreq = 6800;
    }

    if (opts.surface === 'forest' || opts.surface === 'meadow') {
      lpFreq = Math.min(lpFreq, kind === 'sprint' ? 3600 : 2600);
      baseVol *= 0.88;
    } else if (opts.surface === 'locker') {
      lpFreq = Math.min(lpFreq, 4200);
      baseVol *= 0.82;
    }

    if (distance > 0.5) {
      const distCutoff = Math.max(1100, 8200 - distance * 360);
      lpFreq = Math.min(lpFreq, distCutoff);
    }

    const onset = this.studentStepOnsets.get(key) ?? 0;
    const availSource = Math.max(0.08, buf.duration - onset);
    const playSourceDur = Math.min(availSource, sliceDur * rate);
    const realDur = playSourceDur / Math.max(0.6, rate);
    const now = ctx.currentTime;
    const vol = Math.max(0.004, baseVol * perkVol * distAtt);

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.max(0.65, Math.min(1.65, rate));

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = kind === 'sprint' ? 95 : 70;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = lpFreq;
    lp.Q.value = opts.surface === 'locker' ? 1.8 : 0.7;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.008);
    const fadeStart = now + Math.max(0.04, realDur * 0.52);
    gain.gain.setValueAtTime(vol, fadeStart);
    gain.gain.exponentialRampToValueAtTime(0.001, now + realDur);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(dest);

    src.start(now, onset, playSourceDur);
    return true;
  }

  public playFootstep(
    kind: 'crouch' | 'walk' | 'sprint' | 'enemy',
    opts?: StudentFootstepOptions,
  ): void {
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    if (kind === 'enemy') {
      this.circleStepFlip = !this.circleStepFlip;
      const key: SfxKey = this.circleStepFlip ? 'circle_step_1' : 'circle_step_2';
      if (this.playSample(key, 0.42, 0.96 + Math.random() * 0.08)) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(108, now);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.14);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.18);
      return;
    }

    if (this.playStudentSample(kind, opts)) return;

    // Fallback procedural step if StudentFootstep samples are still decoding
    const dist = opts?.distance ?? 0;
    const att = dist <= 0.05 ? 1 : Math.pow(Math.max(0.03, Math.min(1, 1 - dist / 18)), 1.45);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = kind === 'sprint' ? 1480 : kind === 'crouch' ? 750 : 1080;
    filter.Q.value = 1.6;
    const gain = ctx.createGain();
    const vol = (kind === 'sprint' ? 0.13 : kind === 'crouch' ? 0.032 : 0.075) * att;
    gain.gain.setValueAtTime(Math.max(0.001, vol), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'sprint' ? 0.095 : 0.085));
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now, Math.random() * 0.6, 0.13);
  }

  public playEnemyFootstep(
    enemyId: EnemyId,
    distance: number,
    state: EnemyState,
  ): void {
    const att = Math.pow(Math.max(0.05, Math.min(1, 1 - distance / 16.5)), 1.35);
    const rateJitter = 0.96 + Math.random() * 0.08;

    if (enemyId === 'circle') {
      this.circleStepFlip = !this.circleStepFlip;
      const key: SfxKey = this.circleStepFlip ? 'circle_step_1' : 'circle_step_2';
      if (this.playSample(key, (state === 'CHASE' ? 0.72 : 0.48) * att, rateJitter)) return;
    } else if (enemyId === 'grace') {
      if (this.playSample('grace_heels', 0.36 * att, rateJitter, 0, 0.42)) return;
    } else if (enemyId === 'thavel') {
      if (this.playSample('thavel_claws', (state === 'CHASE' ? 0.65 : 0.42) * att, rateJitter, 0, 0.52)) return;
    } else if (enemyId === 'bloomie') {
      this.bloomieStepFlip = !this.bloomieStepFlip;
      if (state === 'CHASE' || this.bloomieStepFlip) {
        if (this.playSample('bloomie_cutter', (state === 'CHASE' ? 0.56 : 0.32) * att, rateJitter, 0, 0.45)) return;
      } else {
        this.circleStepFlip = !this.circleStepFlip;
        const key: SfxKey = this.circleStepFlip ? 'circle_step_1' : 'circle_step_2';
        if (this.playSample(key, 0.28 * att, 1.24)) return;
      }
    }

    this.playFootstep('enemy');
  }

  public playCircleVoice(
    kind: 'chase' | 'search' | 'fail_math' | 'oreo',
    distance = 4,
    delay = 0,
  ): boolean {
    if (distance > 30) return false;
    const nowMs = performance.now();
    if (kind === 'chase') {
      if (nowMs - this.lastCircleChaseVoiceAt < 11000 || nowMs - this.lastCircleVoiceAt < 2200) {
        return false;
      }
    } else if (kind === 'search') {
      if (nowMs - this.lastCircleSearchVoiceAt < 14000 || nowMs - this.lastCircleVoiceAt < 2600) {
        return false;
      }
    } else if (nowMs - this.lastCircleVoiceAt < 1100) {
      return false;
    }

    const key: SfxKey =
      kind === 'chase'
        ? 'circle_chase_1'
        : kind === 'search'
          ? 'circle_search'
          : kind === 'fail_math'
            ? 'circle_fail_math'
            : 'circle_oreo';
    const att = Math.max(0.28, Math.min(1, 1 - distance / 30));
    const vol = (kind === 'oreo' || kind === 'fail_math' ? 0.88 : 0.82) * att;
    const rate = 0.98 + Math.random() * 0.04;
    if (!this.playSample(key, vol, rate, 0, undefined, delay)) return false;

    this.lastCircleVoiceAt = nowMs;
    if (kind === 'chase') this.lastCircleChaseVoiceAt = nowMs;
    if (kind === 'search') this.lastCircleSearchVoiceAt = nowMs;
    return true;
  }

  public playEnemySignature(enemyId: EnemyId, distance: number): void {
    const att = Math.max(0.25, Math.min(1, 1 - distance / 20));
    if (enemyId === 'bloomie') {
      if (this.playSample('bloomie_cutter', 0.62 * att, 1.0)) return;
    } else if (enemyId === 'thavel') {
      if (this.playSample('thavel_claws', 0.65 * att, 1.0)) return;
    } else if (enemyId === 'circle') {
      if (this.playCircleVoice('chase', distance)) return;
      if (this.playSample('circle_step_1', 0.68 * att, 0.9)) return;
    }
    this.playTeacherAlert();
  }

  public playFlashlightClick(on: boolean): void {
    if (this.playSample('flashlight_click', 0.52, on ? 1.06 : 0.88)) return;

    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(on ? 1900 : 1200, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 2600 : 750, now + 0.03);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playLockerDoor(entering: boolean): void {
    if (this.playSample(entering ? 'locker_enter' : 'locker_exit', 0.58, 1.0)) return;

    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(entering ? 520 : 680, now);
    filter.frequency.exponentialRampToValueAtTime(entering ? 240 : 410, now + 0.22);
    filter.Q.value = 3.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now, 0.1, 0.26);
  }

  public playDoorSwing(opening: boolean, distance = 0): void {
    const att = Math.pow(Math.max(0.1, Math.min(1, 1 - distance / 14)), 1.25);
    const vol = 0.56 * att;
    if (this.playSample(opening ? 'doors_open' : 'doors_close', vol, 0.98 + Math.random() * 0.04)) return;
    this.playLockerDoor(opening);
  }

  public playTabletToggle(open: boolean): void {
    if (this.playSample('tablet_open', 0.52, open ? 1.02 : 0.86)) return;
    this.playCctvSwitch();
  }

  public playExamPickup(): void {
    this.examFlip = !this.examFlip;
    if (this.playSample(this.examFlip ? 'exam_pickup_1' : 'exam_pickup_2', 0.62, 1.0)) return;

    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now, 0.2, 0.24);
  }

  public playBatteryPickup(): void {
    if (this.playSample('battery_pickup', 0.58, 0.98 + Math.random() * 0.05)) return;

    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    [440, 587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      g.gain.setValueAtTime(0.075, now + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16 + idx * 0.045);
      osc.connect(g);
      g.connect(dest);
      osc.start(now + idx * 0.045);
      osc.stop(now + 0.2 + idx * 0.045);
    });
  }

  public playGateUnlock(): void {
    if (this.playSample('gate_unlock', 0.72, 1.0)) return;

    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    [0, 0.24].forEach((delay) => {
      [784, 1046.5].forEach((freq) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + delay);
        g.gain.setValueAtTime(0.11, now + delay);
        g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.55);
        osc.connect(g);
        g.connect(dest);
        osc.start(now + delay);
        osc.stop(now + delay + 0.58);
      });
    });
  }

  public playTapeRip(): void {
    this.tapeRipFlip = !this.tapeRipFlip;
    const tapeKey: SfxKey = this.tapeRipFlip ? 'tape_rip_1' : 'tape_rip_2';
    if (this.playSample(tapeKey, 0.62, 0.97 + Math.random() * 0.06)) return;
    if (this.playSample('bloomie_cutter', 0.55, 1.15)) return;

    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(900, now + 0.2);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now, 0.05, 0.26);
  }

  private resolveAttackerId(attacker?: EnemyId | string): EnemyId {
    if (
      attacker === 'circle' ||
      attacker === 'bloomie' ||
      attacker === 'thavel' ||
      attacker === 'grace' ||
      attacker === 'claire'
    ) {
      return attacker;
    }
    const lower = (attacker ?? '').toLowerCase();
    if (lower.includes('bloomie')) return 'bloomie';
    if (lower.includes('thavel')) return 'thavel';
    if (lower.includes('grace')) return 'grace';
    if (lower.includes('claire')) return 'claire';
    return 'circle';
  }

  public playPlayerHit(attacker?: EnemyId | string): void {
    const killerId = this.resolveAttackerId(attacker);
    const rateJitter = 0.96 + Math.random() * 0.08;

    // Prefer dedicated per-teacher weapon hit MP3s if provided in /public/sfx/
    const hitSampleKey: SfxKey =
      killerId === 'bloomie'
        ? 'hit_bloomie'
        : killerId === 'thavel'
          ? 'hit_thavel'
          : killerId === 'grace'
            ? 'hit_grace'
            : killerId === 'claire'
              ? 'hit_claire'
              : 'hit_circle';
    if (this.playSample(hitSampleKey, 0.85, rateJitter)) return;

    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;

    if (killerId === 'bloomie') {
      // Miss Bloomie: crisp snap + ultra-fast metallic box-cutter blade slash
      this.playSample('bloomie_cutter', 0.72, 1.2 + Math.random() * 0.1, 0, 0.42);

      // High-velocity razor slice swoosh
      if (this.noiseBuffer) {
        const slice = ctx.createBufferSource();
        slice.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(3400, now);
        bp.frequency.exponentialRampToValueAtTime(7200, now + 0.055);
        bp.frequency.exponentialRampToValueAtTime(1400, now + 0.15);
        bp.Q.value = 3.6;
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.001, now);
        sg.gain.linearRampToValueAtTime(0.32, now + 0.012);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        slice.connect(bp);
        bp.connect(sg);
        sg.connect(dest);
        slice.start(now, 0.03, 0.18);
      }

      // Sharp metallic blade sting + quick body thud
      const sting = ctx.createOscillator();
      const stG = ctx.createGain();
      sting.type = 'triangle';
      sting.frequency.setValueAtTime(1850, now);
      sting.frequency.exponentialRampToValueAtTime(620, now + 0.08);
      stG.gain.setValueAtTime(0.14, now);
      stG.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      sting.connect(stG);
      stG.connect(dest);
      sting.start(now);
      sting.stop(now + 0.11);

      const thud = ctx.createOscillator();
      const thG = ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(160, now + 0.01);
      thud.frequency.exponentialRampToValueAtTime(48, now + 0.16);
      thG.gain.setValueAtTime(0.28, now + 0.01);
      thG.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      thud.connect(thG);
      thG.connect(dest);
      thud.start(now + 0.01);
      thud.stop(now + 0.2);
      return;
    }

    if (killerId === 'thavel' || killerId === 'claire') {
      // Miss Thavel (or Demon Claire): ferocious multi-claw rip & tear
      this.playSample('thavel_claws', 0.84, killerId === 'claire' ? 0.86 : 1.06 + Math.random() * 0.08, 0, 0.56);

      // Staggered triple claw-swipe slashes (0ms, 42ms, 88ms)
      if (this.noiseBuffer) {
        [0, 0.042, 0.088].forEach((off, idx) => {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer!;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(2500 - idx * 320, now + off);
          bp.frequency.exponentialRampToValueAtTime(680, now + off + 0.11);
          bp.Q.value = 1.9;
          const ng = ctx.createGain();
          ng.gain.setValueAtTime(0.26 - idx * 0.03, now + off);
          ng.gain.exponentialRampToValueAtTime(0.001, now + off + 0.12);
          src.connect(bp);
          bp.connect(ng);
          ng.connect(dest);
          src.start(now + off, (idx * 0.17) % 0.5, 0.14);
        });
      }

      // Predatory low impact + raspy sawtooth bite
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(killerId === 'claire' ? 120 : 175, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.28);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 540;
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(lp);
      lp.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.32);
      return;
    }

    if (killerId === 'grace') {
      // Miss Grace: sharp stern slap + low impact
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.2);
      g.gain.setValueAtTime(0.3, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.24);

      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1400, now);
        bp.frequency.exponentialRampToValueAtTime(450, now + 0.08);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.24, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(dest);
        src.start(now, 0.05, 0.12);
      }
      return;
    }

    // Miss Circle: heavy oversized steel compass stab + metallic clang & crushing thud
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(138, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.28);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(460, now);
    subG.gain.setValueAtTime(0.36, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
    sub.connect(lp);
    lp.connect(subG);
    subG.connect(dest);
    sub.start(now);
    sub.stop(now + 0.33);

    // Metallic compass arm clang / piercing resonance
    [940, 1480].forEach((freq, idx) => {
      const ping = ctx.createOscillator();
      const pg = ctx.createGain();
      ping.type = idx === 0 ? 'triangle' : 'sine';
      ping.frequency.setValueAtTime(freq, now);
      ping.frequency.exponentialRampToValueAtTime(freq * 0.86, now + 0.22);
      pg.gain.setValueAtTime(idx === 0 ? 0.16 : 0.11, now);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      ping.connect(pg);
      pg.connect(dest);
      ping.start(now);
      ping.stop(now + 0.26);
    });

    // Sharp compass puncture noise transient
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2600, now);
      bp.frequency.exponentialRampToValueAtTime(520, now + 0.14);
      bp.Q.value = 1.6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.28, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(dest);
      src.start(now, 0.02, 0.18);
    }
  }

  public playHeartRegen(): void {
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25];
    notes.forEach((freq, i) => {
      const t = now + i * 0.08;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  public playSkillCheckWarn(): void {
    if (this.playSample('skill_check_warn', 0.65, 1.0)) return;
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.09);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playSkillCheckResult(result: 'good' | 'great' | 'miss'): void {
    const sampleKey: SfxKey =
      result === 'miss'
        ? 'skill_check_miss'
        : result === 'great'
          ? 'skill_check_great'
          : 'skill_check_good';
    if (this.playSample(sampleKey, result === 'miss' ? 0.72 : 0.66, 1.0)) return;

    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;

    if (result === 'miss') {
      // Harsh snap + boom like a blown DBD generator
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.28);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.32);

      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1600, now);
        bp.frequency.exponentialRampToValueAtTime(340, now + 0.22);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.26, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        src.connect(bp);
        bp.connect(ng);
        ng.connect(dest);
        src.start(now, 0.04, 0.25);
      }
      return;
    }

    const freqs = result === 'great' ? [784, 1046.5, 1318.5] : [659.25, 880];
    freqs.forEach((freq, i) => {
      const t = now + i * 0.04;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = result === 'great' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(result === 'great' ? 0.14 : 0.1, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.2);
    });

    // Crisp tape-tear texture underneath success
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(result === 'great' ? 2800 : 2100, now);
      bp.frequency.exponentialRampToValueAtTime(1200, now + 0.14);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.11, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(dest);
      src.start(now, 0.08, 0.18);
    }
  }

  public playStaminaExhausted(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastStaminaAt < 2200) return;
    this.lastStaminaAt = nowMs;

    const count = STAMINA_EXHAUSTED_KEYS.length;
    let idx = Math.floor(Math.random() * count);
    if (idx === this.lastStaminaIdx) {
      idx = (idx + 1 + Math.floor(Math.random() * (count - 1))) % count;
    }
    this.lastStaminaIdx = idx;
    if (this.playSample(STAMINA_EXHAUSTED_KEYS[idx], 0.65, 0.97 + Math.random() * 0.06)) {
      return;
    }

    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    // Soft horror out-of-breath double exhale
    [0, 0.34].forEach((offset, idx) => {
      const t = now + offset;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer!;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(idx === 0 ? 780 : 620, t);
      bp.frequency.exponentialRampToValueAtTime(340, t + 0.24);
      bp.Q.value = 2.0;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.12 : 0.09, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(t, 0.12 + idx * 0.2, 0.28);
    });
  }

  public updateTension(threatLevel: number, chasing: boolean): void {
    const ctx = this.ready();
    if (!ctx) {
      if (this.ctx && this.heartbeatGain) {
        this.heartbeatGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
      }
      return;
    }
    const now = ctx.currentTime;

    if (this.heartbeatSrc && this.heartbeatGain) {
      const targetVol =
        threatLevel < 0.08 ? 0 : Math.min(0.62, threatLevel * (chasing ? 0.62 : 0.42));
      this.heartbeatGain.gain.setTargetAtTime(targetVol, now, 0.18);
      this.heartbeatSrc.playbackRate.setTargetAtTime(chasing ? 1.24 : 0.94 + threatLevel * 0.2, now, 0.25);
      return;
    }

    if (threatLevel < 0.08) return;

    const interval = chasing ? 0.34 : 0.95 - threatLevel * 0.52;
    if (now - this.lastHeartbeat >= Math.max(0.28, interval)) {
      this.lastHeartbeat = now;
      this.triggerBeat(ctx, now, 0.09 + threatLevel * 0.2);
      this.triggerBeat(ctx, now + 0.13, 0.055 + threatLevel * 0.12);
    }

    if (chasing && this.noiseBuffer && now - this.lastScrape >= 0.72) {
      this.lastScrape = now;
      const dest = this.out();
      if (!dest) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2800, now);
      filter.frequency.linearRampToValueAtTime(4100, now + 0.25);
      filter.Q.value = 14;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.04 + threatLevel * 0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      src.connect(filter);
      filter.connect(g);
      g.connect(dest);
      src.start(now, 0.3, 0.32);
    }
  }

  private triggerBeat(ctx: AudioContext, start: number, volume: number): void {
    const dest = this.out();
    if (!dest) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(72, start);
    osc.frequency.exponentialRampToValueAtTime(34, start + 0.11);
    g.gain.setValueAtTime(volume, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
    osc.connect(g);
    g.connect(dest);
    osc.start(start);
    osc.stop(start + 0.15);
  }

  public playJumpscare(killerId: EnemyId = 'circle'): void {
    this.stopLoops();

    const rate =
      killerId === 'circle'
        ? 0.88
        : killerId === 'bloomie'
          ? 1.18
          : killerId === 'thavel'
            ? 1.04
            : killerId === 'claire'
              ? 0.78
              : 0.94;
    const playedBase = this.playSample('jumpscare', 0.82, rate);

    if (killerId === 'circle') {
      // Heavy compass slam impact after 0.32s windup + low heavy step
      this.playSample('circle_step_1', 0.85, 0.72, 0, undefined, 0.32);
    } else if (killerId === 'thavel') {
      // Ferocious wendigo claw rip at 0.25s
      this.playSample('thavel_claws', 0.92, 1.08, 0, undefined, 0.24);
    } else if (killerId === 'bloomie') {
      // Rapid double box-cutter slash!
      this.playSample('bloomie_cutter', 0.82, 1.25, 0, undefined, 0.14);
      this.playSample('bloomie_cutter', 0.86, 1.38, 0, undefined, 0.48);
    } else if (killerId === 'grace') {
      this.playSample('grace_heels', 0.75, 0.85);
    } else if (killerId === 'claire') {
      this.playSample('thavel_claws', 0.88, 0.82, 0, undefined, 0.12);
      this.playClaireTransformRumble();
    }

    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Teacher-specific procedural stinger layer
    if (killerId === 'circle') {
      // Sub-boom + metallic dissonant compass slam at t+0.34s
      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(110, now + 0.32);
      sub.frequency.exponentialRampToValueAtTime(28, now + 0.95);
      subG.gain.setValueAtTime(0.001, now);
      subG.gain.setValueAtTime(0.55, now + 0.32);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
      sub.connect(subG);
      subG.connect(dest);
      sub.start(now + 0.32);
      sub.stop(now + 1.08);
    } else if (killerId === 'thavel') {
      // High wendigo screech + claw rip sweep
      const shriek = ctx.createOscillator();
      const shG = ctx.createGain();
      shriek.type = 'sawtooth';
      shriek.frequency.setValueAtTime(640, now + 0.15);
      shriek.frequency.exponentialRampToValueAtTime(1380, now + 0.38);
      shriek.frequency.exponentialRampToValueAtTime(340, now + 1.05);
      shG.gain.setValueAtTime(0.001, now);
      shG.gain.setValueAtTime(0.24, now + 0.16);
      shG.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
      shriek.connect(shG);
      shG.connect(dest);
      shriek.start(now + 0.15);
      shriek.stop(now + 1.12);
    } else if (killerId === 'bloomie') {
      // Dual metallic razor swishes at 0.15s and 0.49s
      [0.15, 0.49].forEach((offset) => {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer!;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2600, now + offset);
        bp.frequency.exponentialRampToValueAtTime(5200, now + offset + 0.14);
        bp.Q.value = 3.5;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.32, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
        src.connect(bp);
        bp.connect(g);
        g.connect(dest);
        src.start(now + offset, 0, 0.2);
      });
    }

    if (!playedBase) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(killerId === 'bloomie' ? 2100 : 1400, now);
      filter.frequency.exponentialRampToValueAtTime(4800, now + 0.18);
      filter.Q.value = 1.8;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(now, 0, 0.88);
    }
  }

  public playPaperToss(): void {
    if (this.playSample('paper_throw', 0.55, 0.96 + Math.random() * 0.08)) return;

    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.09);
    filter.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now, 0.25, 0.13);
  }

  public playPaperBounce(): void {
    if (this.playSample('paper_throw', 0.45, 0.78)) return;

    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1750, now);
    filter.frequency.exponentialRampToValueAtTime(620, now + 0.16);
    filter.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now, Math.random() * 0.4, 0.22);
  }

  public playCctvSwitch(): void {
    if (this.playSample('cctv_switch', 0.5, 0.98 + Math.random() * 0.04)) return;

    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1350, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.032);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playCctvPing(): void {
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    [880, 1318.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      gain.gain.setValueAtTime(0.11, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16 + idx * 0.06);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + idx * 0.06);
      osc.stop(now + 0.19 + idx * 0.06);
    });
  }

  public playTeacherAlert(): void {
    if (this.playSample('intercom_beep', 0.65, 1.0)) return;

    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    [220, 207.65, 110].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.7 + idx * 0.08);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      g.gain.setValueAtTime(0.09, now + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.75 + idx * 0.08);
      osc.connect(lp);
      lp.connect(g);
      g.connect(dest);
      osc.start(now + idx * 0.08);
      osc.stop(now + 0.8 + idx * 0.08);
    });
  }

  public playQuizCorrect(): void {
    if (this.playSample('correct_answer', 0.72, 1.0)) return;

    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      g.gain.setValueAtTime(0.09, now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18 + idx * 0.055);
      osc.connect(g);
      g.connect(dest);
      osc.start(now + idx * 0.055);
      osc.stop(now + 0.22 + idx * 0.055);
    });
  }

  public playQuizFailAlarm(): void {
    const playedWrong = this.playSample('wrong_answer', 0.88, 1.0);
    if (playedWrong) {
      this.playSample('intercom_beep', 0.42, 0.96, 0, undefined, 0.18);
      return;
    }

    this.playSample('intercom_beep', 0.88, 0.96);

    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;

    // Rapid metallic school bell ring (clapper strikes)
    for (let i = 0; i < 10; i++) {
      const t = now + i * 0.075;
      [1180, 1485, 2240].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 2 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        const amp = idx === 0 ? 0.14 : idx === 1 ? 0.11 : 0.055;
        g.gain.setValueAtTime(amp, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
        osc.connect(g);
        g.connect(dest);
        osc.start(t);
        osc.stop(t + 0.1);
      });
    }

    // Harsh intercom PA buzz undertone
    const buzz = ctx.createOscillator();
    const buzzFilter = ctx.createBiquadFilter();
    const buzzGain = ctx.createGain();
    buzz.type = 'sawtooth';
    buzz.frequency.setValueAtTime(196, now);
    buzz.frequency.exponentialRampToValueAtTime(142, now + 0.72);
    buzzFilter.type = 'lowpass';
    buzzFilter.frequency.value = 1150;
    buzzGain.gain.setValueAtTime(0.14, now);
    buzzGain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    buzz.connect(buzzFilter);
    buzzFilter.connect(buzzGain);
    buzzGain.connect(dest);
    buzz.start(now);
    buzz.stop(now + 0.8);
  }

  public playQuizTick(): void {
    this.quizTickFlip = !this.quizTickFlip;
    const key: SfxKey = this.quizTickFlip ? 'quiz_tick_1' : 'quiz_tick_2';
    if (this.playSample(key, 0.42, 0.98 + Math.random() * 0.04)) return;

    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1020, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.032);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.046);
  }

  public playQuizFailSubject(subject: 'math' | 'science' | 'literature'): void {
    const key: SfxKey =
      subject === 'math'
        ? 'quiz_fail_math'
        : subject === 'science'
          ? 'quiz_fail_science'
          : 'quiz_fail_literature';
    if (subject === 'math') {
      this.playCircleVoice('fail_math', 5, 0.16);
    }
    if (this.playSample(key, 0.76, 1.0)) return;

    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) {
      this.playQuizFailAlarm();
      return;
    }
    const now = ctx.currentTime;

    if (subject === 'math') {
      // Sharp metallic compass screech scratching chalkboard/paper
      const carrier = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      carrier.type = 'sawtooth';
      carrier.frequency.setValueAtTime(2950, now);
      carrier.frequency.exponentialRampToValueAtTime(1280, now + 0.34);
      carrier.frequency.exponentialRampToValueAtTime(2350, now + 0.54);
      mod.type = 'triangle';
      mod.frequency.setValueAtTime(42, now);
      modGain.gain.setValueAtTime(210, now);
      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400, now);
      bp.Q.value = 3.8;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      carrier.connect(bp);
      bp.connect(g);
      g.connect(dest);
      carrier.start(now);
      mod.start(now);
      carrier.stop(now + 0.65);
      mod.stop(now + 0.65);

      // Sharp metal snap overtone
      const snap = ctx.createOscillator();
      const snapG = ctx.createGain();
      snap.type = 'square';
      snap.frequency.setValueAtTime(460, now);
      snap.frequency.exponentialRampToValueAtTime(140, now + 0.14);
      snapG.gain.setValueAtTime(0.11, now);
      snapG.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      snap.connect(snapG);
      snapG.connect(dest);
      snap.start(now);
      snap.stop(now + 0.18);
      return;
    }

    if (subject === 'science') {
      // Loud boiling test-tube hiss & chemical spill splatter
      const len = Math.floor(ctx.sampleRate * 0.85);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2600, now);
      bp.frequency.exponentialRampToValueAtTime(6200, now + 0.18);
      bp.frequency.exponentialRampToValueAtTime(1750, now + 0.8);
      bp.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.32, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.84);
      noise.connect(bp);
      bp.connect(g);
      g.connect(dest);
      noise.start(now);
      noise.stop(now + 0.85);

      // Fizzy bubble pops
      [0.06, 0.16, 0.25, 0.37, 0.48].forEach((offset, i) => {
        const pop = ctx.createOscillator();
        const pg = ctx.createGain();
        pop.type = 'sine';
        const f = 520 + (i % 3) * 240;
        pop.frequency.setValueAtTime(f, now + offset);
        pop.frequency.exponentialRampToValueAtTime(f * 2.2, now + offset + 0.05);
        pg.gain.setValueAtTime(0.08, now + offset);
        pg.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
        pop.connect(pg);
        pg.connect(dest);
        pop.start(now + offset);
        pop.stop(now + offset + 0.065);
      });
      return;
    }

    // Literature: crisp multi-burst paper crunch / rip
    const bursts = [
      { t: 0.0, dur: 0.11, freq: 1900, gain: 0.28 },
      { t: 0.09, dur: 0.16, freq: 2700, gain: 0.32 },
      { t: 0.24, dur: 0.13, freq: 1450, gain: 0.24 },
      { t: 0.36, dur: 0.21, freq: 3100, gain: 0.28 },
    ];
    for (const b of bursts) {
      const len = Math.floor(ctx.sampleRate * b.dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        // Slightly crackly envelope for paper fibers tearing
        const mod = (i % 27 < 9 ? 1.35 : 0.65);
        data[i] = (Math.random() * 2 - 1) * mod;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(b.freq, now + b.t);
      hp.Q.value = 1.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + b.t);
      g.gain.linearRampToValueAtTime(b.gain, now + b.t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, now + b.t + b.dur);
      src.connect(hp);
      hp.connect(g);
      g.connect(dest);
      src.start(now + b.t);
      src.stop(now + b.t + b.dur + 0.01);
    }
    const slap = ctx.createOscillator();
    const sg = ctx.createGain();
    slap.type = 'triangle';
    slap.frequency.setValueAtTime(160, now + 0.02);
    slap.frequency.exponentialRampToValueAtTime(62, now + 0.14);
    sg.gain.setValueAtTime(0.18, now + 0.02);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    slap.connect(sg);
    sg.connect(dest);
    slap.start(now + 0.02);
    slap.stop(now + 0.18);
  }

  public playOreoPickup(): void {
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.04);
      g.gain.setValueAtTime(0.09, now + idx * 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16 + idx * 0.04);
      osc.connect(g);
      g.connect(dest);
      osc.start(now + idx * 0.04);
      osc.stop(now + 0.18 + idx * 0.04);
    });
  }

  public playOreoMunch(): void {
    if (this.playCircleVoice('oreo', 2)) return;

    this.playSample('correct_answer', 0.45, 0.84);
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    // Playful 4-crunch Oreo biscuit munch sequence
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.22;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1650 + i * 160, t);
      bp.Q.value = 1.9;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(t, (i * 0.19) % 0.6, 0.14);
    }
  }

  public playPowerOutage(): void {
    if (this.playSample('power_outage', 0.75, 1.0)) return;
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Breaker switch clunk
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 480;
    bp.Q.value = 2.5;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.32, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(dest);
    src.start(now, 0.1, 0.16);

    // Fluorescent power-down drop hum
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.72);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 620;
    og.gain.setValueAtTime(0.2, now + 0.04);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
    osc.connect(lp);
    lp.connect(og);
    og.connect(dest);
    osc.start(now + 0.04);
    osc.stop(now + 0.78);
  }

  public playDoorLockSlam(distance = 0): void {
    const att = Math.pow(Math.max(0.12, Math.min(1, 1 - distance / 18)), 1.2);
    if (this.playSample('door_lock', 0.72 * att, 0.96)) return;
    this.playSample('doors_close', 0.68 * att, 0.88);
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    // Heavy metallic deadbolt latch snap right after door slam
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.16);
    g.gain.setValueAtTime(0.14 * att, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g);
    g.connect(dest);
    osc.start(now + 0.08);
    osc.stop(now + 0.21);
  }

  public playCctvStaticGlitch(): void {
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2400, now);
    hp.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(hp);
    hp.connect(g);
    g.connect(dest);
    src.start(now, Math.random() * 0.4, 0.26);
  }

  public playDecoySound(kind: 'exam' | 'steps', distance: number): void {
    const att = Math.pow(Math.max(0.12, Math.min(1, 1 - distance / 19)), 1.25);
    if (kind === 'exam') {
      const key: SfxKey = Math.random() < 0.5 ? 'exam_pickup_1' : 'exam_pickup_2';
      if (this.playSample(key, 0.48 * att, 0.96 + Math.random() * 0.08)) return;
      this.playPaperBounce();
      return;
    }
    // Decoy hurried footsteps off in the corridor to bait hiding players
    const key: SfxKey = Math.random() < 0.5 ? 'circle_step_1' : 'circle_step_2';
    this.playSample(key, 0.44 * att, 1.05, 0, undefined, 0);
    this.playSample(key === 'circle_step_1' ? 'circle_step_2' : 'circle_step_1', 0.36 * att, 1.08, 0, undefined, 0.24);
  }

  public playClaireDoorChime(): void {
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 987.77, 1318.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.075);
      g.gain.setValueAtTime(0.001, now + idx * 0.075);
      g.gain.linearRampToValueAtTime(0.085, now + idx * 0.075 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.65);
      osc.connect(g);
      g.connect(dest);
      osc.start(now + idx * 0.075);
      osc.stop(now + idx * 0.075 + 0.7);
    });
  }

  public playClaireVoiceBlip(isDemon: boolean): void {
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const count = isDemon ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const t = now + i * (isDemon ? 0.085 : 0.07);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = isDemon ? 'sawtooth' : 'triangle';
      const base = isDemon ? 145 + Math.random() * 55 : 440 + Math.random() * 140;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * (isDemon ? 0.68 : 1.12), t + 0.08);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = isDemon ? 880 : 1900;
      g.gain.setValueAtTime(isDemon ? 0.085 : 0.055, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(lp);
      lp.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.11);
    }
  }

  public playClaireTransformRumble(): void {
    if (this.playSample('claire_transform', 0.8, 1.0)) return;
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(130, now);
    sub.frequency.exponentialRampToValueAtTime(30, now + 1.35);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(640, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + 1.3);
    sg.gain.setValueAtTime(0.28, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
    sub.connect(lp);
    lp.connect(sg);
    sg.connect(dest);
    sub.start(now);
    sub.stop(now + 1.5);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(900, now);
    bp.frequency.exponentialRampToValueAtTime(3200, now + 0.65);
    bp.Q.value = 2.0;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.24, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(dest);
    src.start(now, 0.1, 1.0);
  }

  public playClaireWarpWhoosh(): void {
    if (this.playSample('claire_warp', 0.72, 1.0)) return;
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(360, now);
    bp.frequency.exponentialRampToValueAtTime(2200, now + 0.45);
    bp.frequency.exponentialRampToValueAtTime(220, now + 1.05);
    bp.Q.value = 2.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(now, 0, 1.15);
  }

  public playDoorLock(): void {
    if (this.playSample('door_lock', 0.74, 1.0)) return;
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    // Heavy slam + metallic deadbolt click
    const thud = ctx.createOscillator();
    const tg = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(140, now);
    thud.frequency.exponentialRampToValueAtTime(38, now + 0.18);
    tg.gain.setValueAtTime(0.32, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    thud.connect(tg);
    tg.connect(dest);
    thud.start(now);
    thud.stop(now + 0.24);

    const clack = ctx.createOscillator();
    const cg = ctx.createGain();
    clack.type = 'square';
    clack.frequency.setValueAtTime(620, now + 0.12);
    clack.frequency.exponentialRampToValueAtTime(240, now + 0.2);
    cg.gain.setValueAtTime(0.14, now + 0.12);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    clack.connect(cg);
    cg.connect(dest);
    clack.start(now + 0.12);
    clack.stop(now + 0.24);
  }

  public playKeyPickup(): void {
    if (this.playSample('key_pickup', 0.68, 1.0)) return;
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    [987.77, 1318.51, 1567.98].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playDoorUnlock(): void {
    if (this.playSample('door_unlock', 0.74, 1.0)) return;
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    // Crisp lock turn + triumphant latch pop
    const click = ctx.createOscillator();
    const cg = ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(840, now);
    click.frequency.exponentialRampToValueAtTime(1280, now + 0.09);
    cg.gain.setValueAtTime(0.12, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    click.connect(cg);
    cg.connect(dest);
    click.start(now);
    click.stop(now + 0.13);

    const chime = ctx.createOscillator();
    const chg = ctx.createGain();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(523.25, now + 0.09);
    chime.frequency.setValueAtTime(659.25, now + 0.17);
    chg.gain.setValueAtTime(0.16, now + 0.09);
    chg.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    chime.connect(chg);
    chg.connect(dest);
    chime.start(now + 0.09);
    chime.stop(now + 0.44);
  }

  public playSchoolBell(): void {
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    // Metallic vintage school bell ring burst (two quick chimes)
    for (let ring = 0; ring < 2; ring++) {
      const start = now + ring * 0.42;
      for (let hit = 0; hit < 6; hit++) {
        const t = start + hit * 0.058;
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        overtone.type = 'sine';
        osc.frequency.setValueAtTime(1480, t);
        overtone.frequency.setValueAtTime(2960 * 1.03, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.16, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(g);
        overtone.connect(g);
        g.connect(dest);
        osc.start(t);
        overtone.start(t);
        osc.stop(t + 0.15);
        overtone.stop(t + 0.15);
      }
    }
  }

  public playChalkSmokePop(): void {
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    // Soft hollow canister pop + airy chalk dust hiss
    const pop = ctx.createOscillator();
    const pg = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(210, now);
    pop.frequency.exponentialRampToValueAtTime(55, now + 0.16);
    pg.gain.setValueAtTime(0.28, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    pop.connect(pg);
    pg.connect(dest);
    pop.start(now);
    pop.stop(now + 0.2);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 1.1);
    bp.Q.value = 0.7;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.24, now + 0.04);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(dest);
    src.start(now, 0, 1.2);
  }

  public playBreakerReset(): void {
    const ctx = this.ready();
    const dest = this.out();
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    // Heavy clunk lever switch + fluorescent power hum rise
    const clunk = ctx.createOscillator();
    const cg = ctx.createGain();
    clunk.type = 'square';
    clunk.frequency.setValueAtTime(280, now);
    clunk.frequency.exponentialRampToValueAtTime(92, now + 0.09);
    cg.gain.setValueAtTime(0.2, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    clunk.connect(cg);
    cg.connect(dest);
    clunk.start(now);
    clunk.stop(now + 0.12);

    const hum = ctx.createOscillator();
    const hg = ctx.createGain();
    hum.type = 'sawtooth';
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(480, now + 0.08);
    hum.frequency.setValueAtTime(120, now + 0.08);
    hum.frequency.exponentialRampToValueAtTime(240, now + 0.36);
    hg.gain.setValueAtTime(0.001, now + 0.08);
    hg.gain.linearRampToValueAtTime(0.11, now + 0.16);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    hum.connect(lp);
    lp.connect(hg);
    hg.connect(dest);
    hum.start(now + 0.08);
    hum.stop(now + 0.58);
  }

  public dispose(): void {
    this.stopLoops();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.menuMusicSrc = null;
      this.menuMusicGain = null;
      this.ambienceSrc = null;
      this.ambienceGain = null;
      this.heartbeatSrc = null;
      this.heartbeatGain = null;
      this.carriedScreamSrc = null;
      this.carriedScreamGain = null;
      this.emoteTrackSrc = null;
      this.emoteTrackGain = null;
    }
  }
}

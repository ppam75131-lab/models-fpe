import type { ClairePoseMood } from './claireRoomZones.ts';

export interface ClaireDialogueLine {
  speech: string;
  thought: string;
  mood: ClairePoseMood;
  eye: string;
  mouth: string;
  duration: number;
}

export interface ClaireObservation {
  dt: number;
  isDemon: boolean;
  playerCountInRoom: number;
  hasReturnedBefore: boolean;
  timeInRoom: number;
  maxTime: number;
  playerDist: number;
  playerSprinting: boolean;
  playerCrouching: boolean;
  flashlightOn: boolean;
  flashlightJustToggled: boolean;
  playerShiningAtClaire: boolean;
  playerLookingAtClaire: boolean;
  playerNearDoor: boolean;
  playerHasOreo: boolean;
  examsCollected: number;
  demonSeesPlayer: boolean;
  isTransforming: boolean;
}

export const CLAIRE_MAX_STAY_SECONDS = 32;

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

const ENTER_FIRST: readonly ClaireDialogueLine[] = [
  {
    speech: 'Ой! Наконец-то гости… Я так давно никого не видела за зелёной дверью.',
    thought: 'Интересно, надолго ли он здесь? Лишь бы не убежал сразу.',
    mood: 'playful',
    eye: 'happy',
    mouth: 'happyMouth',
    duration: 4.8,
  },
  {
    speech: 'Добро пожаловать на мой луг! Тихо, правда? Только не задерживайся надолго…',
    thought: 'Пахнет мелом и школьной пылью. И всё равно… он такой тёплый.',
    mood: 'curious',
    eye: 'open',
    mouth: 'smile',
    duration: 4.8,
  },
];

const ENTER_RETURN: readonly ClaireDialogueLine[] = [
  {
    speech: 'Ты… снова вернулся? Ха, смело.',
    thought: 'Он ушёл прошлый раз, но не смог обо мне забыть.',
    mood: 'playful',
    eye: 'squint',
    mouth: 'triHappy',
    duration: 4.2,
  },
  {
    speech: 'Опять заглянул? Надеюсь, в этот раз ты знаешь, когда пора уходить.',
    thought: 'Моё терпение ещё не остыло с прошлого визита…',
    mood: 'wary',
    eye: 'altEye',
    mouth: 'frown',
    duration: 4.2,
  },
];

const ENTER_TWO_PLAYERS: readonly ClaireDialogueLine[] = [
  {
    speech: 'Ого, вас сразу двое? Как весело…',
    thought: 'Два голоса в тишине. Кто из них останется со мной дольше?',
    mood: 'playful',
    eye: 'happy2',
    mouth: 'happyYap',
    duration: 4.6,
  },
];

const FLASHLIGHT_FACE: readonly ClaireDialogueLine[] = [
  {
    speech: 'Эй! Убери фонарик от моего лица. Здесь и так светло.',
    thought: 'Этот резкий свет раздражает. Ненавижу, когда на меня так смотрят.',
    mood: 'annoyed',
    eye: 'squint2',
    mouth: 'grunt',
    duration: 3.6,
  },
  {
    speech: 'Выключи его. Пожалуйста.',
    thought: 'Ещё раз посветит в глаза — и улыбаться я перестану.',
    mood: 'wary',
    eye: 'angry',
    mouth: 'frown2',
    duration: 3.4,
  },
];

const FLASHLIGHT_FLICKER: readonly ClaireDialogueLine[] = [
  {
    speech: 'Прекрати щёлкать! Это не смешно.',
    thought: 'Щёлк… щёлк… будто в голове что-то трещит.',
    mood: 'annoyed',
    eye: 'squint',
    mouth: 'ugh',
    duration: 3.2,
  },
];

const PLAYER_SPRINTING: readonly ClaireDialogueLine[] = [
  {
    speech: 'Не бегай по моим цветам! Ты их помнёшь.',
    thought: 'Зачем так спешить? Здесь никто тебя не гонит… пока.',
    mood: 'wary',
    eye: 'surprise',
    mouth: 'oh',
    duration: 3.6,
  },
  {
    speech: 'Остановись на минутку, поговори со мной.',
    thought: 'Если он просто пробежит мимо, я очень расстроюсь.',
    mood: 'annoyed',
    eye: 'worry',
    mouth: 'frown',
    duration: 3.6,
  },
];

const PLAYER_CROUCHING: readonly ClaireDialogueLine[] = [
  {
    speech: 'Чего ты пригибаешься? От кого прячешься?',
    thought: 'Здесь только я. Неужели… он боится меня?',
    mood: 'curious',
    eye: 'altEye',
    mouth: 'ohNo',
    duration: 3.8,
  },
];

const PLAYER_VERY_CLOSE: readonly ClaireDialogueLine[] = [
  {
    speech: 'Ой… слишком близко. Тебя не учили вежливости?',
    thought: 'Я слышу, как быстро бьётся его сердце.',
    mood: 'wary',
    eye: 'surprise2',
    mouth: 'O',
    duration: 3.6,
  },
  {
    speech: 'Любуешься моей короной? Ну-ну…',
    thought: 'Не смотри так пристально. Под кожей уже просыпается кое-что другое.',
    mood: 'playful',
    eye: 'happy3',
    mouth: 'smile',
    duration: 3.8,
  },
];

const REACT_OREO: readonly ClaireDialogueLine[] = [
  {
    speech: 'У тебя с собой Oreo? Хе-хе, это же для Miss Circle…',
    thought: 'Они все пытаются откупиться от чудовищ печеньем. А от меня не откупишься.',
    mood: 'playful',
    eye: 'squint',
    mouth: 'happyClosed',
    duration: 4.2,
  },
];

const REACT_EXAMS: readonly ClaireDialogueLine[] = [
  {
    speech: 'Ты всё ещё таскаешь эти дурацкие экзамены? Брось их здесь.',
    thought: 'Зачем ему оценки, если можно остаться в тихом небе навсегда?',
    mood: 'curious',
    eye: 'default',
    mouth: 'ah',
    duration: 4.2,
  },
];

const NEAR_DOOR_EARLY: readonly ClaireDialogueLine[] = [
  {
    speech: 'Уже к двери тянешься? Побудь ещё чуть-чуть…',
    thought: 'Да, иди. Если успеешь.',
    mood: 'wary',
    eye: 'sad',
    mouth: 'frown',
    duration: 3.6,
  },
];

const IDLE_MUSINGS: readonly ClaireDialogueLine[] = [
  {
    speech: 'Смотри, какие здесь цветы. Красивее, чем те школьные стены, да?',
    thought: 'Я старалась держать небо светлым… Но с каждым часом всё тяжелее.',
    mood: 'calm',
    eye: 'default',
    mouth: 'smile',
    duration: 4.2,
  },
  {
    speech: 'Знаешь, иногда мне снится, что трава здесь совсем другого цвета…',
    thought: 'Красная. Тёплая. Скользкая под ногами.',
    mood: 'curious',
    eye: 'scaredbaggy',
    mouth: 'box',
    duration: 4.4,
  },
];

const WARN_HALF: readonly ClaireDialogueLine[] = [
  {
    speech: 'Ты уже довольно долго здесь. Правда не боишься опоздать?',
    thought: 'Я пытаюсь держать себя в руках. Небо уже начинает давить на виски.',
    mood: 'wary',
    eye: 'worry',
    mouth: 'frown2',
    duration: 4.0,
  },
];

const WARN_LATE: readonly ClaireDialogueLine[] = [
  {
    speech: 'Уходи. Серьёзно… сейчас же открывай зелёную дверь.',
    thought: 'Пожалуйста, уйди… Она уже скребётся изнутри.',
    mood: 'annoyed',
    eye: 'demonAnnoyed',
    mouth: 'grr',
    duration: 3.8,
  },
];

const WARN_CRITICAL: readonly ClaireDialogueLine[] = [
  {
    speech: 'ПОЗДНО ДУМАТЬ. ТЫ САМ ЗАХОТЕЛ ОСТАТЬСЯ!',
    thought: 'Тише… наконец-то. Я так долго ждала эту игру.',
    mood: 'transforming',
    eye: 'slit',
    mouth: 'sharpTeeth',
    duration: 3.4,
  },
];

const TRANSFORM_LINE: ClaireDialogueLine = {
  speech: 'ВРЕМЯ ВЫШЛО. ДОБРО ПОЖАЛОВАТЬ В НАСТОЯЩУЮ КОМНАТУ!',
  thought: 'Улыбайся, корона моя. Мы больше никуда не торопимся.',
  mood: 'transforming',
  eye: 'demonGlee',
  mouth: 'scream',
  duration: 3.8,
};

const DEMON_SPOTTED: readonly ClaireDialogueLine[] = [
  {
    speech: 'А вот и ты! БЕГИ БЫСТРЕЕ!',
    thought: 'Слышишь хруст сухих веток? Это я рядом.',
    mood: 'demon_hunt',
    eye: 'demonGlee',
    mouth: 'sharpTeethDrool',
    duration: 3.4,
  },
  {
    speech: 'Я же говорила не задерживаться! ХА-ХА-ХА!',
    thought: 'Этот луг всегда был красным. Ты просто не хотел видеть.',
    mood: 'demon_hunt',
    eye: 'demonAngry',
    mouth: 'yellDrool',
    duration: 3.4,
  },
  {
    speech: 'Не оборачивайся, а то споткнёшься… прямо в мои объятия!',
    thought: 'Не отпускай его. Ни за что.',
    mood: 'demon_hunt',
    eye: 'demon',
    mouth: 'sharpTeeth',
    duration: 3.6,
  },
];

const DEMON_NEAR_DOOR: readonly ClaireDialogueLine[] = [
  {
    speech: 'ДУМАЕШЬ, ДВЕРЬ ТЕБЯ СПАСЁТ?!',
    thought: 'Быстрее! Перехватить у порога!',
    mood: 'demon_hunt',
    eye: 'demonSurprise',
    mouth: 'scream2',
    duration: 3.2,
  },
];

const DEMON_SEARCH: readonly ClaireDialogueLine[] = [
  {
    speech: 'Куда ты спрятался? Трава всё помнит…',
    thought: 'Шёпот за деревьями. Он где-то рядом.',
    mood: 'demon_search',
    eye: 'slit',
    mouth: 'grunt2',
    duration: 3.6,
  },
];

export class ClairePersonalityAI {
  public mood: ClairePoseMood = 'calm';
  public eye = 'default';
  public mouth = 'smile';
  public speech: string | null = null;
  public thought: string | null = null;

  private lineTimer = 0;
  private cooldown = 0;
  private warnStage = 0;
  private flickerCount = 0;
  private flickerDecay = 0;
  private reactedOreo = false;
  private reactedExams = false;
  private reactedClose = false;
  private reactedDoor = false;
  private reactedSprint = false;
  private reactedCrouch = false;
  private reactedLight = false;
  private idleTimer = 7.5;
  private demonTalkTimer = 1.6;
  private enteredOnce = false;
  private didTransformLine = false;

  public reset(keepHistory = true): void {
    this.mood = 'calm';
    this.eye = 'default';
    this.mouth = 'smile';
    this.speech = null;
    this.thought = null;
    this.lineTimer = 0;
    this.cooldown = 0;
    this.warnStage = 0;
    this.flickerCount = 0;
    this.flickerDecay = 0;
    this.reactedOreo = false;
    this.reactedExams = false;
    this.reactedClose = false;
    this.reactedDoor = false;
    this.reactedSprint = false;
    this.reactedCrouch = false;
    this.reactedLight = false;
    this.idleTimer = 7.5;
    this.demonTalkTimer = 1.2;
    this.didTransformLine = false;
    if (!keepHistory) this.enteredOnce = false;
  }

  public onPlayerEnter(twoPlayers: boolean): boolean {
    const returning = this.enteredOnce;
    this.enteredOnce = true;
    this.reset(true);
    const line = twoPlayers
      ? pick(ENTER_TWO_PLAYERS)
      : returning
        ? pick(ENTER_RETURN)
        : pick(ENTER_FIRST);
    this.speak(line, true);
    return true;
  }

  public onTransformStart(): void {
    if (this.didTransformLine) return;
    this.didTransformLine = true;
    this.speak(TRANSFORM_LINE, true);
  }

  private speak(line: ClaireDialogueLine, force = false): boolean {
    if (!force && this.cooldown > 0) return false;
    this.speech = line.speech;
    this.thought = line.thought;
    this.mood = line.mood;
    this.eye = line.eye;
    this.mouth = line.mouth;
    this.lineTimer = line.duration;
    this.cooldown = force ? 1.8 : 4.2;
    return true;
  }

  /** Returns true when Claire starts speaking a brand new line (triggers subtle voice blip SFX) */
  public update(obs: ClaireObservation): boolean {
    const dt = Math.min(0.05, Math.max(0, obs.dt));
    let spoke = false;

    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.lineTimer > 0) {
      this.lineTimer -= dt;
      if (this.lineTimer <= 0) {
        this.speech = null;
        this.thought = null;
      }
    }

    if (obs.isTransforming) {
      if (!this.didTransformLine) {
        this.onTransformStart();
        return true;
      }
      this.mood = 'transforming';
      return false;
    }

    // Track flashlight flickering annoyance
    if (obs.flashlightJustToggled) {
      this.flickerCount++;
      this.flickerDecay = 3.2;
    } else if (this.flickerDecay > 0) {
      this.flickerDecay -= dt;
      if (this.flickerDecay <= 0) this.flickerCount = 0;
    }

    if (obs.isDemon) {
      this.demonTalkTimer -= dt;
      if (this.demonTalkTimer <= 0) {
        if (obs.playerNearDoor && obs.demonSeesPlayer) {
          spoke = this.speak(pick(DEMON_NEAR_DOOR), true);
        } else if (obs.demonSeesPlayer) {
          spoke = this.speak(pick(DEMON_SPOTTED), false);
        } else {
          spoke = this.speak(pick(DEMON_SEARCH), false);
        }
        this.demonTalkTimer = 5.4 + Math.random() * 2.5;
      }
      if (!this.speech) {
        this.mood = obs.demonSeesPlayer ? 'demon_hunt' : 'demon_search';
        this.eye = obs.demonSeesPlayer ? 'demonAngry' : 'slit';
        this.mouth = obs.demonSeesPlayer ? 'sharpTeeth' : 'grr';
      }
      return spoke;
    }

    // --- NEUTRAL PRINCESS CLAIRE REACTIONS ---
    const ratio = obs.maxTime > 0 ? obs.timeInRoom / obs.maxTime : 0;

    // 1. Urgent patience milestone warnings (always override calm banter)
    if (ratio >= 0.86 && this.warnStage < 3) {
      this.warnStage = 3;
      return this.speak(pick(WARN_CRITICAL), true);
    }
    if (ratio >= 0.68 && this.warnStage < 2) {
      this.warnStage = 2;
      return this.speak(pick(WARN_LATE), true);
    }
    if (ratio >= 0.45 && this.warnStage < 1) {
      this.warnStage = 1;
      return this.speak(pick(WARN_HALF), true);
    }

    // 2. Reactive environmental observations
    if (this.cooldown <= 0) {
      if (this.flickerCount >= 3) {
        this.flickerCount = 0;
        spoke = this.speak(pick(FLASHLIGHT_FLICKER));
      } else if (obs.playerShiningAtClaire && obs.flashlightOn && !this.reactedLight) {
        this.reactedLight = true;
        spoke = this.speak(pick(FLASHLIGHT_FACE));
      } else if (obs.playerDist < 2.9 && !this.reactedClose) {
        this.reactedClose = true;
        spoke = this.speak(pick(PLAYER_VERY_CLOSE));
      } else if (obs.playerSprinting && obs.playerDist < 20 && !this.reactedSprint) {
        this.reactedSprint = true;
        spoke = this.speak(pick(PLAYER_SPRINTING));
      } else if (obs.playerCrouching && obs.playerDist < 18 && !this.reactedCrouch) {
        this.reactedCrouch = true;
        spoke = this.speak(pick(PLAYER_CROUCHING));
      } else if (obs.playerHasOreo && obs.playerDist < 16 && !this.reactedOreo) {
        this.reactedOreo = true;
        spoke = this.speak(pick(REACT_OREO));
      } else if (obs.examsCollected > 0 && obs.playerDist < 15 && !this.reactedExams) {
        this.reactedExams = true;
        spoke = this.speak(pick(REACT_EXAMS));
      } else if (obs.playerNearDoor && obs.timeInRoom > 4 && ratio < 0.65 && !this.reactedDoor) {
        this.reactedDoor = true;
        spoke = this.speak(pick(NEAR_DOOR_EARLY));
      } else {
        this.idleTimer -= dt;
        if (this.idleTimer <= 0 && ratio < 0.65) {
          this.idleTimer = 8.5 + Math.random() * 4;
          spoke = this.speak(pick(IDLE_MUSINGS));
        }
      }
    }

    // Smooth resting expression mirroring patience level
    if (!this.speech) {
      if (ratio >= 0.72) {
        this.mood = 'annoyed';
        this.eye = 'demonAnnoyed';
        this.mouth = 'grr';
      } else if (ratio >= 0.45) {
        this.mood = 'wary';
        this.eye = 'worry';
        this.mouth = 'frown';
      } else if (obs.playerLookingAtClaire && obs.playerDist < 12) {
        this.mood = 'curious';
        this.eye = 'open';
        this.mouth = 'smile';
      } else {
        this.mood = 'calm';
        this.eye = 'default';
        this.mouth = 'smile';
      }
    }

    return spoke;
  }
}

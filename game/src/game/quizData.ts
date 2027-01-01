import type {
  ExamMiniGameKind,
  ExamMiniGamePayload,
  ExamQuizSubmission,
  ExamSubject,
  QuizPageCondition,
} from './types.ts';

export const EXAM_QUIZ_DURATION = 14.0;
export const EXAM_QUIZ_RETRY_COOLDOWN = 2.5;
export const EXAM_QUIZ_FAIL_FLASH_DURATION = 0.72;

export const SUBJECT_MINIGAME_KINDS: Record<ExamSubject, readonly ExamMiniGameKind[]> = {
  math: ['math_find_error', 'math_compass_angle', 'math_compare_reflex'],
  science: ['science_pour_flask', 'science_connect_wires', 'science_balance_scale'],
  literature: ['lit_order_strips', 'lit_odd_word', 'lit_ink_blot'],
};

export interface GeneratedMiniGameSolution {
  errorLineIndex?: number;
  targetAngle?: number;
  tolerance?: number;
  comparison?: '<' | '=' | '>';
  targetMin?: number;
  targetMax?: number;
  correctPairKeys?: string[];
  targetWeight?: number;
  correctOrder?: number[];
  oddWordIndex?: number;
  missingLetter?: string;
}

export interface GeneratedMiniGame {
  miniGameKind: ExamMiniGameKind;
  pageCondition: QuizPageCondition;
  blotCorner: 'none' | 'top_right' | 'bottom_left';
  tiltDeg: number;
  maxTime: number;
  payload: ExamMiniGamePayload;
  solution: GeneratedMiniGameSolution;
  // Backwards-compatible summary fields
  question: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
}

function randInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickMiniGameKind(
  subject: ExamSubject,
  excludeKind?: ExamMiniGameKind | null,
): ExamMiniGameKind {
  const pool = SUBJECT_MINIGAME_KINDS[subject];
  const filtered = excludeKind ? pool.filter((k) => k !== excludeKind) : [...pool];
  return pick(filtered.length > 0 ? filtered : pool);
}

// =========================================================================
// MATH (Miss Circle) — Precision & Reflex
// =========================================================================

function genMathFindError(pageCondition: QuizPageCondition): GeneratedMiniGame {
  const variant = randInt(0, 2);
  let lines: string[] = [];
  let errorLineIndex = 1;

  if (variant === 0) {
    // Simple linear equation with one wrong line
    const x = randInt(3, 9);
    const k = randInt(2, 5);
    const b = randInt(2, 9);
    const rhs = k * x + b;
    const errChoice = randInt(1, 2);
    if (errChoice === 1) {
      lines = [
        `Дано: ${k}x + ${b} = ${rhs}`,
        `${k}x = ${rhs} + ${b}`, // wrong sign!
        `${k}x = ${rhs - b}`,
        `x = ${x}`,
      ];
      errorLineIndex = 1;
    } else {
      const wrongMid = rhs - b + pick([-2, -1, 2, 3]);
      lines = [
        `Дано: ${k}x + ${b} = ${rhs}`,
        `${k}x = ${rhs} − ${b}`,
        `${k}x = ${wrongMid}`, // wrong subtraction!
        `x = ${x}`,
      ];
      errorLineIndex = 2;
    }
  } else if (variant === 1) {
    // Order of operations mistake
    const a = randInt(2, 6);
    const b = randInt(2, 5);
    const c = randInt(2, 6);
    const prod = b * c;
    const ans = a + prod;
    const wrong = ans + pick([-3, -2, 2, 4]);
    const errLine = randInt(1, 2);
    if (errLine === 1) {
      lines = [
        `Пример: ${a} + ${b} × ${c}`,
        `= ${a + b} × ${c}`, // added before multiplying!
        `= ${a} + ${prod}`,
        `Ответ: ${ans}`,
      ];
      errorLineIndex = 1;
    } else {
      lines = [
        `Пример: ${a} + ${b} × ${c}`,
        `= ${a} + ${prod}`,
        `= ${wrong}`, // arithmetic slip!
        `Проверка: ${prod} + ${a} = ${ans}`,
      ];
      errorLineIndex = 2;
    }
  } else {
    // Subtraction / multiplication chain
    const a = randInt(12, 24);
    const b = randInt(4, 9);
    const diff = a - b;
    const mult = randInt(2, 3);
    const res = diff * mult;
    const wrongLine = randInt(1, 2);
    if (wrongLine === 1) {
      lines = [
        `Выражение: (${a} − ${b}) × ${mult}`,
        `= ${diff + pick([-2, 2, 3])} × ${mult}`,
        `= ${diff} × ${mult}`,
        `Итог: ${res}`,
      ];
      errorLineIndex = 1;
    } else {
      lines = [
        `Выражение: (${a} − ${b}) × ${mult}`,
        `= ${diff} × ${mult}`,
        `= ${res + pick([-3, -2, 2, 4])}`,
        `Обратно: ${res} ÷ ${mult} = ${diff}`,
      ];
      errorLineIndex = 2;
    }
  }

  return {
    miniGameKind: 'math_find_error',
    pageCondition,
    blotCorner: pageCondition === 2 ? pick(['top_right', 'bottom_left']) : 'none',
    tiltDeg: pageCondition === 0 ? 0 : pageCondition === 1 ? pick([-1.2, 1.3]) : pick([-2.2, 2.0]),
    maxTime: pageCondition >= 2 ? 12.0 : 14.0,
    payload: {
      kind: 'math_find_error',
      prompt: 'Кликни и зачеркни неверную строку!',
      lines,
    },
    solution: { errorLineIndex },
    question: lines[0],
    options: [lines[1], lines[2], lines[3]],
    correctIndex: Math.min(2, Math.max(0, errorLineIndex - 1)) as 0 | 1 | 2,
  };
}

function genMathCompassAngle(pageCondition: QuizPageCondition): GeneratedMiniGame {
  const angles = [45, 60, 90, 120, 135, 150] as const;
  const targetAngle = pick(angles);
  const tolerance = pageCondition === 0 ? 10 : pageCondition === 1 ? 8 : 7;

  return {
    miniGameKind: 'math_compass_angle',
    pageCondition,
    blotCorner: pageCondition === 2 ? 'top_right' : 'none',
    tiltDeg: pageCondition === 0 ? 0 : pageCondition === 1 ? pick([-1.0, 1.1]) : pick([-1.8, 1.7]),
    maxTime: pageCondition >= 2 ? 11.5 : 13.5,
    payload: {
      kind: 'math_compass_angle',
      prompt: `Поверни циркуль точно на ${targetAngle}°`,
      targetAngle,
      tolerance,
    },
    solution: { targetAngle, tolerance },
    question: `Угол циркуля: ${targetAngle}°`,
    options: ['45°', '90°', '120°'],
    correctIndex: 1,
  };
}

function makeShortExpr(targetVal?: number): { text: string; value: number } {
  if (targetVal !== undefined) {
    const style = randInt(0, 2);
    if (style === 0 && targetVal >= 6) {
      const a = randInt(2, targetVal - 3);
      return { text: `${a} + ${targetVal - a}`, value: targetVal };
    }
    if (style === 1) {
      const b = randInt(2, 8);
      return { text: `${targetVal + b} − ${b}`, value: targetVal };
    }
    if (targetVal % 2 === 0 && targetVal >= 4 && targetVal <= 18) {
      return { text: `2 × ${targetVal / 2}`, value: targetVal };
    }
    if (targetVal % 3 === 0 && targetVal >= 6 && targetVal <= 21) {
      return { text: `3 × ${targetVal / 3}`, value: targetVal };
    }
    const a = randInt(1, Math.max(1, targetVal - 1));
    return { text: `${a} + ${targetVal - a}`, value: targetVal };
  }
  const style = randInt(0, 2);
  if (style === 0) {
    const a = randInt(4, 13);
    const b = randInt(2, 9);
    return { text: `${a} + ${b}`, value: a + b };
  }
  if (style === 1) {
    const b = randInt(2, 7);
    const v = randInt(5, 16);
    return { text: `${v + b} − ${b}`, value: v };
  }
  const a = randInt(2, 5);
  const b = randInt(2, 5);
  return { text: `${a} × ${b}`, value: a * b };
}

function genMathCompareReflex(pageCondition: QuizPageCondition): GeneratedMiniGame {
  const roll = Math.random();
  let left = makeShortExpr();
  let right: { text: string; value: number };
  let cmp: '<' | '=' | '>';

  if (roll < 0.28) {
    right = makeShortExpr(left.value);
    if (right.text === left.text) {
      right = { text: `${left.value + 3} − 3`, value: left.value };
    }
    cmp = '=';
  } else if (roll < 0.64) {
    const delta = randInt(1, 4);
    right = makeShortExpr(left.value + delta);
    cmp = '<';
  } else {
    const delta = randInt(1, Math.min(4, Math.max(1, left.value - 2)));
    right = makeShortExpr(left.value - delta);
    cmp = '>';
  }

  return {
    miniGameKind: 'math_compare_reflex',
    pageCondition,
    blotCorner: pageCondition === 2 ? 'bottom_left' : 'none',
    tiltDeg: pageCondition === 0 ? 0 : pageCondition === 1 ? pick([-1.4, 1.4]) : pick([-2.4, 2.3]),
    maxTime: pageCondition >= 2 ? 6.2 : 7.5,
    payload: {
      kind: 'math_compare_reflex',
      prompt: 'Быстро выбери знак сравнения!',
      leftExpr: left.text,
      rightExpr: right.text,
    },
    solution: { comparison: cmp },
    question: `${left.text}  ?  ${right.text}`,
    options: ['<', '=', '>'],
    correctIndex: cmp === '<' ? 0 : cmp === '=' ? 1 : 2,
  };
}

// =========================================================================
// SCIENCE (Miss Bloomie) — Carefulness & Risk
// =========================================================================

function genSciencePourFlask(pageCondition: QuizPageCondition): GeneratedMiniGame {
  const bandW = pageCondition === 0 ? 18 : pageCondition === 1 ? 15 : 13;
  const minStart = randInt(48, 72);
  const targetMin = minStart;
  const targetMax = Math.min(89, targetMin + bandW);
  const fillSpeed = pageCondition === 0 ? 34 : pageCondition === 1 ? 40 : 45;

  return {
    miniGameKind: 'science_pour_flask',
    pageCondition,
    blotCorner: pageCondition === 2 ? 'top_right' : 'none',
    tiltDeg: pageCondition === 0 ? 0 : pageCondition === 1 ? pick([-1.0, 1.2]) : pick([-1.8, 1.9]),
    maxTime: pageCondition >= 2 ? 12.0 : 14.0,
    payload: {
      kind: 'science_pour_flask',
      prompt: 'Удерживай кнопку — налей реактив в зелёную зону!',
      targetMin,
      targetMax,
      fillSpeed,
    },
    solution: { targetMin, targetMax },
    question: `Уровень: ${targetMin}%–${targetMax}%`,
    options: ['Недолить', 'В норме', 'Перелить'],
    correctIndex: 1,
  };
}

const WIRE_COLORS: ReadonlyArray<{ key: string; label: string; color: string }> = [
  { key: 'red', label: 'A', color: '#dc2626' },
  { key: 'blue', label: 'B', color: '#2563eb' },
  { key: 'green', label: 'C', color: '#16a34a' },
  { key: 'amber', label: 'D', color: '#d97706' },
];

function genScienceConnectWires(pageCondition: QuizPageCondition): GeneratedMiniGame {
  // Always planar non-crossing straight-line solution across left & right columns
  // with slight vertical stagger so players must look closely at colors/letters!
  const pairCount = pageCondition >= 2 ? 4 : 3;
  const selectedSpecs = WIRE_COLORS.slice(0, pairCount);
  const orderedSpecs = shuffle(selectedSpecs);

  const ys = pairCount === 4 ? [18, 40, 62, 84] : [22, 50, 78];
  const jitterL = shuffle([-4, 0, 4, -2].slice(0, pairCount));
  const jitterR = shuffle([3, -3, 1, -1].slice(0, pairCount));

  // Right column preserves same top-to-bottom order so straight segments NEVER intersect,
  // while slight vertical offsets make it visually rich and authentic on grid paper.
  const nodes: Array<{ id: string; pairKey: string; label: string; color: string; x: number; y: number }> = [];
  for (let i = 0; i < pairCount; i++) {
    const sp = orderedSpecs[i];
    nodes.push({
      id: `L_${sp.key}`,
      pairKey: sp.key,
      label: sp.label,
      color: sp.color,
      x: 16 + (i % 2 === 0 ? 0 : 4),
      y: Math.max(12, Math.min(88, ys[i] + jitterL[i])),
    });
    nodes.push({
      id: `R_${sp.key}`,
      pairKey: sp.key,
      label: sp.label,
      color: sp.color,
      x: 84 - (i % 2 === 0 ? 2 : 0),
      y: Math.max(12, Math.min(88, ys[i] + jitterR[i])),
    });
  }

  return {
    miniGameKind: 'science_connect_wires',
    pageCondition,
    blotCorner: pageCondition === 2 ? 'bottom_left' : 'none',
    tiltDeg: pageCondition === 0 ? 0 : pageCondition === 1 ? pick([-1.2, 1.0]) : pick([-2.0, 1.8]),
    maxTime: pageCondition >= 2 ? 12.5 : 15.0,
    payload: {
      kind: 'science_connect_wires',
      prompt: 'Соедини пары точек карандашом без пересечений!',
      nodes,
    },
    solution: { correctPairKeys: orderedSpecs.map((s) => s.key) },
    question: `Схема: ${pairCount} пары контактов`,
    options: ['A–A', 'B–B', 'C–C'],
    correctIndex: 0,
  };
}

const SCALE_OBJECTS: ReadonlyArray<{ label: string; w: number }> = [
  { label: 'Колба', w: 6 },
  { label: 'Пробирка', w: 4 },
  { label: 'Магнит', w: 7 },
  { label: 'Минерал', w: 8 },
  { label: 'Кристалл', w: 9 },
  { label: 'Слиток', w: 11 },
  { label: 'Гирька X', w: 12 },
  { label: 'Реактив', w: 13 },
];

function genScienceBalanceScale(pageCondition: QuizPageCondition): GeneratedMiniGame {
  const pool =
    pageCondition === 0
      ? SCALE_OBJECTS.slice(0, 5)
      : SCALE_OBJECTS.slice(2);
  const item = pick(pool);

  return {
    miniGameKind: 'science_balance_scale',
    pageCondition,
    blotCorner: pageCondition === 2 ? 'top_right' : 'none',
    tiltDeg: pageCondition === 0 ? 0 : pageCondition === 1 ? pick([-1.1, 1.2]) : pick([-2.1, 2.0]),
    maxTime: pageCondition >= 2 ? 12.0 : 14.0,
    payload: {
      kind: 'science_balance_scale',
      prompt: 'Подбери гири (1, 2, 5), чтобы стрелка встала ровно!',
      objectLabel: item.label,
      targetWeight: item.w,
      weights: [1, 2, 5],
    },
    solution: { targetWeight: item.w },
    question: `${item.label} = ${item.w} г`,
    options: ['1 г', '2 г', '5 г'],
    correctIndex: 0,
  };
}

// =========================================================================
// LITERATURE (Miss Thavel) — Attention & Text
// =========================================================================

const SENTENCE_STRIPS_BANK: ReadonlyArray<string[]> = [
  ['Тихий звонок', 'разбудил', 'тёмный коридор'],
  ['Красная ручка', 'быстро зачеркнула', 'неверный ответ'],
  ['Старая тетрадь', 'лежала открытой', 'на последней парте'],
  ['Тень учителя', 'скользнула мимо', 'запертой двери'],
  ['Белый мел', 'рассыпался в пыль', 'у чёрной доски'],
  ['Ночная школа', 'помнит каждый', 'тихий шаг'],
  ['Хруст бумаги', 'эхом раздался', 'в пустом классе', 'у окна'],
  ['Острый циркуль', 'оставил глубокий', 'след на листе', 'экзамена'],
];

function genLitOrderStrips(pageCondition: QuizPageCondition): GeneratedMiniGame {
  const candidates =
    pageCondition >= 2
      ? SENTENCE_STRIPS_BANK.filter((s) => s.length >= 3)
      : SENTENCE_STRIPS_BANK.slice(0, 6);
  const sentence = pick(candidates);
  const indexed = sentence.map((text, origIdx) => ({ text, origIdx }));
  let shuffled = shuffle(indexed);
  // Ensure it's never already in exact right order
  if (shuffled.every((item, i) => item.origIdx === i)) {
    shuffled = [...shuffled.slice(1), shuffled[0]];
  }
  const correctOrder = sentence.map((_, targetPos) =>
    shuffled.findIndex((item) => item.origIdx === targetPos),
  );

  return {
    miniGameKind: 'lit_order_strips',
    pageCondition,
    blotCorner: pageCondition === 2 ? 'bottom_left' : 'none',
    tiltDeg: pageCondition === 0 ? 0 : pageCondition === 1 ? pick([-1.3, 1.3]) : pick([-2.4, 2.2]),
    maxTime: pageCondition >= 2 ? 13.5 : 15.5,
    payload: {
      kind: 'lit_order_strips',
      prompt: 'Склей обрывки фразы в правильном порядке!',
      strips: shuffled.map((s) => s.text),
    },
    solution: { correctOrder },
    question: 'Восстанови предложение из обрывков',
    options: [shuffled[0].text, shuffled[1].text, shuffled[2].text],
    correctIndex: 0,
  };
}

const ODD_WORD_BANK: ReadonlyArray<{ tokens: string[]; oddIndex: number }> = [
  { tokens: ['На', 'парте', 'лежала', 'тетрать', 'и', 'пенал.'], oddIndex: 3 },
  { tokens: ['Тихий', 'школьный', 'коридор', 'быстро', 'опустел', 'рыба.'], oddIndex: 5 },
  { tokens: ['Ученик', 'взял', 'острый', 'карǝндаш', 'из', 'сумки.'], oddIndex: 3 },
  { tokens: ['В', 'книге', 'осталась', 'красная', 'бумажная', 'картошка.'], oddIndex: 5 },
  { tokens: ['У', 'чёрной', 'доски', 'лежит', 'белый', 'мǝл.'], oddIndex: 5 },
  { tokens: ['Ночной', 'ветер', 'раскрыл', 'старый', 'журнал', 'макароны.'], oddIndex: 5 },
  { tokens: ['Между', 'рядами', 'парт', 'тихо', 'скрипит', 'полл.'], oddIndex: 5 },
  { tokens: ['В', 'классе', 'литературы', 'читали', 'короткий', 'холодильник.'], oddIndex: 5 },
  { tokens: ['Дверь', 'в', 'кабинет', 'закрылась', 'на', 'крючǝк.'], oddIndex: 5 },
  { tokens: ['Учительница', 'быстро', 'проверила', 'весь', 'экзаммэн.'], oddIndex: 4 },
];

function genLitOddWord(pageCondition: QuizPageCondition): GeneratedMiniGame {
  const item = pick(ODD_WORD_BANK);
  return {
    miniGameKind: 'lit_odd_word',
    pageCondition,
    blotCorner: pageCondition === 2 ? 'top_right' : 'none',
    tiltDeg: pageCondition === 0 ? 0 : pageCondition === 1 ? pick([-1.4, 1.1]) : pick([-2.1, 2.3]),
    maxTime: pageCondition >= 2 ? 11.5 : 13.5,
    payload: {
      kind: 'lit_odd_word',
      prompt: 'Вычеркни лишнее слово или слово с ошибкой!',
      tokens: [...item.tokens],
    },
    solution: { oddWordIndex: item.oddIndex },
    question: item.tokens.join(' '),
    options: [item.tokens[0], item.tokens[item.oddIndex], item.tokens[item.tokens.length - 1]],
    correctIndex: 1,
  };
}

const INK_BLOT_BANK: ReadonlyArray<{
  before: string;
  after: string;
  letter: string;
  hintPeek: string;
  distractors: [string, string, string];
}> = [
  { before: 'Тетр', after: 'дь', letter: 'а', hintPeek: 'a', distractors: ['о', 'е', 'у'] },
  { before: 'Уч', after: 'ник', letter: 'е', hintPeek: 'e', distractors: ['и', 'а', 'о'] },
  { before: 'Звон', after: 'к', letter: 'о', hintPeek: 'o', distractors: ['а', 'у', 'е'] },
  { before: 'П', after: 'рта', letter: 'а', hintPeek: 'a', distractors: ['о', 'е', 'ы'] },
  { before: 'Кн', after: 'га', letter: 'и', hintPeek: 'i', distractors: ['е', 'а', 'ы'] },
  { before: 'Шк', after: 'ла', letter: 'о', hintPeek: 'o', distractors: ['а', 'у', 'е'] },
  { before: 'Ур', after: 'к', letter: 'о', hintPeek: 'o', distractors: ['а', 'е', 'и'] },
  { before: 'Пе', after: 'ал', letter: 'н', hintPeek: 'n', distractors: ['м', 'л', 'т'] },
  { before: 'Днев', after: 'ик', letter: 'н', hintPeek: 'n', distractors: ['м', 'к', 'л'] },
  { before: 'Кла', after: 'с', letter: 'с', hintPeek: 's', distractors: ['з', 'р', 'п'] },
  { before: 'Дв', after: 'рь', letter: 'е', hintPeek: 'e', distractors: ['а', 'и', 'о'] },
  { before: 'Л', after: 'сток', letter: 'и', hintPeek: 'i', distractors: ['е', 'а', 'о'] },
];

function genLitInkBlot(pageCondition: QuizPageCondition): GeneratedMiniGame {
  const item = pick(INK_BLOT_BANK);
  const choices = shuffle([item.letter, ...item.distractors]);

  return {
    miniGameKind: 'lit_ink_blot',
    pageCondition,
    blotCorner: pageCondition === 2 ? 'bottom_left' : 'none',
    tiltDeg: pageCondition === 0 ? 0 : pageCondition === 1 ? pick([-1.2, 1.5]) : pick([-2.0, 2.2]),
    maxTime: pageCondition >= 2 ? 10.5 : 12.5,
    payload: {
      kind: 'lit_ink_blot',
      prompt: 'Клякса закрыла букву — заклей правильной!',
      before: item.before,
      after: item.after,
      hintPeek: item.hintPeek,
      choices,
    },
    solution: { missingLetter: item.letter },
    question: `${item.before}[■]${item.after}`,
    options: [choices[0], choices[1], choices[2]],
    correctIndex: Math.max(0, choices.indexOf(item.letter)) as 0 | 1 | 2,
  };
}

// =========================================================================
// Main Generator & Authoritative Validator (used by both Client & Server)
// =========================================================================

export function generateExamMiniGame(
  subject: ExamSubject,
  pageNumber = 1,
  excludeKind?: ExamMiniGameKind | null,
): GeneratedMiniGame {
  const pageCondition: QuizPageCondition =
    pageNumber <= 1 ? 0 : pageNumber === 2 ? 1 : 2;
  const kind = pickMiniGameKind(subject, excludeKind);

  switch (kind) {
    case 'math_find_error':
      return genMathFindError(pageCondition);
    case 'math_compass_angle':
      return genMathCompassAngle(pageCondition);
    case 'math_compare_reflex':
      return genMathCompareReflex(pageCondition);
    case 'science_pour_flask':
      return genSciencePourFlask(pageCondition);
    case 'science_connect_wires':
      return genScienceConnectWires(pageCondition);
    case 'science_balance_scale':
      return genScienceBalanceScale(pageCondition);
    case 'lit_order_strips':
      return genLitOrderStrips(pageCondition);
    case 'lit_odd_word':
      return genLitOddWord(pageCondition);
    case 'lit_ink_blot':
      return genLitInkBlot(pageCondition);
  }
}

export function validateMiniGameSubmission(
  kind: ExamMiniGameKind,
  solution: GeneratedMiniGameSolution,
  submission: ExamQuizSubmission,
): boolean {
  if (submission.kind !== kind) return false;
  switch (kind) {
    case 'math_find_error':
      return submission.index === solution.errorLineIndex;
    case 'math_compass_angle': {
      if (typeof submission.angle !== 'number' || !Number.isFinite(submission.angle)) return false;
      const target = solution.targetAngle ?? 90;
      const tol = solution.tolerance ?? 9;
      return Math.abs(submission.angle - target) <= tol;
    }
    case 'math_compare_reflex':
      return submission.comparison === solution.comparison;
    case 'science_pour_flask': {
      if (typeof submission.level !== 'number' || !Number.isFinite(submission.level)) return false;
      const min = solution.targetMin ?? 55;
      const max = solution.targetMax ?? 72;
      return submission.level >= min && submission.level <= max;
    }
    case 'science_connect_wires': {
      if (submission.crossed) return false;
      const req = solution.correctPairKeys ?? [];
      const conns = submission.connections ?? [];
      if (conns.length !== req.length) return false;
      const matched = new Set<string>();
      for (const [a, b] of conns) {
        const keyA = a.replace(/^[LR]_/, '');
        const keyB = b.replace(/^[LR]_/, '');
        if (keyA !== keyB || a === b || !req.includes(keyA)) return false;
        matched.add(keyA);
      }
      return matched.size === req.length;
    }
    case 'science_balance_scale':
      return submission.totalWeight === solution.targetWeight;
    case 'lit_order_strips': {
      const target = solution.correctOrder ?? [];
      const got = submission.indices ?? [];
      if (got.length !== target.length) return false;
      return target.every((val, i) => got[i] === val);
    }
    case 'lit_odd_word':
      return submission.index === solution.oddWordIndex;
    case 'lit_ink_blot':
      return (submission.letter ?? '').toLowerCase() === (solution.missingLetter ?? '').toLowerCase();
  }
}

// Keep legacy export name working for any older imports
export function generateExamQuizProblem(subject: ExamSubject): {
  question: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
} {
  const g = generateExamMiniGame(subject, 1, null);
  return {
    question: g.question,
    options: g.options,
    correctIndex: g.correctIndex,
  };
}

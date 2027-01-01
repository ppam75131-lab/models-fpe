import type { EnemyId, ExamSubject } from './types';

export type SubjectTeacherId = 'circle' | 'bloomie' | 'thavel';

export const SUBJECT_TEACHER_MAP: Record<ExamSubject, SubjectTeacherId> = {
  math: 'circle',
  science: 'bloomie',
  literature: 'thavel',
};

export const TEACHER_NEUTRAL_LABELS: Record<SubjectTeacherId, string> = {
  circle: 'Спокойна (Мат.)',
  bloomie: 'Спокойна (Наука)',
  thavel: 'Спокойна (Лит.)',
};

export const TEACHER_NAMES: Record<SubjectTeacherId, string> = {
  circle: 'Miss Circle',
  bloomie: 'Miss Bloomie',
  thavel: 'Miss Thavel',
};

export function getTeacherForSubject(subject: ExamSubject): SubjectTeacherId {
  return SUBJECT_TEACHER_MAP[subject];
}

export function isSubjectTeacherId(id: EnemyId): id is SubjectTeacherId {
  return id === 'circle' || id === 'bloomie' || id === 'thavel';
}

export function getNeutralTeacherLabel(id: EnemyId): string {
  if (isSubjectTeacherId(id)) return TEACHER_NEUTRAL_LABELS[id];
  return 'Обход школы';
}

export function getPassReactionMessage(subject: ExamSubject): string {
  if (subject === 'math') return 'Математика сдана! Miss Circle спокойна.';
  if (subject === 'science') return 'Наука сдана! Miss Bloomie спокойна.';
  return 'Литература сдана! Miss Thavel спокойна.';
}

export function getFailAngerMessage(
  subject: ExamSubject,
  angerLevel: number,
  reason: 'wrong' | 'timeout',
): string {
  const teacher = TEACHER_NAMES[getTeacherForSubject(subject)];
  const prefix = reason === 'timeout' ? 'Время вышло' : 'Ошибка';
  if (subject === 'math') {
    return angerLevel >= 2
      ? `${prefix} по математике! ${teacher} В БЕШЕНСТВЕ и мчится сюда!`
      : `${prefix} по математике! ${teacher} разозлилась и идёт сюда!`;
  }
  if (subject === 'science') {
    return angerLevel >= 2
      ? `${prefix} по науке! ${teacher} в ярости — свет гаснет!`
      : `${prefix} по науке! ${teacher} разозлилась и гасит свет в крыле!`;
  }
  return angerLevel >= 2
    ? `${prefix} по литературе! ${teacher} В БЕШЕНСТВЕ и идёт по следу!`
    : `${prefix} по литературе! ${teacher} разозлилась и вышла на охоту!`;
}

export function computeAngeredTeacherStats(
  id: SubjectTeacherId,
  angerLevel: number,
): {
  patrolSpeed: number;
  investigateSpeed: number;
  chaseSpeed: number;
  baseVisionRange: number;
  hearingMult?: number;
} {
  const lvl = Math.max(1, angerLevel);
  if (id === 'circle') {
    return {
      patrolSpeed: Math.min(3.75, 2.8 + lvl * 0.45),
      investigateSpeed: Math.min(4.45, 3.45 + lvl * 0.45),
      chaseSpeed: Math.min(5.15, 4.5 + lvl * 0.32),
      baseVisionRange: Math.min(13.0, 10.6 + lvl * 1.1),
    };
  }
  if (id === 'bloomie') {
    return {
      patrolSpeed: Math.min(3.55, 2.75 + lvl * 0.38),
      investigateSpeed: Math.min(4.35, 3.55 + lvl * 0.38),
      chaseSpeed: Math.min(4.98, 4.35 + lvl * 0.3),
      baseVisionRange: Math.min(11.4, 9.2 + lvl * 1.0),
      hearingMult: Math.min(2.35, 1.65 + lvl * 0.32),
    };
  }
  return {
    patrolSpeed: Math.min(3.6, 2.7 + (lvl - 1) * 0.45),
    investigateSpeed: Math.min(4.4, 3.5 + (lvl - 1) * 0.45),
    chaseSpeed: Math.min(5.1, 4.65 + (lvl - 1) * 0.35),
    baseVisionRange: Math.min(14.5, 12.4 + (lvl - 1) * 1.1),
  };
}

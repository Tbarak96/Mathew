import type { AttemptEvent } from '../storage/events';
import {
  questionKey,
  type ErrorType,
  type JournalEvent,
  type MockExamEvent,
  type OfficialAttemptEvent,
  type StudyTimeEvent,
} from '../storage/journal';

/**
 * Exam-context measures (PRD F16, F24, F25): study hours, official-question results, practice exams.
 * Pure: the caller passes `localDay` (ISO time → local YYYY-MM-DD) and today's local date.
 */

// ---------- calendar arithmetic on YYYY-MM-DD, without a clock ----------

/** Days since 1970-01-01 for a civil date (proleptic Gregorian). */
export function dayNumber(day: string): number {
  const [y0, m, d] = day.split('-').map(Number) as [number, number, number];
  const y = m <= 2 ? y0 - 1 : y0;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export function dayString(n: number): string {
  const z = n + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  );
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  const y = yoe + era * 400 + (m <= 2 ? 1 : 0);
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** The Sunday that starts the week of `day` (the Israeli week). */
export function weekStart(day: string): string {
  const n = dayNumber(day);
  const dow = (((n + 4) % 7) + 7) % 7; // 1970-01-01 was a Thursday; Sunday = 0
  return dayString(n - dow);
}

// ---------- study hours ----------

export interface WeekHours {
  /** Sunday, YYYY-MM-DD. */
  weekStart: string;
  /** Active answering time in Mathew (sum of response times), minutes. */
  appMinutes: number;
  /** Study time logged by timer or by hand, minutes. */
  loggedMinutes: number;
}

const isStudy = (e: JournalEvent): e is StudyTimeEvent => e.kind === 'study';

/**
 * Study minutes per week for the last `weeks` weeks, oldest first. Mathew time is counted from the
 * attempt log; attempts made while the study timer was running are not counted twice.
 */
export function weeklyHours(
  attempts: readonly AttemptEvent[],
  journal: readonly JournalEvent[],
  today: string,
  localDay: (iso: string) => string,
  weeks = 8,
): WeekHours[] {
  const first = dayNumber(weekStart(today)) - 7 * (weeks - 1);
  const rows: WeekHours[] = Array.from({ length: weeks }, (_, i) => ({
    weekStart: dayString(first + 7 * i),
    appMinutes: 0,
    loggedMinutes: 0,
  }));
  const slot = (day: string): WeekHours | undefined => {
    const i = Math.floor((dayNumber(day) - first) / 7);
    return i >= 0 && i < weeks ? rows[i] : undefined;
  };
  const study = journal.filter(isStudy);
  const timed = study.filter((s) => s.startedAt !== null).map((s) => ({ from: s.startedAt!, to: s.ts }));
  for (const a of attempts) {
    if (timed.some((t) => a.ts >= t.from && a.ts <= t.to)) continue;
    const row = slot(localDay(a.ts));
    if (row) row.appMinutes += a.responseMs / 60_000;
  }
  for (const s of study) {
    const row = slot(s.date);
    if (row) row.loggedMinutes += s.minutes;
  }
  return rows;
}

/** Whole minutes the study timer ran, at least 1 and at most a day. */
export function timerMinutes(startMs: number, endMs: number): number {
  return Math.min(24 * 60, Math.max(1, Math.round((endMs - startMs) / 60_000)));
}

// ---------- official questions ----------

const isOfficial = (e: JournalEvent): e is OfficialAttemptEvent => e.kind === 'official';

export interface QuestionHistory {
  key: string;
  tries: OfficialAttemptEvent[];
  /** Latest try's outcome is not a clean "correct": the question goes back on the redo list. */
  toRedo: boolean;
}

/** Every logged official question with its tries in time order; most recently touched first. */
export function officialQuestions(journal: readonly JournalEvent[]): QuestionHistory[] {
  const byKey = new Map<string, OfficialAttemptEvent[]>();
  for (const e of [...journal].filter(isOfficial).sort((a, b) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0))) {
    const k = questionKey(e);
    byKey.set(k, [...(byKey.get(k) ?? []), e]);
  }
  return [...byKey.entries()]
    .map(([key, tries]) => ({ key, tries, toRedo: tries[tries.length - 1]!.outcome !== 'correct' }))
    .sort((a, b) => (a.tries.at(-1)!.ts < b.tries.at(-1)!.ts ? 1 : -1));
}

/** How often each error type was recorded (all tries that were not clean). */
export function errorTypeCounts(journal: readonly JournalEvent[]): { type: ErrorType; count: number }[] {
  const counts = new Map<ErrorType, number>();
  for (const e of journal.filter(isOfficial))
    if (e.errorType) counts.set(e.errorType, (counts.get(e.errorType) ?? 0) + 1);
  return [...counts.entries()].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count);
}

/** Two-sided Wilson score interval for k successes out of n (z = 1.2816 → 80%). */
export function wilson(k: number, n: number, z = 1.2816): { low: number; high: number } {
  if (n === 0) return { low: 0, high: 1 };
  const p = k / n;
  const den = 1 + (z * z) / n;
  const mid = (p + (z * z) / (2 * n)) / den;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den;
  return { low: Math.max(0, mid - half), high: Math.min(1, mid + half) };
}

export interface TopicTransfer {
  topicId: string;
  /** First tries only: a retry is not an unseen question (PRD P9). */
  n: number;
  correct: number;
  accuracy: number;
  interval: { low: number; high: number };
  /** Median seconds of timed first tries, or null. */
  medianSec: number | null;
}

/**
 * Accuracy and time on official questions by topic, on **first tries** of questions first seen on or
 * after `sinceDay`. A guessed answer counts as correct, as on the exam. Sorted weakest first.
 */
export function transferByTopic(
  journal: readonly JournalEvent[],
  localDay: (iso: string) => string,
  sinceDay: string | null = null,
): TopicTransfer[] {
  const firsts = officialQuestions(journal)
    .map((q) => q.tries[0]!)
    .filter((e) => sinceDay === null || localDay(e.ts) >= sinceDay);
  const topics = new Map<string, OfficialAttemptEvent[]>();
  for (const e of firsts) topics.set(e.topicId, [...(topics.get(e.topicId) ?? []), e]);
  return [...topics.entries()]
    .map(([topicId, es]) => {
      const correct = es.filter((e) => e.outcome !== 'wrong').length;
      return {
        topicId,
        n: es.length,
        correct,
        accuracy: correct / es.length,
        interval: wilson(correct, es.length),
        medianSec: medianOf(es.flatMap((e) => (e.timeSec === null ? [] : [e.timeSec]))),
      };
    })
    .sort((a, b) => a.accuracy - b.accuracy || b.n - a.n);
}

function medianOf(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

// ---------- practice exams and the (honest) predictor ----------

export const mockExams = (journal: readonly JournalEvent[]): MockExamEvent[] =>
  journal
    .filter((e): e is MockExamEvent => e.kind === 'mock')
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.ts < b.ts ? -1 : 1));

/**
 * What a calibrated score predictor needs before it may show a number (PRD F25): enough practice exams
 * to fit against, and enough official first tries logged between them. Until then the dashboard shows
 * the evidence, not a guess.
 */
export const PREDICTOR_MIN_MOCKS = 3;
export const PREDICTOR_MIN_OFFICIAL = 100;

export interface PredictorReadiness {
  ready: boolean;
  mocks: number;
  official: number;
}

export function predictorReadiness(journal: readonly JournalEvent[]): PredictorReadiness {
  const mocks = mockExams(journal).length;
  const official = officialQuestions(journal).length;
  return {
    ready: mocks >= PREDICTOR_MIN_MOCKS && official >= PREDICTOR_MIN_OFFICIAL,
    mocks,
    official,
  };
}

// ---------- syllabus coverage ----------

export interface Coverage {
  /** Built skills + planned sub-topics: the whole syllabus as it stands. */
  total: number;
  mastered: number;
  /** Built skills with practice but not mastered. */
  inProgress: number;
  /** Built skills not practised yet (including locked ones). */
  notStarted: number;
  /** Sub-topics not built in Mathew yet (studied from official materials meanwhile). */
  planned: number;
}

/**
 * Coverage of the syllabus. `states` maps built skill ids to their learner-model state; any state other
 * than 'mastered', 'locked' and 'unassessed' counts as in progress.
 */
export function coverage(
  topics: readonly { skillIds: readonly string[]; planned: readonly string[] }[],
  states: Readonly<Record<string, string>>,
): Coverage {
  const skills = topics.flatMap((t) => t.skillIds);
  const planned = topics.reduce((n, t) => n + t.planned.length, 0);
  const mastered = skills.filter((s) => states[s] === 'mastered').length;
  const notStarted = skills.filter(
    (s) => (states[s] ?? 'locked') === 'locked' || states[s] === 'unassessed',
  ).length;
  return {
    total: skills.length + planned,
    mastered,
    inProgress: skills.length - mastered - notStarted,
    notStarted,
    planned,
  };
}

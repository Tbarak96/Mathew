/**
 * The study journal: what the learner records about study done *outside* the generated practice
 * (PRD F16, F24, F25). Append-only like the attempt log; a correction is a new event, never an edit.
 * No question text is ever stored, only the learner's own reference to it (e.g. "PS 142").
 */
export const JOURNAL_SCHEMA_VERSION = 1 as const;

export const OFFICIAL_SOURCES = ['og', 'practice-exam', 'other'] as const;
export type OfficialSource = (typeof OFFICIAL_SOURCES)[number];

/** The learner's own judgement of why an official question went wrong (never inferred by the app). */
export const ERROR_TYPES = ['concept', 'strategy', 'misread', 'computation', 'careless', 'time'] as const;
export type ErrorType = (typeof ERROR_TYPES)[number];

export const OUTCOMES = ['correct', 'guessed', 'wrong'] as const;
export type Outcome = (typeof OUTCOMES)[number];

export const STUDY_ACTIVITIES = ['og', 'practice-exam', 'theory', 'other'] as const;
export type StudyActivity = (typeof STUDY_ACTIVITIES)[number];

interface JournalBase {
  schemaVersion: typeof JOURNAL_SCHEMA_VERSION;
  id: string;
  /** When the entry was recorded (ISO-8601). */
  ts: string;
  appVersion: string;
}

/** One try at an official question (Official Guide, official practice exam…). */
export interface OfficialAttemptEvent extends JournalBase {
  kind: 'official';
  source: OfficialSource;
  /** The learner's reference, e.g. "PS 142" or "Exam 1 Q7". Identifies the question across retries. */
  questionRef: string;
  /** Syllabus topic id (e.g. "D2.PCT"). */
  topicId: string;
  /** Seconds spent, or null if not timed. */
  timeSec: number | null;
  outcome: Outcome;
  /** Required unless the outcome is "correct". */
  errorType: ErrorType | null;
  /** The learner's own lesson ("next time I will…"). Never the question text. */
  note: string;
}

/** A block of study time. From the study timer (has startedAt) or added by hand (startedAt null). */
export interface StudyTimeEvent extends JournalBase {
  kind: 'study';
  /** Local calendar day of the study (YYYY-MM-DD). */
  date: string;
  minutes: number;
  activity: StudyActivity;
  startedAt: string | null;
}

/** Result of an official practice exam (GMAT Focus Quant scale 60–90). */
export interface MockExamEvent extends JournalBase {
  kind: 'mock';
  date: string;
  quantScore: number;
  /** Questions correct out of 21, if known. */
  correct: number | null;
}

export type JournalEvent = OfficialAttemptEvent | StudyTimeEvent | MockExamEvent;

export const QUANT_MIN = 60;
export const QUANT_MAX = 90;
export const QUANT_QUESTIONS = 21;
/** A note is a short lesson, not a place to copy a question. */
export const NOTE_MAX = 280;
export const REF_MAX = 40;

const isObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const isInt = (v: unknown): v is number => Number.isInteger(v);
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isIso = (v: unknown): v is string =>
  typeof v === 'string' && v.length <= 40 && Number.isFinite(Date.parse(v));
const isShort = (v: unknown, max: number): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= max;
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => list.includes(v as T);

/** Validates an event from storage or an import file. */
export function isJournalEvent(x: unknown): x is JournalEvent {
  if (!isObject(x)) return false;
  if (
    x.schemaVersion !== JOURNAL_SCHEMA_VERSION ||
    !isShort(x.id, 100) ||
    !isIso(x.ts) ||
    !isShort(x.appVersion, 40)
  )
    return false;
  switch (x.kind) {
    case 'official':
      return (
        oneOf(OFFICIAL_SOURCES, x.source) &&
        typeof x.questionRef === 'string' &&
        x.questionRef.trim().length > 0 &&
        x.questionRef.length <= REF_MAX &&
        isShort(x.topicId, REF_MAX) &&
        (x.timeSec === null || (isInt(x.timeSec) && x.timeSec >= 0)) &&
        oneOf(OUTCOMES, x.outcome) &&
        (x.errorType === null || oneOf(ERROR_TYPES, x.errorType)) &&
        (x.outcome === 'correct' || x.errorType !== null) &&
        typeof x.note === 'string' &&
        x.note.length <= NOTE_MAX
      );
    case 'study':
      return (
        isDay(x.date) &&
        isInt(x.minutes) &&
        x.minutes > 0 &&
        x.minutes <= 24 * 60 &&
        oneOf(STUDY_ACTIVITIES, x.activity) &&
        (x.startedAt === null || isIso(x.startedAt))
      );
    case 'mock':
      return (
        isDay(x.date) &&
        isInt(x.quantScore) &&
        x.quantScore >= QUANT_MIN &&
        x.quantScore <= QUANT_MAX &&
        (x.correct === null || (isInt(x.correct) && x.correct >= 0 && x.correct <= QUANT_QUESTIONS))
      );
    default:
      return false;
  }
}

/** Identifies the same official question across retries. */
export const questionKey = (e: Pick<OfficialAttemptEvent, 'source' | 'questionRef'>): string =>
  `${e.source}|${e.questionRef.trim().toLowerCase().replace(/\s+/g, ' ')}`;

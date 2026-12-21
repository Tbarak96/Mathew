import type { JournalEvent } from './journal';

/**
 * v1: one event per answered item.
 * v2: one event per *try*; `itemKey` groups the tries of one presented item, `tryIndex` is 1-based.
 */
export const SCHEMA_VERSION = 2 as const;

export type Mode = 'practice' | 'diagnostic';
export type Device = 'desktop' | 'mobile';

/** One try at an item. Append-only; never mutated. */
export interface AttemptEvent {
  schemaVersion: typeof SCHEMA_VERSION;
  id: string;
  sessionId: string;
  /** Same for all tries of one presented item. */
  itemKey: string;
  /** 1 for the first try, 2 for the second… */
  tryIndex: number;
  ts: string; // ISO-8601, time of submit
  mode: Mode;
  skillId: string;
  generatorId: string;
  generatorVersion: number;
  seed: number;
  prompt: string;
  correctAnswer: string;
  userAnswer: string;
  correct: boolean;
  responseMs: number;
  hintsUsed: number;
  errorTags: string[];
  device: Device;
  appVersion: string;
}

export interface SessionEvent {
  schemaVersion: typeof SCHEMA_VERSION;
  id: string;
  startedAt: string;
  mode: Mode;
  skillIds: string[];
  plannedItems?: number;
  plannedMs?: number;
  device: Device;
  appVersion: string;
}

export interface HistoryData {
  attempts: AttemptEvent[];
  sessions: SessionEvent[];
  /** Study journal (error log, study time, practice exams). Absent in files from before v0.5.0. */
  journal?: JournalEvent[];
}

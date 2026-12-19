export const SCHEMA_VERSION = 1 as const;

export type Mode = 'practice' | 'diagnostic';
export type Device = 'desktop' | 'mobile';

/** One answered item. Append-only; never mutated. */
export interface AttemptEvent {
  schemaVersion: typeof SCHEMA_VERSION;
  id: string;
  sessionId: string;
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
}

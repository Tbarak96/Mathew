import type { AttemptEvent } from '../storage/events';

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

export interface Summary {
  attempts: number;
  correct: number;
  /** 0..1, null when there are no attempts. */
  accuracy: number | null;
  /** Median response time of correct answers (fluency is measured on correct answers). */
  medianCorrectMs: number | null;
}

export function summarize(attempts: readonly AttemptEvent[]): Summary {
  const correct = attempts.filter((a) => a.correct);
  return {
    attempts: attempts.length,
    correct: correct.length,
    accuracy: attempts.length ? correct.length / attempts.length : null,
    medianCorrectMs: median(correct.map((a) => a.responseMs)),
  };
}

export interface SessionSummary extends Summary {
  bySkill: Record<string, Summary>;
  slowest: AttemptEvent[];
  errors: AttemptEvent[];
}

export function summarizeSession(attempts: readonly AttemptEvent[]): SessionSummary {
  return {
    ...summarize(attempts),
    bySkill: Object.fromEntries(
      Object.entries(groupBy(attempts, (a) => a.skillId)).map(([k, v]) => [k, summarize(v)]),
    ),
    slowest: [...attempts].sort((a, b) => b.responseMs - a.responseMs).slice(0, 3),
    errors: attempts.filter((a) => !a.correct),
  };
}

export interface SessionPoint extends Summary {
  sessionId: string;
  startedAt: string;
}

export interface SkillHistory extends Summary {
  skillId: string;
  /** Up to the last 10 sessions that included this skill, oldest first. */
  trend: SessionPoint[];
}

export function skillHistory(
  attempts: readonly AttemptEvent[],
  skillId: string,
  maxPoints = 10,
): SkillHistory {
  const mine = attempts.filter((a) => a.skillId === skillId);
  const sessions = Object.entries(groupBy(mine, (a) => a.sessionId)).map(([sessionId, list]) => ({
    sessionId,
    startedAt: list.reduce((m, a) => (a.ts < m ? a.ts : m), list[0]!.ts),
    ...summarize(list),
  }));
  sessions.sort((a, b) => (a.startedAt < b.startedAt ? -1 : 1));
  return { skillId, ...summarize(mine), trend: sessions.slice(-maxPoints) };
}

function groupBy<T>(xs: readonly T[], key: (x: T) => string): Record<string, T[]> {
  const out: Record<string, T[]> = {};
  for (const x of xs) (out[key(x)] ??= []).push(x);
  return out;
}

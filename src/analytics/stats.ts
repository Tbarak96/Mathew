import type { AttemptEvent } from '../storage/events';

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

/** All tries at one presented item, in order. */
export interface ItemResult {
  itemKey: string;
  skillId: string;
  prompt: string;
  correctAnswer: string;
  tries: AttemptEvent[];
  firstTryCorrect: boolean;
  solved: boolean;
  failedTries: number;
  /** Response time of the first try (ms). */
  firstTryMs: number;
}

export function groupItems(attempts: readonly AttemptEvent[]): ItemResult[] {
  const byKey = new Map<string, AttemptEvent[]>();
  for (const a of attempts) {
    const list = byKey.get(a.itemKey);
    if (list) list.push(a);
    else byKey.set(a.itemKey, [a]);
  }
  return [...byKey.values()].map((list) => {
    const tries = [...list].sort((a, b) => a.tryIndex - b.tryIndex);
    const first = tries[0]!;
    return {
      itemKey: first.itemKey,
      skillId: first.skillId,
      prompt: first.prompt,
      correctAnswer: first.correctAnswer,
      tries,
      firstTryCorrect: first.correct,
      solved: tries.some((t) => t.correct),
      failedTries: tries.filter((t) => !t.correct).length,
      firstTryMs: first.responseMs,
    };
  });
}

export interface Summary {
  /** Items presented and answered at least once. */
  items: number;
  firstTryCorrect: number;
  /** First-try accuracy, 0..1; null when there are no items. */
  accuracy: number | null;
  /** Median time of first-try correct answers: pure fluency. */
  medianCorrectMs: number | null;
  /** Total wrong tries. */
  failedTries: number;
  /** Items never answered correctly (skipped or abandoned). */
  unsolved: number;
}

export function summarizeItems(items: readonly ItemResult[]): Summary {
  const firstOk = items.filter((i) => i.firstTryCorrect);
  return {
    items: items.length,
    firstTryCorrect: firstOk.length,
    accuracy: items.length ? firstOk.length / items.length : null,
    medianCorrectMs: median(firstOk.map((i) => i.firstTryMs)),
    failedTries: items.reduce((s, i) => s + i.failedTries, 0),
    unsolved: items.filter((i) => !i.solved).length,
  };
}

export const summarize = (attempts: readonly AttemptEvent[]): Summary => summarizeItems(groupItems(attempts));

export type Verdict = 'fluent' | 'accurate-slow' | 'fast-inaccurate' | 'needs-work' | 'too-few';

/** Combined accuracy + speed judgement for one skill. */
export function verdict(
  s: Summary,
  target: { accuracy: number; targetMedianMs: number },
  minItems = 5,
): Verdict {
  if (s.items < minItems || s.accuracy === null) return 'too-few';
  const accurate = s.accuracy >= target.accuracy;
  const fast = s.medianCorrectMs !== null && s.medianCorrectMs <= target.targetMedianMs;
  if (accurate && fast) return 'fluent';
  if (accurate) return 'accurate-slow';
  if (fast) return 'fast-inaccurate';
  return 'needs-work';
}

export interface SessionSummary extends Summary {
  bySkill: Record<string, Summary>;
  /** Up to 3 slowest first tries. */
  slowest: ItemResult[];
  /** Items with at least one wrong try. */
  struggled: ItemResult[];
}

export function summarizeSession(attempts: readonly AttemptEvent[]): SessionSummary {
  const items = groupItems(attempts);
  const bySkill: Record<string, ItemResult[]> = {};
  for (const i of items) (bySkill[i.skillId] ??= []).push(i);
  return {
    ...summarizeItems(items),
    bySkill: Object.fromEntries(Object.entries(bySkill).map(([k, v]) => [k, summarizeItems(v)])),
    slowest: [...items].sort((a, b) => b.firstTryMs - a.firstTryMs).slice(0, 3),
    struggled: items.filter((i) => i.failedTries > 0),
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
  const bySession = new Map<string, AttemptEvent[]>();
  for (const a of mine) {
    const list = bySession.get(a.sessionId);
    if (list) list.push(a);
    else bySession.set(a.sessionId, [a]);
  }
  const sessions = [...bySession.entries()].map(([sessionId, list]) => ({
    sessionId,
    startedAt: list.reduce((m, a) => (a.ts < m ? a.ts : m), list[0]!.ts),
    ...summarize(list),
  }));
  sessions.sort((a, b) => (a.startedAt < b.startedAt ? -1 : 1));
  return { skillId, ...summarize(mine), trend: sessions.slice(-maxPoints) };
}

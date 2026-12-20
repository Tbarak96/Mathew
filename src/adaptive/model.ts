import { groupItems, median, type ItemResult } from '../analytics/stats';
import { SKILLS, type Skill } from '../curriculum/skills';
import type { AttemptEvent } from '../storage/events';

/** Measures look at the learner's most recent items in a skill only. */
export const MEASURE_WINDOW = 20;
/** Fewer items than this ⇒ no measures yet ("diagnose before adapting", PRD P11). */
export const MIN_ITEMS_FOR_MEASURE = 5;
/** A skill opens once every prerequisite has at least this first-try accuracy… */
export const UNLOCK_ACCURACY = 0.8;
/** …and its median correct time is within the target (pace ratio ≤ this). */
export const UNLOCK_PACE = 1;

export type SkillState = 'locked' | 'unassessed' | 'learning' | 'practicing' | 'mastered';

/** Two separate measures; never folded into one number (PM decision, ADR-0002 amendment). */
export interface SkillMeasures {
  /** First-try accuracy over the window, 0..1. */
  accuracy: number;
  /** Median time of first-try correct answers in the window; null if none were correct. */
  medianCorrectMs: number | null;
  /** medianCorrectMs / target; ≤ 1 means on pace. null if no correct answers. */
  pace: number | null;
  /** Items in the window. */
  window: number;
}

export interface SkillProgress {
  skillId: string;
  state: SkillState;
  /** null until the skill has MIN_ITEMS_FOR_MEASURE items. */
  measures: SkillMeasures | null;
  /** All items ever answered in this skill. */
  items: number;
  /** Prerequisites that do not meet the unlock criteria yet (empty unless locked). */
  blockedBy: string[];
}

export function measureItems(items: readonly ItemResult[], targetMedianMs: number): SkillMeasures | null {
  const recent = [...items]
    .sort((a, b) => (a.tries[0]!.ts < b.tries[0]!.ts ? -1 : a.tries[0]!.ts > b.tries[0]!.ts ? 1 : 0))
    .slice(-MEASURE_WINDOW);
  if (recent.length < MIN_ITEMS_FOR_MEASURE) return null;
  const ok = recent.filter((i) => i.firstTryCorrect);
  const medianCorrectMs = median(ok.map((i) => i.firstTryMs));
  return {
    accuracy: ok.length / recent.length,
    medianCorrectMs,
    pace: medianCorrectMs === null ? null : medianCorrectMs / targetMedianMs,
    window: recent.length,
  };
}

export const isAccurate = (m: SkillMeasures | null, threshold = UNLOCK_ACCURACY) =>
  m !== null && m.accuracy >= threshold;
export const isOnPace = (m: SkillMeasures | null) => m !== null && m.pace !== null && m.pace <= UNLOCK_PACE;
/** Opens the next level: accurate enough AND within the target time. */
export const meetsUnlock = (m: SkillMeasures | null) => isAccurate(m) && isOnPace(m);

/** Derives every skill's progress from the attempt log (never stored; P6/Architecture §7). */
export function learnerModel(
  attempts: readonly AttemptEvent[],
  skills: readonly Skill[] = SKILLS,
): Record<string, SkillProgress> {
  const bySkill = new Map<string, ItemResult[]>();
  for (const item of groupItems(attempts)) {
    const list = bySkill.get(item.skillId);
    if (list) list.push(item);
    else bySkill.set(item.skillId, [item]);
  }
  const measures = new Map(
    skills.map((s) => [s.id, measureItems(bySkill.get(s.id) ?? [], s.targetMedianMs)] as const),
  );

  return Object.fromEntries(
    skills.map((s) => {
      const m = measures.get(s.id) ?? null;
      const items = bySkill.get(s.id)?.length ?? 0;
      const blockedBy = s.prerequisites.filter((p) => !meetsUnlock(measures.get(p) ?? null));
      let state: SkillState;
      if (blockedBy.length > 0) state = 'locked';
      else if (!m) state = 'unassessed';
      else if (isAccurate(m, s.mastery.accuracy) && isOnPace(m) && items >= s.mastery.minAttempts)
        state = 'mastered';
      else if (meetsUnlock(m)) state = 'practicing';
      else state = 'learning';
      return [s.id, { skillId: s.id, state, measures: m, items, blockedBy }];
    }),
  );
}

/** Share of a smart session per bucket (Architecture §5). Empty buckets hand their share to the rest. */
export const MIX = { focus: 0.6, next: 0.25, review: 0.15 } as const;

/** How far a skill is from the unlock bar, on both measures: 0 = meets both. */
export function gap(m: SkillMeasures | null): number {
  if (!m) return 1;
  const accGap = Math.max(0, UNLOCK_ACCURACY - m.accuracy) / UNLOCK_ACCURACY;
  const paceGap = m.pace === null ? 1 : Math.min(1, Math.max(0, m.pace - UNLOCK_PACE));
  return accGap + paceGap;
}

/**
 * Weights (summing to 1) for a smart session: mostly the skills being learned (further from the bar ⇒
 * more often), some newly opened next-level skills, and a little review of mastered ones.
 */
export function smartMix(
  progress: Record<string, SkillProgress>,
  include: (skillId: string) => boolean = () => true,
): Record<string, number> {
  const all = Object.values(progress).filter((p) => include(p.skillId));
  const focus = all.filter((p) => p.state === 'learning' || p.state === 'practicing');
  const next = all.filter((p) => p.state === 'unassessed');
  const review = all.filter((p) => p.state === 'mastered');
  const buckets = [
    { share: MIX.focus, skills: focus, weight: (p: SkillProgress) => 0.25 + gap(p.measures) },
    { share: MIX.next, skills: next, weight: () => 1 },
    { share: MIX.review, skills: review, weight: () => 1 },
  ].filter((b) => b.skills.length > 0);
  const total = buckets.reduce((s, b) => s + b.share, 0);
  const out: Record<string, number> = {};
  for (const b of buckets) {
    const sum = b.skills.reduce((s, p) => s + b.weight(p), 0);
    for (const p of b.skills) out[p.skillId] = ((b.share / total) * b.weight(p)) / sum;
  }
  return out;
}

/** Skills that were locked before and are open after (e.g. after a session). */
export function newlyUnlocked(
  before: Record<string, SkillProgress>,
  after: Record<string, SkillProgress>,
): string[] {
  return Object.keys(after).filter((id) => before[id]?.state === 'locked' && after[id]!.state !== 'locked');
}

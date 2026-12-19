import { groupItems, median, type ItemResult } from '../analytics/stats';
import { SKILLS, type Skill } from '../curriculum/skills';
import type { AttemptEvent } from '../storage/events';

/** The score looks at the learner's most recent items in a skill only. */
export const SCORE_WINDOW = 20;
/** Fewer items than this ⇒ no score yet ("diagnose before adapting", PRD P11). */
export const MIN_ITEMS_FOR_SCORE = 5;
/** A skill opens once every prerequisite reaches this score. */
export const UNLOCK_SCORE = 70;
/** At or above this score (and enough items in total) a skill counts as mastered. */
export const MASTERY_SCORE = 90;
/** Slowness can take away at most this share of the score. */
export const MAX_SPEED_PENALTY = 0.25;

export type SkillState = 'locked' | 'unassessed' | 'learning' | 'practicing' | 'mastered';

export interface SkillScore {
  /** 0..100. */
  score: number;
  /** First-try accuracy over the window, 0..1. */
  accuracy: number;
  /** Median time of first-try correct answers in the window. */
  medianCorrectMs: number | null;
}

export interface SkillProgress {
  skillId: string;
  state: SkillState;
  /** null until the skill has MIN_ITEMS_FOR_SCORE items. */
  score: SkillScore | null;
  /** All items ever answered in this skill. */
  items: number;
  /** Prerequisites still below UNLOCK_SCORE (empty unless locked). */
  blockedBy: string[];
}

/**
 * Score = first-try accuracy × speed factor, on the last SCORE_WINDOW items.
 * The speed factor is 1 at or under the target time and falls linearly with how much slower the
 * learner is, down to 1 − MAX_SPEED_PENALTY. So the score reads as "accuracy %, discounted for
 * slowness": 100% correct at twice the target time ⇒ 88; 80% correct on time ⇒ 80.
 */
export function scoreItems(items: readonly ItemResult[], targetMedianMs: number): SkillScore | null {
  const recent = [...items]
    .sort((a, b) => (a.tries[0]!.ts < b.tries[0]!.ts ? -1 : a.tries[0]!.ts > b.tries[0]!.ts ? 1 : 0))
    .slice(-SCORE_WINDOW);
  if (recent.length < MIN_ITEMS_FOR_SCORE) return null;
  const ok = recent.filter((i) => i.firstTryCorrect);
  const accuracy = ok.length / recent.length;
  const medianCorrectMs = median(ok.map((i) => i.firstTryMs));
  const speed = medianCorrectMs === null ? 0 : Math.min(1, targetMedianMs / Math.max(1, medianCorrectMs));
  const score = Math.round(100 * accuracy * (1 - MAX_SPEED_PENALTY + MAX_SPEED_PENALTY * speed));
  return { score, accuracy, medianCorrectMs };
}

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
  const scores = new Map(
    skills.map((s) => [s.id, scoreItems(bySkill.get(s.id) ?? [], s.targetMedianMs)] as const),
  );
  const passes = (id: string) => (scores.get(id)?.score ?? 0) >= UNLOCK_SCORE;

  return Object.fromEntries(
    skills.map((s) => {
      const score = scores.get(s.id) ?? null;
      const items = bySkill.get(s.id)?.length ?? 0;
      const blockedBy = s.prerequisites.filter((p) => !passes(p));
      let state: SkillState;
      if (blockedBy.length > 0) state = 'locked';
      else if (!score) state = 'unassessed';
      else if (score.score >= MASTERY_SCORE && items >= s.mastery.minAttempts) state = 'mastered';
      else if (score.score >= UNLOCK_SCORE) state = 'practicing';
      else state = 'learning';
      return [s.id, { skillId: s.id, state, score, items, blockedBy }];
    }),
  );
}

/** Share of a smart session per bucket (Architecture §5). Empty buckets hand their share to the rest. */
export const MIX = { focus: 0.6, next: 0.25, review: 0.15 } as const;

/**
 * Weights (summing to 1) for a smart session: mostly the skills being learned (weaker ⇒ more often),
 * some newly opened next-level skills, and a little review of mastered ones. Locked skills get none.
 */
export function smartMix(progress: Record<string, SkillProgress>): Record<string, number> {
  const all = Object.values(progress);
  const focus = all.filter((p) => p.state === 'learning' || p.state === 'practicing');
  const next = all.filter((p) => p.state === 'unassessed');
  const review = all.filter((p) => p.state === 'mastered');
  const buckets = [
    { share: MIX.focus, skills: focus, weight: (p: SkillProgress) => 110 - (p.score?.score ?? 0) },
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

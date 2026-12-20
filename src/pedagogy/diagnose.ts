import { getGenerator, makeItem } from '../math';
import { getSkill } from '../curriculum/skills';
import { groupItems, summarizeItems, verdict, type ItemResult } from '../analytics/stats';
import type { AttemptEvent } from '../storage/events';
import { classifyTyped, type ErrorTag } from './classify';

/** Broad causes a learner can act on (B-027). */
export type Cause = 'facts' | 'technique' | 'concept' | 'magnitude' | 'operation' | 'slips' | 'speed';

const CAUSE_OF: Record<ErrorTag, Cause | null> = {
  fact_neighbor: 'facts',
  square_as_double: 'facts',
  carry: 'technique',
  borrow: 'technique',
  partial_product: 'technique',
  transposition: 'technique',
  magnitude: 'magnitude',
  wrong_operation: 'operation',
  slip: 'slips',
  decimal_place: 'magnitude',
  wrong_base: 'concept',
  absolute_change: 'concept',
  additive_percent: 'concept',
  add_across: 'concept',
  part_vs_whole: 'concept',
  no_flip: 'concept',
  sign_error: 'slips',
  strictness: 'slips',
  other: null,
};

export interface Finding {
  cause: Cause;
  /** Number of items (not tries) showing this cause. */
  count: number;
  /** Most frequent specific tag within the cause, for a precise tip. */
  topTag: ErrorTag | null;
  /** Up to 3 example prompts. */
  examples: string[];
  /** Skills to practise to address it. */
  skillIds: string[];
}

export interface Diagnosis {
  findings: Finding[];
  /** Wrong items whose error matched no known pattern. */
  unclassified: number;
}

/** Re-create the exact item from the log (generators are versioned and seeded). */
function itemFor(a: AttemptEvent) {
  const gen = getGenerator(a.generatorId);
  return gen.version === a.generatorVersion ? makeItem(gen, a.seed) : null;
}

export function tagsForItem(result: ItemResult): ErrorTag[] {
  const wrong = result.tries.filter((t) => !t.correct);
  if (wrong.length === 0) return [];
  const item = itemFor(wrong[0]!);
  if (!item) return ['other'];
  return [...new Set(wrong.flatMap((t) => classifyTyped(item, t.userAnswer)))];
}

/**
 * Explain what probably caused the errors in a set of attempts and what to practise next.
 * Deterministic: same log ⇒ same diagnosis. Findings are sorted by how many items they explain.
 */
export function diagnose(attempts: readonly AttemptEvent[]): Diagnosis {
  const items = groupItems(attempts);
  const byCause = new Map<Cause, { items: ItemResult[]; tags: ErrorTag[] }>();
  let unclassified = 0;

  for (const r of items) {
    const tags = tagsForItem(r);
    if (tags.length === 0) continue;
    const causes = new Set(tags.map((t) => CAUSE_OF[t]).filter((c): c is Cause => c !== null));
    if (causes.size === 0) unclassified++;
    for (const c of causes) {
      const entry = byCause.get(c) ?? { items: [], tags: [] };
      entry.items.push(r);
      entry.tags.push(...tags.filter((t) => CAUSE_OF[t] === c));
      byCause.set(c, entry);
    }
  }

  const findings: Finding[] = [...byCause.entries()].map(([cause, e]) => ({
    cause,
    count: e.items.length,
    topTag: mostFrequent(e.tags),
    examples: e.items.slice(0, 3).map((i) => i.prompt),
    skillIds: unique(e.items.map((i) => i.skillId)),
  }));

  // Speed: skills answered accurately but slower than the fluency target.
  const bySkill = new Map<string, ItemResult[]>();
  for (const r of items) bySkill.set(r.skillId, [...(bySkill.get(r.skillId) ?? []), r]);
  const slow: string[] = [];
  for (const [skillId, list] of bySkill) {
    const skill = getSkill(skillId);
    const v = verdict(summarizeItems(list), {
      accuracy: skill.mastery.accuracy,
      targetMedianMs: skill.targetMedianMs,
    });
    if (v === 'accurate-slow') slow.push(skillId);
  }
  if (slow.length) {
    findings.push({ cause: 'speed', count: slow.length, topTag: null, examples: [], skillIds: slow });
  }

  findings.sort((x, y) => y.count - x.count || x.cause.localeCompare(y.cause));
  return { findings, unclassified };
}

function unique<T>(xs: T[]): T[] {
  return [...new Set(xs)];
}

function mostFrequent<T>(xs: T[]): T | null {
  const counts = new Map<T, number>();
  for (const x of xs) counts.set(x, (counts.get(x) ?? 0) + 1);
  let best: T | null = null;
  let n = 0;
  for (const [x, c] of counts) if (c > n) [best, n] = [x, c];
  return best;
}

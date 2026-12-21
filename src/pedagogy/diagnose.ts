import { getGenerator, makeItem, parseFor } from '../math';
import { getSkill } from '../curriculum/skills';
import { groupItems, summarizeItems, verdict, type ItemResult } from '../analytics/stats';
import type { AttemptEvent } from '../storage/events';
import { classifyTyped, type ErrorTag } from './classify';
import { answerText, explainTag, type Detail } from './explain';
import { getLesson } from './lessons';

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
  quotient_not_remainder: 'concept',
  power_as_product: 'concept',
  order_of_ops: 'concept',
  discount_amount: 'concept',
  no_reciprocal: 'concept',
  compare_by_parts: 'concept',
  chain_ratio: 'concept',
  inverse_proportion: 'concept',
  other: null,
};

/** One wrong item, explained with its own numbers. */
export interface Evidence {
  skillId: string;
  prompt: string;
  /** The first wrong answer, as shown on screen. */
  given: string;
  tag: ErrorTag;
  detail: Detail;
  /** Solved on a later try without help: knows it, but the first try slipped. */
  selfCorrected: boolean;
}

/**
 * What to do next, chosen from what the session showed:
 * - lesson: a concept or technique is missing → read the skill's lesson, then practise
 * - drill: specific facts are not yet automatic → short rounds on exactly those facts
 * - slow_down: the learner fixes most of these alone → it is haste, not knowledge
 * - fluency: accurate but slow → more short timed rounds
 */
export type NextStep = 'lesson' | 'drill' | 'slow_down' | 'fluency';

export interface SlowSkill {
  skillId: string;
  medianMs: number;
  targetMs: number;
}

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
  /** Every wrong item behind this finding, with item-specific detail. */
  evidence: Evidence[];
  /** How many of those items were solved on a later try. */
  selfCorrected: number;
  /** Items with the same cause in earlier sessions (last 200 earlier items): is it a pattern? */
  recurring: number;
  nextStep: NextStep;
  /** Skill whose lesson fits best, if it has one. */
  lessonSkillId: string | null;
  /** Speed only: per-skill median vs target. */
  slow?: SlowSkill[];
}

export interface Diagnosis {
  findings: Finding[];
  /** Wrong items whose error matched no known pattern. */
  unclassified: number;
  /** Those items, so nothing is hidden from the learner. */
  unclassifiedItems: Evidence[];
  /** Items missed on the first try in this session. */
  wrongItems: number;
}

/** Earlier items considered for "is this a recurring pattern?". */
export const HISTORY_WINDOW = 200;
/** From this many earlier items with the same cause, a finding counts as a pattern. */
export const RECURRING_MIN = 3;

/** Re-create the exact item from the log (generators are versioned and seeded). */
function itemFor(a: AttemptEvent) {
  const gen = getGenerator(a.generatorId);
  return gen.version === a.generatorVersion ? makeItem(gen, a.seed) : null;
}

function evidenceFor(r: ItemResult, tag: ErrorTag): Evidence {
  const wrong = r.tries.find((t) => !t.correct)!;
  const item = itemFor(wrong);
  const parsed = item ? parseFor(item, wrong.userAnswer) : null;
  const value = parsed?.ok ? parsed.value : null;
  return {
    skillId: r.skillId,
    prompt: r.prompt,
    given: item && value ? answerText(item, value) : wrong.userAnswer,
    tag,
    detail: item && value ? explainTag(item, value, tag) : {},
    selfCorrected: r.solved,
  };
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
export function diagnose(
  attempts: readonly AttemptEvent[],
  history: readonly AttemptEvent[] = [],
): Diagnosis {
  const items = groupItems(attempts);
  const byCause = new Map<Cause, { items: ItemResult[]; tags: ErrorTag[]; evidence: Evidence[] }>();
  const unclassifiedItems: Evidence[] = [];
  let wrongItems = 0;

  for (const r of items) {
    if (!r.firstTryCorrect && r.tries.some((t) => !t.correct)) wrongItems++;
    const tags = tagsForItem(r);
    if (tags.length === 0) continue;
    const causes = new Set(tags.map((t) => CAUSE_OF[t]).filter((c): c is Cause => c !== null));
    if (causes.size === 0) unclassifiedItems.push(evidenceFor(r, 'other'));
    for (const c of causes) {
      const entry = byCause.get(c) ?? { items: [], tags: [], evidence: [] };
      const mine = tags.filter((t) => CAUSE_OF[t] === c);
      entry.items.push(r);
      entry.tags.push(...mine);
      entry.evidence.push(evidenceFor(r, mine[0]!));
      byCause.set(c, entry);
    }
  }

  const past = pastCauses(attempts, history);
  const findings: Finding[] = [...byCause.entries()].map(([cause, e]) => {
    const skillIds = unique(e.items.map((i) => i.skillId));
    const selfCorrected = e.evidence.filter((x) => x.selfCorrected).length;
    const recurring = past.get(cause) ?? 0;
    return {
      cause,
      count: e.items.length,
      topTag: mostFrequent(e.tags),
      examples: e.items.slice(0, 3).map((i) => i.prompt),
      skillIds,
      evidence: e.evidence,
      selfCorrected,
      recurring,
      nextStep: nextStepFor(cause, e.items.length, selfCorrected, recurring),
      lessonSkillId: mostFrequent(e.items.map((i) => i.skillId).filter((s) => getLesson(s))) ?? null,
    };
  });

  // Speed: skills answered accurately but slower than the fluency target.
  const bySkill = new Map<string, ItemResult[]>();
  for (const r of items) bySkill.set(r.skillId, [...(bySkill.get(r.skillId) ?? []), r]);
  const slow: SlowSkill[] = [];
  for (const [skillId, list] of bySkill) {
    const skill = getSkill(skillId);
    const v = verdict(summarizeItems(list), {
      accuracy: skill.mastery.accuracy,
      targetMedianMs: skill.targetMedianMs,
    });
    if (v === 'accurate-slow')
      slow.push({
        skillId,
        medianMs: summarizeItems(list).medianCorrectMs ?? 0,
        targetMs: skill.targetMedianMs,
      });
  }
  if (slow.length) {
    findings.push({
      cause: 'speed',
      count: slow.length,
      topTag: null,
      examples: [],
      skillIds: slow.map((x) => x.skillId),
      evidence: [],
      selfCorrected: 0,
      recurring: 0,
      nextStep: 'fluency',
      lessonSkillId: null,
      slow,
    });
  }

  // Most items first; at equal counts a recurring pattern outranks a one-off.
  findings.sort((x, y) => y.count - x.count || y.recurring - x.recurring || x.cause.localeCompare(y.cause));
  return { findings, unclassified: unclassifiedItems.length, unclassifiedItems, wrongItems };
}

/**
 * Choose the next step from the evidence, not from the cause alone: errors the learner fixes alone
 * point at haste; errors that are not fixed, or that keep coming back, point at a missing idea.
 */
export function nextStepFor(cause: Cause, count: number, selfCorrected: number, recurring: number): NextStep {
  if (cause === 'speed') return 'fluency';
  if (cause === 'concept') return 'lesson';
  if (cause === 'facts') return 'drill';
  const pattern = recurring >= RECURRING_MIN;
  if (cause === 'slips' || cause === 'operation') return pattern ? 'lesson' : 'slow_down';
  // technique, magnitude: fixed alone in most cases and not a pattern ⇒ haste
  return selfCorrected * 3 >= count * 2 && !pattern ? 'slow_down' : 'lesson';
}

/** Causes among the learner's earlier items (before this session), most recent window only. */
function pastCauses(session: readonly AttemptEvent[], history: readonly AttemptEvent[]): Map<Cause, number> {
  const mine = new Set(session.map((a) => a.itemKey));
  const earlier = groupItems(history.filter((a) => !mine.has(a.itemKey))).slice(-HISTORY_WINDOW);
  const out = new Map<Cause, number>();
  for (const r of earlier) {
    const causes = new Set(
      tagsForItem(r)
        .map((t) => CAUSE_OF[t])
        .filter((c): c is Cause => c !== null),
    );
    for (const c of causes) out.set(c, (out.get(c) ?? 0) + 1);
  }
  return out;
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

import { learnerModel, newlyUnlocked, smartMix, type SkillProgress } from '../adaptive/model';
import type { HistoryStore } from '../storage/store';
import type { AttemptEvent } from '../storage/events';
import type { SessionConfig } from './session';
import { WARMUP_DOMAIN, domainOf } from '../curriculum/syllabus';

/** Smart practice covers the study topics; the warm-up covers mental arithmetic. */
export type Scope = 'topics' | 'warmup';
export const WARMUP_MS = 5 * 60_000;

const inScope = (scope: Scope) => (id: string) => (domainOf(id) === WARMUP_DOMAIN) === (scope === 'warmup');

/** Every skill's derived progress (state, accuracy, pace) from the stored log, as of `now` (ms). */
export async function loadProgress(
  store: HistoryStore,
  now?: number,
): Promise<Record<string, SkillProgress>> {
  return learnerModel((await store.loadAll()).attempts, undefined, now);
}

/** Items per skill in the opening diagnostic: enough for first measures (MIN_ITEMS_FOR_MEASURE). */
export const DIAGNOSTIC_ITEMS_PER_SKILL = 5;

/**
 * The opening diagnostic covers the skills that are open and not yet mastered (locked skills come
 * later; mastered ones need no diagnosis). Keeps it short as the syllabus grows (25 skills × 5 = 125).
 */
export async function diagnosticConfig(store: HistoryStore, now?: number): Promise<SessionConfig> {
  const progress = Object.values(await loadProgress(store, now));
  const open = progress.filter((p) => p.state !== 'locked');
  const todo = open.filter((p) => p.state !== 'mastered' && p.state !== 'needs_refresh');
  return {
    mode: 'diagnostic',
    skillIds: (todo.length ? todo : open).map((p) => p.skillId),
    itemsPerSkill: DIAGNOSTIC_ITEMS_PER_SKILL,
  };
}

/** Turns a session length into a smart session: skills and weights come from the learner's progress. */
export async function smartConfig(
  store: HistoryStore,
  length: Pick<SessionConfig, 'itemCount' | 'durationMs'>,
  scope: Scope = 'topics',
  now?: number,
): Promise<SessionConfig> {
  const weights = smartMix(await loadProgress(store, now), inScope(scope));
  return {
    mode: 'practice',
    skillIds: Object.keys(weights),
    skillWeights: weights,
    ...(length.itemCount !== undefined && { itemCount: length.itemCount }),
    ...(length.durationMs !== undefined && { durationMs: length.durationMs }),
  };
}

/** Skills that this session's attempts opened (were locked before them, open after). */
export async function unlockedBy(
  store: HistoryStore,
  sessionAttempts: readonly AttemptEvent[],
): Promise<string[]> {
  const all = (await store.loadAll()).attempts;
  const mine = new Set(sessionAttempts.map((a) => a.id));
  return newlyUnlocked(learnerModel(all.filter((a) => !mine.has(a.id))), learnerModel(all));
}

import { learnerModel, newlyUnlocked, smartMix, type SkillProgress } from '../adaptive/model';
import type { HistoryStore } from '../storage/store';
import type { AttemptEvent } from '../storage/events';
import type { SessionConfig } from './session';

/** Every skill's derived progress (state, accuracy, pace) from the stored log. */
export async function loadProgress(store: HistoryStore): Promise<Record<string, SkillProgress>> {
  return learnerModel((await store.loadAll()).attempts);
}

/** Turns a session length into a smart session: skills and weights come from the learner's progress. */
export async function smartConfig(
  store: HistoryStore,
  length: Pick<SessionConfig, 'itemCount' | 'durationMs'>,
): Promise<SessionConfig> {
  const weights = smartMix(await loadProgress(store));
  return { mode: 'practice', skillIds: Object.keys(weights), skillWeights: weights, ...length };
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

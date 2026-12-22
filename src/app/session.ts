import {
  getGenerator,
  makeItem,
  parseFor,
  formatAnswer,
  checkAnswer,
  createRng,
  type Item,
  type Rng,
} from '../math';
import { getSkill } from '../curriculum/skills';
import { classifyAnswer } from '../pedagogy/classify';
import {
  SCHEMA_VERSION,
  type AttemptEvent,
  type Device,
  type Mode,
  type SessionEvent,
} from '../storage/events';
import type { HistoryStore } from '../storage/store';

export interface Clock {
  now(): number; // epoch ms
}

export interface SessionConfig {
  mode: Mode;
  skillIds: string[];
  /** End after this many items… */
  itemCount?: number;
  /** …or after this much time (the current item is still answered). */
  durationMs?: number;
  /** Diagnostic: fixed number of items per skill, in skill order. */
  itemsPerSkill?: number;
  /** Smart session: probability of each skill (from the adaptive engine). Missing skills get 0. */
  skillWeights?: Record<string, number>;
}

export interface SessionDeps {
  store: HistoryStore;
  clock: Clock;
  seed: number;
  newId: () => string;
  device: Device;
  appVersion: string;
}

export type SubmitResult =
  | { kind: 'invalid'; reason: 'empty' | 'invalid' }
  /** `done` is true when the item is finished (correct, or diagnostic). Wrong practice answers stay open for another try. */
  | { kind: 'answered'; correct: boolean; done: boolean; tryIndex: number; attempt: AttemptEvent };

/** Number of wrong tries after which the UI offers to skip the item. */
export const SKIP_AFTER_FAILED_TRIES = 2;
/** Number of wrong tries after which the learner may ask to see the answer (PM decision). */
export const REVEAL_AFTER_FAILED_TRIES = 1;

/**
 * Frustration control (B-043): a skill counts as a struggle when at least STRUGGLE_MISSES of its last
 * STRUGGLE_WINDOW items in this session were not right on the first try. The UI then pauses with a short
 * lesson and offers to ease off. Keeps in-session success in a productive range.
 */
export const STRUGGLE_WINDOW = 4;
export const STRUGGLE_MISSES = 3;

/**
 * Orchestrates one practice session: picks items, measures time, checks answers and persists each
 * attempt before the next item is shown (AC6).
 */
export class PracticeSession {
  readonly id: string;
  readonly config: SessionConfig;
  readonly attempts: AttemptEvent[] = [];
  private readonly rng: Rng;
  private readonly startedAtMs: number;
  private current: Item | null = null;
  private currentKey = '';
  private currentTries = 0;
  private shownAtMs = 0;
  /** Items finished (solved, skipped, or answered once in diagnostic mode). */
  private completed = 0;
  private readonly seenPrompts = new Set<string>();
  private lastPrompt: string | undefined;
  private plan: string[] | null; // diagnostic: skill per item
  /** First-try result of each finished item, per skill, in order. */
  private readonly results = new Map<string, boolean[]>();
  private currentFirstTryOk = false;
  /** Skills already flagged in this session (one pause per skill). */
  private readonly flagged = new Set<string>();
  private pendingStruggle: string | null = null;
  private weights: Record<string, number> | null;
  private skillIds: string[];

  private constructor(
    config: SessionConfig,
    private readonly deps: SessionDeps,
  ) {
    if (config.skillIds.length === 0) throw new Error('at least one skill required');
    config.skillIds.forEach(getSkill);
    if (config.skillWeights && !config.skillIds.some((id) => (config.skillWeights![id] ?? 0) > 0))
      throw new Error('skill weights must give some skill a positive weight');
    this.config = config;
    this.id = deps.newId();
    this.rng = createRng(deps.seed);
    this.startedAtMs = deps.clock.now();
    this.skillIds = [...config.skillIds];
    this.weights = config.skillWeights ? { ...config.skillWeights } : null;
    this.plan = config.itemsPerSkill
      ? config.skillIds.flatMap((s) => Array<string>(config.itemsPerSkill!).fill(s))
      : null;
  }

  static async start(config: SessionConfig, deps: SessionDeps): Promise<PracticeSession> {
    const s = new PracticeSession(config, deps);
    const event: SessionEvent = {
      schemaVersion: SCHEMA_VERSION,
      id: s.id,
      startedAt: new Date(s.startedAtMs).toISOString(),
      mode: config.mode,
      skillIds: [...config.skillIds],
      device: deps.device,
      appVersion: deps.appVersion,
      ...(config.itemCount !== undefined && { plannedItems: config.itemCount }),
      ...(config.itemsPerSkill !== undefined && {
        plannedItems: config.itemsPerSkill * config.skillIds.length,
      }),
      ...(config.durationMs !== undefined && { plannedMs: config.durationMs }),
    };
    await deps.store.appendSession(event);
    return s;
  }

  get currentItem(): Item | null {
    return this.current;
  }

  /** Items finished so far. */
  get completedItems(): number {
    return this.completed;
  }

  /** Wrong tries on the current item. */
  get currentFailedTries(): number {
    return this.currentTries;
  }

  get totalItems(): number | null {
    if (this.plan) return this.plan.length;
    return this.config.itemCount ?? null;
  }

  get elapsedMs(): number {
    return this.deps.clock.now() - this.startedAtMs;
  }

  isFinished(): boolean {
    if (this.current) return false;
    if (this.plan) return this.completed >= this.plan.length;
    if (this.config.itemCount !== undefined && this.completed >= this.config.itemCount) return true;
    if (this.config.durationMs !== undefined && this.elapsedMs >= this.config.durationMs) return true;
    return false;
  }

  /** Presents the next item and starts its timer. Returns null when the session is over. */
  next(): Item | null {
    if (this.current) return this.current;
    if (this.isFinished()) return null;
    const skillId = this.plan ? this.plan[this.completed]! : this.pickSkill();
    const gens = getSkill(skillId).generators;
    const gen = getGenerator(gens[this.rng.int(0, gens.length - 1)]!);
    // Avoid repeating any prompt already seen in this session (AC4); small pools may still repeat,
    // but never twice in a row.
    let item = makeItem(gen, this.rng.uint32());
    for (let tries = 0; tries < 20 && this.seenPrompts.has(item.prompt); tries++)
      item = makeItem(gen, this.rng.uint32());
    while (item.prompt === this.lastPrompt) item = makeItem(gen, this.rng.uint32());
    this.seenPrompts.add(item.prompt);
    this.lastPrompt = item.prompt;
    this.current = item;
    this.currentKey = this.deps.newId();
    this.currentTries = 0;
    this.shownAtMs = this.deps.clock.now();
    return item;
  }

  /**
   * Checks the typed answer. Unparseable input is rejected without recording anything.
   * In practice mode a wrong answer keeps the item open for another try (the correct answer is not
   * revealed); the timer restarts for the next try. In diagnostic mode every item gets one try.
   */
  async submit(input: string): Promise<SubmitResult> {
    const item = this.current;
    if (!item) throw new Error('no item to answer');
    const parsed = parseFor(item, input);
    if (!parsed.ok) return { kind: 'invalid', reason: parsed.error };
    const now = this.deps.clock.now();
    const correct = checkAnswer(item, parsed.value);
    const tryIndex = this.currentTries + 1;
    const attempt: AttemptEvent = {
      schemaVersion: SCHEMA_VERSION,
      id: this.deps.newId(),
      sessionId: this.id,
      itemKey: this.currentKey,
      tryIndex,
      ts: new Date(now).toISOString(),
      mode: this.config.mode,
      skillId: item.skillId,
      generatorId: item.generatorId,
      generatorVersion: item.generatorVersion,
      seed: item.seed,
      prompt: item.prompt,
      correctAnswer: formatAnswer(item, item.answer),
      userAnswer: formatAnswer(item, parsed.value),
      correct,
      responseMs: Math.max(0, now - this.shownAtMs),
      hintsUsed: 0,
      errorTags: correct ? [] : classifyAnswer(item, parsed.value),
      device: this.deps.device,
      appVersion: this.deps.appVersion,
    };
    await this.deps.store.appendAttempt(attempt); // persist before anything else (AC6)
    this.attempts.push(attempt);
    const done = correct || this.config.mode === 'diagnostic';
    if (tryIndex === 1) this.currentFirstTryOk = correct;
    if (done) this.finishItem();
    else {
      this.currentTries = tryIndex;
      this.shownAtMs = now;
    }
    return { kind: 'answered', correct, done, tryIndex, attempt };
  }

  /** Can the current item be skipped? Only after enough wrong tries. */
  canSkip(): boolean {
    return this.current !== null && this.currentTries >= SKIP_AFTER_FAILED_TRIES;
  }

  /** Gives up on the current item without revealing its answer. Its tries stay recorded. */
  skip(): void {
    if (!this.canSkip()) throw new Error('cannot skip yet');
    this.finishItem();
  }

  /** Can the learner ask to see the answer? Practice only, after enough wrong tries. */
  canReveal(): boolean {
    return (
      this.config.mode === 'practice' &&
      this.current !== null &&
      this.currentTries >= REVEAL_AFTER_FAILED_TRIES
    );
  }

  /**
   * Shows the answer of the current item and finishes it as not solved (like a skip: its wrong tries
   * stay recorded and count against first-try accuracy). Returns the answer as it would be typed.
   */
  reveal(): { item: Item; answer: string } {
    if (!this.canReveal()) throw new Error('cannot reveal yet');
    const item = this.current!;
    this.finishItem();
    return { item, answer: formatAnswer(item, item.answer) };
  }

  /**
   * The skill the learner is struggling with, once, right after the item that tipped it. Null in
   * diagnostic mode (an assessment must not change its own course).
   */
  takeStruggle(): string | null {
    const s = this.pendingStruggle;
    this.pendingStruggle = null;
    return s;
  }

  /**
   * Eases off a struggling skill for the rest of this session: its share moves to its prerequisites
   * (the easier level) when there are any, otherwise to the other skills in the session. If nothing
   * else is available the skill stays, so the session can continue.
   */
  canEaseOff(skillId: string): boolean {
    return getSkill(skillId).prerequisites.length > 0 || this.activeSkillIds.some((id) => id !== skillId);
  }

  easeOff(skillId: string): void {
    const w = this.weights ?? Object.fromEntries(this.skillIds.map((id) => [id, 1 / this.skillIds.length]));
    const share = w[skillId] ?? 0;
    const prereqs = getSkill(skillId).prerequisites;
    const others = this.skillIds.filter((id) => id !== skillId && (w[id] ?? 0) > 0);
    const targets = prereqs.length > 0 ? prereqs : others;
    if (targets.length === 0) return;
    w[skillId] = 0;
    for (const id of targets) {
      w[id] = (w[id] ?? 0) + share / targets.length;
      if (!this.skillIds.includes(id)) this.skillIds.push(id);
    }
    this.weights = w;
  }

  /** Skills the session can still draw from (after any easing off). */
  get activeSkillIds(): string[] {
    return this.skillIds.filter((id) => !this.weights || (this.weights[id] ?? 0) > 0);
  }

  private pickSkill(): string {
    const ids = this.skillIds;
    const w = this.weights;
    if (!w) return ids[this.rng.int(0, ids.length - 1)]!;
    const total = ids.reduce((s, id) => s + (w[id] ?? 0), 0);
    let r = this.rng.next() * total;
    for (const id of ids) {
      r -= w[id] ?? 0;
      if (r < 0) return id;
    }
    return ids.filter((id) => (w[id] ?? 0) > 0).at(-1) ?? ids[0]!;
  }

  private finishItem(): void {
    if (this.current && this.config.mode !== 'diagnostic') {
      const id = this.current.skillId;
      const list = this.results.get(id) ?? [];
      list.push(this.currentFirstTryOk);
      this.results.set(id, list);
      const recent = list.slice(-STRUGGLE_WINDOW);
      const misses = recent.filter((ok) => !ok).length;
      if (!this.flagged.has(id) && misses >= STRUGGLE_MISSES) {
        this.flagged.add(id);
        this.pendingStruggle = id;
      }
    }
    this.currentFirstTryOk = false;
    this.current = null;
    this.currentTries = 0;
    this.completed++;
  }
}

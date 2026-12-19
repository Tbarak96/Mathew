import {
  getGenerator,
  makeItem,
  parseInteger,
  checkAnswer,
  toString,
  createRng,
  type Item,
  type Rng,
} from '../math';
import { getSkill } from '../curriculum/skills';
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
  | { kind: 'answered'; correct: boolean; correctAnswer: string; attempt: AttemptEvent };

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
  private shownAtMs = 0;
  private plan: string[] | null; // diagnostic: skill per item

  private constructor(
    config: SessionConfig,
    private readonly deps: SessionDeps,
  ) {
    if (config.skillIds.length === 0) throw new Error('at least one skill required');
    config.skillIds.forEach(getSkill);
    this.config = config;
    this.id = deps.newId();
    this.rng = createRng(deps.seed);
    this.startedAtMs = deps.clock.now();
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

  get totalItems(): number | null {
    if (this.plan) return this.plan.length;
    return this.config.itemCount ?? null;
  }

  get elapsedMs(): number {
    return this.deps.clock.now() - this.startedAtMs;
  }

  isFinished(): boolean {
    if (this.current) return false;
    if (this.plan) return this.attempts.length >= this.plan.length;
    if (this.config.itemCount !== undefined && this.attempts.length >= this.config.itemCount) return true;
    if (this.config.durationMs !== undefined && this.elapsedMs >= this.config.durationMs) return true;
    return false;
  }

  /** Presents the next item and starts its timer. Returns null when the session is over. */
  next(): Item | null {
    if (this.current) return this.current;
    if (this.isFinished()) return null;
    const skillId = this.plan
      ? this.plan[this.attempts.length]!
      : this.config.skillIds[this.rng.int(0, this.config.skillIds.length - 1)]!;
    const gens = getSkill(skillId).generators;
    const gen = getGenerator(gens[this.rng.int(0, gens.length - 1)]!);
    // Avoid repeating any prompt already seen in this session (AC4); small pools may still repeat,
    // but never twice in a row.
    const seen = new Set(this.attempts.map((a) => a.prompt));
    const previous = this.attempts.at(-1)?.prompt;
    let item = makeItem(gen, this.rng.uint32());
    for (let tries = 0; tries < 20 && seen.has(item.prompt); tries++) item = makeItem(gen, this.rng.uint32());
    while (item.prompt === previous) item = makeItem(gen, this.rng.uint32());
    this.current = item;
    this.shownAtMs = this.deps.clock.now();
    return item;
  }

  /** Checks the typed answer. Unparseable input is rejected without recording an attempt. */
  async submit(input: string): Promise<SubmitResult> {
    const item = this.current;
    if (!item) throw new Error('no item to answer');
    const parsed = parseInteger(input);
    if (!parsed.ok) return { kind: 'invalid', reason: parsed.error };
    const now = this.deps.clock.now();
    const correct = checkAnswer(item, parsed.value);
    const attempt: AttemptEvent = {
      schemaVersion: SCHEMA_VERSION,
      id: this.deps.newId(),
      sessionId: this.id,
      ts: new Date(now).toISOString(),
      mode: this.config.mode,
      skillId: item.skillId,
      generatorId: item.generatorId,
      generatorVersion: item.generatorVersion,
      seed: item.seed,
      prompt: item.prompt,
      correctAnswer: toString(item.answer),
      userAnswer: toString(parsed.value),
      correct,
      responseMs: Math.max(0, now - this.shownAtMs),
      hintsUsed: 0,
      errorTags: [],
      device: this.deps.device,
      appVersion: this.deps.appVersion,
    };
    await this.deps.store.appendAttempt(attempt); // persist before advancing (AC6)
    this.attempts.push(attempt);
    this.current = null;
    return { kind: 'answered', correct, correctAnswer: attempt.correctAnswer, attempt };
  }
}

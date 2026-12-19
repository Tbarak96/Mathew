import { equals, type Rational } from './rational';
import { createRng, type Rng } from './rng';

export type SkillId = string;

/** A fully specified exercise. Reproducible from (generatorId, generatorVersion, seed). */
export interface Item {
  generatorId: string;
  generatorVersion: number;
  seed: number;
  skillId: SkillId;
  /** Display text, written left-to-right, e.g. "47 + 38". Uses × ÷ − symbols. */
  prompt: string;
  answer: Rational;
  /** Deterministic descriptors for analytics and (later) error classification. */
  features: Record<string, number | boolean>;
}

export interface Generator {
  id: string;
  /** Bump on any change that alters output for a given seed. */
  version: number;
  skillId: SkillId;
  generate(rng: Rng): Omit<Item, 'generatorId' | 'generatorVersion' | 'seed' | 'skillId'>;
}

export function makeItem(gen: Generator, seed: number): Item {
  const body = gen.generate(createRng(seed));
  return {
    generatorId: gen.id,
    generatorVersion: gen.version,
    seed: seed >>> 0,
    skillId: gen.skillId,
    ...body,
  };
}

/** Deterministic answer check. Exact equality, never fuzzy. */
export function checkAnswer(item: Item, answer: Rational): boolean {
  return equals(item.answer, answer);
}

import { equals, toDisplay, type Rational } from './rational';
import { CHOICE_LETTERS, parseChoice, parseNumber, type ParseResult } from './parse';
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
  /** The exact answer; for multiple choice, the index of the correct choice. */
  answer: Rational;
  /** Optional question text in Hebrew (shown right-to-left above or instead of the prompt). */
  stem?: string;
  /** Multiple choice: exactly 5 options, shown as A–E. */
  choices?: string[];
  /** Data for table questions (Data Insights style): a header row and data rows, shown as a table. */
  table?: { header: string[]; rows: string[][] };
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

/** Parses what the learner typed, in the item's answer format. */
export function parseFor(item: Pick<Item, 'choices'>, input: string): ParseResult {
  return item.choices ? parseChoice(input, item.choices.length) : parseNumber(input);
}

/** How an answer is written in logs and on screen: a letter for choices, else a readable number. */
export function formatAnswer(item: Pick<Item, 'choices'>, value: Rational): string {
  return item.choices ? (CHOICE_LETTERS[Number(value.num)] ?? '?') : toDisplay(value);
}

/** Deterministic answer check. Exact equality, never fuzzy. */
export function checkAnswer(item: Item, answer: Rational): boolean {
  return equals(item.answer, answer);
}

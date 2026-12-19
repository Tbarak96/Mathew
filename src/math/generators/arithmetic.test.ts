import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { MVP_GENERATORS } from './arithmetic';
import { checkAnswer, makeItem } from '../item';
import { add, rat, toString } from '../rational';
import { parseInteger } from '../parse';

const seed = fc.integer({ min: 0, max: 2 ** 32 - 1 });

/** Independent re-computation of the expected answer from the prompt text (oracle). */
function evaluatePrompt(prompt: string): number {
  const sq = prompt.match(/^(\d+)\u00b2$/);
  if (sq) return Number(sq[1]) ** 2;
  const m = prompt.match(/^(\d+) ([+\u2212\u00d7\u00f7]) (\d+)$/);
  if (!m) throw new Error(`unparseable prompt: ${prompt}`);
  const a = Number(m[1]);
  const b = Number(m[3]);
  switch (m[2]) {
    case '+':
      return a + b;
    case '\u2212':
      return a - b;
    case '\u00d7':
      return a * b;
    default:
      return a / b;
  }
}

type F = Record<string, number>;
const constraints: Record<string, (f: F) => boolean> = {
  'add.2d1d': (f) => f.a! >= 10 && f.a! <= 99 && f.b! >= 2 && f.b! <= 9,
  'add.2d2d': (f) => f.a! >= 10 && f.a! <= 99 && f.b! >= 10 && f.b! <= 99,
  'sub.2d': (f) => f.a! >= 20 && f.a! <= 99 && f.b! >= 2 && f.b! < f.a!,
  'mul.facts': (f) => f.a! >= 2 && f.a! <= 12 && f.b! >= 2 && f.b! <= 12,
  'div.facts': (f) => f.divisor! >= 2 && f.divisor! <= 12 && f.dividend! % f.divisor! === 0,
  'mul.2d1d': (f) => f.a! >= 11 && f.a! <= 99 && f.a! % 10 !== 0 && f.b! >= 3 && f.b! <= 9,
  'sqr.1to25': (f) => f.n! >= 2 && f.n! <= 25,
};

describe.each(MVP_GENERATORS.map((g) => [g.id, g] as const))('generator %s', (id, gen) => {
  it('AC1: items satisfy constraints and their own answer checks correct (10,000 seeds)', () => {
    fc.assert(
      fc.property(seed, (s) => {
        const item = makeItem(gen, s);
        expect(constraints[id]?.(item.features as F)).toBe(true);
        expect(checkAnswer(item, item.answer)).toBe(true);
        expect(toString(item.answer)).toBe(String(evaluatePrompt(item.prompt)));
        expect(checkAnswer(item, add(item.answer, rat(1)))).toBe(false);
        const typed = parseInteger(toString(item.answer));
        expect(typed.ok && checkAnswer(item, typed.value)).toBe(true);
      }),
      { numRuns: 10_000 },
    );
  });

  it('AC2: same seed yields an identical item', () => {
    fc.assert(
      fc.property(seed, (s) => {
        expect(makeItem(gen, s)).toEqual(makeItem(gen, s));
      }),
    );
  });

  it('golden snapshot (bump version if this changes)', () => {
    const prompts = [1, 2, 3, 4, 5].map((s) => makeItem(gen, s).prompt);
    expect({ version: gen.version, prompts }).toMatchSnapshot();
  });
});

describe('generator registry', () => {
  it('has unique ids', () => {
    const ids = MVP_GENERATORS.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

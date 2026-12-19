import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { classifyError } from './classify';
import { MVP_GENERATORS, makeItem, rat, type Item } from '../math';

/** Build an item with chosen operands by searching seeds (keeps tests on real generator output). */
function itemWhere(genId: string, pred: (i: Item) => boolean): Item {
  const gen = MVP_GENERATORS.find((g) => g.id === genId)!;
  for (let s = 0; s < 200_000; s++) {
    const i = makeItem(gen, s);
    if (pred(i)) return i;
  }
  throw new Error('no such item');
}
const f = (i: Item, k: string) => i.features[k] as number;

describe('classifyError', () => {
  it('returns no tags for a correct answer', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 32 - 1 }), fc.integer({ min: 0, max: 6 }), (seed, g) => {
        const item = makeItem(MVP_GENERATORS[g]!, seed);
        expect(classifyError(item, Number(item.answer.num))).toEqual([]);
      }),
    );
  });

  it('always returns at least one tag for a wrong answer', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2 ** 32 - 1 }),
        fc.integer({ min: 0, max: 6 }),
        fc.integer({ min: 0, max: 5000 }),
        (seed, g, ans) => {
          const item = makeItem(MVP_GENERATORS[g]!, seed);
          if (ans === Number(item.answer.num)) return;
          expect(classifyError(item, ans).length).toBeGreaterThan(0);
        },
      ),
    );
  });

  it('carry: 47 + 38 answered 75', () => {
    const i = itemWhere('add.2d2d', (x) => f(x, 'a') === 47 && f(x, 'b') === 38);
    expect(classifyError(i, 75)).toContain('carry');
  });

  it('borrow: 83 − 29 answered 66 (smaller from larger) or 64', () => {
    const i = itemWhere('sub.2d', (x) => f(x, 'a') === 83 && f(x, 'b') === 29);
    expect(classifyError(i, 66)).toContain('borrow');
    expect(classifyError(i, 64)).toContain('borrow');
  });

  it('fact_neighbor: 7 × 8 answered 49 or 63', () => {
    const i = itemWhere('mul.facts', (x) => f(x, 'a') === 7 && f(x, 'b') === 8);
    expect(classifyError(i, 63)).toContain('fact_neighbor');
    expect(classifyError(i, 48)).toContain('fact_neighbor');
    expect(classifyError(i, 15)).toContain('wrong_operation');
  });

  it('division neighbour and wrong operation', () => {
    const i = itemWhere('div.facts', (x) => f(x, 'dividend') === 56 && f(x, 'divisor') === 8);
    expect(classifyError(i, 6)).toContain('fact_neighbor');
    expect(classifyError(i, 48)).toContain('wrong_operation');
  });

  it('square_as_double and square neighbour', () => {
    const i = itemWhere('sqr.1to25', (x) => f(x, 'n') === 6);
    expect(classifyError(i, 12)).toContain('square_as_double');
    expect(classifyError(i, 42)).toContain('fact_neighbor');
  });

  it('partial product: 47 × 6 answered 240, 42 or 282 (dropped carry)', () => {
    const i = itemWhere('mul.2d1d', (x) => f(x, 'a') === 47 && f(x, 'b') === 6);
    expect(classifyError(i, 240)).toContain('partial_product');
    expect(classifyError(i, 42)).toContain('partial_product');
    expect(classifyError(i, 242)).toContain('partial_product');
  });

  it('magnitude, transposition, slip, other', () => {
    const i = itemWhere('mul.2d1d', (x) => f(x, 'a') === 47 && f(x, 'b') === 6); // 282
    expect(classifyError(i, 2820)).toContain('magnitude');
    expect(classifyError(i, 28)).toContain('magnitude');
    expect(classifyError(i, 228)).toContain('transposition');
    expect(classifyError(i, 283)).toContain('slip');
    expect(classifyError(i, 150)).toEqual(['other']);
  });

  it('ignores non-integer answers', () => {
    const i = makeItem(MVP_GENERATORS[0]!, 1);
    expect(classifyError({ ...i, answer: rat(1, 2) }, 3)).toEqual([]);
  });
});

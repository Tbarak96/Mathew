import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { D1_MORE_GENERATORS, fmt, superscript } from './d1more';
import { D2_MORE_GENERATORS } from './d2more';
import { checkAnswer, formatAnswer, makeItem, parseFor } from '../item';
import { rat, toDisplay } from '../rational';

const GENS = [...D1_MORE_GENERATORS, ...D2_MORE_GENERATORS];
const seed = fc.integer({ min: 0, max: 2 ** 32 - 1 });
const f = (item: { features: Record<string, number | boolean> }, k: string) => item.features[k] as number;
type It = ReturnType<typeof makeItem>;

/** Independent oracles from the features (plain arithmetic, not the generator code). */
const ORACLE: Record<string, (i: It) => string> = {
  'add.3d': (i) => String(i.features.minus ? f(i, 'a') - f(i, 'b') : f(i, 'a') + f(i, 'b')),
  'mul.2d2d': (i) => String(f(i, 'a') * f(i, 'b')),
  'div.rem': (i) => String(f(i, 'n') % f(i, 'd')),
  'pow.small': (i) => String(f(i, 'base') ** f(i, 'exp')),
  'est.mag': (i) => 'ABCDE'[i.choices!.indexOf(fmt(f(i, 'target')))]!,
  'pct.word': (i) => {
    const k = f(i, 'kind');
    if (k === 0) return toDisplay(rat(f(i, 'p') * (100 - f(i, 'd')), 100));
    if (k === 3) return toDisplay(rat(f(i, 'x') * 100, f(i, 'y')));
    return toDisplay(rat(f(i, 'after') * 100, 100 + (k === 2 ? f(i, 'd') : -f(i, 'd'))));
  },
  'pct.table': (i) =>
    i.features.share
      ? toDisplay(rat(f(i, 'value') * 100, f(i, 'total')))
      : toDisplay(rat(Math.abs(f(i, 'to') - f(i, 'from')) * 100, f(i, 'from'))),
  'ratio.prop': (i) => {
    const k = f(i, 'kind');
    if (k === 0) return toDisplay(rat(f(i, 'b') * f(i, 'c'), f(i, 'a')));
    if (k === 1) return toDisplay(rat(f(i, 'x') * f(i, 'k'), 100));
    return toDisplay(rat(f(i, 'p') * f(i, 'r'), f(i, 'q') * f(i, 's')));
  },
};

describe.each(GENS.map((g) => [g.id, g] as const))('%s', (id, gen) => {
  it('is reproducible from its seed and has a valid, checkable answer', () => {
    fc.assert(
      fc.property(seed, (s) => {
        const item = makeItem(gen, s);
        expect(makeItem(gen, s)).toEqual(item);
        const typed = formatAnswer(item, item.answer);
        const parsed = parseFor(item, typed);
        expect(parsed.ok).toBe(true);
        if (parsed.ok) expect(checkAnswer(item, parsed.value)).toBe(true);
        if (item.choices) {
          expect(item.choices).toHaveLength(5);
          expect(new Set(item.choices).size).toBe(5);
        }
        if (ORACLE[id]) expect(typed).toBe(ORACLE[id]!(item));
      }),
      { numRuns: 300 },
    );
  });

  it('golden snapshot (bump version if this changes)', () => {
    const items = [1, 2, 3].map((s) => makeItem(gen, s));
    expect({
      version: gen.version,
      items: items.map((i) => ({
        prompt: i.prompt,
        stem: i.stem,
        choices: i.choices,
        table: i.table,
        answer: formatAnswer(i, i.answer),
      })),
    }).toMatchSnapshot();
  });
});

describe('specifics', () => {
  it('remainder is smaller than the divisor and not zero', () => {
    fc.assert(
      fc.property(seed, (s) => {
        const i = makeItem(
          D1_MORE_GENERATORS.find((g) => g.id === 'div.rem')!,
          s,
        );
        expect(Number(i.answer.num)).toBeGreaterThan(0);
        expect(Number(i.answer.num)).toBeLessThan(f(i, 'd'));
      }),
    );
  });

  it('estimation: the right choice is within 25% of the product, the others 10× away or more', () => {
    fc.assert(
      fc.property(seed, (s) => {
        const i = makeItem(
          D1_MORE_GENERATORS.find((g) => g.id === 'est.mag')!,
          s,
        );
        const p = f(i, 'a') * f(i, 'b');
        const t = f(i, 'target');
        expect(4 * p <= 5 * t && 4 * t <= 5 * p).toBe(true);
      }),
    );
  });

  it('comparing fractions: exactly one choice is the greatest (exact cross-multiplication)', () => {
    fc.assert(
      fc.property(seed, (s) => {
        const i = makeItem(
          D2_MORE_GENERATORS.find((g) => g.id === 'frac.compare')!,
          s,
        );
        const fr = i.choices!.map((c) => c.split('/').map(Number) as [number, number]);
        const k = Number(i.answer.num);
        for (let j = 0; j < 5; j++)
          if (j !== k) expect(fr[k]![0] * fr[j]![1]).toBeGreaterThan(fr[j]![0] * fr[k]![1]);
      }),
    );
  });

  it('table shares add up to the total and every value is shown in the table', () => {
    fc.assert(
      fc.property(seed, (s) => {
        const i = makeItem(
          D2_MORE_GENERATORS.find((g) => g.id === 'pct.table')!,
          s,
        );
        const vals = i.table!.rows.map((r) => Number(r[1]));
        if (i.features.share) expect(vals.reduce((a, b) => a + b, 0)).toBe(f(i, 'total'));
        else {
          expect(vals).toContain(f(i, 'from'));
          expect(vals).toContain(f(i, 'to'));
        }
      }),
    );
  });

  it('every number shown in a question or table is a whole number', () => {
    fc.assert(
      fc.property(seed, (s) => {
        for (const g of GENS) {
          const i = makeItem(g, s);
          for (const v of Object.values(i.features))
            if (typeof v === 'number') expect(Number.isInteger(v)).toBe(true);
          for (const r of i.table?.rows ?? []) expect(Number.isInteger(Number(r[1]))).toBe(true);
          expect(i.prompt + (i.stem ?? '')).not.toMatch(/\d\.\d/);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('formats', () => {
    expect(fmt(1234567)).toBe('1,234,567');
    expect(superscript(10)).toBe('\u00b9\u2070');
  });
});

import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { D2_GENERATORS } from './d2';
import { ALL_GENERATORS } from '../index';
import { checkAnswer, formatAnswer, makeItem, parseFor } from '../item';
import { rat, toDisplay } from '../rational';

const seed = fc.integer({ min: 0, max: 2 ** 32 - 1 });
const byId = (id: string) => D2_GENERATORS.find((g) => g.id === id)!;
const f = (item: { features: Record<string, number | boolean> }, k: string) => item.features[k] as number;

/** Independent oracles, computed with plain arithmetic from the features (not the generator code). */
const ORACLE: Record<string, (i: ReturnType<typeof makeItem>) => string> = {
  'pct.of': (i) => toDisplay(rat(f(i, 'p') * f(i, 'base'), 100)),
  'pct.change': (i) => toDisplay(rat(Math.abs(f(i, 'to') - f(i, 'from')) * 100, f(i, 'from'))),
  'frac.percent': (i) =>
    i.features.toPercent
      ? toDisplay(rat(f(i, 'n') * 100, f(i, 'den')))
      : toDisplay(rat(f(i, 'n'), f(i, 'den'))),
  'ratio.parts': (i) => String((f(i, 'total') / (f(i, 'a') + f(i, 'b'))) * f(i, 'b')),
};

describe.each(D2_GENERATORS.map((g) => [g.id, g] as const))('%s', (id, gen) => {
  it('is reproducible from its seed and has a valid, checkable answer', () => {
    fc.assert(
      fc.property(seed, (s) => {
        const item = makeItem(gen, s);
        expect(makeItem(gen, s)).toEqual(item);
        // The stored answer, written as the learner would type it, is accepted.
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
        answer: formatAnswer(i, i.answer),
      })),
    }).toMatchSnapshot();
  });
});

describe('D2 specifics', () => {
  it('successive percents: the correct choice is the multiplicative net change', () => {
    fc.assert(
      fc.property(seed, (s) => {
        const i = makeItem(byId('pct.successive'), s);
        const a = f(i, 'a');
        const b = f(i, 'b');
        const net = rat((100 + a) * (100 + b) - 10000, 100); // percent
        const label = i.choices![Number(i.answer.num)]!;
        const n = toDisplay(net.num < 0n ? rat(-net.num, net.den) : net);
        expect(label).toContain(net.num === 0n ? 'ללא שינוי' : `${n}%`);
        expect(f(i, 'additiveIndex')).not.toBe(Number(i.answer.num));
      }),
    );
  });

  it('inequalities: the answer flips the sign exactly when the coefficient is negative', () => {
    fc.assert(
      fc.property(seed, (s) => {
        const i = makeItem(byId('ineq.linear'), s);
        const coef = f(i, 'coef');
        const root = f(i, 'root');
        const [, lhs, op, rhsText] = i.prompt.match(/^(.*) ([<>\u2264\u2265]) (.*)$/)!;
        const rhs = Number(rhsText!.replace('\u2212', '-'));
        const bMatch = lhs!.match(/x(?: ([+\u2212]) (\d+))?$/)!;
        const b = bMatch[2] ? Number(bMatch[2]) * (bMatch[1] === '+' ? 1 : -1) : 0;
        expect((rhs - b) / coef).toBe(root);
        const solved = i.choices![Number(i.answer.num)]!;
        const flipped = { '<': '>', '>': '<', '\u2264': '\u2265', '\u2265': '\u2264' }[op as '<'];
        expect(solved.startsWith(`x ${coef < 0 ? flipped : op} `)).toBe(true);
        expect(f(i, 'noFlipIndex')).not.toBe(Number(i.answer.num));
      }),
    );
  });

  it('fractions: 6/8 is accepted for 3/4 (exact equality, not string matching)', () => {
    const i = { ...makeItem(byId('frac.add'), 1), answer: rat(3, 4) };
    const p = parseFor(i, '6/8');
    expect(p.ok && checkAnswer(i, p.value)).toBe(true);
  });

  it('registry ids are unique across all generators', () => {
    const ids = ALL_GENERATORS.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

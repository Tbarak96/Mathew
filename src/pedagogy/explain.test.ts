import { describe, expect, it } from 'vitest';
import { ALL_GENERATORS, makeItem, rat, toDisplay, type Item } from '../math';
import { classifyAnswer } from './classify';
import { explainTag } from './explain';

/** Plausible wrong answers for an item: common slips around the answer, and every other choice. */
function wrongAnswers(item: Item) {
  if (item.choices) return item.choices.map((_, i) => rat(i)).filter((r) => r.num !== item.answer.num);
  const f = item.features;
  const c = Number(item.answer.num) / Number(item.answer.den);
  const a = Number(f.a ?? f.from ?? 0);
  const b = Number(f.b ?? f.to ?? 0);
  const ints = [c - 10, c + 10, c - 1, c + 2, c * 10, a + b, a - b, a * b, 2 * Number(f.n ?? 0)];
  return ints.filter((x) => Number.isInteger(x) && x > 0 && x !== c).map((x) => rat(x));
}

describe('explainTag', () => {
  it('never reveals the correct answer (an unsolved item must stay unsolved)', () => {
    let explained = 0;
    for (const g of ALL_GENERATORS)
      for (let seed = 0; seed < 150; seed++) {
        const item = makeItem(g, seed);
        const answer = item.choices ? item.choices[Number(item.answer.num)]! : toDisplay(item.answer);
        // Only answers that are distinctive enough to spot in text (not "2" or "x > 3" inside "x > 30").
        const re = new RegExp(`(^|[^\\d.])${answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\d./])`);
        for (const w of wrongAnswers(item))
          for (const tag of classifyAnswer(item, w)) {
            const detail = explainTag(item, w, tag);
            explained++;
            for (const v of Object.values(detail)) {
              // Numbers the prompt itself shows are not a reveal (e.g. 20 − 10 = 10).
              if (answer.length >= 2 && re.test(v) && !re.test(item.prompt))
                throw new Error(`${g.id} seed ${seed} tag ${tag} reveals ${answer} in "${v}"`);
            }
          }
      }
    expect(explained).toBeGreaterThan(500);
  });

  it('names the exact neighbouring fact and the exact percent mistake', () => {
    const mul = { generatorId: 'mul.facts', features: { a: 7, b: 8 }, answer: rat(56) } as unknown as Item;
    expect(explainTag(mul, rat(63), 'fact_neighbor')).toEqual({ fact: '7 × 9 = 63' });
    const pct = {
      generatorId: 'pct.change',
      features: { from: 80, to: 100 },
      answer: rat(25),
    } as unknown as Item;
    expect(explainTag(pct, rat(20), 'wrong_base')).toEqual({ base: '100', right: '80' });
    expect(explainTag(pct, rat(20), 'absolute_change')).toEqual({ diff: '20', from: '80' });
  });
});
